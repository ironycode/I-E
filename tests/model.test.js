import test from "node:test";
import assert from "node:assert/strict";
import {
  addSavingsTransaction,
  calculateInvestment,
  calculateLoanPayment,
  calculateProperty,
  calculateTotals,
  createVault,
  normalizeVault,
  recordSnapshot,
  removeVaultItem,
  upsertVaultItem
} from "../js/model.js";

function populatedVault() {
  let vault = createVault();
  vault = upsertVaultItem(vault, "savings", {
    id: "savings-1",
    name: "Livret A",
    balance: 5000,
    goalAmount: 10000,
    transactions: []
  });
  vault = upsertVaultItem(vault, "investments", {
    id: "investment-1",
    name: "ETF Monde",
    type: "etf",
    quantity: 10,
    purchasePrice: 100,
    currentPrice: 120,
    currency: "EUR"
  });
  vault = upsertVaultItem(vault, "properties", {
    id: "property-1",
    name: "Location",
    usage: "rental",
    purchasePrice: 200000,
    purchaseExpenses: 10000,
    currentValue: 230000,
    loanAmount: 150000,
    loanOutstanding: 120000,
    monthlyLoanPayment: 700,
    monthlyRent: 900,
    monthlyCharges: 100,
    vacancyRate: 0.05
  });
  vault = upsertVaultItem(vault, "properties", {
    id: "property-2",
    name: "Résidence",
    usage: "primary",
    purchasePrice: 280000,
    currentValue: 300000,
    loanAmount: 240000,
    loanOutstanding: 200000,
    monthlyLoanPayment: 1000,
    monthlyCharges: 100
  });
  return vault;
}

test("calcule les performances et la rentabilité", () => {
  const vault = populatedVault();
  assert.deepEqual(calculateInvestment(vault.investments[0]), {
    invested: 1000,
    currentValue: 1200,
    gain: 200,
    gainPercent: 20
  });
  const property = calculateProperty(vault.properties[0]);
  assert.equal(property.totalPurchaseCost, 210000);
  assert.equal(property.equity, 110000);
  assert.equal(property.cashInvested, 60000);
  assert.equal(property.monthlyRentNet, 855);
  assert.equal(property.monthlyCashFlow, 55);
  assert.equal(property.annualCashFlow, 660);
  assert.ok(Math.abs(property.rentalYield - 0.3142857) < 0.0001);
  assert.ok(Math.abs(property.cashOnCash - 1.1) < 0.0001);
});

test("agrège les actifs, les dettes et le patrimoine net", () => {
  const totals = calculateTotals(populatedVault());
  assert.equal(totals.savings, 5000);
  assert.equal(totals.investments, 1200);
  assert.equal(totals.realEstate, 530000);
  assert.equal(totals.debt, 320000);
  assert.equal(totals.totalAssets, 536200);
  assert.equal(totals.netWorth, 216200);
});

test("applique les mouvements d’épargne et refuse un retrait excessif", () => {
  let vault = populatedVault();
  vault = addSavingsTransaction(vault, "savings-1", {
    type: "deposit",
    amount: 500,
    date: "2026-01-01",
    note: "Versement"
  });
  vault = addSavingsTransaction(vault, "savings-1", {
    type: "withdrawal",
    amount: 200,
    date: "2026-01-02"
  });
  assert.equal(vault.savings[0].balance, 5300);
  assert.equal(vault.savings[0].transactions.length, 2);
  assert.throws(() => addSavingsTransaction(vault, "savings-1", {
    type: "withdrawal",
    amount: 10000
  }), /dépasse le solde/);
});

test("remplace l’instantané du même jour et supprime un élément", () => {
  let vault = populatedVault();
  const date = new Date("2026-01-01T12:00:00Z");
  vault = recordSnapshot(vault, date);
  vault = recordSnapshot(vault, date);
  assert.equal(vault.snapshots.length, 1);
  assert.equal(vault.snapshots[0].netWorth, 216200);
  vault = removeVaultItem(vault, "investments", "investment-1");
  assert.equal(vault.investments.length, 0);
});

test("normalise les sauvegardes et refuse les versions futures", () => {
  const vault = normalizeVault({ savings: [{ name: "Compte", balance: "12.5" }] });
  assert.equal(vault.savings[0].balance, 12.5);
  assert.equal(vault.version, 1);
  assert.deepEqual(vault.investments, []);
  assert.throws(() => normalizeVault({ version: 99 }), /plus récente/);
  assert.throws(() => normalizeVault(null), /invalide/);
});

test("initialise et normalise les hypothèses de prévision", () => {
  const vault = normalizeVault({
    savings: [{ name: "Épargne", balance: 100, annualReturnRate: 4, monthlyContribution: -20 }],
    investments: [{ name: "ETF", quantity: 1, purchasePrice: 100, currentPrice: 110, annualReturnRate: -2, currency: "EUR" }],
    properties: [{ name: "Bien", currentValue: 100000, annualGrowthRate: 0.03 }]
  });
  assert.equal(vault.savings[0].annualReturnRate, 1);
  assert.equal(vault.savings[0].monthlyContribution, 0);
  assert.equal(vault.investments[0].annualReturnRate, -1);
  assert.equal(vault.properties[0].annualGrowthRate, 0.03);
  const legacy = normalizeVault({ savings: [{ name: "Ancien", balance: 100 }] });
  assert.equal(legacy.savings[0].annualReturnRate, 0);
  assert.equal(legacy.savings[0].monthlyContribution, 0);
  assert.equal(legacy.investments.length, 0);
});

