import { calculateInvestment, calculateProperty } from "./model.js";

export const CHART_TYPES = [
  { id: "savings", label: "Épargne" },
  { id: "investments", label: "Investissements" },
  { id: "properties", label: "Immobilier" }
];

export const CHART_COLORS = [
  "#2563eb",
  "#7c3aed",
  "#059669",
  "#d97706",
  "#dc2626",
  "#0891b2",
  "#be185d",
  "#4f46e5",
  "#65a30d",
  "#ea580c"
];

export function chartAccountKey(type, id) {
  return `${type}:${id}`;
}

export function createChartOptions() {
  return {
    duration: 10,
    mode: "combined",
    showGlobal: true,
    types: { savings: true, investments: true, properties: true },
    accounts: {}
  };
}

export function normalizeChartOptions(options = {}) {
  const defaults = createChartOptions();
  const duration = Number(options.duration);
  const types = { ...defaults.types };
  for (const type of CHART_TYPES) {
    if (options.types && typeof options.types[type.id] === "boolean") {
      types[type.id] = options.types[type.id];
    }
  }
  const accounts = {};
  if (options.accounts && typeof options.accounts === "object") {
    for (const [key, selected] of Object.entries(options.accounts)) {
      if (typeof selected === "boolean") {
        accounts[key] = selected;
      }
    }
  }
  return {
    duration: Number.isFinite(duration) ? Math.min(50, Math.max(1, Math.round(duration))) : defaults.duration,
    mode: ["history", "projection", "combined"].includes(options.mode) ? options.mode : defaults.mode,
    showGlobal: options.showGlobal !== false,
    types,
    accounts
  };
}

function finiteNumber(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function dateOnly(value) {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (Number.isNaN(date.getTime())) {
    const now = new Date();
    return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  }
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

function addMonths(date, amount) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + amount;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay)));
}

function timestamp(date) {
  return Date.parse(`${date}T00:00:00Z`);
}

function currentAccounts(vault) {
  const savings = Array.isArray(vault.savings) ? vault.savings : [];
  const investments = Array.isArray(vault.investments) ? vault.investments : [];
  const properties = Array.isArray(vault.properties) ? vault.properties : [];
  return [
    ...savings.map(account => ({
      id: account.id,
      type: "savings",
      name: account.name,
      currentValue: finiteNumber(account.balance),
      grossValue: finiteNumber(account.balance),
      annualRate: finiteNumber(account.annualReturnRate),
      monthlyContribution: Math.max(0, finiteNumber(account.monthlyContribution)),
      debt: 0,
      isCurrent: true
    })),
    ...investments.map(investment => {
      const value = calculateInvestment(investment).currentValue;
      return {
        id: investment.id,
        type: "investments",
        name: investment.name,
        currentValue: finiteNumber(value),
        grossValue: finiteNumber(value),
        annualRate: finiteNumber(investment.annualReturnRate),
        monthlyContribution: 0,
        debt: 0,
        isCurrent: true
      };
    }),
    ...properties.map(property => {
      const result = calculateProperty(property);
      return {
        id: property.id,
        type: "properties",
        name: property.name,
        currentValue: finiteNumber(result.equity),
        grossValue: finiteNumber(property.currentValue),
        annualRate: finiteNumber(property.annualGrowthRate),
        monthlyContribution: 0,
        debt: finiteNumber(property.loanOutstanding),
        isCurrent: true
      };
    })
  ];
}

