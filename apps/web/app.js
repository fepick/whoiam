/* 로컬 API와 연결하는 업무 콘솔. 브라우저 영구 저장소는 사용하지 않는다. */
const paths = {
  home: 'M3 10.5 12 3l9 7.5M5 9v11h5v-6h4v6h5V9',
  tasks: 'M9 5h10v16H5V5h4M9 3h6v4H9zM8 12l2 2 5-5M8 18h8',
  box: 'm3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10M7.5 5l9 4',
  records: 'M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h8',
  settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M9.5 3h5l.6 2.5 2.2 1.3 2.5-.7 2.5 4.3-1.8 1.8v2.6l1.8 1.8-2.5 4.3-2.5-.7-2.2 1.3-.6 2.5h-5L8.9 21l-2.2-1.3-2.5.7-2.5-4.3 1.8-1.8v-2.6l-1.8-1.8L4.2 5.6l2.5.7 2.2-1.3z',
  arrow: 'M5 12h14m-5-5 5 5-5 5',
  chevron: 'm9 5 7 7-7 7',
  calendar: 'M4 5h16v16H4zM8 3v4M16 3v4M4 10h16M8 14h2M14 14h2',
  check: 'm5 12 4 4L19 6',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2',
  truck: 'M3 5h11v12H3zM14 9h4l3 4v4h-7M5 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0M15 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  chip: 'M6 6h12v12H6zM9 9h6v6H9zM9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3',
  report: 'M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h5',
  plus: 'M12 5v14M5 12h14',
  close: 'm6 6 12 12M6 18 18 6',
  phone: 'M7 2h10v20H7zM10 18h4',
  desktop: 'M3 4h18v13H3zM12 17v4M8 21h8',
  command: 'm8 8 4 4-4 4M15 16h3',
  mic: 'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM6 10v2a6 6 0 0 0 12 0v-2M12 18v4M9 22h6',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3',
  shield: 'm12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM8 12l3 3 5-6',
  bell: 'M6 10a6 6 0 0 1 12 0v5l2 3H4l2-3zM10 21h4',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v5M12 7v.2',
  search: 'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14m5 12 6 6',
  flag: 'M5 22V3h13l-3 5 3 5H5',
  folder: 'M3 6h7l2 2h9v12H3z',
};
const icon = (name, cls = '') =>
  `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name] || paths.box}"/></svg>`;
const navItems = [
  ['home', '홈', 'home'],
  ['tasks', '업무', 'tasks'],
  ['materials', '물품', 'box'],
  ['records', '기록', 'records'],
  ['settings', '설정', 'settings']
];
const pageItems = [...navItems, ['help', '도움말', 'info']];
const state = {
  page: 'home',
  materialTab: 'purchases',
  recordTab: 'time',
  taskTab: 'all',
  taskMode: 'kanban',
  taskCategory: '',
  taskPriority: '',
  taskDate: '',
  taskDateFrom: '',
  taskDateTo: '',
  draggedTask: '',
  vaultQuery: '',
  vaultKind: '',
  vaultPage: 0,
  compact: false,
  busy: false
};
let data = null;
let credentialViewGeneration = 0;
let credentialViewTimer = null;
let credentialViewActive = false;
let connection = {
  locked: true,
  demo: false,
  csrf: '',
  error: ''
};
let currentReport = '';
let reportDirty = false;
let weekly = {};
let calendar = {};
let pendingRequest = null;
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
} [c]));
const duration = minutes => `${Math.floor(minutes / 60)}시간 ${minutes % 60}분`;
const money = amount => `${Number(amount).toLocaleString('ko-KR')}원`;
const labels = {
  todo: '예정',
  in_progress: '진행 중',
  done: '완료',
  archived: '보관',
  ordered: '주문',
  shipping: '배송 중',
  partial: '일부 수령',
  received: '수령 완료',
  cancelled: '취소'
};
const button = (action, label, id = '', style = 'button-outline') =>
  `<button type="button" class="button ${style}" data-action="${action}" data-id="${esc(id)}">${label}</button>`;
const empty = text => `<p class="empty-hint">${esc(text)}</p>`;
const field = (label, name, value = '', type = 'text', extra = '') =>
  type === 'datetime-local' ? dateTimeField(label, name, value, extra) :
  `<label class="entry-field">${label}<input name="${name}" type="${type}" value="${esc(value)}" ${extra}></label>`;
const area = (label, name, value = '', max = 240) =>
  `<label class="entry-field">${label}<textarea name="${name}" rows="3" maxlength="${max}">${esc(value)}</textarea></label>`;
const select = (label, name, options, selected = '') =>
  `<label class="entry-field">${label}<select name="${name}">${options.map(([value, title])=>`<option value="${esc(value)}" ${String(value)===String(selected)?'selected':''}>${esc(title)}</option>`).join('')}</select></label>`;
const priorities = [
  ['P1', 'P1 · 높음'],
  ['P2', 'P2 · 보통'],
  ['P3', 'P3 · 낮음']
];
const itemOptions = () => [
  ['', '재고 연결 안 함'], ...data.items.map(item => [item.id,
    `${item.name} · ${item.quantity}${item.unit}`
  ])
];
const localTime = iso => iso ? new Date(iso).toLocaleString('ko-KR', {
  timeZone: 'Asia/Seoul',
  hour12: false
}) : '진행 중';
const localInput = iso => iso ? new Date(new Date(iso).getTime() + 9 * 3600000).toISOString().slice(
  0, 16) : '';
const zoned = value => value ? `${value}:00+09:00` : '';

function normalizeClock(value) {
  const raw = value.trim();
  if (!raw) return '';
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw) || /^(\d{1,2})(\d{2})$/.exec(raw);
  if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) return null;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

function dateTimeField(label, name, value = '', extra = '') {
  const [date = '', time = ''] = String(value || '').split('T');
  const required = /\brequired\b/.test(extra);
  return `<fieldset class="datetime-field" data-required="${required}"><legend>${esc(label)} · 24시간제</legend><input type="hidden" ${name ? `name="${esc(name)}"` : ''} value="${esc(value)}" ${extra}><div class="datetime-parts"><label class="entry-field">날짜<input type="date" data-time-part="date" value="${esc(date)}" aria-label="${esc(label)} 날짜" ${required || time ? 'required' : ''}></label><label class="entry-field">시각<input type="text" data-time-part="clock" value="${esc(time)}" aria-label="${esc(label)} 시각 (24시간제)" inputmode="numeric" placeholder="09:00" maxlength="5" autocomplete="off" ${required || date ? 'required' : ''}></label></div><small>00:00~23:59 · 0900처럼 입력할 수도 있습니다.</small></fieldset>`;
}

function setDateTimeValue(hidden, value) {
  hidden.value = value;
  const group = hidden.closest?.('.datetime-field');
  if (!group) return;
  const [date = '', clock = ''] = value.split('T');
  group.querySelector('[data-time-part="date"]').value = date;
  group.querySelector('[data-time-part="clock"]').value = clock;
}

function updateDateTime(event) {
  if (!event.target.matches('[data-time-part]')) return;
  const group = event.target.closest('.datetime-field');
  const date = group.querySelector('[data-time-part="date"]');
  const clock = group.querySelector('[data-time-part="clock"]');
  const hidden = group.querySelector('input[type="hidden"]');
  const normalized = normalizeClock(clock.value);
  clock.setCustomValidity(normalized === null ? '시각을 00:00~23:59로 입력해주세요.' : '');
  date.required = group.dataset.required === 'true' || Boolean(clock.value);
  clock.required = group.dataset.required === 'true' || Boolean(date.value);
  if (event.type !== 'input' && normalized !== null) clock.value = normalized;
  hidden.value = date.value || clock.value ? `${date.value}T${normalized ?? clock.value}` : '';
  hidden.dispatchEvent(new Event('input', {bubbles: true}));
}
// 보고 편집기의 input 처리보다 먼저 날짜·시각을 하나의 값으로 합친다.
document.addEventListener('input', updateDateTime, true);
document.addEventListener('change', updateDateTime, true);
document.addEventListener('focusout', updateDateTime, true);
window.WhoiamTime = {field: dateTimeField};

async function api(path, body) {
  const options = {
    credentials: 'same-origin',
    cache: 'no-store'
  };
  if (body !== undefined) Object.assign(options, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Whoiam-CSRF': connection.csrf
    },
    body: JSON.stringify(body)
  });
  const response = await fetch(`/api/${path}`, options);
  const result = await response.json().catch(() => ({
    error: '로컬 서버 응답을 확인해주세요.'
  }));
  if (!response.ok) {
    if (response.status === 423 || response.status === 401) {
      connection.locked = true;
      data = null;
      clearPrivateView();
      render();
    }
    throw new Error(result.error || '처리하지 못했습니다.');
  }
  return result;
}

function clearPrivateView() {
  clearCredentialView();
  state.draggedTask = '';
  state.taskCategory = '';
  state.taskPriority = '';
  state.taskDate = '';
  state.taskDateFrom = '';
  state.taskDateTo = '';
  state.vaultQuery = '';
  state.vaultKind = '';
  state.vaultPage = 0;
  currentReport = '';
  reportDirty = false;
  weekly = {};
  calendar = {};
  pendingRequest = null;
  window.WhoiamReport.load({
    date: '',
    daily: [],
    planned: [],
    note: ''
  });
  const dialog = document.getElementById('flow-dialog');
  if (dialog.open) dialog.close();
  document.getElementById('dialog-content').innerHTML = '';
  document.getElementById('report-image-dialog')?.remove();
}
async function refresh(show = true) {
  connection = {
    ...connection,
    ...await api('status'),
    error: ''
  };
  updateNotice();
  if (connection.locked) {
    data = null;
    clearPrivateView();
  } else data = await api('snapshot');
  if (show) render();
}
async function run(name, payload = {}) {
  if (state.busy) throw new Error('이전 작업을 처리 중입니다.');
  state.busy = true;
  document.body.classList.add('saving');
  const fingerprint = JSON.stringify({
    name,
    data: payload
  });
  if (pendingRequest && pendingRequest.fingerprint !== fingerprint) {
    state.busy = false;
    document.body.classList.remove('saving');
    throw new Error('응답이 확인되지 않은 이전 작업을 같은 입력으로 다시 실행해주세요.');
  }
  const request = pendingRequest?.request || {
    name,
    data: payload,
    request_id: crypto.randomUUID()
  };
  pendingRequest = {
    fingerprint,
    request
  };
  try {
    let result;
    try {
      result = await api('commands', request);
    } catch (error) {
      if (error instanceof TypeError) result = await api('commands', request);
      else {
        pendingRequest = null;
        throw error;
      }
    }
    pendingRequest = null;
    try {
      await refresh(false);
    } catch (error) {
      connection.error = '저장은 완료됐지만 목록을 갱신하지 못했습니다. 다시 연결해주세요.';
      toast(connection.error);
    }
    return result.result;
  } finally {
    state.busy = false;
    document.body.classList.remove('saving');
  }
}

function toast(message) {
  const element = document.getElementById('toast');
  element.textContent = message;
  element.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove('show'), 5000);
}

function header(kicker, title, description, extra = '') {
  return `<div class="page-header"><div><div class="eyebrow">${kicker}</div><h1>${title}</h1><p>${description}</p></div>${extra}</div>`;
}

function navMarkup() {
  return navItems.map(([id, title, glyph], index) =>
    `<button class="nav-item ${state.page===id?'active':''}" data-nav="${id}" ${state.page===id?'aria-current="page"':''}>${icon(glyph)}<span>${title}</span><span class="nav-index">${String(index+1).padStart(2,'0')}</span></button>`
  ).join('');
}

function commandBox() {
  return `<form class="command-box" id="command-form"><span class="command-symbol">${icon('command')}</span><input name="command" required maxlength="100" aria-label="명령" placeholder="출근, 퇴근, 오늘 할 일, 재고, 배송, 보고" autocomplete="off"><button class="icon-button" type="submit" aria-label="명령 실행">${icon('arrow')}</button></form>`;
}

