import { createStorage } from "./storage.js";
import {
  createEncryptionSession,
  decryptEnvelope,
  decryptWithSession,
  encryptWithSession
} from "./crypto.js";
import { MicrosoftAuth } from "./microsoft.js";
import { OneDriveClient, SyncConflictError } from "./onedrive.js";
import {
  addSavingsTransaction,
  createVault,
  normalizeVault,
  recordSnapshot,
  removeVaultItem,
  upsertVaultItem
} from "./model.js";
import { csvTemplate, exportCsv, importCsv } from "./csv.js";
import { createChartOptions, normalizeChartOptions } from "./forecast.js";
import { downloadText, escapeHtml, readFileText } from "./utils.js";
import {
  renderApp,
  renderCreateVault,
  renderItemFields,
  renderRecovery,
  renderUnlock,
  renderWelcome
} from "./views.js";

const app = document.querySelector("#app");
const itemDialog = document.querySelector("#item-dialog");
const itemForm = document.querySelector("#item-form");
const itemFields = document.querySelector("#dialog-fields");
const itemTitle = document.querySelector("#dialog-title");
const itemError = document.querySelector("#dialog-error");
const infoDialog = document.querySelector("#info-dialog");
const infoContent = document.querySelector("#info-content");
const fileInput = document.querySelector("#file-input");
const toastElement = document.querySelector("#toast");
const CSV_TYPES = ["savings", "investments", "properties"];
const COLLECTIONS = {
  savings: "savings",
  investments: "investments",
  properties: "properties"
};
const TITLES = {
  savings: "Compte d’épargne",
  investments: "Investissement",
  properties: "Bien immobilier",
  transaction: "Mouvement d’épargne"
};

function preference() {
  try {
    return localStorage.getItem("i-e-persist-local") !== "false";
  } catch {
    return true;
  }
}

const state = {
  config: null,
  storage: createStorage(),
  vault: null,
  session: null,
  mode: "local",
  currentView: "dashboard",
  chart: createChartOptions(),
  auth: null,
  oneDrive: null,
  remoteETag: null,
  dirty: false,
  persistLocal: preference(),
  pending: null,
  editing: null,
  fileAction: null,
  recoveryKey: null,
  conflict: null,
  syncMessage: "",
  microsoftConfigured: false,
  lastEnvelope: null
};

let toastTimer;

function toast(message, error = false) {
  clearTimeout(toastTimer);
  toastElement.textContent = message;
  toastElement.className = error ? "toast error" : "toast";
  toastElement.hidden = false;
  toastTimer = setTimeout(() => {
    toastElement.hidden = true;
  }, 6000);
}

function handleError(error) {
  toast(error instanceof Error ? error.message : "Une erreur inattendue est survenue.", true);
}

function showInfo(title, content) {
  document.querySelector("#info-title").textContent = title;
  infoContent.innerHTML = content;
  infoDialog.showModal();
}

function showWelcome(error = "", message = "") {
  app.innerHTML = renderWelcome({
    microsoftConfigured: state.microsoftConfigured,
    autonomous: Boolean(state.config?.autonomous),
    persistLocal: state.persistLocal,
    error,
    message
  });
}

function render() {
  if (!state.vault || !state.session) {
    showWelcome();
    return;
  }
  app.innerHTML = renderApp(state);
}

function showCreate(mode) {
  state.mode = mode;
  app.innerHTML = renderCreateVault(mode);
}

function showUnlock(envelope, mode, options = {}) {
  state.pending = {
    envelope,
    mode,
    eTag: options.eTag || null,
    importing: Boolean(options.importing)
  };
  app.innerHTML = renderUnlock({
    mode,
    importing: Boolean(options.importing),
    message: options.message || ""
  });
}

async function saveLocal(envelope) {
  if (state.persistLocal) {
    await state.storage.saveLocal(envelope);
  }
}

