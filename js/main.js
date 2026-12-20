/* =========================================================================
   APP — 페이지 렌더링 · 전환 · 네비게이션 · 3D 찻잔 연결
   ========================================================================= */
import { FEATURED, CATEGORIES, PROJECTS } from './data.js';
import { homePage, aboutPage, worksPage, projectPage, gridHTML, categoryMenuHTML, getProject } from './pages.js';
import { parseRoute, onRouteChange, go } from './router.js';
import { initCursor } from './cursor.js';
import { TeacupScene } from './teacup/scene.js';
import { loadProjects } from './content.js';
import { fitCardShapes } from './fit-shapes.js';

// 폼으로 등록한 작품(data/projects.json) 불러오기 — 실패하면 data.js 예시 사용
try { await loadProjects(); } catch (err) { console.warn('[content] projects.json 불러오기 실패 — data.js 사용', err); }

warmFonts();

const $ = (s) => document.querySelector(s);
const contentEl = $('#content');
const sidebarEl = $('#sidebar-inner');
const navPill = $('#nav-pill');
const navCats = $('#nav-cats');
const loader = $('#loader');
const gsap = window.gsap;

let current = null;
let busy = null;
let lastWorksHash = '#/works';   // BACK 버튼: 마지막으로 본 WORKS 목록(카테고리 포함)으로

/* ---------------- CURSOR ---------------- */
const cursor = initCursor();

/* ---------------- 3D TEACUP ---------------- */
let teacup = null;
try {
  teacup = new TeacupScene({
    canvas: $('#teacup-canvas'),
    hitEl: $('#stage-hit'),
    badgeEl: $('#cup-badge'),
    onToolClick: (id) => { hideToolLabel(); id && go(`#/works/${id}`); },
    onMiniClick: () => go('#/'),
    onHover: (kind, item, e) => { cursor.setMode(kind); showToolLabel(kind, item, e); },
    onFirstTouch: () => $('#home-hint').classList.add('is-hidden'),
  });
  if (/[?&]debug\b/.test(location.search)) window.teacup = teacup; // 개발용
  teacup
    .load()
    .then(() => {
      teacup.addCocoa(FEATURED, getProject);
      loader.classList.add('is-done');
      // 홈으로 처음 들어왔을 때만: 컵이 확대되며 등장 → 코코아가 따라짐 → 마시멜로 퐁당
      if (current?.name === 'home') teacup.playIntro();

    })
    .catch((err) => {
      console.error(err);
      loader.classList.add('is-error');
      loader.querySelector('span').textContent =
        location.protocol === 'file:'
          ? '3D 모델을 불러오려면 로컬 서버로 실행해주세요 (README 참고)'
          : '3D 모델(assets/models/teacup.glb)을 불러오지 못했습니다';
    });
} catch (err) {
  console.error(err);
  loader.classList.add('is-error');
  loader.querySelector('span').textContent = 'WebGL을 사용할 수 없는 브라우저입니다';
}

/* ---------------- 마시멜로 호버 라벨 (프로젝트 이름) ---------------- */
const toolLabel = $('#tool-label');
function showToolLabel(kind, item, e) {
  if ((kind === 'tool' || kind === 'tool-drag') && item?.project && e) {
    toolLabel.querySelector('.tool-label__title').textContent = item.project.title;
    toolLabel.querySelector('.tool-label__sub').textContent = item.data.label || item.project.category || '';
    toolLabel.style.transform = `translate3d(${e.clientX + 22}px, ${e.clientY + 18}px, 0)`;
    toolLabel.classList.add('is-visible');
  } else hideToolLabel();
}
function hideToolLabel() { toolLabel.classList.remove('is-visible'); }

/* ---------------- NAV ---------------- */
function navKey(route) {
  return route.name === 'project' ? 'works' : route.name;
}

function updateNav(route, instant = false) {
  const key = navKey(route);
  let active = null;
  document.querySelectorAll('.nav__link').forEach((a) => {
    const on = a.dataset.route === key && key !== 'home';
    a.classList.toggle('is-active', on);
    if (on) active = a;
    a.setAttribute('aria-current', a.dataset.route === key ? 'page' : 'false');
  });

  if (active) {
    const fs = parseFloat(getComputedStyle(active).fontSize);
    const w = active.offsetWidth + fs * 0.95;
    const x = active.offsetLeft - fs * 0.475;
    if (instant || !gsap) Object.assign(navPill.style, { left: `${x}px`, width: `${w}px`, opacity: 1 });
    else gsap.to(navPill, { left: x, width: w, opacity: 1, duration: 0.55, ease: 'power3.out' });
  } else {
    gsap ? gsap.to(navPill, { opacity: 0, duration: 0.3 }) : (navPill.style.opacity = 0);
  }

  // 카테고리 메뉴 (WORKS / PROJECT)
  const showCats = route.name === 'works' || route.name === 'project';
  document.body.classList.toggle('show-cats', showCats);
  if (showCats) {
    const activeCat = route.name === 'works' ? route.cat : getProject(route.id)?.category;
    navCats.innerHTML = categoryMenuHTML(CATEGORIES.includes(activeCat) ? activeCat : 'ALL');
  }
}