function taskDetailLines(value) {
  const lines = String(value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  return lines.length ? `<ul class="task-detail-lines">${lines.map(line => `<li>${esc(line.replace(/^[-•]\s+/, ''))}</li>`).join('')}</ul>` : '';
}

function taskNewBadge(task) {
  return task.created_at && localInput(task.created_at).slice(0, 10) === data.today
    ? '<span class="tag task-new" aria-label="오늘 등록한 업무">new!</span>' : '';
}

function taskRow(task) {
  return `<div class="task-row ${task.status==='done'?'done':''}"><button class="task-check" data-action="toggle-task" data-id="${esc(task.id)}" aria-label="${esc(task.title)} 완료 전환" aria-pressed="${task.status==='done'}">${task.status==='done'?icon('check'):''}</button><div class="task-content"><div class="task-title">${esc(task.title)} ${taskNewBadge(task)}</div><div class="task-detail">${taskDetailLines(task.detail)}</div><div class="task-meta"><span class="tag priority-tag" data-priority="${esc(task.priority)}">${esc(task.priority)}</span><span>${esc(task.category)}</span><span>${esc(task.due||'예정일 미정')}</span><span>예상 ${task.estimated_minutes == null ? '미입력' : `${esc(task.estimated_minutes)}분`}</span><span>진행도 ${esc(task.progress ?? (task.status==='done'?100:0))}%</span></div></div><div class="row-actions">${button('log-task','시간 기록',task.id)}${button('edit-task','수정',task.id)}</div></div>`;
}

function weeklyCard() {
  const a = data.attendance;
  return `<section class="card weekly-card"><div class="card-heading"><h2>이번 주 근무</h2><span class="subtle-label">${esc(a.week_start)}부터</span></div><div class="hours">${Math.floor(a.week_minutes/60)}<small class="time-unit">시간</small>${a.week_minutes%60}<small>분</small></div><div class="hours-limit">알림 기준 ${duration(a.limit_minutes)}${a.provisional?' · 근무 중 잠정 합계':''}</div><div class="progress-track"><span style="width:${Math.min(100,a.week_minutes/a.limit_minutes*100)}%"></span></div><p class="weekly-note">${icon('shield')}${a.over_limit?'설정한 기준을 넘었습니다. 기록을 확인해주세요.':`남은 기준 시간 ${duration(a.remaining_minutes)}`}</p></section>`;
}

function alertList() {
  return data.alerts.length ? data.alerts.map(alert =>
    `<button class="notice-item notice-button" data-action="navigate-target" data-id="${esc(alert.target)}"><span class="notice-dot amber"></span><div><strong>${esc(alert.title)}</strong><p>${esc(alert.detail)}</p></div>${icon('chevron')}</button>`
  ).join('') : empty('현재 확인할 항목이 없습니다.');
}

function homeView() {
  const a = data.attendance;
  const active = a.active;
  const resting = active?.breaks.at(-1)?.end === null;
  return `${header('YOUR DAILY FLOW','오늘도, 차곡차곡.','일과 물품, 기록을 한 흐름으로 연결하세요.',`<span class="date-chip">${icon('calendar')}${esc(data.today)}</span>`)}<div class="home-layout"><section class="day-panel"><div class="day-panel-top"><span class="eyebrow">${active?'WORK IN PROGRESS':'A FRESH START'}</span><span class="state-pill"><span class="node-dot"></span>${active?(resting?'휴게 중':'근무 중'):'업무 시작 전'}</span></div><div><h2>${active?'지금의 일을<br><em>차곡차곡 기록하세요.</em>':'오늘의 일을<br><em>가볍게 시작하세요.</em>'}</h2><p class="day-panel-caption">${active?`${esc(localTime(active.start))} 출근`:'출근을 기록하고 오늘 챙길 일을 확인하세요.'}</p></div><div class="day-panel-actions">${button(active?'finish':'start',active?'퇴근하기':'출근하기','','button-lime')}${active?button(resting?'break-end':'break-start',resting?'업무 재개':'휴게 시작','','button-quiet'):''}</div></section>${weeklyCard()}<section class="card today-tasks"><div class="card-heading"><h2>오늘의 할 일 <span class="counter">${data.today_tasks.length}</span></h2>${button('new-task','업무 추가')}</div>${data.today_tasks.length?data.today_tasks.map(taskRow).join(''):empty('오늘 예정된 미완료 업무가 없습니다.')}</section><section class="card attention-card"><div class="card-heading"><h2>한번 확인해주세요 <span class="counter">${data.alerts.length}</span></h2>${icon('bell')}</div>${alertList()}</section></div>${commandBox()}`;
}

function tasksView() {
  const tasks = data.tasks.filter(task => matchesTaskFilters(task) && (state.taskTab === 'all' ? task.status !== 'archived' :
    state.taskTab === 'archived' ? task.status === 'archived' : state.taskTab === 'done' ? task
    .status === 'done' : !['done', 'archived'].includes(task
      .status)));
  const categories = [...new Set(data.tasks.map(task => task.category || ''))];
  if (state.taskCategory && !categories.includes(state.taskCategory.slice(9))) categories.push(state.taskCategory.slice(9));
  categories.sort((a, b) => a.localeCompare(b, 'ko'));
  const logs = data.logs.filter(log => matchesTaskFilters(data.tasks.find(task => task.id === log.task_id)));
  return `${header('TASKS & PLANS','업무와 소요시간','상태를 옮겨 진행을 정리하고, 실제 소요시간을 기록하세요.')}
    <div class="toolbar task-toolbar"><div class="tabs" aria-label="업무 상태 필터">${[['all','전체'],['todo','진행'],['done','완료'],['archived','보관']].map(([id,label])=>`<button data-task-tab="${id}" class="${state.taskTab===id?'active':''}" aria-pressed="${state.taskTab===id}">${label}</button>`).join('')}</div>${button('new-task','＋ 업무 추가','','button-primary')}</div>
    <div class="toolbar task-controls">${select('분류','task-category',[['','모든 분류'],...categories.map(category=>[`category:${category}`,category||'미분류'])],state.taskCategory)}${taskFilterControls()}<div class="tabs view-tabs" aria-label="업무 보기 모드">${[['kanban','칸반'],['list','리스트']].map(([mode,title])=>`<button data-task-mode="${mode}" class="${state.taskMode===mode?'active':''}" aria-pressed="${state.taskMode===mode}">${title}</button>`).join('')}</div><span class="subtle-label">${tasks.length}개 업무</span></div>
    ${state.taskMode==='kanban'?kanbanBoard(tasks):`<section class="card wide-card">${tasks.length?tasks.map(taskRow).join(''):empty('조건에 맞는 업무가 없습니다.')}</section>`}
    <section class="card wide-card"><div class="card-heading"><h2>오늘 입력한 업무 기록${state.taskCategory||state.taskPriority||state.taskDate?' · 선택한 조건':''}</h2><span>${duration(logs.reduce((sum,row)=>sum+row.minutes,0))}</span></div>${logs.length?logs.map(log=>`<div class="timeline-item"><span>${log.minutes}분</span><div><strong>${esc(log.title)}</strong><small>${esc(log.note)}</small></div>${button('edit-log','정정',log.id)}</div>`).join(''):empty('조건에 맞는 시간 기록이 없습니다.')}</section>${commandBox()}`;
}

function matchesCategory(task) {
  return !state.taskCategory || Boolean(task && `category:${task.category || ''}` === state.taskCategory);
}

function matchesTaskFilters(task) {
  if (!matchesCategory(task)) return false;
  if (state.taskPriority && task?.priority !== state.taskPriority) return false;
  if (!state.taskDate) return true;
  const due = task?.due || '';
  if (state.taskDate === 'undated') return !due;
  if (!due) return false;
  if (state.taskDate === 'today') return due === data.today;
  if (state.taskDate === 'overdue') return due < data.today;
  if (state.taskDate === 'week') {
    const monday = new Date(`${data.today}T00:00:00Z`);
    monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
    const sunday = new Date(monday);
    sunday.setUTCDate(sunday.getUTCDate() + 6);
    return due >= monday.toISOString().slice(0,10) && due <= sunday.toISOString().slice(0,10);
  }
  return (!state.taskDateFrom || due >= state.taskDateFrom) && (!state.taskDateTo || due <= state.taskDateTo);
}

function taskFilterControls() {
  return `${select('우선순위','task-priority',[['','모든 우선순위'],['P1','P1 · 높음'],['P2','P2 · 보통'],['P3','P3 · 낮음']],state.taskPriority)}${select('예정일','task-date',[['','모든 날짜'],['today','오늘'],['week','이번 주 (월~일)'],['overdue','오늘 이전'],['undated','예정일 미정'],['range','기간 지정']],state.taskDate)}${state.taskDate==='range'?`${field('예정일 시작','task-date-from',state.taskDateFrom,'date',state.taskDateTo?`max="${esc(state.taskDateTo)}"`:'')}${field('예정일 종료','task-date-to',state.taskDateTo,'date',state.taskDateFrom?`min="${esc(state.taskDateFrom)}"`:'')}`:''}`;
}

function kanbanCard(task) {
  return `<article class="kanban-card" data-priority="${esc(task.priority)}" draggable="true" data-task-card="${esc(task.id)}" aria-label="${esc(task.title)}">
    <div class="kanban-card-top"><span class="tag priority-tag" data-priority="${esc(task.priority)}">${esc(task.priority)}</span><span>${esc(task.category || '미분류')}</span></div>
    <h3>${esc(task.title)} ${taskNewBadge(task)}</h3>
    <div class="kanban-actions">${task.status!=='archived'?button('archive-task','보관',task.id):''}${button('log-task','기록',task.id)}${button('edit-task','수정',task.id)}${button('task-detail','내용',task.id)}</div></article>`;
}

function showTaskDetail(id) {
  const task = data.tasks.find(task => task.id === id);
  if (!task) throw new Error('업무를 찾을 수 없습니다.');
  const minutes = data.logs.filter(log => log.task_id === id).reduce((sum, log) => sum + log.minutes, 0);
  showDialog(task.title,
    `<div class="task-preview-meta"><span class="tag priority-tag" data-priority="${esc(task.priority)}">${esc(task.priority)}</span><span>${esc(task.category || '미분류')}</span><span>${esc(labels[task.status])}</span></div><h3>메모</h3><div class="task-preview-detail">${taskDetailLines(task.detail)||'<p class="subtle-label">메모가 없습니다.</p>'}</div><dl class="task-preview-facts"><div><dt>예정일</dt><dd>${esc(task.due || '미정')}</dd></div><div><dt>예상 소요시간</dt><dd>${task.estimated_minutes == null ? '미입력' : `${esc(task.estimated_minutes)}분`}</dd></div><div><dt>진행도</dt><dd>${esc(task.progress ?? (task.status==='done'?100:0))}%</dd></div><div><dt>오늘 기록</dt><dd>${duration(minutes)}</dd></div></dl>${button('close','닫기')}`);
}

function kanbanBoard(tasks) {
  const statuses = state.taskTab === 'archived' ? ['todo','in_progress','done','archived'] : ['todo','in_progress','done'];
  return `<p class="subtle-label">카드를 다른 열로 드래그해 이동하세요. 터치·키보드에서는 수정 버튼을 사용하세요. 소요시간은 별도로 기록합니다.</p><div class="kanban-board" aria-label="업무 칸반 보드">${statuses.map(status=>{
    const cards = tasks.filter(task=>task.status===status);
    return `<section class="kanban-column" data-drop-status="${status}" aria-label="${labels[status]}"><div class="kanban-heading"><h2>${labels[status]}</h2><span class="counter">${cards.length}</span></div><div class="kanban-cards">${cards.map(kanbanCard).join('')||'<p class="kanban-empty">이곳으로 업무를 옮기세요</p>'}</div></section>`;
  }).join('')}</div>`;
}

async function moveTask(id, status) {
  const task = data?.tasks.find(task => task.id === id);
  if (!task || !['todo','in_progress','done','archived'].includes(status) || task.status === status) return;
  try {
    await run('tasks.save', {id, status});
    render();
    toast(`${labels[status]} 상태로 저장했습니다.`);
  } catch (error) {
    render();
    toast(error.message || '상태를 저장하지 못했습니다. 다시 시도해주세요.');
  }
}

document.addEventListener('dragstart', event => {
  const card = event.target.closest('[data-task-card]');
  if (!card) return;
  if (state.busy || event.target.closest('button,select,input,a')) { event.preventDefault(); return; }
  state.draggedTask = card.dataset.taskCard;
  event.dataTransfer.setData('text/plain', state.draggedTask);
  event.dataTransfer.effectAllowed = 'move';
  card.classList.add('dragging');
});
document.addEventListener('dragover', event => {
  const column = event.target.closest('[data-drop-status]');
  if (!column || !state.draggedTask || state.busy) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  document.querySelectorAll('.kanban-column.drop-target').forEach(node => node.classList.remove('drop-target'));
  column.classList.add('drop-target');
});
function clearTaskDrag() {
  state.draggedTask = '';
  document.querySelectorAll('.dragging,.drop-target').forEach(node => node.classList.remove('dragging','drop-target'));
}
document.addEventListener('dragend', clearTaskDrag);
document.addEventListener('drop', event => {
  const column = event.target.closest('[data-drop-status]');
  if (!column || !state.draggedTask) return;
  event.preventDefault();
  const id = state.draggedTask;
  clearTaskDrag();
  void moveTask(id, column.dataset.dropStatus);
});

function purchasesView() {
  return `<div class="material-stats"><section class="card stat-card"><span>진행 중인 주문</span><div class="stat-number">${data.orders.filter(o=>!['received','cancelled'].includes(o.status)).length}<small>건</small></div></section><section class="card stat-card"><span>예정일 확인</span><div class="stat-number">${data.orders.filter(o=>!['received','cancelled'].includes(o.status)&&o.eta&&o.eta<=data.today).length}<small>건</small></div></section><section class="card stat-card"><span>증빙 수집 대기</span><div class="stat-number">${data.orders.filter(o=>o.status!=='cancelled'&&(!o.statement_ref||!o.receipt_ref)).length}<small>건</small></div></section></div><section class="card wide-card"><div class="card-heading"><h2>구매 내역</h2><span class="subtle-label">판매처 결제 후 수동 등록</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>물품 · 메모</th><th>판매처 · 금액</th><th>도착 예정</th><th>상태</th><th></th></tr></thead><tbody>${data.orders.map(order=>`<tr><td><strong>${esc(order.lines.map(line=>line.name).join(', '))}</strong><div class="task-detail">${esc(order.memo)}</div></td><td>${esc(order.supplier)}<div class="task-detail">${money(order.amount)}</div></td><td>${esc(order.eta||'미정')}</td><td><span class="table-status ${order.status==='received'?'green':'amber'}">${esc(labels[order.status])}</span><div class="task-detail">명세서 ${order.statement_ref?'✓':'대기'} · 전표 ${order.receipt_ref?'✓':'대기'}</div></td><td>${button('order-detail','상세',order.id)}</td></tr>`).join('')}</tbody></table></div>${!data.orders.length?empty('구매한 물품을 등록해 배송과 증빙을 관리하세요.'):''}</section>`;
}

function stockView() {
  return `<div class="toolbar">${button('new-item','＋ 품목 등록')}${button('move-stock','입출고 기록')}${button('new-bom','BOM 버전 등록')}${button('assemble','BOM 조립','','button-primary')}</div><section class="card wide-card"><div class="card-heading"><h2>재고</h2><span>${data.items.length}종</span></div><div class="table-wrap"><table class="data-table"><thead><tr><th>품목 · 품번</th><th>남은 수량</th><th>보관 위치</th><th>최소 수량</th><th></th></tr></thead><tbody>${data.items.map(item=>`<tr><td><strong>${esc(item.name)}</strong><div class="task-detail">${esc(item.part_number)} · ${esc(item.note)}</div></td><td><span class="table-status ${item.quantity<item.minimum?'amber':'green'}">${item.quantity} ${esc(item.unit)}</span></td><td>${esc(item.location||'미지정')}</td><td>${item.minimum}</td><td>${button('edit-item','수정',item.id)} ${button('adjust-stock','실사',item.id)}</td></tr>`).join('')}</tbody></table></div>${!data.items.length?empty('품목을 등록한 뒤 입고 수량을 기록하세요.'):''}</section><section class="card wide-card"><div class="card-heading"><h2>최근 입출고</h2><span>원장 기준</span></div>${data.inventory.movements.slice(-12).reverse().map(move=>`<div class="timeline-item"><span>${move.delta>0?'+':''}${move.delta}</span><div><strong>${esc(data.items.find(i=>i.id===move.item_id)?.name||'품목')}</strong><small>${esc(move.reason)} · ${esc(localTime(move.at))}</small></div></div>`).join('')||empty('입출고 기록이 없습니다.')}</section><section class="card wide-card"><div class="card-heading"><h2>조립 이력</h2></div>${data.inventory.assemblies.slice(-8).reverse().map(row=>`<div class="timeline-item"><span>${row.quantity}대</span><div><strong>${esc(row.bom.name)} · ${esc(row.bom.version)}</strong><small>${esc(row.note)} · ${esc(localTime(row.at))}</small></div></div>`).join('')||empty('BOM 조립 이력이 없습니다.')}</section>`;
}

function materialsView() {
  return `${header('PURCHASES & INVENTORY','물품 관리','구매부터 사용까지, 물품의 흐름을 기록하세요.')}<div class="toolbar"><div class="tabs"><button data-material="purchases" class="${state.materialTab==='purchases'?'active':''}">구매</button><button data-material="stock" class="${state.materialTab==='stock'?'active':''}">재고</button></div>${state.materialTab==='purchases'?button('new-order','＋ 구매 등록','','button-primary'):''}</div>${state.materialTab==='stock'?stockView():purchasesView()}`;
}

function attendanceChart(attendance) {
  const rows = attendance.daily.map(row => ({...row, breakMinutes: row.break_minutes ?? 0}));
  const scale = Math.max(720, ...rows.map(row => row.minutes + row.breakMinutes));
  const compactTime = minutes => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
  const days = ['월','화','수','목','금','토','일'];
  return `<section class="card attendance-chart"><div class="card-heading"><h2>오늘의 근무</h2>
    <div class="attendance-chart-today"><span>근무 ${duration(attendance.today_minutes)}</span>
      <span>휴게 ${duration(attendance.today_break_minutes ?? 0)}</span></div></div>
    <ul class="attendance-chart-legend" aria-label="그래프 범례"><li>근무</li><li>휴게</li></ul>
    <ul class="week-bars" aria-label="요일별 근무시간과 휴게시간">
      ${rows.map((row, index) => {
        const label = `${row.date} ${days[index]}요일 · 근무 ${duration(row.minutes)} · 휴게 ${duration(row.breakMinutes)}`;
        return `<li class="week-bar ${row.date === data.today ? 'current' : ''}" aria-label="${esc(label)}" title="${esc(label)}">
          <div class="week-plot" aria-hidden="true">
            <span class="week-rest-bar" style="height:${row.breakMinutes / scale * 100}%"></span>
            <span class="week-work-bar" style="height:${row.minutes / scale * 100}%"></span>
          </div>
          <div class="week-bar-values" aria-hidden="true">
            <strong>${days[index]}</strong><span>${compactTime(row.minutes)}</span><span>${compactTime(row.breakMinutes)}</span>
          </div>
        </li>`;
      }).join('')}
    </ul>
    <div class="row-actions">${button('manual-time','근무 수동 입력')}${button('attendance-history','변경 이력')}${button('payroll','급여 대조')}</div>
  </section>`;
}

function timeView() {
  const a = data.attendance;
  return `<div class="records-grid">${weeklyCard()}${attendanceChart(a)}</div><section class="card wide-card"><div class="card-heading"><h2>출퇴근 기록</h2><span class="subtle-label">${data.attendance_rules?.enabled?'설정한 제외 구간과 직접 입력한 휴게를 합쳐 차감':'휴게는 명시적으로 입력한 구간만 차감'}</span></div>${data.sessions.map(session=>`<div class="timeline-item"><div><strong>${esc(localTime(session.start))} → ${session.end?esc(localTime(session.end)):'근무 중'}</strong><small>${session.source==='manual'?'수동 입력':'출퇴근 기록'} · ${session.overtime?'야근':'일반'} · 휴게 ${session.breaks.length}구간 · 정정 ${session.corrections.length}회</small></div><div class="row-actions">${button('toggle-overtime',session.overtime?'야근 해제':'야근 지정',session.id)}${button('correct-time','정정',session.id)}</div></div>`).join('')||empty('출근을 기록하면 이곳에 표시됩니다.')}</section><section class="card wide-card"><div class="card-heading"><h2>급여 입금 대조</h2>${button('payroll','월별 입력')}</div>${data.payroll.map(row=>`<div class="timeline-item"><span>${esc(row.month)}</span><div><strong>예상 ${money(row.expected_net)} / 입금 ${row.received_net===null?'미확인':money(row.received_net)}</strong><small>${row.difference===null?'입금 확인 대기':`차이 ${money(row.difference)}`} · ${esc(row.note)}</small></div>${button('payroll','수정',row.month)}</div>`).join('')||empty('예상 실수령액과 실제 입금액을 직접 입력해 비교하세요.')}</section>`;
}

function reportView() {
  if (!currentReport && !reportDirty) {
    const report = data.reports.find(r => r.date === data.today);
    window.WhoiamReport.load(report || {
      date: data.today,
      daily: [],
      planned: [],
      note: ''
    });
    currentReport = report?.id || '';
  }
  return `<div class="toolbar"><div class="row-actions">${select('저장된 보고서','saved-report',[['','새 보고서'],...data.reports.map(r=>[r.id,r.date])],currentReport)}${button('generate-report','업무 로그로 초안 생성')}</div>${button('save-report','보고서 저장','','button-primary')}</div>${window.WhoiamReport.render()}`;
}

function recordsView() {
  const tabs = [['time', '근무'], ['calendar', '월간 달력'], ['report', '일일 보고'], ['weekly', '주간 미팅']];
  const views = {time: timeView, calendar: calendarView, report: reportView, weekly: weeklyMeetingView};
  return `${header('TIME & DAILY LOG','나의 기록','근무시간과 직접 기록한 업무 소요시간을 구분합니다.')}
    <div class="toolbar"><div class="tabs">${tabs.map(([id, label]) =>
      `<button data-record="${id}" aria-pressed="${state.recordTab === id}" class="${state.recordTab === id ? 'active' : ''}">${label}</button>`
    ).join('')}</div></div>${views[state.recordTab]()}`;
}

function adjacentMonth(month, offset) {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
}

const calendarWorkBands = [
  {upTo: 0, color: 'none', label: '0시간'},
  {upTo: 359, color: 'light-green', label: '6시간 미만'},
  {upTo: 419, color: 'green', label: '6시간 이상 · 7시간 미만'},
  {upTo: 480, color: 'blue', label: '7~8시간'},
  {upTo: 599, color: 'orange', label: '8시간 초과 · 10시간 미만'},
  {upTo: Infinity, color: 'red', label: '10시간 이상'}
];

function calendarDayView(row) {
  const tasks = new Map(row.logs.map(log => [log.task_id, log.title]));
  const hours = Math.floor(row.work_minutes / 60);
  const minutes = row.work_minutes % 60;
  const time = [hours ? `${hours}시간` : '', minutes ? `${minutes}분` : ''].filter(Boolean).join(' ');
  const work = time || (row.provisional ? '0분' : '');
  const {color} = calendarWorkBands.find(band => row.work_minutes <= band.upTo);
  const details = [row.date, tasks.size ? `업무 ${tasks.size}건` : '', work ? `근무 ${work}` : '', row.provisional ? '잠정' : ''];
  return `<button type="button" class="calendar-day" data-calendar-date="${esc(row.date)}" data-work-color="${color}"
    aria-label="${esc(details.filter(Boolean).join(' · '))}"
    aria-pressed="${row.date === calendar.selected}" ${row.date === data.today ? 'aria-current="date"' : ''}>
    <span class="calendar-day-number">${Number(row.date.slice(-2))}</span>
    ${work ? `<span class="calendar-work">${work}${row.provisional ? '*' : ''}</span>` : ''}
    ${tasks.size ? `<span class="calendar-task-count">업무 ${tasks.size}건</span>
      <span class="calendar-task-title">${esc(tasks.values().next().value)}</span>` : ''}
  </button>`;
}

function calendarView() {
  const month = calendar.month || data.today.slice(0, 7);
  const [year, number] = month.split('-').map(Number);
  const summary = calendar.result;
  const selected = summary?.days.find(row => row.date === calendar.selected);
  return `<div class="calendar-layout"><section class="card wide-card calendar-card" aria-labelledby="calendar-title">
    <div class="calendar-heading">
      <h2 id="calendar-title">${year}년 ${number}월</h2>
      <div class="row-actions">
        <button type="button" class="button button-outline" data-calendar-move="-1" ${month === '0001-01' ? 'disabled' : ''}>이전 달</button>
        <button type="button" class="button button-outline" data-calendar-move="0">이번 달</button>
        <button type="button" class="button button-outline" data-calendar-move="1" ${month === '9999-11' ? 'disabled' : ''}>다음 달</button>
      </div>
    </div>
    ${calendar.error ? `<p class="form-error" role="alert">${esc(calendar.error)}</p>${button('calendar-retry','다시 조회')}` : ''}
    ${summary ? `<p class="calendar-summary">이달 근무 <strong>${duration(summary.work_minutes)}</strong>
      ${summary.days.some(row => row.provisional) ? '<small>* 진행 중인 근무를 포함한 잠정 시간</small>' : ''}</p>
      <ul class="calendar-legend" aria-label="하루 근무시간 범례">${calendarWorkBands.map(({color, label}) =>
        `<li data-work-color="${color}"><span aria-hidden="true"></span>${label}</li>`
      ).join('')}</ul>
      <div class="calendar-grid">
        ${['월','화','수','목','금','토','일'].map(day => `<span class="calendar-weekday">${day}</span>`).join('')}
        ${'<span class="calendar-blank" aria-hidden="true"></span>'.repeat(summary.first_weekday)}
        ${summary.days.map(calendarDayView).join('')}
      </div>` : calendar.error ? '' : '<p class="empty-hint" role="status">달력을 불러오고 있습니다.</p>'}
  </section>
  ${selected ? `<section class="card wide-card calendar-detail" aria-labelledby="calendar-date-title">
    <div class="card-heading"><h2 id="calendar-date-title">${esc(selected.date)} 기록</h2>
      <span>근무 ${duration(selected.work_minutes)}${selected.provisional ? ' · 잠정' : ''}</span></div>
    ${selected.logs.length ? `<ul>${selected.logs.map(log => `<li>
      <strong>${esc(log.title)}</strong>
      <small>${esc(labels[log.status])} · 업무 소요시간 ${duration(log.minutes)}</small>
      ${log.note ? `<p>${esc(log.note)}</p>` : ''}
    </li>`).join('')}</ul>` : empty('기록된 업무가 없습니다.')}
  </section>` : ''}</div>`;
}

async function loadCalendar(month, selected, focus = '') {
  if (!data || connection.locked) return;
  const today = data.today;
  const request = {month, selected: selected || (today.startsWith(month) ? today : `${month}-01`)};
  const alreadyOpen = Boolean(calendar.month);
  calendar = request;
  if (alreadyOpen) render();
  if (focus) document.querySelector(focus)?.focus({preventScroll: true});
  try {
    request.result = await api(`calendar?month=${encodeURIComponent(month)}`);
  } catch (error) {
    request.error = error.message;
  }
  if (calendar !== request || state.page !== 'records' || state.recordTab !== 'calendar') return;
  const restoreFocus = focus && document.activeElement?.matches(focus);
  render();
  if (restoreFocus) document.querySelector(focus)?.focus({preventScroll: true});
}

function weeklyMeetingView() {
  const draft = weekly.draft;
  const saved = data.weekly_meetings || [];
  return `<fieldset id="weekly-controls" class="weekly-controls" ${weekly.pending ? 'disabled' : ''}>
    <section class="card wide-card">
      <div class="card-heading"><h2>주간 미팅 발표자료 초안</h2></div>
      <form data-form="weekly-preview">
        <div class="weekly-period">
          ${field('시작일', 'weekly-start', weekly.start ?? data.attendance.week_start, 'date', 'required')}
          ${field('종료일', 'weekly-end', weekly.end ?? data.today, 'date', 'required')}
          <button class="button button-primary" type="submit">업무 로그로 초안 생성</button>
        </div>
        <p class="form-error" role="alert"></p>
      </form>
      ${saved.length ? select('저장된 발표 초안', 'saved-weekly', [
        ['', '선택'], ...saved.map((row, index) => [
          row.id, `${row.start_date} ~ ${row.end_date} · 초안 ${saved.length - index}`
        ])
      ], draft?.id) : ''}
      ${draft && !draft.sources.length ? '<p class="empty-hint" role="status">선택한 기간에 업무 로그가 없습니다.</p>' : ''}
    </section>
    ${draft?.sources.length ? `<section class="card wide-card">
      <div class="card-heading"><h2>발표 초안 편집</h2><span>${esc(draft.start_date)} ~ ${esc(draft.end_date)}</span></div>
      <form data-form="weekly-save">
        <label class="entry-field">발표 내용<textarea name="weekly-body" rows="16" required>
${esc(draft.body)}</textarea></label>
        <p class="form-error" role="alert"></p>
        <button class="button button-primary" type="submit">발표 초안 저장</button>
      </form>
      <details class="weekly-sources" ${weekly.sourcesOpen ? 'open' : ''}>
        <summary>원본 업무 로그 ${draft.sources.length}건</summary>
        <ul>${draft.sources.map(log => `<li>
          <strong>${esc(log.date)} · ${esc(log.title)}</strong>
          <small>${esc(labels[log.status])} · ${duration(log.minutes)} · 우선순위 ${esc(log.priority ?? '미기록')} · 진행도 ${log.progress == null ? '미기록' : `${esc(log.progress)}%`}</small>
          ${log.note ? `<p>${esc(log.note)}</p>` : ''}
          <small>로그 ID ${esc(log.id)}</small>
        </li>`).join('')}</ul>
      </details>
    </section>` : ''}
  </fieldset>`;
}

function setWeeklyPending(pending) {
  weekly.pending = pending;
  const controls = document.getElementById('weekly-controls');
  if (controls) controls.disabled = pending;
}

async function loadWeeklyMeeting(path) {
  if (weekly.pending || (weekly.dirty && !confirm('저장하지 않은 발표 초안을 바꿀까요?'))) return;
  const editor = weekly;
  setWeeklyPending(true);
  try {
    const draft = await api(path);
    if (weekly !== editor || connection.locked) return;
    weekly.draft = draft;
    weekly.dirty = !draft.id && Boolean(draft.body);
    weekly.sourcesOpen = false;
    weekly.start = draft.start_date;
    weekly.end = draft.end_date;
    setWeeklyPending(false);
    render();
    document.querySelector('[name="weekly-body"]')?.focus({preventScroll: true});
  } finally {
    if (weekly === editor) setWeeklyPending(false);
  }
}

async function saveWeeklyMeeting(body) {
  if (weekly.pending) return;
  const editor = weekly;
  const draft = editor.draft;
  const reference = draft.id ? {id: draft.id} : {
    start_date: draft.start_date,
    end_date: draft.end_date,
    source_ids: draft.sources.map(log => log.id)
  };
  setWeeklyPending(true);
  try {
    const saved = await run('reporting.weekly_save', {...reference, body});
    if (weekly !== editor || connection.locked) return;
    draft.id = saved.id;
    draft.body = body;
    editor.dirty = false;
    setWeeklyPending(false);
    render();
    toast('발표 초안을 암호화 저장했습니다.');
  } finally {
    if (weekly === editor) setWeeklyPending(false);
  }
}

const vaultKinds = {credential:'로그인 정보','payment-method':'결제수단 참조',person:'개인정보'};

function vaultView() {
  return `<section class="card wide-card"><div class="card-heading"><h2>보관함 목록</h2><span class="subtle-label">보기는 최대 30초</span></div><div class="vault-filters">${field('별칭 · 카드 끝 네 자리 검색','vault-query',state.vaultQuery,'search','autocomplete="off" maxlength="100"')}${select('유형','vault-kind',[['','전체 유형'],...Object.entries(vaultKinds)],state.vaultKind)}</div><div id="vault-results">${vaultResults()}</div></section>`;
}

function vaultResults() {
  const query = state.vaultQuery.trim().toLocaleLowerCase();
  const entries = data.vault.filter(entry => (!state.vaultKind || entry.kind === state.vaultKind) &&
    `${entry.alias} ${entry.hint}`.toLocaleLowerCase().includes(query))
    .sort((a,b) => a.alias.localeCompare(b.alias,'ko') || a.id.localeCompare(b.id));
  const pages = Math.max(1,Math.ceil(entries.length / 10));
  state.vaultPage = Math.max(0,Math.min(state.vaultPage,pages-1));
  const rows = entries.slice(state.vaultPage*10,state.vaultPage*10+10);
  return `<div class="vault-list">${rows.map(entry=>`<div class="vault-row"><div><strong>${esc(entry.alias)}</strong><small>${esc(vaultKinds[entry.kind] || entry.kind)} · ${esc(entry.hint)}</small></div><div class="row-actions">${button('reveal-secret','보기',entry.id)}${button('delete-secret','삭제',entry.id)}</div></div>`).join('')||empty('조건에 맞는 항목이 없습니다.')}</div><div class="vault-pagination"><span>${entries.length}건 / 전체 ${data.vault.length}건 · ${state.vaultPage+1}/${pages}쪽</span><div class="row-actions"><button class="button button-outline" data-action="vault-prev" ${state.vaultPage===0?'disabled':''}>이전</button><button class="button button-outline" data-action="vault-next" ${state.vaultPage>=pages-1?'disabled':''}>다음</button></div></div>`;
}

document.addEventListener('input', event => {
  if (event.target.name !== 'vault-query') return;
  state.vaultQuery = event.target.value;
  state.vaultPage = 0;
  document.getElementById('vault-results').innerHTML = vaultResults();
});
document.addEventListener('change', event => {
  if (event.target.name !== 'vault-kind') return;
  state.vaultKind = event.target.value;
  state.vaultPage = 0;
  document.getElementById('vault-results').innerHTML = vaultResults();
});

function attendanceRulesSettings() {
  const rules = data.attendance_rules || {};
  const toggle = (label,key,fallback=true) => select(label,key,[['true','적용'],['false','적용 안 함']],String(rules[key] ?? fallback));
  const clock = (label,key,fallback) => field(label,key,rules[key] || fallback,'text','required inputmode="numeric" pattern="([01][0-9]|2[0-3]):[0-5][0-9]" maxlength="5" placeholder="HH:MM"');
  return `<section class="card wide-card"><div class="card-heading"><h2>근무시간 기록 기본설정</h2></div><form data-form="attendance-rules"><p class="subtle-label">출퇴근 원본 시각은 보존하고 합계에서만 제외합니다. 저장하면 기존 출퇴근 기록의 일·주간 합계와 새로 생성하는 보고서의 근무시간에도 적용합니다. 이미 저장한 보고서는 자동 변경하지 않습니다.</p>${toggle('산정 규칙 사용','enabled',false)}<div class="attendance-rule-grid"><fieldset><legend>이른 출근</legend>${toggle('기준 시각 이전 제외','early_enabled')}${clock('근무 인정 시작 (24시간제)','earliest_start','08:00')}</fieldset><fieldset><legend>고정 휴게</legend>${toggle('고정 휴게 제외','lunch_enabled')}${clock('휴게 시작','lunch_start','12:00')}${clock('휴게 종료','lunch_end','13:00')}</fieldset><fieldset><legend>퇴근 준비</legend>${toggle('퇴근 준비시간 제외','preparation_enabled')}${clock('준비 시작','preparation_start','17:00')}${clock('준비 종료','preparation_end','17:30')}<p class="subtle-label">야근으로 지정한 기록에서는 이 구간을 근무시간으로 인정합니다. 직접 기록한 휴게는 계속 차감합니다.</p></fieldset></div><p class="subtle-label">고정 제외와 수동 휴게가 겹쳐도 한 번만 차감합니다. 기본은 규칙 미적용입니다.</p><div class="row-actions">${button('attendance-rules-preset','사내 기준 채우기')}<button class="button button-primary" type="submit">근무 기본설정 저장</button></div></form></section>`;
}

function updateMarkup() {
  const update = connection.updates || {};
  const labels = {unchecked:'아직 확인하지 않았습니다.', checking:'최신 릴리스 확인 중…', error:'최신 릴리스를 확인하지 못했습니다. 연결 상태를 확인하고 다시 시도하세요.', no_release:'공개된 정식 릴리스가 없습니다.'};
  let message = labels[update.status || 'unchecked'] || (update.available ? `새 버전 v${update.latest_version}이 있습니다.` : `최신 릴리스 v${update.latest_version} 기준으로 업데이트가 필요하지 않습니다.`);
  if (update.status === 'error' && update.latest_version) message += ` 마지막 확인 버전 v${update.latest_version}`;
  const safeURL = typeof update.release_url === 'string' && /^https:\/\/github\.com\/fepick\/whoiam\/releases\/tag\/v?\d+\.\d+(?:\.\d+)?$/.test(update.release_url);
  return `<span role="status">${esc(message)}</span>${safeURL ? ` <a href="${esc(update.release_url)}" target="_blank" rel="noopener noreferrer">릴리스 보기</a>` : ''}`;
}

function updateNotice() {
  const notice = document.getElementById('update-notice');
  if (notice) notice.innerHTML = connection.updates?.available ? updateMarkup() : '';
  const details = document.getElementById('update-details');
  if (details) details.innerHTML = updateMarkup();
}

function updateSettings() {
  return `<section class="card wide-card"><div class="card-heading"><h2>업데이트</h2><span>현재 v${esc(connection.version || '0.05.1')}</span></div><div id="update-details">${updateMarkup()}</div><p class="subtle-label">${connection.updates?.checked_at ? `마지막 성공 확인 ${esc(localTime(connection.updates.checked_at))} · ` : ''}운영 모드는 앱 접속 시와 이후 하루 간격으로 GitHub 정식 릴리스를 확인합니다.</p>${button('check-updates','업데이트 확인')}</section>`;
}

function settingsView() {
  return `${header('PREFERENCES','작업 공간 설정','근무 기준과 로컬 보관함을 관리하세요.')}<div class="settings-grid"><section class="card"><div class="card-heading"><h2>기본 설정</h2></div><form data-form="settings">${field('주간 근무 알림 기준 (시간)','weekly_hours',data.settings.weekly_limit/60,'number','min="1" max="168" step="0.5" required')}${field('자동 잠금 대기 시간 (분)','idle_minutes',data.settings.idle_minutes ?? 15,'number','min="1" max="240" step="1" required')}<p class="subtle-label">1~240분 · 기본 15분 · 조회 자동 갱신은 대기 시간을 연장하지 않습니다.</p>${select('화면 알림','notifications',[['true','켜짐'],['false','꺼짐']],String(data.settings.notifications))}<p class="subtle-label">시간대 Asia/Seoul · 월요일부터 일요일까지 합산</p><button class="button button-primary" type="submit">설정 저장</button></form></section><section class="card vault-card"><span class="vault-icon">${icon('lock')}</span><span class="eyebrow">LOCAL & ENCRYPTED</span><h2>민감정보 보관함</h2><p>${connection.demo?'가상 데이터 · 서버 종료 시 삭제':'OS 키 저장소와 분리된 인증 암호화 저장'}</p><div class="row-actions">${button('new-secret','정보 등록')}${button('lock','작업 공간 잠금')}</div></section></div>${attendanceRulesSettings()}${vaultView()}${personalSettings()}${updateSettings()}`;
}

function personalSettings() {
  const backup = connection.backup || {};
  const profileLabel = {
    production: '운영',
    development: '개발',
    test: '테스트',
    demo: '임시 데모'
  } [connection.profile] || '로컬';
  return `<section class="card wide-card"><div class="card-heading"><h2>개인 실사용 관리</h2><span class="tag">${profileLabel} 프로필</span></div><p class="subtle-label">${connection.demo?'임시 데모에서는 운영 파일과 키를 사용하지 않습니다.':'운영 데이터와 OS 키는 실행 프로필별로 분리됩니다.'}</p><div class="setting-row"><div><strong>암호화 백업</strong><p>${backup.error?'최근 백업에 실패했습니다. 저장 공간과 폴더 권한을 확인해주세요.':backup.last_created?`최근 백업 ${esc(localTime(backup.last_created))}`:'저장소를 해제하면 최초 백업을 만듭니다.'}</p></div><span>변경 후 최대 약 5분</span></div><p class="subtle-label">잠금·종료 전 변경분도 백업합니다. 최근 자동 백업 30개를 보관하며 수동·복원 전 백업은 자동 삭제하지 않습니다.</p><div class="row-actions">${backup.available?button('backup-now','지금 백업')+button('backup-list','백업·복원'):''}${!connection.demo&&['production','development'].includes(connection.profile)?button('startup-settings','로그인 자동 실행'):''}${button('shutdown','앱 종료')}</div><p class="subtle-label" style="margin-top:16px">다른 PC에서 복구하려면 별도 복구 파일과 복구 암호도 필요합니다. 복구 파일은 앱을 종료한 뒤 관리 CLI로 생성합니다.</p></section>`;
}
let backupRevision = 0;
async function personalAction(action, id) {
  if (action === 'check-updates') {
    connection.updates = await api('updates/check', {});
    updateNotice();
    for (let attempt = 0; attempt < 10 && connection.updates.status === 'checking'; attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, 700));
      connection.updates = (await api('status')).updates;
      updateNotice();
    }
    return true;
  }
  if (action === 'backup-now') {
    await api('backups', {});
    await refresh();
    toast('암호화 백업을 만들고 검증했습니다.');
    return true;
  }
  if (action === 'backup-list') {
    const result = await api('backups');
    backupRevision = result.revision;
    showDialog('암호화 백업·복원',
      `<p>복원 전 현재 데이터를 안전 백업으로 남깁니다. 다른 저장소·프로필의 백업은 복원하지 않습니다.</p>${result.backups.map(row=>`<div class="receipt-line"><strong>${esc(localTime(row.created_at))}</strong><p>${row.reason==='automatic'?'자동 백업':row.reason==='before-restore'?'복원 전 안전 백업':'수동 백업'} · ${(row.size/1024/1024).toFixed(2)}MB</p>${button('restore-backup','이 시점으로 복원',row.id)} <a class="button button-outline" href="/api/backups/${esc(row.id)}" download>암호화 백업 파일 저장</a></div>`).join('')||empty('백업이 없습니다.')}${button('close','닫기')}`
    );
    return true;
  }
  if (action === 'restore-backup') {
    if (!confirm('현재 업무 데이터를 선택한 시점으로 되돌릴까요? 현재 데이터는 안전 백업으로 보존합니다.')) return true;
    await api('backups/restore', {
      id,
      revision: backupRevision,
      confirmation: 'restore'
    });
    clearPrivateView();
    await refresh();
    toast('복원을 완료했습니다. 현재 데이터는 복원 전 안전 백업에서 되돌릴 수 있습니다.');
    return true;
  }
  if (action === 'startup-settings') {
    const result = await api('autostart');
    showDialog('로그인 자동 실행',
      `<p>현재 사용자로 Windows에 로그인하면 이 프로필의 앱을 실행합니다. 관리자 권한이나 로그인 암호를 저장하지 않습니다.</p><p>현재 상태: <strong>${result.enabled?'켜짐':'꺼짐'}</strong></p>${button(result.enabled?'disable-startup':'enable-startup',result.enabled?'자동 실행 끄기':'자동 실행 켜기','','button-primary')}${button('close','닫기')}`
    );
    return true;
  }
  if (action === 'enable-startup' || action === 'disable-startup') {
    await api('autostart', {
      enabled: action === 'enable-startup'
    });
    closeDialog();
    toast('로그인 자동 실행 설정을 저장했습니다.');
    return true;
  }
  if (action === 'shutdown') {
    if (!confirm('저장한 변경분을 백업하고 앱을 종료할까요? 저장하지 않은 보고 편집 내용은 사라집니다.')) return true;
    await api('shutdown', {});
    clearPrivateView();
    connection.locked = true;
    data = null;
    connection.error = '앱을 종료했습니다. 다시 사용하려면 실행 명령 또는 로그인 자동 실행을 이용해주세요.';
    render();
    return true;
  }
  return false;
}

