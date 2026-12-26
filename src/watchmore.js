// ===== Watch: five topics of the final chapters that had no animation, and the instantaneous power =====
function sbox(x, y, w, h, extra){ return '<rect x="' + (x - w / 2) + '" y="' + (y - h / 2) + '" width="' + w + '" height="' + h + '" rx="3" fill="none" stroke="#5b6b7b" stroke-width="2.4"' + (extra || "") + "/>"; }
function polarDeg(z){ return Math.atan2(z[1], z[0]) * 180 / Math.PI; }
function cxt(z, d){ return nf(z[0], d == null ? 2 : d) + (z[1] < -1e-9 ? " − j" + nf(-z[1], d == null ? 2 : d) : " + j" + nf(z[1], d == null ? 2 : d)); }

// ---------- Chapter 6: capacitors in series and parallel ----------
SIMS["6"].push(
  { t: "Capacitors in series and parallel", d: "The battery charges two capacitors. In series both get the same charge Q. In parallel both get the same voltage E. The charging is shown in slow motion.",
    ctl: [{ id: "sw", type: "sw", label: "Connection", opts: ["Series", "Parallel"], val: 0 }, { id: "a", label: "C₁", min: 1, max: 12, step: 1, val: 3, unit: "μF" }, { id: "b", label: "C₂", min: 1, max: 12, step: 1, val: 6, unit: "μF" }, { id: "E", label: "E", min: 6, max: 24, step: 2, val: 18, unit: "V" }],
    q: function(v){ var C = v.sw ? v.a + v.b : v.a * v.b / (v.a + v.b); return v.sw ? { C: C, Q: C * v.E, q1: v.a * v.E, q2: v.b * v.E, v1: v.E, v2: v.E } : { C: C, Q: C * v.E, q1: C * v.E, q2: C * v.E, v1: C * v.E / v.a, v2: C * v.E / v.b }; },
    spd: function(){ return [0.16]; },
    draw: function(v, ph){
      var q = this.q(v), t = ((ph[0] % 1) + 1) % 1, g = Math.min(1, (1 - Math.exp(-7 * t)) / 0.995), on = 1 - g > 0.02, o = "", self = this;
      function plates(x, y, Q){ var n = Math.max(1, Math.round(Math.sqrt(Q * g) / 2.2)), s = "", i; for (i = 0; i < n; i++){ var dx = (i - (n - 1) / 2) * 9; s += '<circle cx="' + (x + dx).toFixed(1) + '" cy="' + (y - 11) + '" r="3" fill="#c0392b"/><circle cx="' + (x + dx).toFixed(1) + '" cy="' + (y + 11) + '" r="3" fill="#0b6bab"/>'; } return g < 0.04 ? "" : s; }
      function cap(x, y){ return wr(x + "," + (y - 24) + " " + x + "," + (y - 5)) + wr(x + "," + (y + 5) + " " + x + "," + (y + 24)) + '<line class="w thick" x1="' + (x - 34) + '" y1="' + (y - 5) + '" x2="' + (x + 34) + '" y2="' + (y - 5) + '"/><line class="w thick" x1="' + (x - 34) + '" y1="' + (y + 5) + '" x2="' + (x + 34) + '" y2="' + (y + 5) + '"/>'; }
      o += bat(36, 40, 216) + tx(36, 238, "E = " + v.E + " V");
      if (!v.sw){
        o += wr("36,40 170,40 170,58") + cap(170, 82) + wr("170,106 170,150") + cap(170, 174) + wr("170,198 170,216 36,216") + plates(170, 82, q.q1) + plates(170, 174, q.q2);
        if (on) o += flow([[36, 112], [36, 40], [170, 40], [170, 72]], g * 1.6, "c", 34) + flow([[170, 92], [170, 164]], g * 1.6, "c", 36) + flow([[170, 184], [170, 216], [36, 216], [36, 146]], g * 1.6, "c", 34);
        o += tx(212, 86, "C₁ " + v.a + " μF", "start") + tx(212, 178, "C₂ " + v.b + " μF", "start");
      } else {
        o += wr("36,40 215,40 215,104") + wr("125,40 125,104") + cap(125, 128) + cap(215, 128) + wr("125,152 125,216") + wr("215,152 215,216 36,216") + plates(125, 128, q.q1) + plates(215, 128, q.q2) + '<circle class="nd" cx="125" cy="40" r="3.5"/><circle class="nd" cx="125" cy="216" r="3.5"/>';
        if (on) o += flow([[36, 112], [36, 40], [125, 40], [125, 118]], g * 1.4, "c", 36) + flow([[125, 40], [215, 40], [215, 118]], g * 1.4, "c", 36) + flow([[125, 138], [125, 216], [36, 216], [36, 146]], g * 1.4, "c", 36) + flow([[215, 138], [215, 216], [125, 216]], g * 1.4, "c", 36);
        o += tx(134, 176, "C₁ " + v.a, "start") + tx(224, 176, "C₂ " + v.b, "start");
      }
      var rows = [["Q₁", q.q1, "μC", "#c0392b"], ["Q₂", q.q2, "μC", "#c0392b"], ["V₁", q.v1, "V", "#0b6bab"], ["V₂", q.v2, "V", "#0b6bab"]], mQ = Math.max(q.q1, q.q2), i;
      for (i = 0; i < 4; i++){ var y = 62 + i * 44 + (i > 1 ? 12 : 0), full = i < 2 ? rows[i][1] / mQ : rows[i][1] / v.E; o += tx(306, y + 5, rows[i][0], "end", i < 2 ? "r" : "a") + '<rect x="314" y="' + (y - 7) + '" width="' + (92 * full * g).toFixed(1) + '" height="14" rx="3" fill="' + (i < 2 ? "#c0392b" : "#0b6bab") + '"/>' + tx((320 + 92 * full * g).toFixed(1), y + 5, nf(rows[i][1] * g, 1) + " " + rows[i][2], "start"); }
      return o;
    },
    out: function(v){ var q = this.q(v); return v.sw ? ["C_eq = C₁ + C₂ = " + nf(q.C, 2) + " μF", "V₁ = V₂ = E = " + v.E + " V", "Q₁ = C₁ E = " + nf(q.q1, 1) + " μC, Q₂ = C₂ E = " + nf(q.q2, 1) + " μC", "Q = Q₁ + Q₂ = " + nf(q.Q, 1) + " μC"] : ["C_eq = C₁ C₂ / (C₁ + C₂) = " + nf(q.C, 2) + " μF", "Q₁ = Q₂ = C_eq E = " + nf(q.Q, 1) + " μC", "V₁ = Q / C₁ = " + nf(q.v1, 2) + " V, V₂ = Q / C₂ = " + nf(q.v2, 2) + " V", "V₁ + V₂ = E = " + v.E + " V"]; },
    look: ["Series: the two red bars are equal. The smaller capacitor gets the larger voltage.", "Parallel: the two blue bars are equal. The larger capacitor gets more charge.", "When the charging ends, the arrows disappear: no DC current passes a charged capacitor."],
    tryit: [["Series, C₁ = 3 μF, C₂ = 6 μF, E = 18 V. What are Q, V₁ and V₂?", "C_eq = 2 μF, Q = 36 μC, V₁ = 12 V and V₂ = 6 V."], ["Same values in parallel. What is C_eq?", "9 μF. The values add."]] });

