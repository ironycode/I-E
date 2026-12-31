import test from "node:test";
import assert from "node:assert/strict";
import { createVault, recordSnapshot, upsertVaultItem } from "../js/model.js";
import { renderApp, renderItemFields, renderWelcome } from "../js/views.js";

function fixture() {
  let vault = createVault();
  vault = upsertVaultItem(vault, "savings", {
    id: "s-1",
    name: "<script>alert(1)</script>",
    balance: 5000,
    annualReturnRate: 0.03,
    monthlyContribution: 100,
    goalAmount: 10000,
    transactions: [{ id: "t-1", date: "2026-01-01", type: "deposit", amount: 500, note: "Initial" }]
  });
  vault = upsertVaultItem(vault, "investments", {
    id: "i-1",
    name: "ETF Monde",
    type: "etf",
    quantity: 10,
    purchasePrice: 100,
    currentPrice: 120,
    annualReturnRate: 0.07,
    currency: "EUR"
  });
  vault = upsertVaultItem(vault, "properties", {
    id: "p-1",
    name: "Appartement",
    usage: "rental",
    purchasePrice: 200000,
    currentValue: 230000,
    annualGrowthRate: 0.02,
    loanOutstanding: 120000,
    monthlyLoanPayment: 700,
    monthlyRent: 900,
    monthlyCharges: 100,
    vacancyRate: 0.05
  });
  vault = recordSnapshot(vault, new Date("2026-01-01T12:00:00Z"));
  vault = recordSnapshot(vault, new Date("2026-02-01T12:00:00Z"));
  return vault;
}

test("affiche l’accueil avec le choix de persistance", () => {
  const html = renderWelcome({ microsoftConfigured: false, persistLocal: true });
  assert.match(html, /Ouvrir le mode local/);
  assert.match(html, /toggle-cache/);
  assert.match(html, /disabled/);
});