function helpView() {
  const topics = [['intro','후임 소개'],['start','빠른 시작'],['tasks','업무'],['materials','구매·재고'],['attendance','근무 기록'],['reports','일일 보고'],['weekly','주간 미팅'],['vault','민감정보 보관함'],['manage','관리·문제 해결']];
  return `${header('WHOIAM GUIDE','whoiam(후임) 도움말','반복되는 일을 챙기고, 하루의 기록을 다음 할 일로 연결합니다.')}
    <div class="help-layout"><nav class="card help-topics" aria-label="도움말 목차"><h2>사용 안내</h2>${topics.map(([id,label])=>`<button type="button" data-help-section="${id}">${label}</button>`).join('')}</nav><div class="help-articles">
    <section class="card help-section" aria-labelledby="help-intro"><h2 id="help-intro" tabindex="-1">후임 소개</h2>
      <p><strong>whoiam(후임)</strong>은 업무·구매·재고·근무 기록과 일일 보고를 연결하는 개인용 로컬 업무비서입니다. 한글 이름 ‘후임’에는 반복되는 일을 챙기는 업무 동료라는 뜻을 담았습니다.</p>
      <p>웹브라우저는 조작 화면이고, 실제 처리는 같은 PC의 Python 서버에서 합니다. 현재 실제 사용은 Windows 개인 계정 기준이며 인터넷 공개 서버나 여러 사용자의 동시 공유는 지원하지 않습니다.</p>
      <p>이 안내는 앱에 포함되어 인터넷 없이 볼 수 있습니다. 잠금을 해제하지 않아도 도움말을 읽을 수 있습니다.</p></section>
    <section class="card help-section" aria-labelledby="help-start"><h2 id="help-start" tabindex="-1">빠른 시작</h2>
      <ol><li><strong>실행·잠금 해제:</strong> 서버가 자동으로 연 브라우저에서 잠금을 해제합니다. 처음 사용하는 PC는 빈 저장소로 시작합니다.</li>
      <li><strong>출근:</strong> 홈의 출근 버튼 또는 명령 입력란에 ‘출근’을 입력합니다. 출근 기록과 오늘 챙길 일을 확인합니다.</li>
      <li><strong>업무 중:</strong> 업무를 추가하고 진행 상태·소요시간·수행 결과를 기록합니다. 필요할 때 휴게 시작·종료도 남깁니다.</li>
      <li><strong>퇴근:</strong> 야근 여부를 선택하고 퇴근을 기록합니다. 일일 보고는 기록 / 보고의 ‘업무 로그로 초안 생성’ 버튼으로 생성하고 편집·저장합니다.</li></ol>
      <p>설정의 <strong>근무시간 기록 기본설정</strong>에서 회사 기준을 먼저 저장하면 합계에 반영됩니다. 데모는 가상 데이터를 메모리에만 보관하며 종료하면 사라집니다.</p>
      <button class="button button-outline" data-nav="home">홈 열기</button></section>
    <section class="card help-section" aria-labelledby="help-tasks"><h2 id="help-tasks" tabindex="-1">업무 · 리스트와 칸반</h2>
      <ul><li><strong>추가·수정:</strong> 제목, 줄별 메모, 분류, 우선순위(P1 높음 / P2 보통 / P3 낮음), 예정일, 예상 소요시간(분), 진행도를 입력합니다.</li>
      <li><strong>필터:</strong> 상태·분류·우선순위·예정일을 함께 선택합니다. 예정일은 오늘·이번 주(월~일)·오늘 이전·미정·기간 지정으로 좁힐 수 있습니다. 리스트와 칸반 전환 시 조건을 유지합니다.</li>
      <li><strong>칸반:</strong> 업무 화면은 칸반을 기본으로 열고 칸반 → 리스트 순서로 전환합니다. 오늘 등록한 업무에는 new!가 표시됩니다. 카드를 드래그해 상태를 옮깁니다. 터치·키보드에서는 수정을 사용합니다. ‘내용’에서 상세를 열고 닫기·Esc로 돌아옵니다.</li>
      <li><strong>시간 기록:</strong> 입력할 때마다 소요시간이 <em>누적</em>됩니다. 잘못 입력했다면 아래 ‘오늘 입력한 업무 기록’의 ‘정정’을 사용합니다. 필터를 걸면 이 기록과 합계도 해당 조건으로 좁혀집니다.</li>
      <li><strong>진행도·보관:</strong> 진행도는 직접 입력하며 상태 이동으로 자동 계산하지 않습니다. 완료한 업무도 보드에 남습니다. ‘보관’을 누르면 기본 보기에서 숨겨지고 ‘보관’ 필터에서 수정해 다시 꺼낼 수 있습니다.</li></ul>
      <button class="button button-outline" data-nav="tasks">업무 열기</button></section>
    <section class="card help-section" aria-labelledby="help-materials"><h2 id="help-materials" tabindex="-1">구매 · 재고</h2>
      <p>물품 메뉴에서 품목을 등록하고 구매 내역에 판매처·배송 예정·알아보기 쉬운 메모를 남깁니다. 현재 구매와 배송 상태는 직접 입력·수정하며 판매처 자동 주문·실시간 배송 조회는 제공하지 않습니다.</p>
      <p>입고 처리 시 재고 품목·수량과 포장당 수량을 확인합니다. 거래명세서·카드전표는 PDF·PNG·JPEG(개당 최대 5MB)로 첨부할 수 있습니다.</p>
      <p>납땜·조립 소모는 BOM 버전을 등록한 뒤 보드 수량과 추가 손실을 입력하고 소요량을 미리 확인합니다. 일반 소모는 입출고 기록, 실제 수량과 다르면 실사 조정을 사용합니다.</p>
      <button class="button button-outline" data-nav="materials">물품 열기</button></section>
    <section class="card help-section" aria-labelledby="help-attendance"><h2 id="help-attendance" tabindex="-1">근무 기록 · 산정 규칙과 야근</h2>
      <p>출근·휴게 시작·휴게 종료·퇴근으로 실제 시각을 기록합니다. 수동 입력은 날짜와 24시간제 시각을 사용하며 아직 지나지 않은 퇴근 예정 시각은 저장할 수 없습니다. 자정을 넘기면 퇴근 날짜를 다음 날로 지정합니다.</p>
      <p>수동 입력은 겹치는 기존 기록 전체를 변경 이력에 보관하고 대체합니다. 정정 사유를 남기고 출퇴근 날짜·시각을 확인하세요.</p>
      <ol><li>설정 → 근무시간 기록 기본설정 → <strong>사내 기준 채우기</strong> → <strong>근무 기본설정 저장</strong>을 누릅니다. 초기 상태는 미적용입니다.</li>
      <li>기본 기준은 08:00 이전, 12:00~13:00 휴게, 17:00~17:30 준비시간 제외입니다. 각 기준의 시각과 적용 여부를 바꿀 수 있습니다.</li>
      <li>기록마다 ‘야근 지정/해제’를 선택합니다. 수동 입력·정정 또는 퇴근 확인 화면에서도 선택할 수 있습니다. 야근이면 준비시간을 인정하지만 직접 입력한 휴게는 차감합니다.</li></ol>
      <p>원본 시각은 유지하고 겹치는 제외·휴게는 한 번만 차감합니다. 규칙은 기존 기록의 일·주간 합계에도 적용되며 매일 한국 날짜 기준입니다. 자정을 넘긴 다음 날의 이른 시간도 제외될 수 있습니다.</p>
      <p>주간 합계는 월~일 기준이며 근무 중인 기록은 잠정값입니다. 주간 알림 기준은 설정에서 변경합니다. 급여 대조는 예상 실수령액과 실제 입금액을 직접 입력해 비교하는 기능입니다.</p>
      <p>월간 달력에서 날짜별 근무시간과 업무 로그를 확인합니다. 날짜를 선택하면 업무 내용과 소요시간이 표시됩니다.</p>
      <div class="row-actions"><button class="button button-outline" data-record="time">근무 기록 열기</button><button class="button button-outline" data-record="calendar">월간 달력 열기</button></div></section>
    <section class="card help-section" aria-labelledby="help-reports"><h2 id="help-reports" tabindex="-1">일일 보고 · PNG와 텍스트</h2>
      <p>기록 → 일일 보고에서 날짜를 선택하고 초안을 생성합니다. 해당 날짜의 업무 로그가 진행사항으로 모이며 미완료 업무는 예정사항에 들어갑니다. 내용·소요시간·계획을 편집한 뒤 <strong>보고서 저장</strong>을 누릅니다.</p>
      <p>퇴근 시 작성 중이거나 저장한 보고서를 보존합니다. PNG는 진행·예정사항의 우선순위·진행도를 한 장으로 보여주고, 보고 날짜에 등록한 업무는 new!로 강조합니다. 상세내용은 입력한 줄마다 점으로 구분합니다. 아래 텍스트 보고는 <strong>당일 진행 업무만</strong> 포함하며 복사 버튼으로 가져갈 수 있습니다. 예정업무는 텍스트에 포함하지 않습니다.</p>
      <p>보고의 업무별 소요시간은 직접 기록한 값의 합계로, 출퇴근으로 계산한 근무시간과 다를 수 있습니다. 근무 산정 규칙을 바꿔도 이미 저장한 보고서는 자동 수정되지 않습니다. 필요하면 다시 생성·편집·저장하세요.</p>
      <button class="button button-outline" data-record="report">일일 보고 열기</button></section>
    <section class="card help-section" aria-labelledby="help-weekly"><h2 id="help-weekly" tabindex="-1">주간 미팅 발표자료 초안</h2>
      <p>기록 → 주간 미팅에서 기간을 지정해 업무 로그로 초안을 생성합니다. 기본 기간은 한국 시간 기준 이번 주 월요일부터 오늘까지입니다.</p>
      <p>업무 로그 메모에 ‘성과:’, ‘문제:’, ‘확인사항:’, ‘다음 행동:’으로 시작하는 줄을 쓰면 해당 발표 항목에 들어갑니다. 원본 업무 로그를 펼쳐 날짜와 메모를 확인하고, 발표 내용을 편집한 뒤 저장하세요.</p>
      <button class="button button-outline" data-record="weekly">주간 미팅 열기</button></section>
    <section class="card help-section" aria-labelledby="help-vault"><h2 id="help-vault" tabindex="-1">민감정보 보관함</h2>
      <p>설정에서 로그인 정보·결제수단 참조·개인정보를 등록합니다. 목록은 별칭·마스킹만 표시하며 별칭·카드 끝 네 자리 검색과 유형 필터로 찾고 10건씩 넘겨 봅니다.</p>
      <p>‘보기’는 선택한 한 건을 최대 30초 표시합니다. 닫기·Esc·다른 창/탭 이동·잠금 시 숨깁니다. 전체 카드번호·CVC·PIN은 입력하지 않습니다.</p>
      <p>자동 잠금 시간은 설정 → 기본 설정에서 1~240분(기본 15분)으로 저장합니다. 목록 자동 갱신과 자동 백업은 잠금 대기 시간을 연장하지 않습니다.</p>
      <button class="button button-outline" data-nav="settings">설정 열기</button></section>
    <section class="card help-section" aria-labelledby="help-manage"><h2 id="help-manage" tabindex="-1">관리 · 문제 해결</h2>
      <details open><summary>실행·업데이트·연결 오류</summary><p>프로젝트 폴더에서 다음을 실행합니다. 서버 창을 닫거나 앱을 종료하면 다시 실행해야 합니다.</p><pre><code>.\\.venv\\Scripts\\python.exe -m apps.server</code></pre>
      <p>설정 → 업데이트 확인에서 GitHub 최신 정식 릴리스와 현재 버전을 비교합니다. 운영 모드는 접속 시와 이후 하루 간격으로 자동 확인하며 새 버전은 하단에 표시합니다. 릴리스 보기에서 변경 내용을 확인하고 설치 ZIP을 받을 수 있습니다.</p>
      <p>화면 변경은 새로고침, 서버/API 변경은 종료 후 재실행이 필요합니다. ‘로컬 화면을 다시 열어주세요’가 나오면 서버가 자동으로 연 브라우저를 사용하세요. 기본 주소는 http://127.0.0.1:4173입니다.</p>
      <p>설정 → 앱 종료로 정상 종료하거나 서버 터미널에서 Ctrl+C를 누릅니다. 다른 프로그램을 임의로 종료하지 말고, 포트가 사용 중이면 기존 후임 서버 실행 여부를 확인하세요.</p></details>
      <details><summary>데이터 위치·백업·다른 PC 복구</summary><p>기본 운영 데이터는 %LOCALAPPDATA%\\Whoiam\\.private\\production\\에 암호화 저장됩니다. 키는 Windows 계정의 OS 보안 저장소에 별도로 보관합니다. 개발·테스트 프로필은 분리됩니다.</p>
      <p>설정 → 개인 실사용 관리에서 지금 백업·백업 목록·복원을 사용합니다. 변경 후 약 5분 이내 및 잠금·정상 종료 전 자동 백업합니다. 같은 디스크의 백업은 PC 고장에 대비한 별도 사본을 대신하지 않습니다.</p>
      <p>다른 PC로 옮길 때는 소스만 복사해도 기존 데이터가 따라오지 않습니다. 암호화 DB 백업·별도 복구 파일(.whoiam-recovery)·복구 암호가 필요합니다. 앱을 종료하고 배포 폴더의 <code>docs/personal-service.md</code>에 있는 복구 절차를 따릅니다. 복구 암호는 터미널에서 직접 입력합니다.</p></details>
      <details><summary>설치·지원 범위</summary><p>Windows와 Python 3.11 이상을 사용합니다. 새 PC 설치는 배포 폴더의 <code>docs/setup.md</code>에 CLI AI에게 붙여 넣을 요청문과 함께 안내되어 있습니다. ZIP은 독립 실행 EXE가 아니므로 Python과 의존성이 필요합니다.</p>
      <p>설정에서 현재 사용자 로그인 시 자동 실행을 관리할 수 있습니다. 운영 정보·키·복구 파일을 GitHub나 배포 ZIP에 넣지 마세요. 판매처 자동 구매·실시간 배송 조회·급여 세금 계산·MCU 펌웨어는 후속 범위입니다.</p></details>
    </section></div></div>`;
}

