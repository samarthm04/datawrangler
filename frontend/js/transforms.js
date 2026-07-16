'use strict';
/**
 * transforms.js — client-side transform engine (mirrors backend Pandas logic)
 * Used for datasets < 50,000 rows.
 * Each function: (dataset, column, parameters) -> { dataset, rowCountBefore, rowCountAfter }
 */

window.DataWrangler = window.DataWrangler || {};

var DW = window.DataWrangler;

function _toNum(v) {
  if (v === null || v === undefined || v === '') return NaN;
  return parseFloat(String(v).replace(/,/g, ''));
}

DW.transforms = {

  fillNulls(dataset, column, parameters) {
    const rowCountBefore = dataset.length;
    const { method = 'constant', value = '' } = parameters;
    const nonNull = dataset.map(r => r[column]).filter(v => v !== null && v !== undefined && v !== '');
    let fill;
    if (method === 'mean') {
      const nums = nonNull.map(_toNum).filter(n => !isNaN(n));
      fill = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
    } else if (method === 'median') {
      const nums = nonNull.map(_toNum).filter(n => !isNaN(n)).sort((a, b) => a - b);
      const mid = Math.floor(nums.length / 2);
      fill = nums.length ? (nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2) : 0;
    } else if (method === 'mode') {
      const freq = {};
      nonNull.forEach(v => { freq[v] = (freq[v] || 0) + 1; });
      fill = nonNull.length ? Object.entries(freq).sort((a, b) => b[1] - a[1])[0][0] : '';
    } else {
      fill = value;
    }
    const out = dataset.map(row => {
      const v = row[column];
      if (v === null || v === undefined || v === '') {
        return { ...row, [column]: fill };
      }
      return row;
    });
    return { dataset: out, rowCountBefore, rowCountAfter: out.length };
  },

  dropNullRows(dataset, column, parameters) {
    const rowCountBefore = dataset.length;
    const out = column
      ? dataset.filter(row => row[column] !== null && row[column] !== undefined && row[column] !== '')
      : dataset.filter(row => Object.values(row).every(v => v !== null && v !== undefined && v !== ''));
    return { dataset: out, rowCountBefore, rowCountAfter: out.length };
  },

  deduplicate(dataset, column, parameters) {
    const rowCountBefore = dataset.length;
    const seen = new Set();
    const out = dataset.filter(row => {
      const key = column ? String(row[column]) : JSON.stringify(row);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return { dataset: out, rowCountBefore, rowCountAfter: out.length };
  },

  filterRows(dataset, column, parameters) {
    const rowCountBefore = dataset.length;
    const { operator = 'equals', value = '' } = parameters;
    const numVal = parseFloat(value);
    const out = dataset.filter(row => {
      const v = row[column];
      const numV = _toNum(v);
      switch (operator) {
        case 'equals':      return String(v) === String(value);
        case 'notEquals':   return String(v) !== String(value);
        case 'contains':    return String(v).includes(String(value));
        case 'greaterThan': return !isNaN(numV) && !isNaN(numVal) && numV > numVal;
        case 'lessThan':    return !isNaN(numV) && !isNaN(numVal) && numV < numVal;
        default:            return true;
      }
    });
    return { dataset: out, rowCountBefore, rowCountAfter: out.length };
  },

  renameColumn(dataset, column, parameters) {
    const { newName } = parameters;
    if (!newName || newName === column) return { dataset, rowCountBefore: dataset.length, rowCountAfter: dataset.length };
    const out = dataset.map(row => {
      const newRow = { ...row };
      newRow[newName] = newRow[column];
      delete newRow[column];
      return newRow;
    });
    return { dataset: out, rowCountBefore: dataset.length, rowCountAfter: out.length };
  },

  trimWhitespace(dataset, column, parameters) {
    const out = dataset.map(row => ({ ...row, [column]: typeof row[column] === 'string' ? row[column].trim() : row[column] }));
    return { dataset: out, rowCountBefore: dataset.length, rowCountAfter: out.length };
  },

  normaliseCase(dataset, column, parameters) {
    const { mode = 'lower' } = parameters;
    const out = dataset.map(row => {
      const v = String(row[column] ?? '');
      let transformed;
      if (mode === 'upper') transformed = v.toUpperCase();
      else if (mode === 'title') transformed = v.replace(/\w\S*/g, w => w[0].toUpperCase() + w.slice(1).toLowerCase());
      else transformed = v.toLowerCase();
      return { ...row, [column]: transformed };
    });
    return { dataset: out, rowCountBefore: dataset.length, rowCountAfter: out.length };
  },

  typeCast(dataset, column, parameters) {
    const { target = 'str' } = parameters;
    const failedCells = [];
    const out = dataset.map((row, i) => {
      const v = row[column];
      if (v === null || v === undefined || v === '') return row;
      let casted;
      try {
        if (target === 'int') casted = parseInt(String(v), 10);
        else if (target === 'float') casted = parseFloat(String(v));
        else if (target === 'bool') casted = ['true','1','yes'].includes(String(v).trim().toLowerCase());
        else casted = String(v);
        if ((target === 'int' || target === 'float') && isNaN(casted)) throw new Error('NaN');
      } catch {
        failedCells.push(i);
        casted = null;
      }
      return { ...row, [column]: casted };
    });
    return { dataset: out, rowCountBefore: dataset.length, rowCountAfter: out.length, failedCells };
  },
};

DW.applyTransform = function(dataset, transformName, column, parameters) {
  const fn = DW.transforms[transformName];
  if (!fn) throw new Error(`Unknown transform: ${transformName}`);
  return fn(dataset, column, parameters);
};
