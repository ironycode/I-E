import {
  calculateInvestment,
  calculateProperty,
  calculateTotals,
  getAllocation
} from "./model.js";
import { escapeHtml, formatCurrency, formatNumber, formatPercent, localDateTimeLabel } from "./utils.js";

const VIEW_LABELS = {
  dashboard: "Tableau de bord",
  savings: "Épargne",
  investments: "Investissements",
  properties: "Immobilier",
  data: "Données & synchronisation"
};

function input(name, label, value = "", options = {}) {
  const attributes = [
    `name="${name}"`,
    `type="${options.type || "text"}"`,
    `value="${escapeHtml(value)}"`,
    options.required ? "required" : "",
    options.min !== undefined ? `min="${options.min}"` : "",
    options.step !== undefined ? `step="${options.step}"` : "",
    options.autocomplete ? `autocomplete="${options.autocomplete}"` : ""
  ].filter(Boolean).join(" ");
  return `<label class="field"><span>${escapeHtml(label)}</span><input ${attributes}></label>`;
}

function select(name, label, value, options) {
  return `<label class="field"><span>${escapeHtml(label)}</span><select name="${name}">${options.map(option => {
    const optionValue = Array.isArray(option) ? option[0] : option;
    const optionLabel = Array.isArray(option) ? option[1] : option;
    return `<option value="${escapeHtml(optionValue)}" ${optionValue === value ? "selected" : ""}>${escapeHtml(optionLabel)}</option>`;
  }).join("")}</select></label>`;
}

function toolbar(type) {
  return `<div class="toolbar">
    <button class="primary" data-action="add" data-type="${type}">Ajouter</button>
    <button data-action="import-csv" data-type="${type}">Importer CSV</button>
    <button data-action="export-csv" data-type="${type}">Exporter CSV</button>
    <button data-action="csv-template" data-type="${type}">Modèle CSV</button>
  </div>`;
}

function empty(message) {
  return `<p class="empty">${escapeHtml(message)}</p>`;
}

function actions(type, id, extra = "") {
  return `<div class="row-actions">
    ${extra}
    <button data-action="edit" data-type="${type}" data-id="${escapeHtml(id)}">Modifier</button>
    <button class="danger-link" data-action="delete" data-type="${type}" data-id="${escapeHtml(id)}">Supprimer</button>
  </div>`;
}

export function renderWelcome({ microsoftConfigured, autonomous = false, persistLocal, error = "", message = "" }) {
  return `<main class="welcome" id="main-content">
    <section class="hero">
      <p class="eyebrow">I-E · Suivi patrimonial</p>
      <h1>Votre patrimoine, chiffré et ${autonomous ? "portable" : "synchronisé"}.</h1>
      <p class="lead">Suivez votre épargne, vos investissements, votre résidence principale et vos biens locatifs depuis un navigateur, sans installation.</p>
      <div class="welcome-actions">
        <button class="primary large" data-action="open-local">Ouvrir le mode local</button>
        ${autonomous ? "" : `<button class="large" data-action="login-onedrive" ${microsoftConfigured ? "" : "disabled"}>Se connecter à OneDrive</button>`}
        <button class="large secondary" data-action="import-backup">Restaurer une sauvegarde</button>
      </div>
      <label class="checkbox-field"><input type="checkbox" data-action="toggle-cache" ${persistLocal ? "checked" : ""}> Conserver une copie chiffrée dans ce navigateur</label>
      ${autonomous ? `<p class="notice"><strong>Version autonome, sans serveur ni Entra.</strong> Pour passer d’un PC à l’autre, exportez le JSON chiffré, déposez-le dans OneDrive via son site web, puis importez-le sur l’autre poste.</p>` : microsoftConfigured ? "" : `<p class="notice">La connexion OneDrive nécessite un identifiant client Microsoft dans <code>config.json</code>. Le mode local reste entièrement utilisable.</p>`}
      ${message ? `<p class="notice success">${escapeHtml(message)}</p>` : ""}
      ${error ? `<p class="notice error" role="alert">${escapeHtml(error)}</p>` : ""}
    </section>
    <section class="security-grid" aria-label="Sécurité">
      <article><h2>Chiffrement local</h2><p>Vos données sont chiffrées dans le navigateur avec AES-GCM avant toute sauvegarde.</p></article>
      <article><h2>Double accès</h2><p>Une phrase secrète et une clé de récupération permettent de déverrouiller votre coffre.</p></article>
      <article><h2>${autonomous ? "Aucun appel réseau" : "Permissions minimales"}</h2><p>${autonomous ? "Le fichier autonome ne contacte aucun service. Les échanges OneDrive sont exclusivement manuels." : "OneDrive ne reçoit que des données chiffrées dans le dossier isolé de l’application."}</p></article>
    </section>
  </main>`;
}

