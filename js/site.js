/* Shared behaviour for the three pages: 8-frame players, the pipeline figure, the SteerViT explorer,
   result cards whose chart follows the video, and one playback-speed control per page. No dependencies. */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
  const PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';
  const pos = i => (i / 7 * 100) + "% 0";

  /* ---- 8-frame player: every [data-strip] tile inside the root shows the same frame ---- */
  function framePlayer(root) {
    const btn = $("[data-play]", root), range = $("[data-frame]", root), out = $("[data-frame-out]", root);
    let i = 0, beat = 0, playing = !REDUCED, visible = true;
    function draw() {
      $$("[data-strip]", root).forEach(t => { t.style.backgroundPosition = pos(i); });
      if (range) range.value = i;
      if (out) out.textContent = (i + 1) + " / 8";
      if (btn) { btn.innerHTML = playing ? PAUSE : PLAY; btn.setAttribute("aria-label", playing ? "Pause" : "Play"); }
    }
    if (btn) btn.addEventListener("click", () => { playing = !playing; draw(); });
    if (range) range.addEventListener("input", e => { playing = false; i = +e.target.value; beat = i; draw(); });
    if ("IntersectionObserver" in window) new IntersectionObserver(es => { visible = es[0].isIntersecting; }).observe(root);
    setInterval(() => { if (!playing || !visible) return; beat = (beat + 1) % 10; i = Math.min(7, beat); draw(); }, 650);
    draw();
    return { redraw: draw, restart() { i = 0; beat = 0; draw(); } };
  }

  /* ---- pipeline figure: frames light up one by one and their score bars fill ---- */
  function pipeline(root) {
    if (!root || REDUCED) return;
    const th = $$(".th", root), bars = $$(".bar", root);
    let k = 9;
    setInterval(() => {
      k = (k + 1) % 11;
      th.forEach((t, i) => t.classList.toggle("now", i === k));
      bars.forEach((b, i) => b.classList.toggle("on", k >= 8 || i <= k));
    }, 700);
  }

  /* ---- SteerViT explorer: pick a dataset and a prompt, see heatmap and clusters side by side ---- */
  function steer(root, clips) {
    if (!root) return;
    const picker = $("#svPicker"), chips = $("#svChips"), tiles = { frames: $("#svIn"), heat: $("#svHeat"), km: $("#svKm") }, cap = $("#svCap");
    const ROLE = { task: "Instruction", obj0: "Object", obj1: "Object", agent: "Gripper" };
    const player = framePlayer(root);
    let clip = clips.find(c => c.q === "good") || clips[0], prompt = "obj0";
    const url = name => `url("img/steer/${clip.key}/${name}.jpg")`;
    function show() {
      for (const t of Object.values(tiles)) t.style.aspectRatio = clip.aspect;
      tiles.frames.style.backgroundImage = url("frames");
      tiles.heat.style.backgroundImage = url("heat_" + prompt);
      tiles.km.style.backgroundImage = url("km_" + prompt);
      if (cap) cap.textContent = "\u201c" + clip.prompts[prompt] + "\u201d";
      $$("button", picker).forEach(b => b.setAttribute("aria-pressed", b.dataset.key === clip.key));
      chips.innerHTML = Object.keys(clip.prompts).map(k =>
        `<button type="button" class="chip" data-k="${k}" aria-pressed="${k === prompt}"><small>${k === "agent" && /hand/.test(clip.prompts[k]) ? "Hand" : ROLE[k]}</small>${esc(clip.prompts[k])}</button>`).join("");
      player.redraw();
    }
    const pick = c => { clip = c; if (!c.prompts[prompt]) prompt = "obj0"; player.restart(); show(); };
    [["good", "Good examples"], ["ok", "Okay examples"]].forEach(([q, label]) => {
      const list = clips.filter(c => c.q === q); if (!list.length) return;
      const g = document.createElement("div"); g.className = "grp";
      g.innerHTML = `<p class="ctl">${label}</p><div class="picker" role="group" aria-label="${label}"></div>`;
      list.forEach(c => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "pick"; b.dataset.key = c.key;
        b.innerHTML = `<i class="pt"></i><b>${esc(c.name)}</b><span>${esc(c.kind)}</span>`;
        const t = $(".pt", b);                                 /* frame 5 of the strip, cropped to the 4:3 thumbnail */
        t.style.backgroundImage = `url("img/steer/${c.key}/frames.jpg")`;
        t.style.backgroundSize = "auto 100%";
        const r = c.aspect / (4 / 3);
        t.style.backgroundPosition = ((4 * r + (r - 1) / 2) / (8 * r - 1) * 100) + "% 0";
        b.addEventListener("click", () => pick(c));
        $(".picker", g).append(b);
      });
      picker.append(g);
    });
    chips.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; prompt = b.dataset.k; show(); });
    show();
  }

  /* ---- result cards ---- */
  const CASE = { good: "Success", mid: "Suboptimal", bad: "Failure" };
  const SERIES = [["sim", "Ground truth"], ["rp", "RoboProgress"], ["rbm", "Robometer"], ["ours", "Ours"]];   /* drawn in this order: ours on top; sim only where the data has it */
  const W = 320, H = 128, ML = 26, MR = 8, MT = 8, MB = 18, PW = W - ML - MR, PH = H - MT - MB;
  const cards = [];
  function chartSVG(c, id) {
    const x = t => ML + PW * t / c.T, y = v => MT + PH * (1 - Math.min(1, Math.max(0, v)));
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Progress score of each model over the clip, from 0 to 1">`;
    for (const v of [0, 0.5, 1]) s += `<line class="grid" x1="${ML}" x2="${W - MR}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${ML - 6}" y="${y(v) + 3.5}" text-anchor="end">${v}</text>`;
    s += `<text class="tick" x="${ML}" y="${H - 3}">start</text><text class="tick" x="${W - MR}" y="${H - 3}" text-anchor="end">end of clip</text>`;
    s += `<clipPath id="${id}"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath><g clip-path="url(#${id})">`;
    for (const [k] of SERIES) {
      if (!c.s[k]) continue;
      const a = c.s[k].a; let d = "";
      for (let t = 0; t < a.length; t++) d += (t ? "L" : "M") + x(t * c.T / (a.length - 1)).toFixed(1) + " " + y(a[t]).toFixed(1);
      s += `<path class="ln ${k}" d="${d}"/>`;
    }
    c.s.ours.p.forEach((v, i) => { s += `<circle class="dot" cx="${x(c.t8[i]).toFixed(1)}" cy="${y(v).toFixed(1)}" r="3"/>`; });
    return s + "</g></svg>";
  }
  function buildCards(host, data) {
    if (!host || !data) return;
    let h = "";
    data.rows.forEach(R => {
      h += `<h3 class="rowlabel">${R.sub ? `<span class="robot">${esc(R.sub)}</span>` : ""}<span>${R.sub ? "\u201c" + esc(R.label) + "\u201d" : esc(R.label)}</span></h3><div class="row">`;
      R.cards.forEach(c => {
        const id = cards.length; cards.push({ c });
        h += `<article class="card ${c.case}" data-i="${id}"><div class="ctop"><span class="pill">${CASE[c.case]}</span><span class="cnote">${esc(c.note || "")}</span></div>` +
          `<div class="vid" style="aspect-ratio:${c.ar}"><video data-auto src="${c.v}" muted loop playsinline preload="metadata" aria-label="${CASE[c.case]} clip"></video></div>` +
          `<div class="chart">${chartSVG(c, "clip" + id)}</div><div class="read">` +
          SERIES.slice().reverse().filter(([k]) => c.s[k]).map(([k, n]) => `<span class="${k}"><i class="sw ${k}"></i>${n} <b data-k="${k}"></b></span>`).join("") + `</div></article>`;
      });
      h += "</div>";
    });
    host.innerHTML = h;
    $$(".card", host).forEach(el => {
      const o = cards[+el.dataset.i];
      o.video = $("video", el); o.rect = $("clipPath rect", el); o.last = -1;
      o.vals = {}; $$(".read b", el).forEach(b => { o.vals[b.dataset.k] = b; });
    });
    requestAnimationFrame(tick);
  }
  /* the chart is revealed up to the video's own time; a clip that has not started shows the whole chart */
  function tick() {
    for (const o of cards) {
      const v = o.video, dur = v.duration;
      const started = isFinite(dur) && dur > 0 && (v.currentTime > 0 || !v.paused);
      const f = started ? Math.min(1, v.currentTime / Math.max(0.001, dur - 1 / 60)) : 1;
      const key = Math.round(f * 400);
      if (key === o.last) continue;
      o.last = key;
      o.rect.setAttribute("width", (ML + PW * f + (f >= 1 ? MR : 0)).toFixed(1));
      for (const k in o.vals) { const a = o.c.s[k].a; o.vals[k].textContent = a[Math.round(f * (a.length - 1))].toFixed(2); }
    }
    requestAnimationFrame(tick);
  }

  /* ---- videos play while on screen; one slider sets the speed of all of them ---- */
  function videos() {
    const vids = $$("video[data-auto]");
    if (REDUCED) vids.forEach(v => { v.controls = true; });
    else if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) e.target.play().catch(() => {}); else e.target.pause(); }), { rootMargin: "120px 0px" });
      vids.forEach(v => io.observe(v));
    }
    vids.forEach(v => v.addEventListener("click", () => { if (v.controls) return; if (v.paused) v.play().catch(() => {}); else v.pause(); }));
    const sp = $("#speed"), out = $("#speedOut");
    if (sp) {
      const apply = () => { const r = +sp.value; out.textContent = r.toFixed(2) + "\u00d7"; vids.forEach(v => { v.defaultPlaybackRate = r; v.playbackRate = r; }); };
      sp.addEventListener("input", apply);
      vids.forEach(v => v.addEventListener("loadedmetadata", apply));
      apply();
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const RM = window.RM || {};
    pipeline($("#pipe"));
    $$("[data-fp]").forEach(framePlayer);
    steer($("#steerBox"), RM.steer || []);
    buildCards($("#cards"), RM[document.body.dataset.cards]);
    videos();
  });
})();
