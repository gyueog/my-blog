---
title: 다크 모드를 만들며 배운 것
date: 2026-11-20
tags: [개발, CSS]
description: CSS 변수 하나로 테마를 바꾸고, 첫 화면이 번쩍이지 않게 하는 방법.
---

다크 모드는 생각보다 단순하게 만들 수 있었습니다. 핵심은 **색을 한곳에서만 정의하는 것**입니다.

## 색은 CSS 변수로

모든 색을 `:root`에 변수로 두고, 다크 모드에서는 변수 값만 바꿉니다.

```css
:root {
  --bg: #ffffff;
  --text: #1f2328;
}

[data-theme="dark"] {
  --bg: #0f1115;
  --text: #e6e8eb;
}

body {
  background: var(--bg);
  color: var(--text);
}
```

## 첫 화면 깜빡임 막기

테마를 정하는 스크립트를 `<head>` 안에서 가장 먼저 실행해야 합니다.
늦게 실행하면 밝은 화면이 잠깐 보였다가 어두워집니다.

```javascript
const saved = localStorage.getItem('theme');
const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.dataset.theme = saved || (dark ? 'dark' : 'light');
```

## 체크리스트

- 글자와 배경의 명암 대비가 충분한가
- 코드 블록과 표도 어두운 색으로 바뀌는가
- 운영체제 설정을 기본값으로 따르는가
