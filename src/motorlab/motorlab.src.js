import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";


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
  <section id="ml-viewWrap" class="ml-viewwrap" aria-label="3D view of the motor">
    <div id="ml-view" class="ml-view"></div>
    <div id="ml-labels" class="ml-labels"></div>
    <div class="ml-toolbar">
      <label><input type="checkbox" id="ml-tLabels" checked> Labels</label>
      <label id="ml-lblForces"><input type="checkbox" id="ml-tForces" checked> Forces</label>
      <label><input type="checkbox" id="ml-tField"> Field</label>
      <label><input type="checkbox" id="ml-tCut" checked> Cut open</label>
      <label>Explode <input type="range" id="ml-tExplode" min="0" max="1" step="0.01" value="0" aria-label="Explode the motor"></label>
      <button type="button" id="ml-tReset">Reset view</button>
    </div>
    <div class="ml-speedtag" id="ml-speedtag">Animation is slowed down so you can see it turn.</div>
    <div class="ml-hint">Drag to turn · Scroll to zoom · Click a part</div>
  </section>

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
      <p id="ml-infoPA">The three coil currents rise and fall one after another. Together they make a magnetic field that turns (red arrow). The field induces currents in the rotor bars, and the rotor is pulled along, a little slower than the field.</p>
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
if (!renderer) renderer = { domElement: document.createElement("canvas"), setSize() {}, setPixelRatio() {}, render() {}, dispose() {}, forceContextLoss() {}, localClippingEnabled: false };
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.localClippingEnabled = true;
if (!noGL) view.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
const HOME = new THREE.Vector3(6.4, 3.7, 7.9);
camera.position.copy(HOME);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.target.set(0.4, 0, 0); controls.minDistance = 4; controls.maxDistance = 20;

scene.add(new THREE.HemisphereLight(0xffffff, 0xb9c2cc, 1.3));
const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(5, 8, 6); scene.add(sun);
const fill = new THREE.DirectionalLight(0xffffff, 0.6); fill.position.set(-6, 2, -4); scene.add(fill);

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

/* ---------- helpers ---------- */
function along(mesh) { mesh.rotation.z = Math.PI / 2; return mesh; }   // cylinder axis -> x
function arcShell(rIn, rOut, a0, a1, len, mat) {
  const sh = new THREE.Shape();
  sh.absarc(0, 0, rOut, a0, a1, false);
  sh.absarc(0, 0, rIn, a1, a0, true);
  const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, curveSegments: 40 });
  g.translate(0, 0, -len / 2);
  const m = new THREE.Mesh(g, mat);
  m.rotation.y = Math.PI / 2;           // extrude along x; shape lies in the y-z plane
  return m;
}

/* ================= DC MOTOR ================= */
const dc = new THREE.Group(); scene.add(dc);
const rotor = new THREE.Group(); dc.add(rotor);
const LEN = 2.4;

const shaft = along(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 6.4, 32), MAT.steel()));
shaft.position.x = 0.5; rotor.add(shaft);

const core = new THREE.Group(); rotor.add(core);
const coreMat = MAT.iron();
const NS = 12;
core.add(along(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, LEN, 40), coreMat)));
for (let k = 0; k < NS; k++) {               // teeth
  const a = (k + 0.5) / NS * Math.PI * 2;
  const t = new THREE.Mesh(new THREE.BoxGeometry(LEN, 0.42, 0.22), coreMat);
  t.position.set(0, 0.82 * Math.cos(a), 0.82 * Math.sin(a));
  t.rotation.x = -a;
  core.add(t);
}
const bars = [];                               // winding bars in the slots
const winding = new THREE.Group(); rotor.add(winding);
for (let k = 0; k < NS; k++) {
  const a = k / NS * Math.PI * 2;
  const mat = M(0xc8763a, { m: 0.6, r: 0.35 });
  const b = new THREE.Mesh(new THREE.BoxGeometry(LEN + 0.25, 0.3, 0.26), mat);
  b.position.set(0, 0.84 * Math.cos(a), 0.84 * Math.sin(a));
  b.rotation.x = -a;
  b.userData.a = a;
  winding.add(b); bars.push(b);
}
for (const x of [-LEN / 2 - 0.16, LEN / 2 + 0.16]) {   // end turns
  const r = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.13, 12, 48), MAT.copper());
  r.rotation.y = Math.PI / 2; r.position.x = x; winding.add(r);
}