function render() {
  document.getElementById('desktop-nav').innerHTML = navMarkup();
  document.getElementById('mobile-nav').innerHTML = navMarkup();
  document.getElementById('breadcrumb-current').textContent = pageItems.find(row => row[0] === state
    .page)[1];
  document.getElementById('view-toggle').innerHTML = icon(state.compact ? 'desktop' : 'phone');
  document.querySelector('.workspace-footer').innerHTML =
    `<span><span class="tiny-dot"></span>${connection.demo?'임시 데모 · 가상 데이터만 사용하세요':connection.locked?'로컬 작업 공간 · 잠김':'로컬 암호화 저장'}</span><span id="update-notice">${connection.updates?.available ? updateMarkup() : ''}</span><span>whoiam(후임) · v${esc(connection.version || '0.05.1')}</span>`;
  document.querySelector('.device-status').innerHTML =
    `<span class="node-dot"></span>${esc({production:'운영',development:'개발',test:'테스트',demo:'임시 데모'}[connection.profile] || (connection.demo?'임시 데모':'로컬 장치'))}`;
  const main = document.getElementById('main-content');
  document.querySelectorAll('[data-nav="help"]').forEach(button => {
    if (state.page === 'help') button.setAttribute('aria-current','page');
    else button.removeAttribute('aria-current');
  });
  if (state.page === 'help') main.innerHTML = helpView();
  else if (connection.error) main.innerHTML =
    `${header('LOCAL WORKSPACE','로컬 서버에 연결해주세요.','실제 기능은 Python 로컬 서버에서 실행됩니다.')}<section class="card wide-card"><p>${esc(connection.error)}</p><pre>python -m apps.server --demo=True</pre><p>가상 데이터로 기능을 확인하거나, 데모 옵션 없이 실행해 OS 보안 저장소를 연결할 수 있습니다.</p>${button('retry','다시 연결')}</section>`;
  else if (connection.locked || !data) main.innerHTML =
    `${header('LOCAL & PRIVATE','작업 공간이 잠겨 있습니다.','현재 OS 계정의 보안 키 저장소로 잠금을 해제합니다.')}<section class="card wide-card"><p>잠금을 해제하면 로컬 업무 기록을 사용할 수 있습니다.</p>${button('unlock','잠금 해제','','button-primary')}</section>`;
  else {
    const views = {
      home: homeView,
      tasks: tasksView,
      materials: materialsView,
      records: recordsView,
      settings: settingsView
    };
    main.innerHTML = views[state.page]();
    if (state.page === 'records' && state.recordTab === 'report') window.WhoiamReport.mount();
    if (state.page === 'records' && state.recordTab === 'calendar' && !calendar.month) {
      loadCalendar(data.today.slice(0, 7));
    }
  }
  document.title = `${pageItems.find(row=>row[0]===state.page)[1]} · whoiam(후임)`;
}

