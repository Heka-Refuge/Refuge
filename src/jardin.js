// Le jardin du renard : une petite île en 3D, sur l'écran de repos (Nuit OLED, fond noir).
// Chargé seulement la première fois que l'écran de repos s'affiche (import dynamique),
// puis mis en pause (plus aucun calcul) dès qu'on revient écrire.
// Le renard est un vrai maillage avec squelette (24 os), animé par des AnimationClips + une couche procédurale.
import * as THREE from "./vendor/three.module.min.js";

export function lancerJardin(racine) {
let actif = false;

const $ = (s) => racine.querySelector(s);
racine.insertAdjacentHTML("afterbegin", `<div class="jardin-scene" id="jardin-scene"><div class="jardin-etoiles"></div><canvas class="jardin-toile" aria-label="Le jardin du renard"></canvas><div class="jardin-voile"></div><div class="jardin-zzz"><span>z</span><span>z</span><span>z</span></div><p class="jardin-statut">Il dort en boule</p></div>`);
const toile = $(".jardin-toile"), sceneEl = $(".jardin-scene");
const reduit = false;
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: toile, antialias: true, alpha: true, powerPreference: "low-power" }); }
catch (e) { racine.hidden = true; return; }
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const cam = { yaw: Math.PI / 4, yawCible: Math.PI / 4, pitch: 0.58, cible: new THREE.Vector3(0, -0.25, 0) };
function placerCamera() {
  const d = 30;
  camera.position.set(cam.cible.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * d, cam.cible.y + Math.sin(cam.pitch) * d, cam.cible.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * d);
  camera.lookAt(cam.cible);
}
function taille() {
  const r = sceneEl.getBoundingClientRect();
  if (!r.width || !r.height) return; // jardin caché (rangé dans l'organisation) : rien à faire
  renderer.setSize(r.width, r.height, false);
  const a = r.width / r.height, h = Math.max(9.4, 13 / a);
  camera.left = -h * a / 2; camera.right = h * a / 2; camera.top = h / 2; camera.bottom = -h / 2;
  camera.updateProjectionMatrix();
}

// ===================== Lumières =====================
const ciel = new THREE.HemisphereLight(0xffffff, 0x88aa66, 1.2);
scene.add(ciel);
const soleil = new THREE.DirectionalLight(0xffffff, 2.4);
soleil.castShadow = true;
soleil.shadow.mapSize.set(2048, 2048);
Object.assign(soleil.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 });
soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.02; soleil.shadow.radius = 3;
scene.add(soleil, soleil.target);
const lanterneLumiere = new THREE.PointLight(0xffc477, 0, 5, 2);
scene.add(lanterneLumiere);

// ===================== Matériaux et petites aides =====================
const mat = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const ombre = (m, porte = true, recoit = true) => { m.castShadow = porte; m.receiveShadow = recoit; return m; };
let graine = 7;
const alea = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);
const entre = (a, b) => a + alea() * (b - a);

// L'herbe et les fleurs ondulent au vent et s'écartent sous les pattes du renard.
const vent = { uTemps: { value: 0 }, uRenard: { value: new THREE.Vector2(99, 99) }, uVent: { value: reduit ? 0.3 : 1 } };
function auVent(m) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, vent);
    s.vertexShader = "uniform float uTemps; uniform vec2 uRenard; uniform float uVent;\n" + s.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec4 iw = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float hgt = max(position.y, 0.0);
      float onde = sin(uTemps * 1.6 + iw.x * 0.9 + iw.z * 0.7) * 0.6 + sin(uTemps * 2.7 + iw.x * 1.9 - iw.z * 1.3) * 0.25;
      vec3 dw = vec3(onde * 0.07, 0.0, onde * 0.045) * uVent;
      vec2 dr = iw.xz - uRenard; float dist = length(dr);
      float pousse = smoothstep(0.6, 0.05, dist);
      dw.xz += (dr / max(dist, 0.001)) * pousse * 0.25; dw.y -= pousse * 0.08;
      transformed += (transpose(mat3(instanceMatrix)) * dw) * hgt * 3.2;
      #endif`);
  };
  return m;
}

// ===================== L'île =====================
const E = 4.5;
function dalleArrondie(l, r) {
  const s = new THREE.Shape(), h = l / 2;
  s.moveTo(-h + r, -h); s.lineTo(h - r, -h); s.quadraticCurveTo(h, -h, h, -h + r); s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h); s.lineTo(-h + r, h); s.quadraticCurveTo(-h, h, -h, h - r); s.lineTo(-h, -h + r); s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}
function bloc(l, r, ep, y, couleur, biseau = 0.08) {
  const g = new THREE.ExtrudeGeometry(dalleArrondie(l, r), { depth: ep, bevelEnabled: true, bevelThickness: biseau, bevelSize: biseau, bevelSegments: 3, curveSegments: 12 });
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
  return ombre(new THREE.Mesh(g, mat(couleur)), false, true);
}
const matHerbe = mat(0x9ab56a);
const sol = bloc(E * 2, 1.3, 0.22, -0.3, 0x9ab56a, 0.08); sol.material = matHerbe; scene.add(sol);
scene.add(bloc(E * 2 - 0.1, 1.25, 0.9, -1.25, 0xa8826a, 0.05));
scene.add(bloc(E * 2 - 0.7, 1.0, 0.6, -1.9, 0x8f7060, 0.06));
scene.add(bloc(E * 2 - 1.8, 0.8, 0.5, -2.35, 0x8a8178, 0.08));

// Étang
const ETANG = { x: -2.1, z: 1.9, rx: 1.35, rz: 0.95 };
const matEau = mat(0x86b9c4, { emissive: 0x1d3a44, emissiveIntensity: 0.15 });
const eau = ombre(new THREE.Mesh(new THREE.CircleGeometry(1, 32), matEau), false, true);
eau.rotation.x = -Math.PI / 2; eau.scale.set(ETANG.rx, ETANG.rz, 1); eau.position.set(ETANG.x, 0.012, ETANG.z); scene.add(eau);
const berge = ombre(new THREE.Mesh(new THREE.CircleGeometry(1, 32), mat(0x6f8f5a)), false, true);
berge.rotation.x = -Math.PI / 2; berge.scale.set(ETANG.rx + 0.16, ETANG.rz + 0.14, 1); berge.position.set(ETANG.x, 0.006, ETANG.z); scene.add(berge);
const matPierre = mat(0xc9bfae), matPierreSombre = mat(0xa79e90);
const geoPierre = new THREE.IcosahedronGeometry(1, 1);
graine = 13;
for (let i = 0; i < 14; i++) {
  const a = (i / 14) * Math.PI * 2 + entre(-0.1, 0.1);
  if (a > 0.2 && a < 1.0) continue;
  const p = ombre(new THREE.Mesh(geoPierre, i % 3 ? matPierre : matPierreSombre));
  const s = entre(0.1, 0.17);
  p.scale.set(s * 1.3, s * 0.6, s); p.rotation.y = entre(0, 3);
  p.position.set(ETANG.x + Math.cos(a) * (ETANG.rx + 0.12), s * 0.25, ETANG.z + Math.sin(a) * (ETANG.rz + 0.1));
  scene.add(p);
}
const matNenuphar = mat(0x6e9e58);
for (const [dx, dz, s] of [[0.4, -0.2, 0.2], [-0.5, 0.25, 0.16], [0.1, 0.4, 0.13]]) {
  const n = new THREE.Mesh(new THREE.CylinderGeometry(s, s, 0.015, 18, 1, false, 0.3, Math.PI * 1.8), matNenuphar);
  n.position.set(ETANG.x + dx, 0.025, ETANG.z + dz); scene.add(n);
}
const ronds = [];
const matRond = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
for (let i = 0; i < 3; i++) {
  const r = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 20), matRond.clone());
  r.rotation.x = -Math.PI / 2; r.position.y = 0.03; r.userData.t = 99; scene.add(r); ronds.push(r);
}

// Chemin de pierres
graine = 5;
const PIERRES = [];
for (let i = 0; i < 8; i++) {
  const u = i / 7, x = 3.8 - u * 3.4 + Math.sin(u * 3.2) * 0.5, z = 3.7 - u * 2.9;
  const r = entre(0.2, 0.28);
  const p = ombre(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, 0.07, 14), matPierre), false, true);
  p.position.set(x, 0.02, z); p.rotation.y = entre(0, 3); p.scale.z = entre(0.75, 0.95); scene.add(p); PIERRES.push([x, z]);
}

// L'arbre
const ARBRE = { x: -2.0, z: -1.9 };
const matTronc = mat(0x7a5440);
const arbre = new THREE.Group(); arbre.position.set(ARBRE.x, 0, ARBRE.z); scene.add(arbre);
const tronc1 = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.26, 1.2, 12), matTronc)); tronc1.position.y = 0.6; arbre.add(tronc1);
const tronc2 = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 1.0, 12), matTronc)); tronc2.position.set(0.12, 1.6, 0.05); tronc2.rotation.z = -0.22; arbre.add(tronc2);
for (const [a, l, h] of [[0.4, 0.8, 1.5], [2.4, 0.7, 1.75], [4.2, 0.6, 1.3]]) {
  const b = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.07, l, 8), matTronc));
  b.position.set(Math.cos(a) * l * 0.4, h + 0.2, Math.sin(a) * l * 0.4); b.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); arbre.add(b);
}
for (const [x, z, r] of [[0.35, 0.3, 0.35], [-0.3, 0.25, 0.3], [0.1, -0.35, 0.3]]) {
  const rac = ombre(new THREE.Mesh(new THREE.ConeGeometry(r * 0.5, r, 10), matTronc)); rac.position.set(x * 0.7, 0.08, z * 0.7); rac.rotation.set(z * 2.5, 0, -x * 2.5); arbre.add(rac);
}
const feuillage = new THREE.Group(); feuillage.position.y = 2.2; arbre.add(feuillage);
const matsFeuilles = [mat(0x7fae5f), mat(0x6c9c52), mat(0x8fbd6b)];
graine = 17;
for (const [x, y, z, r, m] of [[0, 0.2, 0, 0.95, 0], [0.7, -0.15, 0.2, 0.7, 1], [-0.65, -0.1, 0.25, 0.72, 2], [0.2, -0.2, -0.65, 0.7, 1], [-0.2, 0.75, -0.1, 0.62, 2], [0.45, 0.45, 0.5, 0.55, 0], [-0.5, 0.35, -0.5, 0.55, 0]]) {
  const b = ombre(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 2), matsFeuilles[m]));
  b.position.set(x, y, z); b.rotation.set(entre(0, 3), entre(0, 3), 0); b.scale.y = 0.85; feuillage.add(b);
}

