import test from "node:test";
import assert from "node:assert/strict";
import { buildAuthorizationUrl, createPkcePair, MicrosoftAuth } from "../js/microsoft.js";

const config = {
  microsoftClientId: "client-id",
  authority: "https://login.microsoftonline.com/consumers/oauth2/v2.0",
  scope: "Files.ReadWrite.AppFolder"
};

class SessionStorageMock {
  constructor() {
    this.values = new Map();
  }

  getItem(key) {
    return this.values.get(key) || null;
  }

  setItem(key, value) {
    this.values.set(key, value);
  }

  removeItem(key) {
    this.values.delete(key);
  }
}

test("construit une autorisation PKCE S256", async () => {
  const pkce = await createPkcePair();
  const url = new URL(buildAuthorizationUrl(config, pkce, "https://app.example/callback"));
  assert.equal(url.searchParams.get("client_id"), "client-id");
  assert.equal(url.searchParams.get("code_challenge"), pkce.challenge);
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.get("state"), pkce.state);
  assert.equal(url.searchParams.get("response_type"), "code");
  assert.notEqual(pkce.verifier, pkce.challenge);
});

test("échange le code sans secret et conserve le jeton en mémoire", async () => {
  const storage = new SessionStorageMock();
  let tokenRequest;
  const auth = new MicrosoftAuth(config, {
    storage,
    redirectUri: "https://app.example/callback",
    fetchImpl: async (url, options) => {
      tokenRequest = { url, options };
      return new Response(JSON.stringify({ access_token: "token-test", expires_in: 3600 }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    }
  });
  const authorizationUrl = new URL(await auth.beginSignIn());
  const state = authorizationUrl.searchParams.get("state");
  const token = await auth.handleCallback(`https://app.example/callback?code=code-test&state=${state}`);
  assert.equal(token, "token-test");
  assert.equal(auth.getAccessToken(), "token-test");
  assert.equal(tokenRequest.options.body.get("code_verifier").length > 40, true);
  assert.equal(tokenRequest.options.body.has("client_secret"), false);
  assert.equal(storage.getItem("i-e-oauth-pkce"), null);
  auth.signOut();
  assert.throws(() => auth.getAccessToken(), /expirée/);
});

test("refuse un état OAuth différent", async () => {
  const storage = new SessionStorageMock();
  const auth = new MicrosoftAuth(config, { storage, redirectUri: "https://app.example/callback" });
  await auth.beginSignIn();
  await assert.rejects(
    auth.handleCallback("https://app.example/callback?code=code-test&state=incorrect"),
    /État OAuth invalide/
  );
});
