/* =========================================================================
   TEACUP SCENE
   - 하나의 Three.js 캔버스를 사이트 전체에서 유지
   - HOME: 메인 영역 중앙 / 그 외: 회색 영역 하단으로 축소 이동
   - 회전(관성) · 줌(범위 제한) · 코코아 위 마시멜로 (드래그 / 클릭 시 대표 작업물로 이동)
   - 평면 일러스트 스타일 (단색 + 외곽선, 조명·그림자 없음) → toon.js
   ========================================================================= */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Cocoa } from './cocoa.js';
import { stylize, cupMaterial, setResolution, setLineScale } from './toon.js';
import { addCupStickers } from './stickers.js';

const MODEL_URL = 'assets/models/teacup.glb';

// 모델 기준값 (CUP.glb 분석 결과, glTF Scene 좌표 · 컵 높이 3.85)
const CUP_INNER = {
  floorY: 0.9,   // 컵 안쪽 바닥 높이
  rimY: 3.83,    // 입구 높이
  rimR: 1.62,    // 입구 안쪽 반지름 (벽 두께 여유 포함)
  // 높이별 안쪽 반지름 (바닥 0.85에서 1.626 → 입구 3.83에서 1.72, 직선)
  innerR: (y) => 1.626 + (1.72 - 1.626) * Math.min(1, Math.max(0, (y - 0.85) / (3.83 - 0.85))),
};
const SIDE_R = 1.8;          // 컵 바깥 옆면 반지름 (손잡이 방향 계산용)

// 컵 스타일 — 평면 일러스트처럼: 단색 면 + 얇은 외곽선, 안쪽은 흰색 (선 설정은 toon.js의 LINE)
export const CUP_LOOK = {
  color: '#b2e3bd',      // 컵 면 색 (연한 옥색) — 흰 컵을 원하면 '#ffffff'
};

const HANDLE_VIEW = Math.atan2(0.88, -0.48); // 화면에서 손잡이가 오른쪽 뒤를 향하도록
const DEFAULT_PITCH = 0.5;   // 컵 안 코코아가 보이도록 위쪽을 살짝 앞으로
const PITCH_LIMIT = [-0.15, 1.15];
const ZOOM_LIMIT = [0.65, 1.3];

const MOBILE = 768;

/** 노드 변환(음수 스케일 포함)을 지오메트리에 직접 적용 → 컵 좌표 = 모델 좌표 */
function bakeTransform(mesh) {
  mesh.updateMatrix();
  const m = mesh.matrix.clone();
  const g = mesh.geometry.clone();
  g.applyMatrix4(m);
  if (m.determinant() < 0 && g.index) {
    // 반전된 모델: 삼각형 감김 방향을 바로잡아 앞/뒷면이 올바르게 판정되도록
    const idx = g.index.array;
    for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
    g.index.needsUpdate = true;
  }
  g.computeVertexNormals();
  mesh.geometry = g;
  mesh.position.set(0, 0, 0);
  mesh.quaternion.identity();
  mesh.scale.set(1, 1, 1);
  mesh.updateMatrix();
}

export class TeacupScene {
  constructor({ canvas, hitEl, badgeEl, onToolClick, onMiniClick, onHover, onFirstTouch }) {
    this.canvas = canvas;
    this.hitEl = hitEl;
    this.badgeEl = badgeEl;
    this.onToolClick = onToolClick;
    this.onMiniClick = onMiniClick;
    this.onHover = onHover || (() => {});       // (kind, item, event)
    this.onFirstTouch = onFirstTouch || (() => {});

    this.mode = 'home';
    this.ready = false;

    // 회전 상태 (관성)
    this.yaw = 0;
    this.pitch = DEFAULT_PITCH;
    this.vYaw = 0;
    this.vPitch = 0;
    this.zoom = 1;
    this.zoomTarget = 1;
    this.intro = 1;        // 첫 등장 애니메이션용 배율

    // 화면 배치 (px) — GSAP로 보간
    this.layout = { x: 0, y: 0, d: 0 };
    this.layoutTween = null;

    this._initRenderer();
    this._initScene();
    this._bindPointer();

    this._onResize = this._onResize.bind(this);
    window.addEventListener('resize', this._onResize);
    // 모바일: 스크롤할 때 주소창이 접히거나 펴지면서 화면 크기가 바뀜 → 바로 다시 맞춤
    window.visualViewport?.addEventListener('resize', this._onResize);
    if (window.ResizeObserver) new ResizeObserver(() => this._onResize()).observe(this.canvas);
    this._onResize();

    this._tick = this._tick.bind(this);
    this.clock = new THREE.Clock();
    requestAnimationFrame(this._tick);
  }