// Le nid du renard, au pied de l'arbre
const NID = { x: -0.55, z: -0.75 };
const matNid = mat(0xb08a5a);
const nid = ombre(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.82, 0.04, 28), matNid), false, true);
nid.position.set(NID.x, 0.01, NID.z); scene.add(nid);
graine = 29;
const geoBrin = new THREE.BoxGeometry(0.18, 0.025, 0.04);
for (let i = 0; i < 26; i++) {
  const a = alea() * Math.PI * 2, d = entre(0.55, 0.85);
  const b = new THREE.Mesh(geoBrin, i % 2 ? matNid : mat(0xc59a62));
  b.position.set(NID.x + Math.cos(a) * d, 0.04, NID.z + Math.sin(a) * d); b.rotation.set(0, -a + Math.PI / 2 + entre(-0.4, 0.4), entre(-0.2, 0.2)); scene.add(b);
}

// Buissons, rochers, lanterne, ruines
const matBuisson = mat(0x6f9a55), matBuisson2 = mat(0x7faa5e);
const BUISSONS = [[3.4, -0.6, 0.55], [-3.7, -0.2, 0.5], [0.9, -3.6, 0.48], [3.6, 2.2, 0.38]];
const buissons = [];
graine = 11;
for (const [x, z, r] of BUISSONS) {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g); buissons.push(g);
  for (let i = 0; i < 3; i++) {
    const b = ombre(new THREE.Mesh(new THREE.IcosahedronGeometry(r * entre(0.6, 0.85), 2), i % 2 ? matBuisson : matBuisson2));
    b.position.set(entre(-r, r) * 0.5, r * 0.45, entre(-r, r) * 0.5); b.rotation.set(entre(0, 3), entre(0, 3), 0); b.scale.y = 0.8; g.add(b);
  }
}
const ROCHERS = [[2.4, 1.3, 0.32], [-0.9, -3.7, 0.24], [3.9, -3.2, 0.22]];
for (const [x, z, r] of ROCHERS) {
  const p = ombre(new THREE.Mesh(geoPierre, matPierreSombre)); p.position.set(x, r * 0.35, z); p.scale.set(r * 1.2, r * 0.75, r); p.rotation.y = x; scene.add(p);
}
const LANTERNE = { x: 2.7, z: -2.6 };
const lanterne = new THREE.Group(); lanterne.position.set(LANTERNE.x, 0, LANTERNE.z); scene.add(lanterne);
const matLanterne = mat(0xb6ad9f, { flatShading: true }), matFeu = mat(0xf2e3c4, { emissive: 0xffb760, emissiveIntensity: 0 });
const morceau = (geo, m, y, ry = 0) => { const o = ombre(new THREE.Mesh(geo, m)); o.position.y = y; o.rotation.y = ry; lanterne.add(o); return o; };
morceau(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 6), matLanterne, 0.07);
morceau(new THREE.CylinderGeometry(0.1, 0.13, 0.7, 6), matLanterne, 0.5);
morceau(new THREE.CylinderGeometry(0.28, 0.22, 0.1, 6), matLanterne, 0.9);
const feu = morceau(new THREE.BoxGeometry(0.3, 0.26, 0.3), matFeu, 1.08, 0.3);
morceau(new THREE.ConeGeometry(0.42, 0.3, 6), matLanterne, 1.36);
morceau(new THREE.SphereGeometry(0.07, 10, 8), mat(0xb6ad9f), 1.55);
lanterneLumiere.position.set(LANTERNE.x, 1.1, LANTERNE.z);
const matRuine = mat(0xbdb3a2), matMousse = mat(0x7c9f5c);
const ruine = (x, z, hs, ry) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
  let y = 0;
  hs.forEach((h, i) => { const b = ombre(new THREE.Mesh(new THREE.BoxGeometry(0.5 - i * 0.03, h, 0.5 - i * 0.03), matRuine)); b.position.y = y + h / 2; b.rotation.y = (i % 2 ? 0.08 : -0.05); g.add(b); y += h; });
  const m = ombre(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.42), matMousse)); m.position.y = y + 0.02; m.rotation.y = 0.1; g.add(m);
};
ruine(-3.55, -3.35, [0.5, 0.45, 0.35], 0.3);
ruine(-2.75, -3.75, [0.4], 0.7);
const bloctombe = ombre(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.32, 0.4), matRuine)); bloctombe.position.set(-3.75, 0.14, -2.55); bloctombe.rotation.set(0, 0.6, 0.12); scene.add(bloctombe);

// Les obstacles que le renard contourne
const OBSTACLES = [
  { x: ETANG.x, z: ETANG.z, r: 1.55 }, { x: ARBRE.x, z: ARBRE.z, r: 0.55 }, { x: LANTERNE.x, z: LANTERNE.z, r: 0.5 },
  { x: -3.4, z: -3.4, r: 0.75 }, { x: -2.75, z: -3.75, r: 0.45 }, { x: -3.75, z: -2.55, r: 0.45 },
  ...BUISSONS.map(([x, z, r]) => ({ x, z, r: r + 0.25 })), ...ROCHERS.map(([x, z, r]) => ({ x, z, r: r + 0.25 })),
];
const libre = (x, z, marge = 0.35) => Math.abs(x) < 3.8 && Math.abs(z) < 3.8 && OBSTACLES.every((o) => Math.hypot(x - o.x, z - o.z) > o.r + marge);

// Herbe et fleurs (instanciées)
const geoBrinHerbe = new THREE.ConeGeometry(0.04, 0.26, 3); geoBrinHerbe.translate(0, 0.13, 0);
const matBrins = auVent(mat(0xffffff, { flatShading: true }));
const NB_HERBE = 1000;
const herbe = new THREE.InstancedMesh(geoBrinHerbe, matBrins, NB_HERBE); herbe.receiveShadow = true; scene.add(herbe);
const brins = [];
graine = 21;
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
// L'herbe pousse en touffes, pas en tapis : c'est plus épuré
const centres = [];
for (let n = 0; centres.length < 200 && n < 2000; n++) {
  const x = entre(-E + 0.3, E - 0.3), z = entre(-E + 0.3, E - 0.3);
  if (((x - ETANG.x) / (ETANG.rx + 0.25)) ** 2 + ((z - ETANG.z) / (ETANG.rz + 0.25)) ** 2 < 1 || Math.hypot(x - NID.x, z - NID.z) < 0.85 || PIERRES.some(([px, pz]) => Math.hypot(x - px, z - pz) < 0.35)) continue;
  centres.push([x, z]);
}
for (let i = 0; i < NB_HERBE; i++) {
  const [cx, cz] = centres[i % centres.length];
  const a = entre(0, 6.3), d = entre(0, 0.16), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
  const s = entre(0.6, 1.25);
  q.setFromEuler(new THREE.Euler(Math.sin(a) * entre(0.1, 0.35), entre(0, 6.3), Math.cos(a) * entre(0.1, 0.35)));
  herbe.setMatrixAt(i, m4.compose(v3.set(x, 0, z), q, s3.set(s, s * entre(0.7, 1.25), s)));
  brins.push(entre(0.88, 1.1));
}
const geoTige = new THREE.CylinderGeometry(0.008, 0.01, 0.26, 3); geoTige.translate(0, 0.13, 0);
const geoFleur = new THREE.OctahedronGeometry(0.055, 0); geoFleur.scale(1, 0.55, 1); geoFleur.translate(0, 0.27, 0);
const NB_FLEURS = 90;
const tiges = new THREE.InstancedMesh(geoTige, auVent(mat(0x6a9a52)), NB_FLEURS);
const fleurs = new THREE.InstancedMesh(geoFleur, auVent(mat(0xffffff)), NB_FLEURS);
fleurs.castShadow = false; scene.add(tiges, fleurs);
const HUMEURS = [0xf2b35a, 0x9cc5a1, 0xa9c3e0, 0xc9b1e0, 0xf0a8a0, 0xf6d07a, 0xfff4e0];
const FLEURS = [];
graine = 41;
for (let i = 0; i < NB_FLEURS; i++) {
  let x, z, n = 0;
  do { x = entre(-E + 0.4, E - 0.4); z = entre(-E + 0.4, E - 0.4); n++; } while (n < 30 && !libre(x, z, 0.05));
  const s = entre(0.8, 1.25);
  q.setFromEuler(new THREE.Euler(entre(-0.15, 0.15), entre(0, 6.3), entre(-0.15, 0.15)));
  m4.compose(v3.set(x, 0, z), q, s3.set(s, s, s));
  tiges.setMatrixAt(i, m4); fleurs.setMatrixAt(i, m4);
  fleurs.setColorAt(i, new THREE.Color(HUMEURS[i % HUMEURS.length]));
  FLEURS.push([x, z]);
}

// Feuilles, pétales ou neige qui tombent ; lucioles la nuit
const NB_CHUTE = 36;
const chute = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.11, 0.07), new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide }), NB_CHUTE);
scene.add(chute);
const flocons = Array.from({ length: NB_CHUTE }, () => ({ x: entre(-5, 5), y: entre(0, 6), z: entre(-5, 5), v: entre(0.25, 0.5), o: entre(0, 6), r: entre(0, 6) }));
const NB_LUCIOLES = 16;
const lucioles = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.035, 0), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), NB_LUCIOLES);
const lucs = Array.from({ length: NB_LUCIOLES }, () => ({ x: entre(-3.8, 3.8), y: entre(0.3, 1.6), z: entre(-3.8, 3.8), o: entre(0, 6) }));
lucioles.visible = false; scene.add(lucioles);

