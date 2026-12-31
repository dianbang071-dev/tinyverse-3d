import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildAutoRiggedSkinnedMesh, createMoCapStyleClips } from './autoRig.js';
import { toggleMusic, startMusic, playJumpSfx, playAttackSfx, playHitSfx, playStarSfx, playClimbSfx } from './audio.js';

const canvas = document.getElementById('app-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const _gl = renderer.getContext();
const _dbg = _gl.getExtension('WEBGL_debug_renderer_info');
const _gpuName = _dbg ? String(_gl.getParameter(_dbg.UNMASKED_RENDERER_WEBGL)) : '';
const isSoftwareGL = /swiftshader|llvmpipe|software/i.test(_gpuName);

const scene = new THREE.Scene();
scene.background = new THREE.Color('#132036');
scene.fog = new THREE.FogExp2('#132036', 0.018);

// HDR-like IBL reflections
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.05, 120);
camera.position.set(0.35, 1.45, 3.6);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.target.set(0, 0.95, 0);
controls.minDistance = 0.8;
controls.maxDistance = 26;
controls.maxPolarAngle = Math.PI * 0.495;
controls.update();

// Post-processing Composer (Real UnrealBloom + ACES Output)
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.24, 0.45, 0.98);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// 3-Point Lighting + Time-of-Day presets
const hemiLight = new THREE.HemisphereLight('#dceaff', '#4c3828', 0.85);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight('#fff1d6', 2.4);
sunLight.position.set(5.5, 9.0, 6.0);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 36;
const d = 14;
sunLight.shadow.camera.left = -d; sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d; sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const fillLight = new THREE.DirectionalLight('#8bbcff', 0.9);
fillLight.position.set(-6, 4, 4);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight('#ffd38a', 0.95);
rimLight.position.set(-2, 5, -7);
scene.add(rimLight);

const TOD = {
  pagi:  { bg: '#22324d', fog: '#22324d', sun: '#ffe9c4', sunI: 2.3, hemiSky: '#e8f1ff', hemiGnd: '#5a402c', win: '#fff4cf', exp: 1.08, vol: 0.14 },
  siang: { bg: '#2a4163', fog: '#2a4163', sun: '#ffffff', sunI: 2.6, hemiSky: '#ffffff', hemiGnd: '#604e3d', win: '#e3f3ff', exp: 1.05, vol: 0.10 },
  senja: { bg: '#2f1c1d', fog: '#2f1c1d', sun: '#ff9b52', sunI: 2.8, hemiSky: '#ffc393', hemiGnd: '#38221e', win: '#ff964f', exp: 1.12, vol: 0.18 },
  malam: { bg: '#0a101d', fog: '#0a101d', sun: '#8cb4ff', sunI: 1.35, hemiSky: '#4a68a8', hemiGnd: '#171924', win: '#669cff', exp: 1.16, vol: 0.22 }
};

/* =====================================================================
 * PROCEDURAL PBR CANVAS TEXTURES (OAK FLOOR, FLUTED WALL, SOCCER RUG, STARRY BLANKET)
 * ===================================================================== */
function makeOakTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b68a5c'; ctx.fillRect(0, 0, S, S);
  for (let p = 0; p < 8; p++) {
    const x = p * (S / 8), tone = 165 + (p % 3) * 14;
    ctx.fillStyle = `rgb(${tone}, ${Math.floor(tone*0.74)}, ${Math.floor(tone*0.48)})`;
    ctx.fillRect(x, 0, S / 8 - 2, S);
    ctx.strokeStyle = 'rgba(85,50,24,0.16)'; ctx.lineWidth = 2;
    for (let g = 0; g < 16; g++) {
      ctx.beginPath(); ctx.moveTo(x + 4 + g * 3.6, 0);
      ctx.bezierCurveTo(x + g * 4, S * 0.35, x + 6 + g * 3, S * 0.65, x + 2 + g * 3.6, S);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(60,36,18,0.45)'; ctx.fillRect(x + S / 8 - 2, 0, 2, S);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(4, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFlutedWallTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  for (let x = 0; x < S; x++) {
    const v = 0.85 + Math.sin(x * 0.32) * 0.14;
    ctx.fillStyle = `rgb(${Math.floor(78*v)}, ${Math.floor(106*v)}, ${Math.floor(148*v)})`;
    ctx.fillRect(x, 0, 1, S);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(4, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeStarryBlanketTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#254270'; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#eef4ff';
  const drawStar = (cx, cy, r) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 - Math.PI / 2, rr = i % 2 === 0 ? r : r * 0.44;
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
  };
  for (let i = 0; i < 28; i++) {
    const x = ((i * 97) % S), y = ((i * 151) % S);
    drawStar(x, y, 10 + (i % 3) * 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1.5, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSoccerRugTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6f7fa'; ctx.fillRect(0, 0, S, S);
  ctx.strokeStyle = '#1b202b'; ctx.lineWidth = 6; ctx.fillStyle = '#1b202b';
  const poly = (cx, cy, r, sides) => {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = i / sides * Math.PI * 2 - Math.PI / 2;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill();
  };
  poly(256, 256, 66, 5);
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 - Math.PI / 2;
    const px = 256 + Math.cos(a) * 180, py = 256 + Math.sin(a) * 180;
    ctx.beginPath(); ctx.moveTo(256 + Math.cos(a) * 60, 256 + Math.sin(a) * 60); ctx.lineTo(px, py); ctx.stroke();
    poly(px, py, 56, 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* =====================================================================
 * BUILD STUDIO PEDESTAL + 3.00m × 4.00m BOY'S BEDROOM
 * ===================================================================== */
const studioGroup = new THREE.Group();
scene.add(studioGroup);
const pedGeo = new THREE.CylinderGeometry(1.45, 1.6, 0.16, 48);
const pedMat = new THREE.MeshStandardMaterial({ color: '#1b2b44', roughness: 0.32, metalness: 0.35 });
const pedestal = new THREE.Mesh(pedGeo, pedMat);
pedestal.position.y = -0.08;
pedestal.receiveShadow = true;
studioGroup.add(pedestal);
const pedRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.035, 16, 64), new THREE.MeshStandardMaterial({ color: '#ffca3d', emissive: '#ffaa1d', emissiveIntensity: 1.4, metalness: 0.8, roughness: 0.2 }));
pedRing.rotation.x = Math.PI / 2; pedRing.position.y = 0.01;
studioGroup.add(pedRing);

// 3×4m Bedroom (scaled up nicely for Tinyverse exploration: 18 × 24 units)
const roomGroup = new THREE.Group();
roomGroup.visible = false;
scene.add(roomGroup);

const oakMat = new THREE.MeshStandardMaterial({ map: makeOakTexture(), roughness: 0.28, metalness: 0.06 });
const wallMat = new THREE.MeshStandardMaterial({ map: makeFlutedWallTexture(), roughness: 0.78 });
const whiteMat = new THREE.MeshStandardMaterial({ color: '#f3f5f8', roughness: 0.35 });
const navyMat = new THREE.MeshStandardMaterial({ color: '#243c64', roughness: 0.55 });
const darkMat = new THREE.MeshStandardMaterial({ color: '#1b2230', roughness: 0.45, metalness: 0.2 });

const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 24), oakMat);
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
roomGroup.add(floor);

// Walls (open front +Z for easy camera view)
const backWall = new THREE.Mesh(new THREE.BoxGeometry(18.4, 11, 0.4), wallMat);
backWall.position.set(0, 5.5, -12.2); backWall.receiveShadow = true; roomGroup.add(backWall);
const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 11, 24.4), wallMat);
leftWall.position.set(-9.2, 5.5, 0); leftWall.receiveShadow = true; roomGroup.add(leftWall);
const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 11, 24.4), wallMat);
rightWall.position.set(9.2, 5.5, 0); rightWall.receiveShadow = true; roomGroup.add(rightWall);

// Window + Venetian blinds + Volumetric Light Shafts
const winGlassMat = new THREE.MeshBasicMaterial({ color: '#fff4cf' });
const winFrame = new THREE.Mesh(new THREE.BoxGeometry(6.6, 5.4, 0.35), whiteMat);
winFrame.position.set(-0.6, 5.8, -11.9); roomGroup.add(winFrame);
const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 4.7), winGlassMat);
winGlass.position.set(-0.6, 5.8, -11.7); roomGroup.add(winGlass);
for (let i = 0; i < 6; i++) {
  const slat = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.18, 0.12), oakMat);
  slat.position.set(-0.6, 7.6 - i * 0.42, -11.58); slat.rotation.x = 0.25; roomGroup.add(slat);
}
const volMat = new THREE.MeshBasicMaterial({ color: '#ffdf9c', transparent: true, opacity: 0.14, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
const volBeam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 4.2, 13, 24, 1, true), volMat);
volBeam.position.set(-0.6, 3.0, -7.0); volBeam.rotation.x = -0.68; roomGroup.add(volBeam);