async function openLocal() {
  state.mode = "local";
  state.oneDrive = null;
  state.remoteETag = null;
  const envelope = state.persistLocal ? await state.storage.loadLocal() : null;
  if (envelope) {
    showUnlock(envelope, "local");
  } else {
    showCreate("local");
  }
}

async function login() {
  if (!state.auth) {
    throw new Error("Configurez d’abord microsoftClientId dans config.json.");
  }
  const url = await state.auth.beginSignIn();
  window.location.assign(url);
}

function oneDrive() {
  if (!state.auth || !state.oneDrive) {
    throw new Error("Connectez-vous d’abord à OneDrive.");
  }
  state.oneDrive.setAccessToken(state.auth.getAccessToken());
  return state.oneDrive;
}

async function startOneDrive() {
  state.mode = "onedrive";
  state.oneDrive = new OneDriveClient(state.config, {
    accessToken: state.auth.getAccessToken()
  });
  const remote = await oneDrive().pull();
  if (remote.envelope) {
    showUnlock(remote.envelope, "onedrive", { eTag: remote.eTag });
    return;
  }
  const local = state.persistLocal ? await state.storage.loadLocal() : null;
  if (local) {
    showUnlock(local, "onedrive", {
      eTag: null,
      message: "Aucun fichier distant n’existe encore. Les données locales seront envoyées vers OneDrive après déverrouillage."
    });
    return;
  }
  showCreate("onedrive");
}

async function pushEnvelope(envelope) {
  try {
    const result = await oneDrive().push(envelope, state.remoteETag);
    state.remoteETag = result.eTag;
    state.dirty = false;
    state.conflict = null;
    state.syncMessage = "Synchronisation OneDrive terminée.";
  } catch (error) {
    if (error instanceof SyncConflictError) {
      state.conflict = { envelope };
      state.dirty = true;
      state.syncMessage = error.message;
      return;
    }
    throw error;
  }
}

async function persistAndRender() {
  const envelope = await encryptWithSession(state.vault, state.session);
  state.lastEnvelope = envelope;
  await saveLocal(envelope);
  state.dirty = state.mode === "onedrive";
  if (state.mode === "onedrive") {
    await pushEnvelope(envelope);
  }
  render();
}

async function pullRemote() {
  if (state.conflict && !window.confirm("Remplacer les données locales par la version OneDrive ? Exportez d’abord votre version locale si nécessaire.")) {
    return;
  }
  const remote = await oneDrive().pull();
  if (!remote.envelope) {
    state.syncMessage = "Aucun fichier de données sur OneDrive.";
    render();
    return;
  }
  if (!state.conflict && state.dirty && remote.eTag !== state.remoteETag) {
    state.conflict = { envelope: await encryptWithSession(state.vault, state.session) };
    state.syncMessage = "La version OneDrive et la version locale ont toutes les deux changé.";
    render();
    return;
  }
  if (!state.conflict && remote.eTag === state.remoteETag) {
    state.syncMessage = "Les données sont déjà à jour.";
    render();
    return;
  }
  try {
    const data = await decryptWithSession(remote.envelope, state.session);
    state.vault = normalizeVault(data);
    state.chart = createChartOptions();
    state.remoteETag = remote.eTag;
    state.conflict = null;
    state.dirty = false;
    state.syncMessage = "Version OneDrive chargée.";
    await saveLocal(remote.envelope);
    render();
  } catch {
    showUnlock(remote.envelope, "onedrive", {
      eTag: remote.eTag,
      message: "Cette version distante nécessite votre phrase secrète ou votre clé de récupération."
    });
  }
}

async function exportBackup() {
  if (!state.vault || !state.session) {
    throw new Error("Déverrouillez d’abord un coffre.");
  }
  const envelope = await encryptWithSession(state.vault, state.session);
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  downloadText(
    `i-e-sauvegarde-${timestamp}-r${state.vault.revision}.json`,
    JSON.stringify(envelope, null, 2),
    "application/json;charset=utf-8"
  );
}