// ===================== Le renard : maillage, squelette, peau =====================
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const OS = [
  ["racine", null, [0, 0, 0]], ["hanches", "racine", [-0.3, 0.52, 0]], ["dos", "hanches", [-0.05, 0.52, 0]], ["poitrine", "dos", [0.22, 0.53, 0]],
  ["cou", "poitrine", [0.36, 0.6, 0]], ["tete", "cou", [0.54, 0.79, 0]], ["oreilleG", "tete", [0.52, 0.88, -0.07]], ["oreilleD", "tete", [0.52, 0.88, 0.07]],
  ["queue1", "hanches", [-0.43, 0.56, 0]], ["queue2", "queue1", [-0.62, 0.51, 0]], ["queue3", "queue2", [-0.83, 0.43, 0]], ["queue4", "queue3", [-1.02, 0.34, 0]],
];
for (const [c, z] of [["G", -0.085], ["D", 0.085]]) {
  OS.push(["epaule" + c, "poitrine", [0.29, 0.44, z]], ["coude" + c, "epaule" + c, [0.28, 0.25, z]], ["poignet" + c, "coude" + c, [0.29, 0.085, z]]);
}
for (const [c, z] of [["G", -0.1], ["D", 0.1]]) {
  OS.push(["cuisse" + c, "hanches", [-0.31, 0.44, z * 1]], ["jarret" + c, "cuisse" + c, [-0.21, 0.26, z]], ["pied" + c, "jarret" + c, [-0.35, 0.11, z]]);
}
const NOMS = OS.map((o) => o[0]);
const IDX = Object.fromEntries(NOMS.map((n, i) => [n, i]));
const POS = Object.fromEntries(OS.map(([n, , p]) => [n, V(...p)]));

const triangles = []; // { a, b, c, poids(v), couleur }
function tri(a, b, c, dedans, liste) {
  const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
  const g = a.clone().add(b).add(c).divideScalar(3);
  if (n.dot(g.sub(dedans)) < 0) liste.push([a, c, b]); else liste.push([a, b, c]);
}
// Un tube à anneaux elliptiques le long d'un chemin (corps, queue, pattes, tête…)
// Ajoute des anneaux intermédiaires (Catmull-Rom) : silhouettes arrondies, sans facettes
function densifier(pts, rayons, n) {
  if (n <= 1) return [pts, rayons];
  const courbe = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.5), N = pts.length, P = [], Rr = [];
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < n; j++) {
    const t = j / n;
    P.push(courbe.getPoint((i + t) / (N - 1)));
    Rr.push([0, 1].map((k) => Math.max(0.003, cr(rayons[Math.max(i - 1, 0)][k], rayons[i][k], rayons[i + 1][k], rayons[Math.min(i + 2, N - 1)][k], t))));
  }
  P.push(pts[N - 1].clone()); Rr.push(rayons[N - 1]);
  return [P, Rr];
}
function tube(pts0, rayons0, cotes, indice = V(0, 1, 0), fin = 3) {
  const [pts, rayons] = densifier(pts0, rayons0, fin);
  const anneaux = [], tangentes = [], liste = [];
  for (let i = 0; i < pts.length; i++) {
    const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
    let cote = new THREE.Vector3().crossVectors(t, indice);
    if (cote.lengthSq() < 1e-6) cote = new THREE.Vector3().crossVectors(t, V(1, 0, 0));
    cote.normalize();
    const haut = new THREE.Vector3().crossVectors(cote, t).normalize();
    const [ry, rz] = rayons[i];
    const anneau = [];
    for (let k = 0; k < cotes; k++) {
      const a = (k / cotes) * Math.PI * 2 + Math.PI / cotes;
      anneau.push(pts[i].clone().addScaledVector(haut, Math.cos(a) * ry).addScaledVector(cote, Math.sin(a) * rz));
    }
    anneaux.push(anneau); tangentes.push(t);
  }
  for (let i = 0; i < pts.length - 1; i++) {
    const dedans = pts[i].clone().add(pts[i + 1]).multiplyScalar(0.5);
    for (let k = 0; k < cotes; k++) {
      const a = anneaux[i][k], b = anneaux[i][(k + 1) % cotes], c = anneaux[i + 1][(k + 1) % cotes], d = anneaux[i + 1][k];
      tri(a, b, c, dedans, liste); tri(a, c, d, dedans, liste);
    }
  }
  const n = pts.length - 1;
  for (let k = 0; k < cotes; k++) {
    tri(pts[0].clone(), anneaux[0][k], anneaux[0][(k + 1) % cotes], pts[0].clone().addScaledVector(tangentes[0], 0.02), liste);
    tri(pts[n].clone(), anneaux[n][k], anneaux[n][(k + 1) % cotes], pts[n].clone().addScaledVector(tangentes[n], -0.02), liste);
  }
  return liste;
}
// Poids de peau le long d'une chaîne d'os, avec un fondu doux aux articulations
function chaine(joints, os) {
  const J = joints.map((p) => V(...p)), B = os.map((n) => IDX[n]);
  return (p) => {
    let best = 0, bt = 0, bd = Infinity;
    for (let i = 0; i < B.length; i++) {
      const ab = J[i + 1].clone().sub(J[i]);
      let t = p.clone().sub(J[i]).dot(ab) / ab.lengthSq();
      t = Math.max(0, Math.min(1, t));
      const d = p.distanceTo(J[i].clone().addScaledVector(ab, t));
      if (d < bd - 1e-4) { bd = d; best = i; bt = t; }
    }
    const z = 0.3;
    if (bt < z && best > 0) { const w = 0.5 * (1 - bt / z); return [[B[best - 1], w], [B[best], 1 - w]]; }
    if (bt > 1 - z && best < B.length - 1) { const w = 0.5 * ((bt - (1 - z)) / z); return [[B[best + 1], w], [B[best], 1 - w]]; }
    return [[B[best], 1]];
  };
}
const seul = (n) => () => [[IDX[n], 1]];
let numPartie = 0;
function partie(liste, poids, couleur, lisse = true) { const id = numPartie++; for (const t of liste) triangles.push({ t, poids, couleur, lisse, id }); }

const C = { roux: new THREE.Color(0xd9733f), rouxClair: new THREE.Color(0xe58a4f), rouxSombre: new THREE.Color(0xbb5c30), creme: new THREE.Color(0xf4e6d0), blanc: new THREE.Color(0xfbf5ea), brun: new THREE.Color(0x4a3428), noir: new THREE.Color(0x2a1f1a) };
const P3 = (a) => a.map(([x, y, z = 0]) => V(x, y, z));

// Corps
partie(tube(P3([[-0.54, 0.53], [-0.46, 0.53], [-0.32, 0.52], [-0.12, 0.51], [0.08, 0.515], [0.26, 0.52], [0.39, 0.57], [0.46, 0.62]]),
  [[0.05, 0.055], [0.14, 0.145], [0.165, 0.17], [0.145, 0.14], [0.16, 0.155], [0.19, 0.17], [0.15, 0.14], [0.06, 0.065]], 16),
  chaine([[-0.56, 0.52, 0], [-0.05, 0.52, 0], [0.22, 0.53, 0], [0.55, 0.6, 0]], ["hanches", "dos", "poitrine"]),
  (g, n) => (n.y < -0.45 && g.x > -0.3) || (g.x > 0.3 && n.y < 0.25 && n.x > 0.2) ? C.creme : n.y > 0.75 ? C.rouxSombre : C.roux);
// Cou
partie(tube(P3([[0.24, 0.55], [0.38, 0.64], [0.52, 0.78]]), [[0.12, 0.11], [0.105, 0.095], [0.09, 0.085]], 16),
  chaine([[0.22, 0.53, 0], [0.36, 0.6, 0], [0.54, 0.79, 0], [0.7, 0.8, 0]], ["poitrine", "cou", "tete"]),
  (g, n) => (n.y < -0.1 && n.x > 0) ? C.creme : C.roux);
// Tête : crâne, joues en collerette, museau fin
partie(tube(P3([[0.44, 0.81], [0.49, 0.825], [0.575, 0.8], [0.65, 0.785], [0.72, 0.755], [0.785, 0.735], [0.835, 0.722], [0.857, 0.716]]),
  [[0.045, 0.05], [0.1, 0.105], [0.11, 0.14], [0.085, 0.095], [0.056, 0.06], [0.04, 0.042], [0.026, 0.026], [0.004, 0.004]], 16),
  seul("tete"), (g, n) => g.x > 0.815 ? C.noir : (n.y < -0.05 && g.x > 0.5) || (g.x > 0.53 && g.x < 0.63 && n.y < 0.2 && Math.abs(n.z) > 0.6) ? C.creme : n.y > 0.8 ? C.rouxSombre : C.roux);
// Oreilles
for (const [c, s] of [["G", -1], ["D", 1]]) {
  partie(tube(P3([[0.53, 0.86, 0.07 * s], [0.515, 0.94, 0.085 * s], [0.5, 1.04, 0.1 * s]]), [[0.036, 0.068], [0.026, 0.048], [0.003, 0.003]], 6, V(1, 0, 0), 2),
    seul("oreille" + c), (g) => g.y > 0.95 ? C.noir : C.roux, false);
}
// Queue touffue au bout blanc
partie(tube(P3([[-0.42, 0.56], [-0.56, 0.535], [-0.75, 0.47], [-0.95, 0.385], [-1.11, 0.31], [-1.23, 0.26]]),
  [[0.05, 0.05], [0.09, 0.085], [0.12, 0.11], [0.115, 0.105], [0.075, 0.07], [0.008, 0.008]], 14),
  chaine([[-0.43, 0.56, 0], [-0.62, 0.51, 0], [-0.83, 0.43, 0], [-1.02, 0.34, 0], [-1.26, 0.25, 0]], ["queue1", "queue2", "queue3", "queue4"]),
  (g, n) => g.x < -1.06 ? C.blanc : n.y > 0.7 ? C.rouxSombre : C.roux);
