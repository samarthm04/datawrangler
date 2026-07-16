'use strict';
/**
 * illustrator.js — Engine Illustrator animation logic
 *
 * animRunId pattern (mandatory):
 *   - Global: let animRunId = 0
 *   - On ▶ Run: const runId = ++animRunId; loop checks if (animRunId !== runId) return;
 *   - Jump to Result: ++animRunId (cancels running animation), then renders final state instantly
 *   - Boolean flag pattern is FORBIDDEN — integer IDs only.
 */

window.DataWrangler = window.DataWrangler || {};
const DW = window.DataWrangler;

let animRunId = 0;   // global counter — DO NOT convert to boolean

// ── Built-in datasets ─────────────────────────────────────────────────────────
const BUILT_IN_DATASETS = {
  sales: {
    label: 'Sales',
    data: [
      { id: 1, product: 'Widget A', region: 'north', revenue: 1200, date: '2024-01-15', active: 'true' },
      { id: 2, product: '  Widget B  ', region: 'South', revenue: null, date: '2024-02-10', active: 'false' },
      { id: 3, product: 'Widget C', region: 'east', revenue: 3400, date: '2024-01-20', active: 'true' },
      { id: 4, product: 'Widget A', region: 'north', revenue: 1200, date: '2024-01-15', active: 'true' },
      { id: 5, product: 'Widget D', region: 'WEST', revenue: 500, date: 'bad-date', active: 'true' },
      { id: 6, product: null, region: 'south', revenue: 2100, date: '2024-03-05', active: 'false' },
      { id: 7, product: 'Widget E', region: 'north', revenue: 4500, date: '2024-03-12', active: 'true' },
      { id: 8, product: 'Widget B', region: 'east', revenue: 800, date: '2024-02-18', active: 'false' },
      { id: 9, product: 'Widget F', region: 'West', revenue: null, date: '2024-04-01', active: 'true' },
      { id: 10, product: 'Widget G', region: 'south', revenue: 1500, date: '2024-04-10', active: 'true' },
      { id: 11, product: ' Widget H ', region: 'NORTH', revenue: 3200, date: '2024-05-01', active: 'false' },
      { id: 12, product: 'Widget I', region: 'east', revenue: 700, date: '2024-05-15', active: 'true' },
      { id: 13, product: 'Widget J', region: 'west', revenue: 2900, date: '2024-06-01', active: 'true' },
      { id: 14, product: 'Widget A', region: 'north', revenue: 1200, date: '2024-01-15', active: 'true' },
      { id: 15, product: 'Widget K', region: 'South', revenue: null, date: '2024-06-20', active: 'false' },
    ],
  },
  hr: {
    label: 'HR Records',
    data: [
      { emp_id: 101, name: 'Alice Sharma', dept: 'Engineering', salary: 95000, joined: '2020-03-01', remote: 'true' },
      { emp_id: 102, name: '  Bob Patel  ', dept: 'MARKETING', salary: null, joined: '2019-07-15', remote: 'false' },
      { emp_id: 103, name: 'Carol Lee', dept: 'engineering', salary: 78000, joined: '2021-01-10', remote: 'true' },
      { emp_id: 104, name: null, dept: 'HR', salary: 65000, joined: '2018-11-20', remote: 'false' },
      { emp_id: 105, name: 'Dave Kim', dept: 'Marketing', salary: 85000, joined: '2022-04-05', remote: 'true' },
      { emp_id: 103, name: 'Carol Lee', dept: 'engineering', salary: 78000, joined: '2021-01-10', remote: 'true' },
      { emp_id: 106, name: 'Eve Chen', dept: 'ENGINEERING', salary: null, joined: '2023-06-01', remote: 'false' },
      { emp_id: 107, name: ' Frank Roy ', dept: 'hr', salary: 60000, joined: '2017-09-30', remote: 'true' },
      { emp_id: 108, name: 'Grace Li', dept: 'Marketing', salary: 90000, joined: '2020-12-15', remote: 'false' },
      { emp_id: 109, name: 'Harry Singh', dept: 'engineering', salary: 102000, joined: '2019-03-22', remote: 'true' },
      { emp_id: 110, name: 'Isla Tan', dept: 'HR', salary: 58000, joined: '2021-08-07', remote: 'false' },
      { emp_id: 111, name: 'Jack Mehta', dept: 'Engineering', salary: null, joined: '2022-11-01', remote: 'true' },
      { emp_id: 112, name: 'Karen Wu', dept: 'marketing', salary: 82000, joined: '2020-05-19', remote: 'false' },
      { emp_id: 113, name: 'Leo Das', dept: 'ENGINEERING', salary: 71000, joined: '2023-01-15', remote: 'true' },
      { emp_id: 104, name: null, dept: 'HR', salary: 65000, joined: '2018-11-20', remote: 'false' },
    ],
  },
  transactions: {
    label: 'Transactions',
    data: [
      { txn_id: 'T001', account: 'ACC-100', amount: 1500.50, currency: 'USD', status: 'cleared', date: '2024-01-03' },
      { txn_id: 'T002', account: '  ACC-101  ', amount: null, currency: 'eur', status: 'PENDING', date: '2024-01-04' },
      { txn_id: 'T003', account: 'ACC-102', amount: 250.00, currency: 'USD', status: 'cleared', date: '2024-01-05' },
      { txn_id: 'T001', account: 'ACC-100', amount: 1500.50, currency: 'USD', status: 'cleared', date: '2024-01-03' },
      { txn_id: 'T004', account: null, amount: 780.25, currency: 'GBP', status: 'failed', date: '2024-01-06' },
      { txn_id: 'T005', account: 'ACC-103', amount: 3200.00, currency: 'USD', status: 'Cleared', date: '2024-01-07' },
      { txn_id: 'T006', account: 'ACC-104', amount: null, currency: 'EUR', status: 'pending', date: '2024-01-08' },
      { txn_id: 'T007', account: 'ACC-105', amount: 99.99, currency: 'usd', status: 'cleared', date: '2024-01-09' },
      { txn_id: 'T008', account: ' ACC-106 ', amount: 4500.00, currency: 'GBP', status: 'CLEARED', date: '2024-01-10' },
      { txn_id: 'T009', account: 'ACC-107', amount: 620.75, currency: 'USD', status: 'failed', date: 'invalid', },
      { txn_id: 'T010', account: 'ACC-108', amount: 1100.00, currency: 'eur', status: 'cleared', date: '2024-01-12' },
      { txn_id: 'T011', account: 'ACC-109', amount: null, currency: 'USD', status: 'pending', date: '2024-01-13' },
      { txn_id: 'T012', account: 'ACC-110', amount: 350.50, currency: 'GBP', status: 'cleared', date: '2024-01-14' },
      { txn_id: 'T013', account: null, amount: 890.00, currency: 'USD', status: 'PENDING', date: '2024-01-15' },
      { txn_id: 'T003', account: 'ACC-102', amount: 250.00, currency: 'USD', status: 'cleared', date: '2024-01-05' },
    ],
  },
};

