'use strict';
/**
 * app.js — DataWrangler main application logic
 * Wires all modules, manages state, handles UI events.
 */

window.DataWrangler = window.DataWrangler || {};
var DW = window.DataWrangler;

// ── App State ─────────────────────────────────────────────────────────────────
let state = {
  dataset: [],
  filename: '',
  columnTypes: {},
  qualityResult: {},
  stats: {},
  sessionId: null,
  undoStack: [],
  proposalPending: false,
};

const LARGE_DATASET_THRESHOLD = 50000;

// ── File-loaded event (module level — always registered, no DOMContentLoaded dep) ──
document.addEventListener('dw:fileloaded', function (e) {
  onFileLoaded(e.detail.result, e.detail.filename);
});

// ── Init ──────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  setupTabs();
  setupFileUpload();
  setupLLMBar();
  setupManualTransforms();
  setupFooterButtons();
  DW.renderLog();
});

// ── Tabs ──────────────────────────────────────────────────────────────────────
function setupTabs() {
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });
}

// ── File Upload ───────────────────────────────────────────────────────────────
// Parsing happens in the inline <script> in index.html (so it runs independently
// of this module). It fires document event 'dw:fileloaded' which DOMContentLoaded
// above catches and routes here.

function setupFileUpload() { /* drag/drop + input wiring handled by inline script */ }

function onFileLoaded(result, filename) {
  const info = document.getElementById('file-info');
  const setInfo = (msg, color) => {
    if (info) { info.textContent = msg; info.style.color = color || 'var(--text-muted)'; }
    console.log('[DW onFileLoaded]', msg);
  };

  setInfo('Step 1: received ' + result.rowCount + ' rows');

  try {
    state.dataset   = result.dataset;
    state.filename  = result.filename || filename;
    state.undoStack = [];
    state.sessionId = null;

    setInfo('Step 2: detecting types…');
    state.columnTypes = DW.detectTypes(state.dataset);

    setInfo('Step 3: computing quality…');
    state.qualityResult = DW.computeQuality(state.dataset, state.columnTypes);

    setInfo('Step 4: computing stats…');
    state.stats = DW.computeStats(state.dataset, state.columnTypes);

    setInfo('Step 5: rendering quality dashboard…');
    DW.renderQualityDashboard(state.qualityResult, 'quality-dashboard');
    if (state.qualityResult.totalIssues > 0) {
      const summary = DW.buildSchemaSummary(state.dataset, state.columnTypes, state.qualityResult);
      autoSuggestFixes(state.qualityResult, summary);
    }

    setInfo('Step 6: rendering stats…');
    renderStats();

    setInfo('Step 7: rendering table…');
    renderTable();

    setInfo('Step 8: rendering charts…');
    try {
      DW.renderCharts(state.dataset, state.columnTypes, 'chart-strip');
    } catch (chartErr) {
      console.error('[DW] chart error:', chartErr);
      const cs = document.getElementById('chart-strip');
      if (cs) cs.innerHTML = '<p class="no-charts-msg">Charts unavailable.</p>';
    }

    setInfo('Step 9: finalising…');
    DW.renderLog();
    populateColumnSelects();
    updateUndoBtn();

    showStatus(`Loaded ${result.rowCount} rows × ${result.colCount} columns from ${filename}`);
    setInfo(`${filename} — ${result.rowCount} rows × ${result.colCount} cols`, 'var(--primary)');

    fetch('http://localhost:8000/api/v1/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ label: filename }),
    }).then(r => r.ok ? r.json() : null)
      .then(s => { if (s) state.sessionId = s.id; })
      .catch(() => {});
  } catch (err) {
    console.error('[DW] onFileLoaded error:', err);
    setInfo('Error: ' + err.message + ' — check console for details', 'var(--error)');
    showStatus('Error: ' + err.message, true);
  }
}

