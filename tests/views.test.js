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
    currency: "EUR"
  });
  vault = upsertVaultItem(vault, "properties", {
    id: "p-1",
    name: "Appartement",
    usage: "rental",
    purchasePrice: 200000,
    currentValue: 230000,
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
  for (const currentView of ["dashboard", "savings", "investments", "properties", "data"]) {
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
