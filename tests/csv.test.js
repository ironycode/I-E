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