async function autoSuggestFixes(qualityResult, schemaSummary) {
  const qd = document.getElementById('quality-dashboard');
  if (!qd) return;

  const { nullPct, typeErrors, whitespace, casingIssues, outliers, constantCols } = qualityResult;

  const affected = [];

  Object.keys(nullPct).filter(col => nullPct[col] > 0)
    .sort((a, b) => nullPct[b] - nullPct[a]).slice(0, 2)
    .forEach(col => affected.push({ col, msg: `fill nulls in ${col}` }));

  Object.keys(typeErrors).filter(col => typeErrors[col] > 0)
    .slice(0, 1).forEach(col => affected.push({ col, msg: `fix type errors in ${col}` }));

  Object.keys(whitespace || {}).filter(col => whitespace[col] > 0)
    .slice(0, 1).forEach(col => affected.push({ col, msg: `trim whitespace in ${col}` }));

  Object.keys(casingIssues || {}).filter(col => casingIssues[col] > 0)
    .slice(0, 1).forEach(col => affected.push({ col, msg: `normalise casing in ${col}` }));

  Object.keys(outliers || {}).filter(col => outliers[col] > 0)
    .slice(0, 1).forEach(col => affected.push({ col, msg: `filter outliers in ${col}` }));

  (constantCols || []).slice(0, 1)
    .forEach(col => affected.push({ col, msg: `drop constant column ${col}` }));

  const capped = affected.slice(0, 5);
  if (!capped.length) return;

  const loadingEl = document.createElement('p');
  loadingEl.className = 'suggestions-loading';
  loadingEl.textContent = 'Analysing issues…';
  qd.appendChild(loadingEl);

  try {
    const calls = capped.map(item =>
      DW.callAnalyse(item.msg, schemaSummary, state.sessionId || 'local')
        .then(r => (r.mode === 'command' && r.content) ? r.content : null)
        .catch(() => null)
    );

    const results = await Promise.all(calls);
    loadingEl.remove();

    const valid = results.filter(r => r && r.transform && r.column);
    if (!valid.length) return;

    const strip = document.createElement('div');
    strip.className = 'suggestion-strip';
    strip.innerHTML = '<p class="suggestion-strip__label">AI Suggestions</p>';

    valid.forEach(action => {
      const chip = document.createElement('button');
      chip.className = 'suggestion-chip';
      chip.innerHTML =
        `<span class="suggestion-chip__transform">${action.transform}</span>` +
        `<strong>${action.column}</strong> — ${action.rationale}`;
      chip.addEventListener('click', () => {
        const strip = chip.closest('.suggestion-strip');
        if (strip) strip.style.display = 'none';
        DW.renderProposalCard(
          action,
          approvedAction => onApproveAction(approvedAction),
          () => {
            if (strip) strip.style.display = '';
            DW._lockInput(false);
          }
        );
      });
      strip.appendChild(chip);
    });

    qd.appendChild(strip);
  } catch (_) {
    loadingEl.remove();
  }
}

function appendSnapshotPanel(oldDs, newDs, action) {
  const tableWrap = document.getElementById('data-table-wrap');
  if (!tableWrap || !newDs.length) return;

  let history = document.getElementById('snapshot-history');
  if (!history) {
    history = document.createElement('div');
    history.id = 'snapshot-history';
    tableWrap.insertAdjacentElement('afterend', history);
  }

  const cols = Object.keys(newDs[0]);
  const preview = newDs.slice(0, 100);

  const headerRow = `<tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr>`;
  const bodyRows = preview.map((row, i) => {
    const oldRow = oldDs[i];
    const rowChanged = !oldRow || JSON.stringify(row) !== JSON.stringify(oldRow);
    const cells = cols.map(col => {
      const cellChanged = rowChanged && (!oldRow || row[col] !== oldRow[col]);
      const val = row[col] === null || row[col] === undefined ? '' : row[col];
      return `<td${cellChanged ? ' class="cell--patched"' : ''}>${val}</td>`;
    }).join('');
    return `<tr${rowChanged ? ' class="row--changed"' : ''}>${cells}</tr>`;
  }).join('');

  const panel = document.createElement('div');
  panel.className = 'snapshot-panel';
  panel.innerHTML = `
    <div class="snapshot-header">→ ${action.transform} on "${action.column}" — ${action.rationale || ''}</div>
    <div class="snapshot-table-wrap">
      <table class="data-table"><thead>${headerRow}</thead><tbody>${bodyRows}</tbody></table>
    </div>`;

  history.prepend(panel);
}

function refreshUI() {
  if (!state.dataset.length) return;
  state.columnTypes = DW.detectTypes(state.dataset);
  state.qualityResult = DW.computeQuality(state.dataset, state.columnTypes);
  state.stats = DW.computeStats(state.dataset, state.columnTypes);

  DW.renderQualityDashboard(state.qualityResult, 'quality-dashboard');
  renderStats();
  renderTable();
  try {
    DW.renderCharts(state.dataset, state.columnTypes, 'chart-strip');
  } catch (chartErr) {
    console.error('Chart rendering failed:', chartErr);
    document.getElementById('chart-strip').innerHTML =
      '<p class="no-charts-msg">Charts unavailable (Chart.js failed to load).</p>';
  }
  DW.renderLog();
  populateColumnSelects();
  updateUndoBtn();
  updateFileInfo();
}

