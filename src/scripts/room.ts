// Hati's 3D room: a lamp-lit desk against a wall with a whiteboard and a pinboard.
// Built from simple shapes + canvas-drawn textures, so there are no model files to load.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export type RoomData = {
  name: string;
  role: string;
  thinking: string[];
  bugs: string[];
  coffeeSpots: { name: string; city?: string; note?: string }[];
  experiments: { month: string; title: string; status: string }[];
  record: { title: string; artist: string };
  casualBooks: { slug: string; title: string; author: string; cover?: string }[];
  nonfiction: { slug: string; title: string; author: string; cover?: string }[];
  papers: { slug: string; title: string; author: string; year: string }[];
  finished: { slug: string; title: string; author: string; cover?: string; favourite: boolean; rating?: number; kind: string }[];
  hasEmail: boolean;
  calendly: string;
  payItForward: { link: string; count: number };
  chess: string;
  cameras: { name: string; year?: string; note?: string }[];
  vinyl: { title: string; artist: string }[];
};

type Hit = { label: string | (() => string); onClick?: () => void; focus?: { pos: THREE.Vector3; target: THREE.Vector3; link?: { href: string; text: string } } };

const DESK_Y = 0.76;
const WALL_Z = -0.5;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ---------- small helpers ----------
const rand = (a: number, b: number) => a + Math.random() * (b - a);

function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, repeat = false) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!;
  draw(c, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}

function wrap(c: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (c.measureText(test).width > maxW && line) { c.fillText(line, x, y); y += lh; line = w; }
    else line = test;
  }
  if (line) { c.fillText(line, x, y); y += lh; }
  return y;
}

function woodTexture(base: string, dark: string) {
  return canvasTexture(1024, 512, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const y = rand(0, h), amp = rand(1, 7), f = rand(0.004, 0.012), ph = rand(0, 6);
      c.strokeStyle = Math.random() < 0.8 ? dark : 'rgba(255,215,170,0.07)';
      c.globalAlpha = rand(0.05, 0.28);
      c.lineWidth = rand(0.6, 3);
      c.beginPath();
      for (let x = 0; x <= w; x += 8) c.lineTo(x, y + Math.sin(x * f + ph) * amp);
      c.stroke();
    }
    c.globalAlpha = 1;
  }, true);
}

function noiseTexture(base: [number, number, number], spread: number, size = 512) {
  return canvasTexture(size, size, (c, w, h) => {
    const img = c.createImageData(w, h);
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * spread;
      img.data[i] = base[0] + n; img.data[i + 1] = base[1] + n * 0.9; img.data[i + 2] = base[2] + n * 0.8; img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  }, true);
}

function corkTexture() {
  return canvasTexture(1024, 1024, (c, w, h) => {
    c.fillStyle = '#b07a45'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) {
      const v = Math.random();
      c.fillStyle = v < 0.5 ? `rgba(70,38,12,${rand(0.15, 0.5)})` : `rgba(235,195,140,${rand(0.1, 0.35)})`;
      c.beginPath(); c.arc(rand(0, w), rand(0, h), rand(0.6, 2.6), 0, 7); c.fill();
    }
  }, true);
}

