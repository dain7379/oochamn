/* =========================================================================
   MAGIC CURSOR (Vanilla JS)
   - 화살표 / #4b4b4b / 40px
   - 부드러운 추적 · 속도 기반 Stretch · 움직임에 따른 회전 · 클릭 시 눌림
   - 화면 밖 숨김 · Glow 기본 비활성 · 터치 기기 비활성
   - pointer-events: none → 클릭/드래그를 절대 가로채지 않음
   ========================================================================= */

export const CURSOR_OPTIONS = {
  size: 40,
  follow: 0.32,       // 추적 부드러움 (0~1, 클수록 빠름)
  stretch: 0.0022,    // 속도 → 늘어나는 정도
  maxStretch: 0.45,
  tilt: 0.09,         // 가로 속도 → 회전 각도
  maxTilt: 28,        // deg
  glow: false,        // Glow 효과 (기본 비활성)
};

export function initCursor(opts = {}) {
  const o = { ...CURSOR_OPTIONS, ...opts };
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const el = document.getElementById('cursor');
  if (!fine || !el) { el?.remove(); return { setMode() {} }; }

  document.documentElement.classList.add('has-cursor');
  if (o.glow) el.classList.add('is-glow');

  const rot = el.querySelector('.cursor__rot');
  const body = el.querySelector('.cursor__body');

  const target = { x: -100, y: -100 };
  const pos = { x: -100, y: -100 };
  let vx = 0, vy = 0, tilt = 0, stretch = 0, dir = 0;
  let visible = false;
  let mode3d = null;

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    target.x = e.clientX; target.y = e.clientY;
    if (!visible) { pos.x = target.x; pos.y = target.y; visible = true; el.classList.add('is-visible'); }
  }, { passive: true });

  document.addEventListener('pointerleave', () => { visible = false; el.classList.remove('is-visible'); });
  document.documentElement.addEventListener('mouseleave', () => { visible = false; el.classList.remove('is-visible'); });
  window.addEventListener('blur', () => { visible = false; el.classList.remove('is-visible'); });

  window.addEventListener('pointerdown', (e) => e.pointerType === 'mouse' && el.classList.add('is-down'));
  window.addEventListener('pointerup', () => el.classList.remove('is-down'));

  // 링크/버튼 위에서 상태 변경
  document.addEventListener('pointerover', (e) => {
    const link = e.target.closest?.('a, button, [data-cursor="link"], [role="link"]');
    el.classList.toggle('is-link', !!link && !e.target.closest('#stage-hit') || mode3d === 'tool' || mode3d === 'mini');
  });

  function setMode(kind) {
    mode3d = kind;
    el.classList.toggle('is-link', kind === 'tool' || kind === 'mini');
    el.classList.toggle('is-down', kind === 'tool-drag');
  }

  function frame() {
    requestAnimationFrame(frame);
    const px = pos.x, py = pos.y;
    pos.x += (target.x - pos.x) * o.follow;
    pos.y += (target.y - pos.y) * o.follow;
    vx = pos.x - px; vy = pos.y - py;

    const speed = Math.hypot(vx, vy);
    stretch += (Math.min(speed * speed * o.stretch, o.maxStretch) - stretch) * 0.25;
    if (speed > 0.6) dir = Math.atan2(vy, vx) * 180 / Math.PI;
    const tTilt = Math.max(-o.maxTilt, Math.min(o.maxTilt, vx * o.tilt * 10));
    tilt += (tTilt - tilt) * 0.18;

    // 화살표 끝(3px,2px)이 실제 포인터 위치와 일치하도록
    el.style.transform = `translate3d(${pos.x - 3}px, ${pos.y - 2}px, 0)`;
    rot.style.transform = `rotate(${tilt.toFixed(2)}deg)`;
    body.style.transform = `rotate(${dir.toFixed(1)}deg) scale(${(1 + stretch).toFixed(3)}, ${(1 - stretch * 0.45).toFixed(3)}) rotate(${(-dir).toFixed(1)}deg)`;
  }
  requestAnimationFrame(frame);

  return { setMode };
}