test("enregistre le détail de chaque compte dans les instantanés", () => {
  const vault = recordSnapshot(populatedVault(), new Date("2026-01-01T12:00:00Z"));
  assert.equal(vault.snapshots[0].accounts.length, 4);
  assert.deepEqual(vault.snapshots[0].accounts.map(account => account.value), [5000, 1200, 110000, 100000]);
  const normalized = normalizeVault(vault);
  assert.deepEqual(normalized.snapshots[0].accounts, vault.snapshots[0].accounts);
  const legacy = normalizeVault({ snapshots: [{ date: "2025-01-01", netWorth: 10 }] });
  assert.equal(Object.hasOwn(legacy.snapshots[0], "accounts"), false);
});

test("refuse les devises incohérentes au lieu de fausser les totaux", () => {
  const vault = populatedVault();
  assert.throws(() => upsertVaultItem(vault, "investments", {
    name: "Action US",
    quantity: 1,
    purchasePrice: 100,
    currentPrice: 110,
    currency: "USD"
  }), /ne correspond pas/);
  const inconsistent = structuredClone(vault);
  inconsistent.investments[0].currency = "USD";
  assert.throws(() => calculateTotals(inconsistent), /devises différentes/);
  assert.throws(() => normalizeVault(inconsistent), /devise unique/);
});

test("répartit les actifs et les dettes selon les quotes-parts", () => {
  const vault = populatedVault();
  vault.savings[0].partnerShare = 0.5;
  vault.investments[0].partnerShare = 0.25;
  vault.properties[0].partnerShare = 0.5;
  vault.properties[1].partnerShare = 0.2;
  const all = calculateTotals(vault);
  const user = calculateTotals(vault, "user");
  const partner = calculateTotals(vault, "partner");
  assert.equal(user.savings, 2500);
  assert.equal(partner.savings, 2500);
  assert.equal(user.investments, 900);
  assert.equal(partner.investments, 300);
  assert.equal(user.debt, 220000);
  assert.equal(partner.debt, 100000);
  assert.equal(user.netWorth, 138400);
  assert.equal(partner.netWorth, 77800);
  assert.equal(user.netWorth + partner.netWorth, all.netWorth);
  const snapshot = recordSnapshot(vault, new Date("2026-01-01T12:00:00Z")).snapshots[0];
  assert.equal(snapshot.userNetWorth, user.netWorth);
  assert.equal(snapshot.partnerNetWorth, partner.netWorth);
  assert.deepEqual(snapshot.accounts.map(account => account.partnerShare), [0.5, 0.25, 0.5, 0.2]);
});

test("ventile la mensualité entre intérêts et capital et plafonne la dernière échéance", () => {
  const payment = calculateLoanPayment({ loanOutstanding: 120000, annualLoanRate: 0.06, monthlyLoanPayment: 1000 });
  assert.equal(payment.interest, 600);
  assert.equal(payment.capital, 400);
  assert.equal(payment.payment, 1000);
  assert.equal(payment.nextOutstanding, 119600);
  assert.equal(payment.shortfall, 0);
  const finalPayment = calculateLoanPayment({ loanOutstanding: 500, annualLoanRate: 0.12, monthlyLoanPayment: 1000 });
  assert.equal(finalPayment.interest, 5);
  assert.equal(finalPayment.payment, 505);
  assert.equal(finalPayment.capital, 500);
  assert.equal(finalPayment.nextOutstanding, 0);
  const property = normalizeVault({ properties: [{
    currentValue: 200000,
    loanOutstanding: 120000,
    annualLoanRate: 0.06,
    monthlyLoanPayment: 1000
  }] }).properties[0];
  const result = calculateProperty(property);
  assert.equal(result.monthlyLoanInterest, 600);
  assert.equal(result.monthlyLoanCapital, 400);
  assert.equal(result.monthlyLoanPaymentActual, 1000);
  assert.equal(result.nextLoanOutstanding, 119600);
});

test("signale les intérêts impayés et modélise leur amortissement négatif", () => {
  const payment = calculateLoanPayment({ loanOutstanding: 10000, annualLoanRate: 0.12, monthlyLoanPayment: 50 });
  assert.equal(payment.interest, 100);
  assert.equal(payment.capital, 0);
  assert.equal(payment.shortfall, 50);
  assert.equal(payment.nextOutstanding, 10050);
});

test("normalise les quotes-parts sans inventer celles des anciens instantanés", () => {
  const vault = normalizeVault({
    savings: [{ name: "Épargne", partnerShare: 2 }],
    investments: [{ name: "ETF", currency: "EUR", partnerShare: -1 }],
    properties: [{ name: "Bien", partnerShare: 0.5, annualLoanRate: 2 }],
    snapshots: [{
      date: "2025-01-01",
      netWorth: 100,
      accounts: [{ id: "old", type: "savings", name: "Ancien", value: 100 }]
    }]
  });
  assert.equal(vault.savings[0].partnerShare, 1);
  assert.equal(vault.investments[0].partnerShare, 0);
  assert.equal(vault.properties[0].partnerShare, 0.5);
  assert.equal(vault.properties[0].annualLoanRate, 1);
  assert.equal(Object.hasOwn(vault.snapshots[0], "userNetWorth"), false);
  assert.equal(Object.hasOwn(vault.snapshots[0], "partnerNetWorth"), false);
  assert.equal(Object.hasOwn(vault.snapshots[0].accounts[0], "partnerShare"), false);
  const legacy = normalizeVault({ savings: [{ name: "Ancien", balance: 100 }] });
  assert.equal(legacy.savings[0].partnerShare, 0);
  assert.equal(legacy.properties.length, 0);
});
