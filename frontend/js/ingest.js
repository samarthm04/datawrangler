'use strict';
/**
 * ingest.js — file ingestion module
 * Supports CSV (PapaParse), XLSX/XLS (SheetJS), JSON
 * Returns: { dataset: Array<Object>, filename, rowCount, colCount, columns }
 */

window.DataWrangler = window.DataWrangler || {};

window.DataWrangler.handleFile = function(file) {
  return new Promise((resolve, reject) => {
    const ext = file.name.split('.').pop().toLowerCase();

    if (ext === 'csv') {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        dynamicTyping: false,
        complete(results) {
          const dataset = results.data;
          resolve({
            dataset,
            filename: file.name,
            rowCount: dataset.length,
            colCount: dataset.length ? Object.keys(dataset[0]).length : 0,
            columns: dataset.length ? Object.keys(dataset[0]) : [],
          });
        },
        error(err) { reject(err); },
      });

    } else if (ext === 'xlsx' || ext === 'xls') {
      const reader = new FileReader();
      reader.onload = e => {
        try {
          const wb = XLSX.read(e.target.result, { type: 'array' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          const dataset = XLSX.utils.sheet_to_json(ws, { defval: null, raw: false });
          resolve({
            dataset,
            filename: file.name,
            rowCount: dataset.length,
            colCount: dataset.length ? Object.keys(dataset[0]).length : 0,
            columns: dataset.length ? Object.keys(dataset[0]) : [],
          });
        } catch (err) { reject(err); }
      };
      reader.readAsArrayBuffer(file);

    } else if (ext === 'json') {
      const reader = new FileReader();
      reader.onload = e => {
        try {
          let parsed = JSON.parse(e.target.result);
          if (!Array.isArray(parsed)) parsed = [parsed];
          resolve({
            dataset: parsed,
            filename: file.name,
            rowCount: parsed.length,
            colCount: parsed.length ? Object.keys(parsed[0]).length : 0,
            columns: parsed.length ? Object.keys(parsed[0]) : [],
          });
        } catch (err) { reject(err); }
      };
      reader.readAsText(file);

    } else {
      reject(new Error(`Unsupported file type: .${ext}. Use CSV, XLSX, or JSON.`));
    }
  });
};
