import { randomBytes, toBase64Url } from "./crypto.js";

const STATE_KEY = "i-e-oauth-pkce";

export class AuthenticationError extends Error {}

export async function createPkcePair() {
  const verifier = toBase64Url(randomBytes(64));
  const challenge = toBase64Url(await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier)
  ));
  return { verifier, challenge, state: toBase64Url(randomBytes(24)) };
}

export function buildAuthorizationUrl(config, pkce, redirectUri) {
  const url = new URL(`${config.authority}/authorize`);
  url.search = new URLSearchParams({
    client_id: config.microsoftClientId,
    response_type: "code",
    redirect_uri: redirectUri,
    response_mode: "query",
    scope: config.scope,
    state: pkce.state,
    code_challenge: pkce.challenge,
    code_challenge_method: "S256"
  }).toString();
  return url.toString();
}

export class MicrosoftAuth {
  constructor(config, options = {}) {
    this.config = config;
    this.fetchImpl = options.fetchImpl || globalThis.fetch;
    this.storage = options.storage || globalThis.sessionStorage;
    this.redirectUri = options.redirectUri || (globalThis.location
      ? `${globalThis.location.origin}${globalThis.location.pathname}`
      : "");
    this.accessToken = null;
    this.expiresAt = 0;
  }

  async beginSignIn() {
    const pkce = await createPkcePair();
    this.storage.setItem(STATE_KEY, JSON.stringify(pkce));
    return buildAuthorizationUrl(this.config, pkce, this.redirectUri);
  }

  async handleCallback(callbackUrl) {
    const url = new URL(callbackUrl);
    const stored = this.storage.getItem(STATE_KEY);
    this.storage.removeItem(STATE_KEY);
    if (!stored) {
      throw new AuthenticationError("La session de connexion a expiré. Rechargez la page et réessayez.");
    }
    const pkce = JSON.parse(stored);
    const error = url.searchParams.get("error");
    if (error) {
      throw new AuthenticationError(url.searchParams.get("error_description") || error);
    }
    if (url.searchParams.get("state") !== pkce.state) {
      throw new AuthenticationError("État OAuth invalide. La connexion a été interrompue.");
    }
    const code = url.searchParams.get("code");
    if (!code) {
      throw new AuthenticationError("Code d’autorisation manquant.");
    }
    const response = await this.fetchImpl(`${this.config.authority}/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: this.config.microsoftClientId,
        grant_type: "authorization_code",
        code,
        redirect_uri: this.redirectUri,
        code_verifier: pkce.verifier,
        scope: this.config.scope
      })
    });
    const result = await response.json();
    if (!response.ok) {
      throw new AuthenticationError(result.error_description || result.error || "Échec de l’authentification Microsoft.");
    }
    const expiresIn = Number(result.expires_in);
    if (!result.access_token || !Number.isFinite(expiresIn) || expiresIn <= 0) {
      throw new AuthenticationError("Réponse Microsoft incomplète ou expirée.");
    }
    this.accessToken = result.access_token;
    this.expiresAt = Date.now() + Math.max(0, expiresIn - 60) * 1000;
    return this.getAccessToken();
  }

  getAccessToken() {
    if (!this.accessToken || Date.now() >= this.expiresAt) {
      throw new AuthenticationError("Session Microsoft expirée. Reconnectez-vous.");
    }
    return this.accessToken;
  }

  signOut() {
    this.accessToken = null;
    this.expiresAt = 0;
    this.storage.removeItem(STATE_KEY);
  }
}
