// 네온 할 일 — 순수 로직 (DOM·브라우저 전역 없음)
// 모든 함수는 원본 배열을 바꾸지 않고 새 배열을 돌려준다.

export const MAX_LENGTH = 100;

// 항목 하나가 올바른 형식인지 확인한다
function isValidTask(item) {
  if (item === null || typeof item !== 'object' || Array.isArray(item)) return false;
  if (typeof item.id !== 'string' || item.id === '') return false;
  if (typeof item.text !== 'string') return false;
  const length = item.text.trim().length;
  if (length < 1 || length > MAX_LENGTH) return false;
  return typeof item.done === 'boolean';
}

// 할 일 추가: 성공하면 맨 앞에 넣는다. error는 'empty' / 'too-long' / null
export function addTask(list, text, id) {
  const value = typeof text === 'string' ? text.trim() : '';
  if (value === '') return { list, error: 'empty' };
  if (value.length > MAX_LENGTH) return { list, error: 'too-long' };
  const task = { id: String(id), text: value, done: false };
  return { list: [task, ...list], error: null };
}

// 완료 토글: 해당 id의 done만 뒤집고 순서는 그대로 둔다
export function toggleTask(list, id) {
  return list.map((task) => (task.id === id ? { ...task, done: !task.done } : task));
}

// 삭제: id가 일치하는 항목을 뺀다
export function removeTask(list, id) {
  return list.filter((task) => task.id !== id);
}

// 완료한 항목 모두 지우기
export function clearDone(list) {
  return list.filter((task) => !task.done);
}

// 남은(미완료) 항목 수
export function remainingCount(list) {
  return list.filter((task) => !task.done).length;
}

// 저장용 문자열로 바꾼다
export function serialize(list) {
  return JSON.stringify(list.map((task) => ({ id: task.id, text: task.text, done: task.done })));
}

// 저장값을 불러온다: 깨진 값이면 [], 형식 오류 항목은 건너뛰고 id 중복은 첫 항목만 남긴다
export function parse(raw) {
  if (typeof raw !== 'string') return [];
  let data;
  try {
    data = JSON.parse(raw);
  } catch (error) {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const seen = new Set();
  const result = [];
  for (const item of data) {
    if (!isValidTask(item) || seen.has(item.id)) continue;
    seen.add(item.id);
    result.push({ id: item.id, text: item.text, done: item.done });
  }
  return result;
}

// 새 id 만들기 (생성 시각 + 난수). 목록 안에서 겹치지 않게 다시 뽑는다.
export function createId(list, now, random) {
  const ids = new Set(list.map((task) => task.id));
  let id = '';
  do {
    id = `${now.toString(36)}-${Math.floor(random() * 1e6).toString(36)}`;
  } while (ids.has(id));
  return id;
}