const comm = new THREE.Group(); rotor.add(comm);
const COMX = 2.05;
comm.add(along(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.62, 24), M(0x3a2f28, { m: 0.1, r: 0.8 }))));
const NC = 12;
for (let k = 0; k < NC; k++) {
  const g = new THREE.CylinderGeometry(0.46, 0.46, 0.6, 6, 1, false, k / NC * Math.PI * 2, Math.PI * 2 / NC * 0.82);
  comm.add(along(new THREE.Mesh(g, MAT.copper())));
}
comm.position.x = COMX;

const brushes = new THREE.Group(); dc.add(brushes);
for (const s of [1, -1]) {
  const g = new THREE.Group();
  const carbon = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.42), MAT.graphite());
  carbon.position.z = s * 0.67;
  const holder = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.34), MAT.brass());
  holder.position.z = s * 1.02;
  const lead = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 8), MAT.copper());
  lead.rotation.x = Math.PI / 2; lead.position.set(0, 0.25, s * 1.5);
  g.add(carbon, holder, lead);
  g.position.x = COMX;
  g.userData.s = s;
  brushes.add(g);
}

/* stator variants */
const statorPM = new THREE.Group(), statorW = new THREE.Group();
dc.add(statorPM, statorW);
const magN = arcShell(1.12, 1.48, Math.PI / 2 - 0.95, Math.PI / 2 + 0.95, LEN + 0.1, M(0xD0392B, { m: 0.2, r: 0.5 }));
const magS = arcShell(1.12, 1.48, -Math.PI / 2 - 0.95, -Math.PI / 2 + 0.95, LEN + 0.1, M(0x1B86C8, { m: 0.2, r: 0.5 }));
statorPM.add(magN, magS);
function textSprite(txt, color) {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d"); x.fillStyle = color; x.font = "bold 96px Arial";
  x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(txt, 64, 70);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.scale.set(0.5, 0.5, 1); return s;
}
const sN = textSprite("N", "#ffffff"); sN.position.set(-LEN / 2 - 0.15, 1.3, 0); magN.add; statorPM.add(sN);
const sS = textSprite("S", "#ffffff"); sS.position.set(-LEN / 2 - 0.15, -1.3, 0); statorPM.add(sS);

const poleTop = arcShell(1.12, 1.4, Math.PI / 2 - 0.85, Math.PI / 2 + 0.85, LEN + 0.1, MAT.iron());
const poleBot = arcShell(1.12, 1.4, -Math.PI / 2 - 0.85, -Math.PI / 2 + 0.85, LEN + 0.1, MAT.iron());
statorW.add(poleTop, poleBot);
const fieldCoils = { series: [], shunt: [] };
function fieldCoil(y, kind, off) {
  const col = kind === "series" ? 0xE08A2E : 0x2FA36B;
  const g = new THREE.Mesh(new THREE.TorusGeometry(1, 0.12, 12, 40), M(col, { m: 0.6, r: 0.35 }));
  g.scale.set(1.25, 0.55, 1);
  g.rotation.x = Math.PI / 2;
  g.position.set(off, y, 0);
  statorW.add(g); fieldCoils[kind].push(g);
}
for (const y of [1.62, -1.62]) { fieldCoil(y, "shunt", -0.35); fieldCoil(y + Math.sign(y) * 0.0, "series", 0.45); }

