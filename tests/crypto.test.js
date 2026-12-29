import test from "node:test";
import assert from "node:assert/strict";
import {
  createEncryptionSession,
  decryptEnvelope,
  decryptWithSession,
  encryptWithSession
} from "../js/crypto.js";
import { createVault, upsertVaultItem } from "../js/model.js";

const passphrase = "correct horse battery staple";

async function fixture() {
  const { session, recoveryKey } = await createEncryptionSession(passphrase, 1000);
  let vault = createVault();
  vault = upsertVaultItem(vault, "savings", { name: "Secret épargne", balance: 1234 });
  const envelope = await encryptWithSession(vault, session);
  return { session, recoveryKey, vault, envelope };
}

test("chiffre les données et permet les deux modes de déverrouillage", async () => {
  const { session, recoveryKey, vault, envelope } = await fixture();
  assert.equal(JSON.stringify(envelope).includes("Secret épargne"), false);
  const byPassphrase = await decryptEnvelope(envelope, { passphrase });
  assert.equal(byPassphrase.data.savings[0].name, "Secret épargne");
  const byRecovery = await decryptEnvelope(envelope, { recoveryKey });
  assert.equal(byRecovery.data.savings[0].balance, 1234);
  assert.deepEqual(await decryptWithSession(envelope, session), vault);
  assert.notEqual((await encryptWithSession(vault, session)).iv, envelope.iv);
});

test("refuse une mauvaise phrase secrète et une altération", async () => {
  const { envelope } = await fixture();
  await assert.rejects(decryptEnvelope(envelope, { passphrase: "une autre phrase secrète" }));
  const tampered = structuredClone(envelope);
  tampered.data = `${tampered.data.slice(0, -4)}AAAA`;
  await assert.rejects(decryptEnvelope(tampered, { passphrase }));
});

test("valide le format et la clé de récupération", async () => {
  const { envelope } = await fixture();
  await assert.rejects(decryptEnvelope({ format: "autre" }, { passphrase }), /invalide/);
  await assert.rejects(decryptEnvelope(envelope, { recoveryKey: "courte" }));
});
