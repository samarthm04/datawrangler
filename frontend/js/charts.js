'use strict';
/**
 * charts.js — Chart.js v4 auto-chart generator
 * For INT/FLOAT columns: 10-bin histogram or frequency chart if ≤ 20 unique values
 * Renders into a horizontally scrollable strip
 */

window.DataWrangler = window.DataWrangler || {};
var DW = window.DataWrangler;

DW._chartInstances = [];

DW.renderCharts = function(dataset, columnTypes, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  // Destroy previous chart instances to free memory
  DW._chartInstances.forEach(c => c.destroy());
  DW._chartInstances = [];
  container.innerHTML = '';

  const numericCols = Object.entries(columnTypes)
    .filter(([, t]) => t === 'INT' || t === 'FLOAT')
    .map(([c]) => c);

  if (!numericCols.length) {
    container.innerHTML = '<p class="no-charts-msg">No numeric columns to chart.</p>';
    return;
  }

  for (const col of numericCols) {
    const vals = dataset.map(r => parseFloat(r[col])).filter(n => !isNaN(n));
    if (!vals.length) continue;

    const wrap = document.createElement('div');
    wrap.className = 'chart-card';
    wrap.innerHTML = `<p class="chart-title">${col}</p><canvas></canvas>`;
    container.appendChild(wrap);

    const canvas = wrap.querySelector('canvas');
    const unique = [...new Set(vals)];

    let labels, data;
    if (unique.length <= 20) {
      // Frequency chart
      const freq = {};
      vals.forEach(v => { freq[v] = (freq[v] || 0) + 1; });
      const sorted = Object.entries(freq).sort((a, b) => a[0] - b[0]);
      labels = sorted.map(([k]) => k);
      data = sorted.map(([, v]) => v);
    } else {
      // 10-bin histogram
      const min = Math.min(...vals), max = Math.max(...vals);
      const binWidth = (max - min) / 10 || 1;
      const bins = Array(10).fill(0);
      vals.forEach(v => {
        const idx = Math.min(Math.floor((v - min) / binWidth), 9);
        bins[idx]++;
      });
      labels = bins.map((_, i) => (min + i * binWidth).toFixed(2));
      data = bins;
    }

    const chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: col,
          data,
          backgroundColor: 'rgba(0, 184, 245, 0.55)',
          borderColor: '#00B8F5',
          borderWidth: 1,
        }],
      },
      options: {
        responsive: false,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true } },
      },
    });
    canvas.width = 220;
    canvas.height = 180;
    DW._chartInstances.push(chart);
  }
};
