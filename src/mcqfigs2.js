// ---- fixed multiple-choice questions: matched by the start of the text; the drawing is the circuit the question names ----
var MQ2 = (function(){
  var rules = [];
  function pre(t){ return new RegExp("^" + t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")); }
  function at(t, f){ rules.push([pre(t), f]); }
  function each(list, f){ list.forEach(function(t){ at(t, f); }); }
  function cells(n, flip){ var it = [], i; for (i = 0; i < n; i++) it.push({ t: "bat", c: 120 + i * 60, plus: flip === i ? "l" : "r", lab: "1.5 V", side: "t" }); return svg(rect(XL, XR, YT, YB, { t: it, r: [R_("R", YM, "l")] })); }
  function bankFigStart(ch, start){ var l = CHAPTERS[ch].questions; for (var i = 0; i < l.length; i++) if (l[i].q.indexOf(start) === 0) return l[i].fig(); return null; }
  var switchCkt = function(){ return svg(rect(XL, XR, YT, YB, { l: [B("E")], t: [{ t: "sw", c: 190 }], r: [{ t: "lamp", c: YM }] })); };
  var xfmr = function(){ return figXfmr("V_P", "N_P", "N_S", "load"); };
  var motor = function(){ return figMotor("V_in", "R", "V_bemf", "I"); };
  var twoI = function(a, b, da, db){ return function(){ return fBranches([{ t: "isrc", c: YM, dir: da, lab: a, side: "r" }], [{ t: "isrc", c: YM, dir: db, lab: b, side: "r" }], [R_("R", YM, "r", { off: 10 })], [XL, 170, 250]); }; };
  var ex44 = function(){ return branchFig({ e1: "E_1 = 10 V", e2: "E_2 = 5 V", r1: "R_1 = 2 Ω", r2: "R_2 = 2 Ω", r3: "R_3 = 3 Ω" }); };
  var abc = function(){ return CHAPTERS["3"].questions[9].fig(); }, ex45 = function(){ return CHAPTERS["4"].questions[7].fig(); };
  var ex41 = function(){ return fReal("E = 6 V", "R_S = 2 Ω", "R_L = 10 Ω"); };
  var ex51 = function(){ return bankFigStart("5", "Example 5.1."); };
  var t51 = function(){ return fReal("V_S = 10 V", "R_S = 30 Ω", "R_L"); };
  var sp8 = function(){ return fSP("8 V", "2 Ω", "6 Ω", "3 Ω"); };

  each(["In Example 3.3, point e is ground", "In Example 3.3 (E = 120 V, RT = 60 kΩ)", "In Example 3.3, Vc"], function(){ return gndFig(120, [10, 20, 20, 10]); });
  at("Which three parts form a basic electric circuit?", function(){ return svg(rect(XL, XR, YT, YB, { l: [B("source")], r: [{ t: "lamp", c: YM, lab: "load", side: "l" }] }) + P.t(190, 26, "wires", "middle")); });
  at("A switch is open. What is the current in the loop?", switchCkt);
  at("A switch in a simple lamp circuit is open.", switchCkt);
  at("24 J of work moves 4 C through a lamp.", function(){ return svg(rect(XL, XR, YT, YB, { l: [B("E")], r: [{ t: "lamp", c: YM }] }) + P.t(190, 22, "24 J moves 4 C", "middle") + vrun(215, YT, YB, [{ t: "m", c: YM, ch: "V", lab: "V = ?", side: "r" }]) + dots([[215, YT], [215, YB]])); });
  at("R = 5 Ω. Then G is", function(){ return svg(hrun(YM, 60, 322, [R_("R = 5 Ω", 191, "t")]) + P.term(60, YM) + P.term(322, YM)); });
  at("The result is I = −2 A.", function(){ return fLoop("E", "R", "I = −2 A"); });
  at("E = 5 V, V₁ = 1.5 V and V₄ = 1 V.", function(){ return fSer("E = 5 V", ["V₁ = 1.5 V", "V₂", "V₃", "V₄ = 1 V"]); });
  at("Three resistors with 2.5 V each are in series with E₂ = 5 V and E₁ = 2.5 V.", function(){ return svg(rect(XL, XR, YT, YB, { l: [B("E₁ = 2.5 V")], r: [B("E₂ = 5 V", "d", "r")], t: [R_("2.5 V", 125, "t"), R_("2.5 V", 190, "t"), R_("2.5 V", 255, "t")] })); });
  at("An ideal current source of 3 A feeds a resistor.", function(){ return fIsrc("3 A", "R"); });
  at("8 V feeds 2 Ω in series with (6 Ω ∥ 3 Ω).", sp8);
  each(["In the circuit shown, E = 24 V and Req = 8 Ω.", "In the circuit shown, IT = 3 A."], abc);
  each(["The circuit shown has the known current I₄ = 6 A.", "In the circuit shown, the source current is known."], ex45);
  at("E = 9 V with RS = 1 Ω in series is converted", function(){ return fReal("E = 9 V", "R_S = 1 Ω", null, true); });
  at("IS = 9 A with RS = 1 Ω in parallel feeds RL = 8 Ω.", function(){ return figNorton("I_S = 9 A", "R_S = 1 Ω", "R_L = 8 Ω"); });
  each(["In Example 4.1 (E = 6 V, RS = 2 Ω, RL = 10 Ω) IL is", "In Example 4.1, after conversion the CDR gives IL ="], ex41);
  at("Three 1.5 V cells in series, one turned around.", function(){ return cells(3, 1); });
  at("Three 1.5 V cells in series, all the same way.", function(){ return cells(3, -1); });
  at("Two cells of 1.5 V in series, one turned around.", function(){ return cells(2, 1); });
  at("2 A and 4 A both point up in parallel.", twoI("2 A", "4 A", "u", "u"));
  at("4 A up and 2 A down in parallel.", twoI("4 A", "2 A", "u", "d"));
  at("In the one-loop circuit of Example 4.3", function(){ return svg(rect(XL, XR, YT, YB, { l: [B("12 V", "u")], t: [Bc("4 V", "l", "t", 190)], r: [R_("ΣR = 10 Ω", YM, "l")], b: [Bc("2 V", "r", "b", 190)] })); });
  each(["In Example 4.4", "Example 4.4 has b = 3 and n = 2."], ex44);
  at("E₁ = 14 V, E₂ = 12 V, R₁ = 1 Ω", function(){ return branchFig({ e1: "E_1 = 14 V", e2: "E_2 = 12 V", r1: "R_1 = 1 Ω", r2: "R_2 = 2 Ω", r3: "R_3 = 2 Ω" }); });
  at("E₁ = 14 V, R₁ = 1 Ω, R₂ = 2 Ω and R₃ = 2 Ω. A wire replaces E₂.", function(){ return branchFig({ e1: "E_1 = 14 V", r1: "R_1 = 1 Ω", r2: "R_2 = 2 Ω", r3: "R_3 = 2 Ω" }); });
  at("A 2 A source pushes current into node a.", function(){ return fNodeCkt("E", "R₁", "I_S = 2 A", "R₃", "u"); });
  at("Example 5.4. Three 12 Ω resistors are in parallel when E is shorted.", function(){ return fPar("", ["12 Ω", "12 Ω", "12 Ω"]); });
  each(["Example 5.1. E₁ = 48 V acts alone", "Example 5.1. I_c′ = 1 A", "Example 5.1. When E₂ acts alone"], ex51);
  each(["Book Table 5.1. V_S = 10 V and R_S = 30 Ω.", "Book Table 5.1. V_S = 10 V, R_S = 30 Ω.", "V_S = 10 V and R_S = 30 Ω. At which load"], t51);
  at("R_TH = 8 Ω. Which load gives the maximum power?", function(){ return figThevEq("V_TH", "R_TH = 8 Ω", "R_L = ?"); });
  at("Capacitors C₁ and C₂ are in series.", function(){ return fSer("", ["C₁", "C₂"], "cap"); });
  at("Capacitors in parallel. What is C_eq?", function(){ return fPar("", ["C₁", "C₂"], "cap"); });
  at("Inductors L₁ and L₂ are in series.", function(){ return fSer("", ["L₁", "L₂"], "ind"); });
  at("Two inductors L₁ and L₂ are in parallel.", function(){ return fPar("", ["L₁", "L₂"], "ind"); });
  at("Example 6.1. Q = 50 μC and C = 1000 pF.", function(){ return figCapLoop("V = ?", "C = 1000 pF"); });
  at("Example 6.5. C_eq = 450 μF on 60 V.", function(){ return figCapLoop("60 V", "C_eq = 450 μF"); });
  at("Example 6.8. E = 20 V, R = 45 Ω and R_w = 5 Ω.", function(){ return svg(rect(XL, XR, YT, YB, { l: [B("20 V")], t: [R_("R = 45 Ω", 150, "t")], r: [{ t: "ind", c: 66, lab: "L", side: "l" }, R_("R_w = 5 Ω", 112, "l", { len: 30 })] })); });
  at("Example 9.1. R = 1.5 Ω, X_L = 2.5 Ω, X_C = 3 Ω.", function(){ return svg(rect(XL, XR, YT, YB, { l: [{ t: "acs", c: YM, lab: "V", side: "r", off: 20 }], t: [R_("R = 1.5 Ω", 130, "t"), { t: "ind", c: 215, lab: "X_L = 2.5 Ω", side: "t" }], r: [{ t: "cap", c: YM, lab: "X_C = 3 Ω", side: "l" }] })); });
  at("Example 11.1. V_S = 125 V and I_S = 2 A.", function(){ return figXfmr("V_P", "N_P", "N_S", "V_S = 125 V", null, "I_S = 2 A"); });
  at("Example 11.2. N_S = 125 and N_P = 250.", function(){ return figXfmr("V_P", "N_P = 250", "N_S = 125", "load"); });
  at("Example 11.3. With n = 1/5", function(){ return fMatch2("R_S = 100 Ω", "R_L = 4 Ω", "n = 1/5"); });
  each(["How does a transformer pass energy", "Which coil is connected to the source?", "In an ideal transformer, how are the input and output power related?"], xfmr);
  each(["In the motor model, what represents the back EMF?", "Which equation gives the motor current?", "Where is the mechanical power of a PM motor largest?", "What is the motor efficiency?"], motor);
  at("The graph shows the torque-speed line of a PM motor.", function(){ return figTS("100 in·oz", "1000 rpm"); });
  at("The graph shows the motor current against the load torque.", fTI);
  // ---- chapter 8 ----
  var wv = function(lab, T, ph, marks, ym){ return function(){ return waveFig({ waves: [{ lab: lab, ph: ph || 0 }], marks: marks || [], T: T, ym: ym }); }; };
  var two = function(a, pa, b, pb, T){ return function(){ return waveFig({ waves: [{ lab: a, ph: -pa }, { lab: b, ph: -pb, amp: 0.7 }], T: T, ym: "" }); }; };
  var ac = function(E, kind, lab){ return function(){ return figAC(E, kind, lab); }; };
  // one phasor in the complex plane with its two components
  var pharr = function(a, b, lab, la, lb, lt){ return function(){
    var k = Math.min(150 / a, 88 / b), x0 = 110, y0 = 126, x = rnd(x0 + a * k), y = rnd(y0 - b * k);
    return svg(P.arr(x0 - 24, y0, 318, y0, "real", 316, y0 + 16) + P.arr(x0, y0 + 14, x0, 18, "+j", x0 - 14, 26) + '<line class="dash" x1="' + x + '" y1="' + y0 + '" x2="' + x + '" y2="' + y + '"/><line class="dash" x1="' + x0 + '" y1="' + y + '" x2="' + x + '" y2="' + y + '"/>' + P.w([[x0, y0], [x, y]]) + '<circle cx="' + x + '" cy="' + y + '" r="4" class="mesh"/>' + P.t(x + 8, y - 4, lab, "start", "acc") + P.t(x, y0 + 16, la) + P.t(x0 - 8, y + 4, lb, "end") + P.t(x0 + 30, y0 - 5, lt, "start")); }; };
  at("What are the three components of a sine function", wv("v", "v = V_m sin(ωt + ψ)", -40));
  at("What is the relation between period T and frequency f?", wv("v", "one cycle lasts the period T"));
  each(["What is V_pp of a sine wave"], wv("v", "V_pp = ?"));
  at("A sine voltage has V_m = 170 V. What is the RMS value?", wv("v", "V_m = 170 V, V = ?"));
  at("What is the RMS value of a sine wave?", wv("v", "V = ? (rms)"));
  at("What is the half-cycle average value of a sine wave?", wv("v", "average from 0 to 180° = ?"));
  at("Example 8.3. V_m = 5 V. What is v at 30°?", wv("v", "V_m = 5 V", 0, [{ deg: 30, lab: "v = ?" }]));
  at("Example 8.3. V_m = 5 V. What is v at 135°?", wv("v", "V_m = 5 V", 0, [{ deg: 135, lab: "v = ?" }]));
  at("v = V_m sin(ωt + 30°) and i = I_m sin(ωt − 20°)", two("v", 30, "i", -20, "v: +30°, i: −20°"));
  at("i₁ = sin(ωt + 60°), i₂ = sin(ωt − 30°)", two("i₁", 60, "i₂", -30, "i₁: +60°, i₂: −30°"));
  at("Two waves have the same phase angle.", two("v₁", 0, "v₂", 0, "ωt (degrees)"));
  at("i = 5 sin(ωt + 90°) A and v = 20 sin ωt V", two("v", 0, "i", 90, "v: 0°, i: +90°"));
  at("Two sine waves of 50 Hz are 60° apart", two("v₁", 0, "v₂", -60, "f = 50 Hz, 60° apart"));
  at("Convert 3 + j4 to polar form", pharr(3, 4, "r∠θ = ?", "3", "j4", "θ"));
  at("Convert 10∠30° to rectangular form", pharr(8.66, 5, "10∠30°", "a = ?", "b = ?", "30°"));
  each(["What is the phase between v and i in a resistor?"], ac("v", "r", "R"));
  each(["What is the phase between v and i in an inductor?", "What is the inductive reactance?"], ac("v", "ind", "L"));
  each(["What is the phase between v and i in a capacitor?", "What is the capacitive reactance?"], ac("v", "cap", "C"));
  at("Example 8.11. ω = 60 rad/s", ac("ω = 60|rad/s", "ind", "L = 0.2 H"));
  at("Example 8.11 gives I_Lm", ac("ω = 60|rad/s", "ind", "L = 0.2 H"));
  at("Example 8.12. X_C = 63.65 Ω", ac("V_Cm =|50√2 V", "cap", "X_C = 63.65 Ω"));
  at("In an inductor, what happens to the current when f is doubled", ac("V, 2f", "ind", "L"));
  at("In a resistor with R = 10 Ω, V = 60 V rms", ac("60 V|rms", "r", "R = 10 Ω"));
  each(["Example 8.1. v(t) = 6 sin(25t − 30°) V. What is the peak value?", "Example 8.1. v(t) = 6 sin(25t − 30°) V. What is ω?", "Example 8.1. v(t) = 6 sin(25t − 30°) V. What is the phase", "Example 8.1. ω = 25 rad/s"], wv("v", "v(t) = 6 sin(25t − 30°) V", 30));
  each(["The rms current of a sine wave is 10 A."], wv("i", "I = 10 A rms, I_m = ?", 0, [], "I_m"));
  at("A sine current has I_m = 10 A.", wv("i", "I_m = 10 A, I = ?", 0, [], "I_m"));
  at("Why is the half-cycle average used", wv("v", "one full cycle"));
  at("V_m = 100 V. What is the half-cycle average?", wv("v", "V_m = 100 V, average from 0 to 180° = ?"));
  at("A sine wave has V_m = 50 V.", wv("v", "V_m = 50 V, average from 0 to 180° = ?"));
  // ---- chapter 9: an impedance of unknown kind is a box, as in the book figures 9.8 to 9.10 ----
  var bx = function(x, y, w, h, lab, lx, ly, an){ return '<rect x="' + (x - w / 2) + '" y="' + (y - h / 2) + '" width="' + w + '" height="' + h + '" rx="2" class="mesh" style="stroke:var(--ink);stroke-width:2.2"/>' + P.t(lx, ly, lab, an || "middle"); };
  var zser = function(E, a, b, c){ return function(){ return svg(rect(XL, XR, YT, YB, { l: E ? [{ t: "acs", c: YM, lab: E, side: "r", off: 20 }] : [] }) + bx(150, YT, 50, 20, a, 150, YT - 16) + bx(XR, YM, 20, 46, b, XR - 18, YM + 4, "end") + (c ? P.t(XR + 16, YM + 4, c, "start", "acc") : "")); }; };
  var zpar = function(E, a, b, IT, I1){ return function(){ return svg(vrun(XL, YT, YB, E ? [{ t: "acs", c: YM, lab: E, side: "r", off: 20 }] : []) + hrun(YT, XL, 270, []) + hrun(YB, 270, XL, []) + vrun(185, YT, YB, []) + vrun(270, YT, YB, []) + bx(185, YM, 20, 46, a, 168, YM + 4, "end") + bx(270, YM, 20, 46, b, 287, YM + 4, "start") + dots([[185, YT], [185, YB]]) + (IT ? P.arr(105, 26, 145, 26, IT, 125, 18) + P.arr(197, 42, 197, 60, I1, 212, 56) : "")); }; };
  var tri = function(h, v, z, ang, a, b){ return function(){ return fTri(h, v, z, ang, a, b); }; };
  at("What is the impedance of a resistor?", ac("v", "r", "R"));
  at("What is the impedance of an inductor?", ac("v", "ind", "L"));
  at("What is the impedance of a capacitor?", ac("v", "cap", "C"));
  at("What is the total reactance in a series RLC circuit?", function(){ return figRLCser("R", "X_L", "X_C"); });
  at("Z = R + jX. What is X when X_L = 8 Ω", function(){ return figRLCser("R", "8 Ω", "8 Ω"); });
  at("In a series RLC circuit X_L = X_C.", function(){ return figRLCser("R", "X_L", "X_C"); });
  each(["R = 5 Ω and X_L = 12 Ω are in series."], function(){ return figRLCser("5 Ω", "12 Ω"); });
  at("R = 3 Ω and X_L = 4 Ω are in series.", function(){ return figRLCser("3 Ω", "4 Ω"); });
  at("Z = 3 + j4 Ω. What is |Z|?", tri("R = 3 Ω", "X = 4 Ω", "Z = ?", "φ"));
  at("Z = 6 + j8 Ω. The impedance angle is", tri("R = 6 Ω", "X = 8 Ω", "Z", "φ"));
  at("Example 9.1. Z = 1.5 − j0.5 Ω. What is φ?", tri("R = 1.5 Ω", "X = −0.5 Ω", "Z", "φ"));
  at("In the impedance triangle, what is the angle φ?", tri("R", "X", "Z", "φ", 8, 6));
  at("In the impedance triangle, the hypotenuse is", tri("R", "X", "?", "φ", 8, 6));
  at("Z = 10∠60° Ω. The resistance R is", tri("R = ?", "X", "10∠60° Ω", "φ", 5, 8.66));
  at("How are impedances in series combined?", zser("", "Z₁", "Z₂"));
  at("How are two impedances in parallel combined?", zpar("", "Z₁", "Z₂"));
  at("Which rule gives the voltage across Z₂ in a series pair?", zser("V", "Z₁", "Z₂", "V₂"));
  at("Which rule gives the current I₁ in Z₁", zpar("", "Z₁", "Z₂", "I_T", "I₁"));
  at("Z₁ = 3 + j4 Ω and Z₂ = 5 − j2 Ω are in series.", zser("", "3 + j4 Ω", "5 − j2 Ω"));
  at("Two equal impedances of 10∠30° Ω are in parallel.", zpar("", "10∠30° Ω", "10∠30°"));
  at("j10 Ω and −j10 Ω are in series.", function(){ return fACser("V", [["ind", "j10 Ω"], ["cap", "−j10 Ω"]]); });
  at("R = 4 Ω is in parallel with Z = j4 Ω.", function(){ return fACpar("V", ["r", "4 Ω"], ["ind", "j4 Ω"]); });
  at("A series circuit has E = 50∠0° V", function(){ return fACser("50∠0° V", [["r", "6 Ω"], ["ind", "j8 Ω"]]); });
  at("Z₁ = 2 Ω and Z₂ = j3 Ω are in series on", function(){ return fACser("10∠0° V", [["r", "2 Ω"], ["ind", "j3 Ω"]]); });
  each(["Example 9.3. Z₃ = R_L + jX_L", "Example 9.3. Z₂ // Z₃", "Example 9.3. E = 100∠0° V"], figZnet);
  each(["Example 9.5. P₁ = 10 W", "Example 9.5. Q_L = 70 var"], figLoads);
  at("Example 9.5. S_T = 81.39 VA and P_T = 60 W.", tri("P_T = 60 W", "Q_T", "S_T = 81.39 VA", "φ", 60, 55));
  at("Which equation links P, Q and S?", tri("P", "Q", "S", "φ", 8, 6));
  at("What is the power factor?", tri("P", "Q", "S", "φ", 8, 6));
  each(["Which formula gives P for a general load?"], tri("P = ?", "Q", "S = V I", "φ", 8, 6));
  at("Which formula gives Q for a general load?", tri("P", "Q = ?", "S = V I", "φ", 8, 6));
  at("S = 100 VA and PF = 0.6. What is Q?", tri("P", "Q = ?", "S = 100 VA", "φ", 60, 80));
  at("Example 9.6. P_T = 7000 W and Q_T = 5790 var.", tri("P_T = 7000 W", "Q_T = 5790 var", "S_T = ?", "φ"));
  at("Example 9.6. P_T = 7000 W and φ′ = 29.5°.", tri("P_T = 7000 W", "Q′_T = ?", "S′_T", "29.5°", 7000, 3960));
  at("What is the average power of a pure inductor?", ac("V", "ind", "L"));
  at("What is the average power of a pure resistor", ac("V", "r", "R"));
  at("Slide 33. Q₁ = 3000 var", figPFC);
  at("After PF correction, what happens to the source current?", function(){ return fPFC("Load", "C"); });

  at("Example 6.9. L₁ = 3 H", fEx69);
  return function(q){
    for (var i = 0; i < rules.length; i++){
      if (!rules[i][0].test(q)) continue;
      try { var f = rules[i][1](); if (f && !/NaN|undefined|null/.test(f)) return f; } catch (e) {}
    }
    return null;
  };
})();
