/* =========================================================================
   FLAT LINE STYLE — 평면 일러스트처럼 보이는 3D
   - 면: 조명·음영·그림자 없는 단색 (MeshBasicMaterial)
   - 외곽선: 화면 기준 일정한 두께의 실루엣 선 (Inverted hull)
   - 모서리 선: 각이 꺾인 곳(입구·굽·연필 육각면 등)에 얇은 선 (LineSegments2)
   - 컵 안쪽: 흰색
   ========================================================================= */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

export const LINE = {
  color: '#4b4b4b',
  outline: 0.9,      // 실루엣 선 두께 (CSS px)
  crease: 0.7,       // 모서리 선 두께 (CSS px)
  creaseAngle: 50,   // 이 각도 이상 꺾인 모서리에만 선
};

const shared = {
  resolution: { value: new THREE.Vector2(1, 1) },
  dpr: { value: 1 },
  scale: 1,           // 컵이 작아지면 선도 같이 가늘게 (setLineScale)
};
const lineMaterials = [];

export function setResolution(w, h, dpr) {
  shared.resolution.value.set(w * dpr, h * dpr);
  shared.dpr.value = dpr;
  lineMaterials.forEach((m) => {
    m.resolution.set(w * dpr, h * dpr);
    m.linewidth = m.userData.css * dpr * shared.scale;
  });
}

/** 선 두께 배율 (1 = 기본). 작은 컵에서는 선이 상대적으로 굵어 보이므로 줄임 */
export function setLineScale(k) {
  if (Math.abs(k - shared.scale) < 1e-3) return;
  shared.scale = k;
  outlineMaterial.uniforms.thickness.value = LINE.outline * k;
  lineMaterials.forEach((m) => { m.linewidth = m.userData.css * shared.dpr.value * k; });
}

/* ---------------- 실루엣 외곽선 ---------------- */
const outlineMaterial = new THREE.ShaderMaterial({
  uniforms: {
    color: { value: new THREE.Color(LINE.color) },
    thickness: { value: LINE.outline },
    resolution: shared.resolution,
    dpr: shared.dpr,
  },
  vertexShader: /* glsl */ `
    uniform float thickness;
    uniform vec2 resolution;
    uniform float dpr;
    void main() {
      vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      vec3 nView = normalize(normalMatrix * normal);
      vec2 dir = (projectionMatrix * vec4(nView, 0.0)).xy;
      float l = length(dir);
      if (l > 1e-5) dir /= l;
      clip.xy += dir * thickness * dpr * 2.0 / resolution * clip.w;
      gl_Position = clip;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    void main() {
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }`,
  side: THREE.BackSide,
});

function hullGeometry(geometry) {
  let g = geometry.clone();
  ['normal', 'uv', 'color'].forEach((a) => g.getAttribute(a) && g.deleteAttribute(a));
  g = mergeVertices(g, 1e-4);
  g.computeVertexNormals();
  return g;
}

function creaseLines(geometry) {
  const edges = new THREE.EdgesGeometry(geometry, LINE.creaseAngle);
  const geo = new LineSegmentsGeometry().fromEdgesGeometry(edges);
  edges.dispose();
  const mat = new LineMaterial({ color: LINE.color, linewidth: LINE.crease, worldUnits: false });
  mat.userData.css = LINE.crease;
  mat.resolution.copy(shared.resolution.value);
  mat.linewidth = LINE.crease * shared.dpr.value * shared.scale;
  lineMaterials.push(mat);
  const lines = new LineSegments2(geo, mat);
  lines.raycast = () => {};
  return lines;
}

/** 메시 하나를 평면+선 스타일로 */
export function stylize(mesh, { fill, outline = true, crease = true } = {}) {
  if (fill) mesh.material = fill;
  else {
    const src = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const flat = src.map((m) => new THREE.MeshBasicMaterial({
      color: m.color ? m.color.clone() : 0xffffff,
      map: m.map || null,
      side: m.side,
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
    }));
    mesh.material = Array.isArray(mesh.material) ? flat : flat[0];
  }
  mesh.castShadow = mesh.receiveShadow = false;
  if (outline) {
    const hull = new THREE.Mesh(hullGeometry(mesh.geometry), outlineMaterial);
    hull.raycast = () => {};
    hull.renderOrder = -1;
    mesh.add(hull);
  }
  if (crease) mesh.add(creaseLines(mesh.geometry));
}

export function stylizeTree(object) {
  const meshes = [];
  object.traverse((o) => o.isMesh && meshes.push(o));
  meshes.forEach((m) => stylize(m));
}

/* ---------------- 컵 재질: 바깥 단색 + 안쪽 흰색 ---------------- */
export function cupMaterial({ color, inner, innerColor = '#ffffff' }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      fill: { value: new THREE.Color(color) },
      innerFill: { value: new THREE.Color(innerColor) },
      floorR: { value: inner.rimR },
      rimY: { value: inner.rimY },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      varying vec3 vNor;
      void main() {
        vPos = position;
        vNor = normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 fill;
      uniform vec3 innerFill;
      uniform float floorR;
      uniform float rimY;
      varying vec3 vPos;
      varying vec3 vNor;
      void main() {
        vec3 n = normalize(vNor);
        float r = length(vPos.xz);
        vec2 radial = r > 1e-4 ? vPos.xz / r : vec2(0.0);
        // 컵 안쪽 벽(축을 향한 면) · 안쪽 바닥 → 흰색 (손잡이 안쪽은 제외)
        bool innerWall = dot(n.xz, radial) < -0.25 && vPos.y < rimY - 0.02 && r < floorR + 0.15;
        bool innerFloor = n.y > 0.6 && r < floorR && vPos.y < rimY - 0.3;
        if (!gl_FrontFacing && r < floorR + 0.15) innerWall = true;
        gl_FragColor = vec4((innerWall || innerFloor) ? innerFill : fill, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
}

/** XZ 평면의 원 선 (코코아 표면 테두리 · 물결) */
export function ringLine(radius, { seg = 72, width = LINE.crease, color = LINE.color, opacity = 1 } = {}) {
  const pts = [];
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
    pts.push(Math.cos(a0) * radius, 0, Math.sin(a0) * radius, Math.cos(a1) * radius, 0, Math.sin(a1) * radius);
  }
  const geo = new LineSegmentsGeometry().setPositions(pts);
  const mat = new LineMaterial({ color, linewidth: width, worldUnits: false, transparent: opacity < 1, opacity });
  mat.userData.css = width;
  mat.resolution.copy(shared.resolution.value);
  mat.linewidth = width * shared.dpr.value;
  lineMaterials.push(mat);
  const line = new LineSegments2(geo, mat);
  line.raycast = () => {};
  return line;
}

export function disposeLine(line) {
  const i = lineMaterials.indexOf(line.material);
  if (i >= 0) lineMaterials.splice(i, 1);
  line.geometry.dispose();
  line.material.dispose();
}