  /* ------------------------------------------------------------------ */
  _initRenderer() {
    const r = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;   // 지정한 색 그대로 (평면 일러스트)
    r.shadowMap.enabled = false;           // 그림자 없음
    this.renderer = r;
  }

  _initScene() {
    this.scene = new THREE.Scene();
    // 화각을 좁혀 원근감을 줄임 → 평면 그래픽처럼 보이는 3D
    this.camera = new THREE.PerspectiveCamera(13, 1, 1, 400);
    this.camera.position.set(0, 0, 110);
    // 조명 없음: 모든 면은 단색(MeshBasicMaterial / 셰이더)으로 칠해짐

    // anchor(위치·스케일) → pitch → yaw → modelRoot
    this.anchor = new THREE.Group();
    this.pitchGroup = new THREE.Group();
    this.yawGroup = new THREE.Group();
    this.anchor.add(this.pitchGroup);
    this.pitchGroup.add(this.yawGroup);
    this.scene.add(this.anchor);

    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
  }

  /** GLB 로드 */
  load() {
    return new Promise((resolve, reject) => {
      const loader = new GLTFLoader();
      const done = (gltf) => { this._setupModel(gltf.scene); resolve(); };
      // 단일 HTML 버전: 모델이 파일 안에 내장되어 있으면 그것을 사용 (더블클릭으로 열기 가능)
      if (window.TEACUP_GLB_BASE64) {
        const bin = atob(window.TEACUP_GLB_BASE64);
        const buf = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
        loader.parse(buf.buffer, '', done, reject);
        return;
      }
      loader.load(MODEL_URL, done, undefined, reject);
    });
  }

  _setupModel(root) {
    this.modelRoot = root;

    // 컵 = 정점 수가 가장 많은 메시, 받침 = 그 다음 (있을 때만)
    const meshes = [];
    root.traverse((o) => { if (o.isMesh) meshes.push(o); });
    meshes.forEach((o) => {
      bakeTransform(o);
      stylize(o, { fill: cupMaterial({ color: CUP_LOOK.color, inner: CUP_INNER }) });
    });
    meshes.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count);
    [this.cup, this.saucer] = meshes;
    root.updateMatrixWorld(true);

