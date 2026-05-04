// ===== STATE =====
let role = 'Student';
let subjects = [];
let grid = {}; // grid[day][slot] = subjectIndex or -1
let currentCell = null;
const COLORS = ['c0','c1','c2','c3','c4','c5','c6','c7'];
const BG_COLORS = ['bg0','bg1','bg2','bg3','bg4','bg5','bg6','bg7'];
const COLOR_HEX = ['#5a46e8','#d94a6e','#30c49a','#c49430','#3090c4','#8e30c4','#c47030','#30c460'];
const ALL_DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];

// ===== NAV =====
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('page-' + id).classList.add('active');
  event.target.classList.add('active');
  if (id === 'builder') buildGrid();
}

// ===== ROLE =====
function selectRole(r) {
  role = r;
  document.querySelectorAll('.role-card').forEach(c => c.classList.remove('selected'));
  document.getElementById('role-' + r.toLowerCase()).classList.add('selected');
}

function startBuilder() {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('page-builder').classList.add('active');
  document.querySelectorAll('.nav-btn')[1].classList.add('active');
  document.getElementById('builder-role-label').textContent = `Mode: ${role}`;
  document.getElementById('tt-role-badge').textContent = role;
  loadData();
  buildGrid();
}

// ===== SUBJECTS =====
function addSubject() {
  const input = document.getElementById('subj-input');
  const name = input.value.trim();
  if (!name) return;
  if (subjects.find(s => s.name.toLowerCase() === name.toLowerCase())) {
    showToast('Subject already exists', 'error'); return;
  }
  if (subjects.length >= 8) { showToast('Max 8 subjects allowed', 'error'); return; }
  subjects.push({ name, color: subjects.length });
  input.value = '';
  renderChips();
  updateModalSubjects();
  saveData();
}

function removeSubject(idx) {
  // Clear cells using this subject
  const days = getActiveDays();
  const slots = getSlotCount();
  for (let d = 0; d < days; d++)
    for (let s = 0; s < slots; s++)
      if ((grid[d] || {})[s] === idx) delete grid[d][s];
  subjects.splice(idx, 1);
  // Remap grid indices
  for (let d = 0; d < days; d++)
    for (let s = 0; s < slots; s++)
      if ((grid[d] || {})[s] > idx) grid[d][s]--;
  renderChips();
  updateModalSubjects();
  buildGrid();
  saveData();
}

function renderChips() {
  const container = document.getElementById('subject-chips');
  container.innerHTML = '';
  subjects.forEach((s, i) => {
    const chip = document.createElement('div');
    chip.className = `chip ${COLORS[s.color]}`;
    chip.style.borderWidth = '1px';
    chip.innerHTML = `<span class="chip-dot" style="background:${COLOR_HEX[s.color]}"></span>${s.name}<button class="chip-remove" onclick="removeSubject(${i})">×</button>`;
    container.appendChild(chip);
  });
}

// ===== GRID =====
function getActiveDays() { return parseInt(document.getElementById('num-days').value) || 5; }
function getSlotCount() { return parseInt(document.getElementById('num-slots').value) || 8; }
function getStartTime() { return document.getElementById('start-time').value || '08:00'; }
function getDuration() { return parseInt(document.getElementById('slot-duration').value) || 60; }

function addMinutes(time, mins) {
  const [h, m] = time.split(':').map(Number);
  const total = h * 60 + m + mins;
  const hh = Math.floor(total / 60) % 24;
  const mm = total % 60;
  return `${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}`;
}

function formatTime(t) {
  const [h, m] = t.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hh = h % 12 || 12;
  return `${hh}:${String(m).padStart(2,'0')} ${ampm}`;
}

function getTimeSlots() {
  const slots = [];
  let t = getStartTime();
  const dur = getDuration();
  const count = getSlotCount();
  for (let i = 0; i < count; i++) {
    const end = addMinutes(t, dur);
    slots.push(`${formatTime(t)} – ${formatTime(end)}`);
    t = end;
  }
  return slots;
}

function rebuildGrid() { buildGrid(); saveData(); }