export function renderCreateVault(mode) {
  return `<main class="auth-layout" id="main-content">
    <form class="auth-card" data-form="create-vault">
      <input type="hidden" name="mode" value="${escapeHtml(mode)}">
      <p class="eyebrow">Nouveau coffre</p>
      <h1>Créez votre phrase secrète</h1>
      <p>Elle doit contenir au moins 12 caractères. Elle n’est jamais stockée. Une clé de récupération vous sera affichée une seule fois.</p>
      ${input("passphrase", "Phrase secrète", "", { type: "password", required: true, autocomplete: "new-password" })}
      ${input("confirmation", "Confirmer la phrase secrète", "", { type: "password", required: true, autocomplete: "new-password" })}
      <button class="primary" type="submit">Créer mon coffre chiffré</button>
      <button type="button" data-action="back">Retour</button>
    </form>
  </main>`;
}

export function renderUnlock({ mode, importing = false, message = "" }) {
  return `<main class="auth-layout" id="main-content">
    <form class="auth-card" data-form="unlock">
      <p class="eyebrow">Coffre chiffré</p>
      <h1>Déverrouiller les données</h1>
      <p>${importing ? "La restauration remplacera les données actuelles après déchiffrement." : mode === "onedrive" ? "Utilisez les identifiants de chiffrement de votre coffre OneDrive." : "Utilisez les identifiants de chiffrement de ce navigateur."}</p>
      ${message ? `<p class="notice">${escapeHtml(message)}</p>` : ""}
      ${select("credentialType", "Méthode", "passphrase", [["passphrase", "Phrase secrète"], ["recovery", "Clé de récupération"]])}
      ${input("credential", "Phrase secrète ou clé de récupération", "", { type: "password", required: true, autocomplete: "off" })}
      <button class="primary" type="submit">Déverrouiller</button>
      <button type="button" data-action="back">Retour</button>
    </form>
  </main>`;
}

export function renderRecovery(recoveryKey) {
  return `<main class="auth-layout" id="main-content">
    <section class="auth-card">
      <p class="eyebrow">Sauvegarde indispensable</p>
      <h1>Votre clé de récupération</h1>
      <p>Conservez cette clé hors de l’application, par exemple dans un gestionnaire de mots de passe. Elle permet de récupérer le coffre si vous oubliez votre phrase secrète. Elle ne sera plus affichée.</p>
      <code class="recovery-key">${escapeHtml(recoveryKey)}</code>
      <div class="toolbar">
        <button data-action="copy-recovery">Copier</button>
        <button data-action="download-recovery">Télécharger</button>
      </div>
      <button class="primary" data-action="finish-recovery">J’ai sauvegardé ma clé, continuer</button>
    </section>
  </main>`;
}

function renderConflict(state) {
  if (!state.conflict) {
    return "";
  }
  return `<section class="notice error conflict" role="alert">
    <strong>Conflit de synchronisation détecté.</strong>
    <p>La version OneDrive a changé. Exportez votre version locale avant de la remplacer.</p>
    <div class="toolbar">
      <button data-action="export-backup">Exporter ma version locale</button>
      <button data-action="pull-remote">Utiliser la version OneDrive</button>
    </div>
  </section>`;
}

function renderShell(state, content) {
  return `<div class="app-shell">
    <header class="topbar">
      <div><strong>I-E</strong><span class="topbar-subtitle">Suivi patrimonial</span></div>
      <div class="session-actions">
        <span class="badge">${state.mode === "onedrive" ? "OneDrive" : "Mode local"}</span>
        <button data-action="signout">Verrouiller</button>
      </div>
    </header>
    <nav class="main-nav" aria-label="Navigation principale">
      ${Object.entries(VIEW_LABELS).map(([view, label]) => `<button data-action="nav" data-view="${view}" ${state.currentView === view ? "aria-current=\"page\"" : ""}>${label}</button>`).join("")}
    </nav>
    ${state.syncMessage ? `<p class="notice ${state.conflict ? "error" : "success"}">${escapeHtml(state.syncMessage)}</p>` : ""}
    ${renderConflict(state)}
    <main class="content" id="main-content">${content}</main>
    <footer class="footer">Révision ${state.vault.revision} · Dernière modification ${escapeHtml(localDateTimeLabel(new Date(state.vault.updatedAt)))}</footer>
  </div>`;
}

