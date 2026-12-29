import test from "node:test";
import assert from "node:assert/strict";
import { renderLineChart } from "../js/charts.js";
import { formatCurrency } from "../js/utils.js";

function point(date, value) {
  return { date, value };
}

function series(actualPoints, projectedPoints = []) {
  return [{
    id: "savings:1",
    label: "Compte <script>alert(1)</script>",
    type: "savings",
    color: "#2563eb",
    actualPoints,
    projectedPoints
  }];
}

test("rend un point unique avec la devise demandée et échappe le libellé", () => {
  const html = renderLineChart(series([point("2026-01-01", 1000)]), "USD");
  assert.match(html, /class="line-chart"/);
  assert.match(html, /<circle/);
  assert.ok(html.includes(formatCurrency(1000, "USD")));
  assert.equal(html.includes("<script>alert(1)</script>"), false);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test("ignore les points invalides sans produire de coordonnées NaN", () => {
  const html = renderLineChart(series([
    point("2026-01-01", 1000),
    point("invalide", 2000),
    point("2026-02-01", Number.NaN),
    point("2026-03-01", Number.POSITIVE_INFINITY),
    null
  ], [point("2026-04-01", 1200)]), "EUR");
  assert.match(html, /class="line-chart"/);
  assert.doesNotMatch(html, /NaN|Infinity|undefined/);
  assert.doesNotMatch(html, /invalide/);
});

test("relie la prévision à la dernière valeur constatée sans doublon de date", () => {
  const html = renderLineChart(series(
    [point("2026-01-01", 1000)],
    [point("2026-02-01", 1100), point("2026-03-01", 1200)]
  ));
  const polylines = html.match(/<polyline/g) || [];
  assert.equal(polylines.length, 1);
  assert.match(html, /<circle/);
  assert.match(html, /stroke-dasharray="8 5"/);
  assert.doesNotMatch(html, /NaN|Infinity/);
});

test("retourne une chaîne vide si aucune série ne contient de point valide", () => {
  assert.equal(renderLineChart(series([point("invalide", Number.NaN)])), "");
  assert.equal(renderLineChart([]), "");
});
