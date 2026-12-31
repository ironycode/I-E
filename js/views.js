import {
  calculateInvestment,
  calculateProperty,
  calculateTotals,
  getAllocation,
  ownershipFactor
} from "./model.js";
import { buildChartData, CHART_TYPES, createChartOptions, normalizeChartOptions } from "./forecast.js";
import { renderLineChart } from "./charts.js";
import { escapeHtml, formatCurrency, formatNumber, formatPercent, localDateTimeLabel } from "./utils.js";

const VIEW_LABELS = {
  dashboard: "Tableau de bord",
  forecast: "Courbes & prévisions",
  savings: "Épargne",
  investments: "Investissements",
  properties: "Immobilier",
  data: "Données & synchronisation"
};

function percentValue(value) {
  return Number((Number(value ?? 0) * 100).toFixed(4));
}

function ownershipLabel(item) {
  if (item.hasOwnershipData === false || item.partnerShare === null) {
    return "Quote-part inconnue";
  }
  const partner = ownershipFactor(item, "partner");
  return `Toi : ${formatPercent((1 - partner) * 100)} · Compagne : ${formatPercent(partner * 100)}`;
}

function ownershipAmountLabel(item, value, currency) {
  if (item.hasOwnershipData === false || item.partnerShare === null) {
    return "Répartition inconnue";
  }
  return `Toi : ${formatCurrency(value * ownershipFactor(item, "user"), currency)} · Compagne : ${formatCurrency(value * ownershipFactor(item, "partner"), currency)}`;
}

function ownershipHelp() {
  return `<p class="field-help">Ta quote-part est le complément à 100 %. La valeur et la dette éventuelle sont réparties au prorata.</p>`;
}