export function getChartAccounts(vault) {
  const accounts = new Map();
  for (const account of currentAccounts(vault)) {
    const key = chartAccountKey(account.type, account.id);
    accounts.set(key, { ...account, key });
  }
  const snapshots = Array.isArray(vault.snapshots) ? vault.snapshots : [];
  for (const snapshot of snapshots) {
    const snapshotAccounts = Array.isArray(snapshot.accounts) ? snapshot.accounts : [];
    for (const account of snapshotAccounts) {
      const key = chartAccountKey(account.type, account.id);
      if (!accounts.has(key)) {
        accounts.set(key, {
          id: account.id,
          type: account.type,
          name: account.name,
          key,
          currentValue: null,
          grossValue: null,
          annualRate: 0,
          monthlyContribution: 0,
          debt: 0,
          isCurrent: false
        });
      }
    }
  }
  return [...accounts.values()].map((account, index) => ({
    ...account,
    color: CHART_COLORS[index % CHART_COLORS.length]
  }));
}

function isSelected(account, options) {
  return options.types[account.type] !== false && options.accounts[account.key] !== false;
}

export function projectAccount(account, months) {
  if (!account.isCurrent) {
    return [];
  }
  const totalMonths = Math.max(0, Math.round(finiteNumber(months)));
  const annualRate = Math.min(1, Math.max(-1, finiteNumber(account.annualRate)));
  const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
  const monthlyContribution = Math.max(0, finiteNumber(account.monthlyContribution));
  const debt = finiteNumber(account.debt);
  let grossValue = finiteNumber(account.grossValue);
  const values = [finiteNumber(account.currentValue)];
  for (let month = 1; month <= totalMonths; month += 1) {
    grossValue = grossValue * (1 + monthlyRate) + monthlyContribution;
    const value = grossValue - debt;
    if (!Number.isFinite(grossValue) || !Number.isFinite(value)) {
      throw new Error("La projection dépasse les capacités de calcul. Réduisez la durée, le rendement ou les montants saisis.");
    }
    values.push(value);
  }
  return values;
}

function inPeriod(snapshot, start, end) {
  const time = timestamp(snapshot.date);
  return Number.isFinite(time) && (start === null || time >= start) && time <= end;
}

function historicalPoints(vault, account, start, end) {
  const snapshots = Array.isArray(vault.snapshots) ? vault.snapshots : [];
  return snapshots
    .filter(snapshot => inPeriod(snapshot, start, end))
    .map(snapshot => {
      const snapshotAccounts = Array.isArray(snapshot.accounts) ? snapshot.accounts : [];
      const value = snapshotAccounts.find(candidate => (
        candidate.id === account.id && candidate.type === account.type
      ));
      return value && Number.isFinite(value.value)
        ? { date: snapshot.date, value: value.value }
        : null;
    })
    .filter(Boolean)
    .sort((left, right) => left.date.localeCompare(right.date));
}

function uniquePoints(points) {
  const byDate = new Map();
  for (const point of points) {
    if (point && Number.isFinite(point.value) && Number.isFinite(timestamp(point.date))) {
      byDate.set(point.date, point);
    }
  }
  return [...byDate.values()].sort((left, right) => left.date.localeCompare(right.date));
}

function globalHistoricalPoints(vault, selected, filtered, start, end) {
  const selectedKeys = new Set(selected.map(account => account.key));
  const snapshots = Array.isArray(vault.snapshots) ? vault.snapshots : [];
  return snapshots
    .filter(snapshot => inPeriod(snapshot, start, end))
    .map(snapshot => {
      if (!filtered) {
        return Number.isFinite(snapshot.netWorth) ? { date: snapshot.date, value: snapshot.netWorth } : null;
      }
      if (!Array.isArray(snapshot.accounts)) {
        return null;
      }
      const values = snapshot.accounts.filter(account => (
        selectedKeys.has(chartAccountKey(account.type, account.id)) && Number.isFinite(account.value)
      ));
      return values.length ? {
        date: snapshot.date,
        value: values.reduce((sum, account) => sum + account.value, 0)
      } : null;
    })
    .filter(Boolean)
    .sort((left, right) => left.date.localeCompare(right.date));
}