// ── File info ─────────────────────────────────────────────────────────────────
function updateFileInfo() {
  const el = document.getElementById('file-info');
  if (!el) return;
  const cols = Object.keys(state.dataset[0] || {}).length;
  el.textContent = `${state.filename} — ${state.dataset.length} rows × ${cols} cols`;
}

// ── Stats pills ───────────────────────────────────────────────────────────────
function renderStats() {
  const el = document.getElementById('stats-bar');
  if (!el) return;
  el.innerHTML = Object.entries(state.stats).map(([col, s]) =>
    `<span class="stat-pill"><b>${col}</b> mean ${s.mean.toFixed(2)} | min ${s.min} | max ${s.max} | n=${s.count}</span>`
  ).join('');
}

// ── Live Table ────────────────────────────────────────────────────────────────
function renderTable() {
  const el = document.getElementById('data-table-wrap');
  if (!el || !state.dataset.length) return;

  const cols = Object.keys(state.dataset[0]);
  const preview = state.dataset.slice(0, 100);
  const { nullPct, typeErrors, whitespace: wsMap, casingIssues, outliers } = state.qualityResult;

  const header = `<tr>${cols.map(c => {
    const dtype = state.columnTypes[c] || 'STR';
    const np = nullPct[c] || 0;
    const te = typeErrors[c] || 0;
    const ws = (wsMap && wsMap[c]) || 0;
    const ci = (casingIssues && casingIssues[c]) || 0;
    const ot = (outliers && outliers[c]) || 0;
    const warn = np > 0 ? `<span class="null-badge">${np}%</span>` : '';
    const errBadge = te > 0 ? `<span class="type-err-badge">${te}err</span>` : '';
    const wsBadge = ws > 0 ? `<span class="type-err-badge">${ws}ws</span>` : '';
    const ciBadge = ci > 0 ? `<span class="type-err-badge">${ci}case</span>` : '';
    const otBadge = ot > 0 ? `<span class="type-err-badge">${ot}out</span>` : '';
    return `<th><span class="type-badge type-badge--${dtype.toLowerCase()}">${dtype}</span> ${c}${warn}${errBadge}${wsBadge}${ciBadge}${otBadge}</th>`;
  }).join('')}</tr>`;

  const rows = preview.map(row =>
    `<tr>${cols.map(c => {
      const v = row[c];
      const isNull = v === null || v === undefined || v === '';
      const dtype = state.columnTypes[c];
      let cellClass = '';
      if (isNull) cellClass = 'cell--null';
      else if ((dtype === 'INT' || dtype === 'FLOAT') && isNaN(parseFloat(v))) cellClass = 'cell--type-err';
      return `<td class="${cellClass}">${isNull ? '' : v}</td>`;
    }).join('')}</tr>`
  ).join('');

  el.innerHTML = `<table class="data-table"><thead>${header}</thead><tbody>${rows}</tbody></table>`;
}

// ── Column selects ────────────────────────────────────────────────────────────
function populateColumnSelects() {
  if (!state.dataset.length) return;
  const cols = Object.keys(state.dataset[0]);
  document.querySelectorAll('.col-select').forEach(sel => {
    const current = sel.value;
    sel.innerHTML = cols.map(c => `<option value="${c}"${c === current ? ' selected' : ''}>${c}</option>`).join('');
  });
}

// ── LLM Bar ───────────────────────────────────────────────────────────────────
function setupLLMBar() {
  const input = document.getElementById('llm-input');
  const send = document.getElementById('llm-send');
  const modeLabel = document.getElementById('llm-mode-label');

  input.addEventListener('input', () => {
    const mode = DW.detectMode(input.value);
    modeLabel.textContent = mode.charAt(0).toUpperCase() + mode.slice(1);
    modeLabel.className = `mode-label mode-label--${mode}`;
  });

  send.addEventListener('click', sendLLM);
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendLLM(); } });
}

