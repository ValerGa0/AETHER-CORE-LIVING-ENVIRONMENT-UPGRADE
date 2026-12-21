// ============================================================
// AETHER — ЖИВАЯ 3D-СРЕДА (Three.js / WebGL)
// ------------------------------------------------------------
// Основная визуальная форма системы, не декоративная сцена:
// · пространственная архитектура: ядро + 7 узлов-модулей
// · живые связи: трубки-контуры + бегущие пакеты данных
// · интерактив: hover, выбор узла, раскрытие, полёт камеры
// · реальное состояние модулей → цвет/пульс/масштаб узлов
// · камера: орбита, панорама, масштаб, автодрейф, фокусировка
// Без космоса, звёзд и туманностей: камера-биореактор,
// полярная решётка пола, восходящие биолюминесцентные споры.
// ============================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { aether, STATUS_HEX } from '../core/aether';
import type { CoreSnapshot, ModuleStatus } from '../core/aether';

const CORE_POS = new THREE.Vector3(0, 2.6, 0);
const DEFAULT_CAM = new THREE.Vector3(11.5, 7.0, 13.5);
const DEFAULT_TARGET = new THREE.Vector3(0, 2.3, 0);

interface NodeRig {
  id: string;
  group: THREE.Group;
  mesh: THREE.Mesh;
  meshMat: THREE.MeshStandardMaterial;
  shell: THREE.Mesh;
  shellMat: THREE.MeshBasicMaterial;
  spriteMat: THREE.SpriteMaterial;
  stemAttr: THREE.BufferAttribute;
  baseY: number;
  phase: number;
}

interface CurveRec {
  curve: THREE.QuadraticBezierCurve3;
  moduleIdx: number;
  fromCore: boolean;
}

interface Packet {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  curveIdx: number;
  t: number;
  speed: number;
  dir: 1 | -1;
  active: boolean;
}

function disposeMaterial(m: THREE.Material) {
  const bm = m as THREE.MeshBasicMaterial;
  if (bm.map) bm.map.dispose();
  m.dispose();
}

export class AetherScene {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private clock = new THREE.Clock();
  private time = 0;
  private raf = 0;
  private disposed = false;

  private snap: CoreSnapshot = aether.getSnapshot();
  private onPick: (id: string | null) => void;

  private glowTex: THREE.CanvasTexture;
  private nodes: NodeRig[] = [];
  private nodeById = new Map<string, NodeRig>();
  private pickMeshes: THREE.Object3D[] = [];
  private curves: CurveRec[] = [];
  private packets: Packet[] = [];

  private coreInner!: THREE.Mesh;
  private coreInnerMat!: THREE.MeshStandardMaterial;
  private coreWire!: THREE.Mesh;
  private ringA!: THREE.Mesh;
  private ringB!: THREE.Mesh;
  private coreLight!: THREE.PointLight;

  private selectRing!: THREE.Mesh;
  private spores!: THREE.Points;
  private sporeAttr!: THREE.BufferAttribute;
  private sporeSpeeds!: Float32Array;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private hoverId: string | null = null;
  private selectedId: string | null = null;
  private fly: { target: THREE.Vector3; cam: THREE.Vector3 | null } | null = null;
  private lastInteract = 0;
  private downX = 0;
  private downY = 0;