// ── Transform specs ───────────────────────────────────────────────────────────
const TRANSFORM_SPECS = {
  fillNulls: {
    label: 'Fill Nulls',
    math: 'For each cell c in column C:\n  c′ = c   if c ≠ ∅\n  c′ = μ(C\\∅)  if method = mean\n  c′ = med(C\\∅) if method = median\n  c′ = mode(C\\∅) if method = mode\n  c′ = k   if method = constant (k ∈ params)',
    explanation: 'Replaces missing (null/empty) values in a column with a computed statistic or a user-supplied constant. This preserves row count while removing gaps that would break downstream aggregations.',
    pseudocode: [
      'def fill_nulls(df, col, method):',
      '    fill_val = compute_fill(df[col], method)',
      '    for i, cell in enumerate(df[col]):',
      '        if is_null(cell):',
      '            df[col][i] = fill_val  ← HIGHLIGHT',
      '    return df',
    ],
    highlightLine: 4,
    complexity: { time: 'O(n)', space: 'O(1)', passes: '2', reversible: 'No' },
    column: 'revenue',
    params: { method: 'median' },
    applyFn(data, col, params) {
      const vals = data.map(r => r[col]).filter(v => v !== null && v !== undefined && v !== '');
      const nums = vals.map(Number).filter(n => !isNaN(n)).sort((a, b) => a - b);
      const mid = Math.floor(nums.length / 2);
      const fill = nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
      return data.map(r => {
        const v = r[col];
        return (v === null || v === undefined || v === '') ? { ...r, [col]: fill } : r;
      });
    },
    affectedCheck(row, col) { return row[col] === null || row[col] === undefined || row[col] === ''; },
  },
  dropNullRows: {
    label: 'Drop Null Rows',
    math: 'D′ = { r ∈ D : r[C] ≠ ∅ }\nwhere C is the target column, ∅ denotes null/empty.',
    explanation: 'Removes every row where the target column is null or empty. Reduces row count, so use when nulls cannot be imputed and the row carries no usable signal.',
    pseudocode: [
      'def drop_null_rows(df, col):',
      '    result = []',
      '    for row in df:',
      '        if not is_null(row[col]):',
      '            result.append(row)  ← HIGHLIGHT',
      '    return DataFrame(result)',
    ],
    highlightLine: 4,
    complexity: { time: 'O(n)', space: 'O(n)', passes: '1', reversible: 'No' },
    column: 'product',
    params: {},
    applyFn(data, col) {
      return data.filter(r => r[col] !== null && r[col] !== undefined && r[col] !== '');
    },
    affectedCheck(row, col) { return row[col] === null || row[col] === undefined || row[col] === ''; },
  },
  deduplicate: {
    label: 'Deduplicate',
    math: 'D′ = { r ∈ D : first occurrence of key(r) }\nkey(r) = r[C] for column-scoped, or hash(r) for row-wide.',
    explanation: 'Retains the first occurrence of each unique key and removes subsequent duplicates. Ensures referential integrity in analytical pipelines that assume unique records.',
    pseudocode: [
      'def deduplicate(df, col):',
      '    seen = set()',
      '    result = []',
      '    for row in df:',
      '        key = row[col] if col else hash(row)',
      '        if key not in seen:',
      '            seen.add(key)',
      '            result.append(row)  ← HIGHLIGHT',
      '    return DataFrame(result)',
    ],
    highlightLine: 7,
    complexity: { time: 'O(n)', space: 'O(k)', passes: '1', reversible: 'No' },
    column: 'id',
    params: {},
    applyFn(data, col) {
      const seen = new Set();
      return data.filter(r => {
        const k = col ? String(r[col]) : JSON.stringify(r);
        if (seen.has(k)) return false;
        seen.add(k); return true;
      });
    },
    affectedCheck(row, col, seen) {
      const k = col ? String(row[col]) : JSON.stringify(row);
      if (seen.has(k)) return true;
      seen.add(k); return false;
    },
  },
  filterRows: {
    label: 'Filter Rows',
    math: 'D′ = { r ∈ D : op(r[C], v) = true }\nwhere op ∈ { =, ≠, ∋, >, < }',
    explanation: 'Keeps only rows satisfying a column-level predicate. All other rows are discarded. Used to scope a dataset to a relevant subset for analysis.',
    pseudocode: [
      'def filter_rows(df, col, op, val):',
      '    result = []',
      '    for row in df:',
      '        if evaluate(row[col], op, val):',
      '            result.append(row)  ← HIGHLIGHT',
      '    return DataFrame(result)',
    ],
    highlightLine: 4,
    complexity: { time: 'O(n)', space: 'O(k)', passes: '1', reversible: 'No' },
    column: 'active',
    params: { operator: 'equals', value: 'true' },
    applyFn(data, col, params) {
      const { operator, value } = params;
      return data.filter(r => {
        const v = r[col];
        switch (operator) {
          case 'equals': return String(v) === String(value);
          case 'notEquals': return String(v) !== String(value);
          case 'contains': return String(v).includes(value);
          case 'greaterThan': return parseFloat(v) > parseFloat(value);
          case 'lessThan': return parseFloat(v) < parseFloat(value);
          default: return true;
        }
      });
    },
    affectedCheck(row, col, params) {
      const v = row[col];
      switch (params.operator) {
        case 'equals': return String(v) !== String(params.value);
        default: return false;
      }
    },
  },
  renameColumn: {
    label: 'Rename Column',
    math: 'Schema′ = (Schema \\ {C}) ∪ {C′}\nAll r[C] → r[C′] for r ∈ D',
    explanation: 'Renames a column across all rows. Purely structural — no cell values change. Useful for standardising naming conventions before joining datasets.',
    pseudocode: [
      'def rename_column(df, old_col, new_col):',
      '    for row in df:',
      '        row[new_col] = row.pop(old_col)  ← HIGHLIGHT',
      '    schema.rename(old_col → new_col)',
      '    return df',
    ],
    highlightLine: 2,
    complexity: { time: 'O(n)', space: 'O(1)', passes: '1', reversible: 'Yes' },
    column: 'active',
    params: { newName: 'is_active' },
    applyFn(data, col, params) {
      return data.map(r => { const nr = { ...r }; nr[params.newName] = nr[col]; delete nr[col]; return nr; });
    },
    affectedCheck() { return true; },
  },
  trimWhitespace: {
    label: 'Trim Whitespace',
    math: 'c′ = strip(c) = c.replace(/^\\s+|\\s+$/g, "")\nApplied to all c in column C.',
    explanation: 'Strips leading and trailing whitespace from every cell in a string column. Essential before deduplication or joins, where "Alice" and " Alice " would otherwise be treated as distinct values.',
    pseudocode: [
      'def trim_whitespace(df, col):',
      '    for i, cell in enumerate(df[col]):',
      '        df[col][i] = cell.strip()  ← HIGHLIGHT',
      '    return df',
    ],
    highlightLine: 2,
    complexity: { time: 'O(n·m)', space: 'O(1)', passes: '1', reversible: 'No' },
    column: 'product',
    params: {},
    applyFn(data, col) {
      return data.map(r => ({ ...r, [col]: typeof r[col] === 'string' ? r[col].trim() : r[col] }));
    },
    affectedCheck(row, col) { return typeof row[col] === 'string' && row[col] !== row[col].trim(); },
  },
  normaliseCase: {
    label: 'Normalise Case',
    math: 'c′ = lower(c) | upper(c) | title(c)\nfor all c in column C, mode ∈ {lower, upper, title}',
    explanation: 'Converts all string values in a column to a uniform case. Required before groupBy operations — without it, "north", "North", and "NORTH" would create three separate groups.',
    pseudocode: [
      'def normalise_case(df, col, mode):',
      '    for i, cell in enumerate(df[col]):',
      '        if mode == "lower":',
      '            df[col][i] = cell.lower()  ← HIGHLIGHT',
      '        elif mode == "upper": ...',
      '        elif mode == "title": ...',
      '    return df',
    ],
    highlightLine: 3,
    complexity: { time: 'O(n·m)', space: 'O(1)', passes: '1', reversible: 'No' },
    column: 'region',
    params: { mode: 'lower' },
    applyFn(data, col, params) {
      const { mode = 'lower' } = params;
      return data.map(r => {
        const v = String(r[col] ?? '');
        let t;
        if (mode === 'upper') t = v.toUpperCase();
        else if (mode === 'title') t = v.replace(/\w\S*/g, w => w[0].toUpperCase() + w.slice(1).toLowerCase());
        else t = v.toLowerCase();
        return { ...r, [col]: t };
      });
    },
    affectedCheck(row, col, params) {
      const v = String(row[col] ?? '');
      const mode = params.mode || 'lower';
      if (mode === 'upper') return v !== v.toUpperCase();
      if (mode === 'title') return v !== v.replace(/\w\S*/g, w => w[0].toUpperCase() + w.slice(1).toLowerCase());
      return v !== v.toLowerCase();
    },
  },
  typeCast: {
    label: 'Type Cast',
    math: 'c′ = cast(c, T) where T ∈ {int, float, bool, str}\nc′ = NaN if cast fails (type error)',
    explanation: 'Coerces each cell in a column to the target type. Cells that cannot be converted become NaN/null and are flagged. Essential for arithmetic operations that require numeric types.',
    pseudocode: [
      'def type_cast(df, col, target):',
      '    failed = []',
      '    for i, cell in enumerate(df[col]):',
      '        try:',
      '            df[col][i] = cast(cell, target)  ← HIGHLIGHT',
      '        except:',
      '            df[col][i] = NaN',
      '            failed.append(i)',
      '    return df, failed',
    ],
    highlightLine: 4,
    complexity: { time: 'O(n)', space: 'O(f)', passes: '1', reversible: 'No' },
    column: 'revenue',
    params: { target: 'float' },
    applyFn(data, col, params) {
      const { target } = params;
      return data.map(r => {
        const v = r[col];
        if (v === null || v === undefined || v === '') return r;
        let c;
        try {
          if (target === 'int') c = parseInt(v, 10);
          else if (target === 'float') c = parseFloat(v);
          else if (target === 'bool') c = ['true','1','yes'].includes(String(v).toLowerCase());
          else c = String(v);
          if ((target === 'int' || target === 'float') && isNaN(c)) c = null;
        } catch { c = null; }
        return { ...r, [col]: c };
      });
    },
    affectedCheck(row, col) {
      const v = row[col];
      if (v === null) return false;
      return !isNaN(parseFloat(v));
    },
  },
};