/* ---------------- RENDER ---------------- */
function build(route) {
  switch (route.name) {
    case 'about': return aboutPage();
    case 'works': return worksPage(route.cat);
    case 'project': return projectPage(route.id);
    default: return homePage();
  }
}

function setBodyPage(name) {
  document.body.classList.remove('page-home', 'page-about', 'page-works', 'page-project');
  document.body.classList.add(`page-${name}`);
}

function titleFor(route) {
  const base = document.title.split(' — ').pop();
  if (route.name === 'project') return `${getProject(route.id)?.title} — ${base}`;
  if (route.name === 'home') return `민다인 — ${base}`;
  return `${route.name.toUpperCase()} — ${base}`;
}

/** WORKS 안에서 카테고리만 바뀐 경우: 그리드만 교체 */
function swapGrid(route) {
  const grid = $('#works-grid');
  const cards = grid.children;
  const done = () => {
    grid.innerHTML = gridHTML(route.cat);
    if (gsap) gsap.fromTo(grid.children, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.04, ease: 'power2.out' });
  };
  if (gsap && cards.length) gsap.to(cards, { opacity: 0, y: -10, duration: 0.18, stagger: 0.015, onComplete: done });
  else done();
}

function render(route, { first = false } = {}) {
  // 없는 프로젝트 → WORKS로
  if (route.name === 'project' && !getProject(route.id)) { go('#/works'); return; }

  const prev = current;
  current = route;
  if (route.name === 'works') lastWorksHash = location.hash || '#/works';
  updateNav(route, first);
  document.title = titleFor(route);

  if (!first && prev && prev.name === 'works' && route.name === 'works') {
    swapGrid(route);
    return;
  }

  const page = build(route);
  const isHome = route.name === 'home';
  const apply = () => {
    contentEl.innerHTML = page.content;
    sidebarEl.innerHTML = page.sidebar;
    setBodyPage(route.name);
    window.scrollTo(0, 0);
  };

  if (first || !gsap) {
    // 처음 열 때는 회색 영역이 슬라이드되지 않고 바로 제자리에
    document.body.classList.add('no-anim');
    apply();
    requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove('no-anim')));
    teacup?.setMode(isHome ? 'home' : 'mini', { instant: true });
    return;
  }

  // 전환: 콘텐츠 페이드 + 찻잔 축소/확대 이동 (같은 오브제 유지)
  busy?.kill();
  document.body.classList.add('is-transitioning');
  const tl = gsap.timeline({ onComplete: () => document.body.classList.remove('is-transitioning') });
  busy = tl;
  tl.to([contentEl, sidebarEl], { opacity: 0, y: 14, duration: 0.28, ease: 'power2.in' })
    .add(() => {
      apply();
      teacup?.setMode(isHome ? 'home' : 'mini');
      // 새 글자의 폰트가 다 준비된 뒤에 나타나게 (기본 폰트로 잠깐 보이는 현상 방지)
      if (document.fonts?.status === 'loading') { tl.pause(); fontsSettled(900).then(() => tl.resume()); }
    })
    .fromTo(sidebarEl, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }, '+=0.05')
    .fromTo(contentEl, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' }, '<0.05');

  if (route.name === 'works') {
    tl.add(() => {
      gsap.fromTo('#works-grid > *', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.55, stagger: 0.045, ease: 'power3.out' });
    }, '<0.1');
  }
}

/* ---------------- BACK (작업물 상세 → 목록) ---------------- */
sidebarEl.addEventListener('click', (e) => {
  const back = e.target.closest('[data-back]');
  if (!back) return;
  e.preventDefault();
  go(lastWorksHash);
});

/* ---------------- TOUCH: 카드 첫 탭 = hover 표시, 두 번째 탭 = 이동 ---------------- */
contentEl.addEventListener('click', (e) => {
  const card = e.target.closest('.card');
  if (!card || window.matchMedia('(hover: hover)').matches) return;
  if (!card.classList.contains('is-touch-hover')) {
    e.preventDefault();
    document.querySelectorAll('.card.is-touch-hover').forEach((c) => c.classList.remove('is-touch-hover'));
    card.classList.add('is-touch-hover');
  }
});

