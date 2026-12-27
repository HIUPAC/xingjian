import { schedule, formatTime, parsePlaces } from './schedule.js';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const icon = name => `<svg class="icon" aria-hidden="true"><use href="./assets/icons.svg?v=2#${name}"/></svg>`;
$$('[data-icon]').forEach(el => el.outerHTML = icon(el.dataset.icon));

// 导航与功能展示
const links = $$('#navigation a');
const sections = links.map(link => $(link.hash));
const menu = $('.menu');

function setMenu(open) {
  $('#navigation').classList.toggle('open', open);
  menu.setAttribute('aria-expanded', open);
  menu.setAttribute('aria-label', open ? '收起导航' : '展开导航');
  menu.innerHTML = icon(open ? 'x' : 'menu');
}

menu.onclick = () => setMenu(menu.getAttribute('aria-expanded') !== 'true');
document.addEventListener('click', event => {
  if (!event.composedPath().includes(menu) && $('#navigation').classList.contains('open')) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && $('#navigation').classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});
const story = $('.story');
const features = $('#features');
const stage = $('.feature-stage');
const options = $$('.feature-options button');
const screens = options.map(btn => document.getElementById(btn.getAttribute('aria-controls')));
const callouts = $$('.feature-slides .callouts');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let activePage = -1;
let lastProgress = -1;

// 机身由 sticky 定位。进度只取决于当前滚动位置，触摸滑动、回滚和跳转共用同一状态。
function showPage(page) {
  if (page === activePage) return;
  story.dataset.direction = page > activePage ? 'down' : 'up';
  activePage = page;
  story.dataset.page = screens[page]?.id ?? 'home';
  $('#overview').hidden = page !== -1;
  options.forEach((btn, i) => {
    const offset = i - Math.max(0, page);
    btn.setAttribute('aria-pressed', offset === 0);
    btn.dataset.offset = offset;
    screens[i].hidden = i !== page;
    callouts[i].hidden = i !== page;
  });
}
function syncView() {
  const { top, height } = features.getBoundingClientRect();
  const viewport = stage.offsetHeight;
  const progress = Math.min(1, Math.max(0, -top / Math.max(1, height - viewport)));
  const current = sections.findLastIndex(section => section.getBoundingClientRect().top <= innerHeight * 0.36);
  if (progress !== lastProgress) {
    lastProgress = progress;
    story.style.setProperty('--drift', (progress - .5).toFixed(4));
  }
  story.classList.toggle('in-features', top <= viewport * .06);
  showPage(top > viewport * .45 ? -1 : Math.round(progress * (options.length - 1)));
  $('#header').classList.toggle('floating', window.scrollY > 60);
  links.forEach((link, i) => {
    if (i === current && !link.hasAttribute('aria-current')) link.setAttribute('aria-current', 'location');
    else if (i !== current) link.removeAttribute('aria-current');
  });
}
let scheduled = false;
function scheduleView() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    syncView();
  });
}
syncView();
window.addEventListener('scroll', scheduleView, { passive: true });
window.addEventListener('resize', scheduleView);
window.addEventListener('pageshow', scheduleView);

options.forEach((button, index) => {
  button.onclick = () => {
    const { top, height } = features.getBoundingClientRect();
    const distance = height - stage.offsetHeight;
    window.scrollTo({
      top: scrollY + top + distance * index / (options.length - 1),
      behavior: reducedMotion.matches ? 'instant' : 'smooth',
    });
    if (reducedMotion.matches) syncView();
  };
});

const appOptions = $$('.app-options button');
appOptions.forEach((button, index) => {
  button.onclick = () => {
    $('.app-options').style.setProperty('--selected', index * 100 + '%');
    for (const item of appOptions) {
      item.setAttribute('aria-pressed', item === button);
      document.getElementById(item.getAttribute('aria-controls')).hidden = item !== button;
    }
  };
});

// 演示和在线规划共用同一套时间计算。
const sample = [
  { name: '拙政园', stay: 60, walk: 0, appointment: null, photo: 'garden' },
  { name: '苏州博物馆本馆', stay: 60, walk: 10, appointment: 620, photo: 'museum' },
  { name: '平江路', stay: 60, walk: 20, appointment: null, photo: 'pingjiang' },
];
const steps = $$('.steps button');
const playPause = $('#play-pause');
let step = 0;
let timer = null;

