'use strict';
/**
 * log.js — transform log management and rendering
 */

window.DataWrangler = window.DataWrangler || {};
var DW = window.DataWrangler;

DW.transformLog = [];

DW.appendLogEntry = function(entry) {
  DW.transformLog.push(entry);
  DW.renderLog();
};

DW.renderLog = function() {
  const el = document.getElementById('transform-log-list');
  if (!el) return;
  if (!DW.transformLog.length) {
    el.innerHTML = '<li class="log-empty">No transforms applied yet.</li>';
    return;
  }
  el.innerHTML = DW.transformLog.slice().reverse().map((e, i) => {
    const srcBadge = e.source === 'llm'
      ? '<span class="badge badge--llm">LLM</span>'
      : '<span class="badge badge--manual">Manual</span>';
    const rowDiff = e.rowCountAfter - e.rowCountBefore;
    const diffStr = rowDiff === 0 ? '' : rowDiff < 0
      ? `<span class="log-diff log-diff--neg">${rowDiff} rows</span>`
      : `<span class="log-diff log-diff--pos">+${rowDiff} rows</span>`;
    return `<li class="log-entry">
      <span class="log-transform">${e.transformName}</span>
      ${e.column ? `<span class="log-col">${e.column}</span>` : ''}
      ${srcBadge} ${diffStr}
      <span class="log-time">${e.durationMs.toFixed(1)}ms</span>
      <span class="log-ts">${new Date(e.timestamp).toLocaleTimeString()}</span>
      ${e.llmRationale ? `<span class="log-rationale">${e.llmRationale}</span>` : ''}
    </li>`;
  }).join('');
};

DW.exportLogAsJSON = function() {
  const blob = new Blob([JSON.stringify(DW.transformLog, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `datawrangler-audit-trail-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
};

DW.exportWranglingRecipe = function() {
  const recipe = DW.transformLog.map(e => ({
    transform: e.transformName,
    column: e.column,
    parameters: e.parameters,
    rationale: e.llmRationale || '',
    source: e.source,
    timestamp: e.timestamp,
  }));
  const blob = new Blob([JSON.stringify(recipe, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `datawrangler-recipe-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
};