// Pattes avant, chaussettes sombres
for (const [c, z] of [["G", -0.085], ["D", 0.085]]) {
  const poids = chaine([[0.29, 0.5, z], [0.28, 0.25, z], [0.29, 0.085, z], [0.38, 0.0, z]], ["epaule" + c, "coude" + c, "poignet" + c]);
  partie(tube(P3([[0.3, 0.5, z], [0.28, 0.25, z], [0.29, 0.085, z], [0.295, 0.035, z]]), [[0.07, 0.055], [0.044, 0.04], [0.03, 0.028], [0.032, 0.03]], 10, V(1, 0, 0)),
    poids, (g) => g.y < 0.21 ? C.brun : C.roux);
  partie(tube(P3([[0.265, 0.03, z], [0.31, 0.034, z], [0.37, 0.02, z]]), [[0.025, 0.032], [0.026, 0.034], [0.012, 0.022]], 10), seul("poignet" + c), () => C.brun);
}
// Pattes arrière : cuisse ronde, jarret, pied
for (const [c, z] of [["G", -0.1], ["D", 0.1]]) {
  const poids = chaine([[-0.31, 0.48, z], [-0.21, 0.26, z], [-0.35, 0.11, z], [-0.28, 0.0, z]], ["cuisse" + c, "jarret" + c, "pied" + c]);
  partie(tube(P3([[-0.32, 0.5, z], [-0.25, 0.36, z], [-0.21, 0.26, z], [-0.35, 0.11, z], [-0.345, 0.035, z]]),
    [[0.1, 0.075], [0.085, 0.065], [0.05, 0.045], [0.03, 0.028], [0.031, 0.029]], 10, V(1, 0, 0)), poids, (g) => g.y < 0.16 ? C.brun : C.roux);
  partie(tube(P3([[-0.375, 0.03, z], [-0.33, 0.034, z], [-0.27, 0.02, z]]), [[0.025, 0.032], [0.026, 0.034], [0.012, 0.022]], 10), seul("pied" + c), () => C.brun);
}

// Assemblage en un seul SkinnedMesh à facettes
function fabriquerRenard() {
  const N = triangles.length * 3;
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), nor = new Float32Array(N * 3), si = new Uint16Array(N * 4), sw = new Float32Array(N * 4);
  // Normales lissées : chaque sommet prend la moyenne des faces qui le touchent (dans une même partie)
  const cle = (id, p) => id + ":" + p.x.toFixed(4) + "," + p.y.toFixed(4) + "," + p.z.toFixed(4);
  const somme = new Map();
  for (const { t, id } of triangles) {
    const n = new THREE.Vector3().subVectors(t[1], t[0]).cross(new THREE.Vector3().subVectors(t[2], t[0]));
    for (const p of t) { const k = cle(id, p); (somme.get(k) || somme.set(k, new THREE.Vector3()).get(k)).add(n); }
  }
  graine = 3;
  let i = 0;
  for (const { t, poids, couleur, lisse, id } of triangles) {
    const n = new THREE.Vector3().subVectors(t[1], t[0]).cross(new THREE.Vector3().subVectors(t[2], t[0])).normalize();
    const g = t[0].clone().add(t[1]).add(t[2]).divideScalar(3);
    const c = couleur(g, n).clone().multiplyScalar(entre(0.985, 1.015));
    for (const p of t) {
      const nv = lisse ? somme.get(cle(id, p)).clone().normalize() : n;
      const cv = lisse ? couleur(p, nv) : c; // couleur par sommet : les marques du pelage se fondent en douceur
      pos.set([p.x, p.y, p.z], i * 3); col.set([cv.r, cv.g, cv.b], i * 3); nor.set([nv.x, nv.y, nv.z], i * 3);
      const w = poids(p);
      for (let k = 0; k < 4; k++) { si[i * 4 + k] = w[k] ? w[k][0] : 0; sw[i * 4 + k] = w[k] ? w[k][1] : 0; }
      i++;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  const peau = new THREE.SkinnedMesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  peau.castShadow = true; peau.receiveShadow = true; peau.frustumCulled = false;
  const os = OS.map(([n]) => { const b = new THREE.Bone(); b.name = n; return b; });
  OS.forEach(([n, parent, p], k) => {
    const b = os[k];
    if (parent) { os[IDX[parent]].add(b); b.position.copy(V(...p).sub(POS[parent])); } else b.position.set(...p);
  });
  peau.add(os[0]);
  peau.updateMatrixWorld(true);
  peau.bind(new THREE.Skeleton(os));
  // Les yeux et la truffe brillante, accrochés à l'os de la tête
  const tete = os[IDX.tete];
  const geoOeil = new THREE.SphereGeometry(0.024, 12, 8); geoOeil.scale(1.25, 0.8, 0.55);
  for (const [nom, s] of [["oeilG", -1], ["oeilD", 1]]) {
    const o = new THREE.Mesh(geoOeil, new THREE.MeshLambertMaterial({ color: 0x241a15 }));
    o.name = nom; o.position.set(0.112, 0.045, 0.074 * s); o.rotation.set(0, -0.55 * s, 0.15); tete.add(o);
  }
  return { peau, os };
}
const renard = new THREE.Group(); renard.name = "renard";
const { peau, os } = fabriquerRenard();
renard.add(peau); scene.add(renard);
const ECHELLE = 1.12;
renard.scale.setScalar(ECHELLE);
const BONE = Object.fromEntries(os.map((b) => [b.name, b]));
const yeux = [renard.getObjectByName("oeilG"), renard.getObjectByName("oeilD")];

// ===================== Les poses =====================
// Chaque pose : angles [x roulis, y lacet, z tangage] par os, P = décalage des hanches, E = yeux ouverts (0 à 1).
// « *G » et « *D » : un même réglage pour les deux côtés, en miroir.
function sym(o) {
  const r = {};
  for (const [k, v] of Object.entries(o)) {
    if (k.endsWith("*")) { const b = k.slice(0, -1); r[b + "G"] = v; r[b + "D"] = Array.isArray(v) ? [-v[0], -v[1], v[2]] : v; }
    else r[k] = v;
  }
  return r;
}
const DEBOUT = sym({ cou: [0, 0, 0.04], queue1: [0, 0, -0.12], queue2: [0, 0, 0.04], E: 1 });
const ASSIS = sym({ P: [0.0, -0.2, 0], hanches: [0, 0, 0.44], dos: [0, 0, 0.05], poitrine: [0, 0, 0.02], cou: [0, 0, -0.15], tete: [0, 0, -0.25],
  "epaule*": [0, 0, -0.51], "coude*": [0, 0, 0.0], "poignet*": [0, 0, 0.12],
  "cuisse*": [0.16, 0, 0.85], "jarret*": [0, 0, -2.25], "pied*": [0, 0, 0.9],
  queue1: [0, 0.35, -1.05], queue2: [0, 0.4, 0.1], queue3: [0, 0.45, 0.12], queue4: [0, 0.4, 0.08], E: 1 });
const COUCHE = sym({ P: [0, -0.355, 0], cou: [0, 0, 0.12], tete: [0, 0, -0.08],
  "epaule*": [0, 0, 1.42], "coude*": [0, 0, 0.12], "poignet*": [0, 0, -0.1],
  "cuisse*": [0.3, 0, 1.15], "jarret*": [0, 0, -2.35], "pied*": [0, 0, 1.2],
  queue1: [0, 0.3, -0.3], queue2: [0, 0.35, 0.18], queue3: [0, 0.35, 0.1], queue4: [0, 0.3, 0.05], E: 1 });
const BOULE = sym({ P: [0.06, -0.375, 0.05], racine: [0, -0.62, 0], hanches: [-0.18, 0.27, 0], dos: [-0.05, 0.72, 0], poitrine: [0, 0.68, 0], cou: [0, 0.95, -0.32], tete: [-0.25, 0.85, -0.28],
  "epaule*": [0, 0, 1.3], "coude*": [0, 0, -1.6], "poignet*": [0, 0, 0.3],
  "cuisse*": [0.2, 0, 1.2], "jarret*": [0, 0, -2.4], "pied*": [0, 0, 1.25],
  queue1: [0, -0.75, -0.3], queue2: [0, -1.1, 0.18], queue3: [0, -1.05, 0.12], queue4: [0, -0.95, 0.06],
  oreilleG: [0.3, 0, -0.7], oreilleD: [-0.3, 0, -0.7], E: 0 });
const SALUT = sym({ P: [0.05, -0.09, 0], hanches: [0, 0, -0.4], dos: [0, 0, 0.04], poitrine: [0, 0, 0.04], cou: [0, 0, 0.42], tete: [0, 0, 0.18],
  "epaule*": [0, 0, 1.35], "coude*": [0, 0, -0.05], "poignet*": [0, 0, -0.15],
  "cuisse*": [0, 0, 0.42], "jarret*": [0, 0, 0.05], "pied*": [0, 0, -0.05],
  queue1: [0, 0, 0.55], queue2: [0, 0, 0.1], queue3: [0, 0, -0.05], oreilleG: [0, 0, -0.3], oreilleD: [0, 0, -0.3], E: 0.25 });
const ARRIERE = sym({ P: [0.12, -0.05, 0], hanches: [0, 0, 0.12], cou: [0, 0, 0.32], tete: [0, 0, -0.12],
  "epaule*": [0, 0, -0.22], "coude*": [0, 0, 0.05],
  "cuisse*": [0, 0, -0.8], "jarret*": [0, 0, 0.45], "pied*": [0, 0, 0.32],
  queue1: [0, 0, 0.1], E: 0.7 });
const RENIFLE = sym({ P: [0.02, -0.03, 0], poitrine: [0, 0, -0.1], cou: [0, 0, -0.9], tete: [0, 0, -0.32],
  "epaule*": [0, 0, -0.06], "coude*": [0, 0, 0.06], queue1: [0, 0, 0.05], oreilleG: [0, 0, 0.15], oreilleD: [0, 0, 0.15], E: 1 });

const lerp = (a, b, t) => a + (b - a) * t;
const doux = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function melange(a, b, t) {
  const r = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const va = a[k] ?? (k === "E" ? 1 : [0, 0, 0]), vb = b[k] ?? (k === "E" ? 1 : [0, 0, 0]);
    r[k] = Array.isArray(va) ? va.map((x, i) => lerp(x, vb[i], t)) : lerp(va, vb, t);
  }
  return r;
}
const ajoute = (p, d) => { const r = { ...p }; for (const [k, v] of Object.entries(d)) r[k] = Array.isArray(v) ? (r[k] ?? [0, 0, 0]).map((x, i) => x + v[i]) : (r[k] ?? 0) + v; return r; };
// Suite de poses-clés [temps, pose], avec un fondu doux d'une clé à l'autre
function suite(cles) {
  return (t) => {
    let i = 0; while (i < cles.length - 2 && t > cles[i + 1][0]) i++;
    const [t0, a] = cles[i], [t1, b] = cles[i + 1];
    return melange(a, b, doux(Math.max(0, Math.min(1, (t - t0) / (t1 - t0)))));
  };
}