// ── State ─────────────────────────────────────────────────────────────────────
let currentTransform = 'fillNulls';
let currentDatasetKey = 'sales';
let extraDatasets = {};    // uploaded datasets
let currentBefore = [];
let currentAfter = [];

// ── Init ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  buildTransformSelector();
  buildDatasetButtons();
  selectTransform('fillNulls');
  selectDataset('sales');
  setupUpload();
});

function buildTransformSelector() {
  const sel = document.getElementById('transform-select');
  sel.innerHTML = Object.entries(TRANSFORM_SPECS).map(([k, v]) =>
    `<option value="${k}">${v.label}</option>`
  ).join('');
  sel.addEventListener('change', () => selectTransform(sel.value));
}

function buildDatasetButtons() {
  const bar = document.getElementById('dataset-btn-bar');
  bar.innerHTML = Object.entries(BUILT_IN_DATASETS).map(([k, v]) =>
    `<button class="ds-btn${k === 'sales' ? ' active' : ''}" data-ds="${k}">${v.label}</button>`
  ).join('');
  bar.querySelectorAll('.ds-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      bar.querySelectorAll('.ds-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      selectDataset(btn.dataset.ds);
    });
  });
}

function selectTransform(key) {
  currentTransform = key;
  const spec = TRANSFORM_SPECS[key];
  document.getElementById('math-panel').textContent = spec.math;
  document.getElementById('explanation-panel').textContent = spec.explanation;
  renderPseudocode(spec);
  renderComplexity(spec.complexity);
  resetAnimation();
}