export function buildChartData(vault, rawOptions = {}) {
  const options = normalizeChartOptions(rawOptions);
  const today = dateOnly(rawOptions.today ?? new Date());
  const months = options.duration * 12;
  const todayTime = today.getTime();
  const historyStart = options.mode === "history" ? addMonths(today, -months).getTime() : null;
  const accounts = getChartAccounts(vault);
  const selected = accounts.filter(account => isSelected(account, options));
  const currentSelected = selected.filter(account => account.isCurrent);
  const anyTypeSelected = CHART_TYPES.some(type => options.types[type.id] !== false);
  const excludedAccounts = accounts.filter(account => !isSelected(account, options));
  const filtered = !anyTypeSelected || excludedAccounts.length > 0;
  const includeHistory = options.mode !== "projection";
  const includeProjection = options.mode !== "history";
  const projections = new Map();
  if (includeProjection) {
    for (const account of currentSelected) {
      projections.set(account.key, projectAccount(account, months));
    }
  }
  const series = [];

  if (options.showGlobal) {
    const actualPoints = includeHistory ? globalHistoricalPoints(vault, selected, filtered, historyStart, todayTime) : [];
    if (currentSelected.length && includeProjection) {
      actualPoints.push({
        date: isoDate(today),
        value: currentSelected.reduce((sum, account) => sum + account.currentValue, 0)
      });
    }
    const projectedPoints = includeProjection && currentSelected.length
      ? Array.from({ length: months }, (_, index) => {
        const month = index + 1;
        return {
          date: isoDate(addMonths(today, month)),
          value: currentSelected.reduce((sum, account) => sum + projections.get(account.key)[month], 0)
        };
      })
      : [];
    const normalizedActual = uniquePoints(actualPoints);
    const normalizedProjected = uniquePoints(projectedPoints);
    if (normalizedActual.length || normalizedProjected.length) {
      series.push({
        id: "global",
        key: "global",
        label: filtered ? "Total des comptes cochés" : "Patrimoine global",
        type: "global",
        color: "#17233c",
        actualPoints: normalizedActual,
        projectedPoints: normalizedProjected
      });
    }
  }

  for (const account of selected) {
    const actualPoints = includeHistory ? historicalPoints(vault, account, historyStart, todayTime) : [];
    if (account.isCurrent && includeProjection) {
      actualPoints.push({ date: isoDate(today), value: account.currentValue });
    }
    const values = projections.get(account.key) || [];
    const projectedPoints = includeProjection && account.isCurrent
      ? values.slice(1).map((value, index) => ({
        date: isoDate(addMonths(today, index + 1)),
        value
      }))
      : [];
    const normalizedActual = uniquePoints(actualPoints);
    const normalizedProjected = uniquePoints(projectedPoints);
    if (normalizedActual.length || normalizedProjected.length) {
      series.push({
        id: account.key,
        key: account.key,
        label: account.name,
        type: account.type,
        color: account.color,
        actualPoints: normalizedActual,
        projectedPoints: normalizedProjected
      });
    }
  }

  const actualDates = series.flatMap(candidate => candidate.actualPoints).map(point => point.date).sort();
  const projectedDates = series.flatMap(candidate => candidate.projectedPoints).map(point => point.date).sort();
  const startDate = options.mode === "projection"
    ? isoDate(today)
    : options.mode === "history"
      ? isoDate(addMonths(today, -months))
      : actualDates[0] || isoDate(today);
  const endDate = options.mode === "history"
    ? isoDate(today)
    : projectedDates[projectedDates.length - 1] || actualDates[actualDates.length - 1] || isoDate(today);
  const snapshots = Array.isArray(vault.snapshots) ? vault.snapshots : [];

  return {
    accounts: accounts.map(account => ({ ...account, selected: isSelected(account, options) })),
    series,
    options,
    filtered,
    startDate,
    endDate,
    hasHistory: snapshots.length > 0,
    hasDetailedHistory: snapshots.some(snapshot => Array.isArray(snapshot.accounts)),
    hasProjection: currentSelected.length > 0 && includeProjection
  };
}
