import { upsertVaultItem } from "./model.js";

export const CSV_SCHEMAS = {
  savings: {
    columns: ["name", "balance", "partner_share", "annual_return_rate", "monthly_contribution", "goal_amount", "goal_date"],
    requiredColumns: ["name", "balance", "goal_amount", "goal_date"],
    example: { name: "Livret A", balance: "5000", partner_share: "0", annual_return_rate: "0.03", monthly_contribution: "100", goal_amount: "10000", goal_date: "2030-01-01" },
    rows: vault => vault.savings.map(account => ({
      name: account.name,
      balance: account.balance,
      partner_share: account.partnerShare,
      annual_return_rate: account.annualReturnRate,
      monthly_contribution: account.monthlyContribution,
      goal_amount: account.goalAmount,
      goal_date: account.goalDate
    })),
    create: row => ({
      name: requiredText(row.name, "name"),
      balance: requiredNumber(row.balance, "balance"),
      partnerShare: optionalNumber(row.partner_share),
      annualReturnRate: optionalNumber(row.annual_return_rate),
      monthlyContribution: optionalNumber(row.monthly_contribution),
      goalAmount: optionalNumber(row.goal_amount),
      goalDate: row.goal_date || ""
    })
  },
  investments: {
    columns: ["name", "type", "quantity", "purchase_price", "current_price", "partner_share", "annual_return_rate", "currency"],
    requiredColumns: ["name", "type", "quantity", "purchase_price", "current_price", "currency"],
    example: { name: "ETF Monde", type: "etf", quantity: "10", purchase_price: "100", current_price: "120", partner_share: "0", annual_return_rate: "0.07", currency: "EUR" },
    rows: vault => vault.investments.map(investment => ({
      name: investment.name,
      type: investment.type,
      quantity: investment.quantity,
      purchase_price: investment.purchasePrice,
      current_price: investment.currentPrice,
      partner_share: investment.partnerShare,
      annual_return_rate: investment.annualReturnRate,
      currency: investment.currency
    })),
    create: row => ({
      name: requiredText(row.name, "name"),
      type: requiredText(row.type, "type"),
      quantity: requiredNumber(row.quantity, "quantity"),
      purchasePrice: requiredNumber(row.purchase_price, "purchase_price"),
      currentPrice: requiredNumber(row.current_price, "current_price"),
      partnerShare: optionalNumber(row.partner_share),
      annualReturnRate: optionalNumber(row.annual_return_rate),
      currency: (row.currency || "EUR").toUpperCase()
    })
  },
  properties: {
    columns: [
      "name",
      "usage",
      "address",
      "purchase_price",
      "purchase_expenses",
      "current_value",
      "partner_share",
      "annual_growth_rate",
      "loan_amount",
      "loan_outstanding",
      "annual_loan_rate",
      "monthly_loan_payment",
      "monthly_rent",
      "monthly_charges",
      "vacancy_rate"
    ],
    requiredColumns: [
      "name",
      "usage",
      "address",
      "purchase_price",
      "purchase_expenses",
      "current_value",
      "loan_amount",
      "loan_outstanding",
      "monthly_loan_payment",
      "monthly_rent",
      "monthly_charges",
      "vacancy_rate"
    ],
    example: {
      name: "Appartement",
      usage: "rental",
      address: "1 rue Exemple",
      purchase_price: "200000",
      purchase_expenses: "10000",
      current_value: "230000",
      partner_share: "0",
      annual_growth_rate: "0.02",
      loan_amount: "150000",
      loan_outstanding: "120000",
      annual_loan_rate: "0.03",
      monthly_loan_payment: "700",
      monthly_rent: "900",
      monthly_charges: "100",
      vacancy_rate: "0.05"
    },
    rows: vault => vault.properties.map(property => ({
      name: property.name,
      usage: property.usage,
      address: property.address,
      purchase_price: property.purchasePrice,
      purchase_expenses: property.purchaseExpenses,
      current_value: property.currentValue,
      partner_share: property.partnerShare,
      annual_growth_rate: property.annualGrowthRate,
      loan_amount: property.loanAmount,
      loan_outstanding: property.loanOutstanding,
      annual_loan_rate: property.annualLoanRate,
      monthly_loan_payment: property.monthlyLoanPayment,
      monthly_rent: property.monthlyRent,
      monthly_charges: property.monthlyCharges,
      vacancy_rate: property.vacancyRate
    })),
    create: row => {
      if (!['primary', 'rental'].includes(row.usage)) {
        throw new Error("usage doit valoir primary ou rental");
      }
      return {
        name: requiredText(row.name, "name"),
        usage: row.usage,
        address: row.address || "",
        purchasePrice: requiredNumber(row.purchase_price, "purchase_price"),
        purchaseExpenses: optionalNumber(row.purchase_expenses),
        currentValue: requiredNumber(row.current_value, "current_value"),
        partnerShare: optionalNumber(row.partner_share),
        annualGrowthRate: optionalNumber(row.annual_growth_rate),
        loanAmount: optionalNumber(row.loan_amount),
        loanOutstanding: optionalNumber(row.loan_outstanding),
        annualLoanRate: optionalNumber(row.annual_loan_rate),
        monthlyLoanPayment: optionalNumber(row.monthly_loan_payment),
        monthlyRent: optionalNumber(row.monthly_rent),
        monthlyCharges: optionalNumber(row.monthly_charges),
        vacancyRate: optionalNumber(row.vacancy_rate)
      };
    }
  }
};

