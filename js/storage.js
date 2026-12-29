export class MemoryStorage {
  constructor() {
    this.values = new Map();
  }

  async loadLocal() {
    const value = this.values.get("local");
    return value ? structuredClone(value) : null;
  }

  async saveLocal(envelope) {
    this.values.set("local", structuredClone(envelope));
  }

  async clearLocal() {
    this.values.delete("local");
  }
}

export class IndexedDBStorage {
  constructor(databaseName = "i-e") {
    this.databaseName = databaseName;
    this.databasePromise = null;
  }

  async database() {
    if (!this.databasePromise) {
      this.databasePromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(this.databaseName, 1);
        request.addEventListener("upgradeneeded", () => {
          if (!request.result.objectStoreNames.contains("vaults")) {
            request.result.createObjectStore("vaults");
          }
        });
        request.addEventListener("success", () => resolve(request.result));
        request.addEventListener("error", () => reject(request.error));
        request.addEventListener("blocked", () => reject(new Error("Base IndexedDB bloquée par un autre onglet.")));
      });
    }
    return this.databasePromise;
  }

  async request(mode, operation) {
    const database = await this.database();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction("vaults", mode);
      const store = transaction.objectStore("vaults");
      const request = operation(store);
      request.addEventListener("success", () => resolve(request.result));
      request.addEventListener("error", () => reject(request.error));
      transaction.addEventListener("abort", () => reject(transaction.error));
    });
  }

  async loadLocal() {
    return (await this.request("readonly", store => store.get("local"))) || null;
  }

  async saveLocal(envelope) {
    await this.request("readwrite", store => store.put(structuredClone(envelope), "local"));
  }

  async clearLocal() {
    await this.request("readwrite", store => store.delete("local"));
  }
}

export function createStorage() {
  return typeof indexedDB === "undefined" ? new MemoryStorage() : new IndexedDBStorage();
}