/* frame (cut open) */
const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.0);
const frameMat = M(0xa9b3bd, { m: 0.7, r: 0.35, side: THREE.DoubleSide });
const frame = new THREE.Group(); dc.add(frame);
const frameShell = along(new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 3.3, 64, 1, true), frameMat));
const frameIn = along(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 3.3, 64, 1, true), frameMat));
const endCap = new THREE.Mesh(new THREE.RingGeometry(0.2, 1.75, 64), frameMat);
endCap.rotation.y = Math.PI / 2; endCap.position.x = -1.65;
frame.add(frameShell, frameIn, endCap);
for (const s of [1, -1]) {
  const foot = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.7), frameMat);
  foot.position.set(0, -1.9, s * 0.9); frame.add(foot);
}

/* forces and field */
const forceGrp = new THREE.Group(); dc.add(forceGrp);
const fTop = new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1.55, 0.85, 0), 1, 0x00A755, 0.32, 0.22);
const fBot = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1.55, -0.85, 0), 1, 0x00A755, 0.32, 0.22);
forceGrp.add(fTop, fBot);
[fTop, fBot].forEach(a => { a.line.material.linewidth = 3; a.renderOrder = 9;
  a.line.material.depthTest = false; a.cone.material.depthTest = false; });
const turnArrow = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.05, 8, 60, Math.PI * 0.6),
  new THREE.MeshBasicMaterial({ color: 0x2B333B, depthTest: false }));
turnArrow.rotation.y = Math.PI / 2; turnArrow.position.x = -LEN / 2 - 0.75; turnArrow.renderOrder = 9;
const turnHead = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 16), new THREE.MeshBasicMaterial({ color: 0x2B333B, depthTest: false }));
turnHead.renderOrder = 9;
forceGrp.add(turnArrow, turnHead);

const fieldGrp = new THREE.Group(); dc.add(fieldGrp);
for (const x of [-1.6, -0.8, 0, 0.8]) for (const z of [-0.5, 0, 0.5]) for (const y0 of [1.55, -0.95]) {
  if (x > -1.5 && y0 > 0 && false) continue;
  const a = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(x, y0, z), 0.6, 0x2f8fd6, 0.22, 0.16);
  a.line.material.transparent = true; a.line.material.opacity = 0.75; a.line.material.depthTest = false;
  a.cone.material.depthTest = false; a.renderOrder = 8;
  fieldGrp.add(a);
}
fieldGrp.visible = false;

/* register DC parts */
reg("shaft", "Shaft", "The steel rod in the middle. It turns and gives the mechanical power (torque T and speed ω) to the load.", "#2B333B", [shaft], () => new THREE.Vector3(3.4, 0.25, 0));
reg("core", "Rotor (armature)", "The turning part. Coils of wire sit in the slots of an iron core. The current in these coils meets the stator field, and the forces turn the rotor.", "#5A6570", [core], () => new THREE.Vector3(-0.3, 1.05, 0));
reg("winding", "Armature coils", "Copper wire in the rotor slots. Purple: current goes one way. Orange: it goes the other way. Watch the colours change as each coil passes the brushes.", "#C8763A", [winding], () => new THREE.Vector3(-1.4, 0.75, 0.55));
reg("comm", "Commutator", "A ring of copper segments with insulation between them. It turns with the rotor. Each half turn it reverses the current in the coil, so the forces always turn the rotor the same way.", "#A0642A", [comm], () => new THREE.Vector3(COMX + 0.15, 0.5, 0.2));
reg("brushes", "Brushes", "Two fixed carbon (graphite) blocks pressed on the commutator. They carry the current from the supply into the turning coils.", "#30353a", [brushes], () => new THREE.Vector3(COMX, 0.25, 1.05));
reg("magnets", "Stator magnets", "The part that stays still. Two permanent magnets, N and S, make a fixed magnetic field B across the rotor.", "#D0392B", [statorPM], () => new THREE.Vector3(0.6, 1.5, 0));
reg("poles", "Field poles and coils", "In a wound motor, the stator field comes from coils on iron poles. Orange: series field coil. Green: shunt field coil.", "#2FA36B", [statorW], () => new THREE.Vector3(0.6, 1.85, 0));
reg("frame", "Frame (housing)", "The steel case. It holds the stator and the bearings, and it closes the magnetic path.", "#7A848E", [frame], () => new THREE.Vector3(-0.8, -1.8, 0.6));

