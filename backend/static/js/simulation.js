/**
 * simulation.js — Core simulation page logic for Disk Scheduling Simulator.
 * Handles: API calls, step rendering, canvas animation, history, comparison.
 */

"use strict";

/* ═══════════════════════════════════════════════════════════
   CONFIG
═══════════════════════════════════════════════════════════ */
const API_BASE = "";  // same origin — frontend and backend are served from one Flask app on port 5000
const ALGO_ENDPOINT = {
  FCFS:    "/simulate/fcfs",
  SSTF:    "/simulate/sstf",
  SCAN:    "/simulate/scan",
  "C-SCAN":"/simulate/cscan",
  LOOK:    "/simulate/look",
  "C-LOOK":"/simulate/clook",
};

/* ═══════════════════════════════════════════════════════════
   STATE
═══════════════════════════════════════════════════════════ */
let simResult   = null;   // current simulation API result
let currentStep = -1;     // index into simResult.steps (-1 = not started)
let autoPlayTimer= null;
let autoPlaySpeed= 700;   // ms per step
let canvasAnim  = null;   // requestAnimationFrame handle

/* ═══════════════════════════════════════════════════════════
   DOM REFS
═══════════════════════════════════════════════════════════ */
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const elAlgo       = $("#algo-select");
const elRequests   = $("#requests-input");
const elHead       = $("#head-input");
const elDiskSize   = $("#disk-size-input");
const elErrorBanner= $("#error-banner");
const elCanvas     = $("#diskCanvas");
const elSpeedRange = $("#speed-range");
const elSpeedLabel = $("#speed-label");

/* ═══════════════════════════════════════════════════════════
   TABS
═══════════════════════════════════════════════════════════ */
function initTabs() {
  $$(".sim-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$(".sim-tab").forEach((t) => t.classList.remove("active"));
      $$(".tab-panel").forEach((p) => p.classList.remove("active"));
      tab.classList.add("active");
      const panel = document.getElementById("panel-" + tab.dataset.tab);
      if (panel) panel.classList.add("active");
      if (tab.dataset.tab === "history") loadHistory();
    });
  });
}

/* ═══════════════════════════════════════════════════════════
   DIRECTION BUTTONS
═══════════════════════════════════════════════════════════ */
function initDirectionBtns() {
  $$(".dir-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      $$(".dir-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
    });
  });
}
function getDirection() {
  const active = $(".dir-btn.active");
  return active ? active.dataset.dir : "right";
}

/* ═══════════════════════════════════════════════════════════
   SPEED CONTROL
═══════════════════════════════════════════════════════════ */
function initSpeedControl() {
  if (!elSpeedRange) return;
  elSpeedRange.addEventListener("input", () => {
    const val = parseInt(elSpeedRange.value);
    autoPlaySpeed = 1600 - val * 150; // range 1-10 → 1450ms to 150ms
    if (elSpeedLabel) elSpeedLabel.textContent = `${val}×`;
    // Restart autoplay with new speed if running
    if (autoPlayTimer) {
      clearInterval(autoPlayTimer);
      autoPlayTimer = setInterval(stepForward, autoPlaySpeed);
    }
  });
}

/* ═══════════════════════════════════════════════════════════
   INPUT HELPERS
═══════════════════════════════════════════════════════════ */
function getRequests() {
  return (elRequests?.value || "").trim();
}
function getHead() {
  return (elHead?.value || "").trim();
}
function getDiskSize() {
  return (elDiskSize?.value || "200").trim();
}
function getAlgo() {
  return elAlgo?.value || "FCFS";
}

function showError(msg) {
  if (!elErrorBanner) return;
  elErrorBanner.textContent = msg;
  elErrorBanner.classList.add("show");
}
function clearError() {
  if (!elErrorBanner) return;
  elErrorBanner.textContent = "";
  elErrorBanner.classList.remove("show");
}

function generateRandom() {
  const size = parseInt(getDiskSize()) || 200;
  const count = Math.floor(Math.random() * 10) + 6;
  const arr = Array.from({ length: count }, () => Math.floor(Math.random() * size));
  if (elRequests) elRequests.value = arr.join(" ");
  toast("Generated " + count + " random requests", "info");
}