function openItemDialog(type, id = null) {
  const collection = COLLECTIONS[type];
  const item = collection && id
    ? state.vault[collection].find(candidate => candidate.id === id)
    : type === "investments" ? { currency: state.vault.baseCurrency } : {};
  if (collection && id && !item) {
    throw new Error("Élément introuvable.");
  }
  state.editing = { type, id, accountId: type === "transaction" ? id : null };
  itemTitle.textContent = `${id && type !== "transaction" ? "Modifier" : "Ajouter"} · ${TITLES[type]}`;
  itemError.textContent = "";
  itemFields.innerHTML = renderItemFields(type, item || {});
  itemDialog.showModal();
}

async function deleteItem(type, id) {
  const collection = COLLECTIONS[type];
  if (!collection) {
    throw new Error("Type d’élément inconnu.");
  }
  const item = state.vault[collection].find(candidate => candidate.id === id);
  if (!window.confirm(`Supprimer « ${item?.name || "cet élément"} » ?`)) {
    return;
  }
  state.vault = removeVaultItem(state.vault, collection, id);
  await persistAndRender();
  toast("Élément supprimé.");
}

async function handleItemSubmit() {
  const data = Object.fromEntries(new FormData(itemForm).entries());
  const { type, id, accountId } = state.editing;
  if (type === "transaction") {
    state.vault = addSavingsTransaction(state.vault, accountId, data);
  } else {
    const collection = COLLECTIONS[type];
    const existing = id ? state.vault[collection].find(candidate => candidate.id === id) : null;
    const payload = { ...existing, ...data, id: id || undefined };
    payload.partnerShare = Number(data.partnerShare || 0) / 100;
    if (type === "savings" || type === "investments") {
      payload.annualReturnRate = Number(data.annualReturnRate || 0) / 100;
    }
    if (type === "properties") {
      payload.vacancyRate = Number(data.vacancyRate || 0) / 100;
      payload.annualGrowthRate = Number(data.annualGrowthRate || 0) / 100;
      payload.annualLoanRate = Number(data.annualLoanRate || 0) / 100;
    }
    if (type === "investments") {
      payload.updatedAt = new Date().toISOString();
    }
    state.vault = upsertVaultItem(state.vault, collection, payload);
  }
  itemDialog.close();
  await persistAndRender();
  toast("Modification enregistrée.");
}

async function handleFile(file) {
  const action = state.fileAction;
  state.fileAction = null;
  fileInput.value = "";
  if (!action || !file) {
    return;
  }
  const content = await readFileText(file);
  if (action.kind === "backup") {
    const envelope = JSON.parse(content);
    showUnlock(envelope, state.vault ? state.mode : "local", {
      importing: true,
      eTag: state.remoteETag,
      message: "Déverrouillez la sauvegarde pour la restaurer."
    });
    return;
  }
  const result = importCsv(state.vault, action.type, content);
  state.vault = result.vault;
  await persistAndRender();
  toast(`${result.imported} ligne(s) importée(s).`);
  if (result.errors.length) {
    showInfo("Lignes non importées", `<ul>${result.errors.map(error => `<li>${escapeHtml(error)}</li>`).join("")}</ul>`);
  }
}