// Single Bed (back-right) with Starry Navy Blanket & warm LED headboard
const bedBase = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.9, 10.6), whiteMat);
bedBase.position.set(5.2, 0.95, -6.2); bedBase.castShadow = bedBase.receiveShadow = true; roomGroup.add(bedBase);
const blanket = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.5, 8.2), new THREE.MeshStandardMaterial({ map: makeStarryBlanketTexture(), roughness: 0.85 }));
blanket.position.set(5.2, 2.05, -5.0); blanket.castShadow = blanket.receiveShadow = true; roomGroup.add(blanket);
const pillow = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.65, 1.9), whiteMat);
pillow.position.set(5.2, 2.15, -10.0); roomGroup.add(pillow);
const headboard = new THREE.Mesh(new THREE.BoxGeometry(7.1, 3.6, 0.45), oakMat);
headboard.position.set(5.2, 1.8, -11.6); roomGroup.add(headboard);
const bedLed = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.18, 0.25), new THREE.MeshStandardMaterial({ color: '#ffd978', emissive: '#ffbc38', emissiveIntensity: 2.0 }));
bedLed.position.set(5.2, 3.65, -11.5); roomGroup.add(bedLed);

// Study Desk (left wall) + Glowing Monitor + Gaming Chair + LED Shelves
const deskTop = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.35, 7.6), oakMat);
deskTop.position.set(-7.0, 2.6, -2.5); deskTop.castShadow = deskTop.receiveShadow = true; roomGroup.add(deskTop);
const deskDrawer = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.4, 2.2), whiteMat);
deskDrawer.position.set(-7.0, 1.2, -5.0); deskDrawer.castShadow = true; roomGroup.add(deskDrawer);
const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.1, 3.6), darkMat);
monitor.position.set(-7.8, 4.1, -2.5); roomGroup.add(monitor);
const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 1.85), new THREE.MeshStandardMaterial({ color: '#2ea8ff', emissive: '#1e8cff', emissiveIntensity: 1.6 }));
screen.rotation.y = Math.PI / 2; screen.position.set(-7.66, 4.1, -2.5); roomGroup.add(screen);
const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.35, 2.1), darkMat);
chairSeat.position.set(-3.9, 1.4, -2.5); chairSeat.castShadow = true; roomGroup.add(chairSeat);
const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.8, 2.0), darkMat);
chairBack.position.set(-3.0, 2.8, -2.5); chairBack.castShadow = true; roomGroup.add(chairBack);
const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.25, 7.6), oakMat);
shelf.position.set(-8.4, 6.2, -2.5); roomGroup.add(shelf);
const shelfLed = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 7.2), new THREE.MeshStandardMaterial({ color: '#ffd978', emissive: '#ffbb33', emissiveIntensity: 1.8 }));
shelfLed.position.set(-8.4, 6.02, -2.5); roomGroup.add(shelfLed);

// Neon Gamepad Wall Posters above bed
[[-8.0, '#38b6ff'], [-4.2, '#a366ff']].forEach(([pz, col]) => {
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.0, 2.4), darkMat);
  frame.position.set(8.92, 5.8, pz); roomGroup.add(frame);
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 1.35), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.8 }));
  pad.position.set(8.8, 5.8, pz); roomGroup.add(pad);
});

// White Wardrobe (front-left) with navy drawers & Oak Door (front-right)
const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(6.0, 8.2, 3.0), whiteMat);
wardrobe.position.set(-4.8, 4.1, 9.6); wardrobe.castShadow = wardrobe.receiveShadow = true; roomGroup.add(wardrobe);
const wDrawer = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.5, 0.15), navyMat);
wDrawer.position.set(-5.7, 0.9, 8.05); roomGroup.add(wDrawer);
const door = new THREE.Mesh(new THREE.BoxGeometry(4.2, 7.8, 0.35), oakMat);
door.position.set(5.4, 3.9, 11.6); roomGroup.add(door);

// Round Soccer Ball Carpet (center)
const rug = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.5, 0.06, 48), new THREE.MeshStandardMaterial({ map: makeSoccerRugTexture(), roughness: 0.92 }));
rug.position.set(1.6, 0.03, 4.2); rug.receiveShadow = true; roomGroup.add(rug);

// Solid 3D AABB Colliders (horizontal push-out + walkable tops + climb/mantle support!)
const ROOM_COLLIDERS = [
  { name: 'bed',       minX:  1.70, maxX:  8.70, minZ: -11.50, maxZ: -0.90, topY: 2.30 },
  { name: 'headboard', minX:  1.65, maxX:  8.75, minZ: -11.83, maxZ: -11.38, topY: 3.60 },
  { name: 'desk',      minX: -8.90, maxX: -5.10, minZ:  -6.30, maxZ:  1.30, topY: 2.78 },
  { name: 'chairSeat', minX: -4.95, maxX: -2.85, minZ:  -3.55, maxZ: -1.45, topY: 1.58 },
  { name: 'chairBack', minX: -3.20, maxX: -2.80, minZ:  -3.50, maxZ: -1.50, topY: 4.20 },
  { name: 'wardrobe',  minX: -7.80, maxX: -1.80, minZ:   8.10, maxZ: 11.10, topY: 8.20 },
  { name: 'door',      minX:  3.30, maxX:  7.50, minZ:  11.42, maxZ: 11.78, topY: 7.80 }
];
let activeColliders = ROOM_COLLIDERS;
let roomBounds = { minX: -9.0, maxX: 9.0, minZ: -12.0, maxZ: 12.0 };
const PLAY_SCALE = 0.28; // True Lilliputian scale: ~12 cm tall inside a 2.8 m bedroom!
const PLAYER_RADIUS = 0.18;
const customRoomGroup = new THREE.Group();
roomGroup.add(customRoomGroup);

function resolveRoomCollision(pos, prevY, radius = PLAYER_RADIUS) {
  pos.x = Math.max(roomBounds.minX + radius, Math.min(roomBounds.maxX - radius, pos.x));
  pos.z = Math.max(roomBounds.minZ + radius, Math.min(roomBounds.maxZ - radius, pos.z));

  let floorY = 0;
  let climbTarget = null;
  let bestClimbDist = 1.0;

  for (const c of activeColliders) {
    // Skip objects wholly above the player's reach when checking floor/push-out
    const minY = c.minY ?? 0;
    if (prevY > c.topY + 0.3) {
      // Check if standing strictly above its horizontal footprint
      if (pos.x > c.minX - radius && pos.x < c.maxX + radius && pos.z > c.minZ - radius && pos.z < c.maxZ + radius) {
        if (c.topY > floorY) floorY = c.topY;
      }
      continue;
    }
    if (minY > prevY + 0.72) continue; // overhead shelves/lamps above tiny hero's head

    const eMinX = c.minX - radius, eMaxX = c.maxX + radius;
    const eMinZ = c.minZ - radius, eMaxZ = c.maxZ + radius;
    const nearX = pos.x > eMinX - 0.12 && pos.x < eMaxX + 0.12;
    const nearZ = pos.z > eMinZ - 0.12 && pos.z < eMaxZ + 0.12;
    if (pos.x > eMinX && pos.x < eMaxX && pos.z > eMinZ && pos.z < eMaxZ) {
      if (prevY >= c.topY - 0.38) {
        if (c.topY > floorY) floorY = c.topY;
      } else {
        // Solid horizontal push-out along minimum penetration axis
        const dl = pos.x - eMinX;
        const dr = eMaxX - pos.x;
        const db = pos.z - eMinZ;
        const df = eMaxZ - pos.z;
        const m = Math.min(dl, dr, db, df);
        let nx = 0, nz = 0;
        if (m === dl) { pos.x = eMinX; nx = 1; }
        else if (m === dr) { pos.x = eMaxX; nx = -1; }
        else if (m === db) { pos.z = eMinZ; nz = 1; }
        else { pos.z = eMaxZ; nz = -1; }

        if (m < bestClimbDist && c.topY > prevY + 0.20 && c.topY < prevY + 14.0) {
          bestClimbDist = m;
          climbTarget = { topY: c.topY, nx, nz, name: c.name || 'objek' };
        }
      }
    } else if (nearX && nearZ && c.topY > prevY + 0.20 && c.topY < prevY + 14.0) {
      const dl = Math.abs(pos.x - eMinX);
      const dr = Math.abs(eMaxX - pos.x);
      const db = Math.abs(pos.z - eMinZ);
      const df = Math.abs(eMaxZ - pos.z);
      const m = Math.min(dl, dr, db, df);
      if (m < 0.18 && m < bestClimbDist) {
        let nx = 0, nz = 0;
        if (m === dl) nx = 1;
        else if (m === dr) nx = -1;
        else if (m === db) nz = 1;
        else nz = -1;
        bestClimbDist = m;
        climbTarget = { topY: c.topY, nx, nz, name: c.name || 'objek' };
      }
    }
  }
  return { floorY, climbTarget };
}