// ---------- Chapter 8: phasors ----------
SIMS["8"].push(
  { t: "Adding two sine waves with phasors", d: "Each wave is the height of a rotating arrow. The sum of the two waves is the height of the sum arrow. The start values are those of Example 8.9.",
    ctl: [{ id: "a", label: "V₁", min: 1, max: 10, step: 1, val: 2, unit: "V" }, { id: "pa", label: "ψ₁", min: -180, max: 180, step: 10, val: 60, unit: "°" }, { id: "b", label: "V₂", min: 1, max: 10, step: 1, val: 10, unit: "V" }, { id: "pb", label: "ψ₂", min: -180, max: 180, step: 10, val: -40, unit: "°" }],
    z: function(v){ var A = [v.a * Math.cos(rad(v.pa)), v.a * Math.sin(rad(v.pa))], B = [v.b * Math.cos(rad(v.pb)), v.b * Math.sin(rad(v.pb))]; return { A: A, B: B, S: [A[0] + B[0], A[1] + B[1]] }; },
    spd: function(){ return [0.1]; },
    draw: function(v, ph){
      var q = this.z(v), th = 360 * (((ph[0] % 1) + 1) % 1), cx = 112, cy = 130, m = Math.hypot(q.S[0], q.S[1]), k = 88 / Math.max(v.a, v.b, m), o = "", x0 = 236, gx = 228, i;
      function R(z){ var c = Math.cos(rad(th)), s = Math.sin(rad(th)); return [cx + k * (z[0] * c - z[1] * s), cy - k * (z[0] * s + z[1] * c)]; }
      var pa = R(q.A), pb = R(q.B), ps = R(q.S);
      o += '<line class="axis2" x1="14" y1="' + cy + '" x2="212" y2="' + cy + '"/><line class="axis2" x1="' + cx + '" y1="34" x2="' + cx + '" y2="226"/>';
      o += '<line class="dash" x1="' + pa[0].toFixed(1) + '" y1="' + pa[1].toFixed(1) + '" x2="' + ps[0].toFixed(1) + '" y2="' + ps[1].toFixed(1) + '"/><line class="dash" x1="' + pb[0].toFixed(1) + '" y1="' + pb[1].toFixed(1) + '" x2="' + ps[0].toFixed(1) + '" y2="' + ps[1].toFixed(1) + '"/>';
      o += vec(cx, cy, pa[0], pa[1], "l3") + vec(cx, cy, pb[0], pb[1], "l2") + vec(cx, cy, ps[0], ps[1], "l4");
      function wave(z, cls){ var p = []; for (i = 0; i <= 72; i++){ var d = i * 5; p.push([x0 + gx * d / 360, cy - k * (z[0] * Math.sin(rad(d)) + z[1] * Math.cos(rad(d)))]); } return poly(p, "line thin " + cls); }
      o += '<line class="axis2" x1="' + x0 + '" y1="' + cy + '" x2="' + (x0 + gx) + '" y2="' + cy + '"/>' + wave(q.A, "l3") + wave(q.B, "l2") + '<g style="opacity:1">' + wave(q.S, "l5") + "</g>";
      var xc = x0 + gx * th / 360;
      o += '<line class="dash" x1="' + xc.toFixed(1) + '" y1="34" x2="' + xc.toFixed(1) + '" y2="226"/>';
      [[pa, "#14803c"], [pb, "#c0392b"], [ps, "#6a3fb0"]].forEach(function(p){ o += '<circle cx="' + xc.toFixed(1) + '" cy="' + p[0][1].toFixed(1) + '" r="4.5" fill="' + p[1] + '"/>'; });
      o += tx(16, 20, "V₁", "start", "gn") + tx(46, 20, "V₂", "start", "r") + tx(76, 20, "V₁ + V₂", "start", "pp") + tx(x0 + gx, 248, "ωt (one cycle)", "end") + tx(cx, 248, "phasors turn together");
      return o;
    },
    out: function(v){ var q = this.z(v), m = Math.hypot(q.S[0], q.S[1]); return ["V₁ = " + v.a + "∠" + sgn(v.pa) + "° = " + cxt(q.A) + " V", "V₂ = " + v.b + "∠" + sgn(v.pb) + "° = " + cxt(q.B) + " V", "Sum = " + cxt(q.S) + " V", "Sum = " + nf(m, 2) + "∠" + sgn(m < 1e-9 ? 0 : polarDeg(q.S)) + "° V"]; },
    look: ["The arrows turn together, so the angles between them never change. This is why ω is left out of a phasor.", "At every moment the purple dot is at the green height plus the red height.", "The size of the sum is not V₁ + V₂, unless both angles are equal."],
    tryit: [["Example 8.9: V₁ = 2∠60° V and V₂ = 10∠−40° V. What is the sum?", "8.66 − j4.70 V = 9.85∠−28.47° V."], ["Set equal sizes and angles 180° apart. What is the sum?", "Zero. The two waves cancel."]] });

