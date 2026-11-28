// 네온 머지 — 순수 게임 로직 (DOM을 쓰지 않는다)
// 판은 4×4 숫자 배열이고 빈칸은 0이다. 모든 함수는 원본 배열을 바꾸지 않고 새 배열을 돌려준다.

export const SIZE = 4;
export const DIRECTIONS = ['left', 'right', 'up', 'down'];

// 빈 판을 만든다
export function createEmptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
}

// 판을 깊은 복사한다
export function cloneBoard(board) {
  return board.map((row) => row.slice());
}

// 새 게임 판: 빈 판에 새 타일 2개
export function createBoard(rand = Math.random) {
  return addRandomTile(addRandomTile(createEmptyBoard(), rand), rand);
}

// 방향에 따라 줄 하나의 칸 좌표를 "앞"에서 "뒤" 순서로 돌려준다
function lineCells(dir, index) {
  const cells = [];
  for (let k = 0; k < SIZE; k += 1) {
    if (dir === 'left') cells.push([index, k]);
    else if (dir === 'right') cells.push([index, SIZE - 1 - k]);
    else if (dir === 'up') cells.push([k, index]);
    else cells.push([SIZE - 1 - k, index]);
  }
  return cells;
}

// 줄 하나를 앞쪽으로 밀고 합친다.
// values: 앞에서부터의 숫자 배열 → { line, gained, steps }
// steps: 원래 위치(from)가 어디(to)로 갔는지, 합쳐졌는지(merged)
export function slideLine(values) {
  const tiles = [];
  values.forEach((value, pos) => {
    if (value !== 0) tiles.push({ value, pos });
  });

  const line = Array(values.length).fill(0);
  const steps = [];
  let gained = 0;
  let target = 0;
  let k = 0;

  while (k < tiles.length) {
    const current = tiles[k];
    const next = tiles[k + 1];
    if (next && next.value === current.value) {
      // 같은 숫자 두 개를 하나로 합친다 (합쳐진 타일은 이번 이동에서 다시 합치지 않는다)
      const merged = current.value * 2;
      line[target] = merged;
      gained += merged;
      steps.push({ from: current.pos, to: target, merged: true });
      steps.push({ from: next.pos, to: target, merged: true });
      k += 2;
    } else {
      line[target] = current.value;
      steps.push({ from: current.pos, to: target, merged: false });
      k += 1;
    }
    target += 1;
  }

  return { line, gained, steps };
}

// 판 전체를 한 방향으로 민다.
// → { board, gained, moved, moves }
// moves: 화면 애니메이션용 [{ from: [r, c], to: [r, c], merged }]
export function move(board, dir) {
  if (!DIRECTIONS.includes(dir)) {
    throw new Error(`알 수 없는 방향: ${dir}`);
  }

  const next = createEmptyBoard();
  const moves = [];
  let gained = 0;
  let moved = false;

  for (let i = 0; i < SIZE; i += 1) {
    const cells = lineCells(dir, i);
    const values = cells.map(([r, c]) => board[r][c]);
    const result = slideLine(values);

    result.line.forEach((value, k) => {
      const [r, c] = cells[k];
      next[r][c] = value;
      if (value !== values[k]) moved = true;
    });

    result.steps.forEach((step) => {
      moves.push({ from: cells[step.from], to: cells[step.to], merged: step.merged });
    });
    gained += result.gained;
  }

  return { board: next, gained, moved, moves };
}

// 빈칸 좌표 목록
export function emptyCells(board) {
  const cells = [];
  board.forEach((row, r) => {
    row.forEach((value, c) => {
      if (value === 0) cells.push([r, c]);
    });
  });
  return cells;
}

// 빈칸 하나에 새 타일(90% 2, 10% 4)을 놓은 새 판을 돌려준다.
// rand: 0 이상 1 미만을 돌려주는 함수 (테스트할 때 바꿔 넣을 수 있다)
// 빈칸이 없으면 복사본을 그대로 돌려준다.
export function addRandomTile(board, rand = Math.random) {
  const next = cloneBoard(board);
  const cells = emptyCells(board);
  if (cells.length === 0) return next;

  const index = Math.min(cells.length - 1, Math.floor(rand() * cells.length));
  const [r, c] = cells[index];
  next[r][c] = rand() < 0.9 ? 2 : 4;
  return next;
}

// 새 타일이 놓인 칸을 찾는다 (이전 판에서 빈칸이었고 새 판에서 숫자가 있는 칸)
export function findNewTile(before, after) {
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (before[r][c] === 0 && after[r][c] !== 0) return [r, c];
    }
  }
  return null;
}

// 아직 움직일 수 있는지: 빈칸이 있거나, 가로·세로로 이웃한 같은 숫자가 있으면 true
export function canMove(board) {
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const value = board[r][c];
      if (value === 0) return true;
      if (c + 1 < SIZE && board[r][c + 1] === value) return true;
      if (r + 1 < SIZE && board[r + 1][c] === value) return true;
    }
  }
  return false;
}

// 저장된 판이 올바른 모양인지 검사한다 (4×4, 0 또는 2 이상의 2의 거듭제곱)
export function isValidBoard(board) {
  if (!Array.isArray(board) || board.length !== SIZE) return false;
  return board.every((row) => Array.isArray(row) && row.length === SIZE && row.every(isTileValue));
}

function isTileValue(value) {
  if (!Number.isInteger(value) || value < 0) return false;
  if (value === 0) return true;
  return value >= 2 && (value & (value - 1)) === 0;
}