function metric(label, value, detail = "") {
  return `<article class="metric"><h2>${escapeHtml(label)}</h2><strong>${escapeHtml(value)}</strong>${detail ? `<p>${escapeHtml(detail)}</p>` : ""}</article>`;
}

function renderHistoryChart(snapshots) {
  if (snapshots.length < 2) {
    return empty("Enregistrez au moins deux instants pour visualiser l’évolution du patrimoine net.");
  }
  const width = 680;
  const height = 240;
  const padding = 24;
  const values = snapshots.map(snapshot => snapshot.netWorth);
  const minimum = Math.min(...values, 0);
  const maximum = Math.max(...values, 0);
  const range = maximum - minimum || 1;
  const points = snapshots.map((snapshot, index) => {
    const x = padding + index * (width - 2 * padding) / (snapshots.length - 1);
    const y = height - padding - (snapshot.netWorth - minimum) / range * (height - 2 * padding);
    return { x, y, snapshot };
  });
  return `<svg class="history-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Évolution du patrimoine net">
    <title>Évolution du patrimoine net</title>
    <line x1="${padding}" y1="${height - padding}" x2="${width - padding}" y2="${height - padding}" stroke="#cbd5e1" />
    <polyline points="${points.map(point => `${point.x},${point.y}`).join(" ")}" fill="none" stroke="#2563eb" stroke-width="3" />
    ${points.map(point => `<circle cx="${point.x}" cy="${point.y}" r="4" fill="#2563eb"><title>${escapeHtml(point.snapshot.date)} : ${escapeHtml(formatCurrency(point.snapshot.netWorth))}</title></circle>`).join("")}
  </svg>`;
}

function renderDashboard(vault) {
  const totals = calculateTotals(vault);
  const currency = vault.baseCurrency;
  const allocation = getAllocation(vault);
  const allocationTotal = allocation.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  const snapshots = [...vault.snapshots].reverse();
  return `<section>
    <div class="section-heading"><div><p class="eyebrow">Vue globale</p><h1>Tableau de bord</h1></div><button data-action="record-snapshot">Enregistrer l’état du jour</button></div>
    <div class="metrics-grid">
      ${metric("Patrimoine net", formatCurrency(totals.netWorth, currency), "Actifs moins crédits immobiliers")}
      ${metric("Actifs totaux", formatCurrency(totals.totalAssets, currency))}
      ${metric("Crédits immobiliers", formatCurrency(totals.debt, currency))}
      ${metric("Plus ou moins-value", formatCurrency(totals.investmentGain, currency), "Investissements")}
    </div>
    <div class="dashboard-grid">
      <article class="panel"><h2>Répartition des actifs</h2>
        ${allocation.map(item => `<div class="allocation-row"><div><span>${escapeHtml(item.label)}</span><strong>${escapeHtml(formatCurrency(item.value, currency))}</strong></div><progress max="${Math.max(1, allocationTotal)}" value="${Math.max(0, item.value)}" aria-label="${escapeHtml(item.label)}"></progress><small>${allocationTotal > 0 ? formatPercent(Math.max(0, item.value) / allocationTotal * 100) : "—"}</small></div>`).join("")}
      </article>
      <article class="panel"><h2>Synthèse</h2><dl class="summary-list">
        <div><dt>Épargne</dt><dd>${escapeHtml(formatCurrency(totals.savings, currency))}</dd></div>
        <div><dt>Investissements</dt><dd>${escapeHtml(formatCurrency(totals.investments, currency))}</dd></div>
        <div><dt>Résidence principale</dt><dd>${escapeHtml(formatCurrency(totals.primaryResidence, currency))}</dd></div>
        <div><dt>Immobilier locatif</dt><dd>${escapeHtml(formatCurrency(totals.rental, currency))}</dd></div>
      </dl></article>
    </div>
    <article class="panel"><h2>Évolution du patrimoine net</h2>${renderHistoryChart(vault.snapshots)}
      ${snapshots.length ? `<div class="table-scroll"><table><thead><tr><th>Date</th><th>Patrimoine net</th><th>Épargne</th><th>Investissements</th><th>Immobilier</th><th>Dettes</th></tr></thead><tbody>${snapshots.slice(0, 5).map(snapshot => `<tr><td>${escapeHtml(snapshot.date)}</td><td>${escapeHtml(formatCurrency(snapshot.netWorth, currency))}</td><td>${escapeHtml(formatCurrency(snapshot.savings, currency))}</td><td>${escapeHtml(formatCurrency(snapshot.investments, currency))}</td><td>${escapeHtml(formatCurrency(snapshot.realEstate, currency))}</td><td>${escapeHtml(formatCurrency(snapshot.debt, currency))}</td></tr>`).join("")}</tbody></table></div>` : ""}
    </article>
  </section>`;
}