function input(name, label, value = "", options = {}) {
  const attributes = [
    `name="${name}"`,
    `type="${options.type || "text"}"`,
    `value="${escapeHtml(value)}"`,
    options.required ? "required" : "",
    options.min !== undefined ? `min="${options.min}"` : "",
    options.max !== undefined ? `max="${options.max}"` : "",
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
  const userTotals = calculateTotals(vault, "user");
  const partnerTotals = calculateTotals(vault, "partner");
  const currency = vault.baseCurrency;
  const allocation = getAllocation(vault);
  const allocationTotal = allocation.reduce((sum, item) => sum + Math.max(0, item.value), 0);
  const ownershipRows = [
    ["Épargne", totals.savings, userTotals.savings, partnerTotals.savings],
    ["Investissements", totals.investments, userTotals.investments, partnerTotals.investments],
    ["Immobilier (valeur brute)", totals.realEstate, userTotals.realEstate, partnerTotals.realEstate],
    ["Crédits immobiliers (à déduire)", totals.debt, userTotals.debt, partnerTotals.debt],
    ["Patrimoine net", totals.netWorth, userTotals.netWorth, partnerTotals.netWorth]
  ];
  const snapshots = [...vault.snapshots].reverse();
  return `<section>
    <div class="section-heading"><div><p class="eyebrow">Vue globale</p><h1>Tableau de bord</h1></div><button data-action="record-snapshot">Enregistrer l’état du jour</button></div>
    <div class="metrics-grid">
      ${metric("Patrimoine net global", formatCurrency(totals.netWorth, currency), "100 % · actifs moins crédits")}
      ${metric("Ta part nette", formatCurrency(userTotals.netWorth, currency), "Quote-part utilisateur")}
      ${metric("Part nette de ta compagne", formatCurrency(partnerTotals.netWorth, currency), "Quote-part compagne")}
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
    <article class="panel ownership-panel"><h2>Répartition entre toi et ta compagne</h2><p>Le global reste à 100 %. Chaque ligne applique la quote-part de chaque actif ; pour l’immobilier, la dette est répartie au prorata de la valeur.</p><div class="table-scroll"><table><thead><tr><th>Catégorie</th><th>Global (100 %)</th><th>Ta part</th><th>Part de ta compagne</th></tr></thead><tbody>${ownershipRows.map(([label, all, user, partner]) => `<tr><td>${escapeHtml(label)}</td><td>${escapeHtml(formatCurrency(all, currency))}</td><td>${escapeHtml(formatCurrency(user, currency))}</td><td>${escapeHtml(formatCurrency(partner, currency))}</td></tr>`).join("")}</tbody></table></div></article>
    <article class="panel"><h2>Évolution du patrimoine net</h2>${renderHistoryChart(vault.snapshots)}
      ${snapshots.length ? `<div class="table-scroll"><table><thead><tr><th>Date</th><th>Patrimoine net</th><th>Ta part nette</th><th>Part compagne nette</th><th>Épargne</th><th>Investissements</th><th>Immobilier</th><th>Dettes</th></tr></thead><tbody>${snapshots.slice(0, 5).map(snapshot => `<tr><td>${escapeHtml(snapshot.date)}</td><td>${escapeHtml(formatCurrency(snapshot.netWorth, currency))}</td><td>${Number.isFinite(snapshot.userNetWorth) ? escapeHtml(formatCurrency(snapshot.userNetWorth, currency)) : "—"}</td><td>${Number.isFinite(snapshot.partnerNetWorth) ? escapeHtml(formatCurrency(snapshot.partnerNetWorth, currency)) : "—"}</td><td>${escapeHtml(formatCurrency(snapshot.savings, currency))}</td><td>${escapeHtml(formatCurrency(snapshot.investments, currency))}</td><td>${escapeHtml(formatCurrency(snapshot.realEstate, currency))}</td><td>${escapeHtml(formatCurrency(snapshot.debt, currency))}</td></tr>`).join("")}</tbody></table></div>` : ""}
    </article>
  </section>`;
}

function chartTypeLabel(type) {
  return CHART_TYPES.find(candidate => candidate.id === type)?.label || "Patrimoine global";
}

function chartEndpoint(series, projected) {
  const points = projected ? series.projectedPoints : series.actualPoints;
  return points.length ? points[points.length - 1] : null;
}

function renderChartLegend(series, currency) {
  return `<div class="chart-legend" aria-label="Légende des courbes">${series.map(candidate => {
    const endpoint = chartEndpoint(candidate, true) || chartEndpoint(candidate, false);
    return `<div class="chart-legend-item"><svg class="chart-swatch" viewBox="0 0 24 4" aria-hidden="true"><line x1="0" y1="2" x2="24" y2="2" stroke="${escapeHtml(candidate.color)}" stroke-width="4" /></svg><span><strong>${escapeHtml(candidate.label)}</strong><small>${escapeHtml(chartTypeLabel(candidate.type))}${endpoint ? ` · ${escapeHtml(formatCurrency(endpoint.value, currency))}` : ""}</small></span></div>`;
  }).join("")}</div>`;
}

function renderForecast(state) {
  const vault = state.vault;
  const currency = vault.baseCurrency;
  const options = normalizeChartOptions(state.chart || createChartOptions());
  const data = buildChartData(vault, { ...options, today: new Date() });
  const globalSeries = data.series.find(candidate => candidate.type === "global");
  const globalEndpoint = globalSeries ? chartEndpoint(globalSeries, true) || chartEndpoint(globalSeries, false) : null;
  const totals = calculateTotals(vault, options.owner);
  const monthlySavings = vault.savings.reduce((sum, account) => sum + account.monthlyContribution * ownershipFactor(account, options.owner), 0);
  const ownerLabels = {
    all: "Global (100 %)",
    user: "Ma part",
    partner: "Part de ma compagne"
  };
  const currentNetLabel = options.owner === "user"
    ? "Ta part nette actuelle"
    : options.owner === "partner" ? "Part nette actuelle de ta compagne" : "Patrimoine net actuel";
  const modeLabels = {
    combined: "Historique et prévision",
    history: "Historique constaté",
    projection: "Prévision"
  };
  const durationLabel = options.mode === "history" ? "Profondeur d’historique (années)" : "Horizon de prévision (années)";
  const durationHelp = options.mode === "history"
    ? "La durée définit la période de regard en arrière à partir d’aujourd’hui."
    : options.mode === "combined"
      ? "Tout l’historique enregistré est affiché, puis la prévision sur l’horizon choisi."
      : "La durée définit le nombre d’années projetées à partir de la valeur actuelle.";
  const emptyMessage = options.mode === "history" && !data.hasHistory
    ? "Aucun instantané n’est enregistré. Cliquez sur « Enregistrer l’état du jour » pour commencer l’historique."
    : options.mode === "history" && options.owner !== "all" && !data.hasOwnershipHistory
      ? "Aucun instantané ne contient de quote-part exploitable pour cette vision. Enregistrez un nouvel état après avoir renseigné les quotes-parts."
      : options.mode === "history" && !data.hasDetailedHistory
        ? "Les instantanés existants ne contiennent pas le détail par compte. Enregistrez un nouvel état pour afficher les courbes individuelles."
        : "Aucun compte ne correspond aux filtres sélectionnés.";
  const chart = data.series.length ? renderLineChart(data.series, currency) : "";
  const hasChart = Boolean(chart);
  return `<section>
    <div class="section-heading"><div><p class="eyebrow">Vision patrimoniale</p><h1>Courbes & prévisions</h1></div><button data-action="record-snapshot">Enregistrer l’état du jour</button></div>
    <p class="section-summary">Comparez chaque compte et le total des comptes cochés sur une durée choisie. Les traits pleins représentent les valeurs constatées ; les pointillés représentent les projections.</p>
    <form class="panel chart-controls" data-form="chart-controls">
      <div class="chart-control-grid">
        ${input("duration", durationLabel, options.duration, { type: "number", min: 1, max: 50, step: 1, required: true })}
        ${select("mode", "Affichage", options.mode, [["combined", "Historique + prévision"], ["history", "Historique seulement"], ["projection", "Prévision seulement"]])}
        ${select("owner", "Vision du patrimoine", options.owner, [["all", ownerLabels.all], ["user", ownerLabels.user], ["partner", ownerLabels.partner]])}
        <label class="checkbox-field chart-global-toggle"><input type="checkbox" name="showGlobal" ${options.showGlobal ? "checked" : ""}> Afficher la courbe globale</label>
      </div>
      <p class="field-help">${escapeHtml(durationHelp)}</p>
      <fieldset class="chart-filter-group"><legend>Types de comptes</legend><div class="chart-filter-list">${CHART_TYPES.map(type => `<label class="checkbox-field"><input type="checkbox" data-chart-type="${type.id}" ${options.types[type.id] !== false ? "checked" : ""}> ${escapeHtml(type.label)}</label>`).join("")}</div></fieldset>
      <fieldset class="chart-filter-group"><legend>Comptes affichés</legend>${data.accounts.length ? `<div class="chart-account-filters">${data.accounts.map(account => `<label class="checkbox-field chart-account-filter"><input type="checkbox" data-chart-account="${escapeHtml(account.key)}" ${options.accounts[account.key] !== false ? "checked" : ""}><span><strong>${escapeHtml(account.name)}</strong><small>${escapeHtml(chartTypeLabel(account.type))} · ${account.isCurrent ? escapeHtml(formatCurrency(account.ownerValue ?? account.currentValue, currency)) : "historique seulement"}</small><small>${escapeHtml(ownershipLabel(account))}</small></span></label>`).join("")}</div>` : empty("Ajoutez un compte pour afficher ses courbes.")}</fieldset>
      <div class="toolbar chart-actions"><button class="primary" type="submit">Appliquer les filtres</button><button type="button" data-action="chart-reset">Réinitialiser</button></div>
    </form>
    <div class="metrics-grid chart-metrics">
      ${metric(currentNetLabel, formatCurrency(totals.netWorth, currency), `${ownerLabels[options.owner]} · tous les comptes, sans filtre`)}
      ${metric(options.mode === "history" ? "Dernière valeur affichée" : "Valeur à l’horizon", globalEndpoint ? formatCurrency(globalEndpoint.value, currency) : "—", globalEndpoint ? globalEndpoint.date : options.showGlobal ? "Aucune valeur avec ces filtres" : "Courbe globale masquée")}
      ${metric("Versements mensuels prévus", formatCurrency(monthlySavings, currency), `${ownerLabels[options.owner]} · comptes d’épargne`)}
      ${metric("Comptes dans le graphique", String(data.series.filter(candidate => candidate.type !== "global").length), modeLabels[options.mode])}
    </div>
    <article class="panel chart-panel"><div class="section-heading"><div><p class="eyebrow">${escapeHtml(modeLabels[options.mode])}</p><h2>Évolution du ${escapeHtml(data.startDate)} au ${escapeHtml(data.endDate)}</h2></div></div>
      ${hasChart ? chart : empty(emptyMessage)}
      ${hasChart ? renderChartLegend(data.series, currency) : ""}
    </article>
    ${hasChart ? `<article class="panel"><h2>Valeurs aux extrémités</h2><div class="table-scroll"><table><thead><tr><th>Courbe</th><th>Type</th><th>Première date</th><th>Première valeur</th><th>Dernière date</th><th>Dernière valeur</th></tr></thead><tbody>${data.series.map(candidate => {
      const points = [...candidate.actualPoints, ...candidate.projectedPoints].sort((left, right) => left.date.localeCompare(right.date));
      const first = points[0];
      const last = points[points.length - 1];
      return `<tr><td><strong>${escapeHtml(candidate.label)}</strong></td><td>${escapeHtml(chartTypeLabel(candidate.type))}</td><td>${escapeHtml(first.date)}</td><td>${escapeHtml(formatCurrency(first.value, currency))}</td><td>${escapeHtml(last.date)}</td><td>${escapeHtml(formatCurrency(last.value, currency))}</td></tr>`;
    }).join("")}</tbody></table></div></article>` : ""}
    <p class="notice"><strong>Hypothèses de prévision :</strong> taux annuels bornés entre −100 % et +100 %, convertis en taux mensuels équivalents et composés mensuellement ; versements d’épargne ajoutés en fin de mois. Hors fiscalité et inflation. Pour l’immobilier, les intérêts mensuels sont calculés sur le capital restant dû au taux annuel divisé par 12, puis la mensualité est ventilée entre intérêts et capital. La dernière échéance est plafonnée au solde ; une mensualité inférieure aux intérêts produit un amortissement négatif signalé. Les loyers et charges ne sont pas capitalisés. Les versements mensuels sont des hypothèses, pas des mouvements bancaires automatiques.</p>
    <p class="notice"><strong>Quotes-parts :</strong> la vision globale conserve 100 % des actifs et des dettes. Les visions « Ma part » et « Part de ma compagne » appliquent la quote-part à la valeur et à la dette. Les instantanés sans quote-part ne sont pas arbitrairement attribués à l’une ou l’autre personne.</p>
    ${data.hasLoanShortfall ? `<p class="notice error" role="alert"><strong>Crédit à vérifier :</strong> au moins une mensualité ne couvre pas les intérêts estimés. Le capital restant dû peut augmenter dans la projection (amortissement négatif).</p>` : ""}
    ${options.owner === "all" && vault.snapshots.some(snapshot => !Array.isArray(snapshot.accounts)) ? `<p class="notice">Les instantanés enregistrés avant cette version ne contiennent pas le détail par compte : ils alimentent seulement la courbe globale non filtrée. Ils sont ignorés pour les courbes individuelles et les totaux filtrés. Enregistrez un nouvel instantané pour constituer l’historique individuel.</p>` : ""}
    ${options.owner !== "all" && data.hasIncompleteOwnershipHistory ? `<p class="notice">Les points ou totaux dont la quote-part est absente sont ignorés dans cette vision par personne, mais restent visibles dans la vision globale.</p>` : ""}
  </section>`;
}

function renderSavings(vault) {
  const currency = vault.baseCurrency;
  return `<section>
    <div class="section-heading"><div><p class="eyebrow">Liquidités et projets</p><h1>Épargne</h1></div></div>
    ${toolbar("savings")}
    ${vault.savings.length ? `<div class="table-scroll"><table><thead><tr><th>Compte</th><th>Solde</th><th>Quote-part</th><th>Rendement annuel</th><th>Versement mensuel</th><th>Objectif</th><th>Progression</th><th>Actions</th></tr></thead><tbody>${vault.savings.map(account => {
      const progress = account.goalAmount > 0 ? Math.max(0, Math.min(100, account.balance / account.goalAmount * 100)) : null;
      return `<tr><td><strong>${escapeHtml(account.name)}</strong>${account.goalDate ? `<small>Objectif : ${escapeHtml(account.goalDate)}</small>` : ""}</td><td>${escapeHtml(formatCurrency(account.balance, currency))}</td><td>${escapeHtml(ownershipLabel(account))}<small>${escapeHtml(ownershipAmountLabel(account, account.balance, currency))}</small></td><td>${escapeHtml(formatPercent(account.annualReturnRate * 100))}</td><td>${escapeHtml(formatCurrency(account.monthlyContribution, currency))}<small>prévision uniquement</small></td><td>${account.goalAmount > 0 ? escapeHtml(formatCurrency(account.goalAmount, currency)) : "—"}</td><td>${progress === null ? "—" : `<progress max="100" value="${progress}" aria-label="Progression de ${escapeHtml(account.name)}"></progress><small>${formatPercent(progress)}</small>`}</td><td>${actions("savings", account.id, `<button data-action="transaction" data-id="${escapeHtml(account.id)}">Mouvement</button>`)}</td></tr>
        <tr class="details-row"><td colspan="8"><details><summary>Historique des mouvements (${account.transactions.length})</summary>${account.transactions.length ? `<ul class="transaction-list">${[...account.transactions].reverse().map(transaction => `<li><span>${escapeHtml(transaction.date)} · ${transaction.type === "deposit" ? "Versement" : "Retrait"}${transaction.note ? ` · ${escapeHtml(transaction.note)}` : ""}</span><strong>${transaction.type === "deposit" ? "+" : "−"}${escapeHtml(formatCurrency(transaction.amount, currency))}</strong></li>`).join("")}</ul>` : empty("Aucun mouvement enregistré.")}</details></td></tr>`;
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
    ${vault.investments.length ? `<div class="table-scroll"><table><thead><tr><th>Nom</th><th>Type</th><th>Quantité</th><th>Prix d’achat</th><th>Prix actuel</th><th>Rendement annuel</th><th>Valeur</th><th>Quote-part</th><th>Performance</th><th>Actions</th></tr></thead><tbody>${vault.investments.map(investment => {
      const result = calculateInvestment(investment);
      return `<tr><td><strong>${escapeHtml(investment.name)}</strong><small>${escapeHtml(investment.currency)}</small></td><td>${escapeHtml(investment.type)}</td><td>${escapeHtml(formatNumber(investment.quantity, 6))}</td><td>${escapeHtml(formatCurrency(investment.purchasePrice, investment.currency))}</td><td>${escapeHtml(formatCurrency(investment.currentPrice, investment.currency))}</td><td>${escapeHtml(formatPercent(investment.annualReturnRate * 100))}</td><td>${escapeHtml(formatCurrency(result.currentValue, investment.currency))}</td><td>${escapeHtml(ownershipLabel(investment))}<small>${escapeHtml(ownershipAmountLabel(investment, result.currentValue, investment.currency))}</small></td><td class="${result.gain >= 0 ? "positive" : "negative"}">${escapeHtml(formatCurrency(result.gain, investment.currency))}<small>${formatPercent(result.gainPercent)}</small></td><td>${actions("investments", investment.id)}</td></tr>`;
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
      const hasLoan = property.loanAmount > 0 || property.loanOutstanding > 0 || property.annualLoanRate > 0 || property.monthlyLoanPayment > 0;
      return `<article class="property-card"><div class="property-heading"><div><span class="badge">${property.usage === "rental" ? "Location" : "Résidence principale"}</span><h2>${escapeHtml(property.name)}</h2></div>${actions("properties", property.id)}</div>
        ${property.address ? `<p>${escapeHtml(property.address)}</p>` : ""}
        <p class="field-help">Montants de la carte à 100 % ; la quote-part répartit aussi la valeur nette, la dette et le cash-flow.</p>
        <dl class="summary-list">
          <div><dt>Valeur actuelle (100 %)</dt><dd>${escapeHtml(formatCurrency(property.currentValue, currency))}</dd></div>
          <div><dt>Quote-part</dt><dd>${escapeHtml(ownershipLabel(property))}<small>${escapeHtml(ownershipAmountLabel(property, result.equity, currency))}</small><small>Dette : ${escapeHtml(ownershipAmountLabel(property, property.loanOutstanding, currency))}</small></dd></div>
          <div><dt>Appréciation annuelle moyenne</dt><dd>${escapeHtml(formatPercent(property.annualGrowthRate * 100))}</dd></div>
          <div><dt>Coût d’acquisition</dt><dd>${escapeHtml(formatCurrency(result.totalPurchaseCost, currency))}</dd></div>
          <div><dt>Capital restant dû</dt><dd>${escapeHtml(formatCurrency(property.loanOutstanding, currency))}</dd></div>
          <div><dt>Valeur nette du bien</dt><dd>${escapeHtml(formatCurrency(result.equity, currency))}</dd></div>
          <div><dt>Cash-flow mensuel (100 %, mensualité saisie)</dt><dd class="${result.monthlyCashFlow >= 0 ? "positive" : "negative"}">${escapeHtml(formatCurrency(result.monthlyCashFlow, currency))}<small>${escapeHtml(ownershipAmountLabel(property, result.monthlyCashFlow, currency))}</small></dd></div>
        </dl>
        ${hasLoan ? `<section class="loan-breakdown"><h3>Crédit — ventilation mensuelle à 100 %</h3><dl class="summary-list">
          <div><dt>Taux annuel du crédit</dt><dd>${escapeHtml(formatPercent(property.annualLoanRate * 100))}</dd></div>
          <div><dt>Mensualité saisie (intérêts + capital)</dt><dd>${escapeHtml(formatCurrency(property.monthlyLoanPayment, currency))}</dd></div>
          <div><dt>Intérêts estimés ce mois</dt><dd>${escapeHtml(formatCurrency(result.monthlyLoanInterest, currency))}</dd></div>
          <div><dt>Capital remboursé ce mois</dt><dd>${escapeHtml(formatCurrency(result.monthlyLoanCapital, currency))}</dd></div>
          <div><dt>Paiement réel ce mois</dt><dd>${escapeHtml(formatCurrency(result.monthlyLoanPaymentActual, currency))}<small>Dernière échéance plafonnée au solde et aux intérêts</small></dd></div>
          <div><dt>Capital restant dû après ce mois</dt><dd>${escapeHtml(formatCurrency(result.nextLoanOutstanding, currency))}</dd></div>
        </dl>${result.monthlyLoanShortfall > 0 ? `<p class="notice error" role="alert"><strong>Amortissement négatif :</strong> la mensualité ne couvre pas ${escapeHtml(formatCurrency(result.monthlyLoanShortfall, currency))} d’intérêts. Le capital restant dû augmentera si cette situation persiste.</p>` : ""}</section>` : ""}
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
    dashboard: () => renderDashboard(state.vault),
    forecast: () => renderForecast(state),
    savings: () => renderSavings(state.vault),
    investments: () => renderInvestments(state.vault),
    properties: () => renderProperties(state.vault),
    data: () => renderData(state)
  };
  const renderView = views[state.currentView] || views.dashboard;
  return renderShell(state, renderView());
}

export function renderItemFields(type, item = {}) {
  if (type === "savings") {
    return [
      input("name", "Nom du compte", item.name || "", { required: true }),
      input("balance", "Solde initial ou actuel", item.balance ?? 0, { type: "number", step: "0.01", required: true }),
      input("partnerShare", "Quote-part de ta compagne (%)", percentValue(item.partnerShare), { type: "number", min: 0, max: 100, step: "0.01" }),
      ownershipHelp(),
      input("annualReturnRate", "Rendement annuel moyen (%)", percentValue(item.annualReturnRate), { type: "number", min: -100, max: 100, step: "0.01" }),
      input("monthlyContribution", "Versement mensuel prévu (€)", item.monthlyContribution ?? 0, { type: "number", min: 0, step: "0.01" }),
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
      input("partnerShare", "Quote-part de ta compagne (%)", percentValue(item.partnerShare), { type: "number", min: 0, max: 100, step: "0.01" }),
      ownershipHelp(),
      input("annualReturnRate", "Rendement annuel moyen (%)", percentValue(item.annualReturnRate), { type: "number", min: -100, max: 100, step: "0.01" }),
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
      input("partnerShare", "Quote-part de ta compagne (%)", percentValue(item.partnerShare), { type: "number", min: 0, max: 100, step: "0.01" }),
      ownershipHelp(),
      input("annualGrowthRate", "Appréciation annuelle moyenne (%)", percentValue(item.annualGrowthRate), { type: "number", min: -100, max: 100, step: "0.01" }),
      input("loanAmount", "Montant initial du crédit", item.loanAmount ?? 0, { type: "number", min: 0, step: "0.01" }),
      input("loanOutstanding", "Capital restant dû", item.loanOutstanding ?? 0, { type: "number", min: 0, step: "0.01" }),
      input("annualLoanRate", "Taux annuel du crédit (%)", percentValue(item.annualLoanRate), { type: "number", min: 0, max: 100, step: "0.01" }),
      input("monthlyLoanPayment", "Mensualité de crédit (intérêts + capital)", item.monthlyLoanPayment ?? 0, { type: "number", min: 0, step: "0.01" }),
      input("monthlyRent", "Loyer mensuel brut", item.monthlyRent ?? 0, { type: "number", min: 0, step: "0.01" }),
      input("monthlyCharges", "Charges mensuelles", item.monthlyCharges ?? 0, { type: "number", min: 0, step: "0.01" }),
      input("vacancyRate", "Vacance locative (%)", percentValue(item.vacancyRate), { type: "number", min: 0, step: "0.01" })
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
