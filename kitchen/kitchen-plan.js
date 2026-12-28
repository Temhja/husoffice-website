/* حسين عيسى للديكور — محرّك توزيع المطبخ
   يدخل: قياسات وشكل واختيارات. يطلع: كل وحدة وين مكانها وعرضها (سم)، وشنو ما اتسع.
   نفس الناتج يغذّي الـ3D، والمتر الطولي، والتنبيهات. */
(function (root) {
  "use strict";
  const D = 60, FILL = 5, CDOOR = 30, HOB = 60, SINK = 60, DW = 60;
  const sum = a => a.reduce((x, y) => x + y, 0);

  /* الحايط من جهة الزاوية (u=0) لحد النهاية المفتوحة. flip = الزاوية بيمين الحايط */
  function runsOf(S) {
    const R = (id, len, o) => Object.assign({ id, len, bi: 0, bo: 0, ai: false, ao: false, flip: false, hob: false, sink: false, dw: false, talls: [] }, o);
    if (S.shape === "i") return [R("back", S.a, { flip: true })];
    if (S.shape === "l") return [R("back", S.a, { bi: D, ai: true }), R("left", S.b - D, { ai: true, flip: true })];
    if (S.shape === "u") return [R("back", S.b, { bi: D, bo: D, ai: true, ao: true }), R("left", S.a - D, { ai: true, flip: true }), R("right", S.c - D, { ai: true })];
    return [R("left", S.a, { flip: false }), R("right", S.b, { flip: true })];           /* g: حايطين متقابلين */
  }

  function splitGap(g) {
    if (g < 1) return [];
    if (g < 15) return [{ k: "fill", w: g }];
    const n = Math.max(1, Math.round(g / 65));
    return Array.from({ length: n }, () => ({ k: "cab", w: g / n }));
  }

  function plan(S) {
    const has = k => S.items.indexOf(k) >= 0;
    const runs = runsOf(S), by = {}; runs.forEach(r => by[r.id] = r);
    const notes = [], dropped = [];
    const note = (t, x) => notes.push({ t, x });
    const cd = has("corner") && S.shape !== "i" && S.shape !== "g" ? CDOOR : FILL;
    runs.forEach(r => { r.cap = r.len - r.bi - r.bo - (r.ai ? cd : 0) - (r.ao ? cd : 0); });

    /* منو يروح وين */
    const map = { i: ["back", "back", ["back"]], l: ["back", "left", ["back", "left"]], u: ["back", "left", ["right", "left"]], g: ["right", "left", ["right", "left"]] }[S.shape];
    const hobR = by[map[0]], sinkR = by[map[1]], tallR = map[2].map(k => by[k]);
    hobR.hob = has("hob"); sinkR.sink = has("sink");
    /* tight = أقل مسافة مقبولة يم الطباخ، نقبلها بس حتى ما نخسر الثلاجة أو الغسالة */
    const need = (r, tight) => (r.hob ? HOB + (tight ? 0 : 60) : 0) + (r.sink ? SINK : 0) + (r.dw ? DW : 0) + (r.ovenB ? 60 : 0) + (r.hob && r.sink ? (tight ? 30 : 10) : 0) + sum(r.talls.map(t => t.w));
    const free = (r, tight) => r.cap - need(r, tight);
    let tightNote = false;

    /* الخزائن الطويلة: ثلاجة، عمود أفران، خزانة مؤونة */
    const putTall = (k, w, tight) => { let r = tallR.find(r => free(r) >= w); if (!r && tight) { r = tallR.find(r => free(r, true) >= w); if (r && r.hob) tightNote = true; } if (!r) return false; r.talls.push({ k, w }); return true; };
    if (has("fridge")) { if (!putTall("fridge", 60, true)) dropped.push("fridge"); }
    else if (has("fridgeown")) { if (!putTall("fridgeown", 95, true)) dropped.push("fridgeown"); }
    if (has("dw")) {
      if (free(sinkR) >= DW) sinkR.dw = true;
      else if (free(sinkR, true) >= DW) { sinkR.dw = true; if (sinkR.hob) tightNote = true; }
      else dropped.push("dw");
    }
    let oven = null, micro = null;
    if (has("oven") || has("micro")) {
      if (putTall("tower", 60)) { if (has("oven")) oven = "tower"; if (has("micro")) micro = "tower"; }
      else {
        if (has("oven")) {
          if (has("hob")) { oven = "hob"; note("info", "الحايط ما يتحمل عمود أفران، فخلّينا الفرن جوّة الطباخ."); }
          else if (free(hobR) >= 60) { hobR.ovenB = true; oven = "base"; }
          else dropped.push("oven");
        }
        if (has("micro")) { if (has("uppers")) { micro = "upper"; note("info", "المايكرويف صار ويه الكبتات العلوية حتى نوفّر مكان."); } else dropped.push("micro"); }
      }
    }
    if (has("pantry") && !putTall("pantry", 60)) dropped.push("pantry");

    if (tightNote) note("warn", "المكان ضيّق يم الطباخ. إذا تگدر تشيل شي واحد، يصير شغلك بالمطبخ أريح.");

    /* توزيع كل حايط */
    let hobW = HOB;
    runs.forEach(r => {
      const tw = sum(r.talls.map(t => t.w));
      let R = r.cap - tw - (r.hob ? HOB : 0) - (r.sink ? SINK : 0) - (r.dw ? DW : 0) - (r.ovenB ? 60 : 0);
      let sw = SINK, hw = HOB;
      if (r.hob && oven !== "hob" && R >= (r.sink ? 190 : 150)) { hw = 90; R -= 30; }
      if (r.sink && R >= (r.hob ? 140 : 80)) { sw = 80; R -= 20; }
      if (r.hob) hobW = hw;
      const mid = [];
      const G = []; const gap = (wt, min) => { const g = { gap: true, wt, min, w: 0 }; G.push(g); mid.push(g); };
      if (r.hob && (r.sink || r.dw)) { gap(.34, 30); mid.push({ k: "hob", w: hw }); gap(.46, 40); if (r.sink) mid.push({ k: "sink", w: sw }); if (r.dw) mid.push({ k: "dw", w: DW }); gap(tw ? .08 : .2, 0); }
      else if (r.hob) { gap(.5, 30); mid.push({ k: "hob", w: hw }); gap(.5, 30); }
      else if (r.sink || r.dw) { gap(.5, 0); if (r.sink) mid.push({ k: "sink", w: sw }); if (r.dw) mid.push({ k: "dw", w: DW }); gap(.5, 0); }
      else gap(1, 0);
      if (r.ovenB) mid.push({ k: "ovenb", w: 60 });
      /* الفراغات */
      const mins = Math.min(R, sum(G.map(g => g.min)));
      const tot = sum(G.map(g => g.wt));
      G.forEach(g => { g.w = (sum(G.map(x => x.min)) ? mins * g.min / sum(G.map(x => x.min)) : 0) + (R - mins) * g.wt / tot; });
      for (let i = 0; i < G.length; i++) {                      /* لا تخلّي فراغ ضيق يصير كبت ما ينفع */
        const g = G[i]; if (g.w > 0.01 && g.w < 28 && G.length > 1) {
          const big = G.filter(x => x !== g).sort((x, y) => y.w - x.w)[0];
          if (big.w > 0.01 || i < G.length - 1) { big.w += g.w; g.w = 0; }
        }
      }
      const seq = [];
      if (r.bi) seq.push({ k: "blind", w: r.bi });
      if (r.ai) seq.push({ k: cd === CDOOR ? "cdoor" : "fill", w: cd, inner: true });
      mid.forEach(m => { if (m.gap) splitGap(m.w).forEach(x => seq.push(x)); else seq.push(m); });
      r.talls.slice().reverse().forEach(t => seq.push({ k: t.k, w: t.w, tall: true }));
      if (r.ao) seq.push({ k: cd === CDOOR ? "cdoor" : "fill", w: cd, outer: true });
      if (r.bo) seq.push({ k: "blind", w: r.bo, outer: true });
      /* جرارات: يم الطباخ أول، وبعدها وحدة إي ووحدة لا */
      if (has("drawers")) {
        const hi = seq.findIndex(x => x.k === "hob"); let alt = 0;
        seq.forEach((x, i) => { if (x.k !== "cab") return; if (hi >= 0 ? Math.abs(i - hi) === 1 : (alt++ % 2 === 0)) x.dr = true; });
        seq.forEach(x => { if (x.dr && x.w < 40) x.dr = false; });
        if (hi >= 0) { let run = 0; seq.forEach((x, i) => { if (x.k === "cab" && !x.dr && Math.abs(i - hi) % 2 === 1 && x.w >= 40 && ++run < 3) x.dr = true; }); }
      }
      let u = 0; seq.forEach(x => { x.u = u; u += x.w; });
      const X = (u0, w) => r.flip ? r.len - u0 - w : u0;
      seq.forEach(x => { x.x = X(x.u, x.w); });
      if (oven === "hob") seq.forEach(x => { if (x.k === "hob") x.oven = true; });
      r.units = seq;

      /* العلوي */
      r.ups = [];
      if (has("uppers") || has("hood")) {
        const ups = [];
        seq.forEach((x, i) => {
          if (x.tall || x.k === "blind") return;
          let u0 = x.u, w = x.w;
          if (x.k === "hob" && has("hood")) { ups.push({ k: "hood", u: u0, w }); return; }
          if (!has("uppers")) return;
          if (x.inner) { u0 -= 25; w += 25; }
          if (x.outer) { w += 25; }
          ups.push({ k: "up", u: u0, w, overHob: x.k === "hob", j: x.inner || x.outer });
        });
        /* ضم الضيّق ويه جاره */
        for (let i = 0; i < ups.length; i++) {
          const a = ups[i]; if (a.k !== "up" || a.w >= 40) continue;
          const b = [ups[i - 1], ups[i + 1]].filter(n => n && n.k === "up" && !n.overHob && a.w + n.w <= 100 && (Math.abs(n.u + n.w - a.u) < .5 || Math.abs(a.u + a.w - n.u) < .5)).sort((p, q) => p.w - q.w)[0];
          if (b) { b.u = Math.min(a.u, b.u); b.w += a.w; ups.splice(i, 1); i--; }
        }
        ups.forEach(x => { x.x = X(x.u, x.w); if (x.k === "up" && x.w < 28) x.k = "upfill"; });
        r.ups = ups;
      }
    });
    if (micro === "upper") {
      const c = []; runs.forEach(r => r.ups.forEach(x => { if (x.k === "up" && !x.overHob && !x.j && x.w >= 45) c.push([x, r]); }));
      if (c.length) { c.sort((p, q) => Math.abs(p[0].w - 60) - Math.abs(q[0].w - 60)); c[0][0].micro = true; } else { micro = null; dropped.push("micro"); for (let i = notes.length; i--;) if (/المايكرويف/.test(notes[i].x)) notes.splice(i, 1); }
    }

    /* الآيلاند والبار */
    let island = null, bar = null;
    const islMax = S.shape === "i" ? S.a - 20 : S.shape === "l" ? S.a - D - 100 : S.shape === "u" ? S.b - 2 * D - 200 : 0;
    if (S.island) {
      if (islMax >= 100) {
        const len = Math.min(S.isl, islMax);
        if (len < S.isl) note("info", "قصّرنا الآيلاند إلى " + Math.round(len) + " سم حتى يبقى ممر ١٠٠ سم حواليه.");
        island = { len, dep: 90, seats: has("bar") ? Math.max(2, Math.min(4, Math.floor(len / 60))) : 0, z: D + 105,
          x: S.shape === "i" ? (S.a - len) / 2 : S.shape === "l" ? D + 100 + (S.a - D - 100 - len) / 2 : (S.b - len) / 2 };
      } else dropped.push("island");
    }
    if (has("bar") && !island) {
      if (S.shape === "i") bar = { run: "back", len: 125, seats: 2 };
      else if (S.shape === "l" && !by.left.talls.length && S.a - D - 100 >= 100) bar = { run: "left", len: Math.min(140, S.a - D - 100), seats: 2 };
      else dropped.push("bar");
    }

    /* الغرفة */
    const room = S.shape === "i" ? { w: S.a, d: island ? 360 : bar ? 250 : 210, x1: S.a + (bar ? 75 : 0) }
      : S.shape === "l" ? { w: S.a, d: Math.max(S.b, island ? 360 : 0) + (bar ? 70 : 0), x1: S.a }
      : S.shape === "u" ? { w: S.b, d: Math.max(S.a, S.c, island ? 360 : 0), x1: S.b }
      : { w: S.w, d: Math.max(S.a, S.b), x1: S.w };
    const aisle = S.shape === "u" ? S.b - 2 * D : S.shape === "g" ? S.w - 2 * D : null;
    if (aisle != null && aisle < 95) note("warn", "الممر بالنص يطلع " + Math.round(aisle) + " سم. الأريح ١٠٠ سم حتى تنفتح الأبواب والجرارات براحة.");
    if (S.island && island && S.shape === "i") note("info", "الآيلاند يحتاج عمق غرفة ٣ متر ونص تقريباً.");

    /* المساحة: المطلوب مقابل المتاح */
    const want = (has("hob") ? HOB : 0) + (has("sink") ? SINK : 0) + (has("dw") ? DW : 0) + (has("fridge") ? 60 : has("fridgeown") ? 95 : 0) + (oven === "tower" || micro === "tower" ? 60 : 0) + (has("pantry") ? 60 : 0);
    const cap = sum(runs.map(r => r.cap));
    const m = {
      base: sum(runs.map(r => r.len - sum(r.talls.map(t => t.w)))) / 100,
      upper: sum(runs.map(r => sum(r.ups.filter(x => x.k === "up").map(x => x.w)))) / 100,
      tall: sum(runs.map(r => r.talls.length)), island: island ? island.len / 100 : 0
    };
    return { runs, island, bar, room, notes, dropped, oven, micro, hobW, fit: { want, cap }, m, islMax, aisle };
  }

  const api = { plan, D };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.KPlan = api;
})(typeof window !== "undefined" ? window : globalThis);
