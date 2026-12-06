/* =========================================================================
   COCOA — 컵 안의 코코아 + 동동 떠 있는 마시멜로
   - 평면 일러스트 스타일 (단색 + 얇은 선, 그림자 없음)
   - 첫 진입 연출: 위에서 코코아가 따라지며 차오름 → 마시멜로가 퐁당 떨어져 동동
   - 마시멜로 = 대표 작업물: 호버하면 이름, 드래그하면 둥둥 밀림, 클릭하면 이동
   - 좌표는 컵 모델(glTF Scene) 로컬 기준, 컵 축 = Y축
   ========================================================================= */
import * as THREE from 'three';
import { stylize, ringLine, disposeLine } from './toon.js';

export const COCOA = {
  color: '#7b4a32',        // 코코아 색
  level: 3.45,             // 코코아 높이 (컵 바닥 0.9 ~ 입구 3.83)
  streamWidth: 0.17,       // 따르는 줄기 굵기
  marshmallow: { radius: 0.42, height: 0.5 },
};

export class Cocoa {
  /**
   * @param {THREE.Object3D} root
   * @param {object} cup { floorY, rimY, innerR: (y) => 반지름 }
   */
  constructor(root, cup) {
    this.root = root;
    this.cup = cup;
    this.group = new THREE.Group();
    this.group.name = 'cocoa';
    root.add(this.group);

    this.level = COCOA.level;
    this.time = 0;
    this.ripples = [];
    this.items = [];

    // 표면 (단색 원판) + 컵 벽과 만나는 선
    const fill = new THREE.MeshBasicMaterial({ color: COCOA.color, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    this.surface = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), fill);
    this.surface.raycast = () => {};
    this.edge = ringLine(1, { seg: 96 });
    this.group.add(this.surface, this.edge);

    // 따르는 코코아 줄기
    const streamGeo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true).translate(0, 0.5, 0);
    this.stream = new THREE.Mesh(streamGeo, new THREE.MeshBasicMaterial({ color: COCOA.color }));
    stylize(this.stream, { fill: this.stream.material, crease: false });
    this.stream.raycast = () => {};
    this.stream.visible = false;
    this.group.add(this.stream);
    this.streamTop = 0;
    this.streamBottom = 0;

