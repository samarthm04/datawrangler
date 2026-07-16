'use strict';
/**
 * quality.js — quality profiling and dashboard rendering
 */

window.DataWrangler = window.DataWrangler || {};
var DW = window.DataWrangler;

DW.computeQuality = function(dataset, columnTypes) {
  if (!dataset || !dataset.length) return {
    nullPct: {}, dupeCount: 0, typeErrors: {},
    whitespace: {}, casingIssues: {}, outliers: {}, constantCols: [],
    totalIssues: 0,
  };
  const cols = Object.keys(dataset[0]);
  const total = dataset.length;
  const nullPct = {};
  const typeErrors = {};
  const whitespace = {};
  const casingIssues = {};
  const outliers = {};
  const constantCols = [];

  for (const col of cols) {
    const vals = dataset.map(r => r[col]);
    const nullCount = vals.filter(v => v === null || v === undefined || v === '').length;
    nullPct[col] = total ? Math.round((nullCount / total) * 1000) / 10 : 0;

    const dtype = columnTypes[col];
    const isNumeric = dtype === 'INT' || dtype === 'FLOAT';

    if (isNumeric) {
      typeErrors[col] = vals.filter(v => {
        if (v === null || v === undefined || v === '') return false;
        return isNaN(parseFloat(String(v)));
      }).length;
    } else {
      typeErrors[col] = 0;
    }

    // Whitespace (string columns)
    if (!isNumeric) {
      whitespace[col] = vals.filter(v => {
        if (v === null || v === undefined || v === '') return false;
        const s = String(v);
        return s !== s.trim();
      }).length;
    } else {
      whitespace[col] = 0;
    }

    // Casing inconsistencies (string columns)
    if (!isNumeric) {
      const nonEmpty = vals.filter(v => v !== null && v !== undefined && v !== '').map(String);
      const groups = {};
      nonEmpty.forEach(v => {
        const key = v.toLowerCase();
        if (!groups[key]) groups[key] = new Set();
        groups[key].add(v);
      });
      casingIssues[col] = Object.values(groups)
        .filter(s => s.size > 1)
        .reduce((sum, s) => sum + (s.size - 1), 0);
    } else {
      casingIssues[col] = 0;
    }

    // Outliers via Tukey fences (numeric columns only)
    if (isNumeric) {
      const nums = vals.map(v => parseFloat(String(v))).filter(n => !isNaN(n));
      if (nums.length >= 10) {
        const sorted = [...nums].sort((a, b) => a - b);
        const q1 = sorted[Math.floor(sorted.length * 0.25)];
        const q3 = sorted[Math.floor(sorted.length * 0.75)];
        const iqr = q3 - q1;
        const lo = q1 - 1.5 * iqr;
        const hi = q3 + 1.5 * iqr;
        outliers[col] = nums.filter(n => n < lo || n > hi).length;
      } else {
        outliers[col] = 0;
      }
    } else {
      outliers[col] = 0;
    }

    // Constant columns (zero variance — every non-null value identical)
    const nonNullVals = vals.filter(v => v !== null && v !== undefined && v !== '');
    if (nonNullVals.length > 0) {
      const first = String(nonNullVals[0]);
      if (nonNullVals.every(v => String(v) === first)) {
        constantCols.push(col);
      }
    }
  }

  const seen = new Set();
  let dupeCount = 0;
  for (const row of dataset) {
    const key = JSON.stringify(row);
    if (seen.has(key)) dupeCount++;
    else seen.add(key);
  }

  const totalIssues =
    Object.values(nullPct).filter(p => p > 0).length +
    dupeCount +
    Object.values(typeErrors).reduce((s, n) => s + n, 0) +
    Object.values(whitespace).reduce((s, n) => s + n, 0) +
    Object.values(casingIssues).reduce((s, n) => s + n, 0) +
    Object.values(outliers).reduce((s, n) => s + n, 0) +
    constantCols.length;

  return { nullPct, dupeCount, typeErrors, whitespace, casingIssues, outliers, constantCols, totalIssues, columnTypes };
};

DW.renderQualityDashboard = function(qualityResult, containerId) {
  const el = document.getElementById(containerId);
  if (!el) return;
  const { nullPct, dupeCount, typeErrors, whitespace, casingIssues, outliers, constantCols, totalIssues } = qualityResult;

  const banner = totalIssues > 0
    ? `<div class="quality-banner quality-banner--warn">${totalIssues} issue${totalIssues !== 1 ? 's' : ''} found</div>`
    : `<div class="quality-banner quality-banner--ok">No issues found</div>`;

  const nullPills = Object.entries(nullPct).map(([col, pct]) => {
    const te = typeErrors[col] || 0;
    const cls = (pct > 0 || te > 0) ? 'pill pill--warn' : 'pill pill--ok';
    return `<span class="${cls}" title="${col}: ${pct}% null, ${te} type errors">${col} ${pct}% null</span>`;
  }).filter((_, i, arr) => {
    const col = Object.keys(nullPct)[i];
    return (nullPct[col] || 0) > 0 || (typeErrors[col] || 0) > 0;
  }).join('');

  const wsPills = Object.entries(whitespace || {})
    .filter(([, n]) => n > 0)
    .map(([col, n]) => `<span class="pill pill--warn" title="${col}: ${n} values with leading/trailing spaces">${col} ${n} whitespace</span>`)
    .join('');

  const casingPills = Object.entries(casingIssues || {})
    .filter(([, n]) => n > 0)
    .map(([col, n]) => `<span class="pill pill--warn" title="${col}: ${n} inconsistent casing variants">${col} casing (${n})</span>`)
    .join('');

  const outlierPills = Object.entries(outliers || {})
    .filter(([, n]) => n > 0)
    .map(([col, n]) => `<span class="pill pill--warn" title="${col}: ${n} outlier values">${col} ${n} outliers</span>`)
    .join('');

  const constPills = (constantCols || [])
    .map(col => `<span class="pill pill--warn" title="${col}: constant column (zero variance)">${col} constant</span>`)
    .join('');

  const dupeEl = dupeCount > 0
    ? `<span class="pill pill--warn">${dupeCount} duplicate rows</span>`
    : '';

  el.innerHTML = `${banner}<div class="pill-strip">${nullPills}${wsPills}${casingPills}${outlierPills}${constPills}${dupeEl}</div>`;
};

DW.computeStats = function(dataset, columnTypes) {
  const stats = {};
  for (const [col, dtype] of Object.entries(columnTypes)) {
    if (dtype !== 'INT' && dtype !== 'FLOAT') continue;
    const nums = dataset.map(r => parseFloat(r[col])).filter(n => !isNaN(n));
    if (!nums.length) continue;
    const sorted = [...nums].sort((a, b) => a - b);
    stats[col] = {
      count: nums.length,
      mean: nums.reduce((a, b) => a + b, 0) / nums.length,
      min: sorted[0],
      max: sorted[sorted.length - 1],
    };
  }
  return stats;
};
