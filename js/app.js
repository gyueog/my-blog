// 라우팅, 글 불러오기, 화면 그리기
import { parseFrontMatter, renderMarkdown, escapeHtml } from './markdown.js';

const SITE_TITLE = 'My Blog';
const POSTS_DIR = 'posts/';
const CHARS_PER_MINUTE = 500; // 한국어 기준 대략적인 읽기 속도

const main = document.getElementById('main');
const tagCloud = document.getElementById('tag-cloud');
const toc = document.getElementById('toc');
const tocList = document.getElementById('toc-list');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let postsPromise = null;
let renderCount = 0;

// ---------- 글 불러오기 ----------

function loadPosts() {
  if (!postsPromise) {
    postsPromise = fetchPosts().catch((err) => {
      postsPromise = null; // 다음 이동 때 다시 시도
      throw err;
    });
  }
  return postsPromise;
}

async function fetchText(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url} 파일을 불러오지 못했습니다 (${res.status})`);
  return res.text();
}

async function fetchPosts() {
  const list = JSON.parse(await fetchText(`${POSTS_DIR}index.json`));
  if (!Array.isArray(list)) throw new Error('posts/index.json 은 파일명 배열이어야 합니다.');

  const posts = await Promise.all(
    list.map(async (file) => {
      try {
        return toPost(String(file), await fetchText(POSTS_DIR + encodeURI(file)));
      } catch (err) {
        console.warn('글을 건너뜁니다:', file, err);
        return null;
      }
    })
  );

  return posts.filter(Boolean).sort((a, b) => b.date.localeCompare(a.date));
}

function toPost(file, text) {
  const { meta, body } = parseFrontMatter(text);
  const doc = new DOMParser().parseFromString(renderMarkdown(body), 'text/html');
  fixRelativeUrls(doc.body, file);
  const plain = doc.body.textContent.replace(/\s+/g, ' ').trim();
  const tags = Array.isArray(meta.tags) ? meta.tags : meta.tags ? [meta.tags] : [];

  return {
    slug: file.replace(/\.md$/i, ''),
    title: meta.title || file,
    date: typeof meta.date === 'string' ? meta.date : '',
    tags: tags.map(String),
    description: meta.description || truncate(plain, 120),
    html: doc.body.innerHTML,
    minutes: Math.max(1, Math.round(plain.length / CHARS_PER_MINUTE)),
  };
}

function truncate(text, max) {
  return text.length > max ? `${text.slice(0, max).trim()}…` : text;
}

function isRelative(url) {
  return url && !/^[a-z][a-z0-9+.-]*:/i.test(url) && !url.startsWith('/') && !url.startsWith('#');
}

// 글 안의 상대 경로를 posts/ 폴더 기준으로 바꾸고, 다른 .md 글로 가는 링크는 블로그 주소로 바꾼다
function fixRelativeUrls(container, file) {
  const postsRoot = new URL(POSTS_DIR, document.baseURI);
  const postBase = new URL(file, postsRoot);

  for (const img of container.querySelectorAll('img[src]')) {
    const src = img.getAttribute('src');
    if (isRelative(src)) img.setAttribute('src', new URL(src, postBase).href);
  }

  for (const a of container.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href');
    if (!isRelative(href)) continue;
    const target = new URL(href, postBase);
    if (target.href.startsWith(postsRoot.href) && /\.md$/i.test(target.pathname)) {
      const slug = decodeURIComponent(target.pathname.slice(postsRoot.pathname.length)).replace(/\.md$/i, '');
      a.setAttribute('href', postHref(slug));
    } else {
      a.setAttribute('href', target.href);
    }
  }
}

// ---------- 주소 ----------

function postHref(slug) {
  return `#/post/${slug.split('/').map(encodeURIComponent).join('/')}`;
}