  private tmpColor = new THREE.Color();
  private tmpVec = new THREE.Vector3();
  private tmpScale = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, onPick: (id: string | null) => void) {
    this.onPick = onPick;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0x040806, 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040806);
    this.scene.fog = new THREE.FogExp2(0x040806, 0.026);

    this.camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 120);
    this.camera.position.copy(DEFAULT_CAM);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.copy(DEFAULT_TARGET);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 28;
    this.controls.maxPolarAngle = Math.PI * 0.52;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.4;

    // свет: изумрудное сердце + серебряный контровой
    this.scene.add(new THREE.HemisphereLight(0x9fd8c0, 0x0a1f16, 0.5));
    this.scene.add(new THREE.AmbientLight(0x0e1a14, 1.4));
    const dir = new THREE.DirectionalLight(0xc9d6cf, 0.7);
    dir.position.set(-8, 12, 6);
    this.scene.add(dir);

    this.glowTex = this.makeGlowTexture();

    this.buildFloor();
    this.buildCore();
    this.buildNodes();
    this.buildLinks();
    this.buildPackets(110);
    this.buildSpores(260);

    // кольцо выбора
    this.selectRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.016, 8, 72),
      new THREE.MeshBasicMaterial({ color: 0x00ffa3, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.selectRing.rotation.x = Math.PI / 2;
    this.selectRing.visible = false;
    this.scene.add(this.selectRing);

    canvas.style.cursor = 'grab';
    window.addEventListener('resize', this.onResize);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointerup', this.onPointerUp);
    this.controls.addEventListener('start', this.onUserStart);

    this.loop();
  }

  // ── текстуры ─────────────────────────────────────────────
  private makeGlowTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }

  private makeLabelSprite(text: string): THREE.Sprite {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 80;
    const ctx = c.getContext('2d')!;
    ctx.font = '600 40px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,255,163,0.9)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(216,230,223,0.95)';
    ctx.fillText(text, 128, 42);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.85 });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(1.5, 0.47, 1);
    sprite.position.y = 1.05;
    return sprite;
  }

  // ── пол камеры-биореактора ───────────────────────────────
  private buildFloor() {
    const grid = new THREE.PolarGridHelper(15, 12, 6, 72, 0x146b4c, 0x0a3524);
    const gm = grid.material as THREE.Material | THREE.Material[];
    const gridMats = Array.isArray(gm) ? gm : [gm];
    gridMats.forEach((mat) => {
      mat.transparent = true;
      mat.opacity = 0.3;
    });
    this.scene.add(grid);

    // световой бассейн под ядром
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    g.addColorStop(0, 'rgba(0,255,163,0.22)');
    g.addColorStop(0.4, 'rgba(0,255,163,0.06)');
    g.addColorStop(1, 'rgba(0,255,163,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(16, 64),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.02;
    this.scene.add(pool);

    // граница камеры
    const rim = new THREE.Mesh(
      new THREE.RingGeometry(15.6, 15.68, 128),
      new THREE.MeshBasicMaterial({ color: 0xc9d6cf, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }),
    );
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.03;
    this.scene.add(rim);
  }

  // ── ядро системы ─────────────────────────────────────────
  private buildCore() {
    const group = new THREE.Group();
    group.position.copy(CORE_POS);

    this.coreInnerMat = new THREE.MeshStandardMaterial({
      color: 0x032015,
      emissive: 0x00ffa3,
      emissiveIntensity: 1.6,
      roughness: 0.3,
      metalness: 0.2,
    });
    this.coreInner = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 32), this.coreInnerMat);
    group.add(this.coreInner);

    this.coreWire = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.05, 1),
      new THREE.MeshBasicMaterial({ color: 0xc9d6cf, wireframe: true, transparent: true, opacity: 0.22 }),
    );
    group.add(this.coreWire);

    this.ringA = new THREE.Mesh(
      new THREE.TorusGeometry(1.55, 0.014, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0x00ffa3, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.ringA.rotation.x = Math.PI / 2.2;
    group.add(this.ringA);

    this.ringB = new THREE.Mesh(
      new THREE.TorusGeometry(1.95, 0.01, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0xc9d6cf, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.ringB.rotation.x = Math.PI / 1.7;
    this.ringB.rotation.y = 0.4;
    group.add(this.ringB);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.glowTex, color: 0x00ffa3, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    halo.scale.setScalar(4.6);
    group.add(halo);

    this.coreLight = new THREE.PointLight(0x00ffa3, 90, 42, 2);
    group.add(this.coreLight);

    this.coreInner.userData.moduleId = null;
    this.pickMeshes.push(this.coreInner);
    this.scene.add(group);
  }

  // ── узлы модулей ─────────────────────────────────────────
  private buildNodes() {
    for (const m of this.snap.modules) {
      const group = new THREE.Group();
      group.position.set(m.pos[0], m.pos[1], m.pos[2]);

      const meshMat = new THREE.MeshStandardMaterial({
        color: 0x07130d,
        emissive: STATUS_HEX.active,
        emissiveIntensity: 0.9,
        roughness: 0.32,
        metalness: 0.3,
        flatShading: true,
      });
      const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.36, 1), meshMat);
      mesh.userData.moduleId = m.id;

      const shellMat = new THREE.MeshBasicMaterial({ color: 0xc9d6cf, wireframe: true, transparent: true, opacity: 0.12 });
      const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.66, 1), shellMat);

      const spriteMat = new THREE.SpriteMaterial({
        map: this.glowTex,
        color: STATUS_HEX.active,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.scale.setScalar(2.1);

      group.add(mesh, shell, sprite, this.makeLabelSprite(m.code));
      this.scene.add(group);

      // нить-подвес к решётке пола
      const stemGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(m.pos[0], 0.02, m.pos[2]),
        new THREE.Vector3(m.pos[0], m.pos[1] - 0.45, m.pos[2]),
      ]);
      const stem = new THREE.Line(stemGeo, new THREE.LineBasicMaterial({ color: 0x9fb4ab, transparent: true, opacity: 0.14 }));
      this.scene.add(stem);

      const rig: NodeRig = {
        id: m.id,
        group,
        mesh,
        meshMat,
        shell,
        shellMat,
        spriteMat,
        stemAttr: stemGeo.getAttribute('position') as THREE.BufferAttribute,
        baseY: m.pos[1],
        phase: m.pos[0] * 1.3 + m.pos[2],
      };
      this.nodes.push(rig);
      this.nodeById.set(m.id, rig);
      this.pickMeshes.push(mesh);
    }
  }

  // ── живые связи ──────────────────────────────────────────
  private buildLinks() {
    const n = this.snap.modules.length;
    // ядро → каждый модуль
    this.snap.modules.forEach((m, i) => {
      const p = new THREE.Vector3(m.pos[0], m.pos[1], m.pos[2]);
      const mid = CORE_POS.clone().lerp(p, 0.5).add(new THREE.Vector3(0, 1.15, 0));
      this.curves.push({ curve: new THREE.QuadraticBezierCurve3(CORE_POS.clone(), mid, p), moduleIdx: i, fromCore: true });
    });
    // кольцо модуль ↔ модуль
    for (let i = 0; i < n; i++) {
      const a = this.snap.modules[i].pos;
      const b = this.snap.modules[(i + 1) % n].pos;
      const pa = new THREE.Vector3(a[0], a[1], a[2]);
      const pb = new THREE.Vector3(b[0], b[1], b[2]);
      const mid = pa.clone().lerp(pb, 0.5).add(new THREE.Vector3(0, -0.55, 0));
      this.curves.push({ curve: new THREE.QuadraticBezierCurve3(pa, mid, pb), moduleIdx: i, fromCore: false });
    }
    for (const rec of this.curves) {
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(rec.curve, 44, 0.013, 5, false),
        new THREE.MeshBasicMaterial({ color: 0x14e09b, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      this.scene.add(tube);
    }
  }

  // ── пакеты данных ────────────────────────────────────────
  private buildPackets(count: number) {
    const geo = new THREE.SphereGeometry(0.05, 8, 8);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.packets.push({ mesh, mat, curveIdx: 0, t: 0, speed: 0.15, dir: 1, active: false });
    }
  }

  // ── биолюминесцентные споры (не звёзды: ближний слой) ────
  private buildSpores(count: number) {
    const pos = new Float32Array(count * 3);
    this.sporeSpeeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = 2 + Math.random() * 11.5;
      const a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 0.3 + Math.random() * 8.5;
      pos[i * 3 + 2] = Math.sin(a) * r;
      this.sporeSpeeds[i] = 0.06 + Math.random() * 0.16;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.sporeAttr = geo.getAttribute('position') as THREE.BufferAttribute;
    this.spores = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: this.glowTex,
        color: 0x35ffb4,
        size: 0.09,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    this.scene.add(this.spores);
  }

  // ── публичный API сцены ──────────────────────────────────
  setSnapshot(s: CoreSnapshot) {
    this.snap = s;
  }

  /** Выбор узла: раскрытие + полёт камеры. null — возврат к общему виду. */
  focus(id: string | null) {
    this.selectedId = id;
    this.lastInteract = performance.now();
    if (id) {
      const rig = this.nodeById.get(id);
      if (!rig) return;
      const p = rig.group.position.clone();
      const dirv = p.clone().sub(CORE_POS).setY(0).normalize();
      const cam = p.clone().add(dirv.multiplyScalar(3.6)).add(new THREE.Vector3(0, 1.4, 0));
      this.fly = { target: p, cam };
      this.selectRing.visible = true;
    } else {
      this.fly = { target: DEFAULT_TARGET.clone(), cam: DEFAULT_CAM.clone() };
      this.selectRing.visible = false;
    }
  }

  // ── интерактив ───────────────────────────────────────────
  private onPointerMove = (e: PointerEvent) => {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickMeshes, false);
    const id = hits.length ? (hits[0].object.userData.moduleId as string | null) : null;
    if (id !== this.hoverId) {
      this.hoverId = id;
      this.renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
    }
  };

  private onPointerDown = (e: PointerEvent) => {
    this.downX = e.clientX;
    this.downY = e.clientY;
  };

  private onPointerUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - this.downX, e.clientY - this.downY) > 7) return;
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickMeshes, false);
    const id = hits.length ? (hits[0].object.userData.moduleId as string | null) : null;
    this.onPick(id);
  };

  private onUserStart = () => {
    this.lastInteract = performance.now();
    this.fly = null;
  };

  private onResize = () => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  // ── кадр ─────────────────────────────────────────────────
  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.time += dt;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
  };

  private update(dt: number) {
    const ease = 1 - Math.exp(-3.2 * dt);
    const fast = 1 - Math.exp(-6 * dt);

    // полёт камеры
    if (this.fly) {
      this.controls.target.lerp(this.fly.target, ease);
      if (this.fly.cam) this.camera.position.lerp(this.fly.cam, ease * 0.85);
      const doneT = this.controls.target.distanceTo(this.fly.target) < 0.04;
      const doneC = !this.fly.cam || this.camera.position.distanceTo(this.fly.cam) < 0.08;
      if (doneT && doneC) this.fly = null;
    }
    this.controls.autoRotate = !this.fly && performance.now() - this.lastInteract > 9000;
    this.controls.update();

    const snap = this.snap;
    const modules = snap.modules;
    const avgLoad = modules.reduce((s, m) => s + m.load, 0) / Math.max(1, modules.length);
    const errCount = modules.filter((m) => m.status === 'error').length;
    const t = this.time;

    // ── ядро пульсирует общей нагрузкой ──
    const pulse = 1 + Math.sin(t * 1.9) * 0.045 + avgLoad * 0.1;
    this.coreInner.scale.setScalar(pulse);
    this.coreInnerMat.emissiveIntensity = 1.25 + avgLoad * 1.1 + Math.sin(t * 2.3) * 0.2;
    this.coreInnerMat.emissive.lerp(this.tmpColor.setHex(errCount > 0 ? 0xff7a5c : 0x00ffa3), 0.04);
    this.coreWire.rotation.y += dt * 0.16;
    this.coreWire.rotation.z += dt * 0.04;
    this.ringA.rotation.z += dt * 0.32;
    this.ringB.rotation.z -= dt * 0.24;
    this.coreLight.intensity = 80 + avgLoad * 70 + Math.sin(t * 2.1) * 8;

    // ── узлы = реальное состояние модулей ──
    for (let i = 0; i < this.nodes.length; i++) {
      const rig = this.nodes[i];
      const m = modules[i];
      if (!m) continue;

      const target = this.tmpColor.setHex(STATUS_HEX[m.status]);
      rig.meshMat.emissive.lerp(target, fast * 0.8);
      rig.spriteMat.color.lerp(target, fast * 0.8);

      let intensity: number;
      switch (m.status) {
        case 'error':
          intensity = 0.5 + Math.random() * 1.9;
          break;
        case 'recovering':
          intensity = 0.7 + (Math.sin(t * 6) + 1) * 0.7;
          break;
        case 'warning':
          intensity = 1.1 + Math.sin(t * 9) * 0.4;
          break;
        case 'busy':
          intensity = 1.5;
          break;
        case 'restarting':
          intensity = 0.25 + (Math.sin(t * 3) + 1) * 0.15;
          break;
        default:
          intensity = 0.55 + m.load * 1.0;
      }
      rig.meshMat.emissiveIntensity += (intensity - rig.meshMat.emissiveIntensity) * fast;

      const s = m.status === 'error' ? 0.72 : 0.78 + m.load * 0.5;
      this.tmpScale.setScalar(s);
      rig.mesh.scale.lerp(this.tmpScale, fast);
      rig.mesh.rotation.y += dt * (0.15 + m.load * 0.5);

      const isSel = this.selectedId === rig.id;
      const isHov = this.hoverId === rig.id;
      const shellTarget = (isSel ? 1.55 : isHov ? 1.28 : 1.12) + Math.sin(t * 1.4 + rig.phase) * 0.03;
      rig.shell.scale.lerp(this.tmpScale.setScalar(shellTarget), fast);
      rig.shellMat.opacity += ((isSel ? 0.3 : isHov ? 0.24 : 0.12) - rig.shellMat.opacity) * fast;
      rig.shell.rotation.y += dt * (0.1 + m.load * 0.3);
      rig.shell.rotation.x += dt * 0.05;

      rig.spriteMat.opacity = 0.32 + m.load * 0.3 + (isSel ? 0.15 : 0);

      // органическое дыхание + нить
      rig.group.position.y = rig.baseY + Math.sin(t * 0.75 + rig.phase) * 0.14;
      rig.stemAttr.setY(1, rig.group.position.y - 0.45);
      rig.stemAttr.needsUpdate = true;
    }

    // ── кольцо выбора ──
    if (this.selectRing.visible && this.selectedId) {
      const rig = this.nodeById.get(this.selectedId);
      if (rig) {
        this.selectRing.position.copy(rig.group.position);
        this.selectRing.rotation.z += dt * 0.9;
        this.selectRing.scale.setScalar(1 + Math.sin(t * 2.4) * 0.06);
      }
    }

    // ── потоки данных ──
    const flowNorm = THREE.MathUtils.clamp(snap.flow / 2600, 0.08, 1);
    const speedMul = (snap.paused ? 0.12 : snap.speed) * (0.6 + flowNorm);
    for (const pkt of this.packets) {
      if (!pkt.active) {
        if (Math.random() < dt * (0.35 + flowNorm * 1.5)) {
          const idx = Math.floor(Math.random() * this.curves.length);
          const rec = this.curves[idx];
          const st: ModuleStatus = modules[rec.moduleIdx]?.status ?? 'active';
          pkt.curveIdx = idx;
          pkt.dir = rec.fromCore ? 1 : Math.random() < 0.5 ? 1 : -1;
          pkt.t = pkt.dir > 0 ? 0 : 1;
          pkt.speed = 0.1 + Math.random() * 0.16;
          pkt.mat.color.setHex(STATUS_HEX[st]);
          pkt.mesh.scale.setScalar(0.7 + Math.random() * 0.8);
          pkt.mesh.visible = true;
          pkt.active = true;
        }
        continue;
      }
      pkt.t += dt * pkt.speed * speedMul * pkt.dir;
      if (pkt.t > 1 || pkt.t < 0) {
        pkt.active = false;
        pkt.mesh.visible = false;
        continue;
      }
      this.curves[pkt.curveIdx].curve.getPoint(pkt.t, this.tmpVec);
      pkt.mesh.position.copy(this.tmpVec);
    }

    // ── споры ──
    const sporeMul = snap.paused ? 0.3 : 1;
    for (let i = 0; i < this.sporeSpeeds.length; i++) {
      let y = this.sporeAttr.getY(i) + this.sporeSpeeds[i] * dt * sporeMul;
      if (y > 9) y = 0.4;
      this.sporeAttr.setY(i, y);
    }
    this.sporeAttr.needsUpdate = true;
    this.spores.rotation.y += dt * 0.012;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    const el = this.renderer.domElement;
    el.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointerup', this.onPointerUp);
    this.controls.dispose();
    this.scene.traverse((obj) => {
      const anyObj = obj as unknown as { geometry?: THREE.BufferGeometry; material?: THREE.Material | THREE.Material[] };
      if (anyObj.geometry) anyObj.geometry.dispose();
      if (Array.isArray(anyObj.material)) anyObj.material.forEach(disposeMaterial);
      else if (anyObj.material) disposeMaterial(anyObj.material);
    });
    this.glowTex.dispose();
    this.renderer.dispose();
  }
}