function navigate(page) {
  hideCredentialView();
  state.page = pageItems.some(row => row[0] === page) ? page : 'home';
  location.hash = state.page;
  if (state.page === 'records' && state.recordTab === 'calendar' && calendar.result) {
    loadCalendar(calendar.month, calendar.selected);
  } else render();
  window.scrollTo({
    top: 0,
    behavior: 'instant'
  });
}

function navigateTarget(target) {
  if (target === 'stock' || target === 'purchases') {
    state.materialTab = target;
    navigate('materials');
  } else if (target === 'report' || target === 'time') {
    state.recordTab = target;
    navigate('records');
  } else navigate(target);
}

function closeDialog() {
  clearCredentialView();
  const d = document.getElementById('flow-dialog');
  if (d.open) d.close();
  document.getElementById('dialog-content').innerHTML = '';
}

function showDialog(title, content, form = '', id = '') {
  clearCredentialView();
  document.getElementById('dialog-content').innerHTML =
    `<div class="dialog-header"><h2 id="dialog-title">${esc(title)}</h2><button type="button" class="icon-button" data-action="close" aria-label="닫기">${icon('close')}</button></div><div class="dialog-content">${form?`<form data-form="${form}" data-id="${esc(id)}">${content}<p class="form-error" role="alert"></p><div class="dialog-actions">${button('close','취소')}<button type="submit" class="button button-primary">저장</button></div></form>`:content}</div>`;
  const dialog = document.getElementById('flow-dialog');
  if (!dialog.open) dialog.showModal();
}