function requiredText(value, field) {
  const normalized = String(value ?? "").trim();
  if (!normalized) {
    throw new Error(`${field} est obligatoire`);
  }
  return normalized;
}

function requiredNumber(value, field) {
  if (String(value ?? "").trim() === "" || !Number.isFinite(Number(value))) {
    throw new Error(`${field} doit être un nombre`);
  }
  return Number(value);
}

function optionalNumber(value) {
  return String(value ?? "").trim() === "" ? 0 : requiredNumber(value, "champ numérique");
}

export function parseCsv(input) {
  if (input.charCodeAt(0) === 0xFEFF) {
    input = input.slice(1);
  }
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted) {
      if (character === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"' && field === "") {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && input[index + 1] === "\n") {
        index += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }
  if (quoted) {
    throw new Error("Guillemet CSV non fermé.");
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const nonEmpty = rows.filter(candidate => candidate.some(cell => cell.trim() !== ""));
  if (!nonEmpty.length) {
    return [];
  }
  const headers = nonEmpty[0].map(header => header.trim());
  if (headers.some(header => !header) || new Set(headers).size !== headers.length) {
    throw new Error("En-têtes CSV invalides ou dupliqués.");
  }
  return nonEmpty.slice(1).map(candidate => Object.fromEntries(
    headers.map((header, index) => [header, candidate[index] ?? ""])
  ));
}

function csvCell(value) {
  const normalized = String(value ?? "");
  return /[",\r\n]/.test(normalized) ? `"${normalized.replace(/"/g, '""')}"` : normalized;
}

export function toCsv(columns, rows) {
  return `\uFEFF${[
    columns.map(csvCell).join(","),
    ...rows.map(row => columns.map(column => csvCell(row[column])).join(","))
  ].join("\r\n")}\r\n`;
}

export function exportCsv(vault, type) {
  const schema = CSV_SCHEMAS[type];
  if (!schema) {
    throw new Error("Type CSV inconnu.");
  }
  return toCsv(schema.columns, schema.rows(vault));
}

export function csvTemplate(type) {
  const schema = CSV_SCHEMAS[type];
  if (!schema) {
    throw new Error("Type CSV inconnu.");
  }
  return toCsv(schema.columns, [schema.example]);
}

export function importCsv(vault, type, input) {
  const schema = CSV_SCHEMAS[type];
  if (!schema) {
    throw new Error("Type CSV inconnu.");
  }
  const rows = parseCsv(input);
  const requiredColumns = schema.requiredColumns || schema.columns;
  const missing = requiredColumns.filter(column => !rows.length || !(column in rows[0]));
  if (missing.length) {
    throw new Error(`Colonnes manquantes : ${missing.join(", ")}`);
  }
  let next = structuredClone(vault);
  const errors = [];
  let imported = 0;
  rows.forEach((row, index) => {
    try {
      const candidate = type === "investments"
        ? { ...row, currency: (row.currency || vault.baseCurrency).toUpperCase() }
        : row;
      next = upsertVaultItem(next, type, schema.create(candidate));
      imported += 1;
    } catch (error) {
      errors.push(`Ligne ${index + 2} : ${error.message}`);
    }
  });
  return { vault: next, imported, errors };
}