function renderSavings(vault) {
  const currency = vault.baseCurrency;
  return `<section>
    <div class="section-heading"><div><p class="eyebrow">Liquidités et projets</p><h1>Épargne</h1></div></div>
    ${toolbar("savings")}
    ${vault.savings.length ? `<div class="table-scroll"><table><thead><tr><th>Compte</th><th>Solde</th><th>Objectif</th><th>Progression</th><th>Actions</th></tr></thead><tbody>${vault.savings.map(account => {
      const progress = account.goalAmount > 0 ? Math.max(0, Math.min(100, account.balance / account.goalAmount * 100)) : null;
      return `<tr><td><strong>${escapeHtml(account.name)}</strong>${account.goalDate ? `<small>Objectif : ${escapeHtml(account.goalDate)}</small>` : ""}</td><td>${escapeHtml(formatCurrency(account.balance, currency))}</td><td>${account.goalAmount > 0 ? escapeHtml(formatCurrency(account.goalAmount, currency)) : "—"}</td><td>${progress === null ? "—" : `<progress max="100" value="${progress}" aria-label="Progression de ${escapeHtml(account.name)}"></progress><small>${formatPercent(progress)}</small>`}</td><td>${actions("savings", account.id, `<button data-action="transaction" data-id="${escapeHtml(account.id)}">Mouvement</button>`)}</td></tr>
        <tr class="details-row"><td colspan="5"><details><summary>Historique des mouvements (${account.transactions.length})</summary>${account.transactions.length ? `<ul class="transaction-list">${[...account.transactions].reverse().map(transaction => `<li><span>${escapeHtml(transaction.date)} · ${transaction.type === "deposit" ? "Versement" : "Retrait"}${transaction.note ? ` · ${escapeHtml(transaction.note)}` : ""}</span><strong>${transaction.type === "deposit" ? "+" : "−"}${escapeHtml(formatCurrency(transaction.amount, currency))}</strong></li>`).join("")}</ul>` : empty("Aucun mouvement enregistré.")}</details></td></tr>`;
    }).join("")}</tbody></table></div>` : empty("Ajoutez un compte d’épargne ou importez un fichier CSV.")}
  </section>`;
}

function renderInvestments(vault) {
  const currency = vault.baseCurrency;
  const totals = calculateTotals(vault);
  return `<section>
    <div class="section-heading"><div><p class="eyebrow">Portefeuille</p><h1>Investissements</h1></div></div>
    ${toolbar("investments")}
    <p class="section-summary">Valeur actuelle : <strong>${escapeHtml(formatCurrency(totals.investments, currency))}</strong> · Capital investi : <strong>${escapeHtml(formatCurrency(totals.investedCapital, currency))}</strong> · Performance latente : <strong>${escapeHtml(formatCurrency(totals.investmentGain, currency))}</strong></p>
    ${vault.investments.length ? `<div class="table-scroll"><table><thead><tr><th>Nom</th><th>Type</th><th>Quantité</th><th>Prix d’achat</th><th>Prix actuel</th><th>Valeur</th><th>Performance</th><th>Actions</th></tr></thead><tbody>${vault.investments.map(investment => {
      const result = calculateInvestment(investment);
      return `<tr><td><strong>${escapeHtml(investment.name)}</strong><small>${escapeHtml(investment.currency)}</small></td><td>${escapeHtml(investment.type)}</td><td>${escapeHtml(formatNumber(investment.quantity, 6))}</td><td>${escapeHtml(formatCurrency(investment.purchasePrice, investment.currency))}</td><td>${escapeHtml(formatCurrency(investment.currentPrice, investment.currency))}</td><td>${escapeHtml(formatCurrency(result.currentValue, investment.currency))}</td><td class="${result.gain >= 0 ? "positive" : "negative"}">${escapeHtml(formatCurrency(result.gain, investment.currency))}<small>${formatPercent(result.gainPercent)}</small></td><td>${actions("investments", investment.id)}</td></tr>`;
    }).join("")}</tbody></table></div>` : empty("Ajoutez une action, un ETF, une crypto ou un autre investissement.")}
  </section>`;
}

