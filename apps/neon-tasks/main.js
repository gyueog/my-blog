// 네온 할 일 — 화면 그리기, 이벤트 처리, 저장, 알림, 테마 버튼
import {
  MAX_LENGTH,
  addTask,
  toggleTask,
  removeTask,
  clearDone,
  remainingCount,
  serialize,
  parse,
  createId,
} from './tasks.js';

const KEY_ITEMS = 'neon-tasks:items';
const KEY_THEME = 'theme';

const els = {
  form: document.getElementById('add-form'),
  input: document.getElementById('task-input'),
  error: document.getElementById('form-error'),
  list: document.getElementById('task-list'),
  empty: document.getElementById('empty'),
  status: document.getElementById('status'),
  clear: document.getElementById('clear-done'),
  live: document.getElementById('live'),
  themeToggle: document.getElementById('theme-toggle'),
};

let tasks = [];

/* ------------------------------------------------------------
   저장소 (접근이 막혀도 메모리 상태로 계속 동작)
   ------------------------------------------------------------ */
function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    // 저장하지 못해도 화면은 그대로 쓴다
  }
}

function save() {
  writeStorage(KEY_ITEMS, serialize(tasks));
}

/* ------------------------------------------------------------
   알림 (aria-live)
   ------------------------------------------------------------ */
let announceTimer = 0;

function announce(message) {
  // 같은 문장이 연달아 와도 읽히도록 비웠다가 넣는다
  els.live.textContent = '';
  clearTimeout(announceTimer);
  announceTimer = setTimeout(() => {
    els.live.textContent = message;
  }, 50);
}

/* ------------------------------------------------------------
   화면 그리기
   ------------------------------------------------------------ */
function createTaskItem(task, isNew) {
  const li = document.createElement('li');
  li.className = 'task';
  li.dataset.id = task.id;
  if (task.done) li.classList.add('is-done');
  if (isNew) li.classList.add('is-new');

  const label = document.createElement('label');
  label.className = 'task-label';

  const check = document.createElement('input');
  check.type = 'checkbox';
  check.className = 'task-check';
  check.checked = task.done;

  const text = document.createElement('span');
  text.className = 'task-text';
  text.textContent = task.text;

  label.append(check, text);

  const del = document.createElement('button');
  del.type = 'button';
  del.className = 'delete-button';
  del.setAttribute('aria-label', `‘${task.text}’ 삭제`);
  del.textContent = '✕';

  li.append(label, del);
  return li;
}

function renderList(newId) {
  const items = tasks.map((task) => createTaskItem(task, task.id === newId));
  els.list.replaceChildren(...items);
}

function renderStatus() {
  let message = '할 일을 적어 보세요';
  if (tasks.length > 0) {
    const left = remainingCount(tasks);
    message = left === 0 ? '모두 끝냈어요' : `남은 할 일 ${left}개`;
  }
  els.status.textContent = `// ${message}`;
  els.empty.hidden = tasks.length > 0;
  els.list.hidden = tasks.length === 0;
  els.clear.disabled = !tasks.some((task) => task.done);
}

function render(newId) {
  renderList(newId);
  renderStatus();
}

function findItem(id) {
  return Array.from(els.list.children).find((li) => li.dataset.id === id) || null;
}

/* ------------------------------------------------------------
   동작
   ------------------------------------------------------------ */
function showError(message) {
  els.error.textContent = message;
  els.error.hidden = false;
  announce(message);
}

function hideError() {
  els.error.hidden = true;
  els.error.textContent = '';
}

function onSubmit(event) {
  event.preventDefault();
  const id = createId(tasks, Date.now(), Math.random);
  const result = addTask(tasks, els.input.value, id);
  if (result.error === 'empty') {
    showError('내용을 입력해 주세요');
    els.input.focus();
    return;
  }
  if (result.error === 'too-long') {
    showError(`${MAX_LENGTH}자까지 쓸 수 있어요`);
    els.input.focus();
    return;
  }
  hideError();
  tasks = result.list;
  save();
  render(id);
  els.input.value = '';
  els.input.focus();
  announce(`‘${tasks[0].text}’ 추가됨`);
}

function onListChange(event) {
  const check = event.target;
  if (!check.classList.contains('task-check')) return;
  const li = check.closest('.task');
  const id = li.dataset.id;
  tasks = toggleTask(tasks, id);
  save();
  const task = tasks.find((item) => item.id === id);
  // 다시 그리지 않고 해당 항목만 바꿔 포커스를 지킨다
  li.classList.toggle('is-done', task.done);
  check.checked = task.done;
  renderStatus();
  announce(`‘${task.text}’ ${task.done ? '완료로 표시' : '진행 중으로 표시'}`);
}

function onListClick(event) {
  const button = event.target.closest('.delete-button');
  if (!button) return;
  const li = button.closest('.task');
  const id = li.dataset.id;
  const index = tasks.findIndex((item) => item.id === id);
  if (index === -1) return;
  const removed = tasks[index];
  tasks = removeTask(tasks, id);
  save();
  render(null);

  // 포커스: 다음 항목의 삭제 버튼 → 이전 항목 → 입력칸
  const next = tasks[index] || tasks[index - 1];
  const target = next ? findItem(next.id) : null;
  if (target) target.querySelector('.delete-button').focus();
  else els.input.focus();
  announce(`‘${removed.text}’ 삭제됨`);
}

function onClearDone() {
  const before = tasks.length;
  tasks = clearDone(tasks);
  const count = before - tasks.length;
  if (count === 0) return;
  save();
  render(null);
  // 버튼이 disabled가 되어 포커스를 잃으므로 입력칸으로 옮긴다
  els.input.focus();
  announce(`완료한 항목 ${count}개 지움`);
}

/* ------------------------------------------------------------
   테마 (블로그와 같은 theme 키를 읽고 쓴다)
   ------------------------------------------------------------ */
function applyTheme(theme) {
  const value = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = value;
  const meta = document.querySelector('meta[name="theme-color"]');
  // 색은 style.css의 --bg 값을 그대로 읽어 쓴다
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  if (meta && bg) meta.setAttribute('content', bg);
  const label = value === 'dark' ? '낮 모드로 전환' : '네온 모드로 전환';
  els.themeToggle.setAttribute('aria-label', label);
  els.themeToggle.setAttribute('title', label);
}

function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  writeStorage(KEY_THEME, next);
  applyTheme(next);
}

function onStorage(event) {
  if (event.key === KEY_THEME) applyTheme(event.newValue);
}

/* ------------------------------------------------------------
   시작
   ------------------------------------------------------------ */
function init() {
  applyTheme(readStorage(KEY_THEME));
  tasks = parse(readStorage(KEY_ITEMS));
  render(null);

  els.form.addEventListener('submit', onSubmit);
  els.input.addEventListener('input', hideError);
  els.list.addEventListener('change', onListChange);
  els.list.addEventListener('click', onListClick);
  els.clear.addEventListener('click', onClearDone);
  els.themeToggle.addEventListener('click', toggleTheme);
  window.addEventListener('storage', onStorage);
}

init();