function renderDemo(index) {
  step = index;
  steps.forEach((el, i) => el.setAttribute('aria-pressed', index === i));
  const itinerary = sample.map(stop => ({ ...stop }));
  if (index === 2) itinerary[0].stay = 30;
  const rows = schedule(index === 0 ? 540 : 570, itinerary);
  const [garden, museum] = rows;
  const descriptions = [
    `游览 ${garden.stay} 分钟 · ${formatTime(garden.end)} 离园`,
    '步行 10 分钟 · 10:20 预约',
    '步行 20 分钟 · 游览 60 分钟',
  ];
  const outcome = museum.late ? `迟到 ${museum.late} 分钟` : `提前 ${museum.wait} 分钟`;
  $('#demo-result').innerHTML = rows.map((row, i) => `
    <div class="demo-stop">
      <img src="./assets/${row.photo}.webp" alt="">
      <div><b>${row.name}</b><small>${descriptions[i]}</small></div>
      <time>${formatTime(row.arrival)}</time>
    </div>`).join('') + `
    <div class="verdict ${museum.late ? 'late' : ''}">
      ${icon(museum.late ? 'alarm-clock' : 'circle-check')}
      ${formatTime(museum.arrival)} 到馆，${outcome}
    </div>`;
}

function pauseDemo() {
  clearInterval(timer);
  timer = null;
  playPause.innerHTML = icon('circle-play') + (step === 2 ? '重新播放' : step ? '继续播放' : '播放演示');
}

function playDemo(fromStart = false) {
  clearInterval(timer);
  if (fromStart || step === 2) renderDemo(0);
  playPause.innerHTML = icon('circle-pause') + '暂停演示';
  timer = setInterval(() => {
    renderDemo(step + 1);
    if (step === 2) pauseDemo();
  }, 4400);
}

steps.forEach((btn, index) => {
  btn.onclick = () => { renderDemo(index); pauseDemo(); };
});
playPause.onclick = () => timer ? pauseDemo() : playDemo();
$('#play-demo').onclick = () => playDemo(true);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseDemo(); });
renderDemo(0);
pauseDemo();

// 网页版规划器：只在当前标签页中维护数据，不调用定位或外部接口。
const planner = $('#planner');
const form = $('#plan-form');
const editor = $('#edit-stops');
const departure = $('#departure');
const places = $('#places');
const preview = $('#itinerary');
const maxPlaces = 12;
const minutes = str => str ? Number(str.slice(0, 2)) * 60 + Number(str.slice(3, 5)) : null;
const stopFields = () => $$('.edit-stop');
const rowData = row => ({
  name: row.querySelector('.name').value.trim(),
  walk: Number(row.querySelector('.walk').value),
  stay: Number(row.querySelector('.stay').value),
  appointment: minutes(row.querySelector('.appointment').value),
});

function createRow(stop) {
  const row = document.createElement('div');
  row.className = 'edit-stop';
  row.innerHTML = `
    <div class="stop-name">
      <span></span>
      <input class="name" type="text" required maxlength="40" placeholder="地点名称">
      <button type="button" class="icon-btn">${icon('trash-2')}</button>
    </div>
    <div class="stop-fields">
      <label>路程 (分钟)<input type="number" class="walk" min="0" max="720" required></label>
      <label>停留 (分钟)<input type="number" class="stay" min="0" max="720" required></label>
      <label>预约 (可选)<input type="time" class="appointment"></label>
    </div>
    <div class="stop-result"></div>`;
  row.querySelector('.name').value = stop.name;
  row.querySelector('.walk').value = stop.walk;
  row.querySelector('.stay').value = stop.stay;
  row.querySelector('.appointment').value = stop.appointment == null ? '' : formatTime(stop.appointment);
  row.querySelector('button').onclick = () => {
    row.remove();
    updateRows();
  };
  editor.append(row);
  return row;
}

function updateRows() {
  const rows = stopFields();
  rows.forEach((row, i) => {
    row.querySelector('.stop-name span').textContent = i + 1;
    row.querySelector('.name').setAttribute('aria-label', `第 ${i + 1} 站地点`);
    const remove = row.querySelector('button');
    remove.setAttribute('aria-label', `删除第 ${i + 1} 站`);
    remove.disabled = rows.length === 1;
    const walk = row.querySelector('.walk');
    walk.disabled = i === 0;
    if (i === 0) walk.value = 0;
  });
  $('#add').disabled = rows.length >= maxPlaces;
  updatePlan();
}

function timing(row) {
  if (row.late) return `迟到 ${row.late} 分钟`;
  if (row.wait) return `提前 ${row.wait} 分钟`;
  return row.appointment == null ? '' : '准时到达';
}