/* ================= AC INDUCTION MOTOR ================= */
const ac = new THREE.Group(); scene.add(ac); ac.visible = false;
const acRotor = new THREE.Group(); ac.add(acRotor);
const acShaft = along(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 6, 32), MAT.steel()));
acRotor.add(acShaft);
const acCore = along(new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 2.3, 48), M(0x8a949e, { m: 0.5, r: 0.5, op: 0.55 })));
acRotor.add(acCore);
const cage = new THREE.Group(); acRotor.add(cage);
const alu = M(0xd9dde2, { m: 0.85, r: 0.25 });
for (let k = 0; k < 18; k++) {
  const a = k / 18 * Math.PI * 2;
  const b = along(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.5, 10), alu));
  b.position.set(0, 0.92 * Math.cos(a), 0.92 * Math.sin(a)); cage.add(b);
}
for (const x of [-1.25, 1.25]) {
  const r = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.11, 12, 48), alu);
  r.rotation.y = Math.PI / 2; r.position.x = x; cage.add(r);
}
const marker = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.3), new THREE.MeshBasicMaterial({ color: 0x2B333B }));
marker.position.set(1.42, 0.92, 0); acRotor.add(marker);

const acStator = new THREE.Group(); ac.add(acStator);
const acStatorMat = M(0xa9b3bd, { m: 0.7, r: 0.35, side: THREE.DoubleSide });
const acRing = new THREE.Group(); acStator.add(acRing);
acRing.add(along(new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 2.6, 64, 1, true), acStatorMat)));
acRing.add(along(new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.75, 2.6, 64, 1, true), acStatorMat)));
for (const x of [-1.3, 1.3]) {
  const r = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.05, 64), acStatorMat);
  r.rotation.y = Math.PI / 2; r.position.x = x; acRing.add(r);
}
const PH = [0x1B86C8, 0xF5A91B, 0x00A755];
const phaseCoils = [];
for (let k = 0; k < 3; k++) for (const sgn of [1, -1]) {
  const a = Math.PI / 2 - k * 2 * Math.PI / 3 + (sgn < 0 ? Math.PI : 0);
  const mat = M(PH[k], { m: 0.3, r: 0.4, em: PH[k] });
  const c = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.2, 0.42), mat);
  c.position.set(0, 1.6 * Math.cos(a), 1.6 * Math.sin(a));
  c.rotation.x = -a;
  acStator.add(c); phaseCoils.push({ mesh: c, k, sgn });
}
const fieldArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1.6, 0, 0), 1.45, 0xD0392B, 0.45, 0.32);
const fieldArrow2 = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1.5, 0, 0), 1.35, 0xD0392B, 0.38, 0.26);
fieldArrow2.setDirection(new THREE.Vector3(0, -1, 0));
[fieldArrow].forEach(a => { a.line.material.depthTest = false; a.cone.material.depthTest = false; a.renderOrder = 9; });
fieldArrow2.visible = false;
ac.add(fieldArrow);
const phaseSprites = [];
["A", "B", "C"].forEach((t, k) => {
  const s = textSprite(t, ["#1B86C8", "#D48A00", "#00A755"][k]);
  const a = Math.PI / 2 - k * 2 * Math.PI / 3;
  s.position.set(-1.65, 2.35 * Math.cos(a), 2.35 * Math.sin(a)); ac.add(s); phaseSprites.push(s);
});

