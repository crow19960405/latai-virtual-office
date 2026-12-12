import { VirtualOffice } from './office.js';
import { THEMES, THEME_IDS, normalizeTheme, readStoredTheme, storeTheme } from './themes.js';

const STATUS_CLASS = {
  working: 's-working',
  waiting: 's-waiting',
  error: 's-error',
  done: 's-done',
  idle: 's-idle',
};

const QUALITY_LABEL = { high: '高', medium: '中', low: '低' };

const loading = document.querySelector('#loading');
const canvas = document.querySelector('#scene');
const hud = document.querySelector('#hud');
const hudToggle = document.querySelector('#hud-toggle');
const simToggle = document.querySelector('#sim-toggle');
const simNote = document.querySelector('#sim-note');
const sub = document.querySelector('#hud-sub');
const counts = document.querySelector('#counts');
const roster = document.querySelector('#roster');
const qualityPill = document.querySelector('#quality-pill');
const tooltip = document.querySelector('#tooltip');
const tipName = document.querySelector('#tip-name');
const tipRole = document.querySelector('#tip-role');
const tipDept = document.querySelector('#tip-dept');
const tipStatus = document.querySelector('#tip-status');
const tipDesc = document.querySelector('#tip-desc');

const themeToggle = document.querySelector('#theme-toggle');
const themeMenu = document.querySelector('#theme-menu');
const themeName = document.querySelector('#theme-name');
let currentTheme = readStoredTheme();
let themeOffice = null;

function setMenuOpen(open) {
  themeMenu.hidden = !open;
  themeToggle.setAttribute('aria-expanded', String(open));
}

function syncThemeUi() {
  const theme = THEMES[currentTheme];
  document.documentElement.dataset.theme = currentTheme;
  themeName.textContent = theme.label;
  themeToggle.setAttribute('aria-label', '切換辦公室外觀風格，目前：' + theme.label);
  for (const option of themeMenu.querySelectorAll('.theme-option')) {
    option.setAttribute('aria-pressed', String(option.dataset.theme === currentTheme));
  }
}

function applyTheme(id, { persist = true } = {}) {
  currentTheme = normalizeTheme(id);
  if (persist) storeTheme(currentTheme);
  syncThemeUi();
  themeOffice?.setTheme(currentTheme);
}

function buildThemeMenu() {
  themeMenu.replaceChildren();
  for (const id of THEME_IDS) {
    const theme = THEMES[id];
    const option = document.createElement('button');
    option.type = 'button';
    option.className = 'theme-option';
    option.dataset.theme = id;
    option.setAttribute('aria-pressed', 'false');
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.setAttribute('aria-hidden', 'true');
    for (const color of theme.swatch) {
      const part = document.createElement('i');
      part.style.background = color;
      swatch.appendChild(part);
    }
    const label = document.createElement('span');
    label.textContent = theme.label;
    const check = document.createElement('span');
    check.className = 'check';
    check.setAttribute('aria-hidden', 'true');
    check.textContent = '✓';
    option.append(swatch, label, check);
    option.addEventListener('click', () => {
      applyTheme(id);
      setMenuOpen(false);
      themeToggle.focus();
    });
    themeMenu.appendChild(option);
  }
}

buildThemeMenu();
syncThemeUi();

themeToggle.addEventListener('click', () => {
  const open = themeMenu.hidden;
  setMenuOpen(open);
  if (open) {
    const active = themeMenu.querySelector('.theme-option[aria-pressed="true"]');
    active?.focus();
  }
});

themeMenu.addEventListener('keydown', (event) => {
  const options = [...themeMenu.querySelectorAll('.theme-option')];
  const index = options.indexOf(document.activeElement);
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    options[(index + step + options.length) % options.length]?.focus();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !themeMenu.hidden) {
    setMenuOpen(false);
    themeToggle.focus();
  }
});

document.addEventListener('pointerdown', (event) => {
  if (themeMenu.hidden) return;
  if (themeMenu.contains(event.target) || themeToggle.contains(event.target)) return;
  setMenuOpen(false);
});

window.addEventListener('storage', (event) => {
  if (event.key === 'latai-office-theme') applyTheme(event.newValue, { persist: false });
});

function setCollapsed(collapsed) {
  hud.classList.toggle('collapsed', collapsed);
  hudToggle.setAttribute('aria-expanded', String(!collapsed));
  hudToggle.textContent = collapsed ? '展開' : '收合';
}

const narrow = window.matchMedia('(max-width: 720px)');
setCollapsed(narrow.matches);
narrow.addEventListener('change', (event) => setCollapsed(event.matches));
hudToggle.addEventListener('click', () => setCollapsed(!hud.classList.contains('collapsed')));

document.querySelector('#logout').addEventListener('click', async () => {
  await fetch('/api/logout', { method: 'POST' });
  window.location.href = '/login';
});