    this._applySurface();
  }

  surfaceR() { return this.cup.innerR(this.level) + 0.01; }

  _applySurface() {
    const r = this.surfaceR();
    this.surface.scale.setScalar(r);
    this.surface.position.y = this.level;
    this.edge.scale.setScalar(r - 0.035);       // 벽 바로 안쪽에 선이 보이도록
    this.edge.position.y = this.level + 0.003;
    this.surface.visible = this.edge.visible = this.level > this.cup.floorY + 0.02;
  }

  /* ---------------- 마시멜로 ---------------- */
  addMarshmallows(list, getProject) {
    const { radius, height } = COCOA.marshmallow;
    list.forEach((d, i) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 24), new THREE.MeshBasicMaterial({ color: d.color || '#ffffff' }));
      stylize(mesh, { fill: mesh.material });
      const holder = new THREE.Group();
      holder.add(mesh);
      this.group.add(holder);

      const a = (i / list.length) * Math.PI * 2 + 0.6;
      const item = {
        data: d,
        project: getProject(d.projectId),
        holder, mesh,
        p: new THREE.Vector2(Math.cos(a), Math.sin(a)).multiplyScalar(0.75),
        v: new THREE.Vector2(),
        y: 0, vy: 0,
        tilt: new THREE.Vector2((i % 2 ? 1 : -1) * 0.5, i === 1 ? 1.25 : 0.15), // 하나는 옆으로 누운 모양
        wob: new THREE.Vector2(),
        spin: i * 1.9,
        phase: i * 2.1,
        floating: true,
        hover: 0, hoverTo: 0,
        target: null,
      };
      item.y = this._rest(item);
      mesh.userData.cocoaItem = item;
      holder.userData.cocoaItem = item;
      this.items.push(item);
    });
    this._applyItems(0);
  }

  _rest(it) { return this.level + (it.tilt.y > 1 ? 0.12 : 0.1); }

  itemFromObject(obj) {
    while (obj) {
      if (obj.userData?.cocoaItem) return obj.userData.cocoaItem;
      obj = obj.parent;
    }
    return null;
  }
  objects() { return this.items.map((i) => i.holder); }

  setHover(item) { this.items.forEach((it) => { it.hoverTo = it === item ? 1 : 0; }); }
  beginDrag(item) { item.dragging = true; item.hoverTo = 1; }
  dragTo(item, localRay) {
    const o = localRay.origin, d = localRay.direction;
    if (Math.abs(d.y) < 1e-4) return;
    const t = (this.level - o.y) / d.y;
    if (t < 0) return;
    item.target = new THREE.Vector2(o.x + d.x * t, o.z + d.z * t);
  }
  endDrag(item) {
    item.dragging = false;
    item.target = null;
    item.hoverTo = 0;
    item.vy -= 0.03; // 살짝 퐁
    this._ripple(item.p, 0.5);
  }

  /* ---------------- 물결 ---------------- */
  _ripple(p, start = 0.3) {
    const line = ringLine(1, { seg: 64, opacity: 0.9 });
    line.position.set(p.x, this.level + 0.004, p.y);
    line.scale.setScalar(start);
    this.group.add(line);
    this.ripples.push({ line, r: start, life: 1 });
  }

  /* ---------------- 등장 연출 ---------------- */
  /** 컵을 비워 둠 (코코아 없음, 마시멜로 숨김) */
  emptyForIntro() {
    this.level = this.cup.floorY;
    this.items.forEach((it) => { it.floating = false; it.holder.visible = false; });
    this._applySurface();
  }

  /** 코코아 따르기 → 마시멜로 떨어뜨리기 (GSAP 타임라인 반환) */
  pour(gsap) {
    const top = 16;
    const s = this.stream;
    const state = { top, bottom: top };
    const tl = gsap.timeline();
    s.scale.set(COCOA.streamWidth, 0.001, COCOA.streamWidth);
    const sync = () => {
      s.visible = state.top - state.bottom > 0.01;
      s.position.y = state.bottom;
      s.scale.y = Math.max(0.001, state.top - state.bottom);
      this._applySurface();
    };
    // 1) 줄기가 위에서 내려와 표면에 닿음
    tl.to(state, { bottom: () => this.level, duration: 0.32, ease: 'power2.in', onUpdate: sync })
      .add(() => { this.pouring = true; })
      // 2) 코코아가 차오름 (줄기 끝은 표면을 따라감)
      .to(this, {
        level: COCOA.level, duration: 1.7, ease: 'power1.out',
        onUpdate: () => { state.bottom = this.level; sync(); },
      })
      // 3) 줄기가 끊겨서 떨어짐
      .to(state, { top: () => this.level, duration: 0.3, ease: 'power2.in', onUpdate: sync,
        onStart: () => { this.pouring = false; } })
      .add(() => { s.visible = false; this._ripple(new THREE.Vector2(0, 0), 0.25); })
      // 4) 마시멜로 퐁당
      .add(() => this.dropMarshmallows(), '+=0.15');
    return tl;
  }

  dropMarshmallows(stagger = 0.28) {
    this.items.forEach((it, k) => {
      setTimeout(() => {
        it.holder.visible = true;
        it.floating = true;
        it.y = this.level + 9 + k * 0.5;
        it.vy = 0;
        it.falling = true;
        it.wob.set((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4);
      }, k * stagger * 1000);
    });
  }

  /* ---------------- 매 프레임 ---------------- */
  step(f, dt) {
    this.time += dt;
    this._applySurface();

    // 따르는 동안 표면에 물결
    if (this.pouring) {
      this._pourTick = (this._pourTick || 0) + f;
      if (this._pourTick > 9) { this._pourTick = 0; this._ripple(new THREE.Vector2(0, 0), 0.22); }
    }

    // 물결 퍼짐
    const maxR = this.surfaceR();
    this.ripples = this.ripples.filter((rp) => {
      rp.r += 0.025 * f;
      rp.life -= 0.022 * f;
      const center = Math.hypot(rp.line.position.x, rp.line.position.z);
      const lim = Math.max(0.05, maxR - center - 0.02);
      rp.line.scale.setScalar(Math.min(rp.r, lim));
      rp.line.position.y = this.level + 0.004;
      rp.line.material.opacity = Math.max(0, rp.life) * 0.9;
      rp.line.material.transparent = true;
      if (rp.life <= 0 || rp.r >= lim + 0.3) {
        this.group.remove(rp.line);
        disposeLine(rp.line);
        return false;
      }
      return true;
    });

    this._applyItems(f);
  }

  _applyItems(f) {
    const items = this.items;
    const R = this.surfaceR();
    const g = COCOA.marshmallow.radius;

    for (const it of items) {
      if (!it.floating) continue;
      const rest = this._rest(it) + it.hover * 0.14 + Math.sin(this.time * 1.6 + it.phase) * 0.025;
      it.hover += (it.hoverTo - it.hover) * (1 - Math.pow(0.8, f));

      if (it.falling) {
        it.vy -= 0.014 * f;
        it.y += it.vy * f;
        if (it.y <= rest) {
          it.falling = false;
          it.vy *= 0.35;                              // 퐁당 → 물에 잠겼다 떠오름
          this._ripple(it.p, 0.3);
          this.items.forEach((o) => { if (o !== it) o.vy -= 0.012; });
          it.wob.add(new THREE.Vector2((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6));
        }
      } else {
        // 부력 스프링 (동동)
        it.vy += (rest - it.y) * 0.05 * f;
        it.vy *= Math.pow(0.9, f);
        it.y += it.vy * f;
      }

      // 수평 이동 (드래그 · 흐름)
      if (it.target) it.v.addScaledVector(it.target.clone().sub(it.p), 0.08 * f);
      it.v.add(new THREE.Vector2(Math.sin(this.time * 0.5 + it.phase), Math.cos(this.time * 0.4 + it.phase)).multiplyScalar(0.0004 * f));
      it.v.multiplyScalar(Math.pow(it.target ? 0.7 : 0.94, f));
      it.p.addScaledVector(it.v, f);

      // 흔들림 감쇠
      it.wob.multiplyScalar(Math.pow(0.95, f));
    }

    // 서로 밀어내기 + 컵 벽 안쪽에 머물기
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const a = items[i], b = items[j];
          if (!a.floating || !b.floating) continue;
          const d = b.p.clone().sub(a.p);
          const len = d.length() || 1e-4;
          const min = g * 2 + 0.04;
          if (len < min) {
            const push = d.multiplyScalar((min - len) / len / 2);
            const wa = a.dragging ? 0.2 : 1, wb = b.dragging ? 0.2 : 1;
            a.p.addScaledVector(push, -wa); b.p.addScaledVector(push, wb);
            a.v.addScaledVector(push, -0.4 * wa); b.v.addScaledVector(push, 0.4 * wb);
          }
        }
      }
      for (const it of items) {
        const lim = Math.max(0, R - g - 0.06);
        const l = it.p.length();
        if (l > lim) {
          it.p.multiplyScalar(lim / l);
          const n = it.p.clone().normalize();
          const vn = it.v.dot(n);
          if (vn > 0) it.v.addScaledVector(n, -vn * 1.4);
        }
      }
    }

    for (const it of items) {
      it.holder.position.set(it.p.x, it.y, it.p.y);
      const t = this.time;
      it.holder.rotation.set(
        it.tilt.y + it.wob.x * Math.sin(t * 6 + it.phase) + Math.sin(t * 1.3 + it.phase) * 0.05,
        it.spin,
        it.tilt.x * 0.3 + it.wob.y * Math.cos(t * 5 + it.phase) + Math.cos(t * 1.1 + it.phase) * 0.05,
        'YXZ'
      );
    }
  }
}
