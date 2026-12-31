import { uniqueId } from "./utils.js";

export const VAULT_VERSION = 1;

function text(value, fallback = "") {
  return typeof value === "string" ? value.slice(0, 1000) : fallback;
}

function number(value, fallback = 0, minimum = null) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return minimum === null ? parsed : Math.max(minimum, parsed);
}

function rate(value) {
  return Math.min(1, Math.max(-1, number(value, 0)));
}

function share(value) {
  return Math.min(1, Math.max(0, number(value, 0)));
}

function optionalNumber(value) {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function calculationNumber(value) {
  const parsed = Number(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function ownershipFactor(item, owner = "all") {
  const partnerShare = share(item?.partnerShare);
  if (owner === "user") {
    return 1 - partnerShare;
  }
  if (owner === "partner") {
    return partnerShare;
  }
  return 1;
}

function identifier(value, prefix, used) {
  let id = text(value) || uniqueId(prefix);
  while (used.has(id)) {
    id = uniqueId(prefix);
  }
  used.add(id);
  return id;
}

function normalizeTransaction(transaction, used) {
  return {
    id: identifier(transaction?.id, "tx", used),
    date: text(transaction?.date, new Date().toISOString().slice(0, 10)),
    type: transaction?.type === "withdrawal" ? "withdrawal" : "deposit",
    amount: number(transaction?.amount, 0, 0),
    note: text(transaction?.note)
  };
}

function normalizeSavings(account, used, transactionUsed) {
  return {
    id: identifier(account?.id, "savings", used),
    name: text(account?.name, "Compte épargne"),
    balance: number(account?.balance),
    partnerShare: share(account?.partnerShare),
    annualReturnRate: rate(account?.annualReturnRate),
    monthlyContribution: number(account?.monthlyContribution, 0, 0),
    goalAmount: number(account?.goalAmount, 0, 0),
    goalDate: text(account?.goalDate),
    transactions: Array.isArray(account?.transactions)
      ? account.transactions.map(transaction => normalizeTransaction(transaction, transactionUsed))
      : []
  };
}

function normalizeInvestment(investment, used) {
  return {
    id: identifier(investment?.id, "investment", used),
    name: text(investment?.name, "Investissement"),
    type: text(investment?.type, "other"),
    quantity: number(investment?.quantity, 0, 0),
    purchasePrice: number(investment?.purchasePrice, 0, 0),
    currentPrice: number(investment?.currentPrice, 0, 0),
    partnerShare: share(investment?.partnerShare),
    annualReturnRate: rate(investment?.annualReturnRate),
    currency: text(investment?.currency, "EUR").toUpperCase().slice(0, 3) || "EUR",
    updatedAt: text(investment?.updatedAt, new Date().toISOString())
  };
}

function normalizeProperty(property, used) {
  return {
    id: identifier(property?.id, "property", used),
    name: text(property?.name, "Bien immobilier"),
    usage: property?.usage === "rental" ? "rental" : "primary",
    address: text(property?.address),
    purchasePrice: number(property?.purchasePrice, 0, 0),
    purchaseExpenses: number(property?.purchaseExpenses, 0, 0),
    currentValue: number(property?.currentValue, 0, 0),
    partnerShare: share(property?.partnerShare),
    annualGrowthRate: rate(property?.annualGrowthRate),
    loanAmount: number(property?.loanAmount, 0, 0),
    loanOutstanding: number(property?.loanOutstanding, 0, 0),
    annualLoanRate: share(property?.annualLoanRate),
    monthlyLoanPayment: number(property?.monthlyLoanPayment, 0, 0),
    monthlyRent: number(property?.monthlyRent, 0, 0),
    monthlyCharges: number(property?.monthlyCharges, 0, 0),
    vacancyRate: Math.min(1, number(property?.vacancyRate, 0, 0))
  };
}

function normalizeSnapshotAccount(account) {
  const partnerShare = optionalNumber(account?.partnerShare);
  return {
    id: text(account?.id),
    type: ["savings", "investments", "properties"].includes(account?.type) ? account.type : "savings",
    name: text(account?.name, "Compte"),
    value: number(account?.value),
    ...(partnerShare === undefined ? {} : { partnerShare: share(partnerShare) })
  };
}

function normalizeSnapshot(snapshot) {
  const userNetWorth = optionalNumber(snapshot?.userNetWorth);
  const partnerNetWorth = optionalNumber(snapshot?.partnerNetWorth);
  return {
    date: text(snapshot?.date, new Date().toISOString().slice(0, 10)).slice(0, 10),
    netWorth: number(snapshot?.netWorth),
    savings: number(snapshot?.savings),
    investments: number(snapshot?.investments),
    realEstate: number(snapshot?.realEstate),
    debt: number(snapshot?.debt),
    ...(userNetWorth === undefined ? {} : { userNetWorth: number(userNetWorth) }),
    ...(partnerNetWorth === undefined ? {} : { partnerNetWorth: number(partnerNetWorth) }),
    ...(Array.isArray(snapshot?.accounts) ? {
      accounts: snapshot.accounts.map(normalizeSnapshotAccount).filter(account => account.id)
    } : {})
  };
}

export function normalizeVault(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Format de sauvegarde invalide.");
  }
  if (Number(input.version) > VAULT_VERSION) {
    throw new Error("Cette sauvegarde provient d’une version plus récente de l’application.");
  }
  const savingsIds = new Set();
  const investmentIds = new Set();
  const propertyIds = new Set();
  const transactionIds = new Set();
  const vault = {
    format: "i-e-vault",
    version: VAULT_VERSION,
    revision: number(input.revision, 0, 0),
    updatedAt: text(input.updatedAt, new Date().toISOString()),
    baseCurrency: text(input.baseCurrency, "EUR").toUpperCase().slice(0, 3) || "EUR",
    savings: Array.isArray(input.savings)
      ? input.savings.map(account => normalizeSavings(account, savingsIds, transactionIds))
      : [],
    investments: Array.isArray(input.investments)
      ? input.investments.map(investment => normalizeInvestment(investment, investmentIds))
      : [],
    properties: Array.isArray(input.properties)
      ? input.properties.map(property => normalizeProperty(property, propertyIds))
      : [],
    snapshots: Array.isArray(input.snapshots) ? input.snapshots.map(normalizeSnapshot) : []
  };
  if (!/^[A-Z]{3}$/.test(vault.baseCurrency)) {
    throw new Error("Devise de base invalide.");
  }
  if (vault.investments.some(investment => investment.currency !== vault.baseCurrency)) {
    throw new Error("La V1 utilise une devise unique par coffre et ne convertit pas les devises.");
  }
  return vault;
}

export function createVault() {
  return normalizeVault({});
}

export function touchVault(vault) {
  vault.revision = number(vault.revision, 0, 0) + 1;
  vault.updatedAt = new Date().toISOString();
  return vault;
}

function normalizeItem(collection, item) {
  const used = new Set();
  if (collection === "savings") {
    return normalizeSavings(item, used, new Set());
  }
  if (collection === "investments") {
    return normalizeInvestment(item, used);
  }
  if (collection === "properties") {
    return normalizeProperty(item, used);
  }
  throw new Error("Collection inconnue.");
}

export function upsertVaultItem(vault, collection, item) {
  if (!Array.isArray(vault[collection])) {
    throw new Error("Collection inconnue.");
  }
  const next = structuredClone(vault);
  const normalized = normalizeItem(collection, { ...item, id: item.id || uniqueId(collection) });
  if (collection === "investments" && normalized.currency !== next.baseCurrency) {
    throw new Error(`La devise ${normalized.currency} ne correspond pas à la devise du coffre ${next.baseCurrency}.`);
  }
  const index = next[collection].findIndex(candidate => candidate.id === normalized.id);
  if (index === -1) {
    next[collection].push(normalized);
  } else {
    next[collection][index] = normalized;
  }
  return touchVault(next);
}

export function removeVaultItem(vault, collection, id) {
  if (!Array.isArray(vault[collection])) {
    throw new Error("Collection inconnue.");
  }
  const next = structuredClone(vault);
  next[collection] = next[collection].filter(item => item.id !== id);
  return touchVault(next);
}

export function addSavingsTransaction(vault, accountId, transaction) {
  const amount = number(transaction.amount, 0, 0);
  if (amount <= 0) {
    throw new Error("Le montant doit être supérieur à zéro.");
  }
  const next = structuredClone(vault);
  const account = next.savings.find(candidate => candidate.id === accountId);
  if (!account) {
    throw new Error("Compte d’épargne introuvable.");
  }
  const type = transaction.type === "withdrawal" ? "withdrawal" : "deposit";
  if (type === "withdrawal" && amount > account.balance) {
    throw new Error("Le retrait dépasse le solde disponible.");
  }
  account.balance += type === "withdrawal" ? -amount : amount;
  account.transactions.push({
    id: uniqueId("tx"),
    date: text(transaction.date, new Date().toISOString().slice(0, 10)),
    type,
    amount,
    note: text(transaction.note)
  });
  return touchVault(next);
}

export function calculateInvestment(investment) {
  const invested = investment.quantity * investment.purchasePrice;
  const currentValue = investment.quantity * investment.currentPrice;
  const gain = currentValue - invested;
  return {
    invested,
    currentValue,
    gain,
    gainPercent: invested > 0 ? gain / invested * 100 : null
  };
}

export function calculateLoanPayment(property, outstanding = property.loanOutstanding) {
  const balance = Math.max(0, calculationNumber(outstanding));
  const annualRate = Math.min(1, Math.max(0, calculationNumber(property.annualLoanRate)));
  const interest = balance * annualRate / 12;
  const scheduledPayment = Math.max(0, calculationNumber(property.monthlyLoanPayment));
  const payment = Math.min(scheduledPayment, balance + interest);
  const capital = Math.min(balance, Math.max(0, payment - interest));
  const shortfall = Math.max(0, interest - payment);
  return {
    interest,
    capital,
    payment,
    scheduledPayment,
    shortfall,
    nextOutstanding: Math.max(0, balance + interest - payment)
  };
}

export function calculateProperty(property) {
  const totalPurchaseCost = property.purchasePrice + property.purchaseExpenses;
  const equity = property.currentValue - property.loanOutstanding;
  const cashInvested = Math.max(0, totalPurchaseCost - property.loanAmount);
  const monthlyRentNet = property.monthlyRent * (1 - property.vacancyRate);
  const loanPayment = calculateLoanPayment(property);
  const monthlyCashFlow = property.usage === "rental"
    ? monthlyRentNet - property.monthlyCharges - property.monthlyLoanPayment
    : -property.monthlyCharges - property.monthlyLoanPayment;
  const annualCashFlow = monthlyCashFlow * 12;
  return {
    totalPurchaseCost,
    equity,
    cashInvested,
    monthlyRentNet,
    monthlyCashFlow,
    annualCashFlow,
    monthlyLoanInterest: loanPayment.interest,
    monthlyLoanCapital: loanPayment.capital,
    monthlyLoanPaymentActual: loanPayment.payment,
    monthlyLoanShortfall: loanPayment.shortfall,
    nextLoanOutstanding: loanPayment.nextOutstanding,
    rentalYield: property.usage === "rental" && totalPurchaseCost > 0
      ? annualCashFlow / totalPurchaseCost * 100
      : null,
    cashOnCash: property.usage === "rental" && cashInvested > 0
      ? annualCashFlow / cashInvested * 100
      : null
  };
}

export function calculateTotals(vault, owner = "all") {
  if (vault.investments.some(investment => investment.currency !== vault.baseCurrency)) {
    throw new Error("Impossible d’additionner des devises différentes sans taux de conversion.");
  }
  const savings = vault.savings.reduce((sum, account) => sum + account.balance * ownershipFactor(account, owner), 0);
  const investments = vault.investments.reduce((sum, investment) => sum + calculateInvestment(investment).currentValue * ownershipFactor(investment, owner), 0);
  const investedCapital = vault.investments.reduce((sum, investment) => sum + calculateInvestment(investment).invested * ownershipFactor(investment, owner), 0);
  const primaryResidence = vault.properties
    .filter(property => property.usage === "primary")
    .reduce((sum, property) => sum + property.currentValue * ownershipFactor(property, owner), 0);
  const rental = vault.properties
    .filter(property => property.usage === "rental")
    .reduce((sum, property) => sum + property.currentValue * ownershipFactor(property, owner), 0);
  const debt = vault.properties.reduce((sum, property) => sum + property.loanOutstanding * ownershipFactor(property, owner), 0);
  const realEstate = primaryResidence + rental;
  return {
    savings,
    investments,
    investedCapital,
    investmentGain: investments - investedCapital,
    primaryResidence,
    rental,
    realEstate,
    debt,
    totalAssets: savings + investments + realEstate,
    netWorth: savings + investments + realEstate - debt
  };
}

export function getAllocation(vault, owner = "all") {
  const totals = calculateTotals(vault, owner);
  return [
    { label: "Épargne", value: totals.savings, color: "#2563eb" },
    { label: "Investissements", value: totals.investments, color: "#7c3aed" },
    { label: "Résidence principale", value: totals.primaryResidence, color: "#059669" },
    { label: "Immobilier locatif", value: totals.rental, color: "#d97706" }
  ];
}

export function recordSnapshot(vault, date = new Date()) {
  const next = structuredClone(vault);
  const totals = calculateTotals(next);
  const userTotals = calculateTotals(next, "user");
  const partnerTotals = calculateTotals(next, "partner");
  const day = date.toISOString().slice(0, 10);
  const snapshot = {
    date: day,
    netWorth: totals.netWorth,
    userNetWorth: userTotals.netWorth,
    partnerNetWorth: partnerTotals.netWorth,
    savings: totals.savings,
    investments: totals.investments,
    realEstate: totals.realEstate,
    debt: totals.debt,
    accounts: [
      ...next.savings.map(account => ({
        id: account.id,
        type: "savings",
        name: account.name,
        value: account.balance,
        partnerShare: account.partnerShare
      })),
      ...next.investments.map(investment => ({
        id: investment.id,
        type: "investments",
        name: investment.name,
        value: calculateInvestment(investment).currentValue,
        partnerShare: investment.partnerShare
      })),
      ...next.properties.map(property => ({
        id: property.id,
        type: "properties",
        name: property.name,
        value: calculateProperty(property).equity,
        partnerShare: property.partnerShare
      }))
    ]
  };
  const index = next.snapshots.findIndex(candidate => candidate.date === day);
  if (index === -1) {
    next.snapshots.push(snapshot);
  } else {
    next.snapshots[index] = snapshot;
  }
  next.snapshots.sort((left, right) => left.date.localeCompare(right.date));
  return touchVault(next);
}
