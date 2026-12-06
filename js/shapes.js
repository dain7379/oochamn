/* =========================================================================
   HOVER SHAPES — WORKS 카드 Hover 시 나타나는 외곽선 도형 (SVG)
   viewBox 0 0 200 120 기준. 도형 내부는 흰색, 외곽선은 #4b4b4b.
   ========================================================================= */

function starPath(cx, cy, points, rOuter, rInner, jitter = 0) {
  const pts = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOuter * (1 - jitter * ((i * 37) % 7) / 7) : rInner;
    const a = (Math.PI * i) / points - Math.PI / 2;
    pts.push([cx + Math.cos(a) * r * 1.45, cy + Math.sin(a) * r]);
  }
  return 'M' + pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join('L') + 'Z';
}

function flowerPath(cx, cy, petals, r, depth) {
  let d = '';
  const steps = 180;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rr = r * (1 + depth * Math.cos(petals * a));
    const x = cx + Math.cos(a) * rr * 1.25;
    const y = cy + Math.sin(a) * rr;
    d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
  }
  return d + 'Z';
}

const SHAPES = {
  ellipse: '<ellipse cx="100" cy="60" rx="92" ry="34"/>',
  circle: '<circle cx="100" cy="60" r="54"/>',
  rect: '<rect x="14" y="30" width="172" height="60"/>',
  pill: '<rect x="12" y="32" width="176" height="56" rx="28"/>',
  arch: '<path d="M46,104 L46,62 A54,54 0 0 1 154,62 L154,104 Z"/>',
  diamond: '<path d="M100,4 L194,60 L100,116 L6,60 Z"/>',
  hexagon: '<path d="M38,14 L162,14 L194,60 L162,106 L38,106 L6,60 Z"/>',
  star: `<path d="${starPath(100, 60, 9, 56, 30, 0.6)}"/>`,
  flower: `<path d="${flowerPath(100, 60, 8, 44, 0.16)}"/>`,
  blob: '<path d="M30,52 C24,22 70,8 104,14 C150,20 192,30 186,66 C180,104 128,112 92,106 C52,100 36,82 30,52 Z"/>',
};

export function shapeSVG(type) {
  // pathLength="1" → CSS stroke-dashoffset 으로 선이 그려지는 애니메이션
  const inner = (SHAPES[type] || SHAPES.ellipse).replace('/>', ' pathLength="1"/>');
  return `<svg class="hover-shape__svg" viewBox="0 0 200 120" aria-hidden="true" preserveAspectRatio="xMidYMid meet">${inner}</svg>`;
}
