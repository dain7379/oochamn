/* =========================================================================
   PAGE TEMPLATES — 데이터(data.js)를 받아 HTML 문자열을 만듭니다.
   ========================================================================= */
import { SITE, PROJECTS, CATEGORIES } from './data.js';
import { shapeSVG } from './shapes.js';
import { normalizeImage, resolveImageUrl, resolveVimeoEmbed } from './media.js';

const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const getProject = (id) => PROJECTS.find((p) => p.id === id);

/* ---------- HOME ---------- */
export function homePage() {
  return {
    content: `<div class="page page--home" data-page="home"></div>`,
    sidebar: `<p class="t-text">${esc(SITE.homeIntro)}</p>`,
  };
}

/* ---------- ABOUT ---------- */
export function aboutPage() {
  const rows = SITE.contacts
    .map((c) => {
      const external = /^https?:/.test(c.href);
      return `<li class="about__row">
        <a href="${esc(c.href)}" ${external ? 'target="_blank" rel="noopener"' : ''} data-cursor="link">
          <span class="about__label">${esc(c.label)}</span>
          <span class="about__value">${esc(c.value)}</span>
        </a></li>`;
    })
    .join('');
  return {
    content: `<div class="page page--about" data-page="about">
        <h1 class="about__name t-name">${esc(SITE.name)}</h1>
        <ul class="about__list">${rows}</ul>
      </div>`,
    sidebar: `<p class="t-text">${esc(SITE.aboutIntro)}</p>`,
  };
}

/* ---------- WORKS ---------- */
export function filterProjects(cat) {
  return !cat || cat === 'ALL' ? PROJECTS : PROJECTS.filter((p) => p.category === cat);
}

export function cardHTML(p) {
  const shape = p.hoverShape || { type: 'ellipse', rotate: 0 };
  const thumb = p.thumbnail
    ? `<img class="card__thumb" src="${esc(resolveImageUrl(p.thumbnail))}" alt="" loading="lazy" />`
    : '';
  return `<a class="card" href="#/works/${esc(p.id)}" data-id="${esc(p.id)}" data-cursor="link" aria-label="${esc(p.title)}">
      ${thumb}
      <span class="card__hover" style="--rot:${Number(shape.rotate) || 0}deg">
        ${shapeSVG(shape.type)}
        <span class="card__title">${esc(p.title)}</span>
      </span>
    </a>`;
}

export function gridHTML(cat) {
  const list = filterProjects(cat);
  return list.length ? list.map(cardHTML).join('') : `<p class="works__empty">이 카테고리의 작업물이 아직 없습니다.</p>`;
}

export function worksPage(cat) {
  return {
    content: `<div class="page page--works works" data-page="works">
        <div class="works__grid" id="works-grid">${gridHTML(cat)}</div>
      </div>`,
    sidebar: `<p class="t-text">${esc(SITE.worksIntro)}</p>`,
  };
}

export function categoryMenuHTML(active) {
  return CATEGORIES.map(
    (c) =>
      `<a class="nav__cat${c === active ? ' is-active' : ''}" href="#/works${c === 'ALL' ? '' : '?cat=' + c}" data-cat="${c}" data-cursor="link">${c}</a>`
  ).join('');
}

/* ---------- PROJECT DETAIL ---------- */
function placeholderHTML(ratio, i, title) {
  return `<div class="placeholder" style="aspect-ratio:${esc(ratio)}">
      <svg preserveAspectRatio="none" viewBox="0 0 100 100" aria-hidden="true">
        <line x1="0" y1="0" x2="100" y2="100"/><line x1="100" y1="0" x2="0" y2="100"/>
      </svg>
      <span>${esc(title)} — IMAGE ${String(i + 1).padStart(2, '0')} · ${esc(ratio.replace('/', ':'))}</span>
    </div>`;
}

function galleryHTML(p) {
  const parts = [];
  const embed = resolveVimeoEmbed(p.videoUrl);
  if (embed) {
    parts.push(`<div class="gallery__video"><iframe src="${esc(embed)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen title="${esc(p.title)}"></iframe></div>`);
  }
  const imgs = (p.images || []).map(normalizeImage).filter((m) => m.src);
  imgs.forEach((m, i) => {
    const style = m.ratio ? ` style="aspect-ratio:${esc(m.ratio)};object-fit:cover"` : '';
    parts.push(`<figure><img src="${esc(m.src)}" alt="${esc(p.title)} ${i + 1}" loading="lazy"${style} />${
      m.caption ? `<figcaption>${esc(m.caption)}</figcaption>` : ''
    }</figure>`);
  });
  if (!parts.length) {
    (p.placeholders && p.placeholders.length ? p.placeholders : ['16/10']).forEach((r, i) =>
      parts.push(placeholderHTML(r, i, p.title))
    );
  }
  return `<div class="gallery">${parts.join('')}</div>`;
}

export function projectPage(id) {
  const p = getProject(id);
  if (!p) return null;
  const idx = PROJECTS.indexOf(p);
  const prev = PROJECTS[(idx - 1 + PROJECTS.length) % PROJECTS.length];
  const next = PROJECTS[(idx + 1) % PROJECTS.length];
  const tools = (p.tools || []).join(', ');
  return {
    content: `<article class="page page--project project" data-page="project">
        <header class="project__head">
          <span class="project__semi" aria-hidden="true"></span>
          <h1 class="project__title">${esc(p.title)}</h1>
        </header>
        <div class="project__body">${galleryHTML(p)}</div>
        <nav class="project__pager" aria-label="Projects">
          <a class="pager-prev" href="#/works/${esc(prev.id)}" data-cursor="link"><span>←</span><span>${esc(prev.title)}</span></a>
          <a class="pager-back" href="#/works" data-cursor="link">WORKS</a>
          <a class="pager-next" href="#/works/${esc(next.id)}" data-cursor="link"><span>${esc(next.title)}</span><span>→</span></a>
        </nav>
      </article>`,
    sidebar: `<p class="t-text">${esc(p.description)}</p>
      <div class="info">
        <dl>
          <dt>TITLE</dt><dd>${esc(p.title)}</dd>
          <dt>CATEGORY</dt><dd>${esc(p.category)}</dd>
          <dt>YEAR</dt><dd>${esc(p.year)}</dd>
          <dt>TOOLS</dt><dd>${esc(tools)}</dd>
        </dl>
      </div>`,
  };
}
