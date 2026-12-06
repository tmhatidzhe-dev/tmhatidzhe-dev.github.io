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
  covers: { src: string; title: string }[];
  hasEmail: boolean;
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

  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 20);
  const HOME_POS = new THREE.Vector3(0.42, 1.78, 2.75);
  const HOME_TARGET = new THREE.Vector3(0.0, 1.1, -0.15);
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

  // ---------- desk (simple version, replaced by the real table once it loads) ----------
  const deskGroup = new THREE.Group(); scene.add(deskGroup);
  const deskWood = woodTexture('#7a4a26', 'rgba(35,16,5,1)');
  deskWood.repeat.set(2, 1);
  const deskMat = std({ map: deskWood, roughness: 0.48, color: '#c48b5c' });
  const top = mesh(new THREE.BoxGeometry(2.7, 0.05, 0.95), deskMat);
  top.position.set(0, DESK_Y - 0.025, 0); deskGroup.add(top);
  const apron = mesh(new THREE.BoxGeometry(2.6, 0.16, 0.04), std({ map: deskWood, roughness: 0.55, color: '#8e5b35' }));
  apron.position.set(0, DESK_Y - 0.13, 0.44); deskGroup.add(apron);
  for (const x of [-1.27, 1.27]) for (const z of [-0.42, 0.42]) {
    const leg = mesh(new THREE.BoxGeometry(0.06, DESK_Y - 0.05, 0.06), std({ map: deskWood, roughness: 0.55, color: '#8e5b35' }));
    leg.position.set(x, (DESK_Y - 0.05) / 2, z); deskGroup.add(leg);
  }
  // drawer fronts with handles
  for (const x of [-0.75, 0.75]) {
    const dr = mesh(new THREE.BoxGeometry(0.9, 0.11, 0.012), std({ map: deskWood, roughness: 0.5, color: '#9a6338' }));
    dr.position.set(x, DESK_Y - 0.13, 0.466); deskGroup.add(dr);
    const hd = mesh(new THREE.BoxGeometry(0.16, 0.012, 0.02), std({ color: '#c9a66b', metalness: 0.8, roughness: 0.3 }));
    hd.position.set(x, DESK_Y - 0.13, 0.48); deskGroup.add(hd);
  }
  // desk mat
  const deskMatMesh = mesh(new THREE.BoxGeometry(1.05, 0.004, 0.5), std({ color: '#2f2e2c', roughness: 0.9 }), false, true);
  deskMatMesh.position.set(0.05, DESK_Y + 0.002, 0.12); scene.add(deskMatMesh);

  // ---------- lamp + lights ----------
  const metalDark = std({ color: '#151515', metalness: 0.6, roughness: 0.35 });
  const lamp = new THREE.Group();
  const base = mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.025, 40), metalDark); base.position.y = 0.0125; lamp.add(base);
  const arm1 = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.34, 12), std({ color: '#c9c9c9', metalness: 0.9, roughness: 0.25 }));
  arm1.position.set(-0.01, 0.18, 0); arm1.rotation.z = 0.12; lamp.add(arm1);
  // shade: narrow end at the top of the arm, wide end tipped down and towards the desk
  const shadeGroup = new THREE.Group(); shadeGroup.position.set(-0.04, 0.36, 0); shadeGroup.rotation.z = -0.95; lamp.add(shadeGroup);
  const shade = mesh(new THREE.CylinderGeometry(0.035, 0.14, 0.15, 40, 1, true), std({ color: '#141414', metalness: 0.5, roughness: 0.35, side: THREE.DoubleSide }));
  shade.position.set(0, -0.075, 0); shadeGroup.add(shade);
  const cap = mesh(new THREE.SphereGeometry(0.037, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: '#141414', metalness: 0.5, roughness: 0.35 }));
  shadeGroup.add(cap);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 20, 12), new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffd9a0', emissiveIntensity: 3 }));
  bulb.position.set(0, -0.11, 0); shadeGroup.add(bulb);
  lamp.position.set(1.02, DESK_Y, -0.2);
  scene.add(lamp);
  lamp.updateMatrixWorld(true);
  const bulbWorld = bulb.getWorldPosition(new THREE.Vector3());

  const lampLight = new THREE.SpotLight('#ffc983', 9, 0, 1.05, 0.65, 2);
  lampLight.position.copy(bulbWorld);
  lampLight.target.position.set(0.2, DESK_Y, 0.08);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(2048, 2048);
  lampLight.shadow.bias = -0.0004;
  lampLight.shadow.radius = 4;
  lampLight.shadow.camera.near = 0.05;
  scene.add(lampLight, lampLight.target);
  const wallWash = new THREE.PointLight('#ffb070', 1.1, 3.2, 2);
  wallWash.position.set(bulbWorld.x - 0.1, bulbWorld.y + 0.2, -0.2);
  scene.add(wallWash);
  const fill = new THREE.HemisphereLight('#ffd9b0', '#1a0f07', 0.16);
  scene.add(fill);
  const key = new THREE.DirectionalLight('#ffe2c2', 0.28);
  key.position.set(-1.5, 2.6, 1.8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -1.8; key.shadow.camera.right = 1.8; key.shadow.camera.top = 1.6; key.shadow.camera.bottom = -1.2;
  key.shadow.bias = -0.0005; key.shadow.radius = 6;
  scene.add(key);
  interactive(lamp, { label: 'desk lamp' });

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
  tt.position.set(-0.04, DESK_Y, 0.06);
  tt.rotation.y = 0.06;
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
  cup.position.set(-0.6, DESK_Y + 0.008, 0.2);
  scene.add(cup);
  const cupsKey = 'cups-' + new Date().toDateString();
  interactive(cup, {
    label: () => `coffee · cup no. ${localStorage.getItem(cupsKey) || '1'} today · click for another`,
    onClick: () => localStorage.setItem(cupsKey, String(Number(localStorage.getItem(cupsKey) || '1') + 1)),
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
  panda.position.set(-0.71, DESK_Y, 0.08); panda.rotation.y = 0.5;
  scene.add(panda);
  interactive(panda, { label: '?', onClick: () => document.querySelector<HTMLElement>('[data-panda]')?.click() });

  // ---------- candle ----------
  const candle = new THREE.Group();
  const wax = mesh(new THREE.CylinderGeometry(0.035, 0.037, 0.12, 40), std({ color: '#f3e8d2', roughness: 0.55 }));
  wax.position.y = 0.06; candle.add(wax);
  const jar = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 40, 1, true), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transmission: 0.9, thickness: 0.01, transparent: true, opacity: 0.35, side: THREE.DoubleSide }), false, false);
  jar.position.y = 0.05; candle.add(jar);
  const wick = mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.012, 6), black); wick.position.y = 0.126; candle.add(wick);
  const flameMat = new THREE.MeshBasicMaterial({ color: '#ffcf6b', transparent: true, opacity: 0.95 });
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.008, 16, 12), flameMat);
  flame.scale.set(1, 2.2, 1); flame.position.y = 0.144; candle.add(flame);
  const candleLight = new THREE.PointLight('#ffa24a', 0.35, 1.4, 2);
  candleLight.position.y = 0.17; candle.add(candleLight);
  candle.position.set(0.52, DESK_Y, -0.3);
  scene.add(candle);
  let lightsDown = false;
  interactive(candle, {
    label: () => (lightsDown ? 'turn the lamp back on' : 'blow… no, turn the lamp off'),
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
  sheet.position.set(0.42, DESK_Y + 0.0065, 0.18);
  scene.add(sheet);
  const pencil = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.17, 6), std({ color: '#f2c230', roughness: 0.5 }));
  pencil.rotation.z = Math.PI / 2; pencil.rotation.y = -0.6; pencil.position.set(0.53, DESK_Y + 0.008, 0.26);
  scene.add(pencil);
  interactive(sheet, { label: 'sudoku break · click to play', onClick: () => document.querySelector<HTMLElement>('[data-sudoku-open]')?.click() });

  // ---------- books ----------
  const loader = new THREE.TextureLoader();
  const bookStack = new THREE.Group();
  const spineColors = ['#7a2e22', '#2f4a3a', '#d9c9a8', '#2a3c66', '#8c6d2a'];
  data.covers.slice(0, 3).forEach((cv, i) => {
    const tex = loader.load(cv.src); tex.colorSpace = THREE.SRGBColorSpace;
    const page = std({ color: '#efe6cf', roughness: 0.9 });
    const coverMat = std({ map: tex, roughness: 0.55 });
    const plain = std({ color: spineColors[i], roughness: 0.6 });
    const b = mesh(new THREE.BoxGeometry(0.15, 0.028, 0.225), [page, plain, coverMat, plain, page, page]);
    b.position.set(i * 0.004, 0.014 + i * 0.029, i * 0.006);
    b.rotation.y = [0.25, -0.12, 0.08][i];
    bookStack.add(b);
  });
  bookStack.position.set(-0.98, DESK_Y, 0.16);
  scene.add(bookStack);
  interactive(bookStack, { label: 'reading now · open the bookshelf', onClick: () => go('/bookshelf') });

  // a row of standing books with bookends, against the wall
  const row = new THREE.Group();
  let x = 0;
  for (let i = 0; i < 14; i++) {
    const w = rand(0.025, 0.045), h = rand(0.19, 0.26), d = rand(0.14, 0.18);
    const col = ['#7a2e22', '#c9b48a', '#22313f', '#9a3b1d', '#e9e2d0', '#2f4a3a', '#5a2d4f', '#c47a2c', '#111', '#e0d6c2'][i % 10];
    const b = mesh(new THREE.BoxGeometry(w, h, d), std({ color: col, roughness: 0.7 }));
    b.position.set(x + w / 2, h / 2, -d / 2);
    row.add(b);
    x += w + 0.002;
  }
  const lean = mesh(new THREE.BoxGeometry(0.035, 0.22, 0.16), std({ color: '#6b4a8a', roughness: 0.7 }));
  lean.position.set(x + 0.06, 0.105, -0.08); lean.rotation.z = -0.32; row.add(lean);
  for (const ex of [-0.012, x + 0.12]) {
    const end = mesh(new THREE.BoxGeometry(0.008, 0.14, 0.13), metalDark); end.position.set(ex, 0.07, -0.07); row.add(end);
  }
  row.position.set(-1.12, DESK_Y, -0.28);
  scene.add(row);
  interactive(row, { label: 'the bookshelf', onClick: () => go('/bookshelf') });

  // ---------- film camera ----------
  const cam = new THREE.Group();
  const leather = std({ color: '#1b1b1b', roughness: 0.85 });
  const chrome = std({ color: '#d8d8d8', metalness: 1, roughness: 0.22 });
  const camBody = mesh(new THREE.BoxGeometry(0.135, 0.07, 0.035), leather); camBody.position.y = 0.035; cam.add(camBody);
  const camTop = mesh(new THREE.BoxGeometry(0.135, 0.014, 0.036), chrome); camTop.position.y = 0.077; cam.add(camTop);
  const lens = mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.04, 40), chrome); lens.rotation.x = Math.PI / 2; lens.position.set(0.012, 0.036, 0.035); cam.add(lens);
  const glass = mesh(new THREE.CircleGeometry(0.018, 32), std({ color: '#0a1420', metalness: 0.9, roughness: 0.05 }), false, false);
  glass.position.set(0.012, 0.036, 0.0556); cam.add(glass);
  const dial = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.008, 20), chrome); dial.position.set(-0.04, 0.088, 0); cam.add(dial);
  cam.position.set(-0.43, DESK_Y, 0.02); cam.rotation.y = 0.35;
  scene.add(cam);
  interactive(cam, { label: 'film photography', onClick: () => go('/odds-and-ends#film') });

  // ---------- magazine files = sections ----------
  const sections = [
    { n: 'Projects', href: '/projects', c: '#f2c94c' },
    { n: 'Learning', href: '/learning', c: '#7fb8d8' },
    { n: 'Workbench', href: '/workbench', c: '#9cc97a' },
    { n: 'Odds & ends', href: '/odds-and-ends', c: '#e88ca0' },
  ];
  sections.forEach((s, i) => {
    const label = canvasTexture(256, 768, (c, w, h) => {
      c.fillStyle = s.c; c.fillRect(0, 0, w, h);
      c.fillStyle = '#fffdf6'; c.fillRect(40, 60, w - 80, h - 120);
      c.save(); c.translate(w / 2 + 18, h / 2); c.rotate(-Math.PI / 2);
      c.fillStyle = '#111'; c.font = '700 60px "Inter Tight", sans-serif'; c.textAlign = 'center'; c.fillText(s.n, 0, 0);
      c.restore();
    });
    const sideMat = std({ color: s.c, roughness: 0.6 });
    const f = mesh(new THREE.BoxGeometry(0.075, 0.27, 0.22), [sideMat, sideMat, sideMat, sideMat, std({ map: label, roughness: 0.6 }), sideMat]);
    f.position.set(0.12 + i * 0.085, DESK_Y + 0.135, -0.33);
    scene.add(f);
    interactive(f, { label: `open ${s.n.toLowerCase()}`, onClick: () => go(s.href) });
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
  tent.position.set(-0.36, DESK_Y, 0.3); tent.rotation.y = 0.25;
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

  hwc.position.set(0.92, DESK_Y + 0.0005, 0.17);
  hwc.rotation.y = -0.12;
  scene.add(hwc);
  interactive(hwc, {
    label: 'the hardware corner · click to look closer',
    focus: { pos: new THREE.Vector3(0.8, 1.16, 0.66), target: new THREE.Vector3(0.92, DESK_Y, 0.14), link: { href: '/workbench', text: 'open the workbench page →' } },
  });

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

  // points of a model (world space), used to find the lamp's base and head
  const points = (o: THREE.Object3D) => {
    o.updateMatrixWorld(true);
    const out: THREE.Vector3[] = [];
    o.traverse((n) => {
      const g = (n as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
      const pos = g?.getAttribute('position');
      if (!pos) return;
      const step = Math.max(1, Math.floor(pos.count / 4000));
      for (let k = 0; k < pos.count; k += step) out.push(new THREE.Vector3().fromBufferAttribute(pos, k).applyMatrix4(n.matrixWorld));
    });
    return out;
  };
  const centroid = (ps: THREE.Vector3[]) => ps.reduce((a, b) => a.add(b), new THREE.Vector3()).divideScalar(Math.max(1, ps.length));

  load('desk_lamp_arm_01').then((m) => {
    clear(lamp);
    lamp.add(m);
    let ps = points(m);
    const minY = Math.min(...ps.map((p) => p.y)), maxY = Math.max(...ps.map((p) => p.y));
    m.position.y = lamp.position.y - minY; // sit on the desk
    ps = points(m);
    const base = centroid(ps.filter((p) => p.y < lamp.position.y + 0.04));
    let head = centroid(ps.filter((p) => p.y > lamp.position.y + (maxY - minY) - 0.16));
    // turn the lamp so its head reaches towards the middle of the desk
    const want = Math.atan2(0.1 - base.x, 0.12 - base.z);
    const have = Math.atan2(head.x - base.x, head.z - base.z);
    m.rotation.y = want - have;
    ps = points(m);
    head = centroid(ps.filter((p) => p.y > lamp.position.y + (maxY - minY) - 0.16));
    bulb.visible = false;
    lampLight.position.set(head.x, head.y - 0.06, head.z);
    wallWash.position.set(head.x - 0.1, head.y + 0.25, -0.25);
  }).catch(() => null);

  load('book_encyclopedia_set_01').then((m) => {
    clear(row);
    const b = new THREE.Box3().setFromObject(m);
    m.position.set(-b.min.x, -b.min.y, -b.max.z);
    row.add(m);
    for (const ex of [-0.012, b.max.x - b.min.x + 0.012]) {
      const end = mesh(new THREE.BoxGeometry(0.008, 0.16, 0.13), metalDark); end.position.set(ex, 0.08, -0.08); row.add(end);
    }
  }).catch(() => null);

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

  load('Camera_01').then((m) => {
    clear(cam);
    const b = new THREE.Box3().setFromObject(m);
    m.position.y = -b.min.y;
    cam.add(m);
  }).catch(() => null);

  load('potted_plant_04').then((m) => { m.position.set(-0.45, DESK_Y, -0.3); scene.add(m); }).catch(() => null);
  load('stationery_supplies').then((m) => {
    const b = new THREE.Box3().setFromObject(m);
    m.position.set(-0.16, DESK_Y - b.min.y, -0.3); m.rotation.y = 0.2; scene.add(m);
  }).catch(() => null);
  load('round_spectacles').then((m) => {
    const b = new THREE.Box3().setFromObject(m);
    m.position.set(-0.68, DESK_Y - b.min.y, 0.32); m.rotation.y = 0.6; scene.add(m);
  }).catch(() => null);
  load('office_notepads').then((m) => {
    const sticky = part(m, 'office_notepads_sticky_stack');
    if (sticky) { sticky.position.set(0.2, DESK_Y + 0.004, 0.3); sticky.rotation.y = -0.3; scene.add(sticky); }
    const pad = part(m, 'office_notepads_yellow_pad');
    if (pad) { pad.position.set(-0.13, DESK_Y + 0.001, 0.36); pad.rotation.y = 0.15; scene.add(pad); }
  }).catch(() => null);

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
    const found = ray.intersectObjects(hits, true)[0];
    return found ? hitOf(found.object) : null;
  }
  renderer.domElement.addEventListener('pointermove', (e) => {
    const h = focused ? null : pick(e);
    if (h !== hovered) { if (hovered) glow(hovered, false); hovered = h; if (h) glow(h, true); }
    renderer.domElement.style.cursor = hovered && ((hovered.userData.hit as Hit).onClick || (hovered.userData.hit as Hit).focus) ? 'pointer' : focused ? 'zoom-out' : 'grab';
    if (hovered) {
      tip.textContent = labelOf(hovered); tip.hidden = false;
      const r = root.getBoundingClientRect();
      tip.style.left = `${e.clientX - r.left + 14}px`; tip.style.top = `${e.clientY - r.top + 14}px`;
    } else tip.hidden = true;
  });
  renderer.domElement.addEventListener('pointerleave', () => { tip.hidden = true; if (hovered) glow(hovered, false); hovered = null; });
  renderer.domElement.addEventListener('pointerdown', (e) => { downAt = { x: e.clientX, y: e.clientY }; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) return; // that was a drag
    if (focused) { unfocus(); return; }
    const h = pick(e);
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
    if (focus) lamp.visible = false; // the lamp's head would sit between you and the board
    controls.enabled = false;
    back.hidden = !focus;
    if (!focus) goBtn.hidden = true;
    tip.hidden = true;
    if (hovered) { glow(hovered, false); hovered = null; }
  }
  function unfocus() { flyTo(HOME_POS, HOME_TARGET, false); }
  back.addEventListener('click', unfocus);
  goBtn.addEventListener('click', () => go(goHref));
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && focused) unfocus(); };
  window.addEventListener('keydown', onKey);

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
    if (playing && !reduced) record.rotation.y -= dt * 3.5;
    armAngle += ((playing ? -0.36 : 0.18) - armAngle) * Math.min(1, dt * 2.2);
    armGroup.rotation.y = armAngle;
    (led.material as THREE.MeshStandardMaterial).emissiveIntensity = playing ? 3 : 0;
    leds.forEach((m, i) => { m.emissiveIntensity = i === 0 ? (Math.sin(t * 4) > 0 ? 2.2 : 0.15) : 1.2; });
    const flick = reduced ? 1 : 1 + Math.sin(t * 13) * 0.06 + Math.sin(t * 7.3) * 0.08 + (Math.random() - 0.5) * 0.08;
    flame.scale.set(1, 2.2 * flick, 1);
    lampLevel += ((lightsDown ? 0 : 1) - lampLevel) * Math.min(1, dt * 3);
    lampLight.intensity = 9 * lampLevel; wallWash.intensity = 1.1 * lampLevel; key.intensity = 0.28 * (0.3 + 0.7 * lampLevel);
    fill.intensity = 0.16 * (0.4 + 0.6 * lampLevel);
    (bulb.material as THREE.MeshStandardMaterial).emissiveIntensity = 3 * lampLevel;
    candleLight.intensity = (lightsDown ? 1.6 : 0.35) * flick;
    if (fly) {
      fly.t = Math.min(1, fly.t + dt / 0.9);
      const k = fly.t < 0.5 ? 4 * fly.t ** 3 : 1 - (-2 * fly.t + 2) ** 3 / 2;
      camera.position.lerpVectors(fly.from, fly.to, k);
      controls.target.lerpVectors(fly.tFrom, fly.tTo, k);
      camera.lookAt(controls.target);
      if (fly.t >= 1) { fly = null; if (!focused) { controls.enabled = true; lamp.visible = true; } }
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
