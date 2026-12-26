import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";


/* ====================================================================
   1.  MOTOR MODELS
   ==================================================================== */
const TF = 0.004;                        // friction torque (N·m)
const DC = {
  pm: {
    name: "Permanent magnet (PM)",
    note: "The stator field comes from magnets. The torque-speed graph is a straight line.",
    solve(V, T) {                        // R = 2 ohm, K = 0.05
      const R = 2, K = 0.05;
      const Tt = T + TF;
      let I = Tt / K, w = (V - I * R) / K;
      if (w <= 0) { w = 0; I = V / R; }
      return { I, w, K, Ia: I, If: 0, R };
    },
  },
  series: {
    name: "Series-wound",
    note: "The field coil is in series with the armature. Very large torque at low speed. Never run it with no load.",
    solve(V, T) {                        // K = c*I, R = 1 ohm
      const R = 1.0, c = 0.02;
      const Tt = T + TF;
      let I = Math.sqrt(Tt / c);
      let w = (V - I * R) / (c * I);
      if (w <= 0) { w = 0; I = V / R; }
      return { I, w, K: c * I, Ia: I, If: I, R };
    },
  },
  shunt: {
    name: "Shunt-wound",
    note: "The field coil is in parallel with the armature. The speed stays almost constant when the load changes.",
    solve(V, T) {                        // Rf = 60, K = 0.25*If, Ra = 0.25
      const Ra = 0.25, Rf = 60;
      const If = V / Rf, K = 0.25 * If;
      const Tt = T + TF;
      if (K < 1e-6) return { I: If, w: 0, K, Ia: 0, If, R: Ra };
      let Ia = Tt / K, w = (V - Ia * Ra) / K;
      if (w <= 0) { w = 0; Ia = V / Ra; }
      return { I: Ia + If, w, K, Ia, If, R: Ra };
    },
  },
  compound: {
    name: "Compound-wound",
    note: "Uses a series and a shunt field coil. Good starting torque and a safe no-load speed.",
    solve(V, T) {                        // K = Ksh + cs*Ia
      const R = 0.6, Rf = 60, cs = 0.006;
      const If = V / Rf, Ksh = 0.175 * If;
      const Tt = T + TF;
      const a = cs, b = Ksh, cc = -Tt;
      let Ia = (-b + Math.sqrt(b * b - 4 * a * cc)) / (2 * a);
      let K = Ksh + cs * Ia;
      let w = (V - Ia * R) / K;
      if (w <= 0) { w = 0; Ia = V / R; K = Ksh + cs * Ia; }
      return { I: Ia + If, w, K, Ia, If, R };
    },
  },
};
const RUNAWAY = 600;                      // rad/s, above this the series motor is "out of control"

function dcState(type, V, T) {
  const s = DC[type].solve(V, T);
  const stalled = s.w === 0 && V > 0;
  const Tout = stalled ? Math.min(T, s.K * s.Ia) : T;
  const Pm = Tout * s.w, Pe = V * s.I;
  return { ...s, V, T, stalled, Eb: s.K * s.w, Pm, Pe, eta: Pe > 0 ? Pm / Pe : 0,
           Tdev: stalled ? s.K * s.Ia - TF : T };
}

/* AC: four-pole induction motor, Kloss curve, Tmax = 20 N·m, sm = 0.2 */
const TMAX = 20, SM = 0.2;
function acTorque(s) { return s <= 0 ? 0 : 2 * TMAX / (s / SM + SM / s); }
function acSolve(T) {
  if (T <= 0.02) return { s: 0.001, ok: true };
  if (T > TMAX) return { s: 1, ok: false };
  const r = TMAX / T;
  return { s: SM * (r - Math.sqrt(r * r - 1)), ok: true };
}


const TEMPLATE = `
<div class="ml-modes" role="group" aria-label="Motor family">
  <button type="button" data-tab="dc" class="on" aria-pressed="true">DC motor</button>
  <button type="button" data-tab="ac" aria-pressed="false">AC induction motor</button>
</div>
<div class="ml-main">
  <div class="ml-left">
  <section id="ml-viewWrap" class="ml-viewwrap" aria-label="3D view of the motor">
    <div id="ml-view" class="ml-view"></div>
    <svg id="ml-lines" class="ml-lines" aria-hidden="true"></svg><div id="ml-labels" class="ml-labels"></div>
    <div class="ml-toolbar">
      <label><input type="checkbox" id="ml-tLabels" checked> Labels</label>
      <label><input type="checkbox" id="ml-tCurrent" checked> Current</label>
      <label id="ml-lblForces"><input type="checkbox" id="ml-tForces" checked> Forces</label>
      <label><input type="checkbox" id="ml-tField"> Field</label>
      <label><input type="checkbox" id="ml-tCut" checked> Cut open</label>
      <label>Explode <input type="range" id="ml-tExplode" min="0" max="1" step="0.01" value="0" aria-label="Explode the motor"></label>
      <button type="button" id="ml-tReset">Reset view</button>
    </div>
    <div class="ml-speedtag" id="ml-speedtag">Animation is slowed down so you can see it turn.</div>
    <div class="ml-hint">Drag to turn · Scroll to zoom · Click a part</div>
  </section>
  <div class="ml-legend" id="ml-legend"></div>
  <div class="card ml-tour">
    <div class="ml-tbar">
      <button type="button" class="ml-go" id="ml-tourGo">How it works, step by step</button>
      <button type="button" id="ml-play" aria-pressed="false">Pause</button>
      <button type="button" id="ml-slow" aria-pressed="false">Slow motion</button>
    </div>
    <div id="ml-tourBox" class="ml-hidden">
      <p class="ml-h" id="ml-tourN"></p>
      <div aria-live="polite"><p class="ml-tourh" id="ml-tourH"></p><p class="ml-tourp" id="ml-tourP"></p></div>
      <canvas class="ml-waves" id="ml-waves" role="img" aria-label="The three phase currents against time"></canvas>
      <div class="ml-tbar"><button type="button" id="ml-tPrev">Previous</button><button type="button" class="ml-go" id="ml-tNext">Next</button><button type="button" id="ml-tEnd">Close</button></div>
    </div>
  </div>
  </div>

  <aside id="ml-dcPanel" class="ml-side">
    <div class="card">
      <p class="ml-h">Motor type</p>
      <div class="ml-seg" data-ml="dcType">
        <button type="button" data-t="pm" class="on" aria-pressed="true">PM</button>
        <button type="button" data-t="series" aria-pressed="false">Series</button>
        <button type="button" data-t="shunt" aria-pressed="false">Shunt</button>
        <button type="button" data-t="compound" aria-pressed="false">Compound</button>
      </div>
      <svg class="ml-circ" id="ml-circ" viewBox="0 0 360 120" role="img" aria-label="Circuit of the selected motor"></svg>
      <p class="ml-note" id="ml-typeNote"></p>
    </div>
    <div class="card">
      <p class="ml-h">Controls</p>
      <div class="ml-row"><label for="ml-vin">Supply V<sub>in</sub></label>
        <input type="range" id="ml-vin" min="0" max="24" step="0.5" value="12"><output id="ml-vinO">12.0 V</output></div>
      <div class="ml-row"><label for="ml-load">Load torque T</label>
        <input type="range" id="ml-load" min="0" max="0.5" step="0.005" value="0.10"><output id="ml-loadO">0.100 N·m</output></div>
      <div class="ml-btns">
        <button type="button" id="ml-bNoLoad">No load</button>
        <button type="button" id="ml-bHalf">Half of stall</button>
        <button type="button" id="ml-bStall">Hold the shaft (stall)</button>
      </div>
      <div class="ml-warn red" id="ml-wRun" role="status"></div>
      <div class="ml-warn amb" id="ml-wStall" role="status"></div>
    </div>
    <div class="card">
      <p class="ml-h">What the motor does now</p>
      <div class="ml-grid">
        <div class="ml-kpi"><b id="ml-kRpm">0</b><span>speed n (rpm)</span></div>
        <div class="ml-kpi"><b id="ml-kW">0</b><span>speed ω (rad/s)</span></div>
        <div class="ml-kpi o"><b id="ml-kI">0</b><span>current I (A)</span></div>
        <div class="ml-kpi o"><b id="ml-kE">0</b><span>back EMF (V)</span></div>
        <div class="ml-kpi g"><b id="ml-kPm">0</b><span>P<sub>mech</sub> (W)</span></div>
        <div class="ml-kpi g"><b id="ml-kPe">0</b><span>P<sub>elec</sub> (W)</span></div>
        <div class="ml-kpi g"><b id="ml-kEta">0</b><span>efficiency η (%)</span></div>
        <div class="ml-kpi"><b id="ml-kT">0</b><span>torque T (N·m)</span></div>
      </div>
    </div>
    <div class="card">
      <div class="ml-charttabs" data-ml="dcChartTabs">
        <button type="button" data-c="sp" class="on" aria-pressed="true">Speed and current</button>
        <button type="button" data-c="pe" aria-pressed="false">Power and efficiency</button>
      </div>
      <canvas class="ml-chart" id="ml-dcChart" role="img" aria-label="Graph of speed, current, power and efficiency against load torque"></canvas>
    </div>
    <div class="card ml-info" id="ml-info">
      <p class="ml-infoh" id="ml-infoH">Click a part of the motor</p>
      <p id="ml-infoP">Each part has a short note. Try the commutator and the brushes.</p>
    </div>
  </aside>

  <aside id="ml-acPanel" class="ml-side ml-hidden">
    <div class="card">
      <p class="ml-h">Three-phase supply</p>
      <div class="ml-seg" data-ml="acF">
        <button type="button" data-f="50" class="on" aria-pressed="true">50 Hz</button>
        <button type="button" data-f="60" aria-pressed="false">60 Hz</button>
      </div>
      <p class="ml-note" style="margin-top:8px">A four-pole motor. Its stator field turns at the synchronous speed n<sub>S</sub>.</p>
      <div class="ml-row"><label for="ml-acLoad">Load torque</label>
        <input type="range" id="ml-acLoad" min="0" max="26" step="0.1" value="8"><output id="ml-acLoadO">8.0 N·m</output></div>
      <div class="ml-btns">
        <button type="button" id="ml-aNo">No load</button>
        <button type="button" id="ml-aRated">Normal load</button>
        <button type="button" id="ml-aPull">Past pull-out</button>
      </div>
      <div class="ml-warn red" id="ml-wPull" role="status"></div>
    </div>
    <div class="card">
      <p class="ml-h">What the motor does now</p>
      <div class="ml-grid">
        <div class="ml-kpi"><b id="ml-aNs">0</b><span>field speed n<sub>S</sub> (rpm)</span></div>
        <div class="ml-kpi o"><b id="ml-aNr">0</b><span>rotor speed n<sub>R</sub> (rpm)</span></div>
        <div class="ml-kpi g"><b id="ml-aS">0</b><span>slip s (%)</span></div>
        <div class="ml-kpi"><b id="ml-aT">0</b><span>torque (N·m)</span></div>
      </div>
      <p class="ml-note" style="margin-top:10px"><span class="ml-eq">s</span> = (<span class="ml-eq">n</span><sub>S</sub> − <span class="ml-eq">n</span><sub>R</sub>) / <span class="ml-eq">n</span><sub>S</sub></p>
    </div>
    <div class="card">
      <canvas class="ml-chart" id="ml-acChart" role="img" aria-label="Torque-speed curve of the induction motor"></canvas>
    </div>
    <div class="card ml-info" id="ml-infoAC">
      <p class="ml-infoh" id="ml-infoHA">How it works</p>
      <p id="ml-infoPA">The three coil currents rise and fall one after another. Together they make a magnetic field that turns (red N and blue S). The field induces currents in the rotor bars, and the rotor is pulled along, a little slower than the field.</p>
    </div>
  </aside>
</div>
`;