// ---------- Chapter 9: series and parallel impedances, instantaneous power ----------
SIMS["9"].push(
  { t: "Series and parallel impedances", d: "Z₁ is a resistor R and Z₂ is a coil or a capacitor, on E = 10∠0° V. In series the voltages add as phasors. In parallel the currents add as phasors.",
    ctl: [{ id: "sw", type: "sw", label: "Connection", opts: ["Series", "Parallel"], val: 0 }, { id: "el", type: "sw", label: "Z₂", opts: ["Coil, +jX", "Capacitor, −jX"], val: 0 }, { id: "R", label: "R", min: 1, max: 10, step: 1, val: 4, unit: "Ω" }, { id: "X", label: "X", min: 1, max: 10, step: 1, val: 3, unit: "Ω" }],
    q: function(v){ var x = v.el ? -v.X : v.X, d = v.R * v.R + x * x, Z = v.sw ? [v.R * x * x / d, v.R * v.R * x / d] : [v.R, x], z2 = Z[0] * Z[0] + Z[1] * Z[1]; return { x: x, Z: Z, m: Math.sqrt(z2), I: [10 * Z[0] / z2, -10 * Z[1] / z2] }; },
    spd: function(){ return [0.35]; },
    draw: function(v, ph){
      var q = this.q(v), o = "", a = osc2(ph[0], Math.min(0.3, 0.03 * Math.hypot(q.I[0], q.I[1]))), b1 = osc2(ph[0], Math.min(0.3, 0.3 / v.R)), b2 = osc2(ph[0] - (q.x > 0 ? 0.25 : -0.25), Math.min(0.3, 0.3 / v.X));
      o += acsrc(40, 125) + tx(40, 222, "E = 10 V");
      if (!v.sw){
        o += wr("40,109 40,60 60,60") + zig(60, 60, 116, 60) + (v.el ? wr("116,60 142,60") + capH(162, 60) + wr("182,60 205,60") : coilH(116, 190, 60) + wr("190,60 205,60")) + wr("205,60 205,200 40,200 40,141");
        o += flow([[205, 70], [205, 200], [50, 200]], a, "c", 32) + tx(88, 42, "R = " + v.R + " Ω") + tx(156, 38, (v.el ? "X_C = " : "X_L = ") + v.X + " Ω");
      } else {
        o += wr("40,109 40,60 205,60") + wr("40,141 40,200 205,200") + wr("120,60 120,95") + zig(120, 95, 120, 165) + wr("120,165 120,200") + (v.el ? wr("205,60 205,110") + capV(205, 130) + wr("205,150 205,200") : wr("205,60 205,95") + coilV2(205, 95, 165) + wr("205,165 205,200")) + '<circle class="nd" cx="120" cy="60" r="3.5"/><circle class="nd" cx="120" cy="200" r="3.5"/>';
        o += flow([[40, 60], [120, 60]], a, "c", 32) + flow([[120, 62], [120, 94]], b1, "c", 26) + flow([[205, 62], [205, 94]], b2, "c", 26) + tx(108, 134, "R " + v.R, "end") + tx(v.el ? 184 : 190, 134, (v.el ? "X_C " : "X_L ") + v.X, "end");
      }
      // phasor sum, tip to tail
      var u, w, s, n;
      if (!v.sw){ u = [q.I[0] * v.R, q.I[1] * v.R]; w = [-q.I[1] * q.x, q.I[0] * q.x]; s = [10, 0]; n = ["V_R", v.el ? "V_C" : "V_L", "E"]; }
      else { u = [10 / v.R, 0]; w = [0, -10 / q.x]; s = [u[0], w[1]]; n = ["I_R", v.el ? "I_C" : "I_L", "I_T"]; }
      var big = Math.max(Math.hypot(s[0], s[1]), Math.hypot(u[0], u[1]), Math.hypot(w[0], w[1])), k = 130 / big, ox = 285, oy = 130;
      if (v.sw){ k = Math.min(130 / Math.max(u[0], 0.1), 85 / Math.abs(w[1])); oy = w[1] > 0 ? 175 : 85; }
      function Pt(z){ return [ox + k * z[0], oy - k * z[1]]; }
      var A = Pt(u), S = Pt(s), up = A[1] < oy - 2 ? -1 : 1;
      o += '<line class="gr" x1="' + (ox - 10) + '" y1="' + oy + '" x2="460" y2="' + oy + '"/>' + vec(ox, oy, A[0], A[1], "l3") + vec(A[0], A[1], S[0], S[1], "l2") + vec(ox, oy, S[0], S[1], "l4");
      o += tx((ox + A[0]) / 2 - (v.sw ? 0 : 12), (oy + A[1]) / 2 + (v.sw ? (w[1] > 0 ? 18 : -8) : up * 14 + 4), n[0], v.sw ? "middle" : "end", "gn") + tx(Math.min(446, (A[0] + S[0]) / 2 + 10), (A[1] + S[1]) / 2 + (v.sw ? 4 : up * 10 + 4), n[1], "start", "r") + tx(v.sw ? (ox + S[0]) / 2 - 12 : (ox + S[0]) / 2, (oy + S[1]) / 2 + (v.sw ? (w[1] > 0 ? -8 : 18) : (up < 0 ? 18 : -8)), n[2], v.sw ? "end" : "middle", "pp");
      o += tx(ox - 6, 26, v.sw ? "currents: I_R + I = I_T".replace("I =", (v.el ? "I_C" : "I_L") + " =") : "voltages: V_R + " + (v.el ? "V_C" : "V_L") + " = E", "start") + tx(ox - 6, 248, "Z_eq = " + nf(q.m, 2) + "∠" + sgn(polarDeg(q.Z)) + "° Ω", "start", "a");
      return o;
    },
    out: function(v){ var q = this.q(v), z2 = (v.el ? "−j" : "j") + v.X, Im = Math.hypot(q.I[0], q.I[1]), Ia = polarDeg(q.I); return (v.sw ? ["Z_eq = Z₁ Z₂ / (Z₁ + Z₂) = " + v.R + " × (" + z2 + ") / (" + v.R + (v.el ? " − j" : " + j") + v.X + ")", "Z_eq = " + cxt(q.Z) + " Ω = " + nf(q.m, 2) + "∠" + sgn(polarDeg(q.Z)) + "° Ω", "I_R = " + nf(10 / v.R, 2) + " A, " + (v.el ? "I_C" : "I_L") + " = " + nf(10 / v.X, 2) + " A, I_T = " + nf(Im, 2) + "∠" + sgn(Ia) + "° A"] : ["Z_eq = Z₁ + Z₂ = " + v.R + (v.el ? " − j" : " + j") + v.X + " Ω", "Z_eq = " + nf(q.m, 2) + "∠" + sgn(polarDeg(q.Z)) + "° Ω", "I = E / Z_eq = " + nf(Im, 2) + "∠" + sgn(Ia) + "° A", "V_R = " + nf(Im * v.R, 2) + " V, " + (v.el ? "V_C" : "V_L") + " = " + nf(Im * v.X, 2) + " V"]); },
    look: ["Series: V_R and the other voltage form a right angle, and their phasor sum is E. Their sizes do not add to 10 V.", "Parallel: the smaller impedance takes the larger current.", "A coil makes the angle of Z_eq positive. A capacitor makes it negative."],
    tryit: [["Series, R = 4 Ω and a coil with X = 3 Ω. What is Z_eq?", "4 + j3 Ω = 5∠36.87° Ω, so I = 2 A."], ["Parallel, R = 4 Ω and a coil with X = 4 Ω. What is |Z_eq|?", "2.83 Ω."]] },
  { t: "Instantaneous power", d: "p = v i at every moment. Above the axis the part takes in energy. Below the axis it gives energy back. V = 10 V rms and I = 2 A rms.",
    ctl: [{ id: "el", type: "sel", label: "Part", opts: ["Resistor", "Inductor", "Capacitor", "R and L, φ = 30°"], val: 0 }],
    f: function(v){ return [0, 90, -90, 30][v.el]; },
    spd: function(){ return [0.09]; },
    draw: function(v, ph){
      var f = this.f(v), x0 = 40, gx = 400, y0 = 140, o = "", i, p = [], pv = [], pi = [], pos = "", neg = "", t = (((ph[0] % 1) + 1) % 1) * 360;
      function V(d){ return 14.142 * Math.sin(rad(d + f)); } function I(d){ return 2.828 * Math.sin(rad(d)); }
      for (i = 0; i <= 180; i++){ var d = i * 2, x = x0 + gx * d / 360, P = V(d) * I(d); p.push([x, y0 - 2.5 * P]); pv.push([x, y0 - 3.4 * V(d)]); pi.push([x, y0 - 10 * I(d)]); pos += " " + x.toFixed(1) + "," + (y0 - 2.5 * Math.max(0, P)).toFixed(1); neg += " " + x.toFixed(1) + "," + (y0 - 2.5 * Math.min(0, P)).toFixed(1); }
      o += '<polygon points="' + x0 + "," + y0 + pos + " " + (x0 + gx) + "," + y0 + '" fill="#14803c" opacity="0.22"/><polygon points="' + x0 + "," + y0 + neg + " " + (x0 + gx) + "," + y0 + '" fill="#c0392b" opacity="0.25"/>';
      o += '<line class="axis2" x1="' + x0 + '" y1="' + y0 + '" x2="' + (x0 + gx + 8) + '" y2="' + y0 + '"/>' + poly(pv, "line thin") + poly(pi, "line thin l2") + poly(p, "line l3");
      var avg = 20 * Math.cos(rad(f)), xc = x0 + gx * t / 360, pn = V(t) * I(t);
      if (Math.abs(avg) > 0.01) o += '<line class="dash" x1="' + x0 + '" y1="' + (y0 - 2.5 * avg) + '" x2="' + (x0 + gx) + '" y2="' + (y0 - 2.5 * avg) + '"/>' + tx(x0 + gx + 4, y0 - 2.5 * avg - 5, "P", "start", "am");
      o += '<line class="dash" x1="' + xc.toFixed(1) + '" y1="34" x2="' + xc.toFixed(1) + '" y2="232"/><circle cx="' + xc.toFixed(1) + '" cy="' + (y0 - 2.5 * pn).toFixed(1) + '" r="5.5" fill="#14803c"/>';
      o += tx(40, 20, "v", "start", "a") + tx(62, 20, "i", "start", "r") + tx(82, 20, "p = v i", "start", "gn") + tx(440, 20, pn > 0.3 ? "takes in energy" : pn < -0.3 ? "gives energy back" : "p = 0", "end", pn < -0.3 ? "r" : "gn") + tx(x0 + gx / 2, 254, "one cycle of v and i");
      return o;
    },
    out: function(v){ return [["φ = 0°", "P = V I cos 0° = 20 W", "Q = 0", "p is never negative."], ["φ = 90°, v leads i", "P = V I cos 90° = 0", "Q_L = V I = 20 var", "p has an average of zero."], ["φ = −90°, i leads v", "P = V I cos(−90°) = 0", "Q_C has the size V I = 20 var, with a minus sign", "p has an average of zero."], ["φ = 30°, v leads i", "P = V I cos 30° = 17.32 W", "Q = V I sin 30° = 10 var", "S = V I = 20 VA"]][v.el]; },
    look: ["Resistor: the green area is always above the axis, so energy only goes in.", "Inductor and capacitor: equal areas above and below. The energy only moves back and forth.", "The power wave has two cycles in one cycle of v and i."],
    tryit: [["Why is the average power of a pure inductor zero?", "It gives back in one quarter cycle the energy it took in during the quarter before."], ["Choose φ = 30°. Is any area below the axis?", "Yes, a small one. This part of the energy goes back to the source."]] });
