// 네온 머지 — 화면 그리기, 입력(키보드·스와이프), 저장, 알림, 테마 버튼
import {
  SIZE,
  createBoard,
  move,
  addRandomTile,
  findNewTile,
  canMove,
  isValidBoard,
} from './game.js';

const KEY_BEST = 'neon-merge:best';
const KEY_STATE = 'neon-merge:state';
const KEY_THEME = 'theme';
const THEME_COLORS = { dark: '#050507', light: '#f6f6fa' };
const SWIPE_MIN = 30;
const SLIDE_MS = 100;

const KEY_TO_DIR = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
};

const els = {
  board: document.getElementById('board'),
  cells: document.querySelector('.cells'),
  tiles: document.getElementById('tiles'),
  score: document.getElementById('score'),
  best: document.getElementById('best'),
  newGame: document.getElementById('new-game'),
  overlay: document.getElementById('overlay'),
  overlayTitle: document.getElementById('overlay-title'),
  overlayScore: document.getElementById('overlay-score'),
  overlayBest: document.getElementById('overlay-best'),
  retry: document.getElementById('retry'),
  hint: document.getElementById('focus-hint'),
  live: document.getElementById('live'),
  themeToggle: document.getElementById('theme-toggle'),
};

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// 게임 상태
const state = {
  board: null,
  score: 0,
  best: 0,
  over: false,
  newBest: false,
};

// 화면 타일 관리: 칸마다 타일 id, id마다 DOM 요소
let tileGrid = [];
const tileEls = new Map();
let nextTileId = 1;
const goneTiles = new Set();

/* ------------------------------------------------------------
   저장소 (실패해도 게임은 계속된다)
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
    // 저장하지 못해도 이번 판은 계속한다
  }
}

function loadBest() {
  const value = Number.parseInt(readStorage(KEY_BEST), 10);
  return Number.isInteger(value) && value > 0 ? value : 0;
}

function loadState() {
  const raw = readStorage(KEY_STATE);
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    const scoreOk = Number.isInteger(data.score) && data.score >= 0;
    const overOk = typeof data.over === 'boolean';
    if (!data || !isValidBoard(data.board) || !scoreOk || !overOk) return null;
    if (data.board.every((row) => row.every((value) => value === 0))) return null;
    return { board: data.board, score: data.score, over: !canMove(data.board) };
  } catch (error) {
    return null; // 형식이 틀리면 버리고 새 게임
  }
}

function saveState() {
  const data = { board: state.board, score: state.score, over: state.over };
  writeStorage(KEY_STATE, JSON.stringify(data));
}

function updateBest() {
  if (state.score > state.best) {
    state.best = state.score;
    state.newBest = true;
    writeStorage(KEY_BEST, String(state.best));
  }
}

/* ------------------------------------------------------------
   화면 그리기
   ------------------------------------------------------------ */
function formatNumber(value) {
  return value.toLocaleString('ko-KR');
}

function emptyGrid() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

function buildCells() {
  const fragment = document.createDocumentFragment();
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    fragment.appendChild(cell);
  }
  els.cells.replaceChildren(fragment);
}

function setTileValue(el, value) {
  el.dataset.value = String(value);
  el.classList.toggle('tile--max', value > 1024);
  el.classList.toggle('tile--long', String(value).length >= 4);
  el.firstElementChild.textContent = String(value);
}

function setTilePosition(el, r, c) {
  el.style.setProperty('--x', String(c));
  el.style.setProperty('--y', String(r));
}

function createTile(value, r, c, kind) {
  const id = nextTileId;
  nextTileId += 1;

  const el = document.createElement('div');
  el.className = 'tile';
  if (kind) el.classList.add(`tile--${kind}`);
  const inner = document.createElement('div');
  inner.className = 'tile-inner';
  el.appendChild(inner);
  setTileValue(el, value);
  setTilePosition(el, r, c);

  els.tiles.appendChild(el);
  tileEls.set(id, el);
  return id;
}

// 지난 이동에서 사라질 타일과 효과 표시를 바로 정리한다 (빠른 연속 입력 대응)
function flushGone() {
  goneTiles.forEach((id) => {
    const el = tileEls.get(id);
    if (el) el.remove();
    tileEls.delete(id);
  });
  goneTiles.clear();
  tileEls.forEach((el) => el.classList.remove('tile--new', 'tile--merged'));
}

// 판 전체를 처음부터 다시 그린다 (새 게임, 불러오기)
function renderAll(animateNew) {
  goneTiles.clear();
  tileEls.clear();
  els.tiles.replaceChildren();
  tileGrid = emptyGrid();
  state.board.forEach((row, r) => {
    row.forEach((value, c) => {
      if (value !== 0) tileGrid[r][c] = createTile(value, r, c, animateNew ? 'new' : '');
    });
  });
}

// 한 번의 이동을 애니메이션과 함께 그린다
function renderMove(result, newTile) {
  flushGone();
  const nextGrid = emptyGrid();
  const mergedTargets = new Set();

  result.moves.forEach(({ from, to, merged }) => {
    const id = tileGrid[from[0]][from[1]];
    const el = tileEls.get(id);
    if (!el) return;
    setTilePosition(el, to[0], to[1]);
    if (merged) {
      goneTiles.add(id);
      mergedTargets.add(`${to[0]},${to[1]}`);
    } else {
      nextGrid[to[0]][to[1]] = id;
    }
  });

  // 합쳐진 자리에는 새 숫자의 타일을 만든다
  mergedTargets.forEach((key) => {
    const [r, c] = key.split(',').map(Number);
    nextGrid[r][c] = createTile(state.board[r][c], r, c, 'merged');
  });

  if (newTile) {
    const [r, c] = newTile;
    nextGrid[r][c] = createTile(state.board[r][c], r, c, 'new');
  }

  tileGrid = nextGrid;

  // 미끄러짐이 끝나면 합쳐지기 전 타일을 지운다
  const delay = reducedMotion.matches ? 0 : SLIDE_MS;
  const ids = Array.from(goneTiles);
  window.setTimeout(() => {
    ids.forEach((id) => {
      if (!goneTiles.has(id)) return;
      const el = tileEls.get(id);
      if (el) el.remove();
      tileEls.delete(id);
      goneTiles.delete(id);
    });
  }, delay);
}