function placeTooltip(x, y) {
  tooltip.hidden = false;
  const rect = tooltip.getBoundingClientRect();
  let left = x + 16;
  let top = y - rect.height - 16;
  if (left + rect.width > window.innerWidth - 8) left = x - rect.width - 16;
  if (top < 8) top = y + 18;
  if (left < 8) left = 8;
  tooltip.style.left = `${left}px`;
  tooltip.style.top = `${top}px`;
}

function showTooltip(info, x, y) {
  if (!info) {
    tooltip.hidden = true;
    return;
  }
  tipName.textContent = info.name;
  tipDept.textContent = info.department;
  tipStatus.textContent = info.statusLabel;
  tipStatus.className = STATUS_CLASS[info.status] || '';
  tipDesc.textContent = info.description || '沒有補充說明';
  if (info.role === 'manager') {
    tipRole.hidden = false;
    tipRole.textContent = '部門主管';
  } else {
    tipRole.hidden = true;
    tipRole.textContent = '';
  }
  placeTooltip(x, y);
}

function renderCounts(list) {
  counts.replaceChildren();
  const order = [
    ['working', '工作中'],
    ['waiting', '等我決定'],
    ['error', '出錯'],
    ['done', '完成'],
    ['idle', '閒置'],
  ];
  for (const [id, label] of order) {
    const chip = document.createElement('span');
    chip.className = STATUS_CLASS[id];
    const total = list.filter((member) => member.status === id).length;
    chip.textContent = `${label} ${total}`;
    counts.appendChild(chip);
  }
}

function renderRoster(office, zones) {
  const list = office.getRoster();
  sub.textContent = `${list.length} 位助理`;
  renderCounts(list);
  const live = Boolean(office.payload?.live);
  if (office.simulating && !live) {
    simNote.textContent = '尚未收到真實狀態。模擬模式會輪流展示五種動線、螢幕與頭頂燈號。';
  } else if (office.simulating) {
    simNote.textContent = '模擬模式只改畫面上的動作，不會寫回伺服器。';
  } else {
    simNote.textContent = '顯示各助理回報的狀態。工作中超過十分鐘會自動變成閒置。';
  }
  roster.replaceChildren();
  for (const zone of zones) {
    if (zone.kind === 'break') continue;
    const people = list.filter((member) => member.department === zone.name);
    if (!people.length) continue;
    const heading = document.createElement('h3');
    heading.textContent = zone.name;
    roster.appendChild(heading);
    for (const member of people) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'roster-row';
      const dot = document.createElement('i');
      dot.style.background = member.color;
      const name = document.createElement('span');
      name.className = 'roster-name';
      name.textContent = member.name;
      if (member.role === 'manager') {
        const role = document.createElement('span');
        role.className = 'roster-role';
        role.textContent = '主管';
        name.appendChild(role);
      }
      const status = document.createElement('span');
      status.className = `roster-status ${STATUS_CLASS[member.status] || ''}`;
      status.textContent = member.statusLabel;
      row.append(dot, name, status);
      row.addEventListener('click', () => {
        const pos = office.screenPositionOf(member.name);
        if (pos) showTooltip(member, pos.x, pos.y);
      });
      roster.appendChild(row);
    }
  }
}

async function boot() {
  const response = await fetch('/api/status');
  if (response.status === 401) {
    window.location.href = '/login';
    return;
  }
  if (!response.ok) {
    loading.textContent = '讀取團隊狀態失敗';
    return;
  }
  const payload = await response.json();
  await Promise.race([
    document.fonts.load('700 48px "Noto Sans TC"'),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]);
  const office = new VirtualOffice(canvas, payload, { simulate: !payload.live, theme: currentTheme });
  themeOffice = office;
  office.setTheme(currentTheme);
  window.__office = office;
  simToggle.checked = office.simulating;
  qualityPill.textContent = `畫質 ${QUALITY_LABEL[office.quality]}`;
  office.onQuality = (level) => {
    qualityPill.textContent = `畫質 ${QUALITY_LABEL[level]}`;
  };
  office.onHover = showTooltip;
  office.onChange = () => renderRoster(office, payload.zones);
  renderRoster(office, payload.zones);
  loading.hidden = true;

  let userLocked = false;
  simToggle.addEventListener('change', () => {
    userLocked = true;
    office.setSimulation(simToggle.checked);
    renderRoster(office, payload.zones);
  });

  const source = new EventSource('/api/events');
  source.onmessage = (event) => {
    const data = JSON.parse(event.data);
    office.applyServer(data);
    if (data.live && !userLocked && simToggle.checked && office.simulating) {
      simToggle.checked = false;
      office.setSimulation(false);
    }
    renderRoster(office, data.zones);
  };
  source.onerror = () => {
    if (source.__polling) return;
    source.__polling = setInterval(async () => {
      const next = await fetch('/api/status');
      if (!next.ok) return;
      const data = await next.json();
      office.applyServer(data);
      renderRoster(office, data.zones);
    }, 3000);
  };

  window.addEventListener('resize', () => office.resize());
}

boot().catch(() => {
  loading.textContent = '無法建立 3D 場景';
});