function renderProperties(vault) {
  const currency = vault.baseCurrency;
  return `<section>
    <div class="section-heading"><div><p class="eyebrow">Patrimoine immobilier</p><h1>Immobilier</h1></div></div>
    ${toolbar("properties")}
    ${vault.properties.length ? `<div class="property-grid">${vault.properties.map(property => {
      const result = calculateProperty(property);
      return `<article class="property-card"><div class="property-heading"><div><span class="badge">${property.usage === "rental" ? "Location" : "Résidence principale"}</span><h2>${escapeHtml(property.name)}</h2></div>${actions("properties", property.id)}</div>
        ${property.address ? `<p>${escapeHtml(property.address)}</p>` : ""}
        <dl class="summary-list">
          <div><dt>Valeur actuelle</dt><dd>${escapeHtml(formatCurrency(property.currentValue, currency))}</dd></div>
          <div><dt>Coût d’acquisition</dt><dd>${escapeHtml(formatCurrency(result.totalPurchaseCost, currency))}</dd></div>
          <div><dt>Capital restant dû</dt><dd>${escapeHtml(formatCurrency(property.loanOutstanding, currency))}</dd></div>
          <div><dt>Valeur nette du bien</dt><dd>${escapeHtml(formatCurrency(result.equity, currency))}</dd></div>
          <div><dt>Cash-flow mensuel</dt><dd class="${result.monthlyCashFlow >= 0 ? "positive" : "negative"}">${escapeHtml(formatCurrency(result.monthlyCashFlow, currency))}</dd></div>
        </dl>
        ${property.usage === "rental" ? `<div class="rental-metrics"><span>Loyer net de vacance : <strong>${escapeHtml(formatCurrency(result.monthlyRentNet, currency))}</strong></span><span>Rendement : <strong>${formatPercent(result.rentalYield)}</strong></span><span>Cash-on-cash : <strong>${formatPercent(result.cashOnCash)}</strong></span></div>` : ""}
      </article>`;
    }).join("")}</div>` : empty("Ajoutez votre résidence principale ou un bien locatif.")}
  </section>`;
}

function renderData(state) {
  const vault = state.vault;
  const autonomous = Boolean(state.config?.autonomous);
  return `<section>
    <div class="section-heading"><div><p class="eyebrow">Confidentialité et portabilité</p><h1>Données & synchronisation</h1></div></div>
    <div class="dashboard-grid">
      <article class="panel"><h2>Session</h2><dl class="summary-list"><div><dt>Mode</dt><dd>${autonomous ? "HTML autonome" : state.mode === "onedrive" ? "OneDrive" : "Local"}</dd></div><div><dt>Révision</dt><dd>${vault.revision}</dd></div><div><dt>État</dt><dd>${state.mode === "onedrive" ? (state.dirty ? "Modifications à synchroniser" : "Synchronisé") : state.persistLocal ? "Copie locale" : "Mémoire uniquement"}</dd></div></dl>
        ${state.mode === "onedrive" ? `<div class="toolbar"><button class="primary" data-action="sync">Envoyer vers OneDrive</button><button data-action="pull-remote">Récupérer OneDrive</button></div>` : `<p>Les données restent dans ce navigateur. Exportez une sauvegarde pour les transférer.</p>`}
      </article>
      <article class="panel"><h2>Copie sur ce poste</h2><label class="checkbox-field"><input type="checkbox" data-action="toggle-cache" ${state.persistLocal ? "checked" : ""}> Conserver une copie chiffrée dans ce navigateur</label><p>Décochez cette option sur un poste partagé ou professionnel. Les jetons Microsoft ne sont jamais persistés.</p></article>
    </div>
    ${autonomous ? `<article class="panel"><h2>Synchronisation manuelle OneDrive</h2><ol><li>Exportez la sauvegarde chiffrée après vos modifications.</li><li>Déposez ce fichier dans OneDrive via le site web, sans utiliser Microsoft Graph.</li><li>Sur l’autre PC, téléchargez le fichier puis choisissez <strong>Restaurer une sauvegarde</strong>.</li></ol><p>Importez toujours la version la plus récente avant de modifier les données. Le fichier HTML ne synchronise rien automatiquement.</p></article>` : ""}
    <article class="panel"><h2>Sauvegarde et restauration</h2><p>La sauvegarde JSON contient uniquement des données chiffrées. Conservez-la avec votre phrase secrète ou votre clé de récupération.</p><div class="toolbar"><button data-action="export-backup">Exporter la sauvegarde chiffrée</button><button data-action="import-backup">Restaurer une sauvegarde</button><button data-action="signout">Verrouiller le coffre</button><button class="danger" data-action="reset-local">Effacer la copie de ce navigateur</button></div></article>
    <article class="panel"><h2>Confidentialité</h2><p>Aucune phrase secrète, clé de récupération ou donnée en clair n’est envoyée automatiquement à OneDrive. Sur le PC professionnel, respectez les règles de votre employeur et utilisez une session navigateur séparée.</p></article>
  </section>`;
}