function clearCredentialView() {
  credentialViewGeneration += 1;
  clearTimeout(credentialViewTimer);
  credentialViewTimer = null;
  if (credentialViewActive) document.getElementById('credential-preview')?.replaceChildren();
  credentialViewActive = false;
}

function hideCredentialView() {
  if (credentialViewActive) closeDialog();
}

async function showCredential(id) {
  const entry = data?.vault.find(row => row.id === id);
  if (!entry || connection.locked) return;
  showDialog(`${entry.alias} · 정보 보기`, '<div id="credential-preview"><p>정보를 불러오고 있습니다.</p></div>');
  credentialViewActive = true;
  const generation = credentialViewGeneration;
  credentialViewTimer = setTimeout(hideCredentialView, 30000);
  try {
    const values = await api('vault/reveal', {id});
    const dialog = document.getElementById('flow-dialog');
    if (generation !== credentialViewGeneration || !dialog.open || document.hidden || connection.locked) return;
    const preview = document.getElementById('credential-preview');
    const columns = {
      credential: [['username','ID'],['password','비밀번호']],
      'payment-method': [['issuer','카드사'],['last_four','끝 네 자리'],['token','결제 서비스 참조 토큰']],
      person: [['name','이름'],['email','이메일'],['phone','연락처'],['address','주소']],
    }[entry.kind] || [];
    preview.innerHTML = '<p class="subtle-label">30초 후 자동으로 숨깁니다. 다른 창·탭으로 이동해도 숨깁니다.</p>' + columns.map(([key,label]) => `<div class="credential-value"><strong>${label}</strong><pre id="credential-${key}"></pre></div>`).join('') + button('close', '지금 숨기기');
    columns.forEach(([key]) => {document.getElementById(`credential-${key}`).textContent = values[key] || '미입력';});
  } catch (error) {
    if (generation !== credentialViewGeneration) return;
    closeDialog();
    toast(error.message || '정보를 조회하지 못했습니다.');
  }
}

function purchaseLine() {
  return `<fieldset class="purchase-line"><legend>주문 품목</legend>${select('재고 품목 연결','item_id',itemOptions())}${field('판매처 상품명','name','','text','required maxlength="100"')}${field('주문 수량 (포장 단위)','quantity',1,'number','required min="1" step="1"')}${field('포장당 재고 수량','units_per_pack',1,'number','required min="1" step="1"')}${button('remove-line','이 품목 제거')}</fieldset>`;
}

function bomLine() {
  return `<fieldset class="bom-line">${select('소자','item_id',data.items.map(item=>[item.id,item.name]))}${field('보드당 소모 수량','quantity',1,'number','required min="1" step="1"')}${button('remove-line','소자 제거')}</fieldset>`;
}

function taskEstimateFields(task) {
  return `${field('예상 소요시간 (분)','estimated_minutes',task.estimated_minutes ?? '', 'text','inputmode="numeric" pattern="[0-9]{1,6}" maxlength="6" placeholder="미입력"')}${field('진행도 (%)','progress',task.progress ?? (task.status==='done'?100:0),'text','required inputmode="numeric" pattern="(100|[0-9]{1,2})" maxlength="3"')}<p class="subtle-label">예상시간은 0~525600분, 진행도는 0~100%입니다. 직접 입력하며 상태 이동이나 시간 기록으로 자동 계산하지 않습니다.</p>`;
}

function showTask(id = '') {
  const t = data.tasks.find(t => t.id === id) || {
    priority: 'P2',
    status: 'todo',
    due: data.today
  };
  showDialog(id ? '업무 수정' : '업무 추가',
    `${field('업무명','title',t.title,'text','required maxlength="64"')}${area('메모','detail',t.detail)}${field('분류','category',t.category,'text','maxlength="32"')}${select('우선순위','priority',priorities,t.priority)}${field('예정일','due',t.due,'date')}${taskEstimateFields(t)}${select('상태','status',Object.entries(labels).filter(([key])=>['todo','in_progress','done','archived'].includes(key)),t.status)}`,
    'task', id);
}

function showOrder(id) {
  const order = data.orders.find(o => o.id === id);
  showDialog('구매 상세',
    `<p><strong>${esc(order.supplier)}</strong> · ${esc(order.order_number)} · ${money(order.amount)}</p><form data-form="order-update" data-id="${esc(id)}">${field('도착 예정일','eta',order.eta,'date')}${area('사용 목적 · 메모','memo',order.memo)}${!order.lines.some(l=>l.received)?select('처리 상태','status',[['ordered','주문'],['shipping','배송 중'],['cancelled','취소']],order.status):''}<button class="button button-primary" type="submit">배송·메모 저장</button></form><h3>분할 수령</h3>${order.lines.map(line=>`<div class="receipt-line"><strong>${esc(line.name)}</strong><p>주문 ${line.quantity} / 수령 ${line.received} · 포장당 ${line.units_per_pack}${line.item_id?'개 입고':' · 재고 연결 없음'}</p>${order.status!=='cancelled'&&line.received<line.quantity?`<form data-form="receive" data-id="${esc(id)}" data-line="${esc(line.id)}">${field('이번에 받은 포장 수량','quantity',line.quantity-line.received,'number',`min="1" max="${line.quantity-line.received}" step="1" required`)}<button class="button button-primary" type="submit">수령·입고</button></form>`:''}</div>`).join('')}<h3>구매 증빙</h3>${[['statement','거래명세서','statement_ref'],['card-receipt','카드매출전표','receipt_ref']].map(([kind,title,key])=>`<label class="entry-field">${title}${order[key]?`<a href="/api/documents/${esc(order[key])}">저장된 파일 다운로드</a>`:'수집 대기'}<input type="file" accept="application/pdf,image/png,image/jpeg" data-upload="${kind}" data-order="${esc(id)}"></label>`).join('')}<p class="subtle-label">PDF·PNG·JPEG, 파일당 5MB 이하 · 암호화 저장</p><p class="form-error" role="alert"></p>${button('close','닫기')}`
  );
}

function showTime(id = '', version = null) {
  const session = version || data.sessions.find(s => s.id === id);
  const breaks = session ? session.breaks : data.attendance_rules?.enabled ? [] : [defaultLunch(data.today)];
  showDialog(version ? '이력으로 근무 다시 입력' : id ? '근무 기록 정정' : '근무 수동 입력',
    `<p class="subtle-label">수동 입력이 우선합니다. 겹치는 기존 근무 기록 전체는 이력으로 보관하고 지금 입력한 근무·휴게로 대체합니다. ${data.attendance_rules?.enabled?'설정된 산정 규칙을 합계에 적용합니다. 추가 휴게만 아래에 입력하세요.':'기본 휴게는 12:00~13:00이며 출퇴근에 걸쳐도 근무와 겹치는 시간만 차감합니다.'} 아직 지나지 않은 퇴근 예정 시각은 저장할 수 없습니다.</p>${field('출근 시각 (한국 시간)','session_start',localInput(session?.start),'datetime-local','required')}${field('퇴근 시각 (한국 시간)','session_end',localInput(session?.end),'datetime-local','required')}<p id="manual-time-preview" class="subtle-label" role="status" aria-live="polite">${esc(manualTimeSummary(localInput(session?.start),localInput(session?.end),id))}</p><div id="manual-breaks">${breaks.map(interval=>breakLine(interval,!session)).join('')}</div>${button('add-break','휴게 구간 추가')}${select('야근 여부','overtime',[['false','일반 근무'],['true','야근 · 퇴근 준비시간 인정']],String(session?.overtime || false))}${area('입력·정정 사유','reason',version?'이력에서 다시 입력':'')}`,
    'time', id);
}

function manualOverlaps(start, end, id = '') {
  const left = Date.parse(zoned(start));
  const right = Date.parse(zoned(end));
  if (!Number.isFinite(left) || !Number.isFinite(right) || right <= left) return [];
  return (data?.sessions || []).filter(session => session.id !== id && left < (session.end ? Date
    .parse(session.end) : Date.now()) && right > Date.parse(session.start));
}

function manualTimeSummary(start, end, id = '') {
  const label = value => value ? value.replace('T', ' ') : '미입력';
  const count = manualOverlaps(start, end, id).length;
  return `입력 시각 확인 (한국 시간 · 24시간제): ${label(start)} → ${label(end)}${count ? ` · 겹치는 기존 기록 ${count}건을 이력에 보관하고 수동 값으로 대체합니다.` : ''}`;
}

document.addEventListener('input', event => {
  const form = event.target.closest('form[data-form="time"]');
  if (!form) return;
  const line = event.target.closest('.break-line');
  if (line) delete line.dataset.defaultLunch;
  if (['session_start', 'session_end'].includes(event.target.name)) syncDefaultLunch(form);
  const preview = form.querySelector('#manual-time-preview');
  if (preview) preview.textContent = manualTimeSummary(form.elements.namedItem('session_start')
    .value, form.elements.namedItem('session_end').value, form.dataset.id);
});