function selectDataset(key) {
  currentDatasetKey = key;
  resetAnimation();
}

function getDataset() {
  if (extraDatasets[currentDatasetKey]) return extraDatasets[currentDatasetKey];
  return BUILT_IN_DATASETS[currentDatasetKey]?.data || BUILT_IN_DATASETS.sales.data;
}

function renderPseudocode(spec) {
  const el = document.getElementById('pseudocode-panel');
  el.innerHTML = spec.pseudocode.map((line, i) => {
    const highlighted = i === spec.highlightLine;
    const escaped = line.replace(/</g, '&lt;').replace(/&gt;/g, '>').replace('← HIGHLIGHT', '');
    return `<span class="${highlighted ? 'hl-line' : ''}">${escaped}</span>`;
  }).join('\n');
}

function renderComplexity(c) {
  document.getElementById('complexity-badges').innerHTML =
    `<span class="badge-c">Time ${c.time}</span>
     <span class="badge-c">Space ${c.space}</span>
     <span class="badge-c">Passes ${c.passes}</span>
     <span class="badge-c badge-c--${c.reversible === 'Yes' ? 'ok' : 'no'}">Reversible: ${c.reversible}</span>`;
}

function resetAnimation() {
  ++animRunId;  // cancel any running animation
  const spec = TRANSFORM_SPECS[currentTransform];
  const data = getDataset().map(r => ({ ...r }));
  currentBefore = data;
  currentAfter = [];
  renderTable('before-tbody', data, null, spec);
  renderTable('live-tbody', data, null, spec);
  renderTable('after-tbody', [], null, spec);
  renderColHeaders(spec);
}

