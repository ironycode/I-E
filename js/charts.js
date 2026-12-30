import { escapeHtml, formatCurrency } from "./utils.js";

const WIDTH = 960;
const HEIGHT = 420;
const MARGIN = { top: 24, right: 24, bottom: 64, left: 92 };
const DAY = 24 * 60 * 60 * 1000;

function time(date) {
  return Date.parse(`${date}T00:00:00Z`);
}

function compactCurrency(value, currency) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 1
  }).format(value);
}

function dateLabel(value, range) {
  const options = range > 3 * 365 * DAY
    ? { year: "numeric", timeZone: "UTC" }
    : range > 90 * DAY
      ? { month: "short", year: "numeric", timeZone: "UTC" }
      : { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" };
  return new Intl.DateTimeFormat("fr-FR", options).format(new Date(value));
}

function validPoints(points) {
  const byDate = new Map();
  for (const point of Array.isArray(points) ? points : []) {
    if (!point || point.value === null || point.value === "") {
      continue;
    }
    const value = Number(point.value);
    const timestamp = time(point.date);
    const date = String(point.date ?? "");
    if (Number.isFinite(value) && Number.isFinite(timestamp) && date) {
      byDate.set(date, { date, value, timestamp });
    }
  }
  return [...byDate.values()].sort((left, right) => left.timestamp - right.timestamp);
}

function normalizeSeries(series) {
  return (Array.isArray(series) ? series : []).map(candidate => ({
    ...candidate,
    actualPoints: validPoints(candidate?.actualPoints),
    projectedPoints: validPoints(candidate?.projectedPoints)
  })).filter(candidate => candidate.actualPoints.length || candidate.projectedPoints.length);
}

function pointsOf(series) {
  return [...series.actualPoints, ...series.projectedPoints];
}

function linePoints(points, x, y) {
  return points.map(point => `${x(point.timestamp).toFixed(2)},${y(point.value).toFixed(2)}`).join(" ");
}

function renderLine(points, color, projected, label, currency, x, y, global) {
  if (!points.length) {
    return "";
  }
  const title = `${label} · ${projected ? "prévision" : "constaté"}`;
  const stroke = escapeHtml(color);
  if (points.length === 1) {
    const point = points[0];
    return `<circle cx="${x(point.timestamp).toFixed(2)}" cy="${y(point.value).toFixed(2)}" r="4" fill="${stroke}"><title>${escapeHtml(title)} · ${escapeHtml(point.date)} · ${escapeHtml(formatCurrency(point.value, currency))}</title></circle>`;
  }
  return `<polyline points="${linePoints(points, x, y)}" fill="none" stroke="${stroke}" stroke-width="${global ? 4 : 2.5}" ${projected ? "stroke-dasharray=\"8 5\"" : ""} stroke-linejoin="round" stroke-linecap="round"><title>${escapeHtml(title)}</title></polyline>`;
}

function renderEndpoint(points, color, label, currency, x, y) {
  if (!points.length) {
    return "";
  }
  const point = points[points.length - 1];
  return `<circle cx="${x(point.timestamp).toFixed(2)}" cy="${y(point.value).toFixed(2)}" r="4.5" fill="${escapeHtml(color)}" stroke="#fff" stroke-width="2"><title>${escapeHtml(label)} · ${escapeHtml(point.date)} · ${escapeHtml(formatCurrency(point.value, currency))}</title></circle>`;
}

function projectionLine(actualPoints, projectedPoints) {
  if (!projectedPoints.length) {
    return [];
  }
  if (!actualPoints.length) {
    return projectedPoints;
  }
  const anchor = actualPoints[actualPoints.length - 1];
  const futurePoints = projectedPoints.filter(point => point.timestamp > anchor.timestamp);
  return futurePoints.length ? [anchor, ...futurePoints] : projectedPoints;
}

export function renderLineChart(series, currency = "EUR") {
  const visible = normalizeSeries(series);
  const points = visible.flatMap(pointsOf);
  if (!points.length) {
    return "";
  }
  const times = points.map(point => point.timestamp);
  const values = points.map(point => point.value);
  let minimumTime = Math.min(...times);
  let maximumTime = Math.max(...times);
  if (minimumTime === maximumTime) {
    minimumTime -= DAY;
    maximumTime += DAY;
  }
  let minimumValue = Math.min(...values);
  let maximumValue = Math.max(...values);
  if (minimumValue === maximumValue) {
    const padding = Math.max(1, Math.abs(minimumValue) * 0.1);
    minimumValue -= padding;
    maximumValue += padding;
  } else {
    const padding = (maximumValue - minimumValue) * 0.08;
    minimumValue -= padding;
    maximumValue += padding;
  }
  const innerWidth = WIDTH - MARGIN.left - MARGIN.right;
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const x = value => MARGIN.left + (value - minimumTime) / (maximumTime - minimumTime) * innerWidth;
  const y = value => MARGIN.top + (maximumValue - value) / (maximumValue - minimumValue) * innerHeight;
  const timeRange = maximumTime - minimumTime;
  const yTicks = Array.from({ length: 5 }, (_, index) => minimumValue + (maximumValue - minimumValue) * index / 4);
  const xTicks = Array.from({ length: 5 }, (_, index) => minimumTime + timeRange * index / 4);
  const zeroVisible = minimumValue <= 0 && maximumValue >= 0;

  return `<svg class="line-chart" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="Courbes d’évolution du patrimoine">
    <title>Évolution du patrimoine par compte et global</title>
    ${yTicks.map(tick => `<line x1="${MARGIN.left}" y1="${y(tick).toFixed(2)}" x2="${WIDTH - MARGIN.right}" y2="${y(tick).toFixed(2)}" stroke="#e2e8f0" stroke-width="1" /><text x="${MARGIN.left - 10}" y="${(y(tick) + 4).toFixed(2)}" text-anchor="end" class="chart-axis-label">${escapeHtml(compactCurrency(tick, currency))}</text>`).join("")}
    ${zeroVisible ? `<line x1="${MARGIN.left}" y1="${y(0).toFixed(2)}" x2="${WIDTH - MARGIN.right}" y2="${y(0).toFixed(2)}" stroke="#94a3b8" stroke-width="1.5" />` : ""}
    ${xTicks.map(tick => `<line x1="${x(tick).toFixed(2)}" y1="${MARGIN.top}" x2="${x(tick).toFixed(2)}" y2="${HEIGHT - MARGIN.bottom}" stroke="#f1f5f9" stroke-width="1" /><text x="${x(tick).toFixed(2)}" y="${HEIGHT - MARGIN.bottom + 25}" text-anchor="middle" class="chart-axis-label">${escapeHtml(dateLabel(tick, timeRange))}</text>`).join("")}
    ${visible.map(candidate => renderLine(candidate.actualPoints, candidate.color, false, candidate.label, currency, x, y, candidate.type === "global")).join("")}
    ${visible.map(candidate => renderLine(projectionLine(candidate.actualPoints, candidate.projectedPoints), candidate.color, true, candidate.label, currency, x, y, candidate.type === "global")).join("")}
    ${visible.map(candidate => candidate.projectedPoints.length ? "" : renderEndpoint(candidate.actualPoints, candidate.color, candidate.label, currency, x, y)).join("")}
    ${visible.map(candidate => renderEndpoint(candidate.projectedPoints, candidate.color, candidate.label, currency, x, y)).join("")}
  </svg>`;
}