function showAttendanceHistory() {
  const history = data.attendance_history || [];
  showDialog('근무 변경 이력',
    `<p>이 기록은 현재 근무 합계에서 제외됩니다. 다시 입력하면 현재 기록보다 우선 적용됩니다.</p>${history.map(version=>`<div class="receipt-line"><strong>${esc(localTime(version.start))} → ${version.end?esc(localTime(version.end)):'종료 미기록'}</strong><p>${version.kind==='replaced'?'수동 입력으로 대체':'정정 전 기록'} · ${esc(localTime(version.at))}</p><p>${esc(version.reason)}</p><p class="subtle-label">${version.breaks.map(interval=>`휴게 ${esc(localTime(interval.start))} → ${interval.end?esc(localTime(interval.end)):'종료 미기록'}`).join('<br>')||'휴게 없음'}</p>${button('reuse-attendance','이 기록으로 다시 입력',version.id)}</div>`).join('')||empty('보관된 변경 이력이 없습니다.')}${button('close','닫기')}`
  );
}

function defaultLunch(date) {
  return {
    start: zoned(`${date}T12:00`),
    end: zoned(`${date}T13:00`)
  };
}

function syncDefaultLunch(form) {
  const date = (form.elements.namedItem('session_start').value || form.elements.namedItem(
    'session_end').value).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  form.querySelectorAll('.break-line[data-default-lunch="true"]').forEach(line => {
    setDateTimeValue(line.querySelector('[name="start"]'), `${date}T12:00`);
    setDateTimeValue(line.querySelector('[name="end"]'), `${date}T13:00`);
  });
}

function breakLine(interval, automatic = false) {
  return `<fieldset class="break-line" ${automatic?'data-default-lunch="true"':''}>${field('휴게 시작','start',localInput(interval.start),'datetime-local','required')}${field('휴게 종료','end',localInput(interval.end),'datetime-local','required')}${button('remove-line','휴게 제거')}</fieldset>`;
}

function showSecret(kind = 'credential') {
  const values = kind === 'credential' ?
    `${field('로그인 ID','username','','text','autocomplete="off" maxlength="2000"')}${field('비밀번호','password','','password','required autocomplete="new-password" maxlength="2000"')}` :
    kind === 'payment-method' ?
    `${field('카드사','issuer')}${field('끝 네 자리','last_four','','text','required pattern="[0-9]{4}" maxlength="4" inputmode="numeric"')}${field('결제 서비스 참조 토큰','token','','password','autocomplete="off"')}` :
    `${field('이름','name')}${field('이메일','email','','email')}${field('연락처','phone')}${area('주소','address','',2000)}`;
  showDialog('민감정보 등록',
    `${select('유형','secret-kind',[['credential','로그인 정보'],['payment-method','결제수단 참조'],['person','개인정보']],kind)}${field('구분용 별칭','alias','','text','required maxlength="64"')}<input type="hidden" name="kind" value="${kind}">${values}<p class="subtle-label">목록에는 별칭과 마스킹만 표시합니다. 전체 카드번호·CVC·PIN은 입력하지 않습니다.</p>`,
    'secret');
}

function showAssembly() {
  if (!data.inventory.boms.length) throw new Error('BOM 버전을 먼저 등록해주세요.');
  showDialog('BOM 조립 소모',
    `${select('BOM 버전','bom_id',data.inventory.boms.map(b=>[b.id,`${b.name} · ${b.version}`]))}${field('조립할 보드 수','quantity',1,'number','required min="1" step="1"')}<div id="assembly-losses"></div>${area('조립 메모','note')}<button class="button button-outline" type="button" data-action="preview-assembly">소요량 미리보기</button><div id="assembly-preview"></div>`,
    'assembly');
  renderLosses();
}

function renderLosses() {
  const form = document.querySelector('[data-form="assembly"]');
  const bom = data.inventory.boms.find(b => b.id === form.elements.bom_id.value);
  document.getElementById('assembly-losses').innerHTML =
    `<h3>소자별 추가 손실 (개)</h3>${bom.lines.map(line=>field(esc(line.name),`loss-${line.item_id}`,0,'number','min="0" step="1"')).join('')}`;
  document.getElementById('assembly-preview').innerHTML = '';
}

function assemblyPayload(form) {
  const values = new FormData(form);
  const losses = {};
  for (const [key, value] of values)
    if (key.startsWith('loss-')) losses[key.slice(5)] = Number(value);
  return {
    bom_id: values.get('bom_id'),
    quantity: Number(values.get('quantity')),
    losses,
    note: values.get('note')
  };
}
async function act(action, id) {
  if (await personalAction(action, id)) return;
  if (action === 'close') {
    closeDialog();
    return;
  }
  if (action === 'retry') {
    await boot();
    return;
  }
  if (action === 'unlock') {
    await api('unlock', {});
    await refresh();
    return;
  }
  if (action === 'lock') {
    if ((reportDirty || weekly.dirty) && !confirm('저장하지 않은 보고 내용이 있습니다. 잠글까요?')) return;
    await api('lock', {});
    await refresh();
    return;
  }
  if (!data) throw new Error('먼저 작업 공간의 잠금을 해제해주세요.');
  if (action === 'vault-prev' || action === 'vault-next') {
    state.vaultPage += action === 'vault-next' ? 1 : -1;
    document.getElementById('vault-results').innerHTML = vaultResults();
    return;
  }
  if (action === 'attendance-rules-preset') {
    const form = document.querySelector('[data-form="attendance-rules"]');
    const preset = {enabled:'true',early_enabled:'true',earliest_start:'08:00',lunch_enabled:'true',lunch_start:'12:00',lunch_end:'13:00',preparation_enabled:'true',preparation_start:'17:00',preparation_end:'17:30'};
    Object.entries(preset).forEach(([key,value]) => {form.elements.namedItem(key).value=value;});
    return;
  }
  if (action === 'toggle-overtime') {
    const session = data.sessions.find(row => row.id === id);
    await run('attendance.overtime', {id, overtime:!session.overtime});
    render();
    return;
  }
  if (action === 'archive-task') {
    await moveTask(id, 'archived');
    return;
  }
  if (action === 'task-detail') {
    showTaskDetail(id);
    return;
  }
  if (action === 'navigate-target') {
    navigateTarget(id);
    return;
  }
  if (action === 'start') {
    const result = await run('core.start');
    render();
    showDialog('출근을 기록했습니다.',
      `<p>오늘 먼저 챙길 일 ${result.tasks.length}건</p>${result.tasks.map(task=>`<div class="flow-item">${icon('tasks')}<div><strong>${esc(task.title)}</strong><p>${esc(task.priority)} · ${esc(task.detail)}</p></div></div>`).join('')||empty('예정된 미완료 업무가 없습니다.')}<h3>확인할 항목</h3>${alertList()}${button('close','확인')}`
    );
    return;
  }
  if (action === 'finish') {
    showDialog('퇴근 전 확인',
      `<p>오늘 근무 ${duration(data.attendance.today_minutes)} · 주간 ${duration(data.attendance.week_minutes)}</p>${alertList()}${select('이 근무 기록의 야근 여부','finish-overtime',[['false','일반 근무'],['true','야근 · 퇴근 준비시간 인정']],String(data.attendance.active?.overtime || false))}<p>일일 보고 초안은 기록 / 보고에서 필요할 때 생성하세요.</p>${button('confirm-finish','퇴근 기록','','button-primary')}${button('close','돌아가기')}`
    );
    return;
  }
  if (action === 'confirm-finish') {
    const active = data.attendance.active;
    const overtime = document.querySelector('[name="finish-overtime"]')?.value === 'true';
    if (active && Boolean(active.overtime) !== overtime) await run('attendance.overtime', {id:active.id,overtime});
    const result = await run('core.finish');
    closeDialog();
    navigateTarget('time');
    toast(result.message);
    return;
  }
  if (action === 'break-start' || action === 'break-end') {
    await run(action === 'break-start' ? 'attendance.break_start' : 'attendance.break_end');
    render();
    return;
  }
  if (action === 'new-task' || action === 'edit-task') {
    showTask(id);
    return;
  }
  if (action === 'toggle-task') {
    const task = data.tasks.find(t => t.id === id);
    await run('tasks.save', {
      id,
      status: task.status === 'done' ? 'todo' : 'done'
    });
    render();
    return;
  }
  if (action === 'log-task') {
    const task = data.tasks.find(t => t.id === id);
    showDialog(`${task.title} · 소요시간`,
      `${taskEstimateFields(task)}${field('기록 날짜','date',data.today,'date','required')}${field('소요시간 (분)','minutes','','number','required min="0" max="1440" step="1"')}${select('진행 상태','status',[['in_progress','진행 중'],['done','완료']],task.status==='done'?'done':'in_progress')}${area('수행 결과 · 메모','note')}`,
      'task-log', id);
    return;
  }
  if (action === 'edit-log') {
    const log = data.logs.find(l => l.id === id);
    showDialog('소요시간 정정',
      `${field('소요시간 (분)','minutes',log.minutes,'number','required min="0" max="1440" step="1"')}${area('결과 · 메모','note',log.note)}`,
      'edit-log', id);
    return;
  }
  if (action === 'new-item' || action === 'edit-item') {
    const item = data.items.find(i => i.id === id) || {
      minimum: 0,
      unit: '개'
    };
    showDialog(id ? '품목 수정' : '품목 등록',
      `${field('알아보기 쉬운 품목명','name',item.name,'text','required maxlength="100"')}${field('제조사 품번','part_number',item.part_number)}${field('단위','unit',item.unit,'text','required maxlength="16"')}${field('보관 위치','location',item.location)}${field('최소 수량','minimum',item.minimum,'number','required min="0" step="1"')}${area('메모','note',item.note)}`,
      'item', id);
    return;
  }
  if (action === 'move-stock') {
    if (!data.items.length) throw new Error('품목을 먼저 등록해주세요.');
    showDialog('입출고 기록',
      `${select('품목','item_id',data.items.map(i=>[i.id,i.name]))}${field('증감 수량 · 출고는 음수','delta','','number','required step="1"')}${area('사용처 · 변경 사유','reason')}`,
      'move');
    return;
  }
  if (action === 'adjust-stock') {
    const item = data.items.find(i => i.id === id);
    showDialog('실사 재고 조정',
      `${field('실제로 센 수량','quantity',item.quantity,'number','required min="0" step="1"')}${area('조정 사유','reason')}`,
      'adjust', id);
    return;
  }
  if (action === 'new-order') {
    showDialog('구매 내역 등록',
      `${field('판매처','supplier','','text','required maxlength="100"')}${field('주문번호','order_number')}${field('프로젝트','project')}${area('어디에 사용할 물품인가요?','memo')}${field('도착 예정일','eta','','date')}${field('주문 금액 (원)','amount',0,'number','required min="0" step="1"')}<div id="purchase-lines">${purchaseLine()}</div>${button('add-purchase-line','주문 품목 추가')}`,
      'order');
    return;
  }
  if (action === 'order-detail') {
    showOrder(id);
    return;
  }
  if (action === 'add-purchase-line') {
    document.getElementById('purchase-lines').insertAdjacentHTML('beforeend', purchaseLine());
    return;
  }
  if (action === 'new-bom') {
    if (!data.items.length) throw new Error('재고 품목을 먼저 등록해주세요.');
    showDialog('BOM 새 버전 등록',
      `${field('보드·제품명','name','','text','required maxlength="100"')}${field('버전','version','','text','required maxlength="32"')}<div id="bom-lines">${bomLine()}</div>${button('add-bom-line','소자 추가')}`,
      'bom');
    return;
  }
  if (action === 'add-bom-line') {
    document.getElementById('bom-lines').insertAdjacentHTML('beforeend', bomLine());
    return;
  }
  if (action === 'assemble') {
    showAssembly();
    return;
  }
  if (action === 'preview-assembly') {
    const preview = await run('inventory.preview', assemblyPayload(document.querySelector(
      '[data-form="assembly"]')));
    document.getElementById('assembly-preview').innerHTML =
      `<table class="data-table"><thead><tr><th>소자</th><th>필요</th><th>재고</th><th>부족</th></tr></thead><tbody>${preview.lines.map(line=>`<tr><td>${esc(line.name)}</td><td>${line.required}</td><td>${line.available}</td><td>${line.shortage}</td></tr>`).join('')}</tbody></table><p>${preview.can_assemble?'조립할 수 있습니다. 저장하면 재고가 차감됩니다.':'재고가 부족합니다. 차감하지 않았습니다.'}</p>`;
    return;
  }
  if (action === 'manual-time' || action === 'correct-time') {
    showTime(id);
    return;
  }
  if (action === 'attendance-history') {
    showAttendanceHistory();
    return;
  }
  if (action === 'reuse-attendance') {
    const version = (data.attendance_history || []).find(row => row.id === id);
    if (!version) throw new Error('이력 목록을 다시 불러와주세요.');
    showTime('', version);
    return;
  }
  if (action === 'add-break') {
    const form = document.querySelector('form[data-form="time"]');
    const date = (form.elements.namedItem('session_start').value || form.elements.namedItem(
      'session_end').value || data.today).slice(0, 10);
    document.getElementById('manual-breaks').insertAdjacentHTML('beforeend', breakLine(
      defaultLunch(date), true));
    return;
  }
  if (action === 'payroll') {
    const row = data.payroll.find(row => row.month === (id || data.today.slice(0, 7))) || {
      month: data.today.slice(0, 7),
      expected_net: 0,
      received_net: null,
      note: ''
    };
    showDialog('급여 입금 대조',
      `${field('대상 월','month',row.month,'month','required')}${field('예상 실수령액 (원)','expected_net',row.expected_net,'number','required min="0" step="1"')}${field('실제 입금액 · 미확인은 공란','received_net',row.received_net??'','number','min="0" step="1"')}${area('대조 메모','note',row.note)}`,
      'payroll');
    return;
  }
  if (action === 'new-secret') {
    showSecret();
    return;
  }
  if (action === 'reveal-secret') {
    await showCredential(id);
    return;
  }
  if (action === 'delete-secret') {
    if (confirm('이 민감정보 항목을 삭제할까요?')) {
      await run('sensitive.remove', {
        id
      });
      render();
    }
    return;
  }
  if (action === 'generate-report') {
    if ((reportDirty || currentReport) && !confirm(
        '이 날짜의 보고서를 실제 업무 로그로 다시 생성할까요? 수동 편집 내용은 대체됩니다.')) return;
    const report = await run('reporting.generate', {
      date: window.WhoiamReport.getModel().date || data.today
    });
    loadReport(report);
    render();
    toast('실제 업무 로그로 보고 초안을 생성했습니다.');
    return;
  }
  if (action === 'save-report') {
    const report = await run('reporting.save', {
      ...window.WhoiamReport.getModel(),
      ...(currentReport ? {
        id: currentReport
      } : {})
    });
    loadReport(report);
    render();
    toast('보고서를 암호화 저장했습니다.');
    return;
  }
}

