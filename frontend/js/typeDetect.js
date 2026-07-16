'use strict';
// INT → FLOAT → DATE → BOOL → STR cascade (mirrors backend core/type_detect.py)

const BOOL_VALUES = new Set(['true','false','1','0','yes','no']);

function _isInt(values) {
  const nonNull = values.filter(v => v !== null && v !== undefined && v !== '');
  if (!nonNull.length) return false;
  return nonNull.every(v => /^-?\d+$/.test(String(v).trim()));
}

function _isFloat(values) {
  const nonNull = values.filter(v => v !== null && v !== undefined && v !== '');
  if (!nonNull.length) return false;
  return nonNull.every(v => !isNaN(parseFloat(String(v))) && isFinite(String(v).trim()));
}

function _isDate(values) {
  const nonNull = values.filter(v => v !== null && v !== undefined && v !== '');
  if (!nonNull.length) return false;
  const sample = nonNull.slice(0, 20);
  return sample.every(v => {
    const s = String(v);
    if (s.length < 5) return false;
    const d = new Date(s);
    return !isNaN(d.getTime());
  });
}

function _isBool(values) {
  const nonNull = values.filter(v => v !== null && v !== undefined && v !== '');
  if (!nonNull.length) return false;
  return nonNull.every(v => BOOL_VALUES.has(String(v).trim().toLowerCase()));
}

/**
 * detectTypes(dataset) — dataset is array-of-objects
 * Returns { colName: 'INT'|'FLOAT'|'DATE'|'BOOL'|'STR' }
 */
function detectTypes(dataset) {
  if (!dataset || !dataset.length) return {};
  const cols = Object.keys(dataset[0]);
  const result = {};
  for (const col of cols) {
    const values = dataset.map(row => row[col]);
    if (_isInt(values))        result[col] = 'INT';
    else if (_isFloat(values)) result[col] = 'FLOAT';
    else if (_isDate(values))  result[col] = 'DATE';
    else if (_isBool(values))  result[col] = 'BOOL';
    else                       result[col] = 'STR';
  }
  return result;
}

window.DataWrangler = window.DataWrangler || {};
window.DataWrangler.detectTypes = detectTypes;