function tagHref(tag) {
  return `#/tag/${encodeURIComponent(tag)}`;
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function parseRoute() {
  const hash = location.hash;
  if (!hash.startsWith('#/') || hash === '#/') return { name: 'list' };
  const path = hash.slice(2);
  if (path.startsWith('post/')) return { name: 'post', slug: safeDecode(path.slice(5)) };
  if (path.startsWith('tag/')) return { name: 'tag', tag: safeDecode(path.slice(4)) };
  return { name: 'notfound' };
}

// ---------- 공통 조각 ----------

function setTitle(title) {
  document.title = title ? `${title} | ${SITE_TITLE}` : SITE_TITLE;
}

function formatDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return value;
  return `${m[1]}.${m[2]}.${m[3]}`;
}

function metaHtml(post) {
  const parts = [];
  if (post.date) {
    parts.push(`<time datetime="${escapeHtml(post.date)}">${escapeHtml(formatDate(post.date))}</time>`);
  }
  parts.push(`<span>${post.minutes}분 읽기</span>`);

  const tags = post.tags.length
    ? `<ul class="tags">${post.tags
        .map((t) => `<li><a class="tag" href="${tagHref(t)}">#${escapeHtml(t)}</a></li>`)
        .join('')}</ul>`
    : '';

  return `<div class="post-meta"><p>${parts.join('<span aria-hidden="true">/</span>')}</p>${tags}</div>`;
}

function pageHeader(eyebrow, title, lead = '') {
  return `<header class="page-header">
    <p class="eyebrow">${eyebrow}</p>
    <h1>${title}</h1>
    ${lead ? `<p class="lead">${lead}</p>` : ''}
  </header>`;
}

// ---------- 사이드바 ----------

function renderTagCloud(posts, route) {
  const counts = new Map();
  for (const post of posts) {
    for (const tag of post.tags) counts.set(tag, (counts.get(tag) || 0) + 1);
  }
  const tags = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'));
  const active = route.name === 'list' ? '' : route.name === 'tag' ? route.tag : null;

  const chip = (href, label, count, isActive) =>
    `<li><a class="chip" href="${href}"${isActive ? ' aria-current="page"' : ''}>${label}<span class="count">${count}</span></a></li>`;

  tagCloud.innerHTML =
    chip('#/', '전체', posts.length, active === '') +
    tags.map(([tag, count]) => chip(tagHref(tag), `#${escapeHtml(tag)}`, count, active === tag)).join('');
}

// 글 보기에서만, 제목이 2개 이상일 때 넓은 화면 사이드바에 목차를 보여준다
function renderToc(route) {
  const headings = route.name === 'post' ? [...main.querySelectorAll('.post-body h2, .post-body h3')] : [];
  if (headings.length < 2) {
    toc.hidden = true;
    tocList.innerHTML = '';
    return;
  }
  tocList.innerHTML = headings
    .map((h) => {
      const depth = h.tagName === 'H3' ? ' class="depth-3"' : '';
      return `<li${depth}><a href="#${encodeURIComponent(h.id)}">${escapeHtml(h.textContent)}</a></li>`;
    })
    .join('');
  toc.hidden = false;
}

// ---------- 화면 ----------

function postCard(post, index) {
  const number = String(index + 1).padStart(2, '0');
  return `<li>
    <article class="post-card">
      <p class="post-card-index" aria-hidden="true">${number}</p>
      <h2 class="post-card-title"><a href="${postHref(post.slug)}">${escapeHtml(post.title)}</a></h2>
      ${post.description ? `<p class="post-card-desc">${escapeHtml(post.description)}</p>` : ''}
      ${metaHtml(post)}
    </article>
  </li>`;
}

function renderList(posts, tag) {
  const items = tag ? posts.filter((p) => p.tags.includes(tag)) : posts;
  setTitle(tag ? `#${tag}` : '');

  const header = tag
    ? pageHeader('// TAG', `#${escapeHtml(tag)}`, `${items.length}개의 글 · <a href="#/">전체 글 보기</a>`)
    : pageHeader('// INDEX', '최근 글', `총 ${items.length}개의 글`);

  const body = items.length
    ? `<ul class="post-list">${items.map(postCard).join('')}</ul>`
    : '<p class="status">아직 글이 없습니다.</p>';

  main.innerHTML = header + body;
}