// === CAMERA ANTI-CLIPPING (Keeps camera inside walls & never behind furniture!) ===
function resolveCameraCollision(camPos, targetPos) {
  const wallPad = 0.35;
  camPos.x = Math.max(roomBounds.minX + wallPad, Math.min(roomBounds.maxX - wallPad, camPos.x));
  camPos.z = Math.max(roomBounds.minZ + wallPad, Math.min(roomBounds.maxZ - wallPad, camPos.z));
  camPos.y = Math.max(0.24, Math.min(11.6, camPos.y));

  // Segment from target -> camPos (slab intersection against every solid AABB)
  const dx = camPos.x - targetPos.x;
  const dy = camPos.y - targetPos.y;
  const dz = camPos.z - targetPos.z;
  let bestT = 1.0;

  for (const c of activeColliders) {
    const minY = c.minY ?? 0;
    const maxY = c.topY;
    const pad = 0.14;
    const bMinX = c.minX - pad, bMaxX = c.maxX + pad;
    const bMinY = minY - pad,   bMaxY = maxY + pad;
    const bMinZ = c.minZ - pad, bMaxZ = c.maxZ + pad;

    let tmin = 0.0, tmax = bestT;

    // X slab
    if (Math.abs(dx) < 1e-6) {
      if (targetPos.x < bMinX || targetPos.x > bMaxX) continue;
    } else {
      let t1 = (bMinX - targetPos.x) / dx;
      let t2 = (bMaxX - targetPos.x) / dx;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    // Y slab
    if (Math.abs(dy) < 1e-6) {
      if (targetPos.y < bMinY || targetPos.y > bMaxY) continue;
    } else {
      let t1 = (bMinY - targetPos.y) / dy;
      let t2 = (bMaxY - targetPos.y) / dy;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    // Z slab
    if (Math.abs(dz) < 1e-6) {
      if (targetPos.z < bMinZ || targetPos.z > bMaxZ) continue;
    } else {
      let t1 = (bMinZ - targetPos.z) / dz;
      let t2 = (bMaxZ - targetPos.z) / dz;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }

    // Only pull in if the box genuinely blocks the view between hero and camera
    if (tmin > 0.08 && tmin < bestT) {
      bestT = tmin;
    }
  }

  if (bestT < 0.999) {
    const safeT = Math.max(0.28, bestT - 0.06);
    camPos.set(
      targetPos.x + dx * safeT,
      Math.max(0.24, targetPos.y + dy * safeT),
      targetPos.z + dz * safeT
    );
  }
}

// Glowing Blue Arched TINYVERSE Portal
const portalGroup = new THREE.Group();
portalGroup.position.set(-0.6, 1.65, -7.2);
const portalRingGold = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.18, 20, 48), new THREE.MeshStandardMaterial({ color: '#f5be3e', metalness: 0.9, roughness: 0.2 }));
portalGroup.add(portalRingGold);
const portalRingGlow = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.10, 16, 48), new THREE.MeshStandardMaterial({ color: '#42ccff', emissive: '#1ab6ff', emissiveIntensity: 2.2 }));
portalGroup.add(portalRingGlow);
const portalCore = new THREE.Mesh(new THREE.CircleGeometry(1.38, 48), new THREE.MeshBasicMaterial({ color: '#1faeff', transparent: true, opacity: 0.38, side: THREE.DoubleSide }));
portalGroup.add(portalCore);
roomGroup.add(portalGroup);

// Golden Collectible Energy Stars
const starPositions = [[-1.5, 1.0, 2.0], [1.6, 1.0, 4.2], [-3.8, 1.0, 5.2], [3.5, 1.0, -0.5], [-0.6, 1.0, -4.0]];
const stars = starPositions.map(([x, y, z]) => {
  const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshStandardMaterial({ color: '#ffdf5c', emissive: '#ffb81c', emissiveIntensity: 1.8, metalness: 0.8, roughness: 0.15 }));
  m.position.set(x, y, z); m.castShadow = true; roomGroup.add(m);
  return { mesh: m, collected: false };
});

/* =====================================================================
 * GLB LOADER (REAL HIGH-POLY ZENO + AUTO-RIG ANIMATION + DRAG & DROP)
 * ===================================================================== */
const gltfLoader = new GLTFLoader();
gltfLoader.setMeshoptDecoder(MeshoptDecoder);
const draco = new DRACOLoader();
draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
gltfLoader.setDRACOLoader(draco);

const playerRoot = new THREE.Group();
scene.add(playerRoot);

let currentModel = null;
let mixer = null;
let actions = {};
let activeAction = null;
let baseScale = 1;
let baseOffsetY = 0;
let isStaticModel = true;
let procUniforms = [];
let previewPose = 'idle';
const animBlend = { walk: 0, run: 0, jump: 0, wave: 0, phase: 0 };

function clearCurrentModel() {
  if (currentModel) { playerRoot.remove(currentModel); currentModel = null; }
  mixer = null; actions = {}; activeAction = null; baseOffsetY = 0; procUniforms = [];
}

// Exact measured T-Pose joint profiles for all 4 heroes
const CHAR_RIGS = {
  zeno:  { shY: 0.652, armZ: 0.525, hipZ: 0.550, shX: 0.165, elX: 0.285, armX0: 0.28, armX1: 0.35, armYLo: 0.565, armYLo1: 0.600, armYHi1: 0.695, armYHi: 0.730, bpZ0: -0.28, bpZ1: -0.06, outerX0: 0.36, outerX1: 0.46 },
  luna:  { shY: 0.683, armZ: 0.521, hipZ: 0.523, shX: 0.165, elX: 0.285, armX0: 0.28, armX1: 0.35, armYLo: 0.595, armYLo1: 0.630, armYHi1: 0.725, armYHi: 0.760, bpZ0: -0.28, bpZ1: -0.06, outerX0: 0.36, outerX1: 0.46 },
  bruno: { shY: 0.681, armZ: 0.569, hipZ: 0.640, shX: 0.210, elX: 0.320, armX0: 0.34, armX1: 0.42, armYLo: 0.585, armYLo1: 0.620, armYHi1: 0.740, armYHi: 0.775, bpZ0: -0.28, bpZ1: -0.04, outerX0: 0.46, outerX1: 0.54 },
  mika:  { shY: 0.690, armZ: 0.580, hipZ: 0.552, shX: 0.165, elX: 0.285, armX0: 0.30, armX1: 0.38, armYLo: 0.620, armYLo1: 0.655, armYHi1: 0.725, armYHi: 0.755, bpZ0: -0.26, bpZ1: -0.04, outerX0: 0.48, outerX1: 0.56 }
};

