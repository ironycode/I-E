import test from "node:test";
import assert from "node:assert/strict";
import { OneDriveClient, SyncConflictError } from "../js/onedrive.js";

const config = {
  graphBaseUrl: "https://graph.microsoft.com/v1.0",
  storageFileName: "patrimoine.json"
};

function graphMock(initialETag = "etag-1") {
  const calls = [];
  const current = {
    id: "file-1",
    name: "patrimoine.json",
    eTag: initialETag
  };
  const versions = { id: "folder-1", name: "versions", folder: {} };
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url, options });
    const method = options.method || "GET";
    if (url.endsWith("/me/drive/special/approot")) {
      return Response.json({ id: "root" });
    }
    if (url.endsWith("/me/drive/special/approot/children") && method === "GET") {
      return Response.json({ value: [current, versions] });
    }
    if (url.includes("/me/drive/items/file-1/content") && method === "GET") {
      return Response.json({ format: "i-e-encrypted-v1", data: "ancien" });
    }
    if (url.includes("/me/drive/items/folder-1/children/") && method === "PUT") {
      return Response.json({ id: "version-1", eTag: "version-etag" });
    }
    if (url.includes("/me/drive/items/file-1/content") && method === "PUT") {
      return Response.json({ ...current, eTag: "etag-2" });
    }
    throw new Error(`Requête inattendue : ${method} ${url}`);
  };
  return { calls, fetchImpl };
}

test("archive la version précédente avant une mise à jour", async () => {
  const mock = graphMock();
  const client = new OneDriveClient(config, { accessToken: "token", fetchImpl: mock.fetchImpl });
  const result = await client.push({ format: "i-e-encrypted-v1", data: "nouveau" }, "etag-1");
  assert.equal(result.eTag, "etag-2");
  const writes = mock.calls.filter(call => call.options.method === "PUT");
  assert.equal(writes.length, 2);
  assert.match(writes[0].url, /folder-1\/children/);
  assert.match(writes[1].url, /file-1\/content/);
});

test("bloque l’écrasement en cas de conflit", async () => {
  const mock = graphMock("etag-recent");
  const client = new OneDriveClient(config, { accessToken: "token", fetchImpl: mock.fetchImpl });
  await assert.rejects(
    client.push({ data: "local" }, "etag-ancien"),
    SyncConflictError
  );
  assert.equal(mock.calls.filter(call => call.options.method === "PUT").length, 0);
});

test("refuse d’écraser un fichier distant inconnu", async () => {
  const mock = graphMock("etag-distant");
  const client = new OneDriveClient(config, { accessToken: "token", fetchImpl: mock.fetchImpl });
  await assert.rejects(client.push({ data: "local" }, null), SyncConflictError);
});