// La marche : pas latéral du quadrupède (arrière gauche, avant gauche, arrière droit, avant droit)
const DECALAGE = { cuisseG: 0, epauleG: 0.25, cuisseD: 0.5, epauleD: 0.75 };
function marche(t) {
  const p = t % 1, w = Math.PI * 2;
  const r = { ...DEBOUT, P: [0, -0.012 * (0.5 + 0.5 * Math.cos(2 * w * p + 0.6)), 0] };
  for (const [os, d] of Object.entries(DECALAGE)) {
    const u = (p + d) % 1, avant = os.startsWith("epaule"), c = os.slice(-1);
    const A = avant ? 0.36 : 0.4, appui = 0.62;
    let angle, leve = 0;
    if (u < appui) angle = A * (1 - 2 * (u / appui));
    else { const s = (u - appui) / (1 - appui); angle = -A + 2 * A * doux(s); leve = Math.sin(Math.PI * s); }
    const pousse = u < appui ? u / appui : 0;
    if (avant) { r["epaule" + c] = [0, 0, angle]; r["coude" + c] = [0, 0, -1.05 * leve + 0.05]; r["poignet" + c] = [0, 0, -0.9 * leve + 0.2 * pousse]; }
    else { r["cuisse" + c] = [0, 0, angle]; r["jarret" + c] = [0, 0, -0.42 * leve - 0.08 * pousse]; r["pied" + c] = [0, 0, 0.55 * leve + 0.12 * pousse]; }
  }
  const s = Math.sin(w * p);
  r.hanches = [0.045 * s, 0.05 * s, 0]; r.dos = [0, -0.03 * s, 0]; r.poitrine = [-0.04 * s, -0.04 * s, 0];
  r.cou = [0, 0.03 * s, 0.06 + 0.025 * Math.cos(2 * w * p + 0.6)]; r.tete = [0, 0.02 * s, -0.03 * Math.cos(2 * w * p + 0.6)];
  for (let i = 1; i <= 4; i++) r["queue" + i] = [0, 0.1 * Math.sin(w * (p - 0.12 * i)), i === 1 ? -0.05 : 0.03];
  r.oreilleG = [0, 0, 0.04 * Math.sin(2 * w * p)]; r.oreilleD = [0, 0, 0.04 * Math.sin(2 * w * p + 0.5)];
  return r;
}
const souffle = (t, per, amp) => Math.sin((t / per) * Math.PI * 2) * amp;
const pic = (t, debut, duree) => { const u = (t - debut) / duree; return u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0; };
function attente(t) { // debout, il respire et regarde autour (6 s)
  return ajoute(DEBOUT, { poitrine: [0, 0, souffle(t, 3, 0.012)], cou: [0, 0.25 * pic(t, 0.8, 2.2) - 0.2 * pic(t, 3.4, 2), 0], tete: [0.08 * pic(t, 0.8, 2.2), 0.15 * pic(t, 0.8, 2.2) - 0.15 * pic(t, 3.4, 2), 0],
    oreilleG: [0, 0, -0.35 * pic(t, 2.6, 0.25)], queue2: [0, souffle(t, 6, 0.08), 0], queue3: [0, souffle(t - 0.4, 6, 0.1), 0], queue4: [0, souffle(t - 0.8, 6, 0.12), 0] });
}
function assisAttente(t) { // assis (6 s)
  return ajoute(ASSIS, { poitrine: [0, 0, souffle(t, 3, 0.014)], cou: [0, 0.3 * pic(t, 1, 2.4), 0], tete: [0, 0.2 * pic(t, 1, 2.4) - 0.25 * pic(t, 3.8, 1.6), 0.06 * pic(t, 3.8, 1.6)],
    oreilleD: [0, 0, -0.35 * pic(t, 3.2, 0.22)], queue4: [0, 0.25 * pic(t, 2, 0.6) + 0.2 * pic(t, 4.6, 0.6), 0] });
}
function sommeil(t) { // il dort : longue respiration, une oreille qui frémit (5 s)
  return ajoute(BOULE, { P: [0, souffle(t, 2.5, 0.006), 0], dos: [0, 0, souffle(t, 2.5, 0.025)], poitrine: [0, 0, souffle(t, 2.5, -0.02)],
    oreilleD: [0, 0, -0.3 * pic(t, 3.6, 0.2)], queue4: [0, souffle(t, 5, 0.04), 0] });
}
function reniflement(t) { // nez au sol, petites inspirations rapides (3 s)
  const sniff = (Math.sin(t * 2 * Math.PI * 7) * 0.5 + 0.5) * (t % 1.5 < 0.7 ? 1 : 0);
  return ajoute(RENIFLE, { cou: [0, souffle(t, 3, 0.18), 0], tete: [0, souffle(t, 3, 0.12), 0.035 * sniff], queue2: [0, souffle(t, 1.5, 0.12), 0], queue3: [0, souffle(t - 0.2, 1.5, 0.16), 0], queue4: [0, souffle(t - 0.4, 1.5, 0.2), 0] });
}

// Échantillonne une fonction de pose en vrai AnimationClip (pistes de quaternions par os)
const eul = new THREE.Euler(0, 0, 0, "YZX"), quat = new THREE.Quaternion();
function clip(nom, duree, f) {
  const fps = 30, n = Math.round(duree * fps) + 1, temps = [];
  const pistes = Object.fromEntries(NOMS.map((o) => [o, []]));
  const hanchesP = [], oeil = [];
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * duree; temps.push(t);
    const pose = f(t);
    for (const o of NOMS) { const a = pose[o] || [0, 0, 0]; quat.setFromEuler(eul.set(a[0], a[1], a[2], "YZX")); pistes[o].push(quat.x, quat.y, quat.z, quat.w); }
    const p = pose.P || [0, 0, 0], b = POS.hanches; hanchesP.push(b.x + p[0], b.y + p[1], b.z + p[2]);
    const e = pose.E ?? 1; oeil.push(1, 0.12 + 0.88 * e, 1);
  }
  const tracks = NOMS.map((o) => new THREE.QuaternionKeyframeTrack(o + ".quaternion", temps, pistes[o]));
  tracks.push(new THREE.VectorKeyframeTrack("hanches.position", temps, hanchesP));
  tracks.push(new THREE.VectorKeyframeTrack("oeilG.scale", temps, oeil), new THREE.VectorKeyframeTrack("oeilD.scale", temps, oeil));
  return new THREE.AnimationClip(nom, duree, tracks);
}
const DEBOUT_ACCROUPI = melange(DEBOUT, ASSIS, 0.45);
const CLIPS = {
  dort: [clip("dort", 5, sommeil), true],
  attente: [clip("attente", 6, attente), true],
  assis: [clip("assis", 6, assisAttente), true],
  marche: [clip("marche", 1, marche), true],
  renifle: [clip("renifle", 3, reniflement), true],
  reveil: [clip("reveil", 2.4, suite([[0, BOULE], [0.5, ajoute(BOULE, { E: 0.6, oreilleG: [0, 0, 0.45], oreilleD: [0, 0, 0.45] })], [1.3, sym({ ...COUCHE, hanches: [-0.08, 0.2, 0], cou: [0, 0.45, 0.25], tete: [0, 0.35, 0.05], queue1: [0, -0.5, -0.3], queue2: [0, -0.4, 0.15], E: 1 })], [2.4, COUCHE]])), false],
  etirement: [clip("etirement", 4.6, suite([[0, COUCHE], [1.0, DEBOUT], [1.8, SALUT], [2.7, ajoute(SALUT, { P: [0, -0.02, 0], cou: [0, 0, 0.08], E: -0.2 })], [3.5, ARRIERE], [4.6, DEBOUT]])), false],
  etirementDebout: [clip("etirementDebout", 3.6, suite([[0, DEBOUT], [0.8, SALUT], [1.7, ajoute(SALUT, { P: [0, -0.02, 0], cou: [0, 0, 0.08], E: -0.2 })], [2.5, ARRIERE], [3.6, DEBOUT]])), false],
  seLeve: [clip("seLeve", 1.1, suite([[0, COUCHE], [0.5, melange(COUCHE, DEBOUT_ACCROUPI, 0.6)], [1.1, DEBOUT]])), false],
  seCouche: [clip("seCouche", 1.7, suite([[0, DEBOUT], [0.7, DEBOUT_ACCROUPI], [1.7, COUCHE]])), false],
  seLove: [clip("seLove", 2.2, suite([[0, COUCHE], [0.9, sym({ ...melange(COUCHE, BOULE, 0.5), E: 0.7 })], [2.2, BOULE]])), false],
  sAssoit: [clip("sAssoit", 1.0, suite([[0, DEBOUT], [1.0, ASSIS]])), false],
  seRedresse: [clip("seRedresse", 0.75, suite([[0, ASSIS], [0.75, DEBOUT]])), false],
};
const mixer = new THREE.AnimationMixer(renard);
const actions = {};
for (const [nom, [c, boucle]] of Object.entries(CLIPS)) {
  const a = mixer.clipAction(c);
  if (!boucle) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
  actions[nom] = a;
}
let courante = null;
const finis = new Map();
mixer.addEventListener("finished", (e) => { const r = finis.get(e.action); if (r) { finis.delete(e.action); r(); } });
function jouer(nom, fondu = 0.45) {
  const a = actions[nom];
  if (courante === a && a.loop !== THREE.LoopOnce) return Promise.resolve();
  a.reset(); a.setEffectiveTimeScale(1); a.setEffectiveWeight(1); a.play();
  if (courante && courante !== a) courante.crossFadeTo(a, fondu, false);
  courante = a;
  if (a.loop === THREE.LoopOnce) return new Promise((r) => finis.set(a, r));
  return Promise.resolve();
}
actions.dort.play(); courante = actions.dort;