function renderColHeaders(spec) {
  const cols = getDataset().length ? Object.keys(getDataset()[0]) : [];
  const headerHTML = cols.map(c => `<th${c === spec.column ? ' class="col-target"' : ''}>${c}</th>`).join('');
  document.querySelectorAll('.anim-table thead tr').forEach(tr => { tr.innerHTML = headerHTML; });
}

function renderTable(tbodyId, rows, highlightedIdx, spec) {
  const el = document.getElementById(tbodyId);
  if (!el) return;
  const cols = rows.length ? Object.keys(rows[0]) : (getDataset().length ? Object.keys(getDataset()[0]) : []);
  el.innerHTML = rows.map((row, i) => {
    const isHL = i === highlightedIdx;
    return `<tr class="${isHL ? 'row-highlight' : ''}">${
      cols.map(c => {
        const v = row[c];
        const isNull = v === null || v === undefined || v === '';
        const isTarget = c === (spec ? spec.column : '');
        return `<td class="${isNull ? 'cell-null' : ''}${isTarget ? ' cell-target' : ''}">${isNull ? '<em>null</em>' : v}</td>`;
      }).join('')
    }</tr>`;
  }).join('');
}

// ── Animation sleep (respects animRunId cancellation) ─────────────────────────
function sleep(ms, runId) {
  return new Promise(resolve => {
    if (animRunId !== runId) { resolve(); return; }
    setTimeout(resolve, ms);
  });
}

