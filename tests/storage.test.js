import test from "node:test";
import assert from "node:assert/strict";
import { MemoryStorage } from "../js/storage.js";

test("conserve des copies isolées dans le stockage mémoire", async () => {
  const storage = new MemoryStorage();
  const envelope = { format: "i-e-encrypted-v1", data: "chiffré" };
  await storage.saveLocal(envelope);
  envelope.data = "modifié";
  assert.equal((await storage.loadLocal()).data, "chiffré");
  const loaded = await storage.loadLocal();
  loaded.data = "autre modification";
  assert.equal((await storage.loadLocal()).data, "chiffré");
  await storage.clearLocal();
  assert.equal(await storage.loadLocal(), null);
});