// ===================== Se déplacer =====================
const R = { cap: 0.6, vitesse: 0, vitesseRot: 0 };
renard.position.set(NID.x, 0, NID.z); renard.rotation.y = R.cap;
const loco = { actif: false, mode: "aller", cible: null, face: null, fin: null, reste: 0, omega: 0 };
const VMAX = 0.5 * ECHELLE;
const angleVers = (x, z) => Math.atan2(-(z - renard.position.z), x - renard.position.x);
const enrouler = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
function demarrer() {
  loco.actif = true;
  actions.marche.reset(); actions.marche.setEffectiveWeight(0); actions.marche.play();
}
function allerA(x, z, face = null) { return new Promise((r) => { loco.mode = "aller"; loco.cible = [x, z]; loco.face = face; loco.fin = r; demarrer(); }); }
function tourner(tours = 1.2) { return new Promise((r) => { loco.mode = "tour"; loco.omega = 1.55; loco.reste = tours * Math.PI * 2; loco.fin = r; demarrer(); }); }
function stopperLoco() { loco.cible = null; loco.mode = "arret"; }
function majLoco(dt) {
  if (!loco.actif) return;
  let veut = 0, capAvant = R.cap;
  const p = renard.position;
  if (loco.mode === "tour") {
    R.cap += loco.omega * dt * Math.min(1, R.vitesse / 0.3 + 0.15); loco.reste -= loco.omega * dt * Math.min(1, R.vitesse / 0.3 + 0.15); veut = loco.omega * 0.3;
    if (loco.reste <= 0) loco.mode = "arret";
  } else if (loco.mode === "aller" && loco.cible) {
    const [x, z] = loco.cible, d = Math.hypot(x - p.x, z - p.z);
    if (d < 0.12) { if (loco.face !== null && Math.abs(enrouler(loco.face - R.cap)) > 0.25) { R.cap += Math.sign(enrouler(loco.face - R.cap)) * 1.6 * dt; veut = 0.1; } else loco.mode = "arret"; }
    else {
      let vx = (x - p.x) / d, vz = (z - p.z) / d;
      for (const o of OBSTACLES) { // on contourne doucement ce qui gêne
        const dx = p.x - o.x, dz = p.z - o.z, dd = Math.hypot(dx, dz), marge = o.r + 0.55;
        if (dd < marge) { const k = (marge - dd) / marge * 2.2; vx += (dx / dd) * k; vz += (dz / dd) * k; }
      }
      const err = enrouler(Math.atan2(-vz, vx) - R.cap);
      R.cap += Math.max(-2.4 * dt, Math.min(2.4 * dt, err * 3 * dt));
      veut = VMAX * Math.min(1, Math.max(0.3, d / 0.8)) * (1 - Math.min(Math.abs(err) / 1.8, 0.75));
    }
  }
  R.vitesse = THREE.MathUtils.damp(R.vitesse, veut, 3.5, dt);
  R.vitesseRot = THREE.MathUtils.damp(R.vitesseRot, enrouler(R.cap - capAvant) / Math.max(dt, 1e-3), 6, dt);
  p.x += Math.cos(R.cap) * R.vitesse * dt;
  p.z -= Math.sin(R.cap) * R.vitesse * dt;
  p.x = Math.max(-3.9, Math.min(3.9, p.x)); p.z = Math.max(-3.9, Math.min(3.9, p.z));
  renard.rotation.y = R.cap;
  // Les deux clips se mélangent selon la vitesse : pas de patin au démarrage ni à l'arrêt
  const w = THREE.MathUtils.smoothstep(R.vitesse, 0.01, 0.2);
  actions.marche.setEffectiveWeight(w);
  actions.marche.setEffectiveTimeScale(0); // le temps du clip suit les pas réels (voir pattes)
  if (courante) courante.setEffectiveWeight(1 - w);
  if (loco.mode === "arret" && R.vitesse < 0.02) {
    loco.actif = false; actions.marche.stop(); if (courante) courante.setEffectiveWeight(1); R.vitesse = 0; R.vitesseRot = 0;
    const f = loco.fin; loco.fin = null; f && f();
  }
}

// ===================== Couche procédurale, par-dessus les clips =====================
const qTmp = new THREE.Quaternion(), axeY = V(0, 1, 0), axeX = V(1, 0, 0), axeZ = V(0, 0, 1);
const vivant = { courbe: 0, queue: 0, regardY: 0, regardP: 0, poids: 0, clin: 4, penche: 0, pencheT: 0 };
const pointeur = { sol: null };
function couche(dt, t) {
  // Il se penche dans les virages, la tête vise l'intérieur, la queue traîne derrière
  const vr = Math.max(-2.5, Math.min(2.5, R.vitesseRot));
  for (const [o, k] of [["dos", 0.05], ["poitrine", 0.07], ["cou", 0.1], ["tete", 0.06]]) BONE[o].quaternion.premultiply(qTmp.setFromAxisAngle(axeY, vr * k));
  vivant.queue = THREE.MathUtils.damp(vivant.queue, -vr * 0.12, 3, dt);
  for (let i = 1; i <= 4; i++) BONE["queue" + i].quaternion.premultiply(qTmp.setFromAxisAngle(axeY, vivant.queue * (0.6 + i * 0.25)));
  // Le petit tour : il s'enroule en C vers l'intérieur, tête basse, il renifle sa place
  vivant.courbe = THREE.MathUtils.damp(vivant.courbe, loco.actif && loco.mode === "tour" ? 1 : 0, 2.5, dt);
  if (vivant.courbe > 0.001) {
    const c = vivant.courbe;
    for (const [o, k] of [["hanches", -0.1], ["dos", 0.16], ["poitrine", 0.2], ["cou", 0.32], ["tete", 0.18]]) BONE[o].quaternion.premultiply(qTmp.setFromAxisAngle(axeY, k * c));
    BONE.cou.quaternion.multiply(qTmp.setFromAxisAngle(axeZ, -0.5 * c));
    BONE.tete.quaternion.multiply(qTmp.setFromAxisAngle(axeZ, -0.15 * c));
    for (let i = 1; i <= 4; i++) BONE["queue" + i].quaternion.premultiply(qTmp.setFromAxisAngle(axeY, 0.2 * c));
  }
  // Il te suit du regard quand il est éveillé et tranquille
  const calme = !loco.actif && (courante === actions.attente || courante === actions.assis) && pointeur.sol;
  vivant.poids = THREE.MathUtils.damp(vivant.poids, calme ? 1 : 0, 2.5, dt);
  if (vivant.poids > 0.01 && pointeur.sol) {
    const tete = BONE.tete.getWorldPosition(v3);
    const lacet = enrouler(Math.atan2(-(pointeur.sol.z - tete.z), pointeur.sol.x - tete.x) - R.cap);
    const cible = Math.max(-0.9, Math.min(0.9, lacet));
    vivant.regardY = THREE.MathUtils.damp(vivant.regardY, cible, 4, dt);
  }
  const ry = vivant.regardY * vivant.poids;
  BONE.cou.quaternion.premultiply(qTmp.setFromAxisAngle(axeY, ry * 0.45));
  BONE.tete.quaternion.premultiply(qTmp.setFromAxisAngle(axeY, ry * 0.55));
  // Tête penchée, curieuse, quand on l'appelle
  if (vivant.pencheT > 0) vivant.pencheT -= dt;
  vivant.penche = THREE.MathUtils.damp(vivant.penche, vivant.pencheT > 0 ? 0.32 : 0, 5, dt);
  BONE.tete.quaternion.multiply(qTmp.setFromAxisAngle(axeX, vivant.penche));
  // Clignement d'yeux
  vivant.clin -= dt;
  if (vivant.clin < -0.13) vivant.clin = 2.5 + Math.random() * 4;
  if (vivant.clin < 0) for (const o of yeux) o.scale.y *= 0.15;
}

