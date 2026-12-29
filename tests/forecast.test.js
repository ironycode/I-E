import test from "node:test";
import assert from "node:assert/strict";
import { createVault, normalizeVault, recordSnapshot, upsertVaultItem } from "../js/model.js";
import {
  buildChartData,
  chartAccountKey,
  createChartOptions,
  getChartAccounts,
  normalizeChartOptions,
  projectAccount
} from "../js/forecast.js";

const TODAY = "2026-01-15";

function closeTo(actual, expected, tolerance = 0.000001) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} ≠ ${expected}`);
}

function fixture() {
  let vault = createVault();
  vault = upsertVaultItem(vault, "savings", {
    id: "savings-1",
    name: "Livret",
    balance: 1000,
    annualReturnRate: 0.12,
    monthlyContribution: 100
  });
  vault = upsertVaultItem(vault, "investments", {
    id: "investment-1",
    name: "ETF",
    type: "etf",
    quantity: 10,
    purchasePrice: 100,
    currentPrice: 120,
    annualReturnRate: 0.1,
    currency: "EUR"
  });
  vault = upsertVaultItem(vault, "properties", {
    id: "property-1",
    name: "Maison",
    usage: "primary",
    currentValue: 200000,
    annualGrowthRate: 0.05,
    loanOutstanding: 50000
  });
  return vault;
}

function series(data, id) {
  const result = data.series.find(candidate => candidate.id === id);
  assert.ok(result, `Courbe absente : ${id}`);
  return result;
}

test("normalise les options de graphique et borne la durée", () => {
  assert.deepEqual(normalizeChartOptions({ duration: 0, mode: "invalid" }), {
    ...createChartOptions(),
    duration: 1,
    mode: "combined"
  });
  assert.equal(normalizeChartOptions({ duration: 100 }).duration, 50);
  assert.equal(normalizeChartOptions({ duration: 2.6 }).duration, 3);
  assert.equal(normalizeChartOptions({ showGlobal: false }).showGlobal, false);
  assert.deepEqual(normalizeChartOptions({ types: { savings: false } }).types, {
    savings: false,
    investments: true,
    properties: true
  });
});

test("capitalise le rendement annuel et ajoute les versements en fin de mois", () => {
  const values = projectAccount({
    isCurrent: true,
    currentValue: 1000,
    grossValue: 1000,
    annualRate: 0.12,
    monthlyContribution: 100,
    debt: 0
  }, 12);
  assert.equal(values.length, 13);
  assert.equal(values[0], 1000);
  closeTo(values[12], 2384.64979083532);
  const zeroRate = projectAccount({
    isCurrent: true,
    currentValue: 1000,
    grossValue: 1000,
    annualRate: 0,
    monthlyContribution: 100,
    debt: 0
  }, 3);
  assert.deepEqual(zeroRate, [1000, 1100, 1200, 1300]);
});

test("projète les investissements et la valeur nette immobilière avec une dette constante", () => {
  const investment = projectAccount({
    isCurrent: true,
    currentValue: 1200,
    grossValue: 1200,
    annualRate: 0.1,
    monthlyContribution: 0,
    debt: 0
  }, 12);
  closeTo(investment[12], 1320);
  const property = projectAccount({
    isCurrent: true,
    currentValue: 150000,
    grossValue: 200000,
    annualRate: 0.05,
    monthlyContribution: 0,
    debt: 50000
  }, 12);
  assert.equal(property[0], 150000);
  closeTo(property[12], 160000);
  assert.deepEqual(projectAccount({ isCurrent: false }, 12), []);
});

test("additionne les comptes dans la courbe globale sans doublon au jour J", () => {
  const data = buildChartData(fixture(), { today: TODAY, duration: 1, mode: "projection" });
  const global = series(data, "global");
  const savings = series(data, "savings:savings-1");
  const investment = series(data, "investments:investment-1");
  const property = series(data, "properties:property-1");
  assert.equal(global.actualPoints.length, 1);
  assert.equal(global.projectedPoints.length, 12);
  assert.equal(global.actualPoints[0].date, TODAY);
  assert.equal(global.projectedPoints[0].date, "2026-02-15");
  closeTo(global.actualPoints[0].value, 152200);
  closeTo(global.projectedPoints[11].value, 163704.64979083548);
  for (let month = 0; month < 12; month += 1) {
    closeTo(global.projectedPoints[month].value,
      savings.projectedPoints[month].value + investment.projectedPoints[month].value + property.projectedPoints[month].value);
  }
  assert.equal(data.startDate, TODAY);
  assert.equal(data.endDate, "2027-01-15");
});

test("filtre les types, les comptes et la courbe globale", () => {
  const vault = fixture();
  const savingsKey = chartAccountKey("savings", "savings-1");
  const byType = buildChartData(vault, {
    today: TODAY,
    duration: 1,
    mode: "projection",
    types: { savings: false, investments: true, properties: true }
  });
  assert.equal(byType.series.some(candidate => candidate.id === savingsKey), false);
  assert.equal(byType.series.some(candidate => candidate.id === "investments:investment-1"), true);
  assert.match(series(byType, "global").label, /comptes cochés/);
  const byAccount = buildChartData(vault, {
    today: TODAY,
    duration: 1,
    mode: "projection",
    accounts: { [savingsKey]: false }
  });
  assert.equal(byAccount.series.some(candidate => candidate.id === savingsKey), false);
  assert.equal(byAccount.series.some(candidate => candidate.id === "savings:savings-1"), false);
  const noGlobal = buildChartData(vault, {
    today: TODAY,
    duration: 1,
    mode: "projection",
    showGlobal: false
  });
  assert.equal(noGlobal.series.some(candidate => candidate.type === "global"), false);
  const none = buildChartData(vault, {
    today: TODAY,
    duration: 1,
    mode: "projection",
    types: { savings: false, investments: false, properties: false }
  });
  assert.deepEqual(none.series, []);
});

test("distingue historique, prévision et mode combiné", () => {
  let vault = fixture();
  vault = recordSnapshot(vault, new Date("2025-01-15T12:00:00Z"));
  vault = recordSnapshot(vault, new Date("2025-06-15T12:00:00Z"));
  const history = buildChartData(vault, { today: TODAY, duration: 1, mode: "history" });
  const savingsHistory = series(history, "savings:savings-1");
  assert.deepEqual(savingsHistory.projectedPoints, []);
  assert.deepEqual(savingsHistory.actualPoints.map(point => point.date), ["2025-01-15", "2025-06-15"]);
  assert.equal(history.startDate, "2025-01-15");
  assert.equal(history.endDate, TODAY);
  const projection = buildChartData(vault, { today: TODAY, duration: 1, mode: "projection" });
  assert.deepEqual(series(projection, "savings:savings-1").actualPoints.map(point => point.date), [TODAY]);
  const combined = buildChartData(vault, { today: TODAY, duration: 1, mode: "combined" });
  assert.deepEqual(series(combined, "savings:savings-1").actualPoints.map(point => point.date), ["2025-01-15", "2025-06-15", TODAY]);
  assert.equal(series(combined, "savings:savings-1").projectedPoints.length, 12);
  assert.equal(combined.endDate, "2027-01-15");
});

test("ne fabrique pas d’historique lorsqu’aucun instantané n’existe", () => {
  const data = buildChartData(fixture(), { today: TODAY, duration: 1, mode: "history" });
  assert.deepEqual(data.series, []);
  assert.equal(data.hasHistory, false);
  assert.equal(data.hasProjection, false);
});

test("conserve les anciens instantanés globaux et ignore leur détail absent", () => {
  const vault = normalizeVault({
    savings: [{ id: "savings-1", name: "Livret", balance: 1000 }],
    snapshots: [{ date: "2025-01-15", netWorth: 900, savings: 900, investments: 0, realEstate: 0, debt: 0 }]
  });
  const globalOnly = buildChartData(vault, { today: TODAY, duration: 2, mode: "history" });
  assert.deepEqual(series(globalOnly, "global").actualPoints.map(point => point.date), ["2025-01-15"]);
  assert.equal(globalOnly.series.some(candidate => candidate.id === "savings:savings-1"), false);
  const filtered = buildChartData(vault, {
    today: TODAY,
    duration: 2,
    mode: "history",
    accounts: { "savings:savings-1": false }
  });
  assert.deepEqual(filtered.series, []);
  assert.equal(Object.hasOwn(vault.snapshots[0], "accounts"), false);
});

test("retrouve les comptes supprimés dans leur historique détaillé", () => {
  let vault = fixture();
  vault = recordSnapshot(vault, new Date("2025-01-15T12:00:00Z"));
  vault = normalizeVault({ ...vault, savings: [], investments: [], properties: [] });
  const accounts = getChartAccounts(vault);
  assert.equal(accounts.length, 3);
  assert.ok(accounts.every(account => !account.isCurrent));
  const data = buildChartData(vault, { today: TODAY, duration: 2, mode: "history" });
  assert.equal(data.series.some(candidate => candidate.id === "savings:savings-1"), true);
  assert.equal(data.series.some(candidate => candidate.id === "global"), true);
  const projection = buildChartData(vault, { today: TODAY, duration: 1, mode: "projection" });
  assert.deepEqual(projection.series, []);
});

test("conserve le total global lorsqu’un type vide est décoché", () => {
  const vault = normalizeVault({
    savings: [{ id: "s", name: "Épargne", balance: 1000 }],
    snapshots: [{ date: "2025-01-15", netWorth: 1000, savings: 1000, investments: 0, realEstate: 0, debt: 0 }]
  });
  const data = buildChartData(vault, {
    today: TODAY,
    duration: 2,
    mode: "history",
    types: { savings: true, investments: false, properties: true }
  });
  assert.equal(data.filtered, false);
  assert.equal(series(data, "global").label, "Patrimoine global");
  assert.equal(series(data, "global").actualPoints[0].value, 1000);
});

test("utilise les valeurs détaillées pour un total global filtré", () => {
  let vault = fixture();
  vault = recordSnapshot(vault, new Date("2025-01-15T12:00:00Z"));
  const data = buildChartData(vault, {
    today: TODAY,
    duration: 2,
    mode: "history",
    accounts: { "investments:investment-1": false, "properties:property-1": false }
  });
  const global = series(data, "global");
  assert.equal(global.actualPoints[0].value, 1000);
  assert.equal(global.actualPoints.at(-1).value, 1000);
});

test("ne crée pas de point filtré lorsqu’aucun compte sélectionné n’est présent", () => {
  const vault = normalizeVault({
    savings: [
      { id: "a", name: "Compte A", balance: 100 },
      { id: "b", name: "Compte B", balance: 300 },
      { id: "c", name: "Compte C", balance: 999 }
    ],
    snapshots: [
      { date: "2025-01-15", netWorth: 100, accounts: [{ id: "a", type: "savings", name: "Compte A", value: 100 }] },
      { date: "2025-02-15", netWorth: 300, accounts: [{ id: "b", type: "savings", name: "Compte B", value: 300 }] }
    ]
  });
  const data = buildChartData(vault, {
    today: TODAY,
    duration: 2,
    mode: "history",
    accounts: { "savings:a": true, "savings:b": false, "savings:c": false }
  });
  assert.equal(data.filtered, true);
  const global = series(data, "global");
  assert.deepEqual(global.actualPoints, [{ date: "2025-01-15", value: 100 }]);
  const partial = buildChartData(vault, {
    today: TODAY,
    duration: 2,
    mode: "history",
    accounts: { "savings:a": true, "savings:b": true, "savings:c": false }
  });
  assert.equal(partial.filtered, true);
  assert.deepEqual(series(partial, "global").actualPoints, [
    { date: "2025-01-15", value: 100 },
    { date: "2025-02-15", value: 300 }
  ]);
});

test("signale une projection qui dépasse les capacités numériques", () => {
  assert.throws(() => projectAccount({
    isCurrent: true,
    currentValue: 1e308,
    grossValue: 1e308,
    annualRate: 1,
    monthlyContribution: 1e308,
    debt: 0
  }, 2), /capacités de calcul/);
});

test("normalise les identifiants de comptes et les dates invalides sans planter", () => {
  const vault = normalizeVault({
    savings: [{ id: "s", name: "Compte", balance: 10 }],
    snapshots: [{ date: "invalide", netWorth: 10, accounts: [{ id: "s", type: "savings", value: 10 }] }]
  });
  const data = buildChartData(vault, { today: TODAY, duration: 1, mode: "combined" });
  assert.equal(data.series.length, 2);
  assert.ok(data.series.every(candidate => candidate.actualPoints.every(point => point.date !== "invalide")));
});
