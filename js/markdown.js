// 마크다운 → HTML 변환기 (외부 라이브러리 없이 직접 구현)
//
// 지원 문법: 제목, 문단, 줄바꿈, 굵게/기울임/취소선, 인라인 코드, 코드 블록,
// 목록(중첩, 체크박스), 인용문, 링크, 이미지, 수평선, 표

const LIST_RE = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const HEADING_RE = /^\s*(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;
const FENCE_RE = /^\s*(`{3,}|~{3,})\s*([\w+#.-]*)/;
const HR_RE = /^\s*([-*_])(\s*\1){2,}\s*$/;
const QUOTE_RE = /^\s*>\s?(.*)$/;
const TABLE_SEP_RE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
const ALLOWED_SCHEMES = ['http', 'https', 'mailto', 'tel'];

// 화면의 다른 요소와 겹치면 안 되는 id
const RESERVED_IDS = ['main', 'theme-toggle', 'year', 'tag-cloud', 'tags-heading', 'toc', 'toc-heading', 'toc-list'];

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalize(text) {
  return String(text)
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, '    ')
    .replace(/\u0000/g, '');
}

// ---------- front matter ----------

export function parseFrontMatter(text) {
  const src = normalize(text);
  const match = src.match(/^---\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);
  if (!match) return { meta: {}, body: src };

  const meta = {};
  for (const line of match[1].split('\n')) {
    const kv = line.match(/^\s*([\w-]+)\s*:\s*(.*)$/);
    if (kv) meta[kv[1]] = parseValue(kv[2].trim());
  }
  return { meta, body: src.slice(match[0].length) };
}

function parseValue(value) {
  if (/^\[.*\]$/.test(value)) {
    return value.slice(1, -1).split(',').map((s) => unquote(s.trim())).filter(Boolean);
  }
  return unquote(value);
}

function unquote(value) {
  return value.replace(/^(['"])(.*)\1$/, '$2');
}

// ---------- 블록 ----------

export function renderMarkdown(body) {
  const ctx = { ids: new Map(RESERVED_IDS.map((id) => [id, 1])) };
  return parseBlocks(normalize(body).split('\n'), ctx);
}

function parseBlocks(lines, ctx, tight = false) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === '') {
      i++;
      continue;
    }

    const fence = line.match(FENCE_RE);
    if (fence) {
      const close = new RegExp(`^\\s*${fence[1][0]}{${fence[1].length},}\\s*$`);
      const lang = fence[2] || '';
      const code = [];
      i++;
      while (i < lines.length && !close.test(lines[i])) {
        code.push(lines[i]);
        i++;
      }
      i++; // 닫는 펜스
      const cls = lang ? ` class="language-${escapeHtml(lang)}"` : '';
      out.push(`<pre tabindex="0"><code${cls}>${escapeHtml(code.join('\n'))}</code></pre>`);
      continue;
    }

    const heading = line.match(HEADING_RE);
    if (heading) {
      const level = heading[1].length;
      const inner = parseInline(heading[2]);
      const id = uniqueId(slugify(htmlToPlain(inner)), ctx);
      out.push(`<h${level} id="${id}">${inner}</h${level}>`);
      i++;
      continue;
    }

    if (HR_RE.test(line)) {
      out.push('<hr>');
      i++;
      continue;
    }

    if (QUOTE_RE.test(line)) {
      const inner = [];
      while (i < lines.length) {
        const q = lines[i].match(QUOTE_RE);
        if (q) {
          inner.push(q[1]);
        } else if (lines[i].trim() !== '' && !isBlockStart(lines, i, true)) {
          inner.push(lines[i]); // 느슨한 이어쓰기
        } else {
          break;
        }
        i++;
      }
      out.push(`<blockquote>${parseBlocks(inner, ctx)}</blockquote>`);
      continue;
    }

    if (isTableStart(lines, i)) {
      const table = parseTable(lines, i);
      out.push(table.html);
      i = table.next;
      continue;
    }

    if (LIST_RE.test(line)) {
      const list = parseList(lines, i, ctx);
      out.push(list.html);
      i = list.next;
      continue;
    }

    // 문단
    const para = [line.trimStart()];
    i++;
    while (i < lines.length && lines[i].trim() !== '' && !isBlockStart(lines, i, true)) {
      para.push(lines[i].trimStart());
      i++;
    }
    const inline = parseInline(para.join('\n'));
    out.push(tight ? inline : `<p>${inline}</p>`);
  }

  return out.join('\n');
}

// inParagraph: 문단 중간에서는 "1."로 시작할 때만 번호 목록으로 본다 ("2024. 회고" 같은 문장 보호)
function isBlockStart(lines, i, inParagraph = false) {
  const line = lines[i];
  if (FENCE_RE.test(line) || HEADING_RE.test(line) || HR_RE.test(line) || QUOTE_RE.test(line)) return true;
  if (isTableStart(lines, i)) return true;
  const list = line.match(LIST_RE);
  if (list) {
    const ordered = /\d/.test(list[2]);
    return !inParagraph || !ordered || parseInt(list[2], 10) === 1;
  }
  return false;
}

function indentOf(line) {
  return line.match(/^\s*/)[0].length;
}

function parseList(lines, start, ctx) {
  const first = lines[start].match(LIST_RE);
  const indent = first[1].length;
  const ordered = /\d/.test(first[2]);
  const startNum = ordered ? parseInt(first[2], 10) : 1;
  const items = [];
  let loose = false;
  let i = start;

  const isSibling = (m) => m && m[1].length === indent && /\d/.test(m[2]) === ordered;

  while (i < lines.length) {
    const m = lines[i].match(LIST_RE);
    if (!isSibling(m) || HR_RE.test(lines[i])) break;

    const contentIndent = m[1].length + m[2].length + 1;
    const item = [m[3]];
    i++;

    while (i < lines.length) {
      const line = lines[i];
      if (line.trim() === '') {
        const next = lines[i + 1];
        if (next !== undefined && next.trim() !== '' && indentOf(next) > indent) {
          item.push('');
          loose = true;
          i++;
          continue;
        }
        break;
      }
      if (indentOf(line) > indent) {
        item.push(line.slice(Math.min(indentOf(line), contentIndent)));
        i++;
        continue;
      }
      if (!LIST_RE.test(line) && !isBlockStart(lines, i, true)) {
        item.push(line.trim()); // 느슨한 이어쓰기
        i++;
        continue;
      }
      break;
    }

    items.push(item);

    // 항목 사이의 빈 줄
    if (i < lines.length && lines[i].trim() === '') {
      let j = i;
      while (j < lines.length && lines[j].trim() === '') j++;
      if (j < lines.length && isSibling(lines[j].match(LIST_RE))) {
        loose = true;
        i = j;
        continue;
      }
      break;
    }
  }

  const tag = ordered ? 'ol' : 'ul';
  const startAttr = ordered && startNum !== 1 ? ` start="${startNum}"` : '';
  const lis = items.map((item) => {
    const task = item[0].match(/^\[([ xX])\]\s+(.*)$/);
    if (task) {
      const checked = task[1] !== ' ' ? ' checked' : '';
      const rest = [task[2], ...item.slice(1)];
      return `<li class="task"><input type="checkbox" disabled${checked}> ${parseBlocks(rest, ctx, !loose)}</li>`;
    }
    return `<li>${parseBlocks(item, ctx, !loose)}</li>`;
  });

  return { html: `<${tag}${startAttr}>${lis.join('')}</${tag}>`, next: i };
}

function isTableStart(lines, i) {
  return (
    i + 1 < lines.length &&
    lines[i].includes('|') &&
    lines[i + 1].includes('|') &&
    TABLE_SEP_RE.test(lines[i + 1])
  );
}

function splitRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  return s.split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, '|'));
}

function parseTable(lines, start) {
  const head = splitRow(lines[start]);
  const aligns = splitRow(lines[start + 1]).map((c) => {
    if (c.startsWith(':') && c.endsWith(':')) return 'center';
    if (c.endsWith(':')) return 'right';
    if (c.startsWith(':')) return 'left';
    return '';
  });

  let i = start + 2;
  const rows = [];
  while (i < lines.length && lines[i].trim() !== '' && lines[i].includes('|')) {
    rows.push(splitRow(lines[i]));
    i++;
  }

  const cell = (tag, text, k) => {
    const align = aligns[k] ? ` style="text-align:${aligns[k]}"` : '';
    return `<${tag}${align}>${parseInline(text || '')}</${tag}>`;
  };
  const thead = `<thead><tr>${head.map((c, k) => cell('th', c, k)).join('')}</tr></thead>`;
  const tbody = rows.length
    ? `<tbody>${rows.map((r) => `<tr>${head.map((_, k) => cell('td', r[k], k)).join('')}</tr>`).join('')}</tbody>`
    : '';

  return {
    html: `<div class="table-wrap" tabindex="0" role="region" aria-label="표"><table>${thead}${tbody}</table></div>`,
    next: i,
  };
}

// ---------- 인라인 ----------

export function parseInline(src) {
  const tokens = [];
  const stash = (html) => `\u0000${tokens.push(html) - 1}\u0000`;
  let s = src;

  // 1. 인라인 코드 (안쪽은 다른 문법을 적용하지 않음)
  s = s.replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (_, _ticks, code) => stash(`<code>${escapeHtml(code.trim())}</code>`));

  // 2. 강제 줄바꿈: 줄 끝 공백 2개 또는 역슬래시
  s = s.replace(/(?: {2,}|\\)\n/g, () => stash('<br>'));

  // 3. 역슬래시 이스케이프
  s = s.replace(/\\([\\`*_{}[\]()#+\-.!~|<>])/g, (_, c) => stash(escapeHtml(c)));

  // 4. 남은 HTML 특수문자 이스케이프
  s = escapeHtml(s);

  // 5. 자동 링크 <https://...>
  s = s.replace(/&lt;(https?:\/\/[^\s<>]+?)&gt;/g, (_, url) =>
    stash(`<a href="${safeUrl(url)}" target="_blank" rel="noopener noreferrer">${url}</a>`)
  );

  // 6. 이미지
  s = s.replace(/!\[([^\]]*)\]\(\s*(\S+?)(?:\s+&quot;(.*?)&quot;)?\s*\)/g, (_, alt, url, title) => {
    const cleanAlt = alt.replace(/\u0000\d+\u0000/g, '');
    const titleAttr = title ? ` title="${title}"` : '';
    return stash(`<img src="${safeUrl(url)}" alt="${cleanAlt}"${titleAttr} loading="lazy">`);
  });

  // 7. 링크 (주소는 감춰 두어 아래 강조 문법이 건드리지 않게 함)
  s = s.replace(/\[([^\]]+)\]\(\s*(\S+?)(?:\s+&quot;(.*?)&quot;)?\s*\)/g, (_, label, url, title) => {
    const href = safeUrl(url);
    const titleAttr = title ? ` title="${title}"` : '';
    const external = /^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
    return stash(`<a href="${href}"${titleAttr}${external}>`) + label + stash('</a>');
  });

  // 8. 강조
  s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^\p{L}\p{N}_])__(?=\S)([\s\S]*?\S)__(?![\p{L}\p{N}_])/gu, '$1<strong>$2</strong>');
  s = s.replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');
  s = s.replace(/\*(?=\S)([\s\S]*?\S)\*/g, '<em>$1</em>');
  s = s.replace(/(^|[^\p{L}\p{N}_])_(?=\S)([\s\S]*?\S)_(?![\p{L}\p{N}_])/gu, '$1<em>$2</em>');

  // 감춰 둔 조각 되돌리기
  while (/\u0000\d+\u0000/.test(s)) {
    s = s.replace(/\u0000(\d+)\u0000/g, (_, n) => tokens[Number(n)]);
  }
  return s;
}

// javascript: 같은 위험한 주소를 막는다. url은 이미 이스케이프된 상태로 들어온다.
function safeUrl(url) {
  const plain = url.replace(/&amp;/g, '&').replace(/[\s\u0000-\u001f]/g, '');
  const scheme = plain.match(/^([a-z][a-z0-9+.-]*):/i);
  if (scheme && !ALLOWED_SCHEMES.includes(scheme[1].toLowerCase())) return '#';
  return url;
}

// ---------- 제목 id ----------

function htmlToPlain(html) {
  return html.replace(/<[^>]*>/g, '').replace(/&(?:amp|lt|gt|quot|#39);/g, '');
}

function slugify(text) {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-') || 'section'
  );
}

function uniqueId(base, ctx) {
  const count = ctx.ids.get(base) || 0;
  ctx.ids.set(base, count + 1);
  return count === 0 ? base : `${base}-${count}`;
}
