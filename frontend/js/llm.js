'use strict';
/**
 * llm.js — Claude API proxy module (routes through FastAPI backend)
 * Privacy: ONLY schema summary is sent — raw cell values never leave the browser.
 */

window.DataWrangler = window.DataWrangler || {};
var DW = window.DataWrangler;

const BACKEND_URL = 'http://localhost:8000';

const COMMAND_VERBS = new Set([
  'fill','drop','remove','rename','trim','normalise','normalize',
  'cast','convert','filter','deduplicate','clean','fix',
  'replace','delete','strip','change','transform',
]);

DW.detectMode = function(message) {
  const words = message.toLowerCase().split(/\s+/);
  return words.some(w => COMMAND_VERBS.has(w)) ? 'command' : 'chat';
};

DW.buildSchemaSummary = function(dataset, columnTypes, qualityResult) {
  if (!dataset || !dataset.length) return 'No dataset loaded.';
  const cols = Object.keys(dataset[0]);
  const qr = qualityResult || {};
  const lines = [`Row count: ${dataset.length}`, 'Columns:'];
  for (const col of cols) {
    const dtype = columnTypes[col] || 'STR';
    const nullPct = (qr.nullPct && qr.nullPct[col]) || 0;
    const typeErr = (qr.typeErrors && qr.typeErrors[col]) || 0;
    const ws = (qr.whitespace && qr.whitespace[col]) || 0;
    const ci = (qr.casingIssues && qr.casingIssues[col]) || 0;
    const ot = (qr.outliers && qr.outliers[col]) || 0;
    const isConst = qr.constantCols && qr.constantCols.includes(col);
    const flags = [];
    if (nullPct > 0) flags.push(`null=${nullPct.toFixed(1)}%`);
    if (typeErr > 0) flags.push(`type_errors=${typeErr}`);
    if (ws > 0) flags.push(`whitespace=${ws}`);
    if (ci > 0) flags.push(`casing_variants=${ci}`);
    if (ot > 0) flags.push(`outliers=${ot}`);
    if (isConst) flags.push('constant=true');
    const flagStr = flags.length ? `, ${flags.join(', ')}` : '';
    lines.push(`  - "${col}": type=${dtype}${flagStr}`);
  }
  if (qr.dupeCount && qr.dupeCount > 0) {
    lines.push(`Duplicate rows: ${qr.dupeCount}`);
  }
  return lines.join('\n');
};

DW.findMatchingRows = function(dataset, message, maxRows) {
  if (!dataset || !dataset.length) return [];
  maxRows = maxRows || 5;
  const stop = new Set(['what','was','the','with','for','and','or','in','is','are',
    'a','an','to','of','it','this','that','issue','problem','error','issues','why',
    'show','me','about','record','row','entry','employee','person','data']);
  const tokens = message.toLowerCase().split(/[\s,?!.'"]+/)
    .filter(t => t.length > 2 && !stop.has(t));
  if (!tokens.length) return [];
  const matched = [];
  for (const row of dataset) {
    const haystack = Object.values(row).join(' ').toLowerCase();
    if (tokens.some(t => haystack.includes(t))) {
      matched.push(row);
      if (matched.length >= maxRows) break;
    }
  }
  return matched;
};

DW.buildRowContext = function(rows, columnTypes) {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const lines = ['\nMatching records found in dataset:'];
  rows.forEach((row, i) => {
    const cells = cols.map(col => {
      const v = row[col];
      const empty = v === null || v === undefined || v === '';
      const issues = [];
      if (empty) { issues.push('empty'); }
      else {
        if (typeof v === 'string' && v !== v.trim()) issues.push('whitespace');
        const dtype = (columnTypes || {})[col];
        if ((dtype === 'INT' || dtype === 'FLOAT') && isNaN(parseFloat(String(v)))) issues.push('type error');
      }
      const flag = issues.length ? ` ⚠ ${issues.join(', ')}` : '';
      return `${col}: ${empty ? '(empty)' : v}${flag}`;
    });
    lines.push(`  [${i + 1}] ${cells.join(' | ')}`);
  });
  return lines.join('\n');
};

DW.callAnalyse = async function(message, schemaSummary, sessionId) {
  const res = await fetch(`${BACKEND_URL}/api/v1/analyse`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, schema_summary: schemaSummary, session_id: sessionId }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Backend error ${res.status}`);
  }
  return res.json();
};

DW.renderChatBubble = function(role, text) {
  const panel = document.getElementById('chat-history');
  if (!panel) return;
  const div = document.createElement('div');
  div.className = `chat-bubble chat-bubble--${role}`;
  div.textContent = text;
  panel.appendChild(div);
  panel.scrollTop = panel.scrollHeight;
  // Keep only last 10 bubbles
  const bubbles = panel.querySelectorAll('.chat-bubble');
  if (bubbles.length > 20) bubbles[0].remove();
};

DW.renderProposalCard = function(actionObject, onApprove, onReject) {
  const container = document.getElementById('proposal-card-container');
  if (!container) return;
  container.innerHTML = `
    <div class="proposal-card">
      <div class="proposal-card__header">
        <span class="proposal-card__label">Proposed Action</span>
        <span class="badge badge--llm">LLM</span>
      </div>
      <dl class="proposal-card__fields">
        <dt>Transform</dt><dd>${actionObject.transform}</dd>
        <dt>Column</dt><dd>${actionObject.column || '<em>table-wide</em>'}</dd>
        <dt>Parameters</dt><dd><code>${JSON.stringify(actionObject.parameters)}</code></dd>
        <dt>Rationale</dt><dd>${actionObject.rationale}</dd>
      </dl>
      <div class="proposal-card__actions">
        <button id="proposal-approve" class="btn btn--primary">Approve</button>
        <button id="proposal-reject" class="btn btn--ghost">Reject</button>
      </div>
    </div>`;
  document.getElementById('proposal-approve').onclick = () => {
    container.innerHTML = '';
    onApprove(actionObject);
  };
  document.getElementById('proposal-reject').onclick = () => {
    container.innerHTML = '';
    onReject();
  };
  DW._lockInput(true);
};

DW._lockInput = function(locked) {
  const chatInput = document.getElementById('llm-input');
  const sendBtn = document.getElementById('llm-send');
  const manualBtns = document.querySelectorAll('.manual-transform-btn');
  if (chatInput) chatInput.disabled = locked;
  if (sendBtn) sendBtn.disabled = locked;
  manualBtns.forEach(b => { b.disabled = locked; });
};