function mount(host) {
  host.innerHTML = TEMPLATE;
  const $ = id => host.querySelector("#ml-" + id);
  const tog = (btn, on) => { btn.classList.toggle("on", on); btn.setAttribute("aria-pressed", on); };
/* ====================================================================
   2.  THREE.JS SCENE
   ==================================================================== */
const view = $("view");
let renderer, noGL = false;
try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
catch (err) { noGL = true; renderer = null; view.innerHTML = '<p class="ml-nogl">The 3D view needs WebGL. It is not available in this browser. The controls and the graphs still work.</p>'; }
if (!renderer) renderer = { domElement: document.createElement("canvas"), setSize() {}, setPixelRatio() {}, render() {}, dispose() {}, forceContextLoss() {} };
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
if (!noGL) view.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
const HOME = new THREE.Vector3(5.9, 3.5, 7.5), AIM = new THREE.Vector3(0.72, -0.38, 0);
camera.position.copy(HOME);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.target.copy(AIM); controls.minDistance = 3; controls.maxDistance = 20;

if (!noGL) {                               // soft room light, so that metal looks like metal
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  const pm = new THREE.PMREMGenerator(renderer), env = new RoomEnvironment();
  scene.environment = pm.fromScene(env, 0.04).texture; pm.dispose();
}
scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c2cc, 0.7));
const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(5, 8, 6); scene.add(sun);
const fill = new THREE.DirectionalLight(0xffffff, 0.4); fill.position.set(-6, 2, -4); scene.add(fill);

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, metalness: o.m ?? 0.5,
  roughness: o.r ?? 0.45, transparent: o.op !== undefined, opacity: o.op ?? 1,
  side: o.side ?? THREE.FrontSide, emissive: o.em ?? 0x000000 });
const MAT = {
  steel: () => M(0xb8c0c8, { m: 0.8, r: 0.3 }),
  iron: () => M(0x7d8791, { m: 0.6, r: 0.5 }),
  copper: () => M(0xc8763a, { m: 0.7, r: 0.35 }),
  graphite: () => M(0x30353a, { m: 0.1, r: 0.8 }),
  brass: () => M(0xc9a54a, { m: 0.8, r: 0.3 }),
};

/* parts registry: name -> {objs, info, label anchor fn, colour} */
const parts = {};
function reg(key, title, text, color, objs, anchor) {
  parts[key] = { title, text, color, objs, anchor };
  objs.forEach(o => o.traverse(c => { if (c.isMesh) c.userData.part = key; }));
}

/* ---------- helpers ----------
   Angle a is measured in the y-z plane: a = 0 is the top, a = 90° is the front (toward the viewer). */
const RAD = Math.PI / 180;
function along(mesh) { mesh.rotation.z = Math.PI / 2; return mesh; }   // cylinder axis -> x
const polar = (x, r, a) => new THREE.Vector3(x, r * Math.cos(a), r * Math.sin(a));
function sector(rIn, rOut, a0, a1, len, mat, bevel = 0) {             // a piece of a ring, angles in degrees
  const t0 = (a0 + 90) * RAD, t1 = (a1 + 90) * RAD, sh = new THREE.Shape();
  sh.absarc(0, 0, rOut, t0, t1, false); sh.absarc(0, 0, rIn, t1, t0, true);
  const g = new THREE.ExtrudeGeometry(sh, { depth: len - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 32 });
  g.translate(0, 0, -(len - 2 * bevel) / 2);
  const m = new THREE.Mesh(g, mat); m.rotation.y = Math.PI / 2; return m;
}
function turned(profile, mat, a0, a1, capMat) {                       // a closed profile [x, r] turned around the shaft, from a0 to a1 degrees
  const g = new THREE.Group(), full = a1 - a0 >= 360;
  profile.forEach((p, i) => {
    const q = profile[(i + 1) % profile.length];
    const m = new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(p[1], p[0]), new THREE.Vector2(q[1], q[0])], Math.max(8, Math.round((a1 - a0) / 5)), (a0 - 90) * RAD, (a1 - a0) * RAD), mat);
    m.rotation.z = -Math.PI / 2; g.add(m);
  });
  if (!full) for (const a of [a0, a1]) {                              // solid faces where the case is cut
    const c = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(profile.map(p => new THREE.Vector2(p[0], p[1])))), capMat || mat);
    c.rotation.x = a * RAD; g.add(c);
  }
  return g;
}
const tube = (pts, rad, mat, closed = false, seg = 48) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, "centripetal"), seg, rad, 10, closed), mat);
function loopPts(lx, lz, rad) {                                       // rounded rectangle in the x-z plane
  const p = [], n = 5;
  [[1, 1, 0], [-1, 1, 90], [-1, -1, 180], [1, -1, 270]].forEach(([sx, sz, t0]) => {
    for (let i = 0; i <= n; i++) { const t = (t0 + 90 * i / n) * RAD; p.push(new THREE.Vector3(sx * (lx / 2 - rad) + rad * Math.cos(t), 0, sz * (lz / 2 - rad) + rad * Math.sin(t))); }
  });
  return p;
}
function stripes() {                                                  // thin steel sheets of a laminated core
  const c = document.createElement("canvas"); c.width = 8; c.height = 128; const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, 8, 128); for (let y = 0; y < 128; y += 8) { x.fillStyle = "#8d959c"; x.fillRect(0, y, 8, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const lamin = (color, rep) => { const m = M(color, { m: 0.75, r: 0.42 }); m.map = stripes(); m.map.repeat.set(1, rep); return m; };
function textSprite(txt, color) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d"); x.fillStyle = color; x.font = "bold 96px Arial";
  x.textAlign = "center"; x.textBaseline = "middle"; x.strokeStyle = "rgba(255,255,255,.9)"; x.lineWidth = color === "#ffffff" ? 0 : 12; if (x.lineWidth && color !== "#ffffff") x.strokeText(txt, 64, 70); x.fillText(txt, 64, 70);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: Object.assign(new THREE.CanvasTexture(c), { colorSpace: THREE.SRGBColorSpace }), depthTest: false, toneMapped: false }));
  s.scale.set(0.5, 0.5, 1); s.renderOrder = 10; return s;
}
/* current: small bright balls that move along the wires (conventional direction) */
class Dots {
  constructor(parent, n, size = 0.055, color = 0xffd21f) {
    this.m = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 10, 8), new THREE.MeshBasicMaterial({ color, toneMapped: false }), n);
    this.m.frustumCulled = false; this.m.raycast = () => {}; parent.add(this.m); this.n = 0; this.max = n; this.o = new THREE.Object3D();
  }
  begin() { this.n = 0; }
  put(v, k = 1) { if (this.n >= this.max) return; this.o.position.copy(v); this.o.scale.setScalar(Math.max(0.001, k)); this.o.updateMatrix(); this.m.setMatrixAt(this.n++, this.o.matrix); }
  end() { this.m.count = this.n; this.m.instanceMatrix.needsUpdate = true; }
}
const frac = x => x - Math.floor(x);
const cutParts = [];                                                  // {o, when}: shown with the case cut open, or closed
const cutPair = (parent, make, a0, a1) => { const c = make(a1, a0 + 360), w = make(a0, a0 + 360); parent.add(c, w); cutParts.push({ o: c, when: "cut" }, { o: w, when: "whole" }); };

const ground = new THREE.Mesh(new THREE.PlaneGeometry(9, 5.5), (() => {
  const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 8, 64, 64, 64);
  g.addColorStop(0, "rgba(30,45,60,.42)"); g.addColorStop(1, "rgba(30,45,60,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }); })());
ground.rotation.x = -Math.PI / 2; ground.position.set(0.3, -2.2, 0); scene.add(ground);

const bolts = (parent, x, r, n, skip) => { for (let k = 0; k < n; k++) { const a = (k + 0.5) / n * 360; if (skip && skip(a)) continue; const b = along(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.09, 6), MAT.steel())); b.position.copy(polar(x, r, a * RAD)); parent.add(b); } };
function bearing(x, rIn, rOut) {
  const g = new THREE.Group(), st = MAT.steel(), rm = (rIn + rOut) / 2;
  g.add(turned([[x - 0.1, rIn], [x + 0.1, rIn], [x + 0.1, rIn + 0.05], [x - 0.1, rIn + 0.05]], st, 0, 360), turned([[x - 0.1, rOut - 0.05], [x + 0.1, rOut - 0.05], [x + 0.1, rOut], [x - 0.1, rOut]], st, 0, 360));
  for (let k = 0; k < 9; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry((rOut - rIn) / 2 - 0.045, 14, 10), st); b.position.copy(polar(x, rm, k / 9 * 2 * Math.PI)); g.add(b); }
  return g;
}
function pulley(x) {                                                  // the wheel that drives the load
  const g = new THREE.Group(), m = MAT.iron();
  g.add(turned([[x - 0.16, 0.44], [x - 0.16, 0.56], [x, 0.46], [x + 0.16, 0.56], [x + 0.16, 0.44]], m, 0, 360), turned([[x - 0.14, 0.12], [x + 0.14, 0.12], [x + 0.14, 0.24], [x - 0.14, 0.24]], m, 0, 360));
  for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.1), k ? m : M(0xf59a0a, { m: 0.2, r: 0.5 })); b.position.copy(polar(x, 0.34, k * Math.PI / 2)); b.rotation.x = k * Math.PI / 2; g.add(b); }
  return g;
}

/* ================= DC MOTOR ================= */
const dc = new THREE.Group(); scene.add(dc);
const rotor = new THREE.Group(); dc.add(rotor);
const LEN = 2.4, NS = 12, COMX = 2.05;

