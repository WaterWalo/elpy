/* Intro : une playlist FL Studio se remplit, la tête de lecture la traverse, puis le logo arrive. */
(function () {
  "use strict";
  const { buildPlaylist, INTRO } = window.ElpyClips;

  const intro = document.getElementById("intro");
  const tracksEl = document.getElementById("fl-tracks");
  const rulerEl = document.getElementById("fl-ruler");
  const playhead = document.getElementById("fl-playhead");
  const timeEl = document.getElementById("fl-time");
  const meters = [...intro.querySelectorAll(".fl-meter i")];
  const skipBtn = document.getElementById("intro-skip");

  const T_PLAY = 1250;   // début de la lecture
  const SWEEP = 2700;    // durée du balayage des 16 mesures
  const T_OUTRO_HOLD = 1250; // durée du logo avant de révéler le site

  let clips = [];
  let timers = [];
  let raf = 0;
  let finished = false;

  function setup() {
    tracksEl.innerHTML = "";
    rulerEl.innerHTML = "";
    rulerEl.style.setProperty("--bars", INTRO.bars);
    for (let b = 1; b <= INTRO.bars; b++) {
      const s = document.createElement("span");
      s.textContent = b;
      rulerEl.appendChild(s);
    }
    clips = buildPlaylist(tracksEl, INTRO);
    intro.classList.remove("is-playing", "is-outro", "is-done");
    intro.style.display = "";
    playhead.style.transform = "translateX(0)";
    timeEl.textContent = "1:01:00";
  }

  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }

  function play() {
    finished = false;
    document.body.classList.add("is-intro");
    document.documentElement.classList.remove("intro-seen");
    setup();

    // 1) les clips sont "peints" dans la playlist, gauche → droite
    clips.forEach((c) => {
      const delay = 140 + (c.s / INTRO.bars) * 820 + c.t * 35;
      later(() => c.el.classList.add("is-in"), delay);
    });

    // 2) lecture
    later(() => {
      intro.classList.add("is-playing");
      const start = performance.now();
      const width = () => tracksEl.getBoundingClientRect().width;
      const tick = (now) => {
        const p = Math.min(1, (now - start) / SWEEP);
        const pos = p * INTRO.bars; // en mesures
        playhead.style.transform = `translateX(${p * width()}px)`;

        const bar = Math.min(INTRO.bars, Math.floor(pos) + 1);
        const beat = Math.floor((pos % 1) * 4) + 1;
        const tickN = Math.floor(((pos * 4) % 1) * 96);
        timeEl.textContent = `${bar}:${String(beat).padStart(2, "0")}:${String(tickN).padStart(2, "0")}`;

        let active = 0;
        clips.forEach((c) => {
          const hit = pos >= c.s && pos < c.s + c.l;
          c.el.classList.toggle("is-hit", hit);
          if (hit) active++;
        });
        const pulse = 1 - ((pos * 4) % 1); // retombe à chaque temps
        meters.forEach((m, i) => {
          const lvl = Math.max(0, Math.min(1, (active / 6) * (0.55 + pulse * 0.45) - i * 0.045 + Math.random() * 0.12));
          m.style.height = 3 + lvl * 19 + "px";
          m.style.background = i > 9 ? "#c97b5f" : i > 7 ? "#cfae63" : "#6fae8c";
        });

        if (p < 1) raf = requestAnimationFrame(tick);
        else outro();
      };
      raf = requestAnimationFrame(tick);
    }, T_PLAY);
  }

  // 3) la fenêtre s'efface, le logo apparaît
  function outro() {
    intro.classList.add("is-outro");
    later(finish, T_OUTRO_HOLD);
  }

  function finish() {
    if (finished) return;
    finished = true;
    timers.forEach(clearTimeout);
    timers = [];
    cancelAnimationFrame(raf);
    intro.classList.add("is-done");
    document.body.classList.remove("is-intro");
    try { sessionStorage.setItem("elpy-intro", "1"); } catch (e) {}
    setTimeout(() => { if (finished) intro.style.display = "none"; }, 650);
    document.dispatchEvent(new CustomEvent("elpy:intro-done"));
  }

  skipBtn.addEventListener("click", finish);
  intro.addEventListener("click", (e) => { if (e.target === intro) finish(); });
  document.addEventListener("keydown", (e) => {
    if (finished) return;
    if (e.key === "Escape" || e.key === "Enter" || e.key === " ") { e.preventDefault(); finish(); }
  });

  // L'intro joue une fois par session (forcer avec ?intro) ; jamais si "réduire les animations"
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let seen = false;
  try { seen = sessionStorage.getItem("elpy-intro") === "1"; } catch (e) {}
  const forced = new URLSearchParams(location.search).has("intro");

  if (reduced || (seen && !forced)) {
    finished = true;
    intro.classList.add("is-done");
    intro.style.display = "none";
    document.body.classList.remove("is-intro");
  } else {
    play();
  }

  window.ElpyIntro = {
    replay() {
      window.scrollTo({ top: 0 });
      play();
    },
  };
})();
