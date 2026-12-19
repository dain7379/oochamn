/* =========================================================================
   컵 로고 (흰색 + 얇은 회색 테두리)
   - 컵 옆면을 감싸는 얇은 투명 막(원통)에 로고 이미지를 그려 붙임 → 컵과 같이 돌아감
   - 그림 파일·위치·크기는 아래 STICKERS에서 바꾸면 됨 (여러 개 추가 가능)
   ========================================================================= */
import * as THREE from 'three';

// 컵 바깥 옆면 (모델 좌표) — 아래 y0에서 반지름 r0, 위 y1에서 r1
const WALL = { y0: 0.99, r0: 1.721, y1: 3.82, r1: 1.811 };
const BAND = { bottom: 1.12, top: 3.66 };   // 스티커를 붙일 수 있는 높이 범위
const LIFT = 0.01;                          // 컵 표면에서 살짝 띄움

// deg = 정면 기준 각도(+ 오른쪽), y = 0(아래)~1(위), w = 폭(컵 둘레 대비 비율), rot = 기울기(도)
export const STICKERS = [
  { src: 'assets/stickers/cup-logo.png', deg: 0, y: 0.5, w: 0.21, rot: 0 },
];

const wallR = (y) => WALL.r0 + (WALL.r1 - WALL.r0) * ((y - WALL.y0) / (WALL.y1 - WALL.y0));

function loadImage(src) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}

export function addCupStickers(root, frontAngle) {
  const W = 4096;
  const circ = 2 * Math.PI * wallR((BAND.bottom + BAND.top) / 2);
  const H = Math.round((W * (BAND.top - BAND.bottom)) / circ);
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');

  const u0 = frontAngle / (Math.PI * 2);
  const xAt = (deg) => ((((u0 + deg / 360) % 1) + 1) % 1) * W;
  const wrap = (x, half, fn) => { fn(x); if (x - half < 0) fn(x + W); if (x + half > W) fn(x - W); };

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  Promise.all(STICKERS.map((s) => loadImage(s.src))).then((imgs) => {
    imgs.forEach((im, i) => {
      if (!im) return;
      const s = STICKERS[i];
      let w = s.w * W, h = (w * im.height) / im.width;
      if (h > H * 0.96) { h = H * 0.96; w = (h * im.width) / im.height; }
      wrap(xAt(s.deg), w * 0.7, (x) => {
        c.save();
        c.translate(x, H * (1 - s.y));
        c.rotate((s.rot * Math.PI) / 180);
        c.drawImage(im, -w / 2, -h / 2, w, h);
        c.restore();
      });
    });
    tex.needsUpdate = true;
  });

  const geo = new THREE.CylinderGeometry(
    wallR(BAND.top) + LIFT, wallR(BAND.bottom) + LIFT,
    BAND.top - BAND.bottom, 160, 1, true
  );
  geo.translate(0, (BAND.top + BAND.bottom) / 2, 0);
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1;
  mesh.name = 'cup-stickers';
  root.add(mesh);
  return mesh;
}