// ===================== Les pattes : de vrais appuis au sol (IK à deux os) =====================
// Debout ou en marche, chaque patte pose son pied à un endroit du sol et ne glisse plus :
// le pied reste planté pendant l'appui, puis se lève en arc et vise l'endroit où il doit retomber.
const PATTES = [
  { haut: "epauleG", bas: "coudeG", bout: "poignetG", avant: true, neutre: V(0.31, 0.085, -0.085), dec: 0.25, pole: V(-1, -0.15, 0) },
  { haut: "epauleD", bas: "coudeD", bout: "poignetD", avant: true, neutre: V(0.31, 0.085, 0.085), dec: 0.75, pole: V(-1, -0.15, 0) },
  { haut: "cuisseG", bas: "jarretG", bout: "piedG", avant: false, neutre: V(-0.43, 0.1, -0.1), dec: 0, pole: V(1, -0.15, 0) },
  { haut: "cuisseD", bas: "jarretD", bout: "piedD", avant: false, neutre: V(-0.43, 0.1, 0.1), dec: 0.5, pole: V(1, -0.15, 0) },
].map((j) => ({ ...j, pose: new THREE.Vector3(), depart: new THREE.Vector3(), vol: false, s: 0, duree: 0.3, arc: 0 }));
const pas = { poids: 0, phase: 0, init: false };
const k1 = new THREE.Vector3(), k2 = new THREE.Vector3(), k3 = new THREE.Vector3(), k4 = new THREE.Vector3(), k5 = new THREE.Vector3(), k6 = new THREE.Vector3(), k7 = new THREE.Vector3();
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qp = new THREE.Quaternion();
const neutreMonde = (j, out) => out.copy(j.neutre).applyMatrix4(renard.matrixWorld);
function viser(os, enfant, vers, w) {
  os.getWorldPosition(k4);
  qa.setFromUnitVectors(k5.copy(enfant).sub(k4).normalize(), k6.copy(vers).sub(k4).normalize());
  os.getWorldQuaternion(qb).premultiply(qa);
  os.parent.getWorldQuaternion(qp).invert(); qb.premultiply(qp);
  os.quaternion.slerp(qb, w); os.updateMatrixWorld(true);
}
function resoudre(j, w) {
  const A = BONE[j.haut], B = BONE[j.bas], Cb = BONE[j.bout];
  const S = A.getWorldPosition(k1), Bw = B.getWorldPosition(k2), Cw = Cb.getWorldPosition(k3);
  const L1 = S.distanceTo(Bw), L2 = Bw.distanceTo(Cw);
  const dir = k7.copy(j.pose).sub(S); const d = Math.max(0.02, Math.min(dir.length(), (L1 + L2) * 0.995)); dir.normalize();
  const pole = j.pole.clone().applyQuaternion(renard.quaternion); pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  const x = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - x * x));
  const S0 = S.clone(), genou = S0.clone().addScaledVector(dir, x).addScaledVector(pole, h), cible = S0.clone().addScaledVector(dir, d);
  viser(A, Bw.clone(), genou, w);
  viser(B, Cb.getWorldPosition(k3).clone(), cible, w);
  // Le pied reste à plat au sol ; en l'air, la patte avant se replie, l'arrière se détend
  qb.copy(renard.quaternion).multiply(qa.setFromAxisAngle(axeZ, j.avant ? -1.55 * j.arc : -0.4 * j.arc));
  Cb.parent.getWorldQuaternion(qp).invert(); qb.premultiply(qp);
  Cb.quaternion.slerp(qb, w); Cb.updateMatrixWorld(true);
}
function pattes(dt) {
  const veut = corps === "debout" && (loco.actif || courante === actions.attente || courante === actions.renifle) ? 1 : 0;
  pas.poids = THREE.MathUtils.damp(pas.poids, veut, veut ? 5 : 14, dt);
  if (pas.poids < 0.003) { pas.init = false; return; }
  renard.updateMatrixWorld(true);
  if (!pas.init) { for (const j of PATTES) { neutreMonde(j, j.pose); j.vol = false; j.arc = 0; } pas.init = true; }
  const L = 0.34 * ECHELLE, seuil = 0.03;
  const demande = R.vitesse + Math.abs(R.vitesseRot) * 0.3 * ECHELLE;
  const avant = new THREE.Vector3(Math.cos(R.cap), 0, -Math.sin(R.cap));
  const ancienne = pas.phase;
  if (demande > seuil) pas.phase += (dt * demande) / L;
  const unEnVol = PATTES.some((j) => j.vol);
  for (const j of PATTES) {
    const n = neutreMonde(j, new THREE.Vector3());
    if (!j.vol) {
      const u0 = (ancienne + j.dec) % 1, u1 = (pas.phase + j.dec) % 1;
      const leve = demande > seuil && (u1 >= u0 ? u0 < 0.6 && u1 >= 0.6 : u0 < 0.6 || u1 >= 0.6);
      const derive = demande <= seuil && !unEnVol && j.pose.distanceTo(n) > 0.06 * ECHELLE;
      if (leve || derive) { j.vol = true; j.s = 0; j.depart.copy(j.pose); j.duree = demande > seuil ? THREE.MathUtils.clamp((0.4 * L) / demande, 0.16, 0.42) : 0.26; }
    }
    if (j.vol) {
      j.s = Math.min(1, j.s + dt / j.duree);
      const reste = (1 - j.s) * j.duree;
      const cible = n.clone().addScaledVector(avant, R.vitesse * reste + 0.3 * L * Math.min(1, R.vitesse / VMAX));
      j.pose.lerpVectors(j.depart, cible, doux(j.s));
      j.arc = Math.sin(Math.PI * j.s);
      j.pose.y = n.y + j.arc * (j.avant ? 0.05 : 0.06) * ECHELLE * Math.min(1, 0.45 + demande / VMAX);
      if (j.s >= 1) { j.vol = false; j.arc = 0; j.pose.y = n.y; }
    }
    resoudre(j, pas.poids);
  }
  actions.marche.time = pas.phase % 1;
}

// ===================== Il vit sa vie =====================
let corps = "boule", jeton = 0, autonome = true, occupe = false;
const ANNULE = Symbol("annule");
const statutEl = $(".jardin-statut");
let texteStatut = "";
function dire(t) {
  if (t === texteStatut) return; texteStatut = t;
  statutEl.classList.add("change");
  setTimeout(() => { statutEl.textContent = t; statutEl.classList.remove("change"); }, 220);
}
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
function garde(j) { if (j !== jeton) throw ANNULE; }
async function versDebout(j) {
  if (corps === "boule") { dire("Il se réveille"); await jouer("reveil", 0.5); corps = "couche"; garde(j); dire("Il s'étire"); await jouer("etirement", 0.4); corps = "debout"; }
  else if (corps === "couche") { await jouer("seLeve", 0.35); corps = "debout"; }
  else if (corps === "assis") { await jouer("seRedresse", 0.3); corps = "debout"; }
  if (courante !== actions.attente) { await jouer("attente", 0.35); await attendre(380); }
}
async function versBoule(j) {
  await versDebout(j); garde(j);
  dire("Il fait son petit tour avant de se coucher");
  await tourner(1.25); garde(j);
  await jouer("seCouche", 0.3); corps = "couche";
  await jouer("seLove", 0.25); corps = "boule";
  await jouer("dort", 0.4); dire("Il dort en boule");
}
function pointLibre() { for (let i = 0; i < 40; i++) { const x = (Math.random() * 2 - 1) * 3.4, z = (Math.random() * 2 - 1) * 3.4; if (libre(x, z, 0.5)) return [x, z]; } return [0.8, 0.8]; }
const SEQUENCES = {
  async dodo(j) {
    if (corps === "boule") return;
    await versDebout(j); garde(j);
    if (Math.hypot(renard.position.x - NID.x, renard.position.z - NID.z) > 0.3) { dire("Il rentre au nid"); await allerA(NID.x, NID.z); garde(j); }
    await versBoule(j);
  },
  async etire(j) {
    if (corps === "boule") { dire("Il se réveille"); await jouer("reveil", 0.5); corps = "couche"; garde(j); }
    dire("Il s'étire");
    if (corps === "couche") await jouer("etirement", 0.4);
    else { if (corps === "assis") await jouer("seRedresse", 0.3); await jouer("etirementDebout", 0.35); }
    corps = "debout"; await jouer("attente", 0.35); dire("Il regarde autour de lui");
  },
  async marche(j) {
    await versDebout(j); garde(j);
    dire("Il se promène");
    const [x, z] = pointLibre(); await allerA(x, z); garde(j);
    dire("Il regarde autour de lui");
  },
  async assis(j) {
    if (corps === "assis") return;
    await versDebout(j); garde(j);
    await jouer("sAssoit", 0.3); corps = "assis"; await jouer("assis", 0.3); dire("Il est assis, tranquille");
  },
  async renifle(j) {
    await versDebout(j); garde(j);
    dire("Il a senti quelque chose");
    const choix = Math.random() < 0.5 ? BUISSONS[Math.floor(Math.random() * BUISSONS.length)] : [...FLEURS[Math.floor(Math.random() * FLEURS.length)], 0];
    const [bx, bz, br] = choix, ax = -bx, az = -bz, l = Math.hypot(ax, az) || 1;
    let tx = bx + (ax / l) * (br + 0.55), tz = bz + (az / l) * (br + 0.55);
    if (!libre(tx, tz, 0.1)) [tx, tz] = pointLibre();
    await allerA(tx, tz, Math.atan2(-(bz - tz), bx - tx)); garde(j);
    dire("Il renifle"); await jouer("renifle", 0.5); await attendre(4200); garde(j);
    await jouer("attente", 0.5); dire("Il regarde autour de lui");
  },
};
async function lancer(nom) {
  const j = ++jeton;
  if (loco.actif) stopperLoco();
  while (occupe) { await attendre(60); if (j !== jeton) return; }
  occupe = true;
  try { await SEQUENCES[nom](j); } catch (e) { if (e !== ANNULE) console.error(e); } finally { occupe = false; }
}
async function vie() {
  while (true) {
    await attendre(5000 + Math.random() * 5000);
    if (!actif || !autonome || occupe) continue;
    const r = Math.random(), nuit = etat.moment === "nuit";
    if (corps === "boule") { if (r < (nuit ? 0.15 : 0.5)) lancer(Math.random() < 0.5 ? "etire" : "marche"); }
    else if (r < 0.35) lancer("marche");
    else if (r < 0.6) lancer("renifle");
    else if (r < (nuit ? 0.7 : 0.82)) lancer("assis");
    else lancer("dodo");
  }
}

