// 네온(검은 배경) / 낮 모드 전환
// <head>에서 가장 먼저(모듈이 아닌 일반 스크립트로) 실행해 첫 화면 깜빡임을 막는다.
// 기본은 네온 테마이고, 사용자가 낮 모드를 고르면 그 선택을 기억한다.
(function () {
  const KEY = 'theme';
  const COLORS = { dark: '#050507', light: '#f6f6fa' };
  const root = document.documentElement;

  function getSaved() {
    try {
      const value = localStorage.getItem(KEY);
      return value === 'dark' || value === 'light' ? value : null;
    } catch {
      return null; // 저장소를 쓸 수 없는 환경
    }
  }

  function save(theme) {
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      // 저장하지 못해도 이번 화면에는 적용한다
    }
  }

  function apply(theme) {
    root.dataset.theme = theme;

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', COLORS[theme]);

    const button = document.getElementById('theme-toggle');
    if (button) {
      const label = theme === 'dark' ? '낮 모드로 전환' : '네온 모드로 전환';
      button.setAttribute('aria-label', label);
      button.title = label;
    }
  }

  apply(getSaved() || 'dark');

  document.addEventListener('DOMContentLoaded', () => {
    apply(root.dataset.theme);
    document.getElementById('theme-toggle').addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      save(next);
      apply(next);
    });
  });
})();