function loadReport(report) {
  window.WhoiamReport.load(report);
  currentReport = report.id || '';
  reportDirty = false;
}
document.addEventListener('click', event => {
  const target = event.target.closest('button');
  if (!target) return;
  if (window.WhoiamReport.handleAction(target)) return;
  if (target.dataset.helpSection) {
    const heading = document.getElementById(`help-${target.dataset.helpSection}`);
    heading?.scrollIntoView({behavior:'instant',block:'start'});
    heading?.focus({preventScroll:true});
    return;
  }
  if (target.dataset.nav) {
    navigate(target.dataset.nav);
    return;
  }
  if (target.dataset.material) {
    state.materialTab = target.dataset.material;
    navigate('materials');
    return;
  }
  if (target.dataset.record) {
    state.recordTab = target.dataset.record;
    navigate('records');
    return;
  }
  if (target.dataset.calendarMove) {
    const offset = Number(target.dataset.calendarMove);
    const month = offset ? adjacentMonth(calendar.month, offset) : data.today.slice(0, 7);
    loadCalendar(month, '', `[data-calendar-move="${offset}"]`);
    return;
  }
  if (target.dataset.calendarDate) {
    calendar.selected = target.dataset.calendarDate;
    render();
    document.querySelector(`[data-calendar-date="${calendar.selected}"]`)?.focus({preventScroll: true});
    const detail = document.getElementById('calendar-date-title');
    if (event.detail && detail?.getBoundingClientRect().top > window.innerHeight - 100) {
      detail.scrollIntoView({block: 'nearest'});
    }
    return;
  }
  if (target.dataset.action === 'calendar-retry') {
    loadCalendar(calendar.month, calendar.selected);
    return;
  }
  if (target.dataset.taskTab) {
    state.taskTab = target.dataset.taskTab;
    render();
    return;
  }
  if (target.dataset.taskMode) {
    state.taskMode = target.dataset.taskMode;
    render();
    return;
  }
  if (target.dataset.action === 'remove-line') {
    target.closest('fieldset').remove();
    return;
  }
  if (target.dataset.action) act(target.dataset.action, target.dataset.id).catch(error => toast(
    error.message || '서버 연결을 확인해주세요.'));
});
document.addEventListener('submit', async event => {
  const form = event.target;
  if (form.id !== 'command-form' && !form.dataset.form) return;
  event.preventDefault();
  try {
    if (form.id === 'command-form') {
      const command = new FormData(form).get('command').trim();
      if (command === '출근') {
        await act('start');
        return;
      }
      if (command === '퇴근') {
        await act('finish');
        return;
      }
      const result = await run('core.command', {
        text: command
      });
      if (result.navigate) navigateTarget(result.navigate);
      else render();
      return;
    }
    const values = Object.fromEntries(new FormData(form));
    const id = form.dataset.id;
    const type = form.dataset.form;
    if (type === 'weekly-preview' || type === 'weekly-save') {
      form.querySelector('.form-error').textContent = '';
      if (type === 'weekly-preview') {
        const period = new URLSearchParams({
          start_date: values['weekly-start'],
          end_date: values['weekly-end']
        });
        await loadWeeklyMeeting(`weekly-meetings/preview?${period}`);
      } else await saveWeeklyMeeting(values['weekly-body']);
      return;
    }
    if (type === 'task') {
      await run('tasks.save', {
        ...values,
        ...(id ? {
          id
        } : {}),
        estimated_minutes: values.estimated_minutes === '' ? null : Number(values.estimated_minutes),
        progress: Number(values.progress)
      });
    }
    if (type === 'task-log') {
      await run('tasks.log', {
        ...values,
        task_id: id,
        estimated_minutes: values.estimated_minutes === '' ? null : Number(values.estimated_minutes),
        progress: Number(values.progress),
        minutes: Number(values.minutes)
      });
    }
    if (type === 'edit-log') {
      await run('tasks.update_log', {
        ...values,
        id,
        minutes: Number(values.minutes)
      });
    }
    if (type === 'item') {
      await run('inventory.save', {
        ...values,
        ...(id ? {
          id
        } : {}),
        minimum: Number(values.minimum)
      });
    }
    if (type === 'move') {
      await run('inventory.move', {
        ...values,
        delta: Number(values.delta)
      });
    }
    if (type === 'adjust') {
      await run('inventory.adjust', {
        ...values,
        item_id: id,
        quantity: Number(values.quantity)
      });
    }
    if (type === 'bom') {
      const lines = Array.from(form.querySelectorAll('.bom-line'), line => ({
        item_id: line.querySelector('[name="item_id"]').value,
        quantity: Number(line.querySelector('[name="quantity"]').value)
      }));
      await run('inventory.bom', {
        name: values.name,
        version: values.version,
        lines
      });
    }
    if (type === 'assembly') {
      if (!confirm('조립 수량과 추가 손실만큼 재고를 차감할까요?')) return;
      await run('inventory.assemble', assemblyPayload(form));
    }
    if (type === 'order') {
      const lines = Array.from(form.querySelectorAll('.purchase-line'), line => Object
        .fromEntries(Array.from(line.querySelectorAll('input,select'), input => [input.name,
          ['quantity', 'units_per_pack'].includes(input.name) ? Number(input.value) :
          input.value
        ])));
      const {
        supplier,
        order_number,
        project,
        memo,
        eta,
        amount
      } = values;
      await run('purchasing.create', {
        supplier,
        order_number,
        project,
        memo,
        eta,
        amount: Number(amount),
        lines
      });
    }
    if (type === 'order-update') {
      await run('purchasing.update', {
        ...values,
        id
      });
    }
    if (type === 'receive') {
      await run('purchasing.receive', {
        id,
        line_id: form.dataset.line,
        quantity: Number(values.quantity)
      });
    }
    if (type === 'time') {
      const {
        session_start: start,
        session_end: end,
        reason
      } = values;
      const breaks = Array.from(form.querySelectorAll('.break-line'), line => ({
        start: zoned(line.querySelector('[name="start"]').value),
        end: zoned(line.querySelector('[name="end"]').value)
      }));
      const recorded = await run('attendance.record', {
        ...(id ? {
          id
        } : {}),
        start: zoned(start),
        end: zoned(end),
        breaks,
        overtime: values.overtime === 'true',
        reason
      });
      closeDialog();
      render();
      toast(recorded.replaces?.length ?
        `수동 근무를 저장했습니다. 겹친 기존 기록 ${recorded.replaces.length}건은 이력에 보관했습니다.` :
        '수동 근무를 저장했습니다.');
      return;
    }
    if (type === 'payroll') {
      await run('attendance.payroll', {
        ...values,
        expected_net: Number(values.expected_net),
        received_net: values.received_net === '' ? null : Number(values.received_net)
      });
    }
    if (type === 'secret') {
      delete values['secret-kind'];
      await run('sensitive.save', values);
    }
    if (type === 'attendance-rules') {
      const rules = {...values};
      for (const key of ['enabled','early_enabled','lunch_enabled','preparation_enabled']) rules[key] = values[key] === 'true';
      await run('attendance.rules', rules);
      render();
      toast('근무시간 산정 기준을 저장했습니다. 기존 기록 합계에도 적용됩니다.');
      return;
    }
    if (type === 'settings') {
      await run('core.settings', {
        weekly_limit: Math.round(Number(values.weekly_hours) * 60),
        notifications: values.notifications === 'true',
        idle_minutes: Number(values.idle_minutes)
      });
      render();
      toast('설정을 저장했습니다.');
      return;
    }
    if (type === 'order-update' || type === 'receive') {
      showOrder(id);
      render();
      return;
    }
    closeDialog();
    render();
    toast('저장했습니다.');
  } catch (error) {
    const node = form.querySelector('.form-error') || document.querySelector(
      '#dialog-content .form-error');
    if (node) node.textContent = error.message;
    else toast(error.message || '처리하지 못했습니다.');
  }
});
document.addEventListener('change', async event => {
  const input = event.target;
  if (input.name === 'saved-weekly') {
    const id = input.value;
    input.value = weekly.draft?.id || '';
    if (id) {
      try {
        await loadWeeklyMeeting(`weekly-meetings/${encodeURIComponent(id)}`);
      } catch (error) {
        toast(error.message);
      }
    }
    return;
  }
  const taskFilters = {'task-priority':'taskPriority','task-date':'taskDate','task-date-from':'taskDateFrom','task-date-to':'taskDateTo'};
  if (taskFilters[input.name]) {
    if (input.name.startsWith('task-date-') && !input.checkValidity()) {
      input.reportValidity();
      return;
    }
    state[taskFilters[input.name]] = input.value;
    render();
    return;
  }
  if (input.name === 'task-category') {
    state.taskCategory = input.value;
    render();
    return;
  }
  if (input.name === 'secret-kind') {
    showSecret(input.value);
    return;
  }
  if (input.name === 'bom_id' && input.closest('[data-form="assembly"]')) {
    renderLosses();
    return;
  }
  if (input.name === 'item_id' && input.closest('.purchase-line')) {
    const item = data.items.find(i => i.id === input.value);
    if (item) input.closest('.purchase-line').querySelector('[name="name"]').value = item
      .name;
    return;
  }
  if (input.name === 'saved-report') {
    if (reportDirty && !confirm('저장하지 않은 편집 내용을 버리고 보고서를 전환할까요?')) {
      input.value = currentReport;
      return;
    }
    loadReport(data.reports.find(r => r.id === input.value) || {
      date: data.today,
      daily: [],
      planned: [],
      note: ''
    });
    render();
    return;
  }
  if (input.dataset.upload) {
    const file = input.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast('5MB 이하의 파일을 선택해주세요.');
      input.value = '';
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 32768) binary += String
        .fromCharCode(...bytes.subarray(offset, offset + 32768));
      await run('purchasing.document', {
        order_id: input.dataset.order,
        name: file.name,
        kind: input.dataset.upload,
        content: btoa(binary)
      });
      showOrder(input.dataset.order);
      render();
      toast('증빙을 암호화 저장했습니다.');
    } catch (error) {
      toast(error.message || '파일을 저장하지 못했습니다.');
    } finally {
      input.value = '';
    }
  }
});
document.addEventListener('whoiam-report-change', () => {
  reportDirty = true;
});
document.addEventListener('input', event => {
  const {name, value} = event.target;
  if (name === 'weekly-start') weekly.start = value;
  if (name === 'weekly-end') weekly.end = value;
  if (name === 'weekly-body') {
    weekly.draft.body = value;
    weekly.dirty = true;
  }
});
document.addEventListener('toggle', event => {
  if (event.target.matches('.weekly-sources') && event.target.isConnected) {
    weekly.sourcesOpen = event.target.open;
  }
}, true);
document.getElementById('view-toggle').addEventListener('click', () => {
  state.compact = !state.compact;
  document.body.classList.toggle('compact-mode', state.compact);
  document.getElementById('view-toggle').setAttribute('aria-label', state.compact ?
    '넓은 화면으로 보기' : '작은 화면으로 보기');
  render();
});
document.getElementById('flow-dialog').addEventListener('close', () => {
  clearCredentialView();
  document.getElementById('dialog-content').innerHTML = '';
});
window.addEventListener('hashchange', () => {
  hideCredentialView();
  const page = location.hash.slice(1);
  if (pageItems.some(row => row[0] === page) && page !== state.page) {
    state.page = page;
    render();
  }
});
async function boot() {
  try {
    const access = new URLSearchParams(location.hash.slice(1)).get('access');
    if (access) {
      history.replaceState(null, '', '#home');
      await api('session', {
        token: access
      });
    }
    await refresh();
  } catch (error) {
    connection.error = '서버가 실행 중인지 확인해주세요. 정적 목업 주소에서는 실제 업무 API를 사용할 수 없습니다.';
    render();
  }
}
if (pageItems.some(row => row[0] === location.hash.slice(1))) state.page = location.hash.slice(1);
async function poll() {
  if (state.busy || state.draggedTask) return;
  try {
    if (state.page === 'help' || document.hidden || document.getElementById('flow-dialog').open) {
      const status = await api('status');
      connection = {
        ...connection,
        ...status
      };
      updateNotice();
      if (status.locked) {
        data = null;
        clearPrivateView();
        if (state.page !== 'help') render();
      }
      return;
    }
    const previous = new Set((data?.alerts || []).map(row =>
      `${row.target}:${row.id||''}:${row.title}`));
    await refresh(false);
    if (connection.locked) {
      render();
      return;
    }
    const arrived = (data?.alerts || []).filter(row => !previous.has(
      `${row.target}:${row.id||''}:${row.title}`));
    if (arrived.length && data.settings.notifications) toast(`새 확인 항목 ${arrived.length}건이 있습니다.`);
    if (!(state.page === 'records' && ['report', 'weekly', 'calendar'].includes(state.recordTab)) && !document
      .querySelector('form:focus-within')) render();
  } catch (error) {
    if (connection.locked) render();
  }
}
setInterval(poll, 60000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hideCredentialView();
  if (!document.hidden) poll();
});
window.addEventListener('blur', hideCredentialView);
window.addEventListener('pagehide', hideCredentialView);
boot();