/* ---------------- 이미지 확대 (라이트박스) ---------------- */
const lightbox = document.createElement('div');
lightbox.className = 'lightbox';
lightbox.setAttribute('role', 'dialog');
lightbox.setAttribute('aria-modal', 'true');
lightbox.setAttribute('aria-label', '이미지 확대 보기');
lightbox.hidden = true;
const lbImg = document.createElement('img');
const lbClose = document.createElement('button');
lbClose.className = 'lightbox__close';
lbClose.type = 'button';
lbClose.textContent = 'CLOSE';
lbClose.dataset.cursor = 'link';
lightbox.append(lbImg, lbClose);
document.body.append(lightbox);
const closeLightbox = () => { lightbox.hidden = true; lbImg.removeAttribute('src'); };
contentEl.addEventListener('click', (e) => {
  const img = e.target.closest('.gallery figure img');
  if (!img) return;
  lbImg.src = img.currentSrc || img.src;
  lbImg.alt = img.alt;
  lightbox.hidden = false;
  lbClose.focus();
});
lightbox.addEventListener('click', closeLightbox);
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !lightbox.hidden) closeLightbox(); });
window.addEventListener('hashchange', closeLightbox);

/* ---------------- BOOT ---------------- */
render(parseRoute(), { first: true });
revealWhenReady();

/* WORKS 카드 Hover 도형: 제목 길이에 맞춰 크기 조절 (카드가 새로 그려질 때 · 창 크기 · 폰트 적용 후) */
let fitRaf = 0;
const refit = () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(() => fitCardShapes(contentEl)); };
new MutationObserver(refit).observe(contentEl, { childList: true, subtree: true });
window.addEventListener('resize', refit);
if (document.fonts?.ready) document.fonts.ready.then(refit);
new MutationObserver(refit).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
refit();

/* 첫 화면 깜빡임 방지: Adobe 폰트가 적용되면(최대 2.5초) 화면을 한 번에 보여줌 */
function revealWhenReady() {
  const html = document.documentElement;
  const fontsDone = () => !/\bwf-loading\b/.test(html.className) && /\bwf-(active|inactive)\b/.test(html.className);
  let shown = false;
  const show = () => {
    if (shown) return;
    shown = true;
    requestAnimationFrame(() => { document.body.classList.remove('is-booting'); fitCardShapes(contentEl); });
  };
  const ready = () => fontsSettled(2500).then(show);
  setTimeout(show, 4000);   // 무슨 일이 있어도 4초 안에는 보이게
  if (fontsDone()) return ready();
  const mo = new MutationObserver(() => { if (fontsDone()) { mo.disconnect(); ready(); } });
  mo.observe(html, { attributes: true, attributeFilter: ['class'] });
}

/* 폰트 파일 다운로드가 잠잠해질 때까지 기다림 (Adobe 폰트는 글자가 새로 보일 때마다 추가로 받아옴) */
function fontsSettled(max = 2500) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const count = () => performance.getEntriesByType('resource').filter((e) => e.name.includes('typekit')).length;
    let last = count(), calm = 0;
    const step = () => {
      const n = count();
      calm = document.fonts?.status !== 'loading' && n === last ? calm + 1 : 0;
      last = n;
      if (calm >= 3 || performance.now() - t0 > max) return resolve();
      setTimeout(step, 80);
    };
    step();
  });
}

/* 사이트에 나오는 모든 글자를 처음에 한 번에 받아둠
   → 다른 페이지로 넘어갈 때 글자가 기본 폰트로 잠깐 보였다가 바뀌는 깜빡임 방지 */
function warmFonts() {
  try {
    const pages = [homePage(), aboutPage(), worksPage('ALL'), ...PROJECTS.map((p) => projectPage(p.id))];
    const t = document.createElement('template');
    t.innerHTML = pages.map((p) => `${p.content} ${p.sidebar}`).join(' ');
    let text = `${t.content.textContent} ${document.body.textContent} ${CATEGORIES.join(' ')}`;
    for (let c = 33; c < 127; c++) text += String.fromCharCode(c);
    const chars = [...new Set(text.replace(/\s+/g, ''))].join('');
    const box = document.createElement('div');
    box.className = 'font-warm';
    box.setAttribute('aria-hidden', 'true');
    const fams = ['var(--f-text)', 'var(--f-cond)'];
    const weights = [400, 600, 700];
    box.innerHTML = fams.flatMap((f) => weights.map((w) => `<span style="font-family:${f};font-weight:${w}"></span>`)).join('');
    box.querySelectorAll('span').forEach((s) => { s.textContent = chars; });
    document.body.append(box);
  } catch (err) { console.warn('[fonts] warm 실패', err); }
}
onRouteChange((r) => render(r));
window.addEventListener('resize', () => current && updateNav(current, true));
document.fonts?.ready.then(() => current && updateNav(current, true));