const shaft = new THREE.Group(); rotor.add(shaft);
{ const m = along(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 6.2, 32), MAT.steel())); m.position.x = -0.15; shaft.add(m, pulley(-3.02)); }

const core = new THREE.Group(); rotor.add(core);
{ // one slotted steel sheet, repeated along the shaft
  const sh = new THREE.Shape(), P = (r, d) => [r * Math.cos(d * RAD), r * Math.sin(d * RAD)];
  for (let k = 0; k < NS; k++) {
    const c = 90 + k * 30;                                            // slot centre
    const line = (r, d) => (k === 0 && r === 1.03 && d === c - 4.5) ? sh.moveTo(...P(r, d)) : sh.lineTo(...P(r, d));
    line(1.03, c - 4.5); line(0.98, c - 5); line(0.95, c - 8.5); line(0.66, c - 8.5); line(0.62, c); line(0.66, c + 8.5); line(0.95, c + 8.5); line(0.98, c + 5); line(1.03, c + 4.5);
    for (let d = c + 7; d < c + 25; d += 3) line(1.03, d);
  }
  const g = new THREE.ExtrudeGeometry(sh, { depth: LEN, bevelEnabled: false }); g.translate(0, 0, -LEN / 2);
  const m = new THREE.Mesh(g, [M(0x8a949e, { m: 0.7, r: 0.45 }), lamin(0xa7b0b8, 2)]); m.rotation.y = Math.PI / 2; core.add(m);
}
const bars = [];                                                      // one coil side per slot; its colour shows the direction of the current
const winding = new THREE.Group(); rotor.add(winding);
const E1 = LEN / 2 + 0.06;
const backEnd = a => { const p = []; for (let i = 0; i <= 14; i++) { const u = i / 14; p.push(polar(-E1 - 0.3 * Math.sin(Math.PI * u) - 0.02, 0.9 - 0.2 * u, a + Math.PI * u)); } return p; };
const riser = a => { const p = []; for (let i = 0; i <= 10; i++) { const u = i / 10; p.push(polar(E1 + 0.42 * u, 0.9 - 0.4 * u, a - Math.PI / 2 * u)); } return p; };
const coilExtra = [];
for (let k = 0; k < NS; k++) {
  const a = k * 30 * RAD, g = new THREE.Group(), mat = M(0xc8763a, { m: 0.55, r: 0.35 });
  for (const [r, d] of [[0.93, -3.6], [0.93, 3.6], [0.83, -4.4], [0.83, 4.4], [0.73, -4], [0.73, 4]]) {
    const w = along(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, LEN + 0.12, 10), mat)); w.position.copy(polar(0, r, a + d * RAD)); g.add(w);
  }
  g.userData.a = a; g.userData.mat = mat; winding.add(g); bars.push(g);
  const end = tube(backEnd(a), 0.06, MAT.copper()), ris = tube(riser(a), 0.045, MAT.copper(), false, 24);
  winding.add(end, ris); coilExtra.push([end, ris]);
}
// full path of one coil, from its commutator segment on the front side, through the coil and back
const oneCoil = new THREE.CatmullRomCurve3([].concat([polar(COMX, 0.5, Math.PI / 2)], riser(Math.PI).reverse(), [polar(0, 0.99, Math.PI)], backEnd(0).reverse().map(v => v), [polar(0, 0.99, 0)], riser(0), [polar(COMX, 0.5, -Math.PI / 2)]), false, "centripetal");
const barPath = new THREE.CatmullRomCurve3([polar(-E1, 1.0, 0), polar(0, 1.0, 0), polar(E1, 0.98, 0)].concat(riser(0).slice(2).map(v => { v.y *= 1.09; v.z *= 1.09; return v; })), false, "centripetal");

const comm = new THREE.Group(); rotor.add(comm); comm.position.x = COMX;
comm.add(along(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.66, 32), M(0x3a2f28, { m: 0.1, r: 0.8 }))));
const comm12 = new THREE.Group(), comm2 = new THREE.Group(); comm.add(comm12, comm2); comm2.visible = false;
for (let k = 0; k < NS; k++) comm12.add(sector(0.34, 0.47, k * 30 - 13, k * 30 + 13, 0.62, MAT.copper()));
comm2.add(sector(0.34, 0.47, -90 - 84, -90 + 84, 0.62, M(0xd98a4c, { m: 0.7, r: 0.3 })), sector(0.34, 0.47, 90 - 84, 90 + 84, 0.62, M(0xa85c28, { m: 0.7, r: 0.3 })));

const brushes = new THREE.Group(); dc.add(brushes);
const leadPts = {};
for (const s of [1, -1]) {
  const g = new THREE.Group();
  const carbon = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.26, 0.42, 3, 0.03), MAT.graphite()); carbon.position.z = s * 0.68;
  const holder = turned([[-0.01, 0], [0, 0]], MAT.brass(), 0, 1); holder.visible = false;
  for (const y of [0.17, -0.17]) { const p = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.06, 0.62, 2, 0.02), MAT.brass()); p.position.set(0, y, s * 0.98); g.add(p); }
  const back = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.4, 0.06, 2, 0.02), MAT.brass()); back.position.z = s * 1.3;
  const sp = []; for (let i = 0; i <= 60; i++) { const t = i / 60; sp.push(new THREE.Vector3(0.09 * Math.cos(t * 10 * Math.PI), 0.09 * Math.sin(t * 10 * Math.PI), s * (0.89 + 0.38 * t))); }
  g.add(carbon, back, tube(sp, 0.018, MAT.steel(), false, 160)); g.position.x = COMX; brushes.add(g);
}
/* battery and the two wires to the brushes */
const supply = new THREE.Group(); brushes.add(supply);
{
  const B = new THREE.Vector3(3.75, -1.78, 0.95);
  const box = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.72, 0.8, 4, 0.07), M(0x26313b, { m: 0.2, r: 0.55 })); box.position.copy(B);
  const lid = new THREE.Mesh(new RoundedBoxGeometry(1.19, 0.14, 0.84, 3, 0.05), M(0xf59a0a, { m: 0.1, r: 0.5 })); lid.position.copy(B).add(new THREE.Vector3(0, 0.36, 0));
  supply.add(box, lid);
  for (const s of [1, -1]) {
    const x = B.x - s * 0.33, col = s > 0 ? 0xc62f2f : 0x26313b;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 16), MAT.brass()); post.position.set(x, B.y + 0.5, B.z); supply.add(post);
    const sg = textSprite(s > 0 ? "+" : "−", s > 0 ? "#c62f2f" : "#26313b"); sg.scale.set(0.42, 0.42, 1); sg.position.set(x, B.y + 0.02, B.z + 0.46); supply.add(sg);
    const p = s > 0 ? [[COMX, 0, 1.33], [COMX + 0.05, -0.05, 1.7], [COMX + 0.5, -0.5, 1.95], [x - 0.2, -0.95, 1.6], [x, B.y + 0.75, B.z], [x, B.y + 0.56, B.z]]
      : [[COMX, 0, -1.33], [COMX + 0.25, 0.02, -1.45], [COMX + 0.8, 0.02, -1.35], [x - 0.1, -0.2, -0.6], [x + 0.05, B.y + 0.95, 0.7], [x, B.y + 0.56, B.z]];
    leadPts[s] = new THREE.CatmullRomCurve3(p.map(v => new THREE.Vector3(...v)), false, "centripetal");
    supply.add(new THREE.Mesh(new THREE.TubeGeometry(leadPts[s], 60, 0.045, 10), M(col, { m: 0.05, r: 0.5 })));
  }
}

/* stator variants */
const statorPM = new THREE.Group(), statorW = new THREE.Group();
dc.add(statorPM, statorW);
const magUp = new THREE.Group(), magDn = new THREE.Group(); statorPM.add(magUp, magDn);
const redM = M(0xc9302c, { m: 0.25, r: 0.42 }), blueM = M(0x1b78b8, { m: 0.25, r: 0.42 });
{ const back = sector(1.12, 1.58, -54, 0, LEN + 0.1, redM, 0.02), front = sector(1.12, 1.58, 0, 54, LEN + 0.1, redM, 0.02); magUp.add(back, front); cutParts.push({ o: front, when: "whole" }); magDn.add(sector(1.12, 1.58, 126, 234, LEN + 0.1, blueM, 0.02)); }
const sN = textSprite("N", "#c9302c"), sS = textSprite("S", "#1b78b8");
sN.position.set(-LEN / 2 - 0.2, 1.33, -0.35); magUp.add(sN); sS.position.set(LEN / 2 + 0.2, -1.33, 0.35); magDn.add(sS);

const poleUp = new THREE.Group(), poleDn = new THREE.Group(); statorW.add(poleUp, poleDn);
const fieldCoils = { series: [], shunt: [] }, fieldLoops = [];
for (const [grp, sg] of [[poleUp, 1], [poleDn, -1]]) {
  const mat = lamin(0x9aa4ad, 2);
  grp.add(sector(1.1, 1.22, sg > 0 ? -50 : 130, sg > 0 ? 50 : 230, LEN, [M(0x8a949e, { m: 0.7, r: 0.45 }), mat]));
  const neck = new THREE.Mesh(new THREE.BoxGeometry(LEN, 0.46, 0.8), M(0x8a949e, { m: 0.7, r: 0.45 })); neck.position.y = sg * 1.4; grp.add(neck);
  for (const [kind, col, y0] of [["series", 0xd97b1e, 1.3], ["shunt", 0x2a9a62, 1.47]]) {
    const g = new THREE.Group(), m = M(col, { m: 0.5, r: 0.35 }), thick = kind === "series";
    const turns = thick ? [[0, 0]] : [[0, 0], [0.09, 0], [0.18, 0], [0, 0.085], [0.09, 0.085], [0.18, 0.085]];
    turns.forEach(([d, h]) => { const p = loopPts(LEN + 0.24 + 2 * d + (thick ? 0.1 : 0), 0.96 + 2 * d + (thick ? 0.1 : 0), 0.2 + d); const t = tube(p, thick ? 0.075 : 0.042, m, true, 90); t.position.y = sg * (y0 + h - (thick ? 0 : 0.04)); g.add(t); });
    grp.add(g); fieldCoils[kind].push(g);
    fieldLoops.push({ kind, sg, grp, y: sg * (y0 + (thick ? 0.075 : 0.09)), c: new THREE.CatmullRomCurve3(loopPts(LEN + 0.24 + (thick ? 0.1 : 0.36), 0.96 + (thick ? 0.1 : 0.36), thick ? 0.2 : 0.38), true, "centripetal") });
  }
}

