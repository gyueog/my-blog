# Build 서브에이전트 지침 — 네온 할 일 (neon-tasks)

너는 **구현만** 한다. 사용자가 `apps/neon-tasks/spec.md`를 승인했다.

## 할 일

1. `apps/neon-tasks/spec.md`를 처음부터 끝까지 읽고 그대로 구현한다. spec과 다르게 해야 할 이유가 생기면 바꾸지 말고 보고서에 적는다.
2. 저장소 루트의 `CLAUDE.md`와 `css/style.css`의 색 변수(`:root`, `[data-theme="light"]`)를 참고해 블로그와 같은 네온 테마로 만든다. 앞선 앱 `apps/neon-merge/`의 `index.html`·`main.js`에서 테마 처리 방식(블로그 `theme` 키 읽기, 화면이 번쩍이지 않게 `<head>`에서 먼저 적용)을 참고해도 된다. 그 파일들은 고치지 않는다.

## 수정해도 되는 범위

- `apps/neon-tasks/` 안에 spec의 "파일 구조"에 적힌 파일만 만든다: `index.html`, `style.css`, `tasks.js`, `main.js`, `preview.svg`.
- 그 밖의 파일은 만들거나 고치거나 지우지 않는다. 특히 `index.html`(블로그 메인), `css/`, `js/`, `posts/`, `apps/neon-merge/`, `CLAUDE.md`, `spec.md`, `briefs/`는 건드리지 않는다.
- git 커밋·push를 하지 않는다.

## 꼭 지킬 것

- TodoMVC, Todoist 등 특정 앱의 디자인·문구를 따라 하지 않는다.
- HTML, CSS, JavaScript만 쓴다. 외부 라이브러리, CDN, 웹폰트는 쓰지 않는다.
- 경로는 모두 상대 경로로 쓴다(`/`로 시작하는 경로 금지).
- 앱 페이지에 블로그로 돌아가는 링크(`../../index.html`)를 둔다.
- 주석과 화면 문구는 한국어로 쓴다. 들여쓰기는 2칸, 세미콜론을 붙이고, `const`/`let`만 쓴다.
- 사용자 입력은 `textContent`/`setAttribute`로만 넣는다. `innerHTML`은 쓰지 않는다.
- 색은 CSS 변수로만 정의한다. 블로그의 `localStorage` `theme` 키에 맞춰 낮 모드를 지원한다.
- 모바일 360px에서 다 보이고 가로 스크롤이 없어야 한다. 누르는 영역은 44px 이상이다.
- `tasks.js`는 DOM과 브라우저 전역 없이 ES 모듈로 만들어 node에서 `import`할 수 있게 한다.

## 확인

`node`(v16)가 있다. 저장소 밖 임시 폴더(예: `%TEMP%\neon-tasks-test\`)에 시험 스크립트를 두고 `tasks.js`를 `import`해서 다음 규칙을 직접 시험한다. node에서 ES 모듈을 쓰려면 `.mjs` 확장자로 쓰고, `file://` URL로 import한다.

- 추가: 빈 문자열과 공백은 거부, 100자는 추가, 101자는 거부, 새 항목은 맨 앞
- 토글과 삭제
- `clearDone`, `remainingCount`
- `parse`: 깨진 값과 일부 오류 항목
- 원본 배열이 바뀌지 않는지

시험 스크립트는 저장소에 남기지 않는다.

## 보고

한국어로 10줄 이내로 쓴다: 만든 파일, spec과 달라진 점(있다면), 직접 시험한 것과 결과, 확인하지 못한 것.