/* ═══════════════════════════════════════════════════════════
   LOADING OVERLAY
═══════════════════════════════════════════════════════════ */
function showLoading() { $("#loading-overlay")?.classList.add("active"); }
function hideLoading() { $("#loading-overlay")?.classList.remove("active"); }

/* ═══════════════════════════════════════════════════════════
   TOAST
═══════════════════════════════════════════════════════════ */
function toast(msg, type = "info", duration = 3000) {
  const container = $("#toast-container");
  if (!container) return;
  const icons = { success: "✓", error: "✕", info: "ℹ" };
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${icons[type] || "ℹ"}</span><span>${msg}</span>`;
  container.appendChild(el);
  setTimeout(() => {
    el.classList.add("out");
    setTimeout(() => el.remove(), 280);
  }, duration);
}

/* ═══════════════════════════════════════════════════════════
   API CALLS
═══════════════════════════════════════════════════════════ */
async function apiPost(endpoint, body) {
  const res = await fetch(API_BASE + endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "API error");
  return data;
}

async function apiGet(endpoint) {
  const res = await fetch(API_BASE + endpoint);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "API error");
  return data;
}

async function apiDelete(endpoint) {
  const res = await fetch(API_BASE + endpoint, { method: "DELETE" });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "API error");
  return data;
}

/* ═══════════════════════════════════════════════════════════
   MAIN SIMULATION
═══════════════════════════════════════════════════════════ */
async function runSimulation() {
  clearError();
  const requestsRaw = getRequests();
  const headRaw     = getHead();
  const diskSizeRaw = getDiskSize();
  const algo        = getAlgo();
  const direction   = getDirection();

  // Client-side basic validation
  if (!requestsRaw) { showError("Request queue cannot be empty."); return; }
  if (!headRaw)     { showError("Initial head position is required."); return; }

  const requestsArr = requestsRaw.split(/\s+/).filter(Boolean);
  if (requestsArr.some((v) => isNaN(parseInt(v)))) {
    showError("Request queue must contain integers only."); return;
  }

  stopAutoPlay();
  showLoading();

  try {
    const body = {
      requests: requestsArr.map(Number),
      head:      parseInt(headRaw),
      disk_size: parseInt(diskSizeRaw) || 200,
      direction,
    };
    const endpoint = ALGO_ENDPOINT[algo];
    simResult   = await apiPost(endpoint, body);
    currentStep = -1;

    initSimDisplay();
    toast(`${algo} simulation ready — ${simResult.steps.length} steps`, "success");

    // Switch to visualization tab
    activateTab("viz");
  } catch (err) {
    showError(err.message);
    toast(err.message, "error");
  } finally {
    hideLoading();
  }
}

/* ═══════════════════════════════════════════════════════════
   DISPLAY INIT (after simulation loaded)
═══════════════════════════════════════════════════════════ */
function initSimDisplay() {
  if (!simResult) return;

  // Render seek sequence chips
  renderSeekChips();

  // Build step log table
  buildStepLog();

  // Render initial canvas state
  drawDiskCanvas(simResult.initial_head, null, null);

  // Update stats with final values
  updateStatsFinal();

  // Enable playback buttons
  setPlaybackEnabled(true);

  // Render seek path chart
  renderSeekPath("seekPathChart", simResult.seek_sequence, simResult.algorithm);

  // Render progress pie (0 done)
  renderStatusPie("progressPie", 0, simResult.total_requests);
}

function activateTab(name) {
  $$(".sim-tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === name));
  $$(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === "panel-" + name));
}

/* ═══════════════════════════════════════════════════════════
   STEP RENDERING
═══════════════════════════════════════════════════════════ */
function renderStep(stepIndex) {
  if (!simResult || stepIndex < 0 || stepIndex >= simResult.steps.length) return;
  const step = simResult.steps[stepIndex];

  // Step info cards
  setStepInfoCard("info-from",     step.from);
  setStepInfoCard("info-to",       step.to);
  setStepInfoCard("info-dist",     step.distance);
  setStepInfoCard("info-total",    step.total_movement);
  setStepInfoCard("info-pending",  step.pending?.length ?? 0);
  setStepInfoCard("info-completed",step.completed?.length ?? 0);
  setStepInfoCard("info-step",     `${stepIndex + 1}/${simResult.steps.length}`);
  setStepInfoCard("info-next",     step.next_request ?? "—");

  // Animate disk canvas
  animateDiskHead(step.from, step.to);

  // Update seek chips
  updateSeekChips(stepIndex);

  // Update step log highlight
  highlightLogRow(stepIndex);

  // Update progress pie
  renderStatusPie("progressPie",
    step.completed?.length ?? 0,
    step.pending?.length ?? 0
  );
}

function setStepInfoCard(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function stepForward() {
  if (!simResult) return;
  if (currentStep + 1 >= simResult.steps.length) {
    stopAutoPlay();
    toast("Simulation complete!", "success");
    return;
  }
  currentStep++;
  renderStep(currentStep);
}

function stepBack() {
  if (!simResult || currentStep <= 0) return;
  currentStep--;
  renderStep(currentStep);
}

function startAutoPlay() {
  if (!simResult) { toast("Run a simulation first.", "info"); return; }
  if (autoPlayTimer) return;
  autoPlayTimer = setInterval(stepForward, autoPlaySpeed);
  setAutoPlayUI(true);
}

function stopAutoPlay() {
  if (autoPlayTimer) { clearInterval(autoPlayTimer); autoPlayTimer = null; }
  setAutoPlayUI(false);
}

function setAutoPlayUI(playing) {
  const btnPlay  = $("#btn-play");
  const btnPause = $("#btn-pause");
  if (btnPlay)  btnPlay.style.display  = playing ? "none" : "inline-flex";
  if (btnPause) btnPause.style.display = playing ? "inline-flex" : "none";
}

function resetSimulation() {
  stopAutoPlay();
  currentStep = -1;
  if (simResult) {
    renderSeekChips();
    drawDiskCanvas(simResult.initial_head, null, null);
    renderStatusPie("progressPie", 0, simResult.total_requests);
    ["info-from","info-to","info-dist","info-total","info-pending","info-completed","info-step","info-next"].forEach((id) => setStepInfoCard(id, "—"));
    highlightLogRow(-1);
  }
}

function setPlaybackEnabled(enabled) {
  ["btn-play","btn-pause","btn-step-fwd","btn-step-back","btn-reset-sim"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.disabled = !enabled;
  });
}

/* ═══════════════════════════════════════════════════════════
   SEEK CHIPS
═══════════════════════════════════════════════════════════ */
function renderSeekChips() {
  const container = $("#seek-seq-track");
  if (!container || !simResult) return;
  container.innerHTML = "";

  // Head chip
  const headChip = document.createElement("span");
  headChip.className = "seq-chip head";
  headChip.textContent = simResult.initial_head;
  headChip.id = "chip-head";
  container.appendChild(headChip);

  // Arrow
  const arrow = document.createElement("span");
  arrow.className = "seq-chip";
  arrow.style.background = "transparent";
  arrow.style.border = "none";
  arrow.style.color = "#94a3b8";
  arrow.textContent = "→";
  container.appendChild(arrow);

  // Request chips
  simResult.seek_sequence.slice(1).forEach((track, i) => {
    const chip = document.createElement("span");
    chip.className = "seq-chip";
    chip.textContent = track;
    chip.id = `chip-${i}`;
    container.appendChild(chip);

    if (i < simResult.seek_sequence.length - 2) {
      const a = document.createElement("span");
      a.style.cssText = "color:#94a3b8;font-family:monospace;font-size:0.8rem";
      a.textContent = "→";
      container.appendChild(a);
    }
  });
}

function updateSeekChips(stepIndex) {
  const steps = simResult?.steps;
  if (!steps) return;
  steps.forEach((_, i) => {
    const chip = document.getElementById(`chip-${i}`);
    if (!chip) return;
    if (i < stepIndex) chip.className = "seq-chip done";
    else if (i === stepIndex) chip.className = "seq-chip current";
    else chip.className = "seq-chip";
  });
  // Scroll current chip into view
  const cur = document.getElementById(`chip-${stepIndex}`);
  if (cur) cur.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
}

/* ═══════════════════════════════════════════════════════════
   STEP LOG TABLE
═══════════════════════════════════════════════════════════ */
function buildStepLog() {
  const body = $("#step-log-body");
  if (!body || !simResult) return;
  body.innerHTML = "";

  simResult.steps.forEach((step, i) => {
    const row = document.createElement("div");
    row.className = "log-row";
    row.id = `log-row-${i}`;
    row.innerHTML = `
      <span class="log-col muted">${i + 1}</span>
      <span class="log-col accent">${step.from}</span>
      <span class="log-col">${step.to}</span>
      <span class="log-col success">+${step.distance}</span>
      <span class="log-col muted">${step.total_movement}</span>
    `;
    body.appendChild(row);
  });
}

function highlightLogRow(stepIndex) {
  $$(".log-row").forEach((r) => r.classList.remove("current-log"));
  if (stepIndex >= 0) {
    const row = document.getElementById(`log-row-${stepIndex}`);
    if (row) {
      row.classList.add("current-log");
      row.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }
}

/* ═══════════════════════════════════════════════════════════
   STATS PANEL
═══════════════════════════════════════════════════════════ */
function updateStatsFinal() {
  if (!simResult) return;
  setEl("stat-algo",      simResult.algorithm);
  setEl("stat-head",      simResult.initial_head);
  setEl("stat-requests",  simResult.total_requests);
  setEl("stat-operations",simResult.steps.length);
  setEl("stat-movement",  simResult.total_movement);
  setEl("stat-avg",       simResult.avg_seek_length.toFixed(2));
  setEl("stat-time",      simResult.execution_time_ms.toFixed(4) + " ms");
  setEl("stat-disksize",  simResult.disk_size);

  // Full seek sequence text
  const seqEl = $("#stat-seek-seq");
  if (seqEl) {
    seqEl.innerHTML = simResult.seek_sequence
      .map((v, i) => `<span style="color:${i === 0 ? "#fb923c" : "#e2e8f0"}">${v}</span>`)
      .join('<span class="arrow"> → </span>');
  }
}