    // 손잡이 방향 계산 (반지름이 가장 큰 정점들의 평균 각도)
    const pos = this.cup.geometry.attributes.position;
    const v = new THREE.Vector3();
    let sx = 0, sz = 0;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(this.cup.matrix);
      if (Math.hypot(v.x, v.z) > SIDE_R + 0.6) { sx += v.x; sz += v.z; }
    }
    this.handleAngle = Math.atan2(sx, sz);
    this.defaultYaw = HANDLE_VIEW - this.handleAngle;
    this.yaw = this.defaultYaw;

    // 컵 앞면 로고 (정면 = 처음 보이는 면) → stickers.js
    this.stickers = addCupStickers(root, this.handleAngle - HANDLE_VIEW);
    this.yawGroup.add(root);
    this.cocoa = new Cocoa(root, CUP_INNER);
  }

  /** 마시멜로 넣기 → 컵 크기 기준으로 화면 배치 */
  addCocoa(list, getProject) {
    const root = this.modelRoot;
    this.cocoa.addMarshmallows(list, getProject);
    root.position.set(0, 0, 0);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    // 회전해도 잘리지 않도록: 컵 축 기준 반경과 높이 중 큰 값
    this.modelRadius = Math.max(size.y, Math.hypot(size.x, size.z) * 0.8) / 2;
    root.position.set(0, -center.y, 0);
    this.ready = true;
    this._applyLayout();
    this.canvas.classList.add('is-ready');
  }

  /** 첫 진입 연출: 컵이 확대되며 등장 → 코코아가 따라짐 → 마시멜로가 퐁당 */
  playIntro() {
    if (!window.gsap) return;          // GSAP이 없으면 완성된 상태로 바로 표시
    this.cocoa.emptyForIntro();
    this.intro = 0;
    const yaw0 = this.yaw;
    this.yaw = yaw0 - 1.4;
    this.vYaw = 0;
    const tl = window.gsap.timeline();
    tl.to(this, { intro: 1, duration: 1.25, ease: 'back.out(1.35)' }, 0.15)
      .to(this, { yaw: yaw0, duration: 1.6, ease: 'power3.out' }, 0.15)
      .add(() => this.cocoa.pour(window.gsap), 0.95);
  }

  /* ------------------------------------------------------------------ */
  /* LAYOUT : 페이지별 컵 위치 계산                                       */
  /* ------------------------------------------------------------------ */
  /** 캔버스의 실제 화면 크기 (모바일 사파리 주소창 때문에 window 크기와 다를 수 있음) */
  _size() {
    return { W: this.canvas.clientWidth || window.innerWidth, H: this.canvas.clientHeight || window.innerHeight };
  }

  _metrics() {
    const { W, H } = this._size();
    const nav = document.getElementById('nav').getBoundingClientRect();
    // 슬라이드 중이어도 최종 위치 기준으로 계산 (offset 값은 transform 영향을 받지 않음)
    const el = document.getElementById('sidebar');
    const side = { left: el.offsetLeft, width: el.offsetWidth };
    return { W, H, navH: nav.height, side, mobile: W <= MOBILE };
  }

  /** 모드별 목표 배치 {x, y, d} — 문서 좌표(home) 또는 뷰포트 좌표 */
  targetFor(mode) {
    const { W, H, navH, side, mobile } = this._metrics();
    if (mode === 'home') {
      document.getElementById('sidebar').style.setProperty('--cup-slot', '0px');
      if (mobile) {
        const h = document.querySelector('.page--home')?.offsetHeight || H * 0.72;
        const d = Math.min(W * 0.72, h * 0.66);   // 컵 크기 (모바일)
        return { x: W / 2, y: navH + h / 2, d, scroll: true, hit: { left: 0, top: navH, width: W, height: h } };
      }
      // HOME은 회색 영역이 숨겨져 있으므로 화면 전체 너비의 중앙
      const h = H - navH;
      const d = Math.min(W * 0.62, h * 0.58);   // 컵 크기 (데스크톱) — 숫자를 줄이면 더 작아짐
      return { x: W / 2, y: navH + h / 2, d, scroll: true, hit: { left: 0, top: navH, width: W, height: h } };
    }
    if (mobile && this.docked) {
      // 캔버스가 동그란 배지 안에 들어가 있음 → 배지 정중앙
      const b = this.badgeEl.getBoundingClientRect();
      return { x: W / 2, y: H / 2, d: b.width * 0.56, scroll: false, hit: { left: b.left, top: b.top, width: b.width, height: b.height } };
    }
    if (mobile) {
      // 오른쪽 아래 동그란 배지의 실제 위치에 맞춤 (CSS .cup-badge)
      const b = this.badgeEl?.getBoundingClientRect();
      const c = this.canvas.getBoundingClientRect();
      if (b && b.width) {
        const x = b.left + b.width / 2 - c.left, y = b.top + b.height / 2 - c.top;
        return { x, y, d: b.width * 0.56, scroll: false, hit: { left: b.left, top: b.top, width: b.width, height: b.height } };
      }
      const s = 92, m = 14;
      return { x: W - m - s / 2, y: H - m - s / 2, d: s * 0.56, scroll: false, hit: { left: W - m - s, top: H - m - s, width: s, height: s } };
    }
    const sideW = W - side.left;
    const slot = Math.min(sideW * 0.44, (H - navH) * 0.25);   // 회색 영역의 작은 컵 크기 — 숫자를 줄이면 더 작아짐
    const x = side.left + sideW / 2;
    const y = H - slot / 2 - sideW * 0.08;
    document.getElementById('sidebar').style.setProperty('--cup-slot', `${slot + sideW * 0.06}px`);
    return { x, y, d: slot, scroll: false, hit: { left: x - slot / 2, top: y - slot / 2, width: slot, height: slot } };
  }

  /** 페이지 전환 시 호출 */
  setMode(mode, { instant = false } = {}) {
    const prev = this.mode;
    if (this.docked) this._dock(false);   // 이동 애니메이션은 전체 화면 캔버스에서
    this.mode = mode === 'home' ? 'home' : 'mini';
    const target = this.targetFor(this.mode);
    this._target = target;
    this._placeHit(target);

    const from = { ...this.layout };
    // 홈 → 서브 : 스크롤 기준 좌표를 뷰포트 기준으로 변환
    if (prev === 'home' && this.mode === 'mini') from.y -= window.scrollY;
    if (prev === 'mini' && this.mode === 'home') from.y += window.scrollY;
    this.layout = from;

    if (this.layoutTween) this.layoutTween.kill();
    if (instant || !window.gsap || !this.layout.d) {
      Object.assign(this.layout, { x: target.x, y: target.y, d: target.d });
      this._applyLayout();
      this._maybeDock();
      return;
    }
    if (this.mode === 'mini') {
      this.zoomTarget = 1;
      this.vYaw += 0.06; // 축소되며 살짝 회전
    }
    if (this.mode === 'home') this.vYaw -= 0.05;

    this.layoutTween = window.gsap.to(this.layout, {
      x: target.x, y: target.y, d: target.d,
      duration: 1.15,
      ease: 'power3.inOut',
      onUpdate: () => this._applyLayout(),
      onComplete: () => this._maybeDock(),
    });
    window.gsap.to(this, { pitch: DEFAULT_PITCH, duration: 1.15, ease: 'power3.inOut' });
  }

  _placeHit(t) {
    const s = this.hitEl.style;
    s.position = t.scroll ? 'absolute' : 'fixed';
    s.left = `${t.hit.left}px`;
    s.top = `${t.hit.top}px`;
    s.width = `${t.hit.width}px`;
    s.height = `${t.hit.height}px`;
    this.hitEl.dataset.mode = this.mode;
    this.hitEl.setAttribute('role', this.mode === 'mini' ? 'link' : 'presentation');
    this.hitEl.setAttribute('aria-label', this.mode === 'mini' ? 'HOME으로 돌아가기' : '3D 컵');
  }

  /* 모바일 작은 컵: 캔버스를 동그란 배지 "안"으로 옮김
     → 스크롤해서 주소창이 접혀도 원과 컵이 한 덩어리로 같이 움직여서 절대 어긋나지 않음 */
  _maybeDock() {
    const mobile = (window.innerWidth || 0) <= MOBILE;
    const want = this.mode === 'mini' && mobile && !!this.badgeEl && this.badgeEl.getBoundingClientRect().width > 0;
    if (want !== !!this.docked) this._dock(want);
  }

  _dock(on) {
    const c = this.canvas;
    if (on) {
      this._home = this._home || { parent: c.parentNode, next: c.nextSibling };
      this.badgeEl.appendChild(c);
      c.classList.add('is-docked');
      this.hitEl.classList.add('is-docked');
    } else {
      const b = this.badgeEl.getBoundingClientRect();
      const { parent, next } = this._home;
      parent.insertBefore(c, next && next.parentNode === parent ? next : null);
      c.classList.remove('is-docked');
      this.hitEl.classList.remove('is-docked');
      // 배지 기준 좌표 → 화면 기준 좌표
      this.layout.x = b.left + b.width / 2;
      this.layout.y = b.top + b.height / 2;
    }
    this.docked = on;
    this._badgeKey = '';
    if (on) { this.layoutTween?.kill(); this.layoutTween = null; }
    this._resizeNow();
  }

  _onResize() {
    if (this._resizing) return;
    if (this.docked && (window.innerWidth || 0) > MOBILE) { this._dock(false); return; }
    if (!this.docked && this.mode === 'mini' && (!this.layoutTween || !this.layoutTween.isActive())) {
      const mobile = (window.innerWidth || 0) <= MOBILE;
      if (mobile && this.ready && this.badgeEl?.getBoundingClientRect().width) { this._dock(true); return; }
    }
    this._resizing = true;
    try { this._resizeNow(); } finally { this._resizing = false; }
  }

  _resizeNow() {
    const { W, H } = this._size();
    this.renderer.setSize(W, H, false);
    setResolution(W, H, this.renderer.getPixelRatio());
    this.camera.aspect = W / H;
    this.camera.updateProjectionMatrix();
    const t = this.targetFor(this.mode);
    this._target = t;
    this._placeHit(t);
    if (!this.layoutTween || !this.layoutTween.isActive()) {
      Object.assign(this.layout, { x: t.x, y: t.y, d: t.d });
    }
    this._applyLayout();
  }

  /** 모바일 작은 컵: 원(배지)이나 캔버스가 조금이라도 움직이면 매 프레임 다시 맞춤 */
  _syncBadge() {
    if (!this.ready || this.mode !== 'mini' || !this.badgeEl || this.docked) return;
    const b = this.badgeEl.getBoundingClientRect();
    if (!b.width) return;                       // PC에서는 배지가 숨겨져 있음
    const c = this.canvas;
    const key = `${Math.round(b.left)},${Math.round(b.top)},${c.clientWidth},${c.clientHeight}`;
    if (key === this._badgeKey) return;
    this._badgeKey = key;
    this._onResize();
  }

  /** px 배치 → 월드 위치/스케일 */
  _applyLayout() {
    if (!this.ready) return;
    const { W, H } = this._size();
    const dist = this.camera.position.z;
    const k = (2 * dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) / H; // world per px
    const scrollY = this.mode === 'home' && this._target?.scroll ? window.scrollY : 0;
    const x = (this.layout.x - W / 2) * k;
    const y = -(this.layout.y - scrollY - H / 2) * k;
    this.anchor.position.set(x, y, 0);
    // 화면 가장자리에서도 원근 왜곡 없이 정면에서 본 듯 보이도록 카메라 쪽으로 살짝 회전
    this.anchor.rotation.set(Math.atan2(y, dist), Math.atan2(-x, dist), 0, 'YXZ');
    const s = (this.layout.d * k) / (2 * this.modelRadius);
    this.baseScale = s;
    // 컵이 작을수록 선도 가늘게 (지름 240px 이상이면 기본 두께)
    setLineScale(Math.min(1, Math.max(0.42, this.layout.d / 240)));
    this.anchor.scale.setScalar(Math.max(1e-4, s * this.zoom * this.intro));
  }

  /* ------------------------------------------------------------------ */
  /* POINTER                                                              */
  /* ------------------------------------------------------------------ */
  _setRay(e) {
    const c = this.canvas.getBoundingClientRect();
    this.ndc.set(((e.clientX - c.left) / c.width) * 2 - 1, -((e.clientY - c.top) / c.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
  }

  /** 포인터 아래 무엇이 있는지: 'tool' | 'cup' | null */
  _pick(e) {
    if (!this.ready) return { kind: null };
    this._setRay(e);
    const targets = [this.cup, this.saucer, ...this.cocoa.objects()].filter(Boolean);
    const hit = this.raycaster.intersectObjects(targets, true)[0];
    if (!hit) return { kind: null };
    const item = this.cocoa.itemFromObject(hit.object);
    if (item) return { kind: 'tool', hit, item };
    return { kind: 'cup', hit };
  }

  _localRay() {
    const inv = new THREE.Matrix4().copy(this.modelRoot.matrixWorld).invert();
    const r = this.raycaster.ray.clone().applyMatrix4(inv);
    r.direction.normalize();
    return r;
  }

  _bindPointer() {
    const el = this.hitEl;
    this.pointers = new Map();
    let drag = null;

    const down = (e) => {
      if (!this.ready) return;
      el.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // 두 손가락: 핀치 줌
      if (this.pointers.size === 2 && this.mode === 'home') {
        if (drag?.type === 'tool') this.cocoa.endDrag(drag.item);
        const [a, b] = [...this.pointers.values()];
        drag = { type: 'pinch', start: Math.hypot(a.x - b.x, a.y - b.y), zoom: this.zoomTarget };
        return;
      }
      if (this.pointers.size > 1) return;

      const pick = this.mode === 'home' ? this._pick(e) : { kind: 'cup' };
      drag = { type: 'rotate', x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, pick };
      if (pick.kind === 'tool') {
        drag.type = 'tool';
        drag.item = pick.item;
        this.cocoa.beginDrag(pick.item);
        this.onFirstTouch();
      }
      this.vYaw = this.vPitch = 0;
      document.documentElement.classList.add('is-pointer-down');
      e.preventDefault();
    };

    const move = (e) => {
      if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (!drag) {
        // hover 상태 → 커서 모드 + 마시멜로 살짝 떠오름
        if (e.pointerType === 'mouse' && this.ready) {
          const p = this.mode === 'home' ? this._pick(e) : { kind: 'mini' };
          const item = p.item || null;
          if (p.kind !== this._hoverKind || item !== this._hoverItem) {
            this._hoverKind = p.kind; this._hoverItem = item;
            this.cocoa.setHover(item);
          }
          this.onHover(p.kind, item, e);
        }
        return;
      }

      if (drag.type === 'pinch') {
        if (this.pointers.size < 2) return;
        const [a, b] = [...this.pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        this.zoomTarget = THREE.MathUtils.clamp(drag.zoom * (dist / drag.start), ...ZOOM_LIMIT);
        return;
      }

      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      const now = performance.now();
      const dt = Math.max(8, now - drag.t);

      if (drag.type === 'tool') {
        if (drag.moved > 4) {
          this._setRay(e);
          this.cocoa.dragTo(drag.item, this._localRay());
          this.onHover('tool-drag', drag.item, e);
        }
      } else {
        const speed = this.mode === 'home' ? 0.0062 : 0.012;
        this.yaw += dx * speed;
        this.pitch = THREE.MathUtils.clamp(this.pitch + dy * speed * 0.8, ...PITCH_LIMIT);
        // 관성용 속도 (프레임 단위로 환산)
        this.vYaw = (dx * speed) * (16 / dt);
        this.vPitch = (dy * speed * 0.8) * (16 / dt);
      }
      drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
    };

    const up = (e) => {
      this.pointers.delete(e.pointerId);
      if (!drag) return;
      if (drag.type === 'pinch') { if (this.pointers.size === 0) drag = null; return; }
      const click = drag.moved < 6;
      if (drag.type === 'tool') {
        this.cocoa.endDrag(drag.item);
        if (click) this.onToolClick?.(drag.item.project?.id);
      }
      if (this.mode === 'mini' && click) this.onMiniClick?.();
      if (performance.now() - drag.t > 90) { this.vYaw = 0; this.vPitch = 0; } // 멈춘 뒤 놓으면 관성 없음
      drag = null;
      document.documentElement.classList.remove('is-pointer-down');
    };

    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', () => {
      if (drag) return;
      this._hoverKind = null; this._hoverItem = null;
      this.cocoa?.setHover(null);
      this.onHover(null, null);
    });

    el.addEventListener('wheel', (e) => {
      if (this.mode !== 'home') return;
      e.preventDefault();
      const f = Math.exp(-e.deltaY * 0.0012);
      this.zoomTarget = THREE.MathUtils.clamp(this.zoomTarget * f, ...ZOOM_LIMIT);
    }, { passive: false });

    el.addEventListener('keydown', (e) => {
      if (this.mode === 'mini' && (e.key === 'Enter' || e.key === ' ')) this.onMiniClick?.();
    });
    el.tabIndex = 0;
  }

  /* ------------------------------------------------------------------ */
  _tick() {
    requestAnimationFrame(this._tick);
    this._syncBadge();
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const f = dt * 60;

    // 관성
    const dragging = document.documentElement.classList.contains('is-pointer-down');
    if (!dragging) {
      this.yaw += this.vYaw * f;
      this.pitch = THREE.MathUtils.clamp(this.pitch + this.vPitch * f, ...PITCH_LIMIT);
      const damp = Math.pow(0.93, f);
      this.vYaw *= damp;
      this.vPitch *= damp;
      // 작은 컵은 천천히 자동 회전
      if (this.mode === 'mini') this.yaw += 0.004 * f;
    }

    // 줌 보간
    this.zoom += (this.zoomTarget - this.zoom) * (1 - Math.pow(0.85, f));

    this.yawGroup.rotation.y = this.yaw;
    this.pitchGroup.rotation.x = this.pitch;

    if (this.ready) {
      this.cocoa.step(f, dt);
      if (!this.layoutTween || !this.layoutTween.isActive()) this._applyLayout(); // 스크롤/줌 반영
      else this.anchor.scale.setScalar(Math.max(1e-4, this.baseScale * this.zoom * this.intro));
    }
    this.renderer.render(this.scene, this.camera);
  }
}
