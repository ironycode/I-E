import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");

test("génère un fichier autonome sans ressource externe", () => {
  execFileSync(process.execPath, ["scripts/build-autonomous.mjs"], {
    cwd: root,
    stdio: "pipe"
  });
  const html = readFileSync(resolve(root, "i-e-autonome.html"), "utf8");
  assert.match(html, /<style>/);
  assert.match(html, /globalThis\.I_E_CONFIG = \{/);
  assert.match(html, /"autonomous":true/);
  assert.match(html, /"microsoftClientId":""/);
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc\s*=/i);
  assert.doesNotMatch(html, /<script\b[^>]*\btype=["']module["']/i);
  assert.doesNotMatch(html, /<link\b[^>]*\brel=["']stylesheet["']/i);
});