function osc2(ph, amp){ return amp * Math.sin(2 * Math.PI * ph); }
function coilV2(x, y1, y2){ var n = 4, h = (y2 - y1 - 10) / n, d = "M" + x + " " + y1 + " L" + x + " " + (y1 + 5), i; for (i = 0; i < n; i++) d += " a" + (h / 2).toFixed(1) + " " + (h / 2).toFixed(1) + " 0 0 1 0 " + h.toFixed(1); return '<path class="w" d="' + d + " L" + x + " " + y2 + '"/>'; }

// ---------- Chapter 11: other types of transformers ----------
SIMS["11"].push(
  { t: "Other types of transformers", d: "V_P = 230 V on a primary of 1000 turns. Choose a type and see which output voltages it gives. The slider sets the output turns of the adjustable type and the tap of the auto-transformer.",
    ctl: [{ id: "k", type: "sel", label: "Type", opts: ["Center-tapped", "Multiple-tapped", "Adjustable (variable)", "Auto-transformer"], val: 0 }, { id: "n", label: "Turns of the slider", min: 0, max: 1000, step: 50, val: 400, unit: "turns" }],
    spd: function(){ return [0.45]; },
    draw: function(v, ph){
      var o = "", a = osc2(ph[0], 0.3), top = 58, bot = 202, H = bot - top, i;
      function out(y1, y2, x, s){ return wr("318," + y1 + " " + x + "," + y1) + wr("318," + y2 + " " + x + "," + y2) + '<circle class="nd" cx="' + x + '" cy="' + y1 + '" r="4"/><circle class="nd" cx="' + x + '" cy="' + y2 + '" r="4"/>' + '<line class="dim" x1="' + (x + 12) + '" y1="' + y1 + '" x2="' + (x + 12) + '" y2="' + y2 + '"/>' + tx(x + 18, (y1 + y2) / 2 + 4, s, "start", "a"); }
      if (v.k < 3){
        o += '<rect x="178" y="40" width="124" height="180" rx="6" fill="none" stroke="#5b6b7b" stroke-width="10"/>' + coilV(178, top, bot, 9) + acsrc(60, 130) + wr("60,114 60," + (top + 4) + " 162," + (top + 4)) + wr("60,146 60," + (bot - 4) + " 162," + (bot - 4)) + flow([[60, 146], [60, bot - 4], [162, bot - 4]], a, "c", 30) + flow([[162, top + 4], [60, top + 4], [60, 114]], a, "c", 30);
        o += tx(60, 234, "230 V") + tx(160, 240, "1000 turns");
      }
      if (v.k === 0){ o += coilV(302, top, bot, 8) + out(top + 4, 130, 366, "11.5 V") + out(130, bot - 4, 366, "11.5 V") + tx(350, 240, "100 turns, tap in the middle"); }
      else if (v.k === 1){ o += coilV(302, top, bot, 8); [[50, "11.5 V"], [100, "23 V"], [200, "46 V"]].forEach(function(t, j){ var y = bot - 4 - (H - 8) * t[0] / 200; o += wr("318," + y.toFixed(1) + " 392," + y.toFixed(1)) + '<circle class="nd" cx="392" cy="' + y.toFixed(1) + '" r="4"/>' + tx(402, y + 4, t[1], "start", "a") + tx(352, y - 6, t[0] + " t"); }); o += wr("318," + (bot - 4) + " 392," + (bot - 4)) + '<circle class="nd" cx="392" cy="' + (bot - 4) + '" r="4"/>' + tx(402, bot, "0 V", "start") + tx(350, 240, "three taps"); }
      else if (v.k === 2){ var y2 = bot - 4 - (H - 8) * v.n / 1000; o += coilV(302, top, bot, 9) + vec(380, y2, 322, y2, "l2") + wr("380," + y2.toFixed(1) + " 392," + y2.toFixed(1)) + '<circle class="nd" cx="392" cy="' + y2.toFixed(1) + '" r="4"/>' + wr("318," + (bot - 4) + " 392," + (bot - 4)) + '<circle class="nd" cx="392" cy="' + (bot - 4) + '" r="4"/>' + tx(402, Math.min(y2 + 4, bot - 14), nf(0.23 * v.n, 1) + " V", "start", "a") + tx(350, 240, "sliding contact"); }
      else { var y3 = bot - 4 - (H - 8) * v.n / 1000, b = osc2(ph[0], 0.3 * v.n / 1000);
        o += '<line x1="222" y1="40" x2="222" y2="220" stroke="#5b6b7b" stroke-width="10"/>' + coilV(222, top, bot, 9) + acsrc(80, 130) + wr("80,114 80," + (top + 4) + " 206," + (top + 4)) + wr("80,146 80," + (bot - 4) + " 206," + (bot - 4)) + flow([[80, 146], [80, bot - 4], [206, bot - 4]], a, "c", 30) + flow([[206, top + 4], [80, top + 4], [80, 114]], a, "c", 30) + tx(80, 234, "230 V");
        o += wr("238," + y3.toFixed(1) + " 400," + y3.toFixed(1)) + wr("238," + (bot - 4) + " 400," + (bot - 4)) + '<circle class="nd" cx="238" cy="' + y3.toFixed(1) + '" r="4.5"/><circle class="nd" cx="400" cy="' + y3.toFixed(1) + '" r="4"/><circle class="nd" cx="400" cy="' + (bot - 4) + '" r="4"/>' + tx(410, Math.min(y3 + 4, bot - 14), nf(0.23 * v.n, 1) + " V", "start", "a") + tx(262, y3 - 8 < 30 ? y3 + 16 : y3 - 8, "tap at " + v.n + " turns", "start") + tx(236, 244, "one winding of 1000 turns"); }
      return o;
    },
    out: function(v){ return [["The tap divides 100 turns into two halves of 50 turns.", "Each half: 230 × 50 / 1000 = 11.5 V", "Two equal outputs, 23 V from end to end."], ["V = V_P × N / N_P for each tap", "50 turns: 11.5 V", "100 turns: 23 V", "200 turns: 46 V"], ["The sliding contact uses " + v.n + " turns of the secondary.", "V_S = 230 × " + v.n + " / 1000 = " + nf(0.23 * v.n, 1) + " V", "The output goes from zero to the maximum."], ["One winding serves both sides.", "V_S = 230 × " + v.n + " / 1000 = " + nf(0.23 * v.n, 1) + " V", "It needs less copper, so it is smaller and lighter."]][v.k]; },
    look: ["Every output follows the same rule: the voltage is shared in proportion to the turns.", "A center tap gives two equal voltages. Several taps give several different voltages.", "The auto-transformer has no second winding. Its output is a part of the primary."],
    tryit: [["Auto-transformer with the tap at 250 turns. What is the output?", "230 × 250 / 1000 = 57.5 V."], ["Adjustable type at 0 turns. What is the output?", "0 V."]] });