/* case, bearings and feet */
const frame = new THREE.Group(); dc.add(frame);
const caseMat = M(0x5f7f97, { m: 0.45, r: 0.42, side: THREE.DoubleSide }), faceMat = M(0xd6dce1, { m: 0.5, r: 0.5, side: THREE.DoubleSide });
cutPair(frame, (a, b) => turned([[-1.9, 0.36], [-1.72, 0.36], [-1.72, 1.6], [2.62, 1.6], [2.62, 0.36], [2.8, 0.36], [2.8, 1.78], [-1.9, 1.78]], caseMat, a, b, faceMat), 0, 126);
frame.add(bearing(-1.81, 0.135, 0.36), bearing(2.71, 0.135, 0.36));
bolts(frame, -1.93, 1.55, 6, a => a < 130); bolts(frame, 2.83, 1.55, 6, a => a < 130);
for (const x of [-1.3, 2.1]) { const f = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.36, 2.5, 3, 0.05), caseMat); f.position.set(x, -1.95, 0); frame.add(f); }
{ const h = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.035, 10, 24), M(0x20272e, { m: 0, r: 0.8 })); h.rotation.y = Math.PI / 2; h.position.set(2.81, 0.02, -1.36); frame.add(h); }

/* forces and field */
const forceGrp = new THREE.Group(); dc.add(forceGrp);
function arrow3(color, thick = 0.05) {                                // a solid arrow along +y with a length that can change
  const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, toneMapped: false });
  const b = new THREE.Mesh(new THREE.CylinderGeometry(thick, thick, 1, 14), m), h = new THREE.Mesh(new THREE.ConeGeometry(thick * 2.6, thick * 6, 18), m);
  [b, h].forEach(o => { o.renderOrder = 9; o.raycast = () => {}; }); g.add(b, h);
  g.len = L => { const c = thick * 6; b.scale.y = Math.max(0.01, L - c); b.position.y = (L - c) / 2; h.position.y = L - c / 2; }; g.len(1); g.mat = m; return g;
}
const fTop = arrow3(0x0c9a50), fBot = arrow3(0x0c9a50);
fTop.rotation.x = -Math.PI / 2; fBot.rotation.x = Math.PI / 2; forceGrp.add(fTop, fBot);
const fT1 = textSprite("F", "#0c9a50"), fT2 = textSprite("F", "#0c9a50"); fT1.scale.set(0.4, 0.4, 1); fT2.scale.set(0.4, 0.4, 1); forceGrp.add(fT1, fT2);

const fieldGrp = new THREE.Group(); dc.add(fieldGrp);
for (const x of [-0.9, 0, 0.9]) for (const z of [-0.45, 0, 0.45]) { const a = arrow3(0x2f8fd6, 0.022); a.rotation.x = Math.PI; a.position.set(x, 1.5, z); a.len(3); a.mat.opacity = 0.8; fieldGrp.add(a); }
{ const b = textSprite("B", "#2f8fd6"); b.scale.set(0.4, 0.4, 1); b.position.set(1.12, -0.2, 0.45); fieldGrp.add(b); }

const rotDots = new Dots(rotor, 130), leadDots = new Dots(brushes, 40, 0.062), fieldDots = new Dots(statorW, 90, 0.06);

/* register DC parts */
reg("shaft", "Shaft", "The steel rod in the middle, held by two bearings. It turns and gives the mechanical power (torque T and speed ω) to the load through the wheel.", "#2B333B", [shaft], () => new THREE.Vector3(-2.45, 0.13, 0));
reg("core", "Rotor (armature)", "The turning part. Coils of wire sit in the slots of an iron core made of thin sheets. The current in these coils meets the stator field, and the forces turn the rotor.", "#5A6570", [core], () => polar(-0.55, 1.03, 55 * RAD));
reg("winding", "Armature coils", "Copper wire in the rotor slots. Purple: current goes one way. Orange: it goes the other way. Watch the colours change as each coil passes the middle.", "#A85C28", [winding], () => polar(-1.45, 0.85, 75 * RAD));
reg("comm", "Commutator", "A ring of copper segments with insulation between them. It turns with the rotor. Each half turn it reverses the current in the coil, so the forces always turn the rotor the same way.", "#A0642A", [comm], () => polar(COMX, 0.47, 30 * RAD));
reg("brushes", "Brushes", "Two fixed carbon (graphite) blocks. A spring presses each one on the commutator. They carry the current from the supply into the turning coils.", "#30353a", [brushes], () => new THREE.Vector3(COMX, 0.13, 0.75));
reg("magnets", "Stator magnets", "The part that stays still. Two permanent magnets, N and S, make a fixed magnetic field B across the rotor.", "#C9302C", [statorPM], () => polar(-0.3, 1.5, -2 * RAD));
reg("poles", "Field poles and coils", "In a wound motor, the stator field comes from coils on iron poles. Orange: series field coil, thick wire. Green: shunt field coil, thin wire.", "#1F7F50", [statorW], () => new THREE.Vector3(-0.4, 1.4, 0.55));
reg("frame", "Frame (housing)", "The steel case. It holds the stator and the bearings, and it closes the magnetic path.", "#4A6A82", [frame], () => polar(0.7, 1.78, 133 * RAD));

/* ================= AC INDUCTION MOTOR (four poles) ================= */
const ac = new THREE.Group(); scene.add(ac); ac.visible = false;
const acRotor = new THREE.Group(); ac.add(acRotor);
const acShaft = new THREE.Group(); acRotor.add(acShaft);
{ const m = along(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 6.2, 32), MAT.steel())); m.position.x = -0.15; acShaft.add(m, pulley(-3.02)); }
const acCore = along(new THREE.Mesh(new THREE.CylinderGeometry(0.93, 0.93, 2.3, 64), [lamin(0x9aa4ad, 2), M(0x8a949e, { m: 0.7, r: 0.45 }), M(0x8a949e, { m: 0.7, r: 0.45 })]));
acRotor.add(acCore);
const cage = new THREE.Group(); acRotor.add(cage);
const alu = M(0xe3e7ea, { m: 0.85, r: 0.28 }), NB = 18, cageBars = [];
for (let k = 0; k < NB; k++) {
  const a = k / NB * Math.PI * 2, b = along(new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 2.5, 12), M(0xe3e7ea, { m: 0.85, r: 0.28 })));
  b.position.copy(polar(0, 0.91, a)); cage.add(b); cageBars.push({ mesh: b, a, off: k * 0.37 });
}
for (const s of [-1, 1]) {
  cage.add(turned([[s * 1.17, 0.72], [s * 1.36, 0.72], [s * 1.36, 0.99], [s * 1.17, 0.99]], alu, 0, 360));
  for (let k = 0; k < 9; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.04), alu); f.position.copy(polar(s * 1.45, 0.86, k * 40 * RAD)); f.rotation.x = k * 40 * RAD; cage.add(f); }
}
const marker = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.12), new THREE.MeshBasicMaterial({ color: 0xf59a0a, toneMapped: false }));
marker.position.set(1.385, 0.84, 0); acRotor.add(marker);

const acStator = new THREE.Group(), acFrame = new THREE.Group(); ac.add(acStator, acFrame);
const PH = [0x1B86C8, 0xE79A12, 0x159A55], PHN = ["A", "B", "C"];
const SEQ = [[0, 1], [2, -1], [1, 1], [0, -1], [2, 1], [1, -1]];      // A+, C−, B+, A−, C+, B− and again for the second pole pair
const teeth = [];
const inAcCut = a => { const d = ((a + 15) % 360 + 360) % 360; return d < 150; };
const toothLoop = new THREE.CatmullRomCurve3(loopPts(2.72, 0.6, 0.12), true, "centripetal");
for (let j = 0; j < 12; j++) {
  const deg = -30 * j, [k, sgn] = SEQ[j % 6], g = new THREE.Group(), in2 = new THREE.Group(); g.add(in2); in2.rotation.x = deg * RAD;
  const face = M(0x98a2ab, { m: 0.25, r: 0.55 }), side = lamin(0xa7b0b8, 2);
  in2.add(sector(1.72, 2.02, -15.05, 15.05, 2.3, [face, side]), sector(1.0, 1.1, -11, 11, 2.3, [face, side]));
  const t = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.72, 0.3), face); t.position.y = 1.4; in2.add(t);
  const mat = M(PH[k], { m: 0.35, r: 0.38, em: PH[k] });
  for (const [y, w] of [[1.2, 0], [1.31, 0], [1.42, 0], [1.42, 0.1], [1.53, 0], [1.53, 0.1], [1.63, 0], [1.63, 0.1]]) { const l = tube(loopPts(2.52 + 2 * w, 0.42 + 2 * w, 0.1 + w * 0.6), 0.05, mat, true, 60); l.position.y = y; in2.add(l); }
  const sp = textSprite(PHN[k], ["#1B78B8", "#B87400", "#0F7F45"][k]); sp.scale.set(0.34, 0.34, 1); sp.position.set(1.5, 1.42, 0); in2.add(sp);
  acStator.add(g); teeth.push({ g, in2, k, sgn, deg, mat, sp, hide: inAcCut(deg) });
}
cutPair(acFrame, (a, b) => {
  const g = turned([[-2.0, 0.4], [-1.82, 0.4], [-1.82, 2.03], [1.72, 2.03], [1.72, 2.2], [-2.0, 2.2]], caseMat, a, b, faceMat);
  for (let d = a + 6; d < b - 4; d += 12) { if (d % 360 > 160 && d % 360 < 200) continue; const f = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.16, 0.05), caseMat); f.position.copy(polar(-0.1, 2.26, d * RAD)); f.rotation.x = d * RAD; g.add(f); }
  return g; }, -15, 135);
const acBell = turned([[1.72, 0.4], [1.9, 0.4], [1.9, 2.2], [1.72, 2.2]], caseMat, 0, 360); acFrame.add(acBell);
acFrame.add(bearing(-1.91, 0.155, 0.4)); bolts(acFrame, -2.03, 1.95, 8, a => a < 140 || a > 340);
for (const x of [-1.2, 1.1]) { const f = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.36, 2.9, 3, 0.05), caseMat); f.position.set(x, -2.34, 0); acFrame.add(f); }

/* the turning field: two N and two S poles in the air gap */
const acField = new THREE.Group(); ac.add(acField);
for (let j = 0; j < 4; j++) {
  const n = j % 2 === 0, col = n ? 0xd0392b : 0x1b78b8, g = new THREE.Group(); g.rotation.x = j * Math.PI / 2;
  const film = sector(0.995, 1.0, -36, 36, 2.32, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); film.children; film.raycast = () => {};
  const a = arrow3(col, 0.05); a.len(0.52); if (n) { a.rotation.x = Math.PI; a.position.set(1.62, 0.74, 0); } else a.position.set(1.62, 0.22, 0);
  const t = textSprite(n ? "N" : "S", n ? "#d0392b" : "#1b78b8"); t.scale.set(0.42, 0.42, 1); t.position.set(1.62, 0.93, 0);
  g.add(film, a, t); acField.add(g);
}
const statDots = new Dots(acStator, 12 * 8, 0.062), cageDots = new Dots(acRotor, NB * 4, 0.06);