async function sendLLM() {
  const input = document.getElementById('llm-input');
  const msg = input.value.trim();
  if (!msg || !state.dataset.length) return;

  DW.renderChatBubble('user', msg);
  input.value = '';
  DW._lockInput(true);
  showStatus('Asking DataWrangler AI…');

  const spinner = document.getElementById('llm-spinner');
  if (spinner) spinner.style.display = 'inline';

  try {
    const schemaSummary = DW.buildSchemaSummary(state.dataset, state.columnTypes, state.qualityResult);
    const matchingRows = DW.findMatchingRows(state.dataset, msg);
    const rowContext = matchingRows.length ? DW.buildRowContext(matchingRows, state.columnTypes) : '';
    const result = await DW.callAnalyse(msg, schemaSummary + rowContext, state.sessionId || 'local');

    if (result.mode === 'chat') {
      DW.renderChatBubble('assistant', result.content);
      DW._lockInput(false);
    } else {
      DW.renderChatBubble('assistant', `Proposed: ${result.content.transform} on "${result.content.column}" — ${result.content.rationale}`);
      DW.renderProposalCard(
        result.content,
        (action) => onApproveAction(action),
        () => {
          DW.renderChatBubble('assistant', 'Action rejected.');
          DW._lockInput(false);
        }
      );
    }
  } catch (err) {
    DW.renderChatBubble('assistant', `Error: ${err.message}`);
    DW._lockInput(false);
  } finally {
    if (spinner) spinner.style.display = 'none';
    showStatus('');
  }
}

async function onApproveAction(action) {
  const preDataset = state.dataset.slice();
  state.undoStack.push(preDataset);
  const t0 = performance.now();
  console.log('[DW onApproveAction] action received:', JSON.stringify(action));
  try {
    let result;
    if (state.dataset.length > LARGE_DATASET_THRESHOLD && state.sessionId) {
      const resp = await fetch('http://localhost:8000/api/v1/transform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: state.sessionId, dataset: state.dataset, action }),
      });
      const data = await resp.json();
      state.dataset = data.dataset;
      result = { rowCountBefore: data.rowCountBefore, rowCountAfter: data.rowCountAfter, durationMs: data.durationMs };
    } else {
      console.log('[DW] calling applyTransform:', action.transform, action.column, action.parameters);
      result = DW.applyTransform(state.dataset, action.transform, action.column, action.parameters);
      state.dataset = result.dataset;
    }

    if (typeof DW.appendLogEntry === 'function') {
      DW.appendLogEntry({
        timestamp: new Date().toISOString(),
        transformName: action.transform,
        column: action.column,
        parameters: action.parameters,
        rowCountBefore: result.rowCountBefore,
        rowCountAfter: result.rowCountAfter,
        durationMs: result.durationMs || (performance.now() - t0),
        source: 'llm',
        llmRationale: action.rationale,
        llmModel: 'claude-sonnet-4-20250514',
      });
    }

    refreshUI();
    appendSnapshotPanel(preDataset, state.dataset, action);

    if (state.qualityResult.totalIssues > 0) {
      autoSuggestFixes(
        state.qualityResult,
        DW.buildSchemaSummary(state.dataset, state.columnTypes, state.qualityResult)
      );
    } else {
      const qd = document.getElementById('quality-dashboard');
      if (qd) {
        const done = document.createElement('p');
        done.className = 'wrangled-badge';
        done.textContent = '✅ Dataset fully wrangled';
        qd.appendChild(done);
      }
    }

    DW._lockInput(false);
    showStatus(`Applied: ${action.transform} on "${action.column}"`);
  } catch (err) {
    console.error('[DW onApproveAction] FAILED:', err);
    state.dataset = preDataset;
    state.undoStack.pop();
    DW._lockInput(false);
    showStatus('Transform failed: ' + err.message, true);
  }
}

// ── Manual Transforms ─────────────────────────────────────────────────────────
function setupManualTransforms() {
  document.querySelectorAll('[data-transform]').forEach(btn => {
    btn.addEventListener('click', () => {
      const transform = btn.dataset.transform;
      showManualForm(transform);
    });
  });
}

