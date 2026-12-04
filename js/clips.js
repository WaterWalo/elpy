/* Outils partagés : dessin des clips façon FL Studio (notes, drums, waveform). */
(function () {
  "use strict";

  // PRNG déterministe : les mêmes "patterns" à chaque chargement
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const SVG = (inner) =>
    '<svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">' + inner + "</svg>";

  // Piano roll : petites notes sur quelques rangées
  function notes(seed, fill, len) {
    const r = rng(seed);
    const steps = Math.max(8, Math.round((len || 4) * 8));
    const w = 100 / steps;
    let out = "";
    let row = Math.floor(r() * 6);
    for (let i = 0; i < steps; ) {
      const dur = 1 + Math.floor(r() * 3);
      if (r() > 0.22) {
        row = Math.max(0, Math.min(7, row + Math.floor(r() * 5) - 2));
        const y = 4 + row * 4.2;
        out += `<rect x="${(i * w).toFixed(2)}" y="${y.toFixed(2)}" width="${(dur * w - 0.6).toFixed(2)}" height="3.2" rx="0.6" fill="${fill}"/>`;
        if (r() > 0.7) {
          // accord
          out += `<rect x="${(i * w).toFixed(2)}" y="${(y + 8.4).toFixed(2)}" width="${(dur * w - 0.6).toFixed(2)}" height="3.2" rx="0.6" fill="${fill}"/>`;
        }
      }
      i += dur;
    }
    return SVG(out);
  }

  // Step sequencer : kick / snare / hats
  function drums(seed, fill, len) {
    const r = rng(seed);
    const steps = Math.round((len || 4) * 16);
    const w = 100 / steps;
    let out = "";
    for (let i = 0; i < steps; i++) {
      const s = i % 16;
      if (s === 0 || s === 10 || (s === 7 && r() > 0.5)) out += `<rect x="${(i * w).toFixed(2)}" y="28" width="${Math.max(w * 0.7, 0.5).toFixed(2)}" height="8" fill="${fill}"/>`;
      if (s === 4 || s === 12) out += `<rect x="${(i * w).toFixed(2)}" y="16" width="${Math.max(w * 0.7, 0.5).toFixed(2)}" height="8" fill="${fill}"/>`;
      if (s % 2 === 0 || r() > 0.78) out += `<rect x="${(i * w).toFixed(2)}" y="5" width="${Math.max(w * 0.5, 0.4).toFixed(2)}" height="6" fill="${fill}" opacity=".8"/>`;
    }
    return SVG(out);
  }

  // Waveform audio
  function wave(seed, fill, len) {
    const r = rng(seed);
    const n = Math.max(40, Math.round((len || 4) * 26));
    const top = [];
    const bot = [];
    let env = 0.5;
    for (let i = 0; i <= n; i++) {
      env += (r() - 0.5) * 0.25;
      env = Math.max(0.15, Math.min(1, env));
      const pulse = (i % 13 === 0 ? 1 : 0.65) * env;
      const a = (0.25 + r() * 0.75) * pulse * 17;
      const x = ((i / n) * 100).toFixed(2);
      top.push(`${x},${(20 - a).toFixed(2)}`);
      bot.unshift(`${x},${(20 + a).toFixed(2)}`);
    }
    return SVG(`<polygon points="${top.join(" ")} ${bot.join(" ")}" fill="${fill}"/>`);
  }

  const DRAW = { notes, drums, wave };

  /**
   * Construit une playlist dans `root`.
   * tracks : [{ name, c }]  clips : [{ t, s, l, k, n, seed }]
   */
  function buildPlaylist(root, opts) {
    const { tracks, clips, bars, labels = true, fill = "rgba(10,12,14,.55)" } = opts;
    root.style.setProperty("--bars", bars);
    const rows = tracks.map((tr) => {
      const row = document.createElement("div");
      row.className = "fl-row";
      row.style.setProperty("--c", tr.c);
      if (labels) {
        const lab = document.createElement("div");
        lab.className = "fl-row-label";
        lab.innerHTML = "<i></i>" + tr.name;
        row.appendChild(lab);
      }
      root.appendChild(row);
      return row;
    });

    return clips.map((cl, i) => {
      const el = document.createElement("div");
      el.className = "fl-clip";
      const color = cl.c || tracks[cl.t].c;
      el.style.setProperty("--c", color);
      el.style.left = (cl.s / bars) * 100 + "%";
      el.style.width = `calc(${(cl.l / bars) * 100}% - 2px)`;
      el.innerHTML =
        `<div class="fl-clip-name">${cl.n || ""}</div>` +
        (DRAW[cl.k] || notes)(cl.seed || i * 7 + 3, fill, cl.l);
      rows[cl.t].appendChild(el);
      return { el, ...cl };
    });
  }

  // Arrangement d'une prod de 16 mesures (intro)
  const C = {
    teal: "var(--c-teal)", amber: "var(--c-amber)", coral: "var(--c-coral)",
    violet: "var(--c-violet)", sage: "var(--c-sage)", sky: "var(--c-sky)", rose: "var(--c-rose)",
  };

  const INTRO = {
    bars: 16,
    tracks: [
      { name: "Sample", c: C.teal },
      { name: "Mélodie", c: C.violet },
      { name: "808", c: C.coral },
      { name: "Kick", c: C.amber },
      { name: "Snare", c: C.sky },
      { name: "Hats", c: C.sage },
      { name: "FX / Tag", c: C.rose },
    ],
    clips: [
      { t: 0, s: 0, l: 4, k: "wave", n: "piano_triste_Cm", seed: 4 },
      { t: 0, s: 4, l: 4, k: "wave", n: "piano_triste_Cm", seed: 4 },
      { t: 0, s: 8, l: 4, k: "wave", n: "piano_triste_Cm", seed: 4 },
      { t: 0, s: 12, l: 4, k: "wave", n: "piano_triste_Cm", seed: 9 },
      { t: 1, s: 4, l: 4, k: "notes", n: "Pattern 2", seed: 21 },
      { t: 1, s: 12, l: 4, k: "notes", n: "Pattern 2", seed: 21 },
      { t: 2, s: 4, l: 4, k: "notes", n: "808 glide", seed: 33 },
      { t: 2, s: 8, l: 4, k: "notes", n: "808 glide", seed: 34 },
      { t: 2, s: 12, l: 4, k: "notes", n: "808 glide", seed: 33 },
      { t: 3, s: 4, l: 2, k: "drums", n: "Kick", seed: 2 },
      { t: 3, s: 6, l: 2, k: "drums", n: "Kick", seed: 2 },
      { t: 3, s: 8, l: 4, k: "drums", n: "Kick", seed: 5 },
      { t: 3, s: 12, l: 4, k: "drums", n: "Kick", seed: 5 },
      { t: 4, s: 4, l: 4, k: "drums", n: "Snare", seed: 8 },
      { t: 4, s: 8, l: 4, k: "drums", n: "Snare", seed: 8 },
      { t: 4, s: 12, l: 4, k: "drums", n: "Snare", seed: 11 },
      { t: 5, s: 2, l: 2, k: "drums", n: "Hat roll", seed: 14 },
      { t: 5, s: 4, l: 4, k: "drums", n: "Hats", seed: 15 },
      { t: 5, s: 8, l: 4, k: "drums", n: "Hats", seed: 16 },
      { t: 5, s: 12, l: 4, k: "drums", n: "Hats", seed: 15 },
      { t: 6, s: 0, l: 1, k: "wave", n: "tag_elpy", seed: 40 },
      { t: 6, s: 3, l: 1, k: "wave", n: "riser", seed: 41 },
      { t: 6, s: 11, l: 1, k: "wave", n: "reverse", seed: 42 },
    ],
  };

  window.ElpyClips = { rng, notes, drums, wave, buildPlaylist, INTRO, C };
})();