reg("acstator", "Stator (field coils)", "Fixed coils on the iron teeth of the stator. They are fed by three-phase AC: A, B and C. A coil glows brighter when its current is larger.", "#1B78B8", [acStator], () => polar(0.2, 1.75, 148 * RAD));
reg("acrotor", "Rotor (squirrel cage)", "Metal bars joined by two end rings, like a cage. No wire touches it. The turning field induces currents in the bars, and the rotor is pulled along.", "#5A6570", [cage, acCore], () => polar(0, 0.98, 70 * RAD));
reg("acshaft", "Shaft", "It turns with the rotor and drives the load. The orange mark on the rotor helps you see how fast it turns.", "#2B333B", [acShaft], () => new THREE.Vector3(-2.45, 0.15, 0));
reg("acframe", "Frame (housing)", "The case holds the stator and the bearings in the right position. The fins on it help to cool the motor.", "#4A6A82", [acFrame], () => polar(-0.9, 2.3, -20 * RAD));
reg("acfield", "Turning magnetic field", "Red N and blue S are the poles of the stator field. This motor has four poles. They turn at the synchronous speed nS. The rotor always turns a little slower: this difference is the slip.", "#D0392B", [], () => polar(1.62, 0.62, -fieldAngle));

/* ====================================================================
   STEP BY STEP
   ==================================================================== */
const TOUR = { on: false, i: 0, t: 0 };
const tourOpen = () => TOUR.on;
let camGoal = null, aimGoal = null, paused = false, slow = false;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const STEPS = {
  dc: [
    { h: "1. The stator makes a magnetic field", p: "The stator does not move. Its magnets, or its field coils, make a magnetic field B from N to S across the rotor.", show: ["magnets", "poles"], cam: V3(3.2, 1.6, 8.2), field: 1 },
    { h: "2. Current enters the coil", p: "Only one coil is shown here. The current leaves the + of the battery, passes a brush and the commutator, goes through the coil and returns to the − of the battery. The yellow balls show the way.", show: ["brushes", "comm", "winding"], cam: V3(6.4, 2.8, 7.2), one: 1, cur: 1 },
    { h: "3. The field pushes the wires", p: "A wire that carries current in a magnetic field feels a force, F = I × B. The current goes one way at the top and the other way at the bottom, so the two forces are opposite. Together they turn the rotor.", show: ["winding", "comm", "brushes"], cam: V3(6.6, 2.9, 6.3), one: 1, cur: 1, force: 1, field: 1, from: 0.35, to: -1.1, sec: 5 },
    { h: "4. The commutator reverses the current", p: "The coil reaches the middle position. Each half of the commutator now touches the other brush, so the current in the coil reverses. The forces keep turning the rotor the same way.", show: ["comm", "brushes", "winding"], cam: V3(7.4, 2.3, 5.2), one: 1, cur: 1, force: 1, from: -1.0, to: -2.3, sec: 6 },
    { h: "5. Many coils give a smooth turn", p: "A real rotor has many coils and many commutator segments, so some coils are always in a good position. When the speed rises, the back EMF V_bemf = K_E ω rises and the current falls.", show: null, cam: null, cur: 1, force: 1, run: 1 },
  ],
  ac: [
    { h: "1. Three currents, one after another", p: "The coils A, B and C get three-phase AC. The three currents have the same size, but their peaks come 120° apart. A coil glows when its current is large.", show: ["acstator"], cam: V3(8.6, 0.9, 1.6), cur: 1, run: 1 },
    { h: "2. The magnetic field turns", p: "The strongest coils move around the ring. The poles N and S move with them, so the field turns although no part of the stator moves.", show: ["acstator", "acfield"], cam: V3(8.6, 0.9, 1.6), field: 1, run: 1 },
    { h: "3. The field induces currents in the rotor", p: "The rotor still stands. The turning field passes its bars and induces currents in them. No brushes and no wires are needed.", show: ["acrotor", "acfield"], cam: V3(5.2, 3.2, 6.9), field: 1, cur: 1, run: 1, hold: 1 },
    { h: "4. The rotor is pulled along", p: "The bars carry current and lie in a magnetic field, so forces act on them. The forces pull the rotor in the direction of the field.", show: ["acrotor", "acfield", "acshaft"], cam: V3(5.2, 3.2, 6.9), field: 1, cur: 1, run: 1, start: 1 },
    { h: "5. The rotor stays a little slower", p: "At the same speed as the field, no current would be induced and there would be no force. So the rotor turns a little slower. The difference is the slip s = (n_S − n_R) / n_S. More load gives more slip.", show: null, cam: null, field: 1, cur: 1, run: 1 },
  ],
};
const step = () => TOUR.on ? STEPS[mode][TOUR.i] : null;
function dim(keys) {                                                  // the parts of the step stay clear, the others turn pale
  for (const [k, p] of Object.entries(parts)) {
    const off = !!keys && !keys.includes(k);
    p.objs.forEach(o => o.traverse(c => {
      if (!c.isMesh || c.isInstancedMesh || c.material.isMeshBasicMaterial) return;
      [].concat(c.material).forEach(m => { if (m.transparent !== off) { m.transparent = off; m.needsUpdate = true; } m.opacity = off ? 0.13 : 1; m.depthWrite = !off; });
    }));
  }
}
function tourShow(i) {
  setGlow(selected, false); selected = null;
  TOUR.on = true; TOUR.i = i; TOUR.t = 0; const st = STEPS[mode][i], n = STEPS[mode].length;
  $("tourBox").classList.remove("ml-hidden"); $("tourGo").classList.add("ml-hidden"); $("viewWrap").classList.add("ml-touring");
  $("tourN").textContent = "Step " + (i + 1) + " of " + n; $("tourH").textContent = st.h.replace(/^\d+\. /, ""); $("tourP").textContent = st.p;
  $("waves").classList.toggle("ml-hidden", mode !== "ac"); $("tPrev").disabled = i === 0; $("tNext").textContent = i === n - 1 ? "Finish" : "Next";
  tExplode.value = 0; const one = !!st.one;
  bars.forEach((b, k) => { b.visible = !one || k % 6 === 0; }); coilExtra.forEach(([e, r], k) => { e.visible = !one || k === 0; r.visible = !one || k % 6 === 0; });
  comm12.visible = !one; comm2.visible = one;
  dim(st.show); applyCut(); camGoal = st.cam || HOME; aimGoal = AIM; if (paused) $("play").onclick();
  if (st.from !== undefined) rotAngle = st.from; else if (one) rotAngle = 0;
  if (st.hold || st.start) tourSpeed = 0;
}
function tourEnd() {
  if (!TOUR.on) return; TOUR.on = false;
  $("tourBox").classList.add("ml-hidden"); $("tourGo").classList.remove("ml-hidden"); $("viewWrap").classList.remove("ml-touring");
  bars.forEach(b => { b.visible = true; }); coilExtra.forEach(p => p.forEach(o => { o.visible = true; })); comm12.visible = true; comm2.visible = false;
  dim(null); applyCut(); camGoal = HOME; aimGoal = AIM;
}
let tourSpeed = 0;
$("tourGo").onclick = () => tourShow(0);
$("tPrev").onclick = () => tourShow(Math.max(0, TOUR.i - 1));
$("tNext").onclick = () => TOUR.i === STEPS[mode].length - 1 ? tourEnd() : tourShow(TOUR.i + 1);
$("tEnd").onclick = tourEnd;
$("play").onclick = () => { paused = !paused; $("play").textContent = paused ? "Play" : "Pause"; $("play").setAttribute("aria-pressed", paused); };
$("slow").onclick = () => { slow = !slow; tog($("slow"), slow); };
function drawWaves() {
  const c = $("waves"); if (c.classList.contains("ml-hidden") || !c.clientWidth) return;
  const { g, w, h } = setupCanvas(c), y0 = h / 2, A = h / 2 - 12, x0 = 26, W = w - x0 - 8, wt = 2 * fieldAngle;
  g.clearRect(0, 0, w, h); g.strokeStyle = TH.mut; g.lineWidth = 1; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + W, y0); g.stroke();
  const ph = ((wt % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI), xc = x0 + ph / (2 * Math.PI) * W;
  g.fillStyle = TH.mut; g.font = "600 12px system-ui"; g.textAlign = "left"; g.fillText("i", 8, y0 + 4);
  ["#1B86C8", "#E79A12", "#159A55"].forEach((col, k) => {
    const pts = []; for (let i = 0; i <= 90; i++) pts.push([x0 + i / 90 * W, y0 - A * Math.cos(i / 90 * 2 * Math.PI - k * 2 * Math.PI / 3)]);
    curve(g, pts, col, 2.5); dot(g, xc, y0 - A * Math.cos(ph - k * 2 * Math.PI / 3), col);
    g.fillStyle = col; g.font = "700 13px system-ui"; g.textAlign = "center"; g.fillText(PHN[k], x0 + ((k / 3) % 1) * W + (k ? 0 : 10), 10);
  });
  g.strokeStyle = TH.ink; g.setLineDash([4, 4]); g.lineWidth = 1.2; g.beginPath(); g.moveTo(xc, 12); g.lineTo(xc, h - 2); g.stroke(); g.setLineDash([]);
}

/* ====================================================================
   3.  LABELS, PICKING, VIEW OPTIONS
   ==================================================================== */
const labelsEl = $("labels");
const labelDivs = {};
for (const [k, p] of Object.entries(parts)) {
  const d = document.createElement("button");
  d.type = "button"; d.className = "ml-lab"; d.innerHTML = "<i></i><span></span>"; d.lastChild.textContent = p.title; d.setAttribute("aria-label", p.title); d.style.setProperty("--c", p.color);
  d.onclick = () => select(k);
  labelsEl.appendChild(d); labelDivs[k] = d;
}
const linesEl = $("lines"), leaders = {};
for (const [k, p] of Object.entries(parts)) {
  const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
  g.innerHTML = '<line stroke="#fff" stroke-width="4" opacity=".75"/><line stroke="' + p.color + '" stroke-width="1.6"/><circle r="4" fill="' + p.color + '" stroke="#fff" stroke-width="1.5"/>';
  linesEl.appendChild(g); leaders[k] = g;
}
const DC_PARTS = ["shaft", "core", "winding", "comm", "brushes", "magnets", "poles", "frame"];
const AC_PARTS = ["acstator", "acrotor", "acshaft", "acframe", "acfield"];