async function handleAction(action, element) {
  const { type, id, view } = element.dataset;
  if (action === "open-local") {
    await openLocal();
  } else if (action === "login-onedrive") {
    await login();
  } else if (action === "back") {
    lock();
  } else if (action === "nav") {
    if (Object.keys(COLLECTIONS).includes(view) || ["dashboard", "forecast", "data"].includes(view)) {
      state.currentView = view;
      state.syncMessage = "";
      render();
    }
  } else if (action === "add") {
    openItemDialog(type);
  } else if (action === "edit") {
    openItemDialog(type, id);
  } else if (action === "transaction") {
    openItemDialog("transaction", id);
  } else if (action === "delete") {
    await deleteItem(type, id);
  } else if (action === "close-dialog") {
    element.closest("dialog")?.close();
  } else if (action === "record-snapshot") {
    state.vault = recordSnapshot(state.vault);
    await persistAndRender();
    toast("Instantané enregistré.");
  } else if (action === "chart-reset") {
    state.chart = createChartOptions();
    render();
  } else if (action === "export-csv" && CSV_TYPES.includes(type)) {
    downloadText(`i-e-${type}-${new Date().toISOString().slice(0, 10)}.csv`, exportCsv(state.vault, type), "text/csv;charset=utf-8");
  } else if (action === "csv-template" && CSV_TYPES.includes(type)) {
    downloadText(`i-e-modele-${type}.csv`, csvTemplate(type), "text/csv;charset=utf-8");
  } else if (action === "import-csv" && CSV_TYPES.includes(type)) {
    state.fileAction = { kind: "csv", type };
    fileInput.accept = ".csv,text/csv";
    fileInput.click();
  } else if (action === "export-backup") {
    await exportBackup();
  } else if (action === "import-backup") {
    state.fileAction = { kind: "backup" };
    fileInput.accept = ".json,application/json";
    fileInput.click();
  } else if (action === "sync") {
    const envelope = await encryptWithSession(state.vault, state.session);
    state.lastEnvelope = envelope;
    await saveLocal(envelope);
    await pushEnvelope(envelope);
    render();
  } else if (action === "pull-remote") {
    await pullRemote();
  } else if (action === "signout") {
    lock();
  } else if (action === "reset-local") {
    if (window.confirm("Effacer définitivement la copie chiffrée de ce navigateur ? La copie OneDrive ne sera pas supprimée.")) {
      await state.storage.clearLocal();
      lock("Copie locale effacée.");
    }
  } else if (action === "copy-recovery") {
    await navigator.clipboard.writeText(state.recoveryKey);
    toast("Clé copiée.");
  } else if (action === "download-recovery") {
    downloadText("i-e-cle-recuperation.txt", `${state.recoveryKey}\n`, "text/plain;charset=utf-8");
  } else if (action === "finish-recovery") {
    state.recoveryKey = null;
    await persistAndRender();
    toast("Coffre créé.");
  }
}

function lock(message = "Coffre verrouillé.") {
  state.auth?.signOut();
  state.vault = null;
  state.session = null;
  state.oneDrive = null;
  state.remoteETag = null;
  state.pending = null;
  state.conflict = null;
  state.dirty = false;
  state.syncMessage = "";
  state.recoveryKey = null;
  state.lastEnvelope = null;
  state.editing = null;
  state.fileAction = null;
  state.currentView = "dashboard";
  state.chart = createChartOptions();
  showWelcome("", message);
}

async function handleForm(form) {
  const data = Object.fromEntries(new FormData(form).entries());
  if (form.dataset.form === "chart-controls") {
    const accounts = {};
    form.querySelectorAll("[data-chart-account]").forEach(input => {
      accounts[input.dataset.chartAccount] = input.checked;
    });
    const types = {};
    form.querySelectorAll("[data-chart-type]").forEach(input => {
      types[input.dataset.chartType] = input.checked;
    });
    state.chart = normalizeChartOptions({
      duration: data.duration,
      mode: data.mode,
      owner: data.owner,
      showGlobal: data.showGlobal === "on",
      types,
      accounts
    });
    render();
    return;
  }
  if (form.dataset.form === "create-vault") {
    if (data.passphrase !== data.confirmation) {
      throw new Error("Les deux phrases secrètes ne correspondent pas.");
    }
    const { session, recoveryKey } = await createEncryptionSession(
      data.passphrase,
      state.config.pbkdf2Iterations
    );
    state.session = session;
    state.vault = createVault();
    state.chart = createChartOptions();
    state.mode = data.mode;
    state.recoveryKey = recoveryKey;
    state.remoteETag = null;
    state.dirty = true;
    state.conflict = null;
    app.innerHTML = renderRecovery(recoveryKey);
    return;
  }
  if (form.dataset.form === "unlock") {
    const pending = state.pending;
    if (!pending) {
      throw new Error("Aucune sauvegarde à déverrouiller.");
    }
    const credential = data.credentialType === "recovery"
      ? { recoveryKey: data.credential }
      : { passphrase: data.credential };
    const result = await decryptEnvelope(pending.envelope, credential);
    state.session = result.session;
    state.vault = normalizeVault(result.data);
    state.chart = createChartOptions();
    state.mode = pending.mode;
    state.remoteETag = pending.eTag;
    state.pending = null;
    state.conflict = null;
    state.currentView = "dashboard";
    state.dirty = pending.importing || (state.mode === "onedrive" && !pending.eTag);
    await saveLocal(pending.envelope);
    if (pending.importing || state.dirty) {
      await persistAndRender();
      toast(pending.importing ? "Sauvegarde restaurée." : "Coffre déverrouillé.");
    } else {
      state.syncMessage = "Coffre déverrouillé.";
      render();
    }
  }
}

