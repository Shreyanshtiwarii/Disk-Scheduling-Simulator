/**
 * charts.js — Chart.js wrappers for the Disk Scheduling Simulator.
 * Manages bar charts, line graph, and pie chart for comparison + simulation views.
 */

/* ── Shared palette ──────────────────────────────────────── */
const ALGO_COLORS = {
  FCFS:   { bg: "rgba(56,189,248,0.7)",  border: "#38bdf8" },
  SSTF:   { bg: "rgba(129,140,248,0.7)", border: "#818cf8" },
  SCAN:   { bg: "rgba(52,211,153,0.7)",  border: "#34d399" },
  "C-SCAN":{ bg: "rgba(251,146,60,0.7)", border: "#fb923c" },
  LOOK:   { bg: "rgba(248,113,113,0.7)", border: "#f87171" },
  "C-LOOK":{ bg: "rgba(196,181,253,0.7)",border: "#c4b5fd" },
};

const CHART_DEFAULTS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { labels: { color: "#94a3b8", font: { family: "JetBrains Mono, monospace", size: 11 } } },
    tooltip: {
      backgroundColor: "#111827",
      borderColor: "rgba(99,179,237,0.2)",
      borderWidth: 1,
      titleColor: "#38bdf8",
      bodyColor: "#e2e8f0",
    },
  },
  scales: {
    x: { ticks: { color: "#94a3b8", font: { family: "JetBrains Mono, monospace", size: 10 } }, grid: { color: "rgba(255,255,255,0.04)" } },
    y: { ticks: { color: "#94a3b8", font: { family: "JetBrains Mono, monospace", size: 10 } }, grid: { color: "rgba(255,255,255,0.06)" } },
  },
};

/* ── Chart registry (for destroy/recreate) ───────────────── */
const chartInstances = {};

function destroyChart(id) {
  if (chartInstances[id]) {
    chartInstances[id].destroy();
    delete chartInstances[id];
  }
}

/* ── Bar Chart: Total Head Movement ─────────────────────── */
function renderMovementBar(canvasId, comparisonData) {
  destroyChart(canvasId);
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;

  const labels = comparisonData.map((d) => d.algorithm);
  const data   = comparisonData.map((d) => d.total_movement);
  const bgs    = labels.map((l) => ALGO_COLORS[l]?.bg   || "rgba(56,189,248,0.7)");
  const bds    = labels.map((l) => ALGO_COLORS[l]?.border|| "#38bdf8");

  chartInstances[canvasId] = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [{ label: "Total Head Movement", data, backgroundColor: bgs, borderColor: bds, borderWidth: 1.5, borderRadius: 6 }],
    },
    options: {
      ...CHART_DEFAULTS,
      plugins: {
        ...CHART_DEFAULTS.plugins,
        legend: { display: false },
        title: { display: false },
      },
    },
  });
}

/* ── Bar Chart: Average Seek Length ─────────────────────── */
function renderAvgSeekBar(canvasId, comparisonData) {
  destroyChart(canvasId);
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;

  const labels = comparisonData.map((d) => d.algorithm);
  const data   = comparisonData.map((d) => d.avg_seek_length);
  const bgs    = labels.map((l) => ALGO_COLORS[l]?.bg   || "rgba(129,140,248,0.7)");
  const bds    = labels.map((l) => ALGO_COLORS[l]?.border|| "#818cf8");

  chartInstances[canvasId] = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [{ label: "Avg Seek Length", data, backgroundColor: bgs, borderColor: bds, borderWidth: 1.5, borderRadius: 6 }],
    },
    options: {
      ...CHART_DEFAULTS,
      plugins: { ...CHART_DEFAULTS.plugins, legend: { display: false } },
    },
  });
}

/* ── Line Graph: Seek Path for a single algorithm ─────── */
function renderSeekPath(canvasId, seekSequence, algorithm) {
  destroyChart(canvasId);
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;

  const color = ALGO_COLORS[algorithm]?.border || "#38bdf8";
  const labels = seekSequence.map((_, i) => i === 0 ? "Start" : `Step ${i}`);

  chartInstances[canvasId] = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [{
        label: `Head Position (${algorithm})`,
        data: seekSequence,
        borderColor: color,
        backgroundColor: color.replace(")", ",0.08)").replace("rgb", "rgba"),
        pointBackgroundColor: color,
        pointRadius: seekSequence.length > 50 ? 2 : 4,
        pointHoverRadius: 6,
        tension: 0.15,
        fill: false,
        borderWidth: 2,
      }],
    },
    options: {
      ...CHART_DEFAULTS,
      plugins: { ...CHART_DEFAULTS.plugins, legend: { display: false } },
    },
  });
}

/* ── Pie Chart: Completed vs Remaining ──────────────────── */
function renderStatusPie(canvasId, completed, remaining) {
  destroyChart(canvasId);
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;

  chartInstances[canvasId] = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: ["Completed", "Remaining"],
      datasets: [{
        data: [completed, remaining],
        backgroundColor: ["rgba(52,211,153,0.8)", "rgba(99,179,237,0.2)"],
        borderColor: ["#34d399", "rgba(56,189,248,0.3)"],
        borderWidth: 1.5,
        hoverOffset: 4,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: "65%",
      plugins: {
        legend: { position: "bottom", labels: { color: "#94a3b8", font: { family: "JetBrains Mono, monospace", size: 10 }, padding: 12 } },
        tooltip: CHART_DEFAULTS.plugins.tooltip,
      },
    },
  });
}

/* ── Multi-line comparison seek paths ───────────────────── */
function renderCompareSeekPaths(canvasId, comparisonData) {
  destroyChart(canvasId);
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;

  const maxLen = Math.max(...comparisonData.map((d) => d.seek_sequence.length));
  const labels = Array.from({ length: maxLen }, (_, i) => i === 0 ? "Start" : `Step ${i}`);

  const datasets = comparisonData.map((d) => {
    const color = ALGO_COLORS[d.algorithm]?.border || "#38bdf8";
    // Pad shorter sequences to maxLen
    const padded = [...d.seek_sequence, ...Array(maxLen - d.seek_sequence.length).fill(null)];
    return {
      label: d.algorithm,
      data: padded,
      borderColor: color,
      backgroundColor: "transparent",
      pointRadius: 0,
      borderWidth: 2,
      tension: 0.1,
      spanGaps: false,
    };
  });

  chartInstances[canvasId] = new Chart(ctx, {
    type: "line",
    data: { labels, datasets },
    options: {
      ...CHART_DEFAULTS,
      plugins: {
        ...CHART_DEFAULTS.plugins,
        legend: {
          display: true,
          position: "top",
          labels: { color: "#94a3b8", font: { family: "JetBrains Mono, monospace", size: 10 }, boxWidth: 14, padding: 10 },
        },
      },
    },
  });
}

/* ── Update progress pie in simulation ───────────────────── */
function updateProgressPie(canvasId, currentStepIndex, totalSteps) {
  const completed = currentStepIndex + 1;
  const remaining = totalSteps - completed;
  renderStatusPie(canvasId, Math.max(0, completed), Math.max(0, remaining));
}