function buildGrid() {
  const days = getActiveDays();
  const slots = getSlotCount();
  const timeSlots = getTimeSlots();
  const activeDays = ALL_DAYS.slice(0, days);

  const thead = document.querySelector('#tt-table thead');
  const tbody = document.querySelector('#tt-table tbody');
  thead.innerHTML = '';
  tbody.innerHTML = '';

  // Header
  const hr = document.createElement('tr');
  const th0 = document.createElement('th');
  th0.textContent = 'Time';
  hr.appendChild(th0);
  activeDays.forEach(d => {
    const th = document.createElement('th');
    th.textContent = d.substring(0,3).toUpperCase();
    hr.appendChild(th);
  });
  thead.appendChild(hr);

  // Rows
  for (let s = 0; s < slots; s++) {
    const tr = document.createElement('tr');
    const tdTime = document.createElement('td');
    tdTime.textContent = timeSlots[s];
    tr.appendChild(tdTime);

    for (let d = 0; d < days; d++) {
      const td = document.createElement('td');
      const inner = document.createElement('div');
      inner.className = 'cell-inner';
      inner.dataset.day = d;
      inner.dataset.slot = s;
      inner.onclick = () => openModal(d, s);

      const val = (grid[d] || {})[s];
      if (val !== undefined && val >= 0 && subjects[val]) {
        inner.classList.add('filled', BG_COLORS[subjects[val].color]);
        inner.innerHTML = `${subjects[val].name}<span class="cell-edit-icon">✏️</span>`;
      } else {
        inner.classList.add('empty');
        inner.innerHTML = `<span style="font-size:1.1rem;opacity:0.25">+</span><span class="cell-edit-icon">✏️</span>`;
      }
      td.appendChild(inner);
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  renderLegend();
  renderStats();
}

// ===== MODAL =====
function openModal(day, slot) {
  currentCell = { day, slot };
  const days = ALL_DAYS.slice(0, getActiveDays());
  const slots = getTimeSlots();
  document.getElementById('modal-cell-info').textContent = `${days[day]} · ${slots[slot]}`;
  updateModalSubjects();
  const cur = (grid[day] || {})[slot];
  document.getElementById('modal-subject-select').value = cur !== undefined ? cur : '';
  document.getElementById('cell-modal').classList.add('open');
}

function closeModal() {
  document.getElementById('cell-modal').classList.remove('open');
  currentCell = null;
}

function applyCell() {
  if (!currentCell) return;
  const { day, slot } = currentCell;
  const val = document.getElementById('modal-subject-select').value;
  if (!grid[day]) grid[day] = {};
  if (val === '') {
    delete grid[day][slot];
  } else {
    grid[day][slot] = parseInt(val);
  }
  closeModal();
  buildGrid();
  saveData();
}

function updateModalSubjects() {
  const sel = document.getElementById('modal-subject-select');
  const cur = sel.value;
  sel.innerHTML = '<option value="">-- Free / Empty --</option>';
  subjects.forEach((s, i) => {
    const opt = document.createElement('option');
    opt.value = i;
    opt.textContent = s.name;
    sel.appendChild(opt);
  });
  sel.value = cur;
}

// ===== LEGEND & STATS =====
function renderLegend() {
  const legend = document.getElementById('legend');
  legend.innerHTML = '';
  subjects.forEach(s => {
    const div = document.createElement('div');
    div.className = `chip ${COLORS[s.color]}`;
    div.style.borderWidth = '1px';
    div.innerHTML = `<span class="chip-dot" style="background:${COLOR_HEX[s.color]}"></span>${s.name}`;
    legend.appendChild(div);
  });
}

function renderStats() {
  const bar = document.getElementById('stats-bar');
  if (subjects.length === 0) { bar.innerHTML = '<span style="color:var(--text-muted);font-size:0.85rem;">Add subjects to see stats</span>'; return; }
  const counts = {};
  subjects.forEach((s, i) => counts[i] = 0);
  const days = getActiveDays();
  const slots = getSlotCount();
  for (let d = 0; d < days; d++)
    for (let s = 0; s < slots; s++) {
      const v = (grid[d] || {})[s];
      if (v !== undefined && counts[v] !== undefined) counts[v]++;
    }
  bar.innerHTML = subjects.map((s, i) =>
    `<div style="display:flex;align-items:center;gap:8px;font-size:0.85rem;">
      <span style="width:10px;height:10px;border-radius:50%;background:${COLOR_HEX[s.color]};display:inline-block;"></span>
      <span>${s.name}</span>
      <span style="font-family:'Space Mono',monospace;color:var(--accent);font-size:0.8rem;">${counts[i]} slot${counts[i]!==1?'s':''}</span>
    </div>`
  ).join('');
}

// ===== ACTIONS =====
function updateTTName() {
  const name = document.getElementById('tt-name').value || 'My Timetable';
  document.getElementById('tt-name-display').textContent = name;
  saveData();
}

function clearAll() {
  if (!confirm('Clear all timetable entries?')) return;
  grid = {};
  buildGrid();
  saveData();
  showToast('Timetable cleared');
}

// ===== PDF SAVE =====
async function savePDF() {
  showToast('Generating PDF...');
  const wrap = document.querySelector('.timetable-wrap');
  try {
    const canvas = await html2canvas(wrap, {
      backgroundColor: '#18181f',
      scale: 2,
      useCORS: true
    });
    const imgData = canvas.toDataURL('image/png');
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const imgW = pageW - 20;
    const imgH = (canvas.height * imgW) / canvas.width;
    pdf.addImage(imgData, 'PNG', 10, 10, imgW, Math.min(imgH, pageH - 20));
    const name = (document.getElementById('tt-name').value || 'timetable').replace(/\s+/g, '_');
    pdf.save(`${name}.pdf`);
    showToast('PDF saved!', 'success');
  } catch(e) {
    showToast('PDF generation failed', 'error');
  }
}

// ===== SAVE/LOAD =====
function saveData() {
  localStorage.setItem('tt_data', JSON.stringify({
    role, subjects, grid,
    ttName: document.getElementById('tt-name').value,
    userName: document.getElementById('user-name').value,
    startTime: document.getElementById('start-time').value,
    slotDuration: document.getElementById('slot-duration').value,
    numSlots: document.getElementById('num-slots').value,
    numDays: document.getElementById('num-days').value,
  }));
}

function loadData() {
  try {
    const raw = localStorage.getItem('tt_data');
    if (!raw) return;
    const d = JSON.parse(raw);
    subjects = d.subjects || [];
    grid = d.grid || {};
    if (d.role) role = d.role;
    if (d.ttName) document.getElementById('tt-name').value = d.ttName;
    if (d.userName) document.getElementById('user-name').value = d.userName;
    if (d.startTime) document.getElementById('start-time').value = d.startTime;
    if (d.slotDuration) document.getElementById('slot-duration').value = d.slotDuration;
    if (d.numSlots) document.getElementById('num-slots').value = d.numSlots;
    if (d.numDays) document.getElementById('num-days').value = d.numDays;
    updateTTName();
    renderChips();
    document.getElementById('builder-role-label').textContent = `Mode: ${role}`;
    document.getElementById('tt-role-badge').textContent = role;
  } catch(e) {}
}

// ===== GENERATE MODAL =====
let genCounts = {};

function openGenerateModal() {
  if (subjects.length === 0) { showToast('Add at least one subject first', 'error'); return; }
  genCounts = {};

  // Auto-distribute ALL slots evenly across subjects
  const totalSlots = getActiveDays() * getSlotCount();
  const base = Math.floor(totalSlots / subjects.length);
  const extra = totalSlots % subjects.length;
  subjects.forEach((s, i) => { genCounts[i] = base + (i < extra ? 1 : 0); });

  const rows = document.getElementById('gen-subject-rows');
  rows.innerHTML = '';
  subjects.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'gen-row';
    row.innerHTML = `
      <div class="gen-row-left">
        <div class="gen-dot" style="background:${COLOR_HEX[s.color]}"></div>
        <div class="gen-name">${s.name}</div>
      </div>
      <div class="gen-counter">
        <button onclick="changeCount(${i}, -1)">−</button>
        <span class="gen-count-val" id="gc-${i}">${genCounts[i]}</span>
        <button onclick="changeCount(${i}, 1)">+</button>
        <span style="font-size:0.78rem;color:var(--text-muted);margin-left:2px;">/ week</span>
      </div>`;
    rows.appendChild(row);
  });
  updateGenSummary();
  document.getElementById('gen-modal').classList.add('open');
}