export function renderApp(state) {
  const views = {
    dashboard: renderDashboard,
    savings: renderSavings,
    investments: renderInvestments,
    properties: renderProperties,
    data: () => renderData(state)
  };
  const renderView = views[state.currentView] || renderDashboard;
  return renderShell(state, renderView(state.vault));
}

export function renderItemFields(type, item = {}) {
  if (type === "savings") {
    return [
      input("name", "Nom du compte", item.name || "", { required: true }),
      input("balance", "Solde initial ou actuel", item.balance ?? 0, { type: "number", step: "0.01", required: true }),
      input("goalAmount", "Objectif (€)", item.goalAmount ?? 0, { type: "number", min: 0, step: "0.01" }),
      input("goalDate", "Date de l’objectif", item.goalDate || "", { type: "date" })
    ].join("");
  }
  if (type === "investments") {
    return [
      input("name", "Nom", item.name || "", { required: true }),
      select("type", "Type", item.type || "etf", [["etf", "ETF"], ["stock", "Action"], ["crypto", "Crypto"], ["fund", "Fonds"], ["other", "Autre"]]),
      input("quantity", "Quantité", item.quantity ?? "", { type: "number", min: 0, step: "any", required: true }),
      input("purchasePrice", "Prix d’achat unitaire", item.purchasePrice ?? "", { type: "number", min: 0, step: "any", required: true }),
      input("currentPrice", "Prix actuel unitaire", item.currentPrice ?? "", { type: "number", min: 0, step: "any", required: true }),
      input("currency", "Devise", item.currency || "EUR", { required: true })
    ].join("");
  }
  if (type === "properties") {
    return [
      input("name", "Nom du bien", item.name || "", { required: true }),
      select("usage", "Usage", item.usage || "primary", [["primary", "Résidence principale"], ["rental", "Location"]]),
      input("address", "Adresse", item.address || ""),
      input("purchasePrice", "Prix d’achat", item.purchasePrice ?? 0, { type: "number", min: 0, step: "0.01", required: true }),
      input("purchaseExpenses", "Frais d’acquisition", item.purchaseExpenses ?? 0, { type: "number", min: 0, step: "0.01" }),
      input("currentValue", "Valeur actuelle", item.currentValue ?? 0, { type: "number", min: 0, step: "0.01", required: true }),
      input("loanAmount", "Montant initial du crédit", item.loanAmount ?? 0, { type: "number", min: 0, step: "0.01" }),
      input("loanOutstanding", "Capital restant dû", item.loanOutstanding ?? 0, { type: "number", min: 0, step: "0.01" }),
      input("monthlyLoanPayment", "Mensualité de crédit", item.monthlyLoanPayment ?? 0, { type: "number", min: 0, step: "0.01" }),
      input("monthlyRent", "Loyer mensuel brut", item.monthlyRent ?? 0, { type: "number", min: 0, step: "0.01" }),
      input("monthlyCharges", "Charges mensuelles", item.monthlyCharges ?? 0, { type: "number", min: 0, step: "0.01" }),
      input("vacancyRate", "Vacance locative (%)", (item.vacancyRate ?? 0) * 100, { type: "number", min: 0, step: "0.01" })
    ].join("");
  }
  if (type === "transaction") {
    return [
      input("amount", "Montant", "", { type: "number", min: "0.01", step: "0.01", required: true }),
      select("type", "Type de mouvement", "deposit", [["deposit", "Versement"], ["withdrawal", "Retrait"]]),
      input("date", "Date", new Date().toISOString().slice(0, 10), { type: "date", required: true }),
      input("note", "Note", "")
    ].join("");
  }
  throw new Error("Formulaire inconnu.");
}