// ── Run Step-by-Step ──────────────────────────────────────────────────────────
async function runStepByStep() {
  const runId = ++animRunId;  // increment and capture — mandatory pattern
  const spec = TRANSFORM_SPECS[currentTransform];
  const data = getDataset().map(r => ({ ...r }));
  currentBefore = data;

  renderTable('before-tbody', data, null, spec);
  renderTable('live-tbody', data, null, spec);
  renderTable('after-tbody', [], null, spec);

  const result = [];
  const seen = new Set();  // for deduplicate

  for (let i = 0; i < data.length; i++) {
    if (animRunId !== runId) return;  // cancellation check at every step

    // Highlight current row in live table
    const liveCopy = data.map((r, j) => ({ ...r }));
    renderTable('live-tbody', liveCopy, i, spec);

    await sleep(120, runId);
    if (animRunId !== runId) return;

    // Determine if this row is affected
    let affected;
    if (currentTransform === 'deduplicate') {
      affected = spec.affectedCheck(data[i], spec.column, seen);
    } else if (currentTransform === 'filterRows') {
      affected = spec.affectedCheck(data[i], spec.column, spec.params);
    } else {
      affected = spec.affectedCheck(data[i], spec.column);
    }

    if (!affected || currentTransform === 'fillNulls' || currentTransform === 'trimWhitespace' ||
        currentTransform === 'normaliseCase' || currentTransform === 'typeCast' ||
        currentTransform === 'renameColumn') {
      // Apply transform to this row
      const applied = spec.applyFn([data[i]], spec.column, spec.params)[0];
      result.push(applied);
    } else if (currentTransform === 'dropNullRows' || currentTransform === 'deduplicate' || currentTransform === 'filterRows') {
      // Row is removed — skip
    } else {
      result.push(data[i]);
    }

    renderTable('after-tbody', result, result.length - 1, spec);
    await sleep(80, runId);
    if (animRunId !== runId) return;
  }

  if (animRunId !== runId) return;
  currentAfter = result;
  renderTable('live-tbody', result, null, spec);
  renderTable('after-tbody', result, null, spec);
  showStatus_ill(`Animation complete — ${data.length} → ${result.length} rows`);
}

// ── Jump to Result ────────────────────────────────────────────────────────────
function jumpToResult() {
  ++animRunId;  // cancel running animation instantly — no skipMode needed
  const spec = TRANSFORM_SPECS[currentTransform];
  const data = getDataset().map(r => ({ ...r }));
  const result = spec.applyFn(data, spec.column, spec.params);
  currentBefore = data;
  currentAfter = result;
  renderTable('before-tbody', data, null, spec);
  renderTable('live-tbody', result, null, spec);
  renderTable('after-tbody', result, null, spec);
  showStatus_ill(`Jumped to result — ${data.length} → ${result.length} rows`);
}

// ── Upload CSV/Excel ───────────────────────────────────────────────────────────
function setupUpload() {
  const input = document.getElementById('ill-file-input');
  input.addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const result = await DW.handleFile(file);
      const key = 'uploaded_' + file.name;
      extraDatasets[key] = result.dataset;
      const bar = document.getElementById('dataset-btn-bar');
      const btn = document.createElement('button');
      btn.className = 'ds-btn';
      btn.dataset.ds = key;
      btn.textContent = file.name;
      btn.addEventListener('click', () => {
        bar.querySelectorAll('.ds-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectDataset(key);
      });
      bar.appendChild(btn);
      btn.click();
    } catch (err) {
      showStatus_ill('Error: ' + err.message);
    }
  });
}

function showStatus_ill(msg) {
  const el = document.getElementById('ill-status');
  if (el) el.textContent = msg;
}

// Expose run/jump/reset for inline onclick
window._illRun = runStepByStep;
window._illJump = jumpToResult;
window._illReset = resetAnimation;
