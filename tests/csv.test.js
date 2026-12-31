import test from "node:test";
import assert from "node:assert/strict";
import { createVault } from "../js/model.js";
import { csvTemplate, exportCsv, importCsv, parseCsv, toCsv } from "../js/csv.js";

test("analyse les guillemets, virgules et fins de ligne CRLF", () => {
  const rows = parseCsv('name,note\r\n"Livret ""A"", principal","ligne 1\nligne 2"\r\n');
  assert.equal(rows[0].name, 'Livret "A", principal');
  assert.equal(rows[0].note, "ligne 1\nligne 2");
});

test("round-trip CSV avec BOM et échappement", () => {
  let vault = createVault();
  const imported = importCsv(vault, "savings", toCsv(
    ["name", "balance", "goal_amount", "goal_date"],
    [{ name: 'Livret "A", principal', balance: 5000, goal_amount: 10000, goal_date: "2030-01-01" }]
  ));
  vault = imported.vault;
  const exported = exportCsv(vault, "savings");
  const roundTrip = importCsv(createVault(), "savings", exported);
  assert.equal(roundTrip.imported, 1);
  assert.equal(roundTrip.vault.savings[0].name, 'Livret "A", principal');
  assert.equal(roundTrip.vault.savings[0].balance, 5000);
});

test("importe les lignes valides et signale les erreurs", () => {
  const result = importCsv(createVault(), "investments", [
    "name,type,quantity,purchase_price,current_price,currency",
    "ETF Monde,etf,10,100,120,EUR",
    "Invalide,etf,pas-un-nombre,100,120,EUR"
  ].join("\n"));
  assert.equal(result.imported, 1);
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /Ligne 3/);
});

test("fournit un modèle et refuse les colonnes manquantes", () => {
  assert.match(csvTemplate("properties"), /vacancy_rate/);
  assert.throws(() => importCsv(createVault(), "savings", "name,balance\nTest,100"), /Colonnes manquantes/);
  assert.throws(() => parseCsv('"non fermé'), /non fermé/);
});

test("conserve les nouveaux champs dans les allers-retours CSV", () => {
  let vault = createVault();
  vault = importCsv(vault, "savings", [
    "name,balance,annual_return_rate,monthly_contribution,goal_amount,goal_date",
    "Livret,1000,0.03,100,5000,2030-01-01"
  ].join("\n")).vault;
  vault = importCsv(vault, "investments", [
    "name,type,quantity,purchase_price,current_price,annual_return_rate,currency",
    "ETF,etf,10,100,120,0.07,EUR"
  ].join("\n")).vault;
  vault = importCsv(vault, "properties", [
    "name,usage,address,purchase_price,purchase_expenses,current_value,annual_growth_rate,loan_amount,loan_outstanding,monthly_loan_payment,monthly_rent,monthly_charges,vacancy_rate",
    "Maison,primary,,200000,10000,230000,0.02,150000,120000,700,0,100,0"
  ].join("\n")).vault;
  assert.equal(vault.savings[0].annualReturnRate, 0.03);
  assert.equal(vault.savings[0].monthlyContribution, 100);
  assert.equal(vault.investments[0].annualReturnRate, 0.07);
  assert.equal(vault.properties[0].annualGrowthRate, 0.02);
  const savingsRoundTrip = importCsv(createVault(), "savings", exportCsv(vault, "savings"));
  const investmentsRoundTrip = importCsv(createVault(), "investments", exportCsv(vault, "investments"));
  const propertiesRoundTrip = importCsv(createVault(), "properties", exportCsv(vault, "properties"));
  assert.equal(savingsRoundTrip.vault.savings[0].annualReturnRate, 0.03);
  assert.equal(savingsRoundTrip.vault.savings[0].monthlyContribution, 100);
  assert.equal(investmentsRoundTrip.vault.investments[0].annualReturnRate, 0.07);
  assert.equal(propertiesRoundTrip.vault.properties[0].annualGrowthRate, 0.02);
});

test("accepte les anciens CSV et initialise les nouveaux champs à zéro", () => {
  const savings = importCsv(createVault(), "savings", "name,balance,goal_amount,goal_date\nAncien,500,1000,");
  const investments = importCsv(createVault(), "investments", "name,type,quantity,purchase_price,current_price,currency\nAncien ETF,etf,1,100,110,EUR");
  const properties = importCsv(createVault(), "properties", "name,usage,address,purchase_price,purchase_expenses,current_value,loan_amount,loan_outstanding,monthly_loan_payment,monthly_rent,monthly_charges,vacancy_rate\nAncien bien,rental,,100000,0,120000,80000,50000,500,800,100,0.05");
  assert.equal(savings.imported, 1);
  assert.equal(savings.vault.savings[0].annualReturnRate, 0);
  assert.equal(savings.vault.savings[0].monthlyContribution, 0);
  assert.equal(savings.vault.savings[0].partnerShare, 0);
  assert.equal(investments.vault.investments[0].annualReturnRate, 0);
  assert.equal(investments.vault.investments[0].partnerShare, 0);
  assert.equal(properties.vault.properties[0].annualGrowthRate, 0);
  assert.equal(properties.vault.properties[0].partnerShare, 0);
  assert.equal(properties.vault.properties[0].annualLoanRate, 0);
});

test("refuse toujours les anciennes colonnes obligatoires manquantes", () => {
  assert.throws(() => importCsv(createVault(), "investments", "name,type,quantity,purchase_price,current_price,annual_return_rate\nETF,etf,1,100,110,0.07"), /currency/);
  assert.throws(() => importCsv(createVault(), "properties", "name,usage,current_value\nBien,primary,100000"), /Colonnes manquantes/);
});

test("conserve les quotes-parts et le taux du crédit dans les CSV", () => {
  let vault = createVault();
  vault = importCsv(vault, "savings", "name,balance,partner_share,goal_amount,goal_date\nLivret,1000,0.5,5000,").vault;
  vault = importCsv(vault, "investments", "name,type,quantity,purchase_price,current_price,partner_share,currency\nETF,etf,1,100,120,0.25,EUR").vault;
  vault = importCsv(vault, "properties", "name,usage,address,purchase_price,purchase_expenses,current_value,partner_share,loan_amount,loan_outstanding,annual_loan_rate,monthly_loan_payment,monthly_rent,monthly_charges,vacancy_rate\nMaison,primary,,200000,0,230000,0.4,150000,120000,0.035,700,0,100,0").vault;
  assert.equal(vault.savings[0].partnerShare, 0.5);
  assert.equal(vault.investments[0].partnerShare, 0.25);
  assert.equal(vault.properties[0].partnerShare, 0.4);
  assert.equal(vault.properties[0].annualLoanRate, 0.035);
  for (const type of ["savings", "investments", "properties"]) {
    const roundTrip = importCsv(createVault(), type, exportCsv(vault, type));
    assert.equal(roundTrip.imported, 1);
    assert.equal(roundTrip.errors.length, 0);
  }
  const propertyRoundTrip = importCsv(createVault(), "properties", exportCsv(vault, "properties"));
  assert.equal(propertyRoundTrip.vault.properties[0].partnerShare, 0.4);
  assert.equal(propertyRoundTrip.vault.properties[0].annualLoanRate, 0.035);
});