document.addEventListener("click", async event => {
  const element = event.target.closest("[data-action]");
  if (!element || element.dataset.action === "toggle-cache") {
    return;
  }
  event.preventDefault();
  element.disabled = true;
  try {
    await handleAction(element.dataset.action, element);
  } catch (error) {
    handleError(error);
  } finally {
    element.disabled = false;
  }
});

document.addEventListener("submit", async event => {
  const form = event.target;
  if (form !== itemForm && !form.dataset.form) {
    return;
  }
  event.preventDefault();
  const submit = form.querySelector("[type='submit']");
  submit.disabled = true;
  itemError.textContent = "";
  try {
    if (form === itemForm) {
      await handleItemSubmit();
    } else {
      await handleForm(form);
    }
  } catch (error) {
    if (form === itemForm) {
      itemError.textContent = error.message;
    } else {
      handleError(error);
    }
  } finally {
    submit.disabled = false;
  }
});

document.addEventListener("change", async event => {
  try {
    if (event.target === fileInput) {
      await handleFile(fileInput.files[0]);
    } else if (event.target.dataset.action === "toggle-cache") {
      state.persistLocal = event.target.checked;
      try {
        localStorage.setItem("i-e-persist-local", String(state.persistLocal));
      } catch {
        toast("La préférence ne peut pas être conservée dans ce navigateur.", true);
      }
      if (!state.persistLocal) {
        try {
          await state.storage.clearLocal();
          toast("Copie locale désactivée et effacée.");
        } catch {
          toast("Mode mémoire activé. La copie locale n’a pas pu être effacée ; exportez vos données avant de fermer.", true);
        }
      } else if (state.vault && state.session) {
        await saveLocal(await encryptWithSession(state.vault, state.session));
        toast("Copie locale chiffrée activée.");
      }
    }
  } catch (error) {
    handleError(error);
  }
});

async function loadConfig() {
  if (globalThis.I_E_CONFIG) {
    return globalThis.I_E_CONFIG;
  }
  const response = await fetch("config.json", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Impossible de charger config.json.");
  }
  return response.json();
}

async function initialize() {
  try {
    state.config = await loadConfig();
    state.microsoftConfigured = Boolean(state.config.microsoftClientId) && !state.config.autonomous;
    if (state.microsoftConfigured) {
      state.auth = new MicrosoftAuth(state.config, {
        redirectUri: state.config.redirectUri || `${window.location.origin}${window.location.pathname}`
      });
    }
    const url = new URL(window.location.href);
    if (url.searchParams.has("code") || url.searchParams.has("error")) {
      if (!state.auth) {
        throw new Error("La connexion Microsoft n’est pas configurée.");
      }
      app.innerHTML = "<main class=\"auth-layout\"><p class=\"auth-card\">Connexion Microsoft en cours…</p></main>";
      await state.auth.handleCallback(window.location.href);
      window.history.replaceState(null, "", window.location.pathname);
      await startOneDrive();
    } else {
      showWelcome();
    }
  } catch (error) {
    showWelcome(error.message);
  }
}

initialize();