reg("acstator", "Stator (field coils)", "Fixed coils in the slots of the stator. They are fed by three-phase AC: coils A, B and C. The colours glow brighter when the coil current is larger.", "#1B86C8", [acStator], () => new THREE.Vector3(0.6, 2.15, 0));
reg("acrotor", "Rotor (squirrel cage)", "Metal bars joined by two end rings, like a cage. No wire touches it. The turning field induces currents in the bars, and the rotor is pulled along.", "#7A848E", [cage, acCore], () => new THREE.Vector3(1.35, 1.15, 0.2));
reg("acshaft", "Shaft", "It turns with the rotor and drives the load. The black block on the rotor helps you see how fast it turns.", "#2B333B", [acShaft], () => new THREE.Vector3(3.1, 0.3, 0));
reg("acfield", "Turning magnetic field", "The red arrow is the stator field. It turns at the synchronous speed nS. The rotor always turns a little slower: this difference is the slip.", "#D0392B", [], () => new THREE.Vector3(-1.5, 1.55, 0));

/* ====================================================================
   3.  LABELS, PICKING, VIEW OPTIONS
   ==================================================================== */
const labelsEl = $("labels");
const labelDivs = {};
for (const [k, p] of Object.entries(parts)) {
  const d = document.createElement("div");
  d.className = "ml-lab"; d.textContent = p.title; d.style.setProperty("--c", p.color);
  d.onclick = () => select(k);
  labelsEl.appendChild(d); labelDivs[k] = d;
}
const DC_PARTS = ["shaft", "core", "winding", "comm", "brushes", "magnets", "poles", "frame"];
const AC_PARTS = ["acstator", "acrotor", "acshaft", "acfield"];