let selected = null;
function setGlow(key, on) {
  if (!key) return;
  parts[key].objs.forEach(o => o.traverse(c => {
    if (c.isMesh && c.material && c.material.emissive && !c.userData.keepEm && !c.isInstancedMesh) {
      if (on) { c.userData.em0 = c.material.emissive.getHex(); c.material.emissive.setHex(0x335577); }
      else if (c.userData.em0 !== undefined) c.material.emissive.setHex(c.userData.em0);
    }
  }));
}
function select(key) {
  setGlow(selected, false); selected = key; setGlow(key, true);
  const p = parts[key];
  if (mode === "ac") { $("infoHA").textContent = p.title; $("infoPA").textContent = p.text; }
  else { $("infoH").textContent = p.title; $("infoP").textContent = p.text; }
  Object.values(labelDivs).forEach(d => d.style.outline = "");
  labelDivs[key].style.outline = "3px solid rgba(27,134,200,.35)";
}
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
let downAt = null;
renderer.domElement.addEventListener("pointerdown", e => downAt = [e.clientX, e.clientY]);
renderer.domElement.addEventListener("pointerup", e => {
  if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) return;
  const r = renderer.domElement.getBoundingClientRect();
  mouse.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const root = mode === "ac" ? ac : dc;
  const hit = ray.intersectObject(root, true).find(h => h.object.userData.part && h.object.visible && isShown(h.object));
  if (hit) select(hit.object.userData.part);
});
function isShown(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }

const tLabels = $("tLabels"), tForces = $("tForces"),
      tField = $("tField"), tCurrent = $("tCurrent"), tCut = $("tCut"),
      tExplode = $("tExplode");
function applyCut() {
  const open = tCut.checked || tourOpen();
  cutParts.forEach(p => { p.o.visible = p.when === (open ? "cut" : "whole"); });
  const ring = TOUR.on && mode === "ac" && TOUR.i < 2;    // the first AC steps show the whole ring of coils from the front
  teeth.forEach(t => { t.g.visible = ring || !(open && t.hide); });
  acBell.visible = !open;
}
tCut.onchange = applyCut;
$("tReset").onclick = () => { camera.position.copy(HOME); controls.target.copy(AIM); camGoal = null; tExplode.value = 0; };
renderer.domElement.addEventListener("pointerdown", () => { camGoal = null; });

/* ====================================================================
   4.  DC UI
   ==================================================================== */
let dcType = "pm", mode = "dc", chartKind = "sp";
const vin = $("vin"), load = $("load");

function circuitSVG(type) {
  const W = "#3F4A54";
  const bat = `<line x1="40" y1="52" x2="40" y2="20" stroke="${W}" stroke-width="3"/><line x1="40" y1="68" x2="40" y2="100" stroke="${W}" stroke-width="3"/>
    <line x1="26" y1="52" x2="54" y2="52" stroke="${W}" stroke-width="3"/><line x1="32" y1="68" x2="48" y2="68" stroke="${W}" stroke-width="6"/>
    <text x="14" y="50" font-size="16" font-weight="700" fill="${W}">+</text><text x="58" y="65" font-size="15" font-style="italic" font-weight="700" fill="${W}">V</text><text x="68" y="69" font-size="10" font-weight="700" fill="${W}">in</text>`;
  const mot = x => `<circle cx="${x}" cy="60" r="20" fill="#fff" stroke="${W}" stroke-width="3"/><text x="${x}" y="66" text-anchor="middle" font-size="17" font-weight="800" fill="${W}">M</text>
    <line x1="${x}" y1="20" x2="${x}" y2="40" stroke="${W}" stroke-width="3"/><line x1="${x}" y1="80" x2="${x}" y2="100" stroke="${W}" stroke-width="3"/>`;
  const hcoil = (x1, x2, y, col) => { let d = `M${x1},${y}`; const n = 4, w = (x2 - x1) / n;
    for (let i = 0; i < n; i++) d += ` a${w / 2},${w / 2} 0 0 1 ${w},0`; return `<path d="${d}" fill="none" stroke="${col}" stroke-width="3"/>`; };
  const vcoil = (x, y1, y2, col) => { let d = `M${x},${y1}`; const n = 4, h = (y2 - y1) / n;
    for (let i = 0; i < n; i++) d += ` a${h / 2},${h / 2} 0 0 1 0,${h}`; return `<path d="${d}" fill="none" stroke="${col}" stroke-width="3"/>`; };
  const L = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${W}" stroke-width="3"/>`;
  const t = (x, y, s, c) => `<text x="${x}" y="${y}" font-size="12" font-weight="700" fill="${c}" text-anchor="middle">${s}</text>`;
  const OR = "#E08A2E", GR = "#00A755";
  if (type === "pm") return bat + L(40, 20, 300, 20) + L(40, 100, 300, 100) + mot(300) + t(170, 64, "field from magnets", "#7A848E");
  if (type === "series") return bat + L(40, 20, 140, 20) + hcoil(140, 210, 20, OR) + L(210, 20, 300, 20) + L(40, 100, 300, 100) + mot(300) + t(175, 44, "series field", OR);
  if (type === "shunt") return bat + L(40, 20, 300, 20) + L(40, 100, 300, 100) + L(185, 20, 185, 35) + vcoil(185, 35, 85, GR) + L(185, 85, 185, 100) + mot(300) + t(235, 64, "shunt field", GR)
    + `<circle cx="185" cy="20" r="4" fill="${W}"/><circle cx="185" cy="100" r="4" fill="${W}"/>`;
  return bat + L(40, 20, 100, 20) + hcoil(100, 160, 20, OR) + L(160, 20, 300, 20) + L(40, 100, 300, 100) + L(215, 20, 215, 35) + vcoil(215, 35, 85, GR) + L(215, 85, 215, 100) + mot(300)
    + t(130, 44, "series", OR) + t(258, 64, "shunt", GR) + `<circle cx="215" cy="20" r="4" fill="${W}"/><circle cx="215" cy="100" r="4" fill="${W}"/>`;
}

function setType(t) {
  dcType = t;
  host.querySelectorAll("[data-ml=dcType] button").forEach(b => tog(b, b.dataset.t === t));
  $("circ").innerHTML = circuitSVG(t);
  $("typeNote").textContent = DC[t].note;
  statorPM.visible = t === "pm"; statorW.visible = t !== "pm";
  fieldCoils.series.forEach(c => c.visible = t === "series" || t === "compound");
  fieldCoils.shunt.forEach(c => c.visible = t === "shunt" || t === "compound");
  labelDivs.magnets.dataset.off = t !== "pm" ? 1 : "";
  labelDivs.poles.dataset.off = t === "pm" ? 1 : ""; buildLegend();
  updateDC();
}
host.querySelectorAll("[data-ml=dcType] button").forEach(b => b.onclick = () => setType(b.dataset.t));
vin.oninput = load.oninput = () => updateDC();
$("bNoLoad").onclick = () => { load.value = 0; updateDC(); };
$("bStall").onclick = () => { load.value = 0.5; updateDC(); };
$("bHalf").onclick = () => {
  const V = +vin.value; let lo = 0, hi = 0.5;            // find the stall torque, then half
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; dcState(dcType, V, m).stalled ? hi = m : lo = m; }
  load.value = Math.min(0.5, lo / 2); updateDC();
};
host.querySelectorAll("[data-ml=dcChartTabs] button").forEach(b => b.onclick = () => {
  chartKind = b.dataset.c;
  host.querySelectorAll("[data-ml=dcChartTabs] button").forEach(x => tog(x, x === b));
  updateDC();
});

let S = dcState("pm", 12, 0.1);
const setText = (el, t) => { if (el._t !== t) { el._t = t; el.textContent = t; } };
const fmt = (x, d) => (Math.abs(x) < 1e-9 ? 0 : x).toFixed(d);
function updateDC() {
  const V = +vin.value, T = +load.value;
  $("vinO").textContent = V.toFixed(1) + " V";
  $("loadO").textContent = T.toFixed(3) + " N·m";
  S = dcState(dcType, V, T);
  const rpm = S.w * 60 / (2 * Math.PI);
  $("kRpm").textContent = fmt(rpm, 0);
  $("kW").textContent = fmt(S.w, 1);
  $("kI").textContent = fmt(S.I, 2);
  $("kE").textContent = fmt(S.Eb, 2);
  $("kPm").textContent = fmt(S.Pm, 1);
  $("kPe").textContent = fmt(S.Pe, 1);
  $("kEta").textContent = fmt(S.eta * 100, 0);
  $("kT").textContent = fmt(S.stalled ? Math.max(0, S.Tdev) : T, 3);
  const run = dcType === "series" && S.w > RUNAWAY;
  $("wRun").classList.toggle("on", run);
  $("wRun").textContent = "Danger: the speed rises out of control with almost no load. A series motor must always have a load.";
  $("wStall").classList.toggle("on", S.stalled);
  $("wStall").textContent = V === 0 ? "No supply voltage: the motor does not turn."
    : "Stall: the load is larger than the motor can turn. Speed = 0, no back EMF, so the current is very large: I = Vin / R.";
  drawDCChart();
}

/* ---------- charts ---------- */
const TH = { ink: "#2B333B", mut: "#7A848E", grid: "#EEF2F6", bg: "#fff" };
function readTheme() {
  const cs = getComputedStyle(host), g = n => cs.getPropertyValue(n).trim();
  TH.ink = g("--ink") || TH.ink; TH.mut = g("--mut") || TH.mut; TH.grid = g("--track") || TH.grid; TH.bg = g("--surf") || TH.bg;
}
function setupCanvas(c) {
  readTheme();
  const r = c.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  c.width = r.width * dpr; c.height = r.height * dpr;
  const g = c.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { g, w: r.width, h: r.height };
}
function axes(g, x0, y0, w, h, xl, yl, yr, cl, cr) {
  cl = cl || TH.ink; cr = cr || TH.ink;
  g.strokeStyle = TH.ink; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(x0, y0 - h); g.lineTo(x0, y0); g.lineTo(x0 + w, y0); g.stroke();
  if (yr) { g.strokeStyle = cr; g.beginPath(); g.moveTo(x0 + w, y0); g.lineTo(x0 + w, y0 - h); g.stroke(); }
  g.font = "600 12px system-ui"; g.fillStyle = TH.ink; g.textAlign = "center"; g.fillText(xl, x0 + w / 2, y0 + 30);
  g.textAlign = "left"; g.fillStyle = cl; g.fillText(yl, x0 - 4, y0 - h - 8);
  if (yr) { g.textAlign = "right"; g.fillStyle = cr; g.fillText(yr, x0 + w + 6, y0 - h - 8); }
}
function ticks(g, x0, y0, w, h, xmax, xs, fmtx) {
  g.fillStyle = TH.mut; g.font = "11px system-ui"; g.textAlign = "center";
  for (const v of xs) { const x = x0 + v / xmax * w; g.fillText(fmtx(v), x, y0 + 14);
    g.strokeStyle = TH.grid; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y0 - h); g.stroke(); }
}
function curve(g, pts, col, lw = 3) {
  g.strokeStyle = col; g.lineWidth = lw; g.beginPath();
  pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
}
function dot(g, x, y, col) { g.fillStyle = col; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
  g.strokeStyle = TH.bg; g.lineWidth = 2; g.stroke(); }