// ---------- the scene ----------
export function initRoom(root: HTMLElement, data: RoomData) {
  const canvasHost = root.querySelector<HTMLElement>('[data-room-canvas]')!;
  const tip = root.querySelector<HTMLElement>('[data-room-tip]')!;
  const toastEl = root.querySelector<HTMLElement>('[data-room-toast]')!;
  const toast = (text: string, link?: { href: string; text: string; soon: string }, more?: { href: string; text: string }) => {
    toastEl.querySelector('[data-toast-text]')!.textContent = text;
    const m = toastEl.querySelector<HTMLAnchorElement>('[data-toast-more]')!;
    m.hidden = !more; if (more) { m.href = more.href; m.textContent = more.text; }
    const a = toastEl.querySelector<HTMLAnchorElement>('[data-toast-link]')!, soon = toastEl.querySelector<HTMLElement>('[data-toast-soon]')!;
    a.hidden = !link?.href; soon.hidden = !link || !!link.href;
    if (link?.href) { a.href = link.href; a.textContent = link.text; } else if (link) soon.textContent = link.soon;
    toastEl.hidden = false;
    toastEl.style.animation = 'none'; void toastEl.offsetWidth; toastEl.style.animation = '';
  };
  toastEl.querySelector('[data-toast-close]')!.addEventListener('click', () => { toastEl.hidden = true; });
  const back = root.querySelector<HTMLButtonElement>('[data-room-back]')!;
  const goBtn = root.querySelector<HTMLButtonElement>('[data-room-go]')!;
  let goHref = '';

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  canvasHost.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#120c08');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.1;

  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 20);
  const HOME_POS = new THREE.Vector3(-0.15, 2.0, 3.55);
  const HOME_TARGET = new THREE.Vector3(-0.12, 1.02, 0.12);
  camera.position.copy(HOME_POS);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(HOME_TARGET);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.rotateSpeed = 0.35;
  controls.update();
  const az = controls.getAzimuthalAngle(), pol = controls.getPolarAngle();
  controls.minAzimuthAngle = az - 0.42; controls.maxAzimuthAngle = az + 0.32;
  controls.minPolarAngle = pol - 0.22; controls.maxPolarAngle = pol + 0.12;

  const hits: THREE.Object3D[] = [];
  const interactive = (o: THREE.Object3D, hit: Hit) => { o.userData.hit = hit; hits.push(o); return o; };
  const std = (opts: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(opts);
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, cast = true, receive = true) => {
    const x = new THREE.Mesh(g, m); x.castShadow = cast; x.receiveShadow = receive; return x;
  };

  // ---------- room shell ----------
  const plaster = noiseTexture([168, 140, 112], 26);
  plaster.repeat.set(4, 2);
  const wall = mesh(new THREE.PlaneGeometry(8, 4), std({ map: plaster, roughness: 0.95, color: '#c9ae8e' }), false, true);
  wall.position.set(0, 1.6, WALL_Z);
  scene.add(wall);
  const floorWood = woodTexture('#3a2414', 'rgba(15,8,3,1)');
  floorWood.repeat.set(4, 4);
  const floor = mesh(new THREE.PlaneGeometry(8, 6), std({ map: floorWood, roughness: 0.7 }), false, true);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 1.5);
  scene.add(floor);

  // ---------- the desk: L-shaped, dark cherry, brass hardware ----------
  // main run along the wall (x -1.35..1.35), the L arm comes towards the room on the right (z 0.475..1.35)
  const deskGroup = new THREE.Group(); scene.add(deskGroup);
  const cherryTex = woodTexture('#5a2716', 'rgba(20,6,2,1)'); cherryTex.repeat.set(2, 1);
  const cherry = std({ map: cherryTex, roughness: 0.42, color: '#b46a48' });
  const cherryDark = std({ map: cherryTex, roughness: 0.5, color: '#8a4c33' });
  const brass = std({ color: '#c9a35a', metalness: 0.9, roughness: 0.28 });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material = cherry, parent: THREE.Object3D = deskGroup) => {
    const b = mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); parent.add(b); return b;
  };
  const TOP = 0.045, FRONT = 0.475, ARM_X0 = 0.75, ARM_X1 = 1.35, ARM_Z1 = 1.35;
  // tops with a thin moulded edge
  box(2.7, TOP, 0.95, 0, DESK_Y - TOP / 2, 0);
  box(ARM_X1 - ARM_X0, TOP, ARM_Z1 - FRONT, (ARM_X0 + ARM_X1) / 2, DESK_Y - TOP / 2, (FRONT + ARM_Z1) / 2);
  box(2.1, 0.012, 0.012, -0.3, DESK_Y - TOP - 0.006, FRONT + 0.002, cherryDark);
  box(0.012, 0.012, ARM_Z1 - FRONT, ARM_X0 - 0.002, DESK_Y - TOP - 0.006, (FRONT + ARM_Z1) / 2, cherryDark);
  box(ARM_X1 - ARM_X0, 0.012, 0.012, (ARM_X0 + ARM_X1) / 2, DESK_Y - TOP - 0.006, ARM_Z1 + 0.002, cherryDark);
  // a recessed panel with a brass ring pull, facing +z (front) or -x (towards the knee space)
  const panelFront = (w: number, h: number, x: number, y: number, z: number, face: 'z' | '-x', handle: 'ring' | 'bar' | 'knob' = 'ring', parent: THREE.Object3D = deskGroup) => {
    const g = new THREE.Group();
    box(w, h, 0.018, 0, 0, 0, cherry, g);
    box(w - 0.05, h - 0.05, 0.008, 0, 0, 0.011, cherryDark, g);
    if (handle === 'ring') { const r = mesh(new THREE.TorusGeometry(0.016, 0.003, 8, 20), brass); r.position.set(0, h / 2 - 0.045, 0.022); g.add(r); const k = mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.01, 12), brass); k.rotation.x = Math.PI / 2; k.position.set(0, h / 2 - 0.03, 0.02); g.add(k); }
    if (handle === 'bar') { const b = mesh(new THREE.BoxGeometry(Math.min(0.14, w * 0.4), 0.012, 0.016), brass); b.position.set(0, 0, 0.022); g.add(b); }
    if (handle === 'knob') { const k = mesh(new THREE.SphereGeometry(0.011, 16, 12), brass); k.position.set(0, 0, 0.024); g.add(k); }
    g.position.set(x, y, z);
    if (face === '-x') g.rotation.y = -Math.PI / 2;
    parent.add(g); return g;
  };
  // left pedestal: carcass, two drawers over a cabinet door
  box(0.56, DESK_Y - TOP, 0.9, -1.05, (DESK_Y - TOP) / 2, 0.0);
  panelFront(0.52, 0.12, -1.05, DESK_Y - TOP - 0.075, FRONT, 'z', 'bar');
  panelFront(0.52, 0.12, -1.05, DESK_Y - TOP - 0.205, FRONT, 'z', 'bar');
  panelFront(0.52, 0.4, -1.05, 0.245, FRONT, 'z', 'ring');
  box(0.6, 0.04, 0.92, -1.05, 0.02, 0.0, cherryDark); // plinth
  // right end of the main run: a side panel under the corner
  box(0.03, DESK_Y - TOP, 0.9, ARM_X1 - 0.015, (DESK_Y - TOP) / 2, 0.0);
  // L arm pedestal at the far end: drawers facing the knee space, a door on its end
  box(0.56, DESK_Y - TOP, 0.5, 1.05, (DESK_Y - TOP) / 2, 1.08);
  box(0.6, 0.04, 0.52, 1.05, 0.02, 1.08, cherryDark);
  [0, 1, 2].forEach((k) => panelFront(0.46, 0.18, ARM_X0 + 0.02, DESK_Y - TOP - 0.11 - k * 0.205, 1.08, '-x', 'bar'));
  panelFront(0.52, 0.62, 1.05, 0.35, ARM_Z1 - 0.01, 'z', 'ring');
  // modesty panel at the back of the knee space
  box(1.5, 0.4, 0.02, 0.0, DESK_Y - TOP - 0.2, -0.4, cherryDark);
  // centre pencil drawer (above the knee space) - it opens, my glasses are in it
  const DRAWER_X = 0.0, DRAWER_Y = DESK_Y - TOP - 0.05, DRAWER_Z = FRONT - 0.004;
  const drawer = new THREE.Group();
  const dFront = mesh(new THREE.BoxGeometry(0.6, 0.075, 0.018), cherry); drawer.add(dFront);
  const dInset = mesh(new THREE.BoxGeometry(0.56, 0.045, 0.008), cherryDark); dInset.position.z = 0.011; drawer.add(dInset);
  const dHandle = mesh(new THREE.BoxGeometry(0.14, 0.012, 0.016), brass); dHandle.position.set(0, 0, 0.024); drawer.add(dHandle);
  const drawerWood = std({ map: cherryTex, roughness: 0.55, color: '#7a4630' });
  const dBottom = mesh(new THREE.BoxGeometry(0.56, 0.006, 0.36), drawerWood); dBottom.position.set(0, -0.032, -0.19); drawer.add(dBottom);
  for (const sx of [-0.28, 0.28]) { const side = mesh(new THREE.BoxGeometry(0.01, 0.06, 0.36), drawerWood); side.position.set(sx, -0.005, -0.19); drawer.add(side); }
  const dBack = mesh(new THREE.BoxGeometry(0.56, 0.06, 0.01), drawerWood); dBack.position.set(0, -0.005, -0.37); drawer.add(dBack);
  const felt = mesh(new THREE.BoxGeometry(0.54, 0.003, 0.34), std({ color: '#3d4a3a', roughness: 1 })); felt.position.set(0, -0.028, -0.19); drawer.add(felt);
  drawer.position.set(DRAWER_X, DRAWER_Y, DRAWER_Z);
  deskGroup.add(drawer);
  let drawerOpen = false, drawerPos = 0;
  const drawerLight = new THREE.PointLight('#ffe2b8', 0, 0.8, 2);
  drawerLight.position.set(DRAWER_X, DESK_Y - 0.01, DRAWER_Z + 0.32); scene.add(drawerLight);

  // ---------- hutch organiser in the back corner ----------
  const hutch = new THREE.Group();
  const HW = 0.56, HH = 0.3, HD = 0.24;
  box(HW, 0.018, HD, 0, HH, 0, cherry, hutch);
  box(HW, 0.012, HD, 0, 0.006, 0, cherry, hutch);
  for (const hx of [-HW / 2 + 0.009, HW / 2 - 0.009, -0.07]) box(0.018, HH, HD, hx, HH / 2, 0, cherry, hutch);
  box(HW, HH, 0.01, 0, HH / 2, -HD / 2 + 0.005, cherryDark, hutch);
  box(HW / 2 + 0.06, 0.012, HD - 0.01, 0.13, 0.15, 0.005, cherry, hutch);
  // two little drawers on the right, cubbies with letters and paper on the left
  panelFront(0.32, 0.12, 0.13, 0.08, HD / 2, 'z', 'knob', hutch);
  panelFront(0.32, 0.12, 0.13, 0.225, HD / 2, 'z', 'knob', hutch);
  const paperMat = std({ color: '#f1ece0', roughness: 0.9 }), envMat = std({ color: '#d9c7a3', roughness: 0.9 });
  for (let k = 0; k < 6; k++) { const p = mesh(new THREE.BoxGeometry(0.17, 0.003, 0.2), k % 2 ? envMat : paperMat); p.position.set(-0.165 + rand(-0.005, 0.005), 0.016 + k * 0.004, 0.0); p.rotation.y = rand(-0.05, 0.05); hutch.add(p); }
  for (let k = 0; k < 4; k++) { const e = mesh(new THREE.BoxGeometry(0.004, 0.11, 0.16), k % 2 ? paperMat : envMat); e.position.set(-0.22 + k * 0.035, 0.2, 0.0); e.rotation.z = 0.12; hutch.add(e); }
  hutch.position.set(1.04, DESK_Y, -0.3);
  scene.add(hutch);
  interactive(hutch, { label: 'the organiser · letters, notes, things to reply to' });

  // the desk has two sides: a cream felt mat for hobbies (left), a dark leather mat for work (right)
  const feltTex = noiseTexture([216, 205, 184], 22, 256); feltTex.repeat.set(3, 2);
  const hobbyMat = mesh(new THREE.BoxGeometry(1.15, 0.003, 0.66), std({ map: feltTex, roughness: 1, color: '#e6dcc8' }), false, true);
  hobbyMat.position.set(-0.68, DESK_Y + 0.0015, 0.04); scene.add(hobbyMat);
  const deskMatMesh = mesh(new THREE.BoxGeometry(0.82, 0.004, 0.56), std({ color: '#2f2e2c', roughness: 0.9 }), false, true);
  deskMatMesh.position.set(0.44, DESK_Y + 0.002, 0.12); scene.add(deskMatMesh);

  // ---------- moon lamp + lights ----------
  const metalDark = std({ color: '#151515', metalness: 0.6, roughness: 0.35 });
  const moonTex = canvasTexture(1024, 512, (c, w, h) => {
    c.fillStyle = '#d9d4c7'; c.fillRect(0, 0, w, h);
    // maria: the dark "seas"
    for (let i = 0; i < 14; i++) {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, 'rgba(120,112,100,0.55)'); g.addColorStop(1, 'rgba(120,112,100,0)');
      c.save(); c.translate(rand(0, w), rand(h * 0.2, h * 0.8)); c.scale(rand(40, 140), rand(30, 90)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore();
    }
    // craters
    for (let i = 0; i < 260; i++) {
      const x = rand(0, w), y = rand(0, h), r = Math.random() < 0.9 ? rand(2, 9) : rand(12, 26);
      c.fillStyle = 'rgba(90,84,76,0.35)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.strokeStyle = 'rgba(255,252,240,0.4)'; c.lineWidth = Math.max(1, r * 0.18); c.beginPath(); c.arc(x - r * 0.15, y - r * 0.15, r, 3.4, 5.6); c.stroke();
    }
    const img = c.getImageData(0, 0, w, h);
    for (let i = 0; i < img.data.length; i += 4) { const n = (Math.random() - 0.5) * 18; img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n; }
    c.putImageData(img, 0, 0);
  }, true);
  const lamp = new THREE.Group();
  const lampBase = mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.022, 40), std({ map: woodTexture('#6b4123', 'rgba(25,10,3,1)'), roughness: 0.45, color: '#a8703f' }));
  lampBase.position.y = 0.011; lamp.add(lampBase);
  const cradle = mesh(new THREE.TorusGeometry(0.045, 0.004, 10, 40, Math.PI), std({ color: '#c9a66b', metalness: 0.9, roughness: 0.3 }));
  cradle.rotation.x = Math.PI; cradle.position.y = 0.11; lamp.add(cradle);
  const stem = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 10), std({ color: '#c9a66b', metalness: 0.9, roughness: 0.3 }));
  stem.position.y = 0.045; lamp.add(stem);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 64, 48), new THREE.MeshStandardMaterial({ map: moonTex, emissiveMap: moonTex, emissive: '#ffe4bd', emissiveIntensity: 0.75, roughness: 0.9 }));
  bulb.position.y = 0.17; bulb.rotation.y = 0.8; bulb.castShadow = false; bulb.receiveShadow = false; lamp.add(bulb);
  lamp.position.set(0.0, DESK_Y, -0.3);
  scene.add(lamp);
  lamp.updateMatrixWorld(true);
  const moonCentre = bulb.getWorldPosition(new THREE.Vector3());

  // the moon is the main light; its own shadow-casting light sits just in front of it
  const lampLight = new THREE.PointLight('#ffe2b8', 2.6, 4, 2);
  lampLight.position.copy(moonCentre); // glows from inside, like a real moon lamp
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(1024, 1024);
  lampLight.shadow.bias = -0.002;
  lampLight.shadow.radius = 6;
  lampLight.shadow.camera.near = 0.02;
  scene.add(lampLight);
  const wallWash = new THREE.PointLight('#ffd6a0', 1.3, 2.2, 2);
  wallWash.position.set(moonCentre.x, moonCentre.y + 0.05, moonCentre.z - 0.12);
  scene.add(wallWash);
  const fill = new THREE.HemisphereLight('#ffd9b0', '#1a0f07', 0.2);
  scene.add(fill);
  const key = new THREE.DirectionalLight('#ffe2c2', 0.3);
  key.position.set(-1.5, 2.6, 1.8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -1.8; key.shadow.camera.right = 1.8; key.shadow.camera.top = 1.6; key.shadow.camera.bottom = -1.2;
  key.shadow.bias = -0.0005; key.shadow.radius = 6;
  scene.add(key);
  interactive(lamp, { label: 'the moon lamp · more moon soon' });

  // ---------- turntable ----------
  const tt = new THREE.Group();
  const plinth = mesh(new THREE.BoxGeometry(0.46, 0.08, 0.36), std({ map: woodTexture('#2b1a10', 'rgba(5,2,1,1)'), roughness: 0.4, color: '#5b3a24' }));
  plinth.position.y = 0.04; tt.add(plinth);
  const deck = mesh(new THREE.BoxGeometry(0.44, 0.004, 0.34), std({ color: '#1a1a1a', roughness: 0.5, metalness: 0.3 }));
  deck.position.y = 0.082; tt.add(deck);
  const platter = mesh(new THREE.CylinderGeometry(0.152, 0.152, 0.016, 64), std({ color: '#b5b5b5', metalness: 0.85, roughness: 0.3 }));
  platter.position.set(-0.06, 0.092, 0.01); tt.add(platter);
  const grooves = canvasTexture(1024, 1024, (c, w) => {
    c.fillStyle = '#0c0c0c'; c.fillRect(0, 0, w, w);
    for (let r = 160; r < 500; r += 3) { c.strokeStyle = r % 2 ? '#191919' : '#0f0f0f'; c.lineWidth = 2; c.beginPath(); c.arc(w / 2, w / 2, r, 0, 7); c.stroke(); }
    const label = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, 150);
    label.addColorStop(0, '#f5ef4a'); label.addColorStop(1, '#efe63a');
    c.fillStyle = label; c.beginPath(); c.arc(w / 2, w / 2, 150, 0, 7); c.fill();
    c.fillStyle = '#111'; c.font = '700 44px "JetBrains Mono", monospace'; c.textAlign = 'center';
    c.fillText((data.record.artist || 'side A').toUpperCase().slice(0, 14), w / 2, w / 2 - 40);
    c.font = '500 30px "JetBrains Mono", monospace';
    c.fillText((data.record.title || '').slice(0, 22), w / 2, w / 2 + 70);
    c.fillStyle = '#ddd'; c.beginPath(); c.arc(w / 2, w / 2, 10, 0, 7); c.fill();
  });
  const record = mesh(new THREE.CylinderGeometry(0.148, 0.148, 0.003, 96), [
    std({ color: '#0d0d0d', roughness: 0.4 }), std({ map: grooves, roughness: 0.32, metalness: 0.1 }), std({ color: '#0d0d0d' }),
  ] as unknown as THREE.Material);
  record.position.set(-0.06, 0.102, 0.01); tt.add(record);
  const spindle = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.02, 12), std({ color: '#ddd', metalness: 1, roughness: 0.2 }));
  spindle.position.set(-0.06, 0.108, 0.01); tt.add(spindle);
  const pivot = new THREE.Group(); pivot.position.set(0.15, 0.1, -0.12); tt.add(pivot);
  const pivotBase = mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.03, 32), std({ color: '#cfcfcf', metalness: 0.9, roughness: 0.25 }));
  pivot.add(pivotBase);
  const armGroup = new THREE.Group(); armGroup.position.y = 0.02; pivot.add(armGroup);
  const tube = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.25, 12), std({ color: '#e8e8e8', metalness: 0.95, roughness: 0.18 }));
  tube.rotation.x = Math.PI / 2; tube.position.z = 0.115; armGroup.add(tube);
  const cart = mesh(new THREE.BoxGeometry(0.022, 0.012, 0.04), std({ color: '#151515', roughness: 0.4 }));
  cart.position.set(0, -0.004, 0.24); armGroup.add(cart);
  const weight = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 20), std({ color: '#8c8c8c', metalness: 0.9, roughness: 0.3 }));
  weight.rotation.x = Math.PI / 2; weight.position.z = -0.04; armGroup.add(weight);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.005, 10, 8), new THREE.MeshStandardMaterial({ color: '#3a1410', emissive: '#ff4b2b', emissiveIntensity: 0 }));
  led.position.set(-0.2, 0.085, 0.165); tt.add(led);
  tt.position.set(-0.66, DESK_Y, -0.16);
  tt.rotation.y = 0.12;
  scene.add(tt);
  const deckBtn = () => document.querySelector<HTMLButtonElement>('#record-player .deck');
  interactive(tt, {
    label: () => data.record.title ? `${document.documentElement.classList.contains('record-playing') ? 'pause' : 'play'}: ${data.record.title} · ${data.record.artist}` : 'turntable · empty for now',
    onClick: () => { const b = deckBtn(); if (b && !b.disabled) b.click(); },
  });

  // ---------- coffee cup ----------
  const cup = new THREE.Group();
  const ceramic = std({ color: '#f3efe7', roughness: 0.22 });
  const body = mesh(new THREE.LatheGeometry([0, 0.03, 0.034, 0.037, 0.04, 0.041, 0.038, 0.036, 0].map((r, i) => new THREE.Vector2(r, [0, 0, 0.004, 0.03, 0.07, 0.082, 0.082, 0.008, 0.008][i])), 48), ceramic);
  cup.add(body);
  const coffee = mesh(new THREE.CircleGeometry(0.037, 40), std({ color: '#3b2112', roughness: 0.15 }), false, false);
  coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.07; cup.add(coffee);
  const handle = mesh(new THREE.TorusGeometry(0.022, 0.006, 12, 24, Math.PI * 1.2), ceramic);
  handle.position.set(0.045, 0.045, 0); handle.rotation.z = -Math.PI * 0.6; cup.add(handle);
  const saucer = mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.008, 48), ceramic);
  saucer.position.y = -0.004; cup.add(saucer);
  cup.position.set(1.12, DESK_Y + 0.008, 0.28);
  scene.add(cup);
  const extraSpots = [[0.98, 0.4], [1.24, 0.4], [1.1, 0.44], [0.9, 0.3], [1.22, 0.2], [1.04, 0.2], [0.86, 0.42], [1.16, 0.34]];
  let extraCups = 0;
  interactive(cup, {
    label: () => (extraCups ? `${extraCups + 1} coffees on the desk · another?` : 'coffee · click for another'),
    onClick: () => {
      if (extraCups < extraSpots.length) {
        const c2 = cup.clone(true);
        const [x, z] = extraSpots[extraCups];
        c2.position.set(x, cup.position.y, z); c2.rotation.y = rand(0, 6);
        delete c2.userData.hit;
        scene.add(c2);
        extraCups++;
      }
      if (extraCups >= 3) toast('Although I LOVE coffee, this is getting out of hand. Are you getting the next one, though?', { href: data.calendly, text: 'book a coffee chat →', soon: 'coffee-chat booking link coming soon' });
    },
  });

  // ---------- pay-it-forward jar (caffè sospeso), next to the coffee ----------
  const pifJar = new THREE.Group();
  const pifGlass = new THREE.MeshPhysicalMaterial({ color: '#e8f0ee', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.28, clearcoat: 1, side: THREE.DoubleSide });
  const pifBody = mesh(new THREE.CylinderGeometry(0.042, 0.04, 0.11, 40, 1, true), pifGlass, false, false);
  pifBody.position.y = 0.055; pifJar.add(pifBody);
  const pifBase = mesh(new THREE.CircleGeometry(0.04, 40), pifGlass, false, false); pifBase.rotation.x = -Math.PI / 2; pifBase.position.y = 0.002; pifJar.add(pifBase);
  const pifRim = mesh(new THREE.TorusGeometry(0.042, 0.003, 8, 40), pifGlass, false, false); pifRim.rotation.x = Math.PI / 2; pifRim.position.y = 0.11; pifJar.add(pifRim);
  // a few coins and a pifNote note inside
  const pifCoinMat = std({ color: '#c9a24a', metalness: 0.9, roughness: 0.3 });
  for (let k = 0; k < 7; k++) {
    const pifCoin = mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.002, 20), pifCoinMat);
    pifCoin.position.set(rand(-0.022, 0.022), 0.004 + k * 0.0025, rand(-0.022, 0.022)); pifCoin.rotation.set(rand(-0.4, 0.4), 0, rand(-0.4, 0.4));
    pifJar.add(pifCoin);
  }
  const pifNote = mesh(new THREE.BoxGeometry(0.03, 0.002, 0.02), std({ color: '#f5ef4a', roughness: 0.8 }));
  pifNote.position.set(0.006, 0.024, -0.006); pifNote.rotation.set(0.5, 0.4, 0.2); pifJar.add(pifNote);
  // kraft label on the front
  const pifLabelTex = canvasTexture(512, 256, (c, w, h) => {
    c.fillStyle = '#c8a77a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2a1d12'; c.textAlign = 'center';
    c.font = '700 64px Caveat, cursive'; c.fillText('pay it forward', w / 2, 112);
    c.font = '400 30px "JetBrains Mono", monospace'; c.fillText('caffè sospeso', w / 2, 180);
  });
  const pifLabel = mesh(new THREE.CylinderGeometry(0.0425, 0.0425, 0.05, 40, 1, true, -Math.PI * 0.35, Math.PI * 0.7), std({ map: pifLabelTex, roughness: 0.9, side: THREE.DoubleSide }), false, false);
  pifLabel.position.y = 0.055; pifJar.add(pifLabel);
  pifJar.position.set(0.9, DESK_Y, 0.04); pifJar.rotation.y = -0.25;
  scene.add(pifJar);
  interactive(pifJar, {
    label: 'pay it forward · a coffee for a stranger',
    onClick: () => toast(
      "Whenever I'm sad, I try to brighten someone else's day by paying for their coffee. Want to join in? Chip in and leave a message, I'll pass it on at the café and post the proof.",
      { href: data.payItForward.link, text: 'pay a coffee forward →', soon: 'the link to chip in is coming soon' },
      { href: '/odds-and-ends#pay-it-forward', text: data.payItForward.count ? `see the proof (${data.payItForward.count}) →` : 'how it works →' },
    ),
  });

  // ---------- hidden panda figurine (behind the cup) ----------
  const panda = new THREE.Group();
  const white = std({ color: '#f7f5ef', roughness: 0.6 }), black = std({ color: '#141414', roughness: 0.6 });
  const pb = mesh(new THREE.SphereGeometry(0.022, 24, 16), white); pb.scale.set(1, 0.9, 0.9); pb.position.y = 0.02; panda.add(pb);
  const ph = mesh(new THREE.SphereGeometry(0.017, 24, 16), white); ph.position.y = 0.05; panda.add(ph);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.SphereGeometry(0.0065, 12, 8), black); ear.position.set(s * 0.012, 0.064, 0); panda.add(ear);
    const eye = mesh(new THREE.SphereGeometry(0.005, 12, 8), black); eye.scale.set(1, 1.3, 0.6); eye.position.set(s * 0.007, 0.052, 0.014); panda.add(eye);
    const arm = mesh(new THREE.SphereGeometry(0.008, 12, 8), black); arm.position.set(s * 0.019, 0.025, 0.01); panda.add(arm);
  }
  panda.position.set(-1.24, DESK_Y, -0.42); panda.rotation.y = 0.6;
  scene.add(panda);
  interactive(panda, { label: '?', onClick: () => document.querySelector<HTMLElement>('[data-panda]')?.click() });

  // ---------- candle: amber glass jar, layered flame, soft halo ----------
  const candle = new THREE.Group();
  const jarGlass = new THREE.MeshPhysicalMaterial({ color: '#d08a3a', roughness: 0.08, metalness: 0, transmission: 0.75, thickness: 0.02, transparent: true, opacity: 0.55, side: THREE.DoubleSide, clearcoat: 1 });
  const jar = mesh(new THREE.CylinderGeometry(0.046, 0.044, 0.11, 48, 1, true), jarGlass, false, false);
  jar.position.y = 0.055; candle.add(jar);
  const jarBase = mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.006, 48), jarGlass, false, false); jarBase.position.y = 0.003; candle.add(jarBase);
  const wax = mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.075, 48), std({ color: '#f6ecd8', roughness: 0.6 }), false, true);
  wax.position.y = 0.04; candle.add(wax);
  const pool = mesh(new THREE.CircleGeometry(0.03, 32), std({ color: '#fff3d6', roughness: 0.2, emissive: '#ffb347', emissiveIntensity: 0.25 }), false, false);
  pool.rotation.x = -Math.PI / 2; pool.position.y = 0.0776; candle.add(pool);
  const labelTex = canvasTexture(512, 128, (c, w, h) => {
    c.fillStyle = '#c9b48f'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#3b2a1a'; c.font = '400 44px "Instrument Serif", serif'; c.textAlign = 'center'; c.fillText('☾  night desk', w / 2, h / 2 + 14);
  });
  const label = mesh(new THREE.CylinderGeometry(0.0465, 0.0465, 0.035, 48, 1, true, -0.9, 1.8), std({ map: labelTex, roughness: 0.9, side: THREE.DoubleSide }), false, false);
  label.position.y = 0.05; candle.add(label);
  const wick = mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.012, 6), std({ color: '#1a1a1a' })); wick.position.y = 0.083; candle.add(wick);
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ff9d3a', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 20, 14), flameMat);
  flame.scale.set(1, 2.4, 1); flame.position.y = 0.1; candle.add(flame);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.004, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff7d6' }));
  core.scale.set(1, 2.2, 1); core.position.y = 0.096; candle.add(core);
  const haloTex = canvasTexture(128, 128, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,190,110,0.9)'); g.addColorStop(0.3, 'rgba(255,150,60,0.35)'); g.addColorStop(1, 'rgba(255,140,40,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, w);
  });
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  halo.scale.set(0.12, 0.12, 1); halo.position.y = 0.1; candle.add(halo);
  const candleLight = new THREE.PointLight('#ffa24a', 0.45, 1.4, 2);
  candleLight.position.y = 0.13; candle.add(candleLight);
  candle.position.set(-0.3, DESK_Y, -0.33);
  scene.add(candle);
  let lightsDown = false;
  interactive(candle, {
    label: () => (lightsDown ? 'turn the moon back on' : 'candle · click to dim the moon'),
    onClick: () => { lightsDown = !lightsDown; },
  });

  // ---------- sudoku sheet ----------
  const minis = [...document.querySelectorAll<HTMLElement>('.sudoku-card .mini i')].map((i) => i.textContent || '');
  const sudokuTex = canvasTexture(840, 1188, (c, w, h) => {
    c.fillStyle = '#fbf9f2'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#222'; c.font = '600 44px "JetBrains Mono", monospace'; c.fillText('sudoku break', 70, 120);
    c.font = '400 28px "JetBrains Mono", monospace'; c.fillStyle = '#777'; c.fillText('click to play · 9×9', 70, 165);
    const gx = 70, gy = 230, s = 700, cell = s / 9;
    c.strokeStyle = '#222';
    for (let i = 0; i <= 9; i++) {
      c.lineWidth = i % 3 === 0 ? 6 : 2;
      c.beginPath(); c.moveTo(gx + i * cell, gy); c.lineTo(gx + i * cell, gy + s); c.stroke();
      c.beginPath(); c.moveTo(gx, gy + i * cell); c.lineTo(gx + s, gy + i * cell); c.stroke();
    }
    c.font = '600 46px "JetBrains Mono", monospace'; c.textAlign = 'center'; c.fillStyle = '#1a1a1a';
    minis.forEach((v, i) => { if (v) c.fillText(v, gx + (i % 9) * cell + cell / 2, gy + Math.floor(i / 9) * cell + cell / 2 + 16); });
    c.textAlign = 'left'; c.font = '400 54px Caveat, cursive'; c.fillStyle = '#2a5fb0'; c.fillText('coffee first.', 90, h - 120);
  });
  const sheet = mesh(new THREE.PlaneGeometry(0.21, 0.297), std({ map: sudokuTex, roughness: 0.85 }), false, true);
  sheet.rotation.x = -Math.PI / 2; sheet.rotation.z = 0.18;
  sheet.position.set(-0.36, DESK_Y + 0.0065, 0.22);
  scene.add(sheet);
  const pencil = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.17, 6), std({ color: '#f2c230', roughness: 0.5 }));
  pencil.rotation.z = Math.PI / 2; pencil.rotation.y = -0.6; pencil.position.set(-0.24, DESK_Y + 0.008, 0.3);
  scene.add(pencil);
  interactive(sheet, { label: 'sudoku break · click to play', onClick: () => document.querySelector<HTMLElement>('[data-sudoku-open]')?.click() });

  // ---------- books: whatever you're reading, straight from site.ts ----------
  const loader = new THREE.TextureLoader();
  const spineTex = (title: string, author: string, bg: string) => canvasTexture(1024, 160, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(0, 0, w, 10); c.fillRect(0, h - 10, w, 10);
    const light = parseInt(bg.slice(1, 3), 16) + parseInt(bg.slice(3, 5), 16) + parseInt(bg.slice(5, 7), 16) > 420;
    c.fillStyle = light ? '#1a1a1a' : '#f4efe4';
    c.font = '700 64px "Inter Tight", sans-serif'; c.textBaseline = 'middle'; c.fillText(title.slice(0, 26), 40, h / 2);
    c.font = '400 44px "Instrument Serif", serif'; c.textAlign = 'right'; c.fillText(author, w - 40, h / 2 + 4);
  });
  const spineColours = ['#e9e2d0', '#2f4a3a', '#7a2e22', '#22313f', '#c9b48a', '#5a2d4f'];
  // a stack of books lying flat, top cover facing up, spines facing the room
  const bookStack = (books: { slug: string; title: string; author: string; cover?: string }[], x: number, z: number, rot: number, what: string) => {
    const g = new THREE.Group();
    let y = 0;
    books.forEach((bk, i) => {
      const t = 0.026 + (i % 2) * 0.008;
      const pageMat = std({ color: '#efe6cf', roughness: 0.95 });
      const col = spineColours[(bk.title.length + i) % spineColours.length];
      const coverMat = bk.cover ? std({ map: (() => { const tx = loader.load(bk.cover!); tx.colorSpace = THREE.SRGBColorSpace; return tx; })(), roughness: 0.55 }) : std({ color: col, roughness: 0.6 });
      const plain = std({ color: col, roughness: 0.6 });
      const spine = std({ map: spineTex(bk.title, bk.author, col), roughness: 0.6 });
      // faces: +x pages, -x spine… we turn the book so the spine faces the room (+z)
      const b = mesh(new THREE.BoxGeometry(0.145, t, 0.215), [pageMat, plain, coverMat, plain, spine, pageMat]);
      b.position.set(rand(-0.008, 0.008), y + t / 2, rand(-0.006, 0.006));
      b.rotation.y = rand(-0.08, 0.08);
      g.add(b);
      interactive(b, { label: `${bk.title} — ${bk.author} · ${what}`, onClick: () => openBook(bk.slug) });
      y += t;
    });
    g.position.set(x, DESK_Y, z); g.rotation.y = rot;
    scene.add(g);
    return g;
  };
  if (data.casualBooks.length) bookStack(data.casualBooks, -1.08, 0.24, 0.12, 'reading for fun');
  if (data.nonfiction.length) bookStack(data.nonfiction, 0.62, 0.27, -0.1, 'reading now');

  // research papers: a few printed sheets with a real title page, clipped
  const paperTex = (pp: { title: string; author: string; year: string }) => canvasTexture(840, 1188, (c, w, h) => {
    c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#111'; c.textAlign = 'center';
    c.font = '700 46px "Instrument Serif", serif';
    let y = wrap(c, pp.title, w / 2, 170, w - 140, 54);
    c.font = '400 30px "Instrument Serif", serif'; c.fillStyle = '#333';
    y = wrap(c, pp.author, w / 2, y + 30, w - 160, 36);
    c.fillText(pp.year, w / 2, y + 20);
    c.font = '700 26px "Inter Tight", sans-serif'; c.fillText('Abstract', w / 2, y + 90);
    c.fillStyle = '#c9c4b8';
    for (let k = 0; k < 9; k++) c.fillRect(120, y + 120 + k * 30, k === 8 ? 380 : w - 240, 10);
    c.textAlign = 'left';
    for (let col = 0; col < 2; col++) for (let k = 0; k < 16; k++) c.fillRect(80 + col * 360, y + 430 + k * 30, 320 - (k % 5 === 4 ? 120 : 0), 9);
  });
  const papers = new THREE.Group();
  data.papers.forEach((pp, i) => {
    const sheetMat = std({ color: '#f4f2ea', roughness: 0.9 });
    const top = std({ map: paperTex(pp), roughness: 0.85 });
    const stack = mesh(new THREE.BoxGeometry(0.21, 0.004, 0.297), [sheetMat, sheetMat, top, sheetMat, sheetMat, sheetMat], true, true);
    stack.position.set(i * 0.07, 0.002 + i * 0.0045, i * 0.03);
    stack.rotation.y = [0.18, -0.12, 0.3][i % 3];
    papers.add(stack);
    interactive(stack, { label: `${pp.title.length > 60 ? pp.title.slice(0, 58) + '…' : pp.title} · paper I'm reading`, onClick: () => openBook(pp.slug) });
    const clip = mesh(new THREE.BoxGeometry(0.03, 0.006, 0.014), std({ color: '#151515', metalness: 0.5, roughness: 0.3 }));
    clip.position.set(i * 0.07 - 0.06, 0.006 + i * 0.0045, i * 0.03 - 0.14); clip.rotation.y = stack.rotation.y;
    papers.add(clip);
  });
  papers.position.set(0.18, DESK_Y + 0.004, 0.27);
  scene.add(papers);
  
  // ---------- vinyl crate: the record that's playing at the front, my collection behind it ----------
  const crate = new THREE.Group();
  const crateWood = std({ map: woodTexture('#a0703f', 'rgba(40,18,6,1)'), roughness: 0.6, color: '#d1a06a' });
  const CW = 0.36, CD = 0.33, CH = 0.2;
  const cBottom = mesh(new THREE.BoxGeometry(CW, 0.012, CD), crateWood); cBottom.position.y = 0.006; crate.add(cBottom);
  for (const sx of [-CW / 2, CW / 2]) { const sd = mesh(new THREE.BoxGeometry(0.014, CH, CD), crateWood); sd.position.set(sx, CH / 2, 0); crate.add(sd); }
  for (const [sz, hh] of [[-CD / 2, CH], [CD / 2, CH * 0.55]] as [number, number][]) { const pn = mesh(new THREE.BoxGeometry(CW, hh, 0.014), crateWood); pn.position.set(0, hh / 2, sz); crate.add(pn); }
  const sleeves: { title: string; artist: string; now?: boolean }[] = [];
  if (data.record.title) sleeves.push({ title: data.record.title, artist: data.record.artist, now: true });
  for (const v of data.vinyl) if (v.title !== data.record.title) sleeves.push(v);
  const sleeveTex = (v: { title: string; artist: string; now?: boolean }, i: number) => canvasTexture(512, 512, (c, w) => {
    const hues = ['#1d2433', '#c2411e', '#e9d8bf', '#2a4fb5', '#c8b6f0', '#111111', '#2f6d68'];
    c.fillStyle = v.now ? '#f5ef4a' : hues[i % hues.length]; c.fillRect(0, 0, w, w);
    c.fillStyle = v.now ? '#111' : (i % hues.length === 2 || i % hues.length === 4 ? '#111' : '#f4efe4');
    c.font = '800 54px "Inter Tight", sans-serif'; const y = wrap(c, v.title, 36, 110, w - 72, 60);
    c.font = '400 40px "Instrument Serif", serif'; c.fillText(v.artist, 36, y + 20);
    if (v.now) { c.font = '500 26px "JetBrains Mono", monospace'; c.fillText('NOW SPINNING', 36, w - 40); }
  });
  const shown = sleeves.length ? sleeves : [];
  shown.slice(0, 12).forEach((v, i) => {
    const m = std({ map: sleeveTex(v, i), roughness: 0.7 });
    const edge = std({ color: '#222', roughness: 0.8 });
    const sl = mesh(new THREE.BoxGeometry(CW - 0.04, 0.31, 0.006), [edge, edge, edge, edge, m, edge]);
    sl.position.set(0, 0.165, CD / 2 - 0.03 - i * 0.012); sl.rotation.x = -0.18 - i * 0.01;
    crate.add(sl);
  });
  if (!data.vinyl.length) {
    const cardTex = canvasTexture(512, 300, (c, w, h) => {
      c.fillStyle = '#fbf9f2'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#1d2433'; c.textAlign = 'center'; c.font = '700 62px Caveat, cursive'; c.fillText('my vinyl collection', w / 2, 120);
      c.fillStyle = '#7a7f86'; c.font = '400 48px Caveat, cursive'; c.fillText('(moving in soon)', w / 2, 200);
    });
    const card = mesh(new THREE.PlaneGeometry(0.14, 0.082), std({ map: cardTex, roughness: 0.8 }));
    card.position.set(0.08, 0.135, CD / 2 + 0.009); card.rotation.z = -0.05; crate.add(card);
  }
  crate.position.set(-1.08, DESK_Y + 0.003, -0.24); crate.rotation.y = 0.18;
  scene.add(crate);
  interactive(crate, { label: () => (data.vinyl.length ? `my vinyl · ${data.vinyl.length} records` : 'my vinyl crate · collection moving in soon') });

  // ---------- laptop (opens Projects) ----------
  const laptop = new THREE.Group();
  const alum = std({ color: '#b9bcc0', metalness: 0.85, roughness: 0.35 });
  const keysTex = canvasTexture(1024, 700, (c, w, h) => {
    c.fillStyle = '#b9bcc0'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1d1e20';
    for (let r = 0; r < 6; r++) for (let k = 0; k < 14; k++) c.fillRect(70 + k * 63, 60 + r * 62, 54, 52);
    c.fillRect(250, 60 + 6 * 62, 520, 52);
    c.fillStyle = '#a9acb0'; c.fillRect(330, 500, 360, 180);
  });
  const lbase = mesh(new THREE.BoxGeometry(0.31, 0.012, 0.215), [alum, alum, std({ map: keysTex, metalness: 0.6, roughness: 0.4 }), alum, alum, alum]);
  lbase.position.y = 0.006; laptop.add(lbase);
  const screenTex = canvasTexture(1280, 832, (c, w, h) => {
    c.fillStyle = '#16181c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#23262c'; c.fillRect(0, 0, w, 44);
    ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(30 + i * 26, 22, 8, 0, 7); c.fill(); });
    c.fillStyle = '#f5ef4a'; c.font = '800 96px "Inter Tight", sans-serif'; c.fillText('HATI.β', 80, 200);
    c.fillStyle = '#e9e5dc'; c.font = '400 40px "JetBrains Mono", monospace'; c.fillText('~/projects — MVP year 2027', 84, 270);
    c.font = '400 30px "JetBrains Mono", monospace';
    const lines = ['$ ls experiments/', 'jan/   feb/   mar/   …', '$ git commit -m "learned in public"', '$ npm run ship', '> coming soon_'];
    lines.forEach((l, i) => { c.fillStyle = i % 2 ? '#8fd18f' : '#9aa3ad'; c.fillText(l, 84, 380 + i * 60); });
  });
  const lid = new THREE.Group(); lid.position.set(0, 0.012, -0.105); laptop.add(lid);
  const lidBody = mesh(new THREE.BoxGeometry(0.31, 0.205, 0.007), alum); lidBody.position.set(0, 0.1025, -0.0035); lid.add(lidBody);
  const screen = mesh(new THREE.PlaneGeometry(0.29, 0.188), new THREE.MeshStandardMaterial({ map: screenTex, emissiveMap: screenTex, emissive: '#ffffff', emissiveIntensity: 0.9, roughness: 0.2 }), false, false);
  screen.position.set(0, 0.1025, 0.0002); lid.add(screen);
  lid.rotation.x = -0.32;
  laptop.position.set(0.3, DESK_Y, -0.08); laptop.rotation.y = -0.18;
  scene.add(laptop);
  interactive(laptop, { label: 'laptop · open my projects', onClick: () => go('/projects') });

  // ---------- chess set (I'm learning) ----------
  const chess = new THREE.Group();
  const boardTex = canvasTexture(800, 800, (c, w) => {
    const sq = w / 8;
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { c.fillStyle = (r + f) % 2 ? '#6b4123' : '#e8d3ad'; c.fillRect(f * sq, r * sq, sq, sq); }
  });
  const boardEdge = std({ map: woodTexture('#5a3519', 'rgba(20,8,2,1)'), roughness: 0.5, color: '#9a6338' });
  const board = mesh(new THREE.BoxGeometry(0.26, 0.012, 0.26), [boardEdge, boardEdge, std({ map: boardTex, roughness: 0.45 }), boardEdge, boardEdge, boardEdge]);
  board.position.y = 0.006; chess.add(board);
  const SQ = 0.24 / 8;
  const pieceMat = { w: std({ color: '#efe6d2', roughness: 0.35 }), b: std({ color: '#1c1714', roughness: 0.3 }) };
  const prof = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 24);
  const shapes: Record<string, THREE.BufferGeometry> = {
    p: prof([[0, 0], [0.0085, 0], [0.0085, 0.003], [0.005, 0.006], [0.0035, 0.014], [0.0055, 0.016], [0.0045, 0.02], [0, 0.024]]),
    r: prof([[0, 0], [0.0095, 0], [0.0095, 0.004], [0.0065, 0.008], [0.006, 0.022], [0.0085, 0.024], [0.0085, 0.03], [0, 0.03]]),
    b: prof([[0, 0], [0.009, 0], [0.009, 0.004], [0.005, 0.009], [0.0042, 0.024], [0.0065, 0.03], [0.002, 0.04], [0, 0.041]]),
    q: prof([[0, 0], [0.01, 0], [0.01, 0.004], [0.006, 0.01], [0.0048, 0.03], [0.0085, 0.038], [0.005, 0.042], [0.003, 0.046], [0, 0.047]]),
    k: prof([[0, 0], [0.01, 0], [0.01, 0.004], [0.006, 0.01], [0.005, 0.032], [0.008, 0.04], [0.004, 0.046], [0.0015, 0.05], [0.0015, 0.056], [0, 0.056]]),
  };
  // a position mid-game: [piece, colour, file 0-7, rank 0-7]
  const pos: [string, 'w' | 'b', number, number][] = [
    ['k', 'w', 6, 0], ['r', 'w', 5, 0], ['p', 'w', 5, 1], ['p', 'w', 6, 1], ['p', 'w', 7, 1], ['q', 'w', 3, 2], ['b', 'w', 2, 3], ['p', 'w', 4, 3], ['p', 'w', 0, 2],
    ['k', 'b', 6, 7], ['r', 'b', 4, 7], ['p', 'b', 5, 6], ['p', 'b', 6, 5], ['p', 'b', 7, 6], ['q', 'b', 3, 6], ['b', 'b', 2, 5], ['p', 'b', 4, 4], ['p', 'b', 1, 5],
  ];
  for (const [t, col, f, r] of pos) {
    const pc = mesh(shapes[t], pieceMat[col]);
    pc.position.set(-0.12 + SQ / 2 + f * SQ, 0.012, 0.12 - SQ / 2 - r * SQ);
    chess.add(pc);
  }
  const fallen = mesh(shapes.p, pieceMat.b); fallen.rotation.z = Math.PI / 2; fallen.position.set(0.15, 0.009, 0.06); chess.add(fallen);
  chess.position.set(-0.72, DESK_Y, 0.22); chess.rotation.y = 0.2;
  scene.add(chess);
  interactive(chess, {
    label: "chess · I'm learning (badly, for now)",
    onClick: () => toast("So you want to play? (I'm trash though…)", { href: data.chess, text: 'challenge me on chess.com →', soon: 'chess.com link coming soon' }),
  });

  // ---------- hello tent card ----------
  const hellos = ['hello', 'hola', 'bonjour', 'ciao', 'hallo', 'olá', 'cześć', 'γεια σου', 'こんにちは', 'merhaba', 'здравей', 'hej'];
  let hi = 0;
  const helloCanvas = document.createElement('canvas'); helloCanvas.width = 512; helloCanvas.height = 300;
  const helloTex = new THREE.CanvasTexture(helloCanvas); helloTex.colorSpace = THREE.SRGBColorSpace;
  const drawHello = () => {
    const c = helloCanvas.getContext('2d')!;
    c.fillStyle = '#111'; c.fillRect(0, 0, 512, 300);
    c.fillStyle = '#f4f0e6'; c.font = '400 110px "Instrument Serif", serif'; c.textAlign = 'center'; c.fillText(hellos[hi], 256, 160);
    c.fillStyle = '#9d978c'; c.font = '400 26px "JetBrains Mono", monospace'; c.fillText('language geek · click me', 256, 240);
    helloTex.needsUpdate = true;
  };
  drawHello();
  const tent = new THREE.Group();
  const front = mesh(new THREE.PlaneGeometry(0.17, 0.1), std({ map: helloTex, roughness: 0.7 }));
  front.position.set(0, 0.048, 0.016); front.rotation.x = -0.32; tent.add(front);
  const backCard = mesh(new THREE.PlaneGeometry(0.17, 0.1), std({ color: '#111', roughness: 0.7, side: THREE.DoubleSide }));
  backCard.position.set(0, 0.048, -0.016); backCard.rotation.x = 0.32; tent.add(backCard);
  tent.position.set(-0.16, DESK_Y, -0.36); tent.rotation.y = 0.1;
  scene.add(tent);
  interactive(tent, { label: 'say hello in another language', onClick: () => { hi = (hi + 1) % hellos.length; drawHello(); } });

  // ---------- whiteboard ----------
  const WB = { x: -0.62, y: 1.42, w: 1.0, h: 0.72 };
  const exp = MONTHS.map((m) => data.experiments.find((e) => e.month === m));
  const firstOpen = exp.findIndex((e) => !e);
  const shipped = data.experiments.filter((e) => e.status === 'shipped').length;
  const wbTex = canvasTexture(2000, 1440, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#f2f4f3'); g.addColorStop(1, '#e9ece9');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(150,160,170,0.06)'; c.beginPath(); c.ellipse(500, 1100, 380, 120, 0.2, 0, 7); c.fill();
    c.fillStyle = '#1d2433'; c.font = '700 120px Caveat, cursive'; c.fillText('2027 ·', 80, 150);
    c.fillStyle = '#c8321e'; c.fillText('the MVP year', 410, 150);
    c.fillStyle = '#1f4fbf'; c.font = '400 62px Caveat, cursive';
    c.fillText(`12 experiments, one a month. shipped: ${shipped}/12${shipped === 0 ? ' (yet!)' : ''}`, 84, 240);
    const gx = 80, gy = 300, cw = 455, ch = 360;
    c.strokeStyle = '#1d2433'; c.lineWidth = 7; c.lineCap = 'round';
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(gx + i * cw + rand(-4, 4), gy); c.lineTo(gx + i * cw + rand(-4, 4), gy + ch * 3); c.stroke(); }
    for (let j = 0; j <= 3; j++) { c.beginPath(); c.moveTo(gx, gy + j * ch + rand(-4, 4)); c.lineTo(gx + cw * 4, gy + j * ch + rand(-4, 4)); c.stroke(); }
    MONTHS.forEach((m, i) => {
      const cx = gx + (i % 4) * cw, cy = gy + Math.floor(i / 4) * ch;
      c.fillStyle = '#c8321e'; c.font = '700 70px Caveat, cursive'; c.fillText(m, cx + 24, cy + 76);
      const e = exp[i];
      if (e) {
        c.fillStyle = '#1f4fbf'; c.font = '400 54px Caveat, cursive';
        wrap(c, e.title, cx + 24, cy + 150, cw - 48, 54);
        c.fillStyle = e.status === 'shipped' ? '#1f8a3b' : e.status === 'running' ? '#1f4fbf' : '#7a7f86';
        c.fillText(e.status === 'shipped' ? '✓ shipped' : e.status === 'running' ? '↻ running' : '○ planned', cx + 24, cy + ch - 34);
      } else if (i === firstOpen) {
        c.save(); c.translate(cx + 40, cy + 110); c.rotate(-0.06);
        c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(10, 14, 300, 190);
        c.fillStyle = '#f7e15a'; c.fillRect(0, 0, 300, 190);
        c.fillStyle = '#222'; c.font = '400 54px Caveat, cursive'; wrap(c, 'experiment #1 starts here', 22, 70, 260, 54);
        c.restore();
      } else {
        c.fillStyle = '#b9bec4'; c.font = '400 64px Caveat, cursive'; c.fillText('?', cx + 28, cy + 150);
      }
    });
  });
  const whiteboard = new THREE.Group();
  const wbSurface = mesh(new THREE.PlaneGeometry(WB.w, WB.h), new THREE.MeshPhysicalMaterial({ map: wbTex, roughness: 0.18, clearcoat: 0.6, clearcoatRoughness: 0.15 }), false, true);
  whiteboard.add(wbSurface);
  const alu = std({ color: '#cfd3d6', metalness: 0.85, roughness: 0.32 });
  for (const [w, h, px, py] of [[WB.w + 0.04, 0.022, 0, WB.h / 2 + 0.011], [WB.w + 0.04, 0.022, 0, -WB.h / 2 - 0.011], [0.022, WB.h, -WB.w / 2 - 0.011, 0], [0.022, WB.h, WB.w / 2 + 0.011, 0]]) {
    const fr = mesh(new THREE.BoxGeometry(w, h, 0.025), alu); fr.position.set(px, py, 0.005); whiteboard.add(fr);
  }
  const tray = mesh(new THREE.BoxGeometry(WB.w * 0.9, 0.015, 0.06), alu); tray.position.set(0, -WB.h / 2 - 0.03, 0.03); whiteboard.add(tray);
  ['#1d2433', '#1f4fbf', '#c8321e'].forEach((col, i) => {
    const pen = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.13, 12), std({ color: '#f4f4f4', roughness: 0.4 }));
    pen.rotation.z = Math.PI / 2; pen.position.set(-0.3 + i * 0.16, -WB.h / 2 - 0.013, 0.04); whiteboard.add(pen);
    const capM = mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.035, 12), std({ color: col, roughness: 0.4 }));
    capM.rotation.z = Math.PI / 2; capM.position.set(-0.3 + i * 0.16 + 0.075, -WB.h / 2 - 0.013, 0.04); whiteboard.add(capM);
  });
  const eraser = mesh(new THREE.BoxGeometry(0.12, 0.03, 0.045), std({ color: '#2b2b2b', roughness: 0.8 })); eraser.position.set(0.34, -WB.h / 2 - 0.005, 0.04); whiteboard.add(eraser);
  [['#2a6fd6', 0.42, 0.3], ['#f2c230', 0.36, 0.31], ['#d63a2a', -0.27, 0.07]].forEach(([col, mx, my]) => {
    const mg = mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.01, 24), std({ color: col as string, roughness: 0.3 }));
    mg.rotation.x = Math.PI / 2; mg.position.set(mx as number, my as number, 0.008); whiteboard.add(mg);
  });
  whiteboard.position.set(WB.x, WB.y, WALL_Z + 0.015);
  scene.add(whiteboard);
  interactive(whiteboard, {
    label: 'the 2027 experiments · click to read',
    focus: { pos: new THREE.Vector3(WB.x, WB.y, 0.62), target: new THREE.Vector3(WB.x, WB.y, WALL_Z) },
  });

  // ---------- pinboard ----------
  const PB = { x: 0.62, y: 1.42, w: 1.1, h: 0.72 };
  const pinboard = new THREE.Group();
  const cork = corkTexture();
  const corkMesh = mesh(new THREE.BoxGeometry(PB.w, PB.h, 0.012), std({ map: cork, roughness: 0.95 }), false, true);
  pinboard.add(corkMesh);
  const frameWood = std({ map: woodTexture('#6a3f1c', 'rgba(25,10,3,1)'), roughness: 0.5, color: '#a8703f' });
  for (const [w, h, px, py] of [[PB.w + 0.06, 0.03, 0, PB.h / 2 + 0.015], [PB.w + 0.06, 0.03, 0, -PB.h / 2 - 0.015], [0.03, PB.h, -PB.w / 2 - 0.015, 0], [0.03, PB.h, PB.w / 2 + 0.015, 0]]) {
    const fr = mesh(new THREE.BoxGeometry(w, h, 0.03), frameWood); fr.position.set(px, py, 0.008); pinboard.add(fr);
  }
  const pinColors: Record<string, string> = { red: '#d42a1a', yellow: '#f0c21a', blue: '#2a6fd6' };
  const addNote = (tex: THREE.Texture, w: number, h: number, x: number, y: number, rot: number, pin: string) => {
    const n = mesh(new THREE.PlaneGeometry(w, h), std({ map: tex, roughness: 0.85 }), true, true);
    n.position.set(x, y, 0.012); n.rotation.z = rot; pinboard.add(n);
    const p = mesh(new THREE.SphereGeometry(0.009, 20, 14), std({ color: pinColors[pin], roughness: 0.25, metalness: 0.1 }));
    const off = new THREE.Vector3(0, h / 2 - 0.018, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), rot);
    p.position.set(x + off.x, y + off.y, 0.022); pinboard.add(p);
  };
  const S = 3400; // canvas pixels per metre for notes
  const note = (w: number, h: number, bg: string, draw: (c: CanvasRenderingContext2D, W: number, H: number) => void) =>
    canvasTexture(Math.round(w * S), Math.round(h * S), (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); draw(c, W, H); });

  addNote(note(0.3, 0.2, '#f5ef4a', (c, W) => {
    c.fillStyle = 'rgba(0,0,0,.6)'; c.font = '400 36px "Inter Tight", sans-serif'; c.fillText(`hi, I'm ${data.name} —`, 50, 80);
    c.fillStyle = '#111'; c.font = '400 92px "Instrument Serif", serif';
    let y = wrap(c, `${data.role.toLowerCase()}, running 2027 as my`, 50, 180, W - 100, 92);
    c.fillStyle = '#111'; c.fillRect(44, y - 80, 430, 104); c.fillStyle = '#f5ef4a'; c.font = 'italic 400 92px "Instrument Serif", serif'; c.fillText('MVP year.', 56, y);
    c.fillStyle = 'rgba(0,0,0,.6)'; c.font = '400 30px "JetBrains Mono", monospace'; wrap(c, 'small experiments · shipped fast · learned in public', 50, y + 80, W - 100, 40);
  }), 0.3, 0.2, -0.33, 0.15, 0.03, 'red');

  addNote(note(0.23, 0.2, '#c8b6f0', (c, W) => {
    c.fillStyle = 'rgba(0,0,0,.6)'; c.font = '400 32px "JetBrains Mono", monospace'; c.fillText('thinking about', 46, 80);
    c.fillStyle = '#111'; c.font = '400 40px "Inter Tight", sans-serif';
    let y = 150; for (const t of data.thinking) { y = wrap(c, '• ' + t, 50, y, W - 90, 50) + 6; }
  }), 0.23, 0.2, 0.0, 0.16, -0.05, 'yellow');

  addNote(note(0.15, 0.18, '#fbfaf6', (c, W, H) => {
    const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#3b2c22'); g.addColorStop(0.5, '#7a5a3c'); g.addColorStop(1, '#2a201a');
    c.fillStyle = g; c.fillRect(30, 30, W - 60, H * 0.72);
    c.fillStyle = '#f5e9d4'; c.font = '400 26px "JetBrains Mono", monospace'; c.textAlign = 'center'; c.fillText('still developing', W / 2, H * 0.4);
    c.fillStyle = '#222'; c.font = '400 54px Caveat, cursive'; c.fillText('film photos, soon', W / 2, H - 50);
  }), 0.15, 0.18, 0.4, 0.17, 0.1, 'blue');

  addNote(note(0.24, 0.16, '#141414', (c, W) => {
    c.fillStyle = '#f5ef4a'; c.font = '500 28px "JetBrains Mono", monospace'; c.fillText('KNOWN BUGS', 46, 70);
    c.fillStyle = '#fff'; c.font = '400 36px "Inter Tight", sans-serif';
    let y = 130; for (const b of data.bugs) { y = wrap(c, '• ' + b, 50, y, W - 90, 46) + 4; }
  }), 0.24, 0.16, -0.36, -0.17, -0.04, 'yellow');

  addNote(note(0.24, 0.18, '#b9e6a1', (c, W) => {
    c.fillStyle = 'rgba(0,0,0,.6)'; c.font = '400 30px "JetBrains Mono", monospace'; c.fillText('fair warning', 46, 72);
    c.fillStyle = '#111'; c.font = '400 44px "Inter Tight", sans-serif';
    const y = wrap(c, 'I probably know someone in your field. Or I know someone who does.', 46, 140, W - 90, 56);
    c.fillStyle = 'rgba(0,0,0,.6)'; c.font = '400 28px "JetBrains Mono", monospace';
    c.fillText(data.hasEmail ? 'ask me for an intro →' : 'intros: contact details soon', 46, y + 30);
  }), 0.24, 0.18, -0.06, -0.16, 0.04, 'red');

  addNote(note(0.15, 0.25, '#fffef9', (c, W, H) => {
    c.fillStyle = '#222'; c.textAlign = 'center'; c.font = '700 34px "JetBrains Mono", monospace';
    c.fillText('RECENT FAVE', W / 2, 90); c.fillText('COFFEE SPOTS', W / 2, 135);
    c.fillStyle = '#999'; c.font = '400 26px "JetBrains Mono", monospace'; c.fillText('- - - - - - - - - -', W / 2, 185);
    c.textAlign = 'left'; let y = 250;
    if (data.coffeeSpots.length) {
      data.coffeeSpots.slice(0, 6).forEach((s, i) => {
        c.fillStyle = '#222'; c.font = '700 28px "JetBrains Mono", monospace'; c.fillText(`${i + 1}. ${s.name}`.slice(0, 26), 40, y); y += 36;
        const meta = [s.city, s.note].filter(Boolean).join(' · ');
        if (meta) { c.fillStyle = '#777'; c.font = '400 24px "JetBrains Mono", monospace'; c.fillText(meta.slice(0, 30), 60, y); y += 40; }
      });
    } else { c.fillStyle = '#777'; c.textAlign = 'center'; c.font = '400 28px "JetBrains Mono", monospace'; c.fillText('coming soon', W / 2, y + 40); }
    c.textAlign = 'center'; c.fillStyle = '#999'; c.font = '400 26px "JetBrains Mono", monospace'; c.fillText('- - - - - - - - - -', W / 2, H - 150);
    c.fillStyle = '#777'; c.font = '400 24px "JetBrains Mono", monospace'; c.fillText('total: too many cups', W / 2, H - 100); c.fillText('thank you, come again', W / 2, H - 66);
  }), 0.15, 0.25, 0.38, -0.13, -0.06, 'blue');

  pinboard.position.set(PB.x, PB.y, WALL_Z + 0.012);
  scene.add(pinboard);
  interactive(pinboard, {
    label: 'the pinboard · click to read',
    focus: { pos: new THREE.Vector3(PB.x, PB.y, 0.66), target: new THREE.Vector3(PB.x, PB.y, WALL_Z) },
  });

  // ---------- bookshelf (left of the desk): everything I've finished ----------
  const SH = { x: -1.78, w: 0.66, h: 1.95, d: 0.3, rows: [0.06, 0.44, 0.82, 1.2, 1.58] };
  const shelfUnit = new THREE.Group();
  const shelfWood = std({ map: woodTexture('#6e4325', 'rgba(25,10,3,1)'), roughness: 0.5, color: '#b07a48' });
  const sideG = new THREE.BoxGeometry(0.025, SH.h, SH.d);
  for (const sx of [-SH.w / 2, SH.w / 2]) { const sd = mesh(sideG, shelfWood); sd.position.set(sx, SH.h / 2, 0); shelfUnit.add(sd); }
  const backPanel = mesh(new THREE.BoxGeometry(SH.w, SH.h, 0.01), std({ map: woodTexture('#4a2b16', 'rgba(15,6,2,1)'), roughness: 0.7, color: '#7a5233' }));
  backPanel.position.set(0, SH.h / 2, -SH.d / 2 + 0.005); shelfUnit.add(backPanel);
  const topBoard = mesh(new THREE.BoxGeometry(SH.w + 0.03, 0.025, SH.d + 0.01), shelfWood); topBoard.position.set(0, SH.h, 0); shelfUnit.add(topBoard);
  for (const ry of SH.rows) { const b = mesh(new THREE.BoxGeometry(SH.w - 0.02, 0.022, SH.d - 0.01), shelfWood); b.position.set(0, ry - 0.011, 0.004); shelfUnit.add(b); }
  shelfUnit.position.set(SH.x, 0, WALL_Z + SH.d / 2 + 0.005);
  scene.add(shelfUnit);

  // finished books, filled in from the top shelf down; favourites stand face-out
  const finishedBooks = data.finished.filter((f) => f.kind === 'book');
  const finishedPapers = data.finished.filter((f) => f.kind === 'paper');
  const stars = (r?: number) => (r ? ' · ' + '★'.repeat(Math.max(1, Math.min(5, Math.round(r)))) : '');
  const vSpine = (title: string, author: string, bg: string) => canvasTexture(160, 1024, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(0, 40, w, 6); c.fillRect(0, h - 46, w, 6);
    const light = parseInt(bg.slice(1, 3), 16) + parseInt(bg.slice(3, 5), 16) + parseInt(bg.slice(5, 7), 16) > 420;
    c.save(); c.translate(w / 2, h / 2); c.rotate(Math.PI / 2);
    c.fillStyle = light ? '#1a1a1a' : '#f4efe4'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '700 56px "Inter Tight", sans-serif'; c.fillText(title.slice(0, 24), -60, 0);
    c.font = '400 40px "Instrument Serif", serif'; c.fillText(author.slice(0, 18), 330, 0);
    c.restore();
  });
  const rowsTop = [SH.rows[3], SH.rows[2], SH.rows[1], SH.rows[0]]; // eye level first, then down (the top shelf is for cameras)
  let row = 0, cursor = -SH.w / 2 + 0.03;
  const nextSlot = (width: number) => {
    if (cursor + width > SH.w / 2 - 0.03) { row++; cursor = -SH.w / 2 + 0.03; }
    if (row >= rowsTop.length) return null;
    const x = cursor + width / 2; cursor += width + 0.003;
    return { x, y: rowsTop[row] };
  };
  finishedBooks.forEach((bk, i) => {
    const col = spineColours[(bk.title.length + i) % spineColours.length];
    const hgt = 0.2 + ((bk.title.length * 7) % 5) * 0.012;
    const pageMat = std({ color: '#efe6cf', roughness: 0.95 });
    const coverMat = bk.cover ? std({ map: (() => { const tx = loader.load(bk.cover!); tx.colorSpace = THREE.SRGBColorSpace; return tx; })(), roughness: 0.55 }) : std({ color: col, roughness: 0.6 });
    const plain = std({ color: col, roughness: 0.6 });
    let b: THREE.Mesh;
    if (bk.favourite && bk.cover) {
      // face-out: cover towards the room, leaning slightly back
      const slot = nextSlot(0.15); if (!slot) return;
      b = mesh(new THREE.BoxGeometry(0.145, 0.215, 0.028), [pageMat, plain, pageMat, pageMat, coverMat, plain]);
      b.position.set(slot.x, slot.y + 0.1075, -0.05); b.rotation.x = -0.12;
    } else {
      const thick = 0.026 + (bk.title.length % 4) * 0.006;
      const slot = nextSlot(thick); if (!slot) return;
      b = mesh(new THREE.BoxGeometry(thick, hgt, 0.2), [pageMat, plain, pageMat, pageMat, std({ map: vSpine(bk.title, bk.author, col), roughness: 0.6 }), plain]);
      b.position.set(slot.x, slot.y + hgt / 2, -0.03);
    }
    shelfUnit.add(b);
    interactive(b, { label: `${bk.title} — ${bk.author}${stars(bk.rating)}${bk.favourite ? ' · a favourite' : ''}`, onClick: () => openBook(bk.slug) });
  });
  if (finishedPapers.length) {
    // a magazine file of finished papers
    const slot = nextSlot(0.09);
    if (slot) {
      const fileTex = canvasTexture(256, 768, (c, w, h) => {
        c.fillStyle = '#e8e2d2'; c.fillRect(0, 0, w, h);
        c.save(); c.translate(w / 2, h / 2); c.rotate(-Math.PI / 2);
        c.fillStyle = '#111'; c.textAlign = 'center'; c.font = '700 54px "Inter Tight", sans-serif'; c.fillText(`papers · ${finishedPapers.length}`, 0, 18);
        c.restore();
      });
      const side = std({ color: '#d9d2c0', roughness: 0.7 });
      const file = mesh(new THREE.BoxGeometry(0.08, 0.27, 0.22), [side, side, side, side, std({ map: fileTex, roughness: 0.7 }), side]);
      file.position.set(slot.x, slot.y + 0.135, -0.03);
      shelfUnit.add(file);
      interactive(file, { label: `finished papers: ${finishedPapers.map((p) => p.title).join(' · ').slice(0, 90)}`, onClick: () => openBook(finishedPapers[finishedPapers.length - 1].slug) });
    }
  }
  // bookends after the last item, or an "empty" card
  if (finishedBooks.length || finishedPapers.length) {
    const end = nextSlot(0.012);
    if (end) { const be = mesh(new THREE.BoxGeometry(0.008, 0.15, 0.13), std({ color: '#151515', metalness: 0.6, roughness: 0.35 })); be.position.set(end.x, end.y + 0.075, -0.03); shelfUnit.add(be); }
  } else {
    const cardTex = canvasTexture(600, 400, (c, w, h) => {
      c.fillStyle = '#fbf9f2'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#1d2433'; c.font = '700 64px Caveat, cursive'; c.textAlign = 'center';
      c.fillText('finished books', w / 2, 150); c.fillText('land here.', w / 2, 230);
      c.fillStyle = '#7a7f86'; c.font = '400 44px Caveat, cursive'; c.fillText('(first one coming soon)', w / 2, 320);
    });
    const card = mesh(new THREE.PlaneGeometry(0.15, 0.1), std({ map: cardTex, roughness: 0.8 }));
    card.position.set(0, SH.rows[3] + 0.06, -0.02); card.rotation.x = -0.15; shelfUnit.add(card);
  }
  // a soft warm light so the spines can be read
  const shelfLight = new THREE.PointLight('#ffcf9a', 0.9, 1.6, 2);
  shelfLight.position.set(0.15, 1.45, 0.4); shelfUnit.add(shelfLight);
  // top shelf: my camera collection
  if (!data.cameras.length) {
    const camCardTex = canvasTexture(600, 360, (c, w) => {
      c.fillStyle = '#fbf9f2'; c.fillRect(0, 0, w, 360);
      c.fillStyle = '#1d2433'; c.textAlign = 'center'; c.font = '700 66px Caveat, cursive'; c.fillText('my camera collection', w / 2, 150);
      c.fillStyle = '#7a7f86'; c.font = '400 50px Caveat, cursive'; c.fillText('(unpacking soon)', w / 2, 240);
    });
    const camCard = mesh(new THREE.PlaneGeometry(0.17, 0.1), std({ map: camCardTex, roughness: 0.8 }));
    camCard.position.set(0, SH.rows[4] + 0.06, -0.02); camCard.rotation.x = -0.15; shelfUnit.add(camCard);
  }
  interactive(shelfUnit, {
    label: `my finished shelf · ${data.finished.length ? data.finished.length + ' so far · click to read the spines' : 'empty for now'}`,
    focus: { pos: new THREE.Vector3(SH.x + 0.12, 1.3, 0.75), target: new THREE.Vector3(SH.x, 1.22, WALL_Z + 0.1) },
  });

  // ---------- hardware corner: green mat, breadboard, wires, LEDs, soldering iron ----------
  const hwc = new THREE.Group();
  const matTex = canvasTexture(1200, 880, (c, w, h) => {
    c.fillStyle = '#2f7a52'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(230,245,220,0.35)'; c.lineWidth = 1.5;
    for (let x = 0; x <= w; x += 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.strokeStyle = 'rgba(245,230,120,0.6)'; c.lineWidth = 3;
    for (let x = 0; x <= w; x += 200) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += 200) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.strokeStyle = 'rgba(245,230,120,0.45)'; c.lineWidth = 2;
    for (const a of [30, 45, 60]) { c.beginPath(); c.moveTo(0, h); c.lineTo(Math.cos(-a * Math.PI / 180) * 900, h + Math.sin(-a * Math.PI / 180) * 900); c.stroke(); }
    c.fillStyle = 'rgba(230,245,220,0.7)'; c.font = '600 20px "JetBrains Mono", monospace';
    for (let x = 200, n = 1; x < w; x += 200, n++) c.fillText(String(n * 5), x + 6, 24);
    c.fillText('SELF HEALING CUTTING MAT', 30, h - 24);
  });
  const mat = mesh(new THREE.BoxGeometry(0.6, 0.003, 0.44), [
    std({ color: '#26663f' }), std({ color: '#26663f' }), std({ map: matTex, roughness: 0.8 }), std({ color: '#26663f' }), std({ color: '#26663f' }), std({ color: '#26663f' }),
  ] as unknown as THREE.Material, false, true);
  mat.position.y = 0.0015; hwc.add(mat);
  const ON = 0.003; // top of the mat

  // breadboard: white body, hole grid and red/blue power rails
  const bbTex = canvasTexture(1320, 440, (c, w, h) => {
    c.fillStyle = '#f4f2ec'; c.fillRect(0, 0, w, h);
    const rail = (y: number, col: string) => { c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.moveTo(30, y); c.lineTo(w - 30, y); c.stroke(); };
    rail(18, '#d33'); rail(92, '#24c'); rail(h - 92, '#d33'); rail(h - 18, '#24c');
    c.fillStyle = '#3a3a3a';
    const hole = (x: number, y: number) => c.fillRect(x - 5, y - 5, 10, 10);
    for (let x = 60; x < w - 40; x += 22) { hole(x, 42); hole(x, 66); hole(x, h - 66); hole(x, h - 42); }
    for (let x = 50; x < w - 30; x += 22) { for (let r = 0; r < 5; r++) { hole(x, 130 + r * 22); hole(x, 250 + r * 22); } }
    c.fillStyle = '#ddd9cf'; c.fillRect(30, 228, w - 60, 10);
  });
  const bb = mesh(new THREE.BoxGeometry(0.165, 0.009, 0.055), [
    std({ color: '#efece5' }), std({ color: '#efece5' }), std({ map: bbTex, roughness: 0.6 }), std({ color: '#efece5' }), std({ color: '#efece5' }), std({ color: '#efece5' }),
  ] as unknown as THREE.Material);
  bb.position.set(-0.08, ON + 0.0045, -0.02); bb.rotation.y = 0.12; hwc.add(bb);
  const bbTop = ON + 0.009;

  // jumper wires: little arcs between holes
  const wire = (a: THREE.Vector3, b: THREE.Vector3, h: number, col: string) => {
    const mid = a.clone().lerp(b, 0.5); mid.y += h;
    const curve = new THREE.CatmullRomCurve3([a, a.clone().setY(a.y + h * 0.6), mid, b.clone().setY(b.y + h * 0.6), b]);
    const t = mesh(new THREE.TubeGeometry(curve, 32, 0.0012, 8, false), std({ color: col, roughness: 0.45 }));
    hwc.add(t);
  };
  const onBB = (x: number, z: number) => new THREE.Vector3(x, bbTop, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.12).add(new THREE.Vector3(-0.08, 0, -0.02));
  wire(onBB(-0.06, -0.02), onBB(-0.02, 0.01), 0.012, '#d63a2a');
  wire(onBB(-0.03, -0.015), onBB(0.03, -0.015), 0.018, '#f2c230');
  wire(onBB(0.0, 0.012), onBB(0.05, 0.02), 0.01, '#2a6fd6');
  wire(onBB(0.06, -0.02), onBB(0.075, 0.015), 0.009, '#2f9e5a');
  // long wires from breadboard to the microcontroller
  wire(onBB(0.075, -0.012), new THREE.Vector3(0.09, ON + 0.012, -0.11), 0.03, '#e07b25');
  wire(onBB(0.07, 0.0), new THREE.Vector3(0.1, ON + 0.012, -0.105), 0.035, '#111111');

  // LEDs (one blinks)
  const leds: THREE.MeshStandardMaterial[] = [];
  [['#ff3b2f', -0.045], ['#2fe36b', -0.015], ['#ffd23b', 0.015]].forEach(([col, x]) => {
    const m = new THREE.MeshStandardMaterial({ color: col as string, emissive: col as string, emissiveIntensity: 0.6, transparent: true, opacity: 0.9, roughness: 0.15 });
    leds.push(m);
    const p = onBB(x as number, 0.0);
    const body = mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.005, 16), m); body.position.set(p.x, p.y + 0.008, p.z); hwc.add(body);
    const dome = mesh(new THREE.SphereGeometry(0.0025, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), m); dome.position.set(p.x, p.y + 0.0105, p.z); hwc.add(dome);
    for (const dx of [-0.001, 0.001]) {
      const leg = mesh(new THREE.CylinderGeometry(0.0003, 0.0003, 0.006, 4), std({ color: '#bbb', metalness: 1, roughness: 0.3 })); leg.position.set(p.x + dx, p.y + 0.003, p.z); hwc.add(leg);
    }
  });

  // microcontroller board
  const pcb = new THREE.Group();
  pcb.add(mesh(new THREE.BoxGeometry(0.068, 0.0016, 0.053), std({ color: '#0f6b74', roughness: 0.5 })));
  const chip = mesh(new THREE.BoxGeometry(0.035, 0.003, 0.009), std({ color: '#111', roughness: 0.4 })); chip.position.set(0.005, 0.002, 0.008); pcb.add(chip);
  const usb = mesh(new THREE.BoxGeometry(0.012, 0.01, 0.012), std({ color: '#cfcfcf', metalness: 1, roughness: 0.25 })); usb.position.set(-0.03, 0.005, -0.012); pcb.add(usb);
  for (const z of [-0.024, 0.024]) { const hdr = mesh(new THREE.BoxGeometry(0.05, 0.008, 0.003), std({ color: '#151515' })); hdr.position.set(0.008, 0.005, z); pcb.add(hdr); }
  pcb.position.set(0.1, ON + 0.0008, -0.12); pcb.rotation.y = -0.3; hwc.add(pcb);
  // USB cable coil
  const coil = mesh(new THREE.TorusGeometry(0.035, 0.0025, 8, 48), std({ color: '#1a1a1a', roughness: 0.5 }));
  coil.rotation.x = Math.PI / 2; coil.position.set(-0.03, ON + 0.003, -0.15); hwc.add(coil);
  const coil2 = coil.clone(); coil2.scale.setScalar(0.85); coil2.position.y += 0.004; hwc.add(coil2);

  // soldering iron + stand + sponge
  const stand = new THREE.Group();
  stand.add(mesh(new THREE.BoxGeometry(0.09, 0.012, 0.07), std({ color: '#222', metalness: 0.5, roughness: 0.4 })));
  const sponge = mesh(new THREE.BoxGeometry(0.035, 0.008, 0.035), std({ color: '#e8c23a', roughness: 0.95 })); sponge.position.set(-0.022, 0.01, 0); stand.add(sponge);
  const helix = new THREE.Curve<THREE.Vector3>();
  helix.getPoint = (t: number, target = new THREE.Vector3()) => target.set(0.03 * t, 0.012 * Math.cos(t * Math.PI * 14), 0.012 * Math.sin(t * Math.PI * 14));
  const spring = mesh(new THREE.TubeGeometry(helix, 220, 0.0012, 6, false), std({ color: '#d0d0d0', metalness: 1, roughness: 0.25 }));
  spring.position.set(0.012, 0.03, 0); spring.rotation.z = 0.6; stand.add(spring);
  const iron = new THREE.Group();
  const grip = mesh(new THREE.CylinderGeometry(0.008, 0.0065, 0.09, 20), std({ color: '#1f4fbf', roughness: 0.5 })); grip.position.y = 0.045; iron.add(grip);
  const shaft = mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.05, 12), std({ color: '#d8d8d8', metalness: 1, roughness: 0.2 })); shaft.position.y = -0.024; iron.add(shaft);
  const tipM = mesh(new THREE.ConeGeometry(0.0035, 0.015, 12), std({ color: '#777', metalness: 1, roughness: 0.3 })); tipM.rotation.x = Math.PI; tipM.position.y = -0.056; iron.add(tipM);
  const cordCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.09, 0), new THREE.Vector3(0.02, 0.12, 0.02), new THREE.Vector3(0.05, 0.06, 0.08), new THREE.Vector3(0.06, -0.02, 0.15)]);
  iron.add(mesh(new THREE.TubeGeometry(cordCurve, 40, 0.0025, 8, false), std({ color: '#111', roughness: 0.6 })));
  iron.position.set(0.02, 0.05, 0); iron.rotation.z = -1.0; stand.add(iron);
  stand.position.set(0.19, ON + 0.006, 0.1); stand.rotation.y = -0.6; hwc.add(stand);

  // solder spool
  const spool = new THREE.Group();
  const reel = std({ color: '#d33a2a', roughness: 0.5 });
  for (const y of [0, 0.022]) { const f = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.002, 32), reel); f.position.y = y + 0.001; spool.add(f); }
  const wound = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 32), std({ color: '#c9c9c9', metalness: 1, roughness: 0.35 }));
  wound.position.y = 0.012; spool.add(wound);
  spool.position.set(-0.2, ON, 0.14); hwc.add(spool);

  // LED kit box
  const kitTex = canvasTexture(600, 400, (c, w, h) => {
    c.fillStyle = '#111'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f5ef4a'; c.font = '800 92px "Inter Tight", sans-serif'; c.fillText('LED KIT', 40, 150);
    c.fillStyle = '#fff'; c.font = '400 32px "JetBrains Mono", monospace'; c.fillText('soldering · 5mm · 200 pcs', 44, 220);
    ['#ff3b2f', '#2fe36b', '#ffd23b', '#2a8cff', '#ffffff'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(70 + i * 70, 310, 22, 0, 7); c.fill(); });
  });
  const kit = mesh(new THREE.BoxGeometry(0.12, 0.03, 0.08), [
    std({ color: '#111' }), std({ color: '#111' }), std({ map: kitTex, roughness: 0.5 }), std({ color: '#111' }), std({ color: '#111' }), std({ color: '#111' }),
  ] as unknown as THREE.Material);
  kit.position.set(-0.19, ON + 0.015, -0.14); kit.rotation.y = 0.35; hwc.add(kit);

  hwc.position.set(1.05, DESK_Y + 0.0005, 0.92);
  hwc.rotation.y = Math.PI / 2 + 0.06;
  scene.add(hwc);
  interactive(hwc, {
    label: 'the hardware corner · click to look closer',
    focus: { pos: new THREE.Vector3(0.45, 1.32, 1.55), target: new THREE.Vector3(1.05, DESK_Y, 0.9), link: { href: '/workbench', text: 'open the workbench page →' } },
  });

  // ---------- magnifier ring lamp clamped over the hardware station ----------
  const mag = new THREE.Group();
  const magMetal = std({ color: '#d7d9dc', metalness: 0.8, roughness: 0.3 });
  const clamp = mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), magMetal); clamp.position.set(0, 0.02, 0); mag.add(clamp);
  const armA = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.05, 0), new THREE.Vector3(-0.02, 0.3, -0.02), new THREE.Vector3(-0.12, 0.42, 0.06), new THREE.Vector3(-0.26, 0.36, 0.2)]);
  mag.add(mesh(new THREE.TubeGeometry(armA, 40, 0.007, 10, false), magMetal));
  const head = new THREE.Group(); head.position.set(-0.28, 0.34, 0.22); head.rotation.x = -0.15; mag.add(head);
  const housing = mesh(new THREE.TorusGeometry(0.075, 0.016, 16, 48), std({ color: '#e8e9eb', roughness: 0.4 })); housing.rotation.x = Math.PI / 2; head.add(housing);
  const ledRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.005, 8, 48), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff6e8', emissiveIntensity: 2.2 }));
  ledRing.rotation.x = Math.PI / 2; ledRing.position.y = -0.012; head.add(ledRing);
  const lensGlass = mesh(new THREE.CircleGeometry(0.06, 40), new THREE.MeshPhysicalMaterial({ color: '#eef6ff', roughness: 0.02, transmission: 0.95, thickness: 0.01, transparent: true, opacity: 0.35 }), false, false);
  lensGlass.rotation.x = -Math.PI / 2; head.add(lensGlass);
  const magLight = new THREE.PointLight('#fff3e2', 0.9, 1.1, 2); magLight.position.set(0, -0.05, 0); head.add(magLight);
  mag.position.set(1.33, DESK_Y, 0.7);
  scene.add(mag);

  // ---------- real models (CC0, polyhaven.com), swapped in once they've loaded ----------
  const gltf = new GLTFLoader();
  gltf.setMeshoptDecoder(MeshoptDecoder);
  const load = (name: string) => gltf.loadAsync(`/models/${name}.glb`).then((g) => {
    g.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    return g.scene;
  });
  const clear = (g: THREE.Object3D) => { for (const c of [...g.children]) g.remove(c); };
  // take one part of a model set, centred on the floor of its own bounding box
  const part = (root: THREE.Object3D, name: string) => {
    const n = root.getObjectByName(name);
    if (!n) return null;
    n.parent?.updateMatrixWorld(true);
    const holder = new THREE.Group();
    const copy = n.clone(true);
    copy.applyMatrix4(n.parent!.matrixWorld);
    holder.add(copy);
    const b = new THREE.Box3().setFromObject(holder), c = b.getCenter(new THREE.Vector3());
    copy.position.sub(new THREE.Vector3(c.x, b.min.y, c.z));
    return holder;
  };
  const fitTo = (o: THREE.Object3D, maxSize: number) => {
    const s0 = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
    o.scale.multiplyScalar(maxSize / Math.max(s0.x, s0.z));
  };

  load('tea_set_01').then((m) => {
    const cupM = part(m, 'tea_set_01_cup_small_01'), saucerM = part(m, 'tea_set_01_saucer_circular_03');
    if (!cupM || !saucerM) return;
    clear(cup);
    cup.position.y = DESK_Y;
    cup.add(saucerM);
    const sb = new THREE.Box3().setFromObject(saucerM);
    cupM.position.y = sb.max.y - sb.min.y - 0.004;
    cupM.rotation.y = 2.2;
    cup.add(cupM);
    const cb = new THREE.Box3().setFromObject(cupM), cs = cb.getSize(new THREE.Vector3());
    const coffeeTop = mesh(new THREE.CircleGeometry(cs.x * 0.36, 40), std({ color: '#3b2112', roughness: 0.12 }), false, false);
    coffeeTop.rotation.x = -Math.PI / 2; coffeeTop.position.set(cb.getCenter(new THREE.Vector3()).x, cb.max.y - 0.012, cb.getCenter(new THREE.Vector3()).z);
    cup.add(coffeeTop);
  }).catch(() => null);

  // glasses: in the right-hand drawer, which visitors can open
  const glasses = new THREE.Group();
  glasses.position.set(0.02, -0.026, -0.08);
  drawer.add(glasses);
  load('round_spectacles').then((m) => {
    const b = new THREE.Box3().setFromObject(m);
    m.position.set(0, -b.min.y, 0); m.rotation.y = 0.35; glasses.add(m);
  }).catch(() => null);
  // the frames are thin, so give them a generous invisible hover area
  const glassesHitbox = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 0.16), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  glassesHitbox.position.set(0, 0.02, -0.02); glasses.add(glassesHitbox);
  interactive(glasses, { label: "yeah, you found them. I reallyyy need to wear them but religiously refuse to do so, so you'll always see me squinting. sorryyy" });
  interactive(drawer, {
    label: () => (drawerOpen ? 'close the drawer' : 'a drawer · open it?'),
    onClick: () => {
      drawerOpen = !drawerOpen;
      if (drawerOpen) flyTo(new THREE.Vector3(DRAWER_X - 0.05, 1.28, 1.2), new THREE.Vector3(DRAWER_X, DRAWER_Y - 0.03, DRAWER_Z + 0.2), true);
      else unfocus();
    },
  });

  // ---------- sudoku celebration: a total eclipse of the moon lamp ----------
  const ecShadow = new THREE.Mesh(new THREE.SphereGeometry(0.104, 48, 32), new THREE.MeshBasicMaterial({ color: '#050403' }));
  ecShadow.visible = false; scene.add(ecShadow);
  const coronaTex = canvasTexture(256, 256, (c, w) => {
    const g = c.createRadialGradient(w / 2, w / 2, w * 0.18, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,240,210,0)'); g.addColorStop(0.08, 'rgba(255,244,220,0.95)'); g.addColorStop(0.22, 'rgba(255,214,150,0.45)'); g.addColorStop(1, 'rgba(255,190,110,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, w);
  });
  const corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: coronaTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  corona.scale.set(0.5, 0.5, 1); corona.position.copy(moonCentre).add(new THREE.Vector3(0, 0, 0.14)); scene.add(corona);
  let eclipseT = -1; // seconds since the eclipse started, -1 when idle
  let dim = 1;
  const MOON_VIEW = { pos: new THREE.Vector3(moonCentre.x + 0.05, moonCentre.y + 0.12, moonCentre.z + 1.05), target: moonCentre.clone() };
  window.addEventListener('sudoku:solved', onSolved);
  function onSolved() {
    if (eclipseT >= 0) return;
    setTimeout(() => {
      document.querySelector<HTMLDialogElement>('.sudoku-dialog')?.close();
      flyTo(MOON_VIEW.pos, MOON_VIEW.target, true);
      eclipseT = 0;
    }, 2600);
  }
  // shadow position (0 = off to the left, 1 = covering the moon, 2 = off to the right) and darkness over time
  const eclipseAt = (t: number) => {
    const ease = (x: number) => x * x * (3 - 2 * x);
    if (t < 1) return { pos: 0, dark: 0 };                        // camera gliding in
    if (t < 4) { const k = ease((t - 1) / 3); return { pos: k, dark: k }; }
    if (t < 7) return { pos: 1, dark: 1 };                        // totality
    if (t < 10) { const k = ease((t - 7) / 3); return { pos: 1 + k, dark: 1 - k }; }
    return null;
  };
  const stepEclipse = (dt: number) => {
    if (eclipseT < 0) { dim = 1; return; }
    const before = eclipseT;
    eclipseT += dt;
    const st = eclipseAt(eclipseT);
    if (!st) { eclipseT = -1; ecShadow.visible = false; corona.material.opacity = 0; dim = 1; unfocus(); return; }
    ecShadow.visible = eclipseT >= 1;
    ecShadow.position.set(moonCentre.x + (st.pos - 1) * 0.26, moonCentre.y + (st.pos - 1) * 0.04, moonCentre.z + 0.11);
    dim = 1 - 0.9 * st.dark;
    corona.material.opacity = Math.max(0, (st.dark - 0.85) / 0.15) * 0.95;
    if (before < 4.3 && eclipseT >= 4.3) toast("you just eclipsed me. coffee's on me.", { href: data.calendly, text: 'claim your coffee →', soon: 'coffee-chat booking link coming soon' });
  };

  // ---------- interaction ----------
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  let hovered: THREE.Object3D | null = null;
  let focused = false;
  let downAt = { x: 0, y: 0 };

  const hitOf = (o: THREE.Object3D | null): THREE.Object3D | null => {
    while (o) { if (o.userData.hit) return o; o = o.parent; }
    return null;
  };
  const glow = (o: THREE.Object3D, on: boolean) => {
    o.traverse((m) => {
      const mats = (m as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[] | undefined;
      if (!mats) return;
      for (const mat of Array.isArray(mats) ? mats : [mats]) {
        if (!('emissive' in mat) || mat === bulb.material) continue;
        if (on) { mat.userData.e = mat.userData.e ?? mat.emissive.getHex(); mat.userData.ei = mat.userData.ei ?? mat.emissiveIntensity; mat.emissive.set('#ffb35c'); mat.emissiveIntensity = 0.22; }
        else if (mat.userData.e !== undefined) { mat.emissive.setHex(mat.userData.e); mat.emissiveIntensity = mat.userData.ei; }
      }
    });
  };
  const labelOf = (o: THREE.Object3D) => { const l = (o.userData.hit as Hit).label; return typeof l === 'function' ? l() : l; };

  function pick(e: PointerEvent) {
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    // test everything, so a desk top or wall hides what's behind it (like glasses in a closed drawer)
    const found = ray.intersectObjects(scene.children, true).find((h) => (h.object as THREE.Mesh).isMesh && h.object.visible);
    return found ? hitOf(found.object) : null;
  }
  renderer.domElement.addEventListener('pointermove', (e) => {
    const h = pick(e);
    if (h !== hovered) { if (hovered) glow(hovered, false); hovered = h; if (h) glow(h, true); }
    renderer.domElement.style.cursor = hovered && ((hovered.userData.hit as Hit).onClick || (hovered.userData.hit as Hit).focus) ? 'pointer' : focused ? 'zoom-out' : 'grab';
    if (hovered) {
      tip.textContent = labelOf(hovered); tip.hidden = false;
      const r = root.getBoundingClientRect();
      const tw = tip.offsetWidth, th = tip.offsetHeight;
      const lx = e.clientX - r.left + 14 + tw > r.width - 8 ? e.clientX - r.left - tw - 14 : e.clientX - r.left + 14;
      const ly = e.clientY - r.top + 14 + th > r.height - 8 ? e.clientY - r.top - th - 14 : e.clientY - r.top + 14;
      tip.style.left = `${Math.max(8, lx)}px`; tip.style.top = `${Math.max(8, ly)}px`;
    } else tip.hidden = true;
  });
  renderer.domElement.addEventListener('pointerleave', () => { tip.hidden = true; if (hovered) glow(hovered, false); hovered = null; });
  renderer.domElement.addEventListener('pointerdown', (e) => { downAt = { x: e.clientX, y: e.clientY }; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) return; // that was a drag
    const h = pick(e);
    if (focused) {
      // in a close-up: things with their own action still work, anything else takes you back
      const fh = h ? (h.userData.hit as Hit) : null;
      if (fh?.onClick && !fh.focus) { fh.onClick(); if (hovered) tip.textContent = labelOf(hovered); }
      else if (!fh || fh.focus) unfocus();
      return;
    }
    if (!h) return;
    const hit = h.userData.hit as Hit;
    if (hit.focus) { flyTo(hit.focus.pos, hit.focus.target, true); if (hit.focus.link) { goHref = hit.focus.link.href; goBtn.textContent = hit.focus.link.text; goBtn.hidden = false; } }
    else hit.onClick?.();
    if (hovered) tip.textContent = labelOf(hovered);
  });

  // camera fly-to (for reading the boards)
  let fly: { from: THREE.Vector3; to: THREE.Vector3; tFrom: THREE.Vector3; tTo: THREE.Vector3; t: number } | null = null;
  function flyTo(pos: THREE.Vector3, target: THREE.Vector3, focus: boolean) {
    fly = { from: camera.position.clone(), to: pos.clone(), tFrom: controls.target.clone(), tTo: target.clone(), t: 0 };
    focused = focus;
    controls.enabled = false;
    back.hidden = !focus;
    if (!focus) goBtn.hidden = true;
    tip.hidden = true;
    if (hovered) { glow(hovered, false); hovered = null; }
  }
  function unfocus() { drawerOpen = false; flyTo(HOME_POS, HOME_TARGET, false); }
  back.addEventListener('click', unfocus);
  goBtn.addEventListener('click', () => go(goHref));
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && focused) unfocus(); };
  window.addEventListener('keydown', onKey);

  // books and papers open their pop-up right here (BookPopup listens), so visitors stay in the room
  function openBook(slug: string) { window.dispatchEvent(new CustomEvent('book:open', { detail: slug })); }
  function go(href: string) {
    const a = document.createElement('a'); a.href = href; document.body.appendChild(a); a.click(); a.remove();
  }

  // ---------- render loop ----------
  const resize = () => {
    const w = canvasHost.clientWidth, h = canvasHost.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize); ro.observe(canvasHost); resize();

  let visible = true;
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }); io.observe(root);
  const clock = new THREE.Clock();
  let armAngle = 0.18, lampLevel = 1;
  let raf = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (!visible || document.hidden) return;
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    const playing = document.documentElement.classList.contains('record-playing');
    drawerPos += ((drawerOpen ? 0.28 : 0) - drawerPos) * Math.min(1, dt * 6);
    drawer.position.z = DRAWER_Z + drawerPos;
    drawerLight.intensity = (drawerPos / 0.28) * 0.9;
    if (playing && !reduced) record.rotation.y -= dt * 3.5;
    if (!reduced) bulb.rotation.y += dt * 0.05;
    armAngle += ((playing ? -0.36 : 0.18) - armAngle) * Math.min(1, dt * 2.2);
    armGroup.rotation.y = armAngle;
    (led.material as THREE.MeshStandardMaterial).emissiveIntensity = playing ? 3 : 0;
    leds.forEach((m, i) => { m.emissiveIntensity = i === 0 ? (Math.sin(t * 4) > 0 ? 2.2 : 0.15) : 1.2; });
    const flick = reduced ? 1 : 1 + Math.sin(t * 13) * 0.06 + Math.sin(t * 7.3) * 0.08 + (Math.random() - 0.5) * 0.08;
    flame.scale.set(1, 2.4 * flick, 1); core.scale.set(1, 2.2 * flick, 1); halo.scale.setScalar(0.12 * (0.9 + 0.2 * flick));
    lampLevel += ((lightsDown ? 0 : 1) - lampLevel) * Math.min(1, dt * 3);
    lampLight.intensity = 2.6 * lampLevel; wallWash.intensity = 1.3 * lampLevel; key.intensity = 0.28 * (0.3 + 0.7 * lampLevel);
    fill.intensity = 0.16 * (0.4 + 0.6 * lampLevel);
    (bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.08 + 0.67 * lampLevel;
    candleLight.intensity = (lightsDown ? 1.8 : 0.45) * flick;
    stepEclipse(dt);
    if (dim < 1) {
      lampLight.intensity *= dim; wallWash.intensity *= dim; key.intensity *= dim; fill.intensity *= 0.15 + 0.85 * dim;
      shelfLight.intensity = 0.9 * dim;
      (bulb.material as THREE.MeshStandardMaterial).emissiveIntensity *= dim;
    } else shelfLight.intensity = 0.9;
    scene.environmentIntensity = 0.1 * (0.15 + 0.85 * dim);
    renderer.toneMappingExposure = 1.15 * (0.6 + 0.4 * dim);
    if (fly) {
      fly.t = Math.min(1, fly.t + dt / 0.9);
      const k = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2;
      camera.position.lerpVectors(fly.from, fly.to, k);
      controls.target.lerpVectors(fly.tFrom, fly.tTo, k);
      camera.lookAt(controls.target);
      if (fly.t >= 1) { fly = null; if (!focused) controls.enabled = true; }
    } else if (!focused) controls.update();
    renderer.render(scene, camera);
  };
  loop();
  root.classList.add('ready');

  // cleanup when the page is swapped away
  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect(); io.disconnect();
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('sudoku:solved', onSolved);
    controls.dispose();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mats = m.material as THREE.Material | THREE.Material[] | undefined;
      if (mats) for (const mat of Array.isArray(mats) ? mats : [mats]) { (mat as THREE.MeshStandardMaterial).map?.dispose(); mat.dispose(); }
    });
    pmrem.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