function setEl(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

/* ═══════════════════════════════════════════════════════════
   CANVAS DISK VISUALIZATION
═══════════════════════════════════════════════════════════ */
let canvasState = { headX: 0, targetX: 0, animStartX: 0, animProgress: 1, currentPos: 0 };

function drawDiskCanvas(headPos, fromPos, toPos) {
  if (!elCanvas) return;
  const ctx = elCanvas.getContext("2d");
  const W = elCanvas.offsetWidth;
  const H = elCanvas.offsetHeight;
  elCanvas.width  = W;
  elCanvas.height = H;

  const diskSize  = simResult?.disk_size || 200;
  const padX      = 40;
  const trackW    = W - padX * 2;
  const centerY   = H / 2;
  const toX       = (pos) => padX + (pos / (diskSize - 1)) * trackW;

  // Background
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fillRect(0, 0, W, H);

  // Track grid lines
  const tickCount = Math.min(20, diskSize);
  for (let i = 0; i <= tickCount; i++) {
    const pos = Math.round((i / tickCount) * (diskSize - 1));
    const x   = toX(pos);
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.moveTo(x, 10);
    ctx.lineTo(x, H - 10);
    ctx.stroke();

    // Tick label
    if (i % 2 === 0) {
      ctx.fillStyle = "rgba(148,163,184,0.6)";
      ctx.font      = "9px JetBrains Mono, monospace";
      ctx.textAlign = "center";
      ctx.fillText(pos, x, H - 4);
    }
  }

  // Main track line
  ctx.strokeStyle = "rgba(56,189,248,0.25)";
  ctx.lineWidth   = 2;
  ctx.beginPath();
  ctx.moveTo(padX, centerY);
  ctx.lineTo(W - padX, centerY);
  ctx.stroke();

  // Draw completed seek path segments
  if (simResult && currentStep >= 0) {
    const steps = simResult.steps.slice(0, currentStep + 1);
    ctx.strokeStyle = "rgba(52,211,153,0.4)";
    ctx.lineWidth   = 2;
    let prev = toX(simResult.initial_head);
    steps.forEach((s) => {
      const x = toX(s.to);
      ctx.beginPath();
      ctx.moveTo(prev, centerY);
      ctx.lineTo(x, centerY);
      ctx.stroke();
      prev = x;
    });
  }

  // Draw pending request markers
  if (simResult) {
    const step = currentStep >= 0 ? simResult.steps[currentStep] : null;
    const pending = step ? step.pending : simResult.steps[0]?.pending.concat([simResult.steps[0].current_request]) || [];
    const completed = step ? step.completed : [];

    simResult.seek_sequence.slice(1).forEach((track) => {
      const x = toX(track);
      const isDone = completed.includes(track);
      const isCurrent = step && step.to === track;

      // Request dot
      ctx.beginPath();
      ctx.arc(x, centerY, isCurrent ? 7 : 4, 0, Math.PI * 2);
      ctx.fillStyle = isCurrent ? "#38bdf8" : (isDone ? "rgba(52,211,153,0.6)" : "rgba(148,163,184,0.4)");
      ctx.fill();

      if (isCurrent) {
        ctx.strokeStyle = "rgba(56,189,248,0.4)";
        ctx.lineWidth   = 2;
        ctx.beginPath();
        ctx.arc(x, centerY, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
  }

  // Head position indicator
  const headPosVal = currentStep >= 0 ? simResult.steps[currentStep].to : (simResult?.initial_head || 0);
  const hx = toX(headPosVal);

  // Glow
  const grd = ctx.createRadialGradient(hx, centerY, 0, hx, centerY, 20);
  grd.addColorStop(0, "rgba(251,146,60,0.5)");
  grd.addColorStop(1, "rgba(251,146,60,0)");
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.arc(hx, centerY, 20, 0, Math.PI * 2);
  ctx.fill();

  // Head diamond
  ctx.fillStyle = "#fb923c";
  ctx.beginPath();
  ctx.moveTo(hx, centerY - 10);
  ctx.lineTo(hx + 7, centerY);
  ctx.lineTo(hx, centerY + 10);
  ctx.lineTo(hx - 7, centerY);
  ctx.closePath();
  ctx.fill();

  // Head position label
  ctx.fillStyle = "#fb923c";
  ctx.font      = "bold 11px JetBrains Mono, monospace";
  ctx.textAlign = "center";
  ctx.fillText(headPosVal, hx, centerY - 18);

  // Legend
  const legends = [
    { color: "#fb923c", label: "Head" },
    { color: "#38bdf8", label: "Current" },
    { color: "rgba(52,211,153,0.8)", label: "Done" },
    { color: "rgba(148,163,184,0.5)", label: "Pending" },
  ];
  let lx = padX;
  ctx.font = "9px JetBrains Mono, monospace";
  legends.forEach(({ color, label }) => {
    ctx.fillStyle = color;
    ctx.fillRect(lx, 8, 8, 8);
    ctx.fillStyle = "rgba(148,163,184,0.8)";
    ctx.textAlign = "left";
    ctx.fillText(label, lx + 11, 16);
    lx += ctx.measureText(label).width + 26;
  });
}

function animateDiskHead(fromPos, toPos) {
  if (!elCanvas || !simResult) return;

  // Cancel any ongoing animation
  if (canvasAnim) cancelAnimationFrame(canvasAnim);

  const diskSize = simResult.disk_size;
  const padX     = 40;
  const trackW   = (elCanvas.offsetWidth || 600) - padX * 2;
  const toX      = (pos) => padX + (pos / (diskSize - 1)) * trackW;

  const startX   = toX(fromPos);
  const endX     = toX(toPos);
  const duration = Math.min(600, Math.max(100, Math.abs(endX - startX) * 1.5));
  const startTime= performance.now();

  function easeInOut(t) { return t < 0.5 ? 2*t*t : -1+(4-2*t)*t; }

  function frame(now) {
    const progress = Math.min(1, (now - startTime) / duration);
    const eased    = easeInOut(progress);
    // Temporarily override current step's display position
    const interpolated = fromPos + (toPos - fromPos) * eased;
    drawDiskCanvasAt(interpolated);
    if (progress < 1) canvasAnim = requestAnimationFrame(frame);
  }
  canvasAnim = requestAnimationFrame(frame);
}

function drawDiskCanvasAt(headPosFloat) {
  if (!elCanvas || !simResult) return;
  const ctx = elCanvas.getContext("2d");
  const W = elCanvas.offsetWidth;
  const H = elCanvas.offsetHeight;
  elCanvas.width  = W;
  elCanvas.height = H;

  const diskSize = simResult.disk_size;
  const padX     = 40;
  const trackW   = W - padX * 2;
  const centerY  = H / 2;
  const toX      = (pos) => padX + (pos / (diskSize - 1)) * trackW;

  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.fillRect(0, 0, W, H);

  // Grid
  const tickCount = Math.min(20, diskSize);
  for (let i = 0; i <= tickCount; i++) {
    const pos = Math.round((i / tickCount) * (diskSize - 1));
    const x   = toX(pos);
    ctx.strokeStyle = "rgba(255,255,255,0.05)";
    ctx.lineWidth   = 1;
    ctx.beginPath(); ctx.moveTo(x, 10); ctx.lineTo(x, H - 10); ctx.stroke();
    if (i % 2 === 0) {
      ctx.fillStyle = "rgba(148,163,184,0.6)";
      ctx.font = "9px JetBrains Mono, monospace";
      ctx.textAlign = "center";
      ctx.fillText(pos, x, H - 4);
    }
  }

  // Track line
  ctx.strokeStyle = "rgba(56,189,248,0.25)";
  ctx.lineWidth   = 2;
  ctx.beginPath(); ctx.moveTo(padX, centerY); ctx.lineTo(W - padX, centerY); ctx.stroke();

  // Completed path
  if (currentStep >= 0) {
    ctx.strokeStyle = "rgba(52,211,153,0.4)";
    ctx.lineWidth   = 2;
    let prev = toX(simResult.initial_head);
    simResult.steps.slice(0, currentStep + 1).forEach((s) => {
      const x = toX(s.to);
      ctx.beginPath(); ctx.moveTo(prev, centerY); ctx.lineTo(x, centerY); ctx.stroke();
      prev = x;
    });
  }

  // Request dots
  const step = currentStep >= 0 ? simResult.steps[currentStep] : null;
  const completed = step ? step.completed : [];
  simResult.seek_sequence.slice(1).forEach((track) => {
    const x = toX(track);
    const isDone = completed.includes(track);
    const isCurrent = step && step.to === track;
    ctx.beginPath();
    ctx.arc(x, centerY, isCurrent ? 7 : 4, 0, Math.PI * 2);
    ctx.fillStyle = isCurrent ? "#38bdf8" : (isDone ? "rgba(52,211,153,0.6)" : "rgba(148,163,184,0.4)");
    ctx.fill();
  });

  // Animated head
  const hx = toX(headPosFloat);
  const grd = ctx.createRadialGradient(hx, centerY, 0, hx, centerY, 20);
  grd.addColorStop(0, "rgba(251,146,60,0.5)"); grd.addColorStop(1, "rgba(251,146,60,0)");
  ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(hx, centerY, 20, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = "#fb923c";
  ctx.beginPath();
  ctx.moveTo(hx, centerY - 10); ctx.lineTo(hx + 7, centerY);
  ctx.lineTo(hx, centerY + 10); ctx.lineTo(hx - 7, centerY);
  ctx.closePath(); ctx.fill();

  ctx.fillStyle = "#fb923c";
  ctx.font = "bold 11px JetBrains Mono, monospace";
  ctx.textAlign = "center";
  ctx.fillText(Math.round(headPosFloat), hx, centerY - 18);
}

/* ═══════════════════════════════════════════════════════════
   COMPARISON MODE
═══════════════════════════════════════════════════════════ */
async function runComparison() {
  clearError();
  const requestsRaw = getRequests();
  const headRaw     = getHead();
  const diskSizeRaw = getDiskSize();
  const direction   = getDirection();

  if (!requestsRaw) { showError("Request queue cannot be empty for comparison."); return; }
  if (!headRaw)     { showError("Initial head position is required."); return; }

  stopAutoPlay();
  showLoading();

  try {
    const body = {
      requests:  requestsRaw.split(/\s+/).filter(Boolean).map(Number),
      head:      parseInt(headRaw),
      disk_size: parseInt(diskSizeRaw) || 200,
      direction,
    };
    const data = await apiPost("/compare", body);
    renderComparisonTable(data);
    renderMovementBar("compareMovementChart", data.comparison);
    renderAvgSeekBar("compareAvgChart", data.comparison);
    renderCompareSeekPaths("comparePathChart", data.comparison);
    activateTab("compare");
    toast(`Comparison complete — best: ${data.best_algorithm}`, "success");
  } catch (err) {
    showError(err.message);
    toast(err.message, "error");
  } finally {
    hideLoading();
  }
}

function renderComparisonTable(data) {
  const tbody = $("#compare-tbody");
  if (!tbody) return;
  tbody.innerHTML = "";
  const sorted = [...data.comparison].sort((a, b) => a.total_movement - b.total_movement);

  sorted.forEach((row) => {
    const isBest = row.algorithm === data.best_algorithm;
    const tr = document.createElement("tr");
    if (isBest) tr.className = "best-row";
    tr.innerHTML = `
      <td>${row.algorithm}</td>
      <td>${row.total_movement}</td>
      <td>${row.avg_seek_length.toFixed(2)}</td>
      <td>${row.execution_time_ms.toFixed(4)} ms</td>
    `;
    tbody.appendChild(tr);
  });

  setEl("compare-best", data.best_algorithm);
}

/* ═══════════════════════════════════════════════════════════
   HISTORY
═══════════════════════════════════════════════════════════ */
async function loadHistory() {
  const container = $("#history-list");
  if (!container) return;
  container.innerHTML = `<div class="empty-state"><div class="empty-icon">⌛</div>Loading history…</div>`;

  try {
    const data = await apiGet("/history");
    setEl("history-count", data.count);
    renderHistoryList(data.history, container);
  } catch (err) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div>Could not load history. Is the backend running?</div>`;
  }
}

function renderHistoryList(history, container) {
  if (!history.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📭</div>No simulations yet. Run one to see it here.</div>`;
    return;
  }
  container.innerHTML = "";
  history.forEach((item) => {
    const div = document.createElement("div");
    div.className = "history-item";
    const queue = JSON.parse(item.request_queue || "[]").join(", ");
    div.innerHTML = `
      <div class="history-item-info">
        <div class="history-algo">${item.algorithm}</div>
        <div class="history-meta">${item.created_at} &nbsp;·&nbsp; Head: ${item.initial_head} &nbsp;·&nbsp; Disk: ${item.disk_size} &nbsp;·&nbsp; Queue: [${queue}]</div>
      </div>
      <div class="history-stats">
        <div><div class="history-stat-val">${item.total_movement}</div><div class="history-stat-label">Total</div></div>
        <div><div class="history-stat-val">${parseFloat(item.avg_seek_length).toFixed(2)}</div><div class="history-stat-label">Avg</div></div>
      </div>
      <button class="btn-icon" title="Delete" onclick="deleteHistoryItem(${item.id})">✕</button>
    `;
    container.appendChild(div);
  });
}

async function deleteHistoryItem(id) {
  try {
    await apiDelete(`/history/${id}`);
    toast("Record deleted.", "success");
    loadHistory();
  } catch (err) {
    toast(err.message, "error");
  }
}

async function clearAllHistory() {
  if (!confirm("Clear all simulation history?")) return;
  try {
    await apiDelete("/history");
    toast("History cleared.", "success");
    loadHistory();
  } catch (err) {
    toast(err.message, "error");
  }
}

/* ═══════════════════════════════════════════════════════════
   INIT
═══════════════════════════════════════════════════════════ */
document.addEventListener("DOMContentLoaded", () => {
  initTabs();
  initDirectionBtns();
  initSpeedControl();
  setPlaybackEnabled(false);

  // Button wiring
  $("#btn-run")?.addEventListener("click", runSimulation);
  $("#btn-compare")?.addEventListener("click", runComparison);
  $("#btn-random")?.addEventListener("click", generateRandom);
  $("#btn-clear")?.addEventListener("click", () => {
    if (elRequests) elRequests.value = "";
    if (elHead)     elHead.value     = "";
    clearError();
  });
  $("#btn-play")?.addEventListener("click", startAutoPlay);
  $("#btn-pause")?.addEventListener("click", stopAutoPlay);
  $("#btn-step-fwd")?.addEventListener("click", stepForward);
  $("#btn-step-back")?.addEventListener("click", stepBack);
  $("#btn-reset-sim")?.addEventListener("click", resetSimulation);
  $("#btn-clear-history")?.addEventListener("click", clearAllHistory);

  // Resize canvas on window resize
  window.addEventListener("resize", () => {
    if (simResult) drawDiskCanvas(simResult.initial_head, null, null);
  });

  // Check backend connectivity
  fetch(API_BASE + "/health")
    .then((r) => r.json())
    .then(() => toast("Backend connected ✓", "success", 2000))
    .catch(() => toast("Backend offline — start Flask server", "error", 5000));
});