function drawDCChart() {
  const c = $("dcChart"); const { g, w, h } = setupCanvas(c);
  g.clearRect(0, 0, w, h);
  const x0 = 46, y0 = h - 36, W = w - 96, H = h - 62;
  const V = +vin.value, TM = 0.5;
  const N = 160, pts = [];
  for (let i = 0; i <= N; i++) { const T = i / N * TM; pts.push([T, dcState(dcType, V, T)]); }
  ticks(g, x0, y0, W, H, TM, [0.1, 0.2, 0.3, 0.4, 0.5], v => v.toFixed(1));
  const X = T => x0 + T / TM * W;
  if (chartKind === "sp") {
    const wMax = Math.max(300, ...pts.map(p => Math.min(p[1].w, 900))) * 1.05;
    const iMax = Math.max(4, ...pts.map(p => p[1].I)) * 1.05;
    axes(g, x0, y0, W, H, "Torque T (N·m)", "Speed ω (rad/s)", "Current I (A)", "#2a95e0", "#F5A91B");
    curve(g, pts.map(([T, s]) => [X(T), y0 - Math.min(s.w, wMax) / wMax * H]), "#1B86C8");
    curve(g, pts.map(([T, s]) => [X(T), y0 - s.I / iMax * H]), "#F5A91B");
    g.fillStyle = TH.mut; g.textAlign = "right"; g.font = "11px system-ui";
    g.fillText(Math.round(wMax), x0 - 4, y0 - H + 4); g.textAlign = "left"; g.fillText(iMax.toFixed(1), x0 + W + 4, y0 - H + 18);
    const T = +load.value;
    dot(g, X(T), y0 - Math.min(S.w, wMax) / wMax * H, "#1B86C8");
    dot(g, X(T), y0 - S.I / iMax * H, "#F5A91B");
  } else {
    const pMax = Math.max(1, ...pts.map(p => p[1].Pm)) * 1.15;
    axes(g, x0, y0, W, H, "Torque T (N·m)", "Power Pmech (W)", "Efficiency η (%)", "#2fbf75", "#a77bd0");
    curve(g, pts.map(([T, s]) => [X(T), y0 - s.Pm / pMax * H]), "#00A755");
    curve(g, pts.map(([T, s]) => [X(T), y0 - s.eta * H]), "#a77bd0");
    g.fillStyle = TH.mut; g.textAlign = "right"; g.font = "11px system-ui";
    g.fillText(pMax.toFixed(0), x0 - 4, y0 - H + 4); g.textAlign = "left"; g.fillText("100", x0 + W + 4, y0 - H + 18);
    const T = +load.value;
    dot(g, X(T), y0 - S.Pm / pMax * H, "#00A755");
    dot(g, X(T), y0 - S.eta * H, "#7B4FA0");
  }
}

/* ====================================================================
   5.  AC UI
   ==================================================================== */
let acF = 50, AC = { s: 0.03, ok: true };
const acLoad = $("acLoad");
host.querySelectorAll("[data-ml=acF] button").forEach(b => b.onclick = () => {
  acF = +b.dataset.f; host.querySelectorAll("[data-ml=acF] button").forEach(x => tog(x, x === b)); updateAC();
});
acLoad.oninput = () => updateAC();
$("aNo").onclick = () => { acLoad.value = 0; updateAC(); };
$("aRated").onclick = () => { acLoad.value = 8; updateAC(); };
$("aPull").onclick = () => { acLoad.value = 24; updateAC(); };
function updateAC() {
  const T = +acLoad.value; $("acLoadO").textContent = T.toFixed(1) + " N·m";
  AC = acSolve(T);
  const ns = acF === 50 ? 1500 : 1800, nr = ns * (1 - AC.s);
  $("aNs").textContent = ns; $("aNr").textContent = AC.ok ? nr.toFixed(0) : "0";
  $("aS").textContent = AC.ok ? (AC.s * 100).toFixed(1) : "100";
  $("aT").textContent = AC.ok ? T.toFixed(1) : acTorque(1).toFixed(1);
  $("wPull").classList.toggle("on", !AC.ok);
  $("wPull").textContent = "The load is larger than the pull-out torque (" + TMAX + " N·m). The motor cannot hold its speed and stalls.";
  drawACChart();
}
function drawACChart() {
  const c = $("acChart"); const { g, w, h } = setupCanvas(c);
  g.clearRect(0, 0, w, h);
  const x0 = 46, y0 = h - 36, W = w - 70, H = h - 62;
  const ns = acF === 50 ? 1500 : 1800, TM = 24;
  axes(g, x0, y0, W, H, "Rotor speed nR (rpm)", "Torque (N·m)", "", "#1B86C8");
  ticks(g, x0, y0, W, H, ns, [0, ns / 4, ns / 2, 3 * ns / 4, ns], v => v.toFixed(0));
  const pts = [];
  for (let i = 0; i <= 300; i++) { const n = i / 300 * ns; pts.push([x0 + n / ns * W, y0 - acTorque(1 - n / ns) / TM * H]); }
  curve(g, pts, "#1B86C8");
  const sp = SM, xp = x0 + (1 - sp) * W, yp = y0 - TMAX / TM * H;
  g.fillStyle = "#D0392B"; g.font = "700 11px system-ui"; g.textAlign = "right"; g.fillText("pull-out", xp - 8, yp + 4);
  g.fillStyle = "rgba(0,167,85,.10)"; g.fillRect(xp, y0 - H, x0 + W - xp, H);
  g.fillStyle = "#00A755"; g.textAlign = "right"; g.fillText("operating range", x0 + W - 3, y0 - H + 12);
  g.fillStyle = TH.mut; g.textAlign = "right"; g.font = "11px system-ui"; g.fillText(TM, x0 - 4, y0 - H + 4);
  const T = +acLoad.value;
  if (AC.ok) dot(g, x0 + (1 - AC.s) * W, y0 - T / TM * H, "#F5A91B");
  else dot(g, x0, y0 - acTorque(1) / TM * H, "#D0392B");
}

/* ====================================================================
   6.  TABS AND QUIZ
   ==================================================================== */
function setMode(m) {
  mode = m;
  host.querySelectorAll(".ml-modes button").forEach(b => tog(b, b.dataset.tab === m));
  $("dcPanel").classList.toggle("ml-hidden", m !== "dc");
  $("acPanel").classList.toggle("ml-hidden", m !== "ac");
  dc.visible = m === "dc"; ac.visible = m === "ac";
  $("lblForces").style.display = m === "dc" ? "" : "none";
  tField.checked = m === "ac"; tourEnd(); applyCut(); buildLegend();
  setGlow(selected, false); selected = null;
  resize(); m === "dc" ? updateDC() : updateAC();
}
host.querySelectorAll(".ml-modes button").forEach(b => b.onclick = () => setMode(b.dataset.tab));



/* ====================================================================
   7.  ANIMATION LOOP
   ==================================================================== */
function resize() {
  const r = $("viewWrap").getBoundingClientRect();
  if (!r.width) return;
  renderer.setSize(r.width, r.height); camera.aspect = r.width / r.height; camera.zoom = Math.min(1, camera.aspect / 1.3); camera.updateProjectionMatrix();
  if (mode === "dc") drawDCChart(); else if (mode === "ac") drawACChart();
}
window.addEventListener("resize", resize);
const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => resize()) : null;
if (ro) ro.observe($("viewWrap"));
const themeMo = new MutationObserver(() => { mode === "dc" ? drawDCChart() : drawACChart(); });
themeMo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

const clock = new THREE.Clock();
let rotAngle = 0, fieldAngle = 0, acRotAngle = 0, flow = 0, fieldFlow = 0, legendN = {};
const tmpV = new THREE.Vector3();
const shownParts = () => (mode === "dc" ? DC_PARTS : AC_PARTS).filter(k => !labelDivs[k].dataset.off);
function buildLegend() {                                              // on a phone the names stand below the picture, with numbers on the motor
  const box = $("legend"); box.innerHTML = ""; legendN = {};
  shownParts().forEach((k, i) => {
    legendN[k] = i + 1; labelDivs[k].firstChild.textContent = i + 1;
    const b = document.createElement("button"); b.type = "button"; b.style.setProperty("--c", parts[k].color); b.innerHTML = "<i>" + (i + 1) + "</i>"; b.append(parts[k].title); b.onclick = () => select(k); box.appendChild(b);
  });
}
function placeLabels(keys) {
  const r = $("viewWrap").getBoundingClientRect(), W = r.width, H = r.height, small = W < 620;
  $("viewWrap").classList.toggle("ml-small", small); $("legend").classList.toggle("ml-hidden", !small || !tLabels.checked);
  const st = step(), list = [];
  for (const [k, d] of Object.entries(labelDivs)) {
    const show = tLabels.checked && keys.includes(k) && !d.dataset.off && (st || tCut.checked || +tExplode.value > 0.3 || /frame/.test(k)) && !(st && st.show && !st.show.includes(k)) && !(k === "acfield" && !acField.visible);
    d.classList.toggle("ml-hide", !show); leaders[k].style.display = show && !small ? "" : "none";
    if (!show) continue;
    tmpV.copy(parts[k].anchor()); explodeOffset(k, tmpV); tmpV.project(camera);
    list.push({ k, d, x: (tmpV.x + 1) / 2 * W, y: (1 - tmpV.y) / 2 * H });
  }
  if (small) [...$("legend").children].forEach((b, i) => b.classList.toggle("ml-hidden", !list.some(l => legendN[l.k] === i + 1)));
  if (small) {                                                        // numbers next to the part, pushed apart when they meet
    for (let n = 0; n < 6; n++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j], dx = b.x - a.x, dy = b.y - a.y, q = Math.hypot(dx, dy) || 1;
      if (q < 27) { const m = (27 - q) / 2; a.x -= dx / q * m; a.y -= dy / q * m; b.x += dx / q * m; b.y += dy / q * m; }
    }
    list.forEach(l => { l.d.style.left = Math.max(14, Math.min(W - 14, l.x)) + "px"; l.d.style.top = Math.max(14, Math.min(H - 14, l.y)) + "px"; });
    return;
  }
  list.sort((a, b) => a.x - b.x); const half = Math.ceil(list.length / 2);
  [list.slice(0, half), list.slice(half)].forEach((col, side) => {    // names in two columns beside the motor, joined to the parts by lines
    col.sort((a, b) => a.y - b.y);
    const gap = 40, top = 74, bot = H - 58; let y = top;
    col.forEach(l => { l.ty = y = Math.max(l.y, y); y += gap; });
    for (let i = col.length - 1, m = bot; i >= 0; i--) { col[i].ty = Math.min(col[i].ty, m); m = col[i].ty - gap; }
    col.forEach(l => {
      l.w = l.w || l.d.offsetWidth; const tx = side ? W - 12 - l.w : 12;
      l.d.style.left = tx + "px"; l.d.style.top = l.ty + "px";
      const [a, b, c] = leaders[l.k].children, x1 = side ? tx : tx + l.w;
      for (const e of [a, b]) { e.setAttribute("x1", x1); e.setAttribute("y1", l.ty); e.setAttribute("x2", l.x); e.setAttribute("y2", l.y); }
      c.setAttribute("cx", l.x); c.setAttribute("cy", l.y);
    });
  });
}
function explodeOffset(k, v) {
  const e = +tExplode.value;
  const off = { frame: [0, -2.9, 0], magnets: [0, 0.9, 0], poles: [0, 0.9, 0], comm: [1.4, 0, 0], brushes: [1.4, 0, 0], acrotor: [3.2, 0, 0], acshaft: [3.2, 0, 0], acframe: [-2.6, 0, 0] }[k];
  if (off) v.add(new THREE.Vector3(off[0] * e, off[1] * e, off[2] * e));
}