test("rend toutes les vues sans erreur et échappe les contenu saisis", () => {
  const vault = fixture();
  for (const currentView of ["dashboard", "forecast", "savings", "investments", "properties", "data"]) {
    const html = renderApp({
      vault,
      currentView,
      mode: "local",
      remoteETag: null,
      dirty: false,
      persistLocal: true,
      conflict: null,
      syncMessage: ""
    });
    assert.match(html, /app-shell/);
    assert.equal(html.includes("<script>alert(1)</script>"), false);
    if (currentView === "savings") {
      assert.equal(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"), true);
    }
  }
});

test("convertit la vacance en pourcentage dans le formulaire", () => {
  const html = renderItemFields("properties", { vacancyRate: 0.05 });
  assert.match(html, /name="vacancyRate" type="number" value="5"/);
});

test("affiche les hypothèses de prévision dans les formulaires et les listes", () => {
  const vault = fixture();
  const savingsForm = renderItemFields("savings", vault.savings[0]);
  const investmentForm = renderItemFields("investments", vault.investments[0]);
  const propertyForm = renderItemFields("properties", vault.properties[0]);
  assert.match(savingsForm, /name="annualReturnRate" type="number" value="3"/);
  assert.match(savingsForm, /name="monthlyContribution" type="number" value="100"/);
  assert.match(investmentForm, /name="annualReturnRate" type="number" value="7"/);
  assert.match(propertyForm, /name="annualGrowthRate" type="number" value="2"/);
  const state = {
    vault,
    mode: "local",
    persistLocal: true,
    conflict: null,
    syncMessage: "",
    chart: { duration: 2, mode: "projection", showGlobal: true, types: {}, accounts: {} }
  };
  const savings = renderApp({ ...state, currentView: "savings" });
  const investments = renderApp({ ...state, currentView: "investments" });
  const properties = renderApp({ ...state, currentView: "properties" });
  const forecast = renderApp({ ...state, currentView: "forecast" });
  assert.match(savings, /Rendement annuel/);
  assert.match(savings, /Versement mensuel/);
  assert.match(investments, /Rendement annuel/);
  assert.match(properties, /Appréciation annuelle moyenne/);
  assert.match(forecast, /chart-controls/);
  assert.match(forecast, /line-chart/);
  assert.match(forecast, /Horizon de prévision/);
  assert.match(forecast, /data-chart-type="savings"/);
  assert.match(forecast, /data-chart-account="savings:s-1"/);
});

test("explique l’absence d’historique au lieu de dessiner une fausse courbe", () => {
  const vault = createVault();
  const html = renderApp({
    vault,
    currentView: "forecast",
    mode: "local",
    persistLocal: true,
    conflict: null,
    syncMessage: "",
    chart: { duration: 1, mode: "history", showGlobal: true, types: {}, accounts: {} }
  });
  assert.match(html, /Aucun instantané n’est enregistré/);
  assert.doesNotMatch(html, /class="line-chart"/);
});

test("échappe les noms dans les filtres, la légende et le SVG", () => {
  const vault = fixture();
  const html = renderApp({
    vault,
    currentView: "forecast",
    mode: "local",
    persistLocal: true,
    conflict: null,
    syncMessage: "",
    chart: { duration: 1, mode: "projection", showGlobal: true, types: {}, accounts: {} }
  });
  assert.equal(html.includes("<script>alert(1)</script>"), false);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test("affiche les quotes-parts, les totaux par personne et la ventilation du crédit", () => {
  const vault = fixture();
  vault.savings[0].partnerShare = 0.5;
  vault.investments[0].partnerShare = 0.25;
  vault.properties[0].partnerShare = 0.5;
  vault.properties[0].annualLoanRate = 0.06;
  vault.properties[0].monthlyLoanPayment = 1000;
  const state = {
    vault,
    mode: "local",
    persistLocal: true,
    conflict: null,
    syncMessage: "",
    chart: { duration: 1, mode: "projection", owner: "partner", showGlobal: true, types: {}, accounts: {} }
  };
  const dashboard = renderApp({ ...state, currentView: "dashboard" });
  assert.match(dashboard, /Ta part nette/);
  assert.match(dashboard, /Part nette de ta compagne/);
  assert.match(dashboard, /Répartition entre toi et ta compagne/);
  const savings = renderApp({ ...state, currentView: "savings" });
  assert.match(savings, /Quote-part/);
  assert.match(savings, /Compagne :/);
  const investments = renderApp({ ...state, currentView: "investments" });
  assert.match(investments, /Quote-part/);
  const properties = renderApp({ ...state, currentView: "properties" });
  assert.match(properties, /Intérêts estimés ce mois/);
  assert.match(properties, /Capital remboursé ce mois/);
  assert.match(properties, /Capital restant dû après ce mois/);
  const forecast = renderApp({ ...state, currentView: "forecast" });
  assert.match(forecast, /name="owner"/);
  assert.match(forecast, /Part de ma compagne/);
  assert.match(forecast, /Quotes-parts/);
  const propertyForm = renderItemFields("properties", vault.properties[0]);
  assert.match(propertyForm, /name="partnerShare" type="number" value="50"/);
  assert.match(propertyForm, /name="annualLoanRate" type="number" value="6"/);
  assert.match(propertyForm, /intérêts \+ capital/);
});

test("avertit sur les intérêts impayés et les anciens instantanés sans quote-part", () => {
  const vault = fixture();
  vault.properties[0].annualLoanRate = 0.12;
  vault.properties[0].monthlyLoanPayment = 50;
  vault.snapshots = [{ date: "2025-01-01", netWorth: 1000, savings: 1000, investments: 0, realEstate: 0, debt: 0 }];
  const state = {
    vault,
    mode: "local",
    persistLocal: true,
    conflict: null,
    syncMessage: "",
    chart: { duration: 2, mode: "history", owner: "user", showGlobal: true, types: {}, accounts: {} }
  };
  const properties = renderApp({ ...state, currentView: "properties" });
  assert.match(properties, /Amortissement négatif/);
  const forecast = renderApp({ ...state, currentView: "forecast" });
  assert.match(forecast, /sans quote-part/);
  assert.match(forecast, /ignorés dans cette vision/);
});