function renderPost(posts, slug) {
  const index = posts.findIndex((p) => p.slug === slug);
  if (index === -1) return renderNotFound();

  const post = posts[index];
  const newer = posts[index - 1];
  const older = posts[index + 1];
  const navLink = (p, cls, label) =>
    `<a class="post-nav-link ${cls}" href="${postHref(p.slug)}">
      <span class="label">${label}</span>
      <span class="title">${escapeHtml(p.title)}</span>
    </a>`;

  setTitle(post.title);
  main.innerHTML = `
    <p class="crumb"><a href="#/">~/blog</a> / <span>${escapeHtml(post.slug)}</span></p>
    <article class="post">
      <header class="post-header">
        <h1>${escapeHtml(post.title)}</h1>
        ${metaHtml(post)}
      </header>
      <div class="post-body">${post.html}</div>
    </article>
    ${
      older || newer
        ? `<nav class="post-nav" aria-label="다른 글">
            ${older ? navLink(older, 'prev', '← 이전 글') : ''}
            ${newer ? navLink(newer, 'next', '다음 글 →') : ''}
          </nav>`
        : ''
    }`;
}

function renderNotFound() {
  setTitle('페이지를 찾을 수 없음');
  main.innerHTML = `
    <div class="notice">
      <p class="eyebrow">// 404</p>
      <h1>페이지를 찾을 수 없습니다</h1>
      <p>주소가 바뀌었거나 삭제된 글일 수 있습니다.</p>
      <p><a href="#/">글 목록으로 가기</a></p>
    </div>`;
}

function renderError(err) {
  setTitle('오류');
  const fileHint =
    location.protocol === 'file:'
      ? `<p>파일을 직접 열면 글을 불러올 수 없습니다. 이 폴더에서 아래 명령으로 로컬 서버를 실행한 뒤
         <code>http://localhost:8000</code> 으로 열어 주세요.</p>
         <pre><code>npx http-server -p 8000 -c-1</code></pre>`
      : '';
  main.innerHTML = `
    <div class="notice">
      <p class="eyebrow">// ERROR</p>
      <h1>글을 불러오지 못했습니다</h1>
      <p>${escapeHtml(err.message)}</p>
      ${fileHint}
    </div>`;
}

async function render(isNavigation = false) {
  const current = ++renderCount;
  const route = parseRoute();

  try {
    const posts = await loadPosts();
    if (current !== renderCount) return; // 그 사이에 다른 주소로 이동함
    renderTagCloud(posts, route);
    if (route.name === 'list') renderList(posts);
    else if (route.name === 'tag') renderList(posts, route.tag);
    else if (route.name === 'post') renderPost(posts, route.slug);
    else renderNotFound();
    renderToc(route);
  } catch (err) {
    if (current !== renderCount) return;
    console.error(err);
    renderError(err);
    renderToc({ name: 'error' });
  }

  if (isNavigation) {
    window.scrollTo(0, 0);
    main.focus({ preventScroll: true }); // 화면 낭독기가 새 내용부터 읽도록
  }
}

// ---------- 이벤트 ----------

// "#제목" 같은 페이지 안 링크는 주소(라우트)를 바꾸지 않고 스크롤만 한다
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  const href = link.getAttribute('href');
  if (href.startsWith('#/')) return;

  event.preventDefault();
  const target = href.length > 1 && document.getElementById(safeDecode(href.slice(1)));
  if (!target) return;
  target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: true });
});

window.addEventListener('hashchange', () => {
  if (location.hash && !location.hash.startsWith('#/')) return;
  render(true);
});

document.getElementById('year').textContent = String(new Date().getFullYear());
render();