function showManualForm(transform) {
  const container = document.getElementById('manual-form-container');
  if (!container || !state.dataset.length) return;

  const cols = Object.keys(state.dataset[0]);
  const colOpts = cols.map(c => `<option value="${c}">${c}</option>`).join('');

  let extraFields = '';
  switch (transform) {
    case 'fillNulls':
      extraFields = `
        <label>Method
          <select name="method">
            <option value="mean">Mean</option><option value="median">Median</option>
            <option value="mode">Mode</option><option value="constant">Constant</option>
          </select>
        </label>
        <label>Constant value <input name="value" type="text" placeholder="e.g. 0 or N/A"></label>`;
      break;
    case 'filterRows':
      extraFields = `
        <label>Operator
          <select name="operator">
            <option value="equals">Equals</option><option value="notEquals">Not equals</option>
            <option value="contains">Contains</option><option value="greaterThan">Greater than</option>
            <option value="lessThan">Less than</option>
          </select>
        </label>
        <label>Value <input name="value" type="text"></label>`;
      break;
    case 'renameColumn':
      extraFields = `<label>New name <input name="newName" type="text"></label>`;
      break;
    case 'normaliseCase':
      extraFields = `
        <label>Mode
          <select name="mode">
            <option value="lower">Lower</option><option value="upper">Upper</option><option value="title">Title</option>
          </select>
        </label>`;
      break;
    case 'typeCast':
      extraFields = `
        <label>Target type
          <select name="target">
            <option value="str">String</option><option value="int">Integer</option>
            <option value="float">Float</option><option value="bool">Boolean</option>
          </select>
        </label>`;
      break;
  }

  container.innerHTML = `
    <form id="manual-form" class="manual-form">
      <div class="manual-form__header">
        <strong>${transform}</strong>
        <button type="button" id="manual-form-close" class="btn-icon">✕</button>
      </div>
      <label>Column
        <select name="column" class="col-select">${colOpts}</select>
      </label>
      ${extraFields}
      <button type="submit" class="btn btn--primary">Apply</button>
    </form>`;

  document.getElementById('manual-form-close').onclick = () => { container.innerHTML = ''; };
  document.getElementById('manual-form').onsubmit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const params = Object.fromEntries(fd.entries());
    const column = params.column;
    delete params.column;
    applyManualTransform(transform, column, params);
    container.innerHTML = '';
  };
}

function applyManualTransform(transform, column, parameters) {
  if (!state.dataset.length) return;
  state.undoStack.push(state.dataset.slice());
  const t0 = performance.now();
  const result = DW.applyTransform(state.dataset, transform, column, parameters);
  state.dataset = result.dataset;
  const durationMs = performance.now() - t0;

  DW.appendLogEntry({
    timestamp: new Date().toISOString(),
    transformName: transform,
    column,
    parameters,
    rowCountBefore: result.rowCountBefore,
    rowCountAfter: result.rowCountAfter,
    durationMs,
    source: 'manual',
  });

  refreshUI();
  showStatus(`Applied: ${transform} on "${column}"`);
}

// ── Footer Buttons ────────────────────────────────────────────────────────────
function setupFooterButtons() {
  document.getElementById('btn-undo')?.addEventListener('click', doUndo);
  document.getElementById('btn-export-csv')?.addEventListener('click', exportCSV);
  document.getElementById('btn-export-json')?.addEventListener('click', exportBundle);
  document.getElementById('btn-export-log')?.addEventListener('click', () => DW.exportLogAsJSON());
  document.getElementById('btn-export-recipe')?.addEventListener('click', () => DW.exportWranglingRecipe());
}

function doUndo() {
  if (!state.undoStack.length) return;
  state.dataset = state.undoStack.pop();
  DW.transformLog.pop();
  refreshUI();
  showStatus('Undo successful.');
}

function updateUndoBtn() {
  const btn = document.getElementById('btn-undo');
  if (btn) btn.disabled = !state.undoStack.length;
}

function exportCSV() {
  if (!state.dataset.length) return;
  const csv = Papa.unparse(state.dataset);
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `datawrangler-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportBundle() {
  if (!state.dataset.length) return;
  const bundle = {
    filename: state.filename,
    exportedAt: new Date().toISOString(),
    rowCount: state.dataset.length,
    columnTypes: state.columnTypes,
    qualitySummary: state.qualityResult,
    wranglingRecipe: DW.transformLog.map(e => ({
      transform: e.transformName, column: e.column,
      parameters: e.parameters, rationale: e.llmRationale || '', source: e.source,
    })),
    auditTrail: DW.transformLog,
  };
  const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `datawrangler-bundle-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Status bar ────────────────────────────────────────────────────────────────
function showStatus(msg, isError = false) {
  const el = document.getElementById('status-bar');
  if (!el) return;
  el.textContent = msg;
  el.className = `status-bar${isError ? ' status-bar--error' : ''}`;
}