function renderScore() {
  els.score.textContent = formatNumber(state.score);
  els.best.textContent = formatNumber(state.best);
}

function renderOverlay(moveFocus) {
  els.overlay.hidden = !state.over;
  if (!state.over) return;
  els.overlayScore.textContent = `최종 점수 ${formatNumber(state.score)}`;
  els.overlayBest.hidden = !(state.newBest || (state.score > 0 && state.score >= state.best));
  if (moveFocus) els.retry.focus();
}

function announce(message) {
  // 같은 문장도 다시 읽히도록 비웠다가 넣는다
  els.live.textContent = '';
  window.setTimeout(() => {
    els.live.textContent = message;
  }, 50);
}

/* ------------------------------------------------------------
   게임 진행
   ------------------------------------------------------------ */
function startNewGame() {
  state.board = createBoard();
  state.score = 0;
  state.over = false;
  state.newBest = false;
  saveState();
  renderAll(true);
  renderScore();
  renderOverlay(false);
}

function handleMove(dir) {
  if (state.over) return;

  const result = move(state.board, dir);
  if (!result.moved) return; // 판이 그대로면 무시

  const before = result.board;
  state.board = addRandomTile(before);
  state.score += result.gained;
  updateBest();
  state.over = !canMove(state.board);
  saveState();

  renderMove(result, findNewTile(before, state.board));
  renderScore();

  if (state.over) {
    announce(`게임 끝. 최종 점수 ${formatNumber(state.score)}점`);
    renderOverlay(true);
  } else if (result.gained > 0) {
    announce(`점수 ${formatNumber(state.score)}, ${formatNumber(result.gained)}점 얻음`);
  }
}

/* ------------------------------------------------------------
   입력: 키보드
   ------------------------------------------------------------ */
function onKeyDown(event) {
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  const dir = KEY_TO_DIR[event.code];
  if (!dir || state.over) return;
  event.preventDefault();
  handleMove(dir);
}

/* ------------------------------------------------------------
   입력: 스와이프 (Pointer Events, 마우스 끌기 포함)
   ------------------------------------------------------------ */
let pointerStart = null;

function onPointerDown(event) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  els.board.focus({ preventScroll: true });
  pointerStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  try {
    els.board.setPointerCapture(event.pointerId);
  } catch (error) {
    // 붙잡지 못해도 pointerup은 대부분 판에서 받는다
  }
}

function onPointerUp(event) {
  if (!pointerStart || pointerStart.id !== event.pointerId) return;
  const dx = event.clientX - pointerStart.x;
  const dy = event.clientY - pointerStart.y;
  pointerStart = null;

  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
  if (Math.abs(dx) > Math.abs(dy)) handleMove(dx > 0 ? 'right' : 'left');
  else handleMove(dy > 0 ? 'down' : 'up');
}

function onPointerCancel() {
  pointerStart = null;
}

/* ------------------------------------------------------------
   포커스 안내 (iframe 안에서는 포커스가 있어야 키가 온다)
   ------------------------------------------------------------ */
function updateHint() {
  els.hint.hidden = document.hasFocus();
}

/* ------------------------------------------------------------
   테마 (블로그와 같은 theme 키를 읽고 쓴다)
   ------------------------------------------------------------ */
function applyTheme(theme) {
  const value = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = value;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLORS[value]);
  const label = value === 'dark' ? '낮 모드로 전환' : '네온 모드로 전환';
  els.themeToggle.setAttribute('aria-label', label);
  els.themeToggle.title = label;
}

function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  writeStorage(KEY_THEME, next);
  applyTheme(next);
}

function onStorage(event) {
  if (event.key === KEY_THEME) applyTheme(event.newValue);
  if (event.key === KEY_BEST) {
    const value = loadBest();
    if (value > state.best) {
      state.best = value;
      renderScore();
    }
  }
}

/* ------------------------------------------------------------
   시작
   ------------------------------------------------------------ */
function init() {
  applyTheme(readStorage(KEY_THEME));
  buildCells();

  state.best = loadBest();
  const saved = loadState();
  if (saved) {
    state.board = saved.board;
    state.score = saved.score;
    state.over = saved.over;
    updateBest();
    renderAll(false);
    renderScore();
    renderOverlay(false);
  } else {
    startNewGame();
  }

  document.addEventListener('keydown', onKeyDown);
  els.board.addEventListener('pointerdown', onPointerDown);
  els.board.addEventListener('pointerup', onPointerUp);
  els.board.addEventListener('pointercancel', onPointerCancel);
  els.newGame.addEventListener('click', () => {
    startNewGame();
    announce('새 게임을 시작했어요');
  });
  els.retry.addEventListener('click', () => {
    startNewGame();
    els.board.focus({ preventScroll: true });
    announce('새 게임을 시작했어요');
  });
  els.themeToggle.addEventListener('click', toggleTheme);
  window.addEventListener('storage', onStorage);
  window.addEventListener('focus', updateHint);
  window.addEventListener('blur', updateHint);
  updateHint();
}

init();