function changeCount(idx, delta) {
  genCounts[idx] = Math.max(0, (genCounts[idx] || 0) + delta);
  document.getElementById(`gc-${idx}`).textContent = genCounts[idx];
  updateGenSummary();
}

function updateGenSummary() {
  const totalSlots = getActiveDays() * getSlotCount();
  const totalRequested = Object.values(genCounts).reduce((a, b) => a + b, 0);
  const free = totalSlots - totalRequested;
  const el = document.getElementById('gen-summary');
  if (totalRequested > totalSlots) {
    el.innerHTML = `<span style="color:var(--accent2);">⚠️ Total (${totalRequested}) exceeds available slots (${totalSlots}). Reduce some counts.</span>`;
  } else if (free === 0) {
    el.innerHTML = `✅ All <strong>${totalSlots}</strong> slots will be filled! (${getActiveDays()} days × ${getSlotCount()} slots)`;
  } else {
    el.innerHTML = `📊 <strong>${totalRequested}</strong> filled · <strong>${free}</strong> will stay empty · <strong>${totalSlots}</strong> total`;
  }
}

function closeGenModal() {
  document.getElementById('gen-modal').classList.remove('open');
}

function runGenerate() {
  const totalSlots = getActiveDays() * getSlotCount();
  const totalRequested = Object.values(genCounts).reduce((a, b) => a + b, 0);
  if (totalRequested > totalSlots) { showToast('Too many slots! Reduce some counts.', 'error'); return; }

  const days = getActiveDays();
  const slots = getSlotCount();

  // Build pool from user-set counts
  let pool = [];
  subjects.forEach((s, i) => {
    for (let x = 0; x < genCounts[i]; x++) pool.push(i);
  });

  // If pool doesn't fill all slots, pad with round-robin to fill every slot
  let ri = 0;
  while (pool.length < totalSlots) {
    pool.push(ri % subjects.length);
    ri++;
  }

  // Shuffle pool (Fisher-Yates)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  // Spread pool across days evenly, avoiding same subject back-to-back in same day
  grid = {};
  const daySlots = Array.from({ length: days }, () => []);

  pool.forEach(subj => {
    let bestDay = -1, bestScore = Infinity;
    for (let d = 0; d < days; d++) {
      if (daySlots[d].length >= slots) continue;
      const repeats = daySlots[d].filter(v => v === subj).length;
      const score = daySlots[d].length + repeats * 100;
      if (score < bestScore) { bestScore = score; bestDay = d; }
    }
    if (bestDay === -1) {
      for (let d = 0; d < days; d++) {
        if (daySlots[d].length < slots) { bestDay = d; break; }
      }
    }
    if (bestDay !== -1) daySlots[bestDay].push(subj);
  });

  // Shuffle within each day for variety
  daySlots.forEach(arr => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
  });

  // Write to grid
  for (let d = 0; d < days; d++) {
    grid[d] = {};
    daySlots[d].forEach((subj, s) => { grid[d][s] = subj; });
  }

  closeGenModal();
  buildGrid();
  saveData();
  showToast('Timetable generated! Click any cell to edit.', 'success');
}

// Close gen modal on overlay click
document.getElementById('gen-modal').addEventListener('click', function(e) {
  if (e.target === this) closeGenModal();
});

// ===== TOAST =====
function showToast(msg, type='') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast show ' + type;
  setTimeout(() => t.className = 'toast', 2500);
}

// Close modal on overlay click
document.getElementById('cell-modal').addEventListener('click', function(e) {
  if (e.target === this) closeModal();
});

// Init
buildGrid();
