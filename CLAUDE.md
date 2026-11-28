## 프로젝트 개요

마크다운 기반 블로그 + 미니 웹앱 포트폴리오. HTML, CSS, JavaScript만 사용

## 작업 사이클

사용자가 웹앱 주제를 요청하면 다음 순서로 진행한다

1. **Plan** - 서브에이전트를 만들어 계획을 작성한다. 어떤 웹앱을 만들지, 파일 구조는 어떻게 할지 정리한다. 작성한 계획은 `spec.md`로 작성하며, 사용자 승인을 받는다.
2. **Build** - 서브에이전트를 만들어 구현한다. 웹앱은 `/apps/{앱이름}/` 폴더에 독립적으로 만든다. 블로그의 다른 파일을 건드리지 않는다.
3. **Review** - 별도 서브에이전트를 만들어 검증한다. 브라우저에서 정상 동작하는지, 코드에 문제가 없는지 확인하고 `review.md`를 작성한다. 문제가 있으면 수정한다.
4. **Embed** - 블로그 메인 페이지(`index.html`)에 웹앱 카드를 추가한다. 카드에는 제목, 설명, 미리보기 이미지 또는 iframe을 넣는다. 깃 커밋한다.

## 서브에이전트 규칙

- 서브에이전트에게 작업을 넘길 때 전용 지침 파일(`.md`)을 만들어 전달한다.
- Build 서브에이전트와 Review 서브에이전트는 반드시 분리한다.
- 서브에이전트는 지침 파일에 명시된 범위만 수정한다.

## 웹앱 규칙

- 모든 웹앱은 `/apps/{앱이름}/` 폴더 안에 자체 완결한다.
- 외부 라이브러리 사용을 최소화한다. CDN은 허용한다.
- 모바일에서도 사용할 수 있어야 한다.

## 로컬에서 실행하기

`fetch()`는 `file://`로 연 페이지에서 동작하지 않으므로, 반드시 로컬 서버로 연다.
이 컴퓨터에는 Python이 설치되어 있지 않고 Node.js(v16)가 있으므로 다음을 쓴다:

```powershell
npx http-server -p 8000 -c-1
```

(Python이 있다면 `python -m http.server 8000`도 된다.)

그다음 브라우저에서 `http://localhost:8000` 을 연다.

## 배포 (GitHub Pages)

- 저장소: https://github.com/gyueog/my-blog (공개)
- 사이트: https://gyueog.github.io/my-blog/
- Pages 설정: `main` 브랜치의 루트(`/`)를 그대로 배포한다. 빌드 단계나 GitHub Actions는 없다.

### 배포하는 방법

`main`에 push하면 1~2분 뒤 사이트에 자동으로 반영된다.

```powershell
git add -A
git commit -m "변경 내용 설명"
git push
```

배포 상태 확인 (`built`가 나오면 완료, `errored`면 실패):

```powershell
gh api repos/gyueog/my-blog/pages/builds/latest --jq .status
```

### 배포할 때 지킬 것

- **`.nojekyll` 파일을 지우지 않는다.** 이 파일이 없으면 GitHub Pages가 Jekyll로 front matter가 있는 `.md` 글을 HTML로 바꿔 버려서, 블로그가 원본 `.md`를 불러오지 못한다.
- **경로는 모두 상대 경로로 쓴다** (`css/style.css`, `posts/index.json`). 사이트가 도메인 루트가 아니라 `/my-blog/` 아래에 있으므로, `/css/style.css`처럼 `/`로 시작하는 경로는 배포 후에 깨진다. 웹앱 안의 경로와 블로그에서 웹앱을 가리키는 링크(`apps/{앱이름}/`)도 마찬가지다.
- 저장소가 공개이므로 비밀 정보(API 키, 개인 정보)를 커밋하지 않는다. `.env` 등은 `.gitignore`에 들어 있다.
- push하기 전에 로컬 서버로 먼저 확인하고, push한 뒤에는 실제 사이트에서도 열어 본다.

## 규칙

- 승인 없이 구현을 시작하지 않는다.
- 막히면 사용자에게 알린다.