let selected = null;
function setGlow(key, on) {
  if (!key) return;
  parts[key].objs.forEach(o => o.traverse(c => {
    if (c.isMesh && c.material && c.material.emissive && !c.userData.keepEm) {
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
      tField = $("tField"), tCut = $("tCut"),
      tExplode = $("tExplode");
tField.onchange = () => fieldGrp.visible = tField.checked && mode === "dc";
tForces.onchange = () => forceGrp.visible = tForces.checked;
function applyCut() {
  const planes = tCut.checked ? [clipPlane] : [];
  const mats = [frameMat, acStatorMat];
  [statorPM, statorW].forEach(g => g.traverse(c => { if (c.isMesh && !c.isSprite) mats.push(c.material); }));
  mats.forEach(m => { m.clippingPlanes = planes; m.side = THREE.DoubleSide; m.needsUpdate = true; });
}
tCut.onchange = applyCut; applyCut();
$("tReset").onclick = () => { camera.position.copy(HOME); controls.target.set(0.4, 0, 0); tExplode.value = 0; };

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
  labelDivs.poles.dataset.off = t === "pm" ? 1 : "";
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
  fieldGrp.visible = tField.checked && m === "dc";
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
let rotAngle = 0, fieldAngle = 0, acRotAngle = 0, wt = 0;
const tmpV = new THREE.Vector3();
function placeLabels(keys) {
  const r = renderer.domElement.getBoundingClientRect();
  for (const [k, d] of Object.entries(labelDivs)) {
    const show = tLabels.checked && keys.includes(k) && !d.dataset.off;
    d.classList.toggle("ml-hide", !show);
    if (!show) continue;
    tmpV.copy(parts[k].anchor());
    const owner = parts[k].objs[0];
    if (owner) { owner.parent.updateMatrixWorld(); }
    explodeOffset(k, tmpV);
    tmpV.project(camera);
    d.style.left = ((tmpV.x + 1) / 2 * r.width) + "px";
    d.style.top = ((1 - tmpV.y) / 2 * r.height - 12) + "px";
  }
}
function explodeOffset(k, v) {
  const e = +tExplode.value;
  const off = { frame: [0, -2.4, 0], magnets: [0, 0, 0], poles: [0, 0, 0], comm: [1.4, 0, 0], brushes: [1.4, 0, 0],
    acstator: [0, 0, 0], acrotor: [2.6, 0, 0], acshaft: [2.6, 0, 0], acfield: [0, 0, 0] }[k];
  if (off) v.add(new THREE.Vector3(off[0] * e, off[1] * e, off[2] * e));
  if (k === "magnets" || k === "poles") v.y += 0.9 * e;
}

let alive = true, raf = 0;
function animate() {
  if (!alive) return;
  raf = requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const e = +tExplode.value;
  if (mode === "dc") {
    // visual speed: proportional to ω, capped and slowed so it can be seen
    const vis = Math.min(S.w, 700) / 240 * 1.6;           // rad/s on screen
    rotAngle -= vis * dt;
    rotor.rotation.x = rotAngle;
    frame.position.y = -2.4 * e;
    statorPM.children[0].position.y = 0.9 * e; statorPM.children[1].position.y = -0.9 * e;
    sN.position.y = 1.3 + 0.9 * e; sS.position.y = -1.3 - 0.9 * e;
    poleTop.position.y = 0.9 * e; poleBot.position.y = -0.9 * e;
    fieldCoils.series.concat(fieldCoils.shunt).forEach(c => c.position.y = Math.sign(c.position.y || 1) * (1.62 + 0.9 * e));
    comm.position.x = COMX + 1.4 * e; brushes.position.x = 1.4 * e;
    // coil colours: current direction by position (the commutator effect)
    const I = S.Ia, on = I > 0.02;
    for (const b of bars) {
      const ang = b.userData.a + rotAngle;
      const y = Math.cos(ang);
      const col = !on ? 0xc8763a : (y > 0 ? 0x7B4FA0 : 0xF5A91B);
      b.material.color.setHex(col);
      const k = on ? Math.min(1, Math.abs(y) * 0.35 + 0.15) * Math.min(1, I / 4) : 0;
      b.material.emissive.setHex(col); b.material.emissiveIntensity = k * 0.6; b.userData.keepEm = true;
    }
    // forces: size grows with torque
    const Tdev = Math.max(0, S.stalled ? S.Tdev : S.T + TF);
    const L = 0.35 + Math.min(1, Tdev / 0.4) * 1.3;
    forceGrp.visible = tForces.checked && on;
    fTop.setLength(L, 0.42, 0.3); fBot.setLength(L, 0.42, 0.3);
    turnHead.position.set(-LEN / 2 - 0.75, 0, -1.35);
    turnHead.rotation.set(Math.PI, 0, 0);
    setText($("speedtag"), S.w > 0.5 ? "Animation is slowed down. Real speed: " + (S.w * 60 / (2 * Math.PI)).toFixed(0) + " rpm."
                                          : "The rotor is not turning.");
    placeLabels(DC_PARTS);
  } else if (mode === "ac") {
    // field turns at a slow visual rate; rotor at (1 - s) of it
    const visField = 1.1;                                   // rad/s on screen at nS
    fieldAngle += visField * dt;
    acRotAngle += visField * (AC.ok ? 1 - AC.s : 0) * dt;
    acRotor.rotation.x = -acRotAngle;
    acRotor.position.x = 2.6 * e;
    const dir = new THREE.Vector3(0, Math.cos(fieldAngle), -Math.sin(fieldAngle));
    fieldArrow.setDirection(dir);
    fieldArrow.position.set(-1.6, 0, 0);
    for (const p of phaseCoils) {
      const i = Math.cos(fieldAngle - p.k * 2 * Math.PI / 3);
      p.mesh.material.emissiveIntensity = 0.05 + 0.55 * Math.max(0, i * p.sgn);
      p.mesh.userData.keepEm = true;
    }
    setText($("speedtag"), "Animation is slowed down. Field: " + (acF === 50 ? 1500 : 1800) + " rpm, rotor: " +
      (AC.ok ? ((acF === 50 ? 1500 : 1800) * (1 - AC.s)).toFixed(0) : 0) + " rpm.");
    placeLabels(AC_PARTS);
  }
  controls.update();
  renderer.render(scene, camera);
}

setType("pm");
resize();
updateDC(); updateAC();
animate();
function dispose() {
  alive = false; cancelAnimationFrame(raf);
  window.removeEventListener("resize", resize); if (ro) ro.disconnect(); themeMo.disconnect();
  controls.dispose();
  scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
  renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss();
  host.innerHTML = "";
}
return { dispose, setMode, setType, noGL };

}

window.MotorLab = { mount };