let alive = true, raf = 0;
const YEL = 0xf0a21c, PUR = 0x7b4fa0, COP = 0xc8763a;
function drawDC(dt, e, st) {
  const one = st && st.one, run = !st || st.run, on = one ? true : S.Ia > 0.02;
  if (run) rotAngle -= Math.min(S.w, 700) / 240 * 1.6 * dt;            // slowed down so it can be seen
  else if (st.from !== undefined) { const q = Math.min(1, (TOUR.t % (st.sec + 1.5)) / st.sec); rotAngle = st.from + (st.to - st.from) * q; }
  rotor.rotation.x = rotAngle;
  frame.position.y = -2.9 * e; magUp.position.y = poleUp.position.y = 0.9 * e; magDn.position.y = poleDn.position.y = -0.9 * e;
  comm.position.x = COMX + 1.4 * e; brushes.position.x = 1.4 * e;
  const showCur = st ? !!st.cur : tCurrent.checked, I = one ? 2.2 : S.Ia, sp = Math.min(1.5, 0.22 + I * 0.13) * (on ? 1 : 0);
  flow += sp * dt; fieldFlow += (dcType === "shunt" || dcType === "compound" ? 0.35 : 0) * dt;
  // colour of a coil side = direction of its current, set by its position (the commutator effect)
  for (const b of bars) {
    const y = Math.cos(b.userData.a + rotAngle), m = b.userData.mat, live = on && showCur, col = live ? (y > 0 ? PUR : YEL) : COP;
    m.color.setHex(col); m.emissive.setHex(live ? col : 0); m.emissiveIntensity = live ? 0.12 + 0.3 * Math.min(1, I / 4) : 0;
    b.children.forEach(c => { c.userData.keepEm = true; });
  }
  rotDots.begin(); leadDots.begin(); fieldDots.begin();
  if (showCur && on) {
    if (one) { const dir = Math.cos(rotAngle) > 0 ? 1 : -1, n = 44; for (let i = 0; i < n; i++) { const u = frac(i / n + flow * 0.12); rotDots.put(oneCoil.getPointAt(dir > 0 ? u : 1 - u), 1.15); } }
    else if (e < 0.05) for (const b of bars) { const y = Math.cos(b.userData.a + rotAngle), n = 7; if (Math.abs(y) < 0.12) continue;
      for (let i = 0; i < n; i++) { const u = frac(i / n + flow * 0.28), v = barPath.getPointAt(y > 0 ? u : 1 - u), c = Math.cos(b.userData.a), z = Math.sin(b.userData.a); rotDots.put(v.set(v.x, v.y * c - v.z * z, v.y * z + v.z * c)); } }
    for (let i = 0; i < 14; i++) { const u = frac(i / 14 + flow * 0.22); leadDots.put(leadPts[1].getPointAt(1 - u)); leadDots.put(leadPts[-1].getPointAt(u)); }
    if (dcType !== "pm" && !one) for (const l of fieldLoops) { if (!fieldCoils[l.kind][0].visible) continue; const n = 18, f = l.kind === "series" ? flow * 0.16 : fieldFlow * 0.3; for (let i = 0; i < n; i++) { const v = l.c.getPointAt(frac(i / n + f)); v.y = l.y + l.grp.position.y; fieldDots.put(v); } }
  }
  rotDots.end(); leadDots.end(); fieldDots.end();
  // forces on the wires: in the tour they follow the coil, otherwise they stand at the top and the bottom
  const Tdev = Math.max(0, S.stalled ? S.Tdev : S.T + TF), L = one ? 1 : 0.4 + Math.min(1, Tdev / 0.4) * 1.0;
  forceGrp.visible = (st ? !!st.force : tForces.checked && tCut.checked) && on && e < 0.05;
  sN.visible = sS.visible = !!st || tCut.checked || e > 0.3;
  const p = one ? polar(0, 1, rotAngle) : V3(-1.0, 1.0, 0), up = p.y >= 0 ? 1 : -1;
  fTop.position.set(p.x, up * Math.abs(p.y) , up * p.z); fBot.position.set(p.x, -up * Math.abs(p.y), -up * p.z); fTop.len(L); fBot.len(L);
  fT1.position.copy(fTop.position).add(V3(0, 0.22, -L * 0.75)); fT2.position.copy(fBot.position).add(V3(0, -0.22, L * 0.75));
  fieldGrp.visible = (st ? !!st.field : tField.checked && tCut.checked) && e < 0.05;
  setText($("speedtag"), S.w > 0.5 ? "Animation is slowed down. Real speed: " + (S.w * 60 / (2 * Math.PI)).toFixed(0) + " rpm." : "The rotor is not turning.");
}
function drawAC(dt, e, st) {
  const v = 0.75;                                                      // rad/s on screen at nS
  let part = AC.ok ? 1 - AC.s : 0; if (st && (TOUR.i < 2 || st.hold)) part = 0;
  if (st && st.start) { tourSpeed += (part - tourSpeed) * Math.min(1, dt * 0.35); part = tourSpeed; }
  fieldAngle += v * dt; acRotAngle += v * part * dt;
  acRotor.rotation.x = -acRotAngle; acRotor.position.x = 3.2 * e; acFrame.position.x = -2.6 * e;
  acField.rotation.x = -fieldAngle; acField.visible = (st ? !!st.field : tField.checked && tCut.checked) && e < 0.05;
  teeth.forEach(t => { t.sp.visible = !!st || tCut.checked || e > 0.3; });
  const showCur = st ? !!st.cur : tCurrent.checked;
  statDots.begin(); cageDots.begin();
  teeth.forEach((t, j) => {
    const w = 2 * fieldAngle - j * Math.PI / 3, i = Math.cos(w);       // current of the coil, seen as N (+) or S (−) toward the rotor
    t.mat.emissiveIntensity = 0.55 * i * i; t.in2.children.forEach(c => { c.userData.keepEm = true; });
    if (showCur && t.g.visible && e < 0.05) for (let q = 0; q < 8; q++) { const p = toothLoop.getPointAt(frac(q / 8 + 0.06 * Math.sin(w))), a = t.deg * RAD, y = 1.63 + 0.04; statDots.put(p.set(p.x, y * Math.cos(a) - p.z * Math.sin(a), y * Math.sin(a) + p.z * Math.cos(a)), 0.35 + 0.75 * Math.abs(i)); }
  });
  const slip = 1 - part, amp = Math.min(1, slip * 6);
  for (const b of cageBars) {
    const c = Math.cos(2 * (b.a - acRotAngle + fieldAngle)) * amp;     // + under an N pole: the current goes along +x, so the force follows the field
    b.off += c * 0.5 * dt; const m = b.mesh.material; b.mesh.userData.keepEm = true; m.emissive.setHex(c > 0 ? PUR : YEL); m.emissiveIntensity = showCur ? 0.55 * Math.abs(c) : 0;
    if (showCur && amp > 0.02 && !(st && TOUR.i < 2)) for (let q = 0; q < 4; q++) cageDots.put(polar(-1.12 + 2.24 * frac(q / 4 + b.off), 1.0, b.a), Math.abs(c));
  }
  statDots.end(); cageDots.end();
  const ns = acF === 50 ? 1500 : 1800;
  setText($("speedtag"), "Animation is slowed down. Field: " + ns + " rpm, rotor: " + (AC.ok ? (ns * (1 - AC.s)).toFixed(0) : 0) + " rpm.");
  if (st) drawWaves();
}
function animate() {
  if (!alive) return;
  raf = requestAnimationFrame(animate);
  const real = Math.min(clock.getDelta(), 0.05), dt = paused ? 0 : real * (slow ? 0.3 : 1), e = +tExplode.value, st = step();
  TOUR.t += dt; ground.visible = e < 0.05; ground.position.y = mode === "dc" ? -2.14 : -2.53;
  if (mode === "dc") drawDC(dt, e, st); else drawAC(dt, e, st);
  if (camGoal) { const q = 1 - Math.exp(-real * 4); camera.position.lerp(camGoal, q); controls.target.lerp(aimGoal || AIM, q); if (camera.position.distanceTo(camGoal) < 0.02) camGoal = null; }
  const z = Math.min(1, camera.aspect / 1.3) * (1 - 0.3 * e) * (TOUR.on && mode === "dc" ? 0.86 : 1); if (Math.abs(z - camera.zoom) > 1e-4){ camera.zoom = z; camera.updateProjectionMatrix(); }
  controls.update();
  camera.updateMatrixWorld();
  placeLabels(mode === "dc" ? DC_PARTS : AC_PARTS);
  renderer.render(scene, camera);
}

setType("pm");
applyCut();
resize();
updateDC(); updateAC();
animate();
function dispose() {
  alive = false; cancelAnimationFrame(raf);
  window.removeEventListener("resize", resize); if (ro) ro.disconnect(); themeMo.disconnect();
  controls.dispose();
  if (scene.environment) scene.environment.dispose();
  scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); if (m.bumpMap) m.bumpMap.dispose(); m.dispose(); }); });
  renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss();
  host.innerHTML = "";
}
return { dispose, setMode, setType, noGL };

}

window.MotorLab = { mount };
