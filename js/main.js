/* Site : décor du hero, channel rack BeatStars, épisodes, vidéos, embeds YouTube. */
(function () {
  "use strict";
  const { buildPlaylist, notes, wave, rng, C } = window.ElpyClips;

  /* ---------- Décor du hero : une playlist en perspective ---------- */
  (function heroBg() {
    const root = document.getElementById("hero-bg");
    const palette = [C.teal, C.violet, C.coral, C.amber, C.sky, C.sage, C.rose];
    const tracks = palette.concat(palette.slice(0, 3)).map((c, i) => ({ name: "", c }));
    const r = rng(77);
    const clips = [];
    tracks.forEach((_, t) => {
      let s = Math.floor(r() * 3);
      while (s < 24) {
        const l = [2, 4, 4, 4, 8][Math.floor(r() * 5)];
        if (r() > 0.18) clips.push({ t, s, l: Math.min(l, 24 - s), k: ["notes", "drums", "wave"][t % 3], seed: t * 31 + s });
        s += l;
      }
    });
    buildPlaylist(root, { tracks, clips, bars: 24, labels: false });
    const ph = document.createElement("div");
    ph.className = "fl-playhead";
    root.appendChild(ph);
  })();

  /* ---------- Visualiseur circulaire autour de l'avatar ----------
     Réagit seulement au vrai son. Son coupé = anneau calme et immobile. */
  (function avatarViz() {
    const canvas = document.getElementById("avatar-viz");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const N = 72;            // nombre de barres
    const R0 = 66;           // rayon intérieur (juste après l'anneau de l'avatar)
    const LEN = 28;          // longueur max d'une barre
    const REST = 3;          // longueur d'une barre au repos
    const COLORS = ["#4fa89c", "#5f97cf", "#8f83cf", "#c27fa6", "#d4705f", "#d4a24c", "#84b26c"];
    const levels = new Float32Array(N);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let size = 0, raf = 0, running = false, visible = true, freq = null;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      size = canvas.clientWidth;
      canvas.width = size * dpr;
      canvas.height = size * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      paint();
    }

    // Couleur interpolée le long de la palette selon la position autour du cercle
    function colorAt(t) {
      const x = t * COLORS.length;
      const a = COLORS[Math.floor(x) % COLORS.length];
      const b = COLORS[(Math.floor(x) + 1) % COLORS.length];
      const k = x % 1;
      const p = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
      const [ca, cb] = [p(a), p(b)];
      return `rgb(${ca.map((v, i) => Math.round(v + (cb[i] - v) * k)).join(",")})`;
    }
    const barColors = Array.from({ length: N }, (_, i) => colorAt(i / N));

    function isLive() {
      const au = window.ElpyAudio;
      return !!(au && au.analyser && au.isPlaying());
    }

    // Dessine l'état actuel des barres
    function paint() {
      ctx.clearRect(0, 0, size, size);
      const c = size / 2;
      ctx.lineCap = "round";
      ctx.lineWidth = 3;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2 - Math.PI / 2;
        const len = REST + levels[i] * LEN;
        const cos = Math.cos(a), sin = Math.sin(a);
        ctx.strokeStyle = barColors[i];
        ctx.globalAlpha = 0.3 + levels[i] * 0.65;
        ctx.beginPath();
        ctx.moveTo(c + cos * R0, c + sin * R0);
        ctx.lineTo(c + cos * (R0 + len), c + sin * (R0 + len));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    function frame() {
      const live = isLive();
      if (live) {
        const an = window.ElpyAudio.analyser;
        if (!freq || freq.length !== an.frequencyBinCount) freq = new Uint8Array(an.frequencyBinCount);
        an.getByteFrequencyData(freq);
      }
      let peak = 0;
      for (let i = 0; i < N; i++) {
        let target = 0;
        if (live) {
          // spectre en miroir : graves en bas du cercle, aigus en haut
          const high = Math.abs(Math.cos((i / N) * Math.PI)); // 1 en haut → 0 en bas
          const bin = Math.min(freq.length - 1, Math.floor(1 + Math.pow(high, 1.7) * 110));
          target = Math.min(1, Math.pow(freq[bin] / 255, 1.6) * (0.9 + high * 0.6));
        }
        const v = levels[i];
        levels[i] = v + (target - v) * (target > v ? 0.55 : 0.14);
        if (levels[i] > peak) peak = levels[i];
      }
      paint();
      // son coupé et barres retombées : on arrête la boucle
      if (!live && peak < 0.003) { levels.fill(0); paint(); running = false; return; }
      raf = requestAnimationFrame(frame);
    }

    function wake() {
      if (reduced || running || !visible) return;
      running = true;
      raf = requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener("resize", resize);
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) wake();
      else { cancelAnimationFrame(raf); running = false; }
    }).observe(canvas);

    window.ElpyViz = { wake };
  })();

  /* ---------- Lecteur : les beats d'elpy en boucle (coupé par défaut) ---------- */
  (function soundPlayer() {
    const TRACKS = [
      { file: "audio/BARBIES.mp3", title: "BARBIES" },
      { file: "audio/JOIE-VERT.mp3", title: "JOIE VERT" },
      { file: "audio/500.mp3", title: "500" },
      { file: "audio/BUILD-A-GAP.mp3", title: "BUILD A GAP" },
      { file: "audio/DIFFERENT-STASH.mp3", title: "DIFFERENT STASH" },
    ];
    const ICON_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 9.5l5 5m0-5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    const ICON_ON = '<span class="eq"><i></i><i></i><i></i></span>';

    const root = document.getElementById("sound");
    const btn = document.getElementById("sound-btn");
    const ico = document.getElementById("sound-ico");
    const label = document.getElementById("sound-label");
    const next = document.getElementById("sound-next");
    const stopBtn = document.getElementById("sound-stop");
    const pop = document.getElementById("sound-pop");
    const yes = document.getElementById("sound-yes");
    const no = document.getElementById("sound-no");
    const endPop = document.getElementById("sound-end");
    const endGo = document.getElementById("sound-end-go");
    const endStay = document.getElementById("sound-end-stay");

    const audio = new Audio();
    audio.preload = "none";
    let idx = 0, consented = false, actx = null, endShown = false;
    const api = { analyser: null, isPlaying: () => !audio.paused && !audio.ended };
    window.ElpyAudio = api;

    function render() {
      const on = api.isPlaying();
      if (window.ElpyViz) window.ElpyViz.wake();
      root.classList.toggle("is-on", on);
      btn.setAttribute("aria-pressed", String(on));
      ico.innerHTML = on ? ICON_ON : ICON_OFF;
      label.textContent = on ? TRACKS[idx].title : "Son coupé";
      btn.setAttribute("aria-label", on ? `Couper le son (en cours : ${TRACKS[idx].title})` : "Activer le son");
      stopBtn.hidden = !on;
      next.hidden = !consented;
      root.classList.toggle("is-consented", consented);
    }

    function load(i) {
      // retour au premier beat = la playlist a fait un tour complet
      if (i >= TRACKS.length && !endShown) { endShown = true; openEnd(); }
      idx = (i + TRACKS.length) % TRACKS.length;
      audio.src = TRACKS[idx].file;
    }

    function setupGraph() {
      // Analyse du son pour le visualiseur autour de l'avatar
      if (actx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = new AC();
      const src = actx.createMediaElementSource(audio);
      const analyser = actx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.72;
      src.connect(analyser);
      analyser.connect(actx.destination);
      api.analyser = analyser;
    }

    function play() {
      setupGraph();
      if (actx && actx.state === "suspended") actx.resume();
      if (!audio.src) load(0);
      audio.volume = 0.85;
      audio.play().catch(() => render());
    }

    function openPop() { pop.hidden = false; root.classList.add("is-open"); yes.focus({ preventScroll: true }); }
    function closePop() { pop.hidden = true; root.classList.remove("is-open"); }
    // la musique continue pendant que le popup BeatStars est affiché
    function openEnd() { endPop.hidden = false; endGo.focus({ preventScroll: true }); }
    function closeEnd() { endPop.hidden = true; }

    endGo.addEventListener("click", () => { audio.pause(); closeEnd(); });
    endStay.addEventListener("click", () => { closeEnd(); btn.focus({ preventScroll: true }); });

    btn.addEventListener("click", () => {
      if (api.isPlaying()) { audio.pause(); return; }
      if (consented) { play(); return; }
      pop.hidden ? openPop() : closePop();
    });
    yes.addEventListener("click", () => { consented = true; closePop(); play(); });
    no.addEventListener("click", () => { closePop(); btn.focus(); });
    next.addEventListener("click", () => { load(idx + 1); play(); });
    stopBtn.addEventListener("click", () => { audio.pause(); btn.focus(); });

    // un beat après l'autre, et on recommence au début
    audio.addEventListener("ended", () => { load(idx + 1); play(); });
    ["play", "pause", "playing"].forEach((ev) => audio.addEventListener(ev, render));
    let fails = 0; // évite de boucler à l'infini si aucun fichier ne charge
    audio.addEventListener("playing", () => { fails = 0; });
    audio.addEventListener("error", () => {
      if (consented && ++fails < TRACKS.length) { load(idx + 1); play(); } else render();
    });

    document.addEventListener("click", (e) => {
      if (root.contains(e.target)) return;
      if (!pop.hidden) closePop();
      if (!endPop.hidden) closeEnd();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (!pop.hidden) { closePop(); btn.focus(); }
      if (!endPop.hidden) { closeEnd(); btn.focus({ preventScroll: true }); }
    });

    // si quelqu'un lance une vidéo YouTube, on coupe le beat
    document.addEventListener("click", (e) => { if (e.target.closest(".yt")) audio.pause(); }, true);

    render();
  })();

  /* ---------- Motifs décoratifs dans les cartes de liens ---------- */
  document.querySelectorAll(".clip-notes").forEach((el) => {
    el.innerHTML = notes(+el.dataset.seed, "var(--c)", 6);
  });
  document.querySelectorAll(".clip-wave").forEach((el) => {
    el.innerHTML = wave(+el.dataset.seed, "var(--c)", 5);
  });

  /* ---------- Channel rack : derniers beats BeatStars ---------- */
  const BEATS = [
    { name: "more and more", tag: "yves! × sosocamo", url: "https://www.beatstars.com/beat/yves-x-sosocamo-type-beat-more-and-more-26711455", c: C.amber },
    { name: "march madness", tag: "yves! × sosocamo", url: "https://www.beatstars.com/beat/yves-x-sosocamo-type-beat-march-madness-26711450", c: C.coral },
    { name: "grosse ruche", tag: "sosocamo × yves!", url: "https://www.beatstars.com/beat/sosocamo-x-yves-type-beat-grosse-ruche-26711435", c: C.teal },
    { name: "fried up", tag: "yves! × sosocamo", url: "https://www.beatstars.com/beat/yves-x-sosocamo-type-beat-fried-up-26711432", c: C.violet },
    { name: "de soliel", tag: "yves! × sosocamo", url: "https://www.beatstars.com/beat/yves-x-sosocamo-type-beat-de-soliel-26711427", c: C.sage },
    { name: "BUILD A GAP", tag: "", url: "https://www.beatstars.com/beat/build-a-gap-26694025", c: C.sky },
    { name: "MISS ME", tag: "", url: "https://www.beatstars.com/beat/miss-me-26694016", c: C.rose },
  ];

  const rowsEl = document.getElementById("rack-rows");
  const stepCols = [];
  BEATS.forEach((b, i) => {
    const r = rng(100 + i * 17);
    const a = document.createElement("a");
    a.className = "rack-row";
    a.href = b.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.setAttribute("role", "listitem");
    a.style.setProperty("--c", b.c);
    a.title = (b.tag ? b.tag + " type beat « " + b.name + " »" : b.name) + " sur BeatStars";
    const steps = Array.from({ length: 16 }, (_, s) => {
      const on = s % 4 === 0 ? r() > 0.2 : r() > 0.68;
      return `<i class="${on ? "on" : ""}"></i>`;
    }).join("");
    a.innerHTML =
      `<span class="rack-led"></span>` +
      `<span class="rack-name">${b.name}</span>` +
      `<span class="rack-steps" aria-hidden="true">${steps}</span>` +
      `<span class="rack-price">Écouter →</span>`;
    rowsEl.appendChild(a);
    a.querySelectorAll(".rack-steps i").forEach((el, s) => { (stepCols[s] = stepCols[s] || []).push(el); });
  });

  // Le séquenceur "joue" à 140 BPM quand il est visible
  (function runRack() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const interval = 60000 / 140 / 4; // une double-croche
    let step = 0, timer = 0;
    const tick = () => {
      stepCols[(step + 15) % 16].forEach((el) => el.classList.remove("is-now"));
      stepCols[step].forEach((el) => el.classList.add("is-now"));
      step = (step + 1) % 16;
    };
    new IntersectionObserver(([e]) => {
      clearInterval(timer);
      if (e.isIntersecting) timer = setInterval(tick, interval);
    }).observe(rowsEl);
  })();

  /* ---------- Épisodes « Un tour de track » ---------- */
  const EPISODES = [
    { id: "frRW6TJd5nc", title: "ZorroSlice", c: C.teal },
    { id: "G0p_oihmfFE", title: "Mokaell", c: C.violet },
    { id: "3goTEiWhnEo", title: "Mbee", c: C.coral },
    { id: "MTdGmvaPvdg", title: "Aurèle", c: C.sage },
    { id: "mVwgxSPXcgo", title: "SMS", c: C.sky },
  ];

  const VIDEOS = [
    { id: "zZbVDfp5kpM", title: "Je sample un PAYS au HASARD", c: C.amber },
    { id: "FGtZQaP2DIo", title: "Faire une PROD avec toutes les FAUSSES NOTES", c: C.coral },
    { id: "fa4v0idy9Xo", title: "J'ai trouvé LA recette pour une MÉLODIE PARFAITE", c: C.violet },
    { id: "_F1__z8hDZw", title: "Donne-moi 20 minutes et tu sauras faire des MÉLODIES INCROYABLES", c: C.teal },
    { id: "Fvs_yBNI-U0", title: "Je SAMPLE le répertoire FRANÇAIS", c: C.rose },
    { id: "6YzWBr5IAzk", title: "ARRÊTE de PAYER pour des VST", c: C.sage },
    { id: "EzSr7Md4f7k", title: "Je voulais faire une prod trap mais j'ai fait quelque chose d'encore pire", c: C.sky },
    { id: "6p7-J_84vaw", title: "Comment faire une mélodie TRISTE", c: C.amber },
  ];

  function card(v, sub) {
    const a = document.createElement("a");
    a.className = "ep reveal";
    a.href = "https://www.youtube.com/watch?v=" + v.id;
    a.target = "_blank";
    a.rel = "noopener";
    a.style.setProperty("--c", v.c);
    a.innerHTML =
      `<span class="ep-thumb"><img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="" loading="lazy"></span>` +
      `<span class="ep-title"></span>` +
      (sub ? `<span class="ep-sub"></span>` : "");
    a.querySelector(".ep-title").textContent = v.title;
    if (sub) a.querySelector(".ep-sub").textContent = sub;
    return a;
  }

  const epEl = document.getElementById("episodes");
  EPISODES.forEach((e) => epEl.appendChild(card(e)));
  const vidEl = document.getElementById("videos-grid");
  VIDEOS.forEach((v) => vidEl.appendChild(card(v, "YouTube · elpyy!")));

  /* ---------- Embed YouTube léger (charge l'iframe au clic) ---------- */
  document.querySelectorAll(".yt").forEach((btn) => {
    btn.addEventListener("click", () => {
      const f = document.createElement("iframe");
      f.src = `https://www.youtube-nocookie.com/embed/${btn.dataset.id}?autoplay=1&rel=0`;
      f.title = btn.getAttribute("aria-label") || "Vidéo YouTube";
      f.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
      f.allowFullscreen = true;
      const wrap = document.createElement("div");
      wrap.className = "yt";
      wrap.appendChild(f);
      btn.replaceWith(wrap);
    }, { once: true });
  });

  /* ---------- Apparition au scroll ---------- */
  document.querySelectorAll(".section-head, .playlist, .beats-pitch, .rack, .episode-feature, .callout, .contact")
    .forEach((el) => el.classList.add("reveal"));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  /* ---------- Rejouer l'intro ---------- */
  document.getElementById("replay").addEventListener("click", () => window.ElpyIntro.replay());
})();
