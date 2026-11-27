// 다크/라이트 모드 전환
// <head>에서 가장 먼저(모듈이 아닌 일반 스크립트로) 실행해 첫 화면 깜빡임을 막는다.
(function () {
  const KEY = 'theme';
  const COLORS = { light: '#ffffff', dark: '#0f1115' };
  const root = document.documentElement;
  const media = window.matchMedia('(prefers-color-scheme: dark)');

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
      const label = theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환';
      button.setAttribute('aria-label', label);
      button.title = label;
    }
  }

  apply(getSaved() || (media.matches ? 'dark' : 'light'));

  // 사용자가 직접 고른 적이 없으면 운영체제 설정 변경을 따라간다
  media.addEventListener('change', (event) => {
    if (!getSaved()) apply(event.matches ? 'dark' : 'light');
  });

  document.addEventListener('DOMContentLoaded', () => {
    apply(root.dataset.theme);
    document.getElementById('theme-toggle').addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      save(next);
      apply(next);
    });
  });
})();