function updatePlan() {
  const rows = stopFields();
  const summary = $('#plan-summary');
  rows.forEach(row => {
    const name = row.querySelector('.name');
    name.setCustomValidity(name.value.trim() ? '' : '请填写地点名称');
  });
  if (!form.checkValidity()) {
    rows.forEach(row => { row.querySelector('.stop-result').textContent = ''; });
    summary.textContent = '请补全地点并检查各项时间。';
    summary.classList.add('warning');
    return;
  }
  const result = schedule(minutes(departure.value), rows.map(rowData));
  result.forEach((row, i) => {
    const output = rows[i].querySelector('.stop-result');
    output.textContent = [formatTime(row.arrival) + ' 到达', formatTime(row.end) + ' 离开', timing(row)].filter(Boolean).join(' · ');
    output.classList.toggle('warning', row.late > 0);
  });
  const lateCount = result.filter(stop => stop.late).length;
  summary.textContent = `${rows.length} 个地点 · ${formatTime(result.at(-1).end)} 结束` + (lateCount ? ` · ${lateCount} 站会迟到` : '');
  summary.classList.toggle('warning', lateCount > 0);
  return result;
}

function loadStops(stops) {
  editor.replaceChildren();
  stops.forEach(createRow);
  updateRows();
}

function restoreSample() {
  departure.value = '09:00';
  places.value = '拙政园、苏博、平江路';
  places.setCustomValidity('');
  loadStops(sample);
}
restoreSample();
function openPlanner() {
  pauseDemo();
  planner.showModal();
  planner.scrollTop = 0;
}
$$('[data-planner]').forEach(button => { button.onclick = openPlanner; });
$('#open-guide').onclick = () => {
  $('#guide').showModal();
  $('#guide').scrollTop = 0;
};
$('#try-web').onclick = () => {
  $('#guide').close();
  openPlanner();
};
$$('[data-close]').forEach(button => button.onclick = () => button.closest('dialog').close());
$$('dialog').forEach(dialog => {
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };
});
places.oninput = () => places.setCustomValidity('');
$('#import-form').onsubmit = event => {
  event.preventDefault();
  const names = parsePlaces(places.value);
  if (!names.length || names.length > maxPlaces || names.some(name => name.length > 40)) {
    places.setCustomValidity('请填写 1 至 12 个地点，每个地名不超过 40 个字符。');
    places.reportValidity();
    return;
  }
  const existing = stopFields().map(rowData);
  loadStops(names.map((name, index) => {
    const previous = existing[index];
    if (previous?.name === name) return previous;
    return { name, walk: index ? 10 : 0, stay: 60, appointment: null };
  }));
  editor.querySelector('.name').focus();
};
$('#reset').onclick = () => {
  restoreSample();
  planner.scrollTop = 0;
};
$('#add').onclick = () => {
  const row = createRow({ name: '', walk: 10, stay: 60, appointment: null });
  updateRows();
  row.querySelector('.name').focus();
};
$('#delay').onclick = () => {
  if (!departure.reportValidity()) return;
  departure.value = formatTime(Math.min(1439, minutes(departure.value) + 30));
  updatePlan();
};
form.oninput = updatePlan;
form.onsubmit = event => {
  event.preventDefault();
  showItinerary(updatePlan());
};

// 导出使用纯文本，输入的地名从不拼进 HTML。
const output = $('#itinerary-text');
function showItinerary(rows) {
  const text = rows.map((row, i) => {
    const parts = [`${i+1}. ${row.name}`];
    if (i) parts.push(`路程 ${row.walk} 分钟`);
    parts.push(`${formatTime(row.arrival)} 到达`);
    if (row.appointment != null) parts.push(`${formatTime(row.appointment)} 预约（${timing(row)}）`);
    parts.push(`停留 ${row.stay} 分钟，${formatTime(row.end)} 离开`);
    return parts.join('\n');
  }).join('\n\n');
  output.textContent = '行笺 · ' + rows.length + ' 站行程\n\n' + text;
  $('.copy-message').textContent = '';
  preview.showModal();
  preview.scrollTop = 0;
}
$('#share-sample').onclick = () => showItinerary(schedule(540, sample));
$('#copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(output.textContent);
    $('.copy-message').textContent = '行程已复制';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(output);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    $('.copy-message').textContent = '文本已选中，请手动复制。';
  }
};
$('#download').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([output.textContent], { type: 'text/plain;charset=utf-8' }));
  link.download = '行笺-我的行程.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
};