// ---------- Motors: types of brushed DC motors (same models as the Motor Lab) ----------
SIMS["M"].push(
  { t: "Types of brushed DC motors", d: "Four motors on 12 V. Change the load torque and compare the speed. The numbers come from the same example motors as the Motor Lab.",
    ctl: [{ id: "k", type: "sel", label: "Motor", opts: ["Permanent magnet", "Series-wound", "Shunt-wound", "Compound-wound"], val: 1 }, { id: "T", label: "Load T", min: 0, max: 0.5, step: 0.02, val: 0.1, unit: "N·m" }],
    m: function(k, T){
      var V = 12, Tt = T + 0.004, I, w, F = V / 60, K, Ia;
      if (k === 0){ I = Tt / 0.05; w = (V - 2 * I) / 0.05; if (w <= 0){ w = 0; I = V / 2; } }
      else if (k === 1){ I = Math.sqrt(Tt / 0.02); w = (V - I) / (0.02 * I); if (w <= 0){ w = 0; I = V; } }
      else if (k === 2){ K = 0.25 * F; Ia = Tt / K; w = (V - 0.25 * Ia) / K; if (w <= 0){ w = 0; Ia = V / 0.25; } I = Ia + F; }
      else { K = 0.175 * F; Ia = (-K + Math.sqrt(K * K + 0.024 * Tt)) / 0.012; w = (V - 0.6 * Ia) / (K + 0.006 * Ia); if (w <= 0){ w = 0; Ia = V / 0.6; } I = Ia + F; }
      return { w: w, I: I };
    },
    spd: function(v){ var q = this.m(v.k, v.T); return [Math.min(0.9, 0.05 + q.I * 0.04), Math.min(2.2, q.w / 250)]; },
    draw: function(v, ph){
      var q = this.m(v.k, v.T), o = "", x0 = 280, y0 = 214, gx = 180, gy = 160, wm = 600, k, i, a = 2 * Math.PI * ph[1], X = function(T){ return x0 + gx * T / 0.5; }, Y = function(w){ return y0 - gy * Math.min(w, wm) / wm; }, self = this;
      // circuit: field coils orange (series) and green (shunt)
      o += bat(28, 50, 210);
      var ser = v.k === 1 || v.k === 3, sh = v.k >= 2;
      o += wr("28,50 " + (ser ? "60" : "200") + ",50") + (ser ? coilH(60, 122, 50) + wr("122,50 200,50") + tx(91, 34, "series field", "middle", "am") : "") + wr("200,50 200,102") + wr("200,158 200,210 28,210");
      if (sh) o += wr("140,50 140,95") + coilV2(140, 95, 165) + wr("140,165 140,210") + '<circle class="nd" cx="140" cy="50" r="3.5"/><circle class="nd" cx="140" cy="210" r="3.5"/>' + tx(128, 134, "shunt", "end", "gn") + tx(128, 150, "field", "end", "gn");
      if (v.k === 0) o += '<rect x="160" y="108" width="9" height="44" fill="#c0392b"/><rect x="231" y="108" width="9" height="44" fill="#0b6bab"/>' + tx(150, 134, "magnets", "end");
      o += '<circle class="srcc" cx="200" cy="130" r="28"/>'; for (i = 0; i < 3; i++) o += '<line class="w" x1="200" y1="130" x2="' + (200 + 23 * Math.cos(a + i * 2.0944)).toFixed(1) + '" y2="' + (130 + 23 * Math.sin(a + i * 2.0944)).toFixed(1) + '"/>';
      o += flow([[28, 112], [28, 50], [200, 50], [200, 100]], ph[0], "c", 36) + flow([[200, 160], [200, 210], [28, 210], [28, 146]], ph[0], "c", 36) + (sh ? flow([[140, 52], [140, 94]], ph[0] * 0.4, "g", 30) : "") + tx(28, 236, "12 V") + tx(200, 236, "armature");
      // speed against torque
      for (i = 0; i <= 5; i++) o += '<line class="gr" x1="' + X(i / 10) + '" y1="' + y0 + '" x2="' + X(i / 10) + '" y2="' + (y0 - gy) + '"/>' + (i % 2 ? "" : tx(X(i / 10), y0 + 15, nf(i / 10, 1)));
      [200, 400, 600].forEach(function(w){ o += tx(x0 - 5, Y(w) + 4, w, "end", "mut"); });
      o += '<line class="axis2" x1="' + x0 + '" y1="' + y0 + '" x2="' + (x0 + gx) + '" y2="' + y0 + '"/><line class="axis2" x1="' + x0 + '" y1="' + y0 + '" x2="' + x0 + '" y2="' + (y0 - gy) + '"/>';
      for (k = 0; k < 4; k++){ if (k === v.k) continue; o += '<g opacity="0.28">' + curveOf(k) + "</g>"; } o += curveOf(v.k);
      function curveOf(k){ var p = [], T; for (T = 0; T <= 0.5001; T += 0.005) p.push([X(T), Y(self.m(k, T).w)]); return poly(p, "line"); }
      o += '<circle class="nd big" cx="' + X(v.T).toFixed(1) + '" cy="' + Y(q.w).toFixed(1) + '" r="6"/>' + tx(x0 + 4, 40, q.w > wm ? "ω above 600 rad/s: danger" : "ω = " + nf(q.w, 0) + " rad/s", "start", q.w > wm ? "r" : "a") + tx(x0 + gx / 2, 246, "load torque (N·m)");
      return o;
    },
    out: function(v){ var q = this.m(v.k, v.T); return [["Field: permanent magnets.", "Straight torque-speed line."], ["Field in series with the armature: one current flows in both.", "Very large torque at low speed. Never run it with no load."], ["Field in parallel with the armature.", "Almost constant speed when the load changes."], ["A series field and a shunt field.", "High starting torque and a controlled no-load speed."]][v.k].concat([q.w === 0 ? "The motor stands still at this load (stall)." : q.w > 600 ? "The speed is out of control: a series motor needs a load." : "At T = " + nf(v.T, 2) + " N·m: ω = " + nf(q.w, 0) + " rad/s, I = " + nf(q.I, 2) + " A"]); },
    look: ["The dark curve belongs to the chosen motor. The light curves are the other three.", "The shunt curve is almost flat: the speed changes little with the load.", "The series curve rises steeply when the load gets small."],
    tryit: [["Series motor: move the load to zero. What happens?", "The speed runs away. This is why it must always have a load."], ["Which motor suits a fan, and which suits an elevator?", "Shunt for the fan (steady speed). Series for the elevator (large torque at low speed)."]] });