// ===================== Le monde autour : heure et saison =====================
const MOMENTS = {
  matin: { fond: ["#f8d6c0", "#fcefe0"], ciel: [0xffead8, 0x8d9c6c, 1.25], soleil: [0xffdcb4, 2.3, [-6, 5, 5]], nuit: 0 },
  jour: { fond: ["#b9d7e4", "#f1f1e2"], ciel: [0xeef5ff, 0x80a066, 1.35], soleil: [0xfff4e4, 2.7, [-4, 9, 5]], nuit: 0 },
  soir: { fond: ["#eeb08a", "#f8dcc0"], ciel: [0xffe2c8, 0x8a8f70, 1.45], soleil: [0xffc08e, 2.1, [6, 5, 6]], nuit: 0 },
  nuit: { fond: ["#1c2140", "#3a3e62"], ciel: [0x7280b8, 0x2a3040, 0.75], soleil: [0xa8bbff, 0.9, [-3, 9, 4]], nuit: 1 },
};
const SAISONS = {
  printemps: { herbe: 0xa3c978, feuilles: [0xa6cf7e, 0xf2c4cf, 0x92c070], buisson: [0x75a35a, 0x86b465], chute: [0xf4c4cf, 0xf8dbe2], fleurs: true },
  ete: { herbe: 0x95bf68, feuilles: [0x6fa35a, 0x5e9450, 0x7cad5e], buisson: [0x6a9a52, 0x79a95b], chute: null, fleurs: true },
  automne: { herbe: 0xbfc386, feuilles: [0xe3a356, 0xd9774a, 0xc8603e], buisson: [0xb98a4c, 0xc89a55], chute: [0xe3a35a, 0xd9774a, 0xc9603e], fleurs: true },
  hiver: { herbe: 0xeef2f3, feuilles: null, buisson: [0xdfe6ea, 0xeef2f4], chute: [0xffffff], fleurs: false },
};
const etat = { moment: "soir", saison: "automne" };
const ambiance = { fondA: new THREE.Color(), fondB: new THREE.Color(), cielH: new THREE.Color(), cielS: new THREE.Color(), cielI: 1, solC: new THREE.Color(), solI: 1, dir: V(0, 1, 0), nuit: 0 };
const versCible = () => {
  const m = MOMENTS[etat.moment];
  return { fondA: new THREE.Color(m.fond[0]), fondB: new THREE.Color(m.fond[1]), cielH: new THREE.Color(m.ciel[0]), cielS: new THREE.Color(m.ciel[1]), cielI: m.ciel[2], solC: new THREE.Color(m.soleil[0]), solI: m.soleil[1], dir: V(...m.soleil[2]).normalize(), nuit: m.nuit };
};
let cibleAmb = versCible();
Object.assign(ambiance, { ...cibleAmb, fondA: cibleAmb.fondA.clone(), fondB: cibleAmb.fondB.clone(), cielH: cibleAmb.cielH.clone(), cielS: cibleAmb.cielS.clone(), solC: cibleAmb.solC.clone(), dir: cibleAmb.dir.clone() });
function majAmbiance(dt) {
  const k = 1 - Math.exp(-dt * 2.5);
  for (const c of ["fondA", "fondB", "cielH", "cielS", "solC"]) ambiance[c].lerp(cibleAmb[c], k);
  ambiance.dir.lerp(cibleAmb.dir, k).normalize();
  for (const c of ["cielI", "solI", "nuit"]) ambiance[c] = lerp(ambiance[c], cibleAmb[c], k);
  ciel.color.copy(ambiance.cielH); ciel.groundColor.copy(ambiance.cielS); ciel.intensity = ambiance.cielI;
  soleil.color.copy(ambiance.solC); soleil.intensity = ambiance.solI; soleil.position.copy(ambiance.dir).multiplyScalar(14);
  matFeu.emissiveIntensity = ambiance.nuit * 1.6; lanterneLumiere.intensity = ambiance.nuit * 6;
  $(".jardin-etoiles").style.opacity = ambiance.nuit.toFixed(3);
  lucioles.visible = ambiance.nuit > 0.3;
}
let couleursChute = null;
function appliquerSaison() {
  const s = SAISONS[etat.saison];
  matHerbe.color.set(s.herbe);
  const base = new THREE.Color(s.herbe).multiplyScalar(0.9), c = new THREE.Color();
  for (let i = 0; i < NB_HERBE; i++) herbe.setColorAt(i, c.copy(base).multiplyScalar(brins[i]));
  herbe.instanceColor.needsUpdate = true;
  feuillage.visible = !!s.feuilles;
  if (s.feuilles) matsFeuilles.forEach((m, i) => m.color.set(s.feuilles[i]));
  matBuisson.color.set(s.buisson[0]); matBuisson2.color.set(s.buisson[1]);
  fleurs.visible = tiges.visible = s.fleurs;
  matEau.color.set(etat.saison === "hiver" ? 0xcfe2ea : 0x86b9c4);
  couleursChute = s.chute;
  chute.visible = !!s.chute && !reduit;
  if (s.chute) for (let i = 0; i < NB_CHUTE; i++) chute.setColorAt(i, c.set(s.chute[i % s.chute.length]));
  if (chute.instanceColor) chute.instanceColor.needsUpdate = true;
}

// ===================== Interactions =====================
const rayon = new THREE.Raycaster(), ndc = new THREE.Vector2(), planSol = new THREE.Plane(V(0, 1, 0), 0);
function versNdc(e) { const r = toile.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); rayon.setFromCamera(ndc, camera); }
let glisse = null;
// Sur l'écran de repos, on ne le touche pas : le moindre mouvement de souris réveille l'app.
function quandOnLeTouche() {
  if (corps === "boule" && !occupe) { lancer("etire"); return; }
  if (occupe && loco.actif) return;
  if (corps === "assis" && !occupe) { vivant.pencheT = 1.6; dire("Il penche la tête"); return; }
  if (!occupe) { (async () => { await lancer("assis"); vivant.pencheT = 1.6; dire("Il te regarde"); })(); }
}
// ===================== La boucle =====================
const timer = new THREE.Timer(); timer.connect(document);
const zzz = $(".jardin-zzz");
let prochainRond = 3, premier = true;
// Économe : 30 images/s quand il dort et que rien ne bouge, rien du tout quand la scène est cachée
let visible = true, derniere = 0;
const horloge = { fixe: 0, t: 0, n: 0 };
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(sceneEl);
function image(now) {
  if (!actif || !visible || document.hidden) return;
  const calme = corps === "boule" && !occupe;
  if (now - derniere < 1000 / (calme ? 20 : 30) - 2) return;
  derniere = now;
  timer.update();
  const dt = horloge.fixe || Math.min(timer.getDelta(), 0.05), t = horloge.fixe ? (horloge.t += horloge.fixe) : timer.getElapsed(); horloge.n++;
  mixer.update(dt);
  majLoco(dt);
  couche(dt, t);
  pattes(dt);
  vent.uTemps.value = t;
  vent.uRenard.value.set(renard.position.x, renard.position.z);
  // La vue tourne très lentement autour de l'île (un tour en trois minutes) : rien ne reste figé
  // au même endroit de l'écran, l'OLED ne marque pas.
  cam.yawCible += dt * 0.035;
  cam.yaw = THREE.MathUtils.damp(cam.yaw, cam.yawCible, 6, dt);
  cam.cible.x = THREE.MathUtils.damp(cam.cible.x, renard.position.x * 0.3, 0.8, dt);
  cam.cible.z = THREE.MathUtils.damp(cam.cible.z, renard.position.z * 0.3, 0.8, dt);
  placerCamera();
  majAmbiance(dt);
  feuillage.rotation.z = Math.sin(t * 0.7) * 0.02 * vent.uVent.value; feuillage.rotation.x = Math.sin(t * 0.53) * 0.015 * vent.uVent.value;
  // Petits ronds sur l'étang
  prochainRond -= dt;
  if (prochainRond < 0 && etat.saison !== "hiver") {
    const r = ronds.find((x) => x.userData.t > 2.5);
    if (r) { const a = Math.random() * 6.3, d = Math.random() * 0.6; r.position.x = ETANG.x + Math.cos(a) * d * ETANG.rx; r.position.z = ETANG.z + Math.sin(a) * d * ETANG.rz; r.userData.t = 0; }
    prochainRond = 2 + Math.random() * 4;
  }
  for (const r of ronds) { r.userData.t += dt; const u = r.userData.t / 2.5; r.scale.setScalar(0.05 + u * 0.35); r.material.opacity = u < 1 ? (1 - u) * 0.5 : 0; }
  // Ce qui tombe du ciel
  if (chute.visible) {
    const neige = etat.saison === "hiver";
    flocons.forEach((f, i) => {
      f.y -= f.v * dt * (neige ? 0.8 : 1); f.x += Math.sin(t * 0.8 + f.o) * dt * 0.25; f.r += dt * (neige ? 0.3 : 1.5);
      if (f.y < 0.02) { f.y = 5 + Math.random() * 2; f.x = (Math.random() * 2 - 1) * 4.6; f.z = (Math.random() * 2 - 1) * 4.6; }
      q.setFromEuler(new THREE.Euler(f.r, f.r * 0.7, 0));
      const s = neige ? 0.45 : 1;
      chute.setMatrixAt(i, m4.compose(v3.set(f.x, f.y, f.z), q, s3.set(s, s, s)));
    });
    chute.instanceMatrix.needsUpdate = true;
  }
  if (lucioles.visible) {
    lucs.forEach((l, i) => {
      const a = 0.6 + Math.sin(t * 2 + l.o) * 0.4;
      lucioles.setMatrixAt(i, m4.compose(v3.set(l.x + Math.sin(t * 0.5 + l.o) * 0.4, l.y + Math.sin(t * 0.9 + l.o) * 0.2, l.z + Math.cos(t * 0.4 + l.o) * 0.4), q.identity(), s3.setScalar(a)));
    });
    lucioles.instanceMatrix.needsUpdate = true;
  }
  renderer.render(scene, camera);
  // Les « z » au-dessus de sa tête quand il dort
  const dort = corps === "boule" && !occupe;
  zzz.style.opacity = dort ? 1 : 0;
  if (dort) { BONE.tete.getWorldPosition(v3); v3.y += 0.25; v3.project(camera); const r = toile.getBoundingClientRect(); zzz.style.transform = `translate(${(v3.x * 0.5 + 0.5) * r.width}px, ${(-v3.y * 0.5 + 0.5) * r.height - 10}px)`; }
  if (premier) { premier = false; toile.classList.add("pret"); }
}

const h = new Date().getHours(), mois = new Date().getMonth();
etat.moment = h < 6 || h >= 21 ? "nuit" : h < 10 ? "matin" : h < 17 ? "jour" : "soir";
etat.saison = mois < 2 || mois === 11 ? "hiver" : mois < 5 ? "printemps" : mois < 8 ? "ete" : "automne";
cibleAmb = versCible(); Object.assign(ambiance, { cielI: cibleAmb.cielI, solI: cibleAmb.solI, nuit: cibleAmb.nuit }); ambiance.fondA.copy(cibleAmb.fondA); ambiance.fondB.copy(cibleAmb.fondB); ambiance.cielH.copy(cibleAmb.cielH); ambiance.cielS.copy(cibleAmb.cielS); ambiance.solC.copy(cibleAmb.solC); ambiance.dir.copy(cibleAmb.dir);
appliquerSaison();
// L'heure et la saison suivent la vraie vie, toutes seules
setInterval(() => {
  const h = new Date().getHours(), mois = new Date().getMonth();
  const m = h < 6 || h >= 21 ? "nuit" : h < 10 ? "matin" : h < 17 ? "jour" : "soir";
  const s = mois < 2 || mois === 11 ? "hiver" : mois < 5 ? "printemps" : mois < 8 ? "ete" : "automne";
  if (m !== etat.moment) { etat.moment = m; cibleAmb = versCible(); }
  if (s !== etat.saison) { etat.saison = s; appliquerSaison(); }
}, 5 * 60 * 1000);
new ResizeObserver(taille).observe(sceneEl);
taille();
vie();
// L'écran de repos l'allume et l'éteint : rien ne tourne quand il est caché.
return {
  demarrer() { if (actif) return; actif = true; taille(); renderer.setAnimationLoop(image); },
  arreter() { actif = false; renderer.setAnimationLoop(null); },
};
const __debug = { THREE, renard, BONE, actions, mixer, jouer, lancer, cam, CLIPS, clip, poses: { DEBOUT, ASSIS, COUCHE, BOULE, SALUT, ARRIERE, RENIFLE }, etat, renderer, scene, camera, setAuto: (v) => (autonome = v), timer, horloge, allerA, tourner, R };

}
