const encoder = new TextEncoder();
const decoder = new TextDecoder();
const AAD = encoder.encode("i-e-v1");

export function toBase64(value) {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

export function fromBase64(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

export function toBase64Url(value) {
  return toBase64(value).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function fromBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  return fromBase64(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "="));
}

export function randomBytes(length) {
  return globalThis.crypto.getRandomValues(new Uint8Array(length));
}

async function deriveWrappingKey(passphrase, salt, iterations) {
  if (typeof passphrase !== "string" || passphrase.length < 12) {
    throw new Error("La phrase secrète doit contenir au moins 12 caractères.");
  }
  const material = await globalThis.crypto.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return globalThis.crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    material,
    { name: "AES-KW", length: 256 },
    false,
    ["wrapKey", "unwrapKey"]
  );
}

async function importRecoveryKey(recoveryKey, usages) {
  const bytes = fromBase64Url(recoveryKey.trim());
  if (bytes.length !== 32) {
    throw new Error("La clé de récupération est invalide.");
  }
  return globalThis.crypto.subtle.importKey(
    "raw",
    bytes,
    { name: "AES-KW" },
    false,
    usages
  );
}

async function wrapVaultKey(vaultKey, wrappingKey) {
  return toBase64(await globalThis.crypto.subtle.wrapKey(
    "raw",
    vaultKey,
    wrappingKey,
    { name: "AES-KW" }
  ));
}

async function unwrapVaultKey(wrappedKey, wrappingKey) {
  return globalThis.crypto.subtle.unwrapKey(
    "raw",
    fromBase64(wrappedKey),
    wrappingKey,
    { name: "AES-KW" },
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function createEncryptionSession(passphrase, iterations = 600000) {
  const salt = randomBytes(16);
  const vaultKey = await globalThis.crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"]
  );
  const passphraseKey = await deriveWrappingKey(passphrase, salt, iterations);
  const recoveryBytes = randomBytes(32);
  const recoveryKey = await importRecoveryKey(toBase64Url(recoveryBytes), ["wrapKey"]);
  const keyWraps = [
    {
      type: "passphrase",
      algorithm: "AES-KW",
      kdf: "PBKDF2-SHA256",
      iterations,
      salt: toBase64(salt),
      wrappedKey: await wrapVaultKey(vaultKey, passphraseKey)
    },
    {
      type: "recovery",
      algorithm: "AES-KW",
      wrappedKey: await wrapVaultKey(vaultKey, recoveryKey)
    }
  ];
  return {
    session: { key: vaultKey, keyWraps },
    recoveryKey: toBase64Url(recoveryBytes)
  };
}

export async function encryptWithSession(vault, session) {
  const iv = randomBytes(12);
  const data = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: AAD, tagLength: 128 },
    session.key,
    encoder.encode(JSON.stringify(vault))
  );
  return {
    format: "i-e-encrypted-v1",
    cipher: "AES-GCM-256",
    iv: toBase64(iv),
    data: toBase64(data),
    keyWraps: structuredClone(session.keyWraps)
  };
}

function validateEnvelope(envelope) {
  if (envelope?.format !== "i-e-encrypted-v1" || envelope.cipher !== "AES-GCM-256") {
    throw new Error("Format de sauvegarde chiffrée invalide.");
  }
  if (!Array.isArray(envelope.keyWraps) || !envelope.data || !envelope.iv) {
    throw new Error("Sauvegarde chiffrée incomplète.");
  }
}

async function decryptData(envelope, key) {
  const plaintext = await globalThis.crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: fromBase64(envelope.iv),
      additionalData: AAD,
      tagLength: 128
    },
    key,
    fromBase64(envelope.data)
  );
  return JSON.parse(decoder.decode(plaintext));
}

export async function decryptEnvelope(envelope, credential) {
  validateEnvelope(envelope);
  try {
    let keyWrap;
    let wrappingKey;
    if (credential.passphrase !== undefined) {
      keyWrap = envelope.keyWraps.find(candidate => candidate.type === "passphrase");
      if (!keyWrap || keyWrap.kdf !== "PBKDF2-SHA256") {
        throw new Error("Accès par phrase secrète indisponible.");
      }
      const iterations = Number(keyWrap.iterations);
      if (!Number.isInteger(iterations) || iterations < 1000 || iterations > 2000000) {
        throw new Error("Paramètres de dérivation invalides.");
      }
      wrappingKey = await deriveWrappingKey(
        credential.passphrase,
        fromBase64(keyWrap.salt),
        iterations
      );
    } else {
      keyWrap = envelope.keyWraps.find(candidate => candidate.type === "recovery");
      if (!keyWrap) {
        throw new Error("Clé de récupération absente de cette sauvegarde.");
      }
      wrappingKey = await importRecoveryKey(credential.recoveryKey, ["unwrapKey"]);
    }
    const key = await unwrapVaultKey(keyWrap.wrappedKey, wrappingKey);
    const data = await decryptData(envelope, key);
    return { data, session: { key, keyWraps: structuredClone(envelope.keyWraps) } };
  } catch (error) {
    if (error instanceof Error && error.message.includes("caractères")) {
      throw error;
    }
    throw new Error("Phrase secrète ou clé de récupération incorrecte, ou sauvegarde endommagée.");
  }
}

export async function decryptWithSession(envelope, session) {
  validateEnvelope(envelope);
  try {
    return await decryptData(envelope, session.key);
  } catch {
    throw new Error("Cette version OneDrive utilise une autre clé de chiffrement.");
  }
}