function attachProceduralAnimator(mat, localBox, rigId = 'zeno') {
  const rig = CHAR_RIGS[rigId] || CHAR_RIGS.zeno;
  const u = {
    uAnimTime: { value: 0 },
    uPhase: { value: 0 },
    uWalk: { value: 0 },
    uRun: { value: 0 },
    uJump: { value: 0 },
    uWave: { value: 0 },
    uBoxMin: { value: localBox.min.clone() },
    uBoxMax: { value: localBox.max.clone() },
    uRigA: { value: new THREE.Vector4(rig.shY, rig.armZ, rig.hipZ, rig.shX) },
    uRigB: { value: new THREE.Vector4(rig.elX, rig.armX0, rig.armX1, rig.outerX0) },
    uRigY: { value: new THREE.Vector4(rig.armYLo, rig.armYLo1, rig.armYHi1, rig.armYHi) },
    uRigZ: { value: new THREE.Vector4(rig.bpZ0, rig.bpZ1, rig.outerX1, 0) }
  };
  procUniforms.push(u);

  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uAnimTime, uPhase, uWalk, uRun, uJump, uWave;
        uniform vec3 uBoxMin, uBoxMax;
        uniform vec4 uRigA, uRigB, uRigY, uRigZ;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          vec3 _sz = max(uBoxMax - uBoxMin, vec3(0.001));
          vec3 _np = (transformed - uBoxMin) / _sz;
          float _nx = (_np.x - 0.5) * 2.0; // -1 right .. +1 left (character facing +Z)
          float _ny = _np.y;               // 0 boot soles .. 1 hair top
          float _nz = (_np.z - 0.5) * 2.0; // -1 back .. +1 front
          float _move = clamp(uWalk + uRun, 0.0, 1.0);

          // Per-character joint pivots measured directly from each T-Pose GLB
          float _ankleY = uBoxMin.y + _sz.y * 0.085;
          float _kneeY  = uBoxMin.y + _sz.y * 0.220;
          float _hipY   = uBoxMin.y + _sz.y * 0.355;
          float _hipZ   = uBoxMin.z + _sz.z * uRigA.z;

          // T-Pose horizontal arm pivots
          float _shY    = uBoxMin.y + _sz.y * uRigA.x;
          float _shX    = _sz.x * uRigA.w;
          float _elX    = _sz.x * uRigB.x;
          float _armZ   = uBoxMin.z + _sz.z * uRigA.y;

          // === T-POSE ARMS MASK (100% separated from torso, belt pouch, skirt, shorts & backpack) ===
          float _isOuter = smoothstep(uRigB.w, uRigZ.z, abs(_nx));
          float _armYMask = mix(smoothstep(uRigY.x, uRigY.y, _ny) * smoothstep(uRigY.w, uRigY.z, _ny), 1.0, _isOuter);
          float _armFront = mix(smoothstep(uRigZ.x, uRigZ.y, _nz), 1.0, _isOuter);
          float _armSideL = smoothstep(uRigB.y, uRigB.z, _nx) * _armYMask * _armFront;   // character LEFT (+X)
          float _armSideR = smoothstep(-uRigB.y, -uRigB.z, _nx) * _armYMask * _armFront; // character RIGHT (-X)

          // === LEG MASKS & 2-BONE FK (Ankle -> Knee -> Hip) ===
          float _isLeg = smoothstep(0.365, 0.295, _ny);
          float _sideL = smoothstep(-0.02, 0.06, _nx); // +X character LEFT leg
          float _sideR = 1.0 - _sideL;                 // -X character RIGHT leg

          float _phL = uPhase;
          float _phR = uPhase + 3.14159265;
          float _phLeg = mix(_phR, _phL, _sideL);

          // Asymmetric gait wave (faster forward swing, grounded push-off)
          float _hipWave = sin(_phLeg) + 0.14 * sin(2.0 * _phLeg - 0.35);
          float _hipAmp = mix(0.48, 0.90, uRun);
          float _hipAng = -_hipWave * _hipAmp * _move - uJump * 0.52;

          // DOUBLE KNEE BEND:
          // 1) Swing-phase backward kick (peaks after toe-off)
          // 2) Stance-phase shock absorption (subtle bend catching body weight at heel-strike)
          float _kSwing  = pow(max(0.0, sin(_phLeg - 1.05)), 1.35) * mix(0.90, 1.56, uRun);
          float _kStance = pow(max(0.0, sin(_phLeg + 0.95)), 2.20) * mix(0.20, 0.36, uRun);
          float _kneeAng = (_kSwing + _kStance) * _move + uJump * 1.12;

          // True heel-strike -> flat -> toe-off ankle roll
          float _heelToe = -0.26 * max(0.0, sin(_phLeg + 0.50)) + 0.24 * max(0.0, -sin(_phLeg + 0.50));
          float _ankleAng = _heelToe * mix(0.80, 1.30, uRun) * _move + uJump * 0.30;

          // 1) Ankle pitch
          float _ankleMask = smoothstep(0.11, 0.05, _ny) * _isLeg;
          if (_ankleMask > 0.001) {
            float _a = _ankleAng * _ankleMask;
            float _dy = transformed.y - _ankleY;
            float _dz = transformed.z - _hipZ;
            float _ca = cos(_a), _sa = sin(_a);
            transformed.y = _ankleY + (_dy * _ca - _dz * _sa);
            transformed.z = _hipZ   + (_dy * _sa + _dz * _ca);
          }

          // 2) Knee bend (double-beat, strictly backward)
          float _kneeMask = smoothstep(0.250, 0.180, _ny) * _isLeg;
          if (_kneeMask > 0.001) {
            float _a = _kneeAng * _kneeMask;
            float _dy = transformed.y - _kneeY;
            float _dz = transformed.z - _hipZ;
            float _ca = cos(_a), _sa = sin(_a);
            transformed.y = _kneeY + (_dy * _ca - _dz * _sa);
            transformed.z = _hipZ  + (_dy * _sa + _dz * _ca);
          }

          // 3) Hip swing
          if (_isLeg > 0.001) {
            float _a = _hipAng * _isLeg;
            float _dy = transformed.y - _hipY;
            float _dz = transformed.z - _hipZ;
            float _ca = cos(_a), _sa = sin(_a);
            transformed.y = _hipY + (_dy * _ca - _dz * _sa);
            transformed.z = _hipZ + (_dy * _sa + _dz * _ca);
          }

          // === FULL-BODY T-POSE ARMS 2-BONE FK (Dynamic Elbow Pump + Phase-Lagged Swing) ===
          float _breath = sin(uAnimTime * 2.4) * (1.0 - _move * 0.45);
          float _armBounce = sin(2.0 * uPhase - 0.6) * mix(0.03, 0.07, uRun) * _move;
          // Natural relaxed arm drop from horizontal T-pose (~68° down, spread slightly out for Jump)
          float _baseDrop = 1.18 - uJump * 0.62 - _breath * 0.03 - _armBounce;
          float _elMaskL = smoothstep(0.50, 0.62, _nx);
          float _elMaskR = smoothstep(-0.50, -0.62, _nx);
          float _phArmL = _phL - 0.20; // slight organic lag behind hip drive
          float _phArmR = _phR - 0.20;
          float _ePumpL = 0.5 + 0.5 * sin(_phArmL - 0.35);
          float _ePumpR = 0.5 + 0.5 * sin(_phArmR - 0.35);

          // LEFT ARM (+X, viewer's right)
          if (_armSideL > 0.001) {
            vec3 _pL = transformed;

            // 1) Dynamic elbow bend forward (+Z) around Y axis (tightens driving forward, opens back)
            float _eFwdL = uWalk * (0.22 + 0.24 * _ePumpL) + uRun * (0.94 + 0.44 * _ePumpL) + uJump * 0.48 + (1.0 - _move) * (1.0 - uJump) * 0.14;
            if (_elMaskL > 0.001 && _eFwdL > 0.001) {
              float _dx = _pL.x - _elX, _dz = _pL.z - _armZ;
              float _ce = cos(_eFwdL), _se = sin(_eFwdL);
              vec3 _pE = vec3(_elX + (_dx * _ce - _dz * _se), _pL.y, _armZ + (_dx * _se + _dz * _ce));
              _pL = mix(_pL, _pE, _elMaskL);
            }

            // 2) Drop horizontal T-Pose arm down around Z axis
            float _dropL = -_baseDrop;
            {
              float _dx = _pL.x - _shX, _dy = _pL.y - _shY;
              float _cd = cos(_dropL), _sd = sin(_dropL);
              _pL.x = _shX + (_dx * _cd - _dy * _sd);
              _pL.y = _shY + (_dx * _sd + _dy * _cd);
            }

            // 3) Phase-lagged shoulder swing around X axis (opposite left leg)
            float _sAngL = -sin(_phArmL) * mix(0.48, 0.92, uRun) * _move - uJump * 0.35;
            if (abs(_sAngL) > 0.001) {
              float _dy = _pL.y - _shY, _dz = _pL.z - _armZ;
              float _cs = cos(_sAngL), _ss = sin(_sAngL);
              _pL.y = _shY  + (_dy * _cs - _dz * _ss);
              _pL.z = _armZ + (_dy * _ss + _dz * _cs);
            }

            transformed = mix(transformed, _pL, _armSideL);
          }

          // RIGHT ARM (-X, viewer's left) + Cheerful Elbow-Pivoted Wave!
          if (_armSideR > 0.001) {
            vec3 _pR = transformed;

            // 1a) Dynamic elbow bend forward (+Z) during Walk / Run / Jump / Idle
            float _eFwdR = -(uWalk * (0.22 + 0.24 * _ePumpR) + uRun * (0.94 + 0.44 * _ePumpR) + uJump * 0.48 + (1.0 - _move) * (1.0 - uJump) * 0.14) * (1.0 - uWave);
            if (_elMaskR > 0.001 && abs(_eFwdR) > 0.001) {
              float _dx = _pR.x - (-_elX), _dz = _pR.z - _armZ;
              float _ce = cos(_eFwdR), _se = sin(_eFwdR);
              vec3 _pE = vec3(-_elX + (_dx * _ce - _dz * _se), _pR.y, _armZ + (_dx * _se + _dz * _ce));
              _pR = mix(_pR, _pE, _elMaskR);
            }

            // 1b) Elbow bend UP (+Y) for friendly Wave!
            if (_elMaskR > 0.001 && uWave > 0.001) {
              float _eWave = -(1.32 + sin(uAnimTime * 7.8) * 0.30);
              float _dx = _pR.x - (-_elX), _dy = _pR.y - _shY;
              float _cw = cos(_eWave), _sw = sin(_eWave);
              vec3 _pW = vec3(-_elX + (_dx * _cw - _dy * _sw), _shY + (_dx * _sw + _dy * _cw), _pR.z);
              _pR = mix(_pR, _pW, _elMaskR * uWave);
            }

            // 2) Drop horizontal T-Pose arm down around Z (kept raised on Wave!)
            float _dropR = mix(_baseDrop, 0.18 + sin(uAnimTime * 3.9) * 0.06, uWave);
            {
              float _dx = _pR.x - (-_shX), _dy = _pR.y - _shY;
              float _cd = cos(_dropR), _sd = sin(_dropR);
              _pR.x = -_shX + (_dx * _cd - _dy * _sd);
              _pR.y = _shY  + (_dx * _sd + _dy * _cd);
            }

            // 3) Phase-lagged shoulder swing around X axis (opposite right leg)
            float _sAngR = (-sin(_phArmR) * mix(0.48, 0.92, uRun) * _move - uJump * 0.35) * (1.0 - uWave) - 0.15 * uWave;
            if (abs(_sAngR) > 0.001) {
              float _dy = _pR.y - _shY, _dz = _pR.z - _armZ;
              float _cs = cos(_sAngR), _ss = sin(_sAngR);
              _pR.y = _shY  + (_dy * _cs - _dz * _ss);
              _pR.z = _armZ + (_dy * _ss + _dz * _cs);
            }

            transformed = mix(transformed, _pR, _armSideR);
          }

          // === PELVIC SWAY, COUNTER-ROTATION, BREATHING, HEAD STABILIZATION & LEAN ===
          float _chestW = smoothstep(0.38, 0.52, _ny) * smoothstep(0.76, 0.58, _ny);
          transformed.xz += vec2(_nx, _nz) * _sz.xz * 0.008 * _breath * _chestW;

          // Subtle lateral weight shift over the supporting leg
          float _sway = sin(_phL) * _sz.x * mix(0.015, 0.024, uRun) * _move * smoothstep(0.18, 0.55, _ny);
          transformed.x += _sway;

          // Slight hip-drop tilt (Z-roll) toward the swinging leg
          float _roll = sin(_phL) * mix(0.025, 0.045, uRun) * _move * smoothstep(0.28, 0.72, _ny);
          {
            float _px = transformed.x, _py = transformed.y - _hipY;
            float _cr = cos(_roll), _sr = sin(_roll);
            transformed.x = _px * _cr - _py * _sr;
            transformed.y = _hipY + (_px * _sr + _py * _cr);
          }

          // Friendly head nod during Wave + gentle pitch stabilization while running
          float _headW = smoothstep(0.73, 0.85, _ny);
          if (uWave > 0.001 || _move > 0.001) {
            float _nod = sin(uAnimTime * 3.8) * 0.07 * uWave * _headW
                       - (uWalk * 0.02 + uRun * 0.07) * _headW
                       + sin(2.0 * _phL - 0.5) * mix(0.015, 0.032, uRun) * _move * _headW;
            float _hy = uBoxMin.y + _sz.y * 0.74;
            float _dyh = transformed.y - _hy, _dzh = transformed.z;
            float _ch = cos(_nod), _sh = sin(_nod);
            transformed.y = _hy + (_dyh * _ch - _dzh * _sh);
            transformed.z = _dyh * _sh + _dzh * _ch;
          }

          // Strong hip-vs-shoulder counter-rotation + head counter-stabilization
          float _pelvisTwist   =  sin(_phL) * mix(0.045, 0.095, uRun) * _move * smoothstep(0.22, 0.38, _ny) * smoothstep(0.56, 0.42, _ny);
          float _shoulderTwist = -sin(_phL - 0.14) * mix(0.085, 0.175, uRun) * _move * smoothstep(0.42, 0.68, _ny);
          float _headStab      =  sin(_phL - 0.22) * mix(0.055, 0.110, uRun) * _move * _headW;
          float _twist = _pelvisTwist + _shoulderTwist + _headStab
                       + sin(uAnimTime * 1.1) * 0.035 * (1.0 - _move) * smoothstep(0.76, 0.92, _ny)
                       + uWave * (0.08 + sin(uAnimTime * 3.2) * 0.04) * smoothstep(0.68, 0.90, _ny);
          float _ct = cos(_twist), _st = sin(_twist);
          transformed.xz = vec2(transformed.x * _ct - transformed.z * _st, transformed.x * _st + transformed.z * _ct);

          // Athletic forward lean (deeper during sprint)
          float _lean = (uWalk * 0.075 + uRun * 0.22) * smoothstep(0.32, 0.88, _ny);
          transformed.z += _lean * max(0.0, transformed.y - _hipY) * 0.54;
        }`
      );
  };
  mat.customProgramCacheKey = () => 'tinyverse_tpose_fk_v4';
  mat.needsUpdate = true;
}

function playClip(name, fade = 0.22) {
  const next = actions[name] || actions.idle || Object.values(actions)[0];
  if (!next || next === activeAction) return;
  next.reset().setEffectiveWeight(1).play();
  if (activeAction) {
    activeAction.crossFadeTo(next, fade, true);
  }
  activeAction = next;
}

function attachLoadedGLTF(gltf, label, rigId = 'zeno') {
  clearCurrentModel();
  const root = gltf.scene;
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const targetHeight = 1.9;
  const s = targetHeight / Math.max(0.001, size.y);
  baseScale = s;
  baseOffsetY = -box.min.y * s;
  root.scale.setScalar(s);
  root.position.set(-center.x * s, baseOffsetY, -center.z * s);

  const hasRig = gltf.animations && gltf.animations.length > 0;
  let riggedRoot = null;
  let rigClips = null;

  if (hasRig) {
    root.traverse(obj => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material) {
          obj.material.envMapIntensity = 0.85;
          if (obj.material.map) obj.material.map.anisotropy = 8;
        }
      }
    });
  } else {
    // Convert static T-Pose mesh into a real 17-bone THREE.SkinnedMesh!
    let firstMesh = null;
    root.traverse(obj => { if (obj.isMesh && !firstMesh) firstMesh = obj; });
    if (firstMesh && firstMesh.geometry) {
      if (firstMesh.material) {
        firstMesh.material.envMapIntensity = 0.85;
        if (firstMesh.material.map) firstMesh.material.map.anisotropy = 8;
      }
      const rigged = buildAutoRiggedSkinnedMesh(firstMesh, rigId);
      const wrap = new THREE.Group();
      wrap.add(rigged.skinnedMesh);
      wrap.scale.setScalar(s);
      wrap.position.set(-center.x * s, baseOffsetY, -center.z * s);
      riggedRoot = wrap;
      rigClips = createMoCapStyleClips(rigged.hipsRestPos, rigged.height);
      currentRightHandBone = rigged.bones[10]; // RightHand bone!
    }
  }

  const targetRoot = riggedRoot || root;
  playerRoot.add(targetRoot);
  currentModel = targetRoot;
  attachWeaponToHero();

  if (hasRig) {
    isStaticModel = false;
    mixer = new THREE.AnimationMixer(targetRoot);
    gltf.animations.forEach(clip => { actions[clip.name.toLowerCase()] = mixer.clipAction(clip); });
    playClip(previewPose, 0.01);
    document.getElementById('model-status').textContent = `${label} • MoCap Rig (${gltf.animations.length} klip)`;
  } else if (rigClips) {
    isStaticModel = false;
    mixer = new THREE.AnimationMixer(targetRoot);
    for (const [k, clip] of Object.entries(rigClips)) {
      actions[k] = mixer.clipAction(clip);
    }
    playClip(previewPose, 0.01);
    document.getElementById('model-status').textContent = `${label} • 17-Bone SkinnedMesh (7 klip)`;
  } else {
    isStaticModel = true;
    document.getElementById('model-status').textContent = `${label} • Static Mesh`;
  }

  const ov = document.getElementById('loading-overlay');
  ov.classList.add('done');
}

function loadCharacterURL(url, label, rigId = 'zeno') {
  document.getElementById('model-status').textContent = `Memuat ${label}...`;
  gltfLoader.load(
    url,
    gltf => attachLoadedGLTF(gltf, label, rigId),
    xhr => {
      if (xhr.total) document.getElementById('loading-text').textContent = `Memuat ${label}... ${Math.round(xhr.loaded / xhr.total * 100)}%`;
    },
    err => {
      console.warn('GLB load failed:', url, err);
      document.getElementById('model-status').textContent = `${label} belum di-upload — drag & drop .glb ke layar!`;
      document.getElementById('loading-overlay').classList.add('done');
    }
  );
}

// Drag & Drop any local .glb file!
const dropHint = document.getElementById('drop-hint');
window.addEventListener('dragover', e => { e.preventDefault(); dropHint.classList.add('show'); });
window.addEventListener('dragleave', e => { if (e.target === document.body || e.target === dropHint) dropHint.classList.remove('show'); });
window.addEventListener('drop', e => {
  e.preventDefault(); dropHint.classList.remove('show');
  const file = e.dataTransfer?.files?.[0];
  if (!file || !file.name.toLowerCase().endsWith('.glb')) return;
  const objUrl = URL.createObjectURL(file);
  loadCharacterURL(objUrl, file.name);
});

/* =====================================================================
 * MODES, CONTROLS, GAMEPAD & UI
 * ===================================================================== */
let mode = 'studio'; // 'studio' | 'play'
let autoSpin = false;
let bloomEnabled = true;
const keys = new Set();
window.addEventListener('keydown', e => keys.add(e.code));
window.addEventListener('keyup', e => keys.delete(e.code));

let playerPos = new THREE.Vector3(0, 0, 5.5);
let playerVelY = 0, grounded = true, playerYaw = Math.PI, collectedCount = 0;

function setMode(m) {
  mode = m;
  document.getElementById('mode-studio').classList.toggle('active', m === 'studio');
  document.getElementById('mode-play').classList.toggle('active', m === 'play');
  document.getElementById('hud-quest').classList.toggle('show', m === 'play');
  studioGroup.visible = (m === 'studio');
  roomGroup.visible = (m === 'play');
  if (m === 'studio') {
    playerRoot.scale.setScalar(1.0);
    playerRoot.position.set(0, 0, 0); playerRoot.rotation.set(0, 0, 0);
    camera.position.set(0.35, 1.45, 3.6); controls.target.set(0, 0.95, 0);
  } else {
    playerRoot.scale.setScalar(PLAY_SCALE);
    playerPos.set(0, 0, 2.2); playerYaw = Math.PI; playerRoot.position.copy(playerPos);
    camera.position.set(0.35, 1.35, 4.35); controls.target.set(0, 0.52, 2.2);
    stars.forEach(s => { s.mesh.scale.setScalar(0.45); s.baseY = 0.45; });
    if (startMusic()) {
      const mb = document.getElementById('btn-music');
      if (mb) { mb.classList.add('active'); mb.textContent = '🎵 Musik ON'; }
    }
  }
  controls.update();
}

document.getElementById('mode-studio').onclick = () => setMode('studio');
document.getElementById('mode-play').onclick = () => setMode('play');

document.querySelectorAll('#char-bar button').forEach(b => {
  b.onclick = () => {
    document.querySelectorAll('#char-bar button').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    const id = b.dataset.char;
    loadCharacterURL(`./assets/models/${id}.glb`, id.toUpperCase(), id);
  };
});

document.querySelectorAll('#pose-bar button').forEach(b => {
  b.onclick = () => {
    document.querySelectorAll('#pose-bar button').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    previewPose = b.dataset.pose;
    playClip(previewPose, 0.22);
    if (mode !== 'studio') setMode('studio');
  };
});

document.querySelectorAll('[data-cam]').forEach(b => {
  b.onclick = () => {
    document.querySelectorAll('[data-cam]').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    if (mode !== 'studio') setMode('studio');
    autoSpin = false; document.getElementById('btn-spin').classList.remove('active');
    const c = b.dataset.cam;
    if (c === 'front') { camera.position.set(0.2, 1.32, 3.6); controls.target.set(0, 0.95, 0); }
    if (c === 'side')  { camera.position.set(4.05, 1.18, 0.25); controls.target.set(0, 0.90, 0); }
    if (c === 'face')  { camera.position.set(0.08, 1.54, 1.72); controls.target.set(0, 1.46, 0); }
    if (c === 'back')  { camera.position.set(-0.2, 1.32, -3.6); controls.target.set(0, 0.95, 0); }
    controls.update();
  };
});
document.getElementById('btn-spin').onclick = e => { autoSpin = !autoSpin; e.target.classList.toggle('active', autoSpin); };

document.querySelectorAll('[data-tod]').forEach(b => {
  b.onclick = () => {
    document.querySelectorAll('[data-tod]').forEach(x => x.classList.remove('active'));
    b.classList.add('active');
    const p = TOD[b.dataset.tod];
    scene.background.set(p.bg); scene.fog.color.set(p.fog);
    sunLight.color.set(p.sun); sunLight.intensity = p.sunI;
    hemiLight.color.set(p.hemiSky); hemiLight.groundColor.set(p.hemiGnd);
    winGlassMat.color.set(p.win); volMat.color.set(p.win); volMat.opacity = p.vol;
    renderer.toneMappingExposure = p.exp;
  };
});

document.getElementById('btn-bloom').onclick = e => {
  bloomEnabled = !bloomEnabled;
  e.target.classList.toggle('active', bloomEnabled);
  bloomPass.enabled = bloomEnabled;
};

document.getElementById('btn-music').onclick = e => {
  const on = toggleMusic();
  e.target.classList.toggle('active', on);
  e.target.textContent = on ? '🎵 Musik ON' : '🎵 Musik';
};

function pollGamepad() {
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  const gp = gps.find(Boolean);
  document.getElementById('gp-status').textContent = gp ? `🎮 ${gp.id.slice(0, 20)}` : '🎮 Gamepad: -';
  if (!gp) return { mx: 0, mz: 0, jump: false, sprint: false, attack: false };
  const dz = v => Math.abs(v) < 0.16 ? 0 : v;
  return {
    mx: dz(gp.axes[0] || 0),
    mz: dz(gp.axes[1] || 0),
    jump: !!(gp.buttons[0]?.pressed),
    sprint: !!(gp.buttons[1]?.pressed || gp.buttons[5]?.pressed),
    attack: !!(gp.buttons[2]?.pressed)
  };
}

window.addEventListener('resize', () => {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h; camera.updateProjectionMatrix();
  renderer.setSize(w, h); composer.setSize(w, h);
});

const clock = new THREE.Clock();
let t = 0;

function updateProceduralUniforms(dt, targetWalk, targetRun, targetJump, targetWave) {
  const lerpK = Math.min(1, dt * 8.5);
  animBlend.walk += (targetWalk - animBlend.walk) * lerpK;
  animBlend.run  += (targetRun  - animBlend.run)  * lerpK;
  animBlend.jump += (targetJump - animBlend.jump) * lerpK;
  animBlend.wave += (targetWave - animBlend.wave) * lerpK;
  const speed = 7.2 * animBlend.walk + 11.8 * animBlend.run;
  animBlend.phase += dt * speed;
  for (const u of procUniforms) {
    u.uAnimTime.value = t;
    u.uPhase.value = animBlend.phase;
    u.uWalk.value = animBlend.walk;
    u.uRun.value = animBlend.run;
    u.uJump.value = animBlend.jump;
    u.uWave.value = animBlend.wave;
  }
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  t += dt;

  if (mixer) mixer.update(dt);
  const gp = pollGamepad();

  if (mode === 'studio') {
    if (autoSpin) playerRoot.rotation.y += dt * 0.55;
    const tw = previewPose === 'walk' ? 1 : 0;
    const tr = previewPose === 'run'  ? 1 : 0;
    const tj = previewPose === 'jump' ? 1 : 0;
    const tv = previewPose === 'wave' ? 1 : 0;
    updateProceduralUniforms(dt, tw, tr, tj, tv);
    if (currentModel && isStaticModel) {
      // Double-beat weight curve: dips at heel-strike impact, rises at passing/flight
      const wWave = 0.5 - 0.5 * Math.cos(2.0 * animBlend.phase - 0.55);
      const moveAmt = Math.min(1, animBlend.walk + animBlend.run);
      const moveBob = wWave * (animBlend.run * 0.16 + animBlend.walk * 0.085);
      const bob = (tw || tr || moveAmt > 0.05) ? moveBob
                : tj ? (0.14 + Math.abs(Math.sin(t * 4.0)) * 0.14)
                : Math.sin(t * 2.4) * 0.014;
      currentModel.position.y = baseOffsetY + bob;
      // Subtle squash & stretch on running impact/flight
      const sq = animBlend.run * (wWave - 0.5) * 0.045;
      currentModel.scale.set(baseScale * (1 - sq * 0.5), baseScale * (1 + sq), baseScale * (1 - sq * 0.5));
    }
  } else {
    let ix = gp.mx, iz = gp.mz;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iz -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iz += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    const mag = Math.hypot(ix, iz);
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || gp.sprint;
    const speed = sprint ? 4.0 : 2.2;

    const prevY = playerPos.y;
    if (mag > 0.05) {
      ix /= Math.max(1, mag); iz /= Math.max(1, mag);
      playerPos.x += ix * speed * dt;
      playerPos.z += iz * speed * dt;
      const targetYaw = Math.atan2(ix, iz);
      let diff = targetYaw - playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      playerYaw += diff * Math.min(1, 12 * dt);
    }
    const { floorY: groundY, climbTarget } = resolveRoomCollision(playerPos, prevY);
    const wantClimb = (keys.has('KeyE') || keys.has('Space') || gp.jump) && !!climbTarget;
    const wantAttack = (keys.has('KeyF') || gp.attack) && !wantClimb;

    if (wantClimb) {
      // Smooth wall-climb up any giant furniture face!
      playerPos.y += 3.4 * dt;
      playerVelY = 0;
      grounded = false;
      playerYaw = Math.atan2(climbTarget.nx, climbTarget.nz);
      playClimbSfx();
      // Auto-mantle neatly onto the top once tiny hands reach the lip!
      if (playerPos.y >= climbTarget.topY - 0.18) {
        playerPos.y = climbTarget.topY;
        playerPos.x += climbTarget.nx * (PLAYER_RADIUS + 0.18);
        playerPos.z += climbTarget.nz * (PLAYER_RADIUS + 0.18);
        grounded = true;
      }
    } else {
      if ((keys.has('Space') || gp.jump) && grounded) {
        playerVelY = 6.2;
        grounded = false;
        playJumpSfx();
      }
      playerVelY -= 18.5 * dt;
      playerPos.y += playerVelY * dt;
      if (playerPos.y <= groundY) {
        playerPos.y = groundY;
        playerVelY = 0;
        grounded = true;
      } else {
        grounded = false;
      }
    }

    if (wantAttack) {
      triggerPlayerAttackPower();
    }

    const isMoving = mag > 0.05 && grounded;
    const playState = wantClimb ? 'climb' : (wantAttack ? 'attack' : (!grounded ? 'jump' : (isMoving ? (sprint ? 'run' : 'walk') : 'idle')));
    if (mixer) playClip(playState, wantClimb || wantAttack ? 0.12 : 0.18);
    updateProceduralUniforms(dt, isMoving && !sprint ? 1 : 0, (isMoving && sprint) || wantClimb ? 1 : 0, !grounded && !wantClimb ? 1 : 0, 0);

    playerRoot.position.copy(playerPos);
    playerRoot.rotation.y = playerYaw;
    if (currentModel && isStaticModel) {
      const wWave = 0.5 - 0.5 * Math.cos(2.0 * animBlend.phase - 0.55);
      const bob = isMoving ? wWave * (sprint ? 0.16 : 0.085) : Math.sin(t * 2.4) * 0.014;
      currentModel.position.y = baseOffsetY + bob;
      const sq = animBlend.run * (wWave - 0.5) * 0.045;
      currentModel.scale.set(baseScale * (1 - sq * 0.5), baseScale * (1 + sq), baseScale * (1 - sq * 0.5));
    }

    // Collect stars
    stars.forEach(s => {
      if (s.collected) return;
      s.mesh.rotation.y += dt * 2.0;
      s.mesh.position.y = (s.baseY ?? 0.45) + Math.sin(t * 3 + s.mesh.position.x) * 0.10;
      if (s.mesh.position.distanceTo(playerPos.clone().add(new THREE.Vector3(0, 0.30, 0))) < 0.85) {
        s.collected = true; s.mesh.visible = false; collectedCount++;
        playStarSfx();
        document.getElementById('hud-stars').textContent = `⭐ Bintang Energi: ${collectedCount} / ${stars.length}`;
        if (collectedCount >= stars.length) document.getElementById('hud-portal').textContent = '🌀 Portal: TERBUKA!';
      }
    });

    updateCombatAndEnemy(dt);

    // Smooth low-angle chase camera follow target (makes furniture tower overhead!)
    controls.target.lerp(new THREE.Vector3(playerPos.x, playerPos.y + 0.42, playerPos.z), 0.12);
  }

  portalRingGlow.rotation.z += dt * 1.4;
  controls.update();
  if (mode === 'play') {
    resolveCameraCollision(camera.position, controls.target);
  }
  composer.render();
}

function loadCustomRoom() {
  gltfLoader.load(
    './assets/models/kamar.glb',
    gltf => {
      const room = gltf.scene;
      // Compute raw bounds and scale so room height = 12.5 (tiny explorer = 1.9!)
      const rawBox = new THREE.Box3().setFromObject(room);
      const rawSize = rawBox.getSize(new THREE.Vector3());
      const rawCenter = rawBox.getCenter(new THREE.Vector3());
      const s = 12.5 / Math.max(0.001, rawSize.y);
      room.scale.setScalar(s);
      room.position.set(-rawCenter.x * s, -rawBox.min.y * s, -rawCenter.z * s);
      room.updateMatrixWorld(true);

      // Align TOP surface of tiled floor slab (not bottom!) to y = 0.00
      const preBox = new THREE.Box3().setFromObject(room);
      const prw = preBox.max.x - preBox.min.x;
      const prd = preBox.max.z - preBox.min.z;
      let floorTopY = 0;
      room.traverse(obj => {
        if (!obj.isMesh) return;
        const b = new THREE.Box3().setFromObject(obj);
        const bw = b.max.x - b.min.x;
        const bh = b.max.y - b.min.y;
        const bd = b.max.z - b.min.z;
        if (bw > prw * 0.45 && bd > prd * 0.45 && bh < 2.2 && b.max.y < 3.5) {
          if (b.max.y > floorTopY) floorTopY = b.max.y;
        }
      });
      if (floorTopY > 0.01) {
        room.position.y -= floorTopY;
        room.updateMatrixWorld(true);
      }

      // Update room inner bounds
      const worldBox = new THREE.Box3().setFromObject(room);
      roomBounds = {
        minX: worldBox.min.x + 0.4,
        maxX: worldBox.max.x - 0.4,
        minZ: worldBox.min.z + 0.4,
        maxZ: worldBox.max.z - 0.4
      };
      const rw = worldBox.max.x - worldBox.min.x;
      const rd = worldBox.max.z - worldBox.min.z;

      // Auto-generate solid & climbable 3D AABB colliders for every furniture mesh
      const built = [];
      const matCache = new Map();
      room.traverse(obj => {
        if (!obj.isMesh) return;
        const b = new THREE.Box3().setFromObject(obj);
        const bw = b.max.x - b.min.x;
        const bh = b.max.y - b.min.y;
        const bd = b.max.z - b.min.z;

        obj.castShadow = false;
        obj.receiveShadow = !isSoftwareGL && (bw > 1.2 || bd > 1.2);
        obj.frustumCulled = true;
        if (obj.material) {
          const toFast = m => {
            if (!m) return m;
            try {
              if (isSoftwareGL && m.isMeshStandardMaterial) {
                if (!matCache.has(m.uuid)) {
                  matCache.set(m.uuid, new THREE.MeshLambertMaterial({
                    color: m.color ? m.color.clone() : new THREE.Color(0xffffff),
                    map: m.map || null,
                    side: m.side ?? THREE.FrontSide,
                    transparent: !!m.transparent,
                    opacity: typeof m.opacity === 'number' ? m.opacity : 1
                  }));
                }
                return matCache.get(m.uuid);
              }
              m.envMapIntensity = 0.72;
              if (m.map) m.map.anisotropy = 4;
            } catch (e) {
              console.warn('mat convert skip:', e);
            }
            return m;
          };
          obj.material = Array.isArray(obj.material) ? obj.material.map(toFast) : toFast(obj.material);
        }
        // Skip thin floor/ceiling slabs and tiny decorative specks
        if (bh < 0.22 && (bw > rw * 0.6 || bd > rd * 0.6)) return;
        if (bw < 0.25 && bh < 0.25 && bd < 0.25) return;
        if (bw > rw * 0.88 && bd > rd * 0.88) return; // enclosing outer room shell
        if (b.min.y > 10.5) return; // ceiling lights/fixtures
        built.push({
          name: obj.name || 'furnitur',
          minX: b.min.x, maxX: b.max.x,
          minZ: b.min.z, maxZ: b.max.z,
          minY: Math.max(0, b.min.y),
          topY: b.max.y
        });
      });

      customRoomGroup.add(room);
      // Hide placeholder ONLY after custom room succeeded!
      const keep = new Set([customRoomGroup, enemyGroup, powerWaveGroup, portalGroup, ...stars.map(st => st.mesh)]);
      roomGroup.children.forEach(ch => { if (!keep.has(ch)) ch.visible = false; });

      if (built.length > 0) activeColliders = built;
      const qt = document.querySelector('.hud-quest-title');
      if (qt) qt.textContent = `Kamar 3D • ${built.length} Objek Manjat`;
      console.log(`[TINYVERSE] kamar.glb loaded! Scale=${s.toFixed(4)} | bounds=${rw.toFixed(1)}x${rd.toFixed(1)} | colliders=${built.length}`);
    },
    undefined,
    err => {
      console.warn('kamar.glb load failed, keeping fallback bedroom:', err);
      const qt = document.querySelector('.hud-quest-title');
      if (qt) qt.textContent = `Kamar Err: ${String(err?.message || err).slice(0, 24)}`;
    }
  );
}

/* =====================================================================
 * WEAPONS WITH POWERS (TOOLS = ELECTRIC STUN, AXE = FLAME CLEAVE)
 * + ENEMY TOY SAMURAI AI (PATROL / CHASE / ATTACK / HURT / RESPAWN)
 * ===================================================================== */
const weaponTemplates = { tools: null, axe: null };
let activeWeapon = 'tools';
let currentRightHandBone = null;
let currentWeaponMesh = null;
let attackCooldown = 0;

const powerWaveGroup = new THREE.Group();
roomGroup.add(powerWaveGroup);
const powerWaves = [];

function spawnPowerWave(origin, colorHex, maxRadius = 1.4) {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false
  });
  const mesh = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.34, 32), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(origin.x, origin.y + 0.22, origin.z);
  powerWaveGroup.add(mesh);
  powerWaves.push({ mesh, age: 0, maxAge: 0.38, maxRadius });
}

function attachWeaponToHero() {
  if (currentWeaponMesh && currentWeaponMesh.parent) {
    currentWeaponMesh.parent.remove(currentWeaponMesh);
    currentWeaponMesh = null;
  }
  if (!currentRightHandBone || activeWeapon === 'none') return;
  const tpl = weaponTemplates[activeWeapon];
  if (!tpl) return;
  const clone = tpl.clone(true);
  currentRightHandBone.add(clone);
  currentWeaponMesh = clone;
}

function setWeapon(w) {
  activeWeapon = w;
  document.querySelectorAll('#weapon-bar button').forEach(b => {
    b.classList.toggle('active', b.dataset.weapon === w);
  });
  attachWeaponToHero();
}

document.querySelectorAll('#weapon-bar button').forEach(b => {
  b.onclick = () => setWeapon(b.dataset.weapon);
});
window.addEventListener('keydown', e => {
  if (e.code === 'Digit1') setWeapon('tools');
  if (e.code === 'Digit2') setWeapon('axe');
  if (e.code === 'Digit3') setWeapon('none');
});

function loadWeaponGLB(url, key, targetLen, emissiveHex, rotEuler) {
  gltfLoader.load(url, gltf => {
    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root);
    const sz = box.getSize(new THREE.Vector3());
    const ctr = box.getCenter(new THREE.Vector3());
    const maxDim = Math.max(sz.x, sz.y, sz.z, 0.001);
    const sc = targetLen / maxDim;
    const wrap = new THREE.Group();
    root.scale.setScalar(sc);
    root.position.set(-ctr.x * sc, -ctr.y * sc, -ctr.z * sc + targetLen * 0.28);
    root.traverse(o => {
      if (o.isMesh && o.material) {
        const m = o.material.clone();
        m.emissive = new THREE.Color(emissiveHex);
        m.emissiveIntensity = 0.55;
        m.envMapIntensity = 1.1;
        o.material = m;
        o.castShadow = true;
      }
    });
    wrap.add(root);
    wrap.rotation.set(rotEuler[0], rotEuler[1], rotEuler[2]);
    weaponTemplates[key] = wrap;
    if (activeWeapon === key) attachWeaponToHero();
  }, undefined, err => console.warn('weapon load skip:', key, err));
}

// === ENEMY TOY SAMURAI ===
const enemyGroup = new THREE.Group();
roomGroup.add(enemyGroup);
const enemy = {
  root: null,
  mixer: null,
  actions: {},
  activeAction: null,
  pos: new THREE.Vector3(0.95, 0, 0.55),
  yaw: 0,
  hp: 100,
  maxHp: 100,
  stunTimer: 0,
  hurtFlash: 0,
  respawnTimer: 0,
  patrolAng: 0,
  mat: null,
  alive: true
};

function playEnemyClip(name, fade = 0.16) {
  const next = enemy.actions[name] || enemy.actions.idle;
  if (!next || next === enemy.activeAction) return;
  next.reset().setEffectiveWeight(1).play();
  if (enemy.activeAction) enemy.activeAction.crossFadeTo(next, fade, true);
  enemy.activeAction = next;
}

function updateEnemyHud() {
  const el = document.getElementById('hud-enemy');
  if (!el) return;
  if (!enemy.alive) {
    el.textContent = `⚔️ Samurai: Kalah! (${Math.ceil(enemy.respawnTimer)}d)`;
  } else {
    el.textContent = `⚔️ Samurai: ${enemy.hp} / ${enemy.maxHp}`;
  }
}

function loadEnemySamurai() {
  gltfLoader.load('./assets/models/samurai.glb', gltf => {
    const root = gltf.scene;
    const box = new THREE.Box3().setFromObject(root);
    const sz = box.getSize(new THREE.Vector3());
    const ctr = box.getCenter(new THREE.Vector3());
    const targetH = 1.9;
    const s = targetH / Math.max(0.001, sz.y);

    let firstMesh = null;
    root.traverse(o => { if (o.isMesh && !firstMesh) firstMesh = o; });
    if (!firstMesh) return;

    const rigged = buildAutoRiggedSkinnedMesh(firstMesh, 'samurai');
    rigged.skinnedMesh.castShadow = true;
    enemy.mat = rigged.skinnedMesh.material;

    const wrap = new THREE.Group();
    wrap.add(rigged.skinnedMesh);
    wrap.scale.setScalar(s * PLAY_SCALE * 1.15); // menacing toy rival!
    wrap.position.set(-ctr.x * s * PLAY_SCALE * 1.15, -box.min.y * s * PLAY_SCALE * 1.15, -ctr.z * s * PLAY_SCALE * 1.15);

    const holder = new THREE.Group();
    holder.add(wrap);
    holder.position.copy(enemy.pos);
    enemyGroup.add(holder);

    enemy.root = holder;
    enemy.mixer = new THREE.AnimationMixer(wrap);
    const clips = createMoCapStyleClips(rigged.hipsRestPos, rigged.height);
    for (const [k, clip] of Object.entries(clips)) {
      enemy.actions[k] = enemy.mixer.clipAction(clip);
    }
    playEnemyClip('idle', 0.01);
    updateEnemyHud();
    console.log('[TINYVERSE] Samurai enemy toy loaded & rigged!');
  }, undefined, err => console.warn('samurai load skip:', err));
}

function triggerPlayerAttackPower() {
  if (attackCooldown > 0) return;
  const isAxe = activeWeapon === 'axe';
  const isTools = activeWeapon === 'tools';
  attackCooldown = isAxe ? 0.55 : 0.36;

  playAttackSfx(activeWeapon);
  const color = isAxe ? 0xff7b1f : (isTools ? 0x2de2ff : 0xffe27a);
  const range = isAxe ? 1.55 : (isTools ? 1.35 : 1.05);
  const dmg = isAxe ? 35 : (isTools ? 20 : 15);
  spawnPowerWave(playerPos, color, range);

  if (enemy.alive && enemy.root) {
    const dist = enemy.pos.distanceTo(playerPos);
    if (dist < range) {
      enemy.hp = Math.max(0, enemy.hp - dmg);
      enemy.hurtFlash = 0.22;
      enemy.stunTimer = isTools ? 1.05 : 0.45; // Electric tools stun longer!
      playHitSfx();
      // Knockback!
      const kx = enemy.pos.x - playerPos.x;
      const kz = enemy.pos.z - playerPos.z;
      const kl = Math.hypot(kx, kz) || 1;
      const kb = isAxe ? 0.65 : 0.32;
      enemy.pos.x += (kx / kl) * kb;
      enemy.pos.z += (kz / kl) * kb;
      if (enemy.hp <= 0) {
        enemy.alive = false;
        enemy.respawnTimer = 4.5;
      }
      updateEnemyHud();
    }
  }
}

function updateCombatAndEnemy(dt) {
  if (attackCooldown > 0) attackCooldown -= dt;

  // Update glowing shockwave rings
  for (let i = powerWaves.length - 1; i >= 0; i--) {
    const pw = powerWaves[i];
    pw.age += dt;
    const u = Math.min(1, pw.age / pw.maxAge);
    const sc = 0.35 + u * pw.maxRadius * 2.2;
    pw.mesh.scale.setScalar(sc);
    pw.mesh.material.opacity = (1 - u) * 0.9;
    if (pw.age >= pw.maxAge) {
      powerWaveGroup.remove(pw.mesh);
      pw.mesh.geometry.dispose();
      pw.mesh.material.dispose();
      powerWaves.splice(i, 1);
    }
  }

  if (!enemy.root) return;
  if (enemy.mixer) enemy.mixer.update(dt);

  if (!enemy.alive) {
    enemy.respawnTimer -= dt;
    enemy.root.rotation.z = Math.min(Math.PI * 0.48, enemy.root.rotation.z + dt * 4.5);
    enemy.root.position.y = Math.max(-0.18, enemy.root.position.y - dt * 0.4);
    updateEnemyHud();
    if (enemy.respawnTimer <= 0) {
      enemy.alive = true;
      enemy.hp = enemy.maxHp;
      enemy.pos.set(0.95, 0, 0.55);
      enemy.root.rotation.z = 0;
      enemy.root.position.copy(enemy.pos);
      updateEnemyHud();
    }
    return;
  }

  // Hurt emissive flash
  if (enemy.hurtFlash > 0) {
    enemy.hurtFlash -= dt;
    if (enemy.mat && enemy.mat.emissive) {
      enemy.mat.emissive.setHex(enemy.hurtFlash > 0 ? 0xff4422 : 0x000000);
      enemy.mat.emissiveIntensity = enemy.hurtFlash > 0 ? 0.9 : 0.0;
    }
  }

  if (enemy.stunTimer > 0) {
    enemy.stunTimer -= dt;
    playEnemyClip('idle', 0.12);
    enemy.root.position.copy(enemy.pos);
    return;
  }

  const dx = playerPos.x - enemy.pos.x;
  const dz = playerPos.z - enemy.pos.z;
  const dist = Math.hypot(dx, dz);

  if (dist < 0.85) {
    // Melee duel!
    enemy.yaw = Math.atan2(dx, dz);
    playEnemyClip('attack', 0.14);
  } else if (dist < 4.8) {
    // Chase player
    const speed = 1.65;
    enemy.pos.x += (dx / dist) * speed * dt;
    enemy.pos.z += (dz / dist) * speed * dt;
    enemy.yaw = Math.atan2(dx, dz);
    playEnemyClip('run', 0.16);
  } else {
    // Gentle patrol around center floor
    enemy.patrolAng += dt * 0.65;
    const tx = 0.6 + Math.cos(enemy.patrolAng) * 1.1;
    const tz = 0.6 + Math.sin(enemy.patrolAng) * 1.1;
    const pdx = tx - enemy.pos.x, pdz = tz - enemy.pos.z;
    const pd = Math.hypot(pdx, pdz);
    if (pd > 0.08) {
      enemy.pos.x += (pdx / pd) * 0.9 * dt;
      enemy.pos.z += (pdz / pd) * 0.9 * dt;
      enemy.yaw = Math.atan2(pdx, pdz);
      playEnemyClip('walk', 0.2);
    } else {
      playEnemyClip('idle', 0.2);
    }
  }

  resolveRoomCollision(enemy.pos, enemy.pos.y, 0.20);
  enemy.root.position.copy(enemy.pos);
  enemy.root.rotation.y = enemy.yaw;
}

loadCharacterURL('./assets/models/zeno.glb', 'ZENO');
loadCustomRoom();
loadWeaponGLB('./assets/models/weapon_tools.glb', 'tools', 0.62, 0x1ee6ff, [0, 0, Math.PI * 0.12]);
loadWeaponGLB('./assets/models/weapon_axe.glb', 'axe', 0.88, 0xff6b1a, [0, Math.PI * 0.5, 0]);
loadEnemySamurai();
animate();
