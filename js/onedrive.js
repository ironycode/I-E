export class SyncConflictError extends Error {
  constructor(currentETag) {
    super("La version OneDrive a été modifiée depuis votre dernière synchronisation.");
    this.name = "SyncConflictError";
    this.currentETag = currentETag;
  }
}

export class OneDriveError extends Error {}

export class OneDriveClient {
  constructor(config, options = {}) {
    this.config = config;
    this.fetchImpl = options.fetchImpl || globalThis.fetch;
    this.accessToken = options.accessToken || null;
    this.fileName = config.storageFileName;
  }

  setAccessToken(accessToken) {
    this.accessToken = accessToken;
  }

  async request(path, options = {}) {
    if (!this.accessToken) {
      throw new OneDriveError("Jeton Microsoft absent.");
    }
    const headers = {
      Authorization: `Bearer ${this.accessToken}`,
      Accept: "application/json",
      ...options.headers
    };
    let body = options.body;
    if (body && typeof body !== "string") {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(body);
    }
    const response = await this.fetchImpl(`${this.config.graphBaseUrl}${path}`, {
      ...options,
      headers,
      body
    });
    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    if (!response.ok) {
      throw new OneDriveError(data?.error?.message || `Microsoft Graph a répondu ${response.status}.`);
    }
    return { data, response };
  }

  async initialize() {
    await this.request("/me/drive/special/approot");
  }

  async listChildren(path = "/me/drive/special/approot/children") {
    const { data } = await this.request(path);
    return data.value || [];
  }

  async findFile(name, path = "/me/drive/special/approot/children") {
    const children = await this.listChildren(path);
    return children.find(item => item.name === name) || null;
  }

  async download(item) {
    const { data } = await this.request(`/me/drive/items/${encodeURIComponent(item.id)}/content`);
    return typeof data === "string" ? JSON.parse(data) : data;
  }

  async uploadContent(path, content) {
    const { data } = await this.request(path, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: typeof content === "string" ? content : JSON.stringify(content)
    });
    return data;
  }

  async upload(name, content, itemId = null) {
    const path = itemId
      ? `/me/drive/items/${encodeURIComponent(itemId)}/content`
      : `/me/drive/special/approot/children/${encodeURIComponent(name)}/content`;
    return this.uploadContent(path, content);
  }

  async pull() {
    await this.initialize();
    const item = await this.findFile(this.fileName);
    if (!item) {
      return { envelope: null, item: null, eTag: null };
    }
    const envelope = await this.download(item);
    return { envelope, item, eTag: item.eTag || null };
  }

  async ensureVersionsFolder() {
    const existing = await this.findFile("versions");
    if (existing?.folder) {
      return existing;
    }
    try {
      const { data } = await this.request("/me/drive/special/approot/children", {
        method: "POST",
        body: {
          name: "versions",
          folder: {},
          "@microsoft.graph.conflictBehavior": "fail"
        }
      });
      return data;
    } catch (error) {
      const existingAfterConflict = await this.findFile("versions");
      if (existingAfterConflict?.folder) {
        return existingAfterConflict;
      }
      throw error;
    }
  }

  async push(envelope, expectedETag) {
    await this.initialize();
    const current = await this.findFile(this.fileName);
    if (current && current.eTag !== (expectedETag || null)) {
      throw new SyncConflictError(current.eTag);
    }
    if (current) {
      const previous = await this.download(current);
      const folder = await this.ensureVersionsFolder();
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      await this.uploadContent(
        `/me/drive/items/${encodeURIComponent(folder.id)}/children/${encodeURIComponent(`${timestamp}-${this.fileName}`)}/content`,
        previous
      );
    }
    const item = await this.upload(
      this.fileName,
      envelope,
      current?.id || null
    );
    return { item, eTag: item.eTag || null };
  }
}
