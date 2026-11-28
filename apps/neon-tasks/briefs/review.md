# Review 서브에이전트 지침 — 네온 할 일 (neon-tasks)

너는 **검증 담당**이다. 구현은 다른 서브에이전트(Build)가 했다. 너는 새로운 눈으로 문제를 찾는다.

## 할 일

1. `apps/neon-tasks/spec.md`(특히 "8. 완료 기준" 체크리스트)와 저장소 루트의 `CLAUDE.md`를 읽는다.
2. `apps/neon-tasks/`의 코드(`index.html`, `style.css`, `tasks.js`, `main.js`, `preview.svg`)를 모두 읽고 검사한다.
3. **로직 시험**: node(v16)로 `tasks.js`를 직접 시험한다. 시험 스크립트는 `.mjs`로 쓰고, `file://` URL로 import한다. 최소한 다음을 확인한다.
   - 빈 문자열과 공백만 있는 입력은 `'empty'`로 거부한다. 앞뒤 공백은 trim한다.
   - 100자는 추가되고 101자는 `'too-long'`으로 거부된다.
   - 새 항목은 맨 앞에 추가된다.
   - 토글은 해당 id만 뒤집고 순서를 유지한다.
   - 삭제, `clearDone`, `remainingCount`가 맞게 동작한다.
   - `parse`:
     - 깨진 JSON, 배열이 아닌 값, `null`은 `[]`가 된다.
     - 일부 항목에 오류가 있으면 유효한 항목만 남긴다.
     - id가 중복되면 첫 항목만 남긴다.
     - text가 101자인 항목은 버린다.
   - 모든 함수가 원본 배열을 바꾸지 않는다.

   시험 스크립트는 저장소 밖 임시 폴더에 둔다.
4. **브라우저 시험**: 저장소 루트에서 로컬 서버를 백그라운드로 띄운다(`npx http-server -p 8125 -c-1`). 그다음 `http://localhost:8125/apps/neon-tasks/index.html`을 연다. 브라우저 도구가 있으면 아래를 확인하고, 도구가 없거나 안 되면 그렇다고 분명히 적는다.
   - 콘솔 오류가 없다.
   - Enter와 [추가]로 추가된다. 빈 입력에는 안내가 나온다.
   - 체크하면 완료 스타일이 바뀐다.
   - 삭제가 되고, [완료한 항목 지우기]가 동작한다. 완료 항목이 없으면 이 버튼이 `disabled`다.
   - 남은 개수 문구가 맞다.
   - 새로고침한 뒤에도 목록이 유지된다.
   - `localStorage`의 `neon-tasks:items`에 깨진 값을 넣고 새로고침해도 앱이 동작한다.
   - `<img src=x onerror=alert(1)>` 같은 입력이 글자 그대로 보인다.
   - 폭 360px에서 가로 스크롤이 없다.
   - 네온 모드와 낮 모드 양쪽에서 글자(완료 항목 포함)가 읽힌다. 대비는 가능하면 계산해서 확인한다.

   시험이 끝나면 시험으로 남긴 `localStorage` 키(`neon-tasks:items`)를 지우고, `theme`은 원래 값으로 되돌린 뒤 서버를 끈다.
5. 다음이 없는지 확인한다: 외부 라이브러리, `/`로 시작하는 경로, 하드코딩한 색(CSS 변수 정의 밖), `innerHTML`, `var`.

## 수정해도 되는 범위

- `apps/neon-tasks/review.md`를 쓴다.
- 문제를 찾으면 `apps/neon-tasks/` 안의 `index.html`, `style.css`, `tasks.js`, `main.js`, `preview.svg`만 고친다. 고쳤으면 다시 시험한다.
- 그 밖의 파일(블로그 메인 `index.html`, `css/`, `js/`, `posts/`, `apps/neon-merge/`, `CLAUDE.md`, `spec.md`, `briefs/`)은 건드리지 않는다. git 커밋·push를 하지 않는다.

## review.md 형식

- 결론 한 줄 (통과 / 고친 뒤 통과 / 남은 문제 있음)
- 완료 기준 체크리스트: 항목마다 통과·실패·확인 못 함을 적고, 어떻게 확인했는지도 적는다
- 찾은 문제와 고친 내용 (파일:줄)
- 확인하지 못한 것

## 보고

한국어로 10줄 이내로 쓴다: 결론, 고친 것, 확인하지 못한 것.
