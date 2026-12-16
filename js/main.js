/* ================================================================
   Camera Tracker site — vanilla JS, no dependencies
   ================================================================ */

/* ---------- Image frames ----------
   Every <figure class="frame" data-img="images/xyz.jpg"> shows a labeled
   placeholder. If that file exists in /images, it is swapped in automatically.
   So to add a photo: just save it with the filename shown on the placeholder.
   data-video="images/xyz.mp4" works the same way for videos. */
document.querySelectorAll(".frame[data-img], .frame[data-video]").forEach((frame) => {
  ["tl", "tr", "bl", "br"].forEach((c) => {
    const s = document.createElement("span");
    s.className = `corner ${c}`;
    frame.appendChild(s);
  });

  const isVideo = !!frame.dataset.video;
  const src = frame.dataset.video || frame.dataset.img;
  const caption = frame.querySelector("figcaption")?.textContent ?? "";
  const ph = document.createElement("div");
  ph.className = "ph";
  ph.textContent = `[ ${isVideo ? "VIDEO" : "IMG"}: ${src.split("/").pop()} ]`;
  frame.prepend(ph);

  const show = (el) => {
    ph.remove();
    frame.prepend(el);
    frame.classList.add("has-img");
    if (isVideo) frame.classList.add("has-video");
  };

  if (isVideo) {
    const vid = document.createElement("video");
    Object.assign(vid, { controls: true, muted: true, playsInline: true, preload: "metadata" });
    vid.setAttribute("muted", "");
    if ("autoplay" in frame.dataset) vid.loop = true;
    vid.setAttribute("aria-label", caption);
    vid.addEventListener("loadedmetadata", () => {
      show(vid);
      if (frame.dataset.annotate) setupAnnotated(frame, vid);
      if ("autoplay" in frame.dataset) playWhenVisible(frame, vid);
    }, { once: true });
    vid.src = `${src}#t=0.1`;   // #t shows the first frame instead of a black box
  } else {
    const img = new Image();
    img.alt = caption;
    img.onload = () => show(img);
    img.src = src;
  }
});

/* ---------- Annotated videos ----------
   Freezes the video at each step in js/annotations.js, draws highlight
   boxes over the frame, explains the moment in a panel below, then resumes. */
function setupAnnotated(frame, vid) {
  const steps = (window.ANNOTATIONS || {})[frame.dataset.annotate];
  if (!steps || !steps.length) return;

  const layer = document.createElement("div");
  layer.className = "annot-layer";
  frame.appendChild(layer);

  const panel = document.createElement("div");
  panel.className = "annot-panel";
  panel.innerHTML = `
    <div class="annot-panel__top">
      <span class="annot-step label"></span>
      <button type="button" class="annot-toggle" aria-pressed="true">Annotations: on</button>
    </div>
    <h4 class="annot-title"></h4>
    <p class="annot-text"></p>
    <div class="annot-panel__bottom">
      <div class="annot-dots"></div>
      <button type="button" class="annot-next">Continue ▶</button>
    </div>
    <div class="annot-progress"><i></i></div>`;
  frame.after(panel);

  const $ = (sel) => panel.querySelector(sel);
  const dots = steps.map((_, i) => {
    const d = document.createElement("button");
    d.type = "button";
    d.className = "annot-dot";
    d.setAttribute("aria-label", `Jump to step ${i + 1}`);
    d.addEventListener("click", () => freeze(i));
    $(".annot-dots").appendChild(d);
    return d;
  });

  let enabled = true, next = 0, frozen = -1, timer = null, lastT = 0;

  const idle = () => {
    $(".annot-step").textContent = `ANNOTATED VIDEO · ${steps.length} STEPS`;
    $(".annot-title").textContent = enabled ? "Press play: it pauses to explain" : "Annotations off";
    $(".annot-text").textContent = enabled
      ? "The video freezes at key moments, highlights what's happening, and explains the technology behind it."
      : "Watching uninterrupted. Turn annotations back on to see the freeze frames.";
    $(".annot-next").hidden = true;
    dots.forEach((d) => d.classList.remove("on"));
  };

  const draw = (step) => {
    layer.innerHTML = '<span class="annot-stamp">❚❚ FREEZE FRAME</span>';
    step.boxes.forEach((b) => {
      const el = document.createElement("div");
      el.className = `annot-box${b.kind === "motion" ? " annot-box--motion" : ""}`;
      Object.assign(el.style, { left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` });
      if (b.label) {
        const tag = document.createElement("span");
        tag.textContent = b.label;
        if (b.labelBelow) tag.classList.add("below");
        el.appendChild(tag);
      }
      layer.appendChild(el);
    });
  };

  const startTimer = () => {
    clearTimeout(timer);
    const step = steps[frozen];
    const bar = $(".annot-progress i");
    bar.style.transition = "none"; bar.style.width = "0%";
    void bar.offsetWidth;
    bar.style.transition = `width ${step.hold}s linear`; bar.style.width = "100%";
    timer = setTimeout(resume, step.hold * 1000);
  };

  function freeze(i) {
    const step = steps[i];
    frozen = i;
    next = i + 1;
    vid.pause();
    vid.currentTime = step.t;
    lastT = step.t;
    draw(step);
    frame.classList.add("is-frozen");
    $(".annot-step").textContent = `STEP ${i + 1} / ${steps.length}`;
    $(".annot-title").textContent = step.title;
    $(".annot-text").textContent = step.text;
    $(".annot-next").hidden = false;
    dots.forEach((d, j) => d.classList.toggle("on", j === i));
    startTimer();
  }

  const unfreeze = () => {
    clearTimeout(timer);
    frozen = -1;
    layer.innerHTML = "";
    frame.classList.remove("is-frozen");
    $(".annot-progress i").style.transition = "none";
    $(".annot-progress i").style.width = "0%";
  };

  function resume() {
    unfreeze();
    vid.play().catch(() => {});
  }

  // watch playback closely (timeupdate is too coarse for exact freeze frames)
  const tick = () => {
    const t = vid.currentTime;
    if (t < lastT - 0.5) {            // looped or seeked back
      next = steps.findIndex((s) => s.t > t + 0.05);
      if (next < 0) next = steps.length;
    }
    lastT = t;
    if (enabled && frozen < 0 && !vid.paused && next < steps.length && t >= steps[next].t) freeze(next);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  vid.addEventListener("play", () => { if (frozen >= 0) unfreeze(); });
  vid.addEventListener("seeked", () => {
    if (frozen >= 0) return;
    const t = vid.currentTime;
    next = steps.findIndex((s) => s.t > t + 0.05);
    if (next < 0) next = steps.length;
    lastT = t;
  });
  vid.addEventListener("ended", () => { next = 0; idle(); });

  $(".annot-next").addEventListener("click", resume);
  $(".annot-toggle").addEventListener("click", (e) => {
    enabled = !enabled;
    e.currentTarget.textContent = `Annotations: ${enabled ? "on" : "off"}`;
    e.currentTarget.setAttribute("aria-pressed", String(enabled));
    if (!enabled && frozen >= 0) resume();
    idle();
  });

  // pause the countdown while the video is off screen
  frame._annot = {
    hidden: () => clearTimeout(timer),
    shown: () => { if (frozen >= 0) startTimer(); },
    isFrozen: () => frozen >= 0,
  };

  idle();
}

function playWhenVisible(frame, vid) {
  new IntersectionObserver(([e]) => {
    const a = frame._annot;
    if (e.isIntersecting) {
      if (a && a.isFrozen()) a.shown();
      else vid.play().catch(() => {});
    } else {
      if (a) a.hidden();
      if (!vid.paused) vid.pause();
    }
  }, { threshold: 0.5 }).observe(frame);
}

/* ---------- Lightbox ---------- */
const lightbox = document.getElementById("lightbox");
const lbContent = lightbox.querySelector(".lightbox__content");
const closeLightbox = () => { lightbox.hidden = true; lbContent.innerHTML = ""; };

document.querySelectorAll(".frame[data-zoom]").forEach((frame) => {
  frame.addEventListener("click", () => {
    const clone = frame.cloneNode(true);
    clone.removeAttribute("data-zoom");
    lbContent.appendChild(clone);
    lightbox.hidden = false;
  });
});
lightbox.addEventListener("click", (e) => {
  if (e.target === lightbox || e.target.closest(".lightbox__close")) closeLightbox();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeLightbox(); });

/* ---------- Reveal on scroll + active nav ---------- */
const revealObs = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); revealObs.unobserve(e.target); } });
}, { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach((el) => revealObs.observe(el));

const navLinks = [...document.querySelectorAll(".nav__links a")];
const navObs = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    navLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${e.target.id}`));
  });
}, { rootMargin: "-45% 0px -50% 0px" });
document.querySelectorAll("section[id]").forEach((s) => navObs.observe(s));

/* ---------- "View original" buttons → lightbox ---------- */
document.querySelectorAll("[data-open]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const fig = document.createElement("figure");
    fig.className = "frame frame--contain has-img lightbox__img";
    const img = new Image();
    img.src = btn.dataset.open;
    img.alt = btn.textContent;
    fig.appendChild(img);
    lbContent.appendChild(fig);
    lightbox.hidden = false;
  });
});

/* ---------- Tracking simulation ----------
   Top-down view that follows the rules of our firmware (Sheet 06):
   - three PIRs, each covering one 60° region and mapped to one preset
     servo angle (Sensor 1 → 0°, Sensor 2 → 120°, Sensor 3 → 60°)
   - a PIR only fires while the person is MOVING and stays HIGH briefly
   - the first sensor to fire "owns" the servo; when its motion stops,
     control hands off to the first other active sensor, in code order
   - servo speed is the MG996R's ~0.13 s per 60° */
(() => {
  const canvas = document.getElementById("trackSim");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;

  const SENSORS = [                      // same order and angles as the firmware
    { name: "Sensor 1", angle: 0 },
    { name: "Sensor 2", angle: 120 },
    { name: "Sensor 3", angle: 60 },
  ];
  const OFFSET = 30;                     // servo 0° drawn at 30° so 0/60/120 sit centered in the room
  const HALF_ZONE = 30;                  // each PIR covers ±30° around its preset
  const PIR_HOLD = 0.9;                  // seconds a PIR stays HIGH after motion
  const SERVO_SPEED = 60 / 0.13;         // MG996R: ~0.13 s per 60°
  const CAM_FOV = 50;
  const RANGE = 300;

  const cam = { x: W / 2, y: H - 22 };
  const hold = SENSORS.map(() => 0);
  const active = SENSORS.map(() => false);
  let owner = -1, servo = 0, target = 0;
  let person = { x: W / 2, y: 120 }, prev = { ...person };
  let mouse = null, t = 0, last = performance.now();

  const elPir = document.getElementById("pirState");
  const elServo = document.getElementById("servoAngle");
  const elOwner = document.getElementById("owner");

  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  };
  canvas.addEventListener("pointermove", (e) => { mouse = toCanvas(e); });
  canvas.addEventListener("pointerleave", () => { mouse = null; });

  const rad = (d) => (d * Math.PI) / 180;
  const angleOf = (p) => (Math.atan2(cam.y - p.y, p.x - cam.x) * 180) / Math.PI;
  const arc = (r, a0, a1) => { ctx.beginPath(); ctx.moveTo(cam.x, cam.y); ctx.arc(cam.x, cam.y, r, -rad(a1), -rad(a0)); ctx.closePath(); };
  const centerOf = (s) => s.angle + OFFSET;

  function step(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now; t += dt;

    prev = { ...person };
    if (mouse) person = mouse;
    else if ((t % 9) < 6.5) {
      const k = t * 0.55;
      person = { x: W / 2 + Math.sin(k) * 200, y: 150 + Math.sin(k * 1.7) * 60 };
    }
    const speed = Math.hypot(person.x - prev.x, person.y - prev.y) / (dt || 1 / 60);
    const pAng = angleOf(person);
    const pDist = Math.hypot(person.x - cam.x, person.y - cam.y);

    // read PIRs and run the firmware's loop() logic
    SENSORS.forEach((s, i) => {
      const inZone = Math.abs(pAng - centerOf(s)) < HALF_ZONE && pDist < RANGE;
      hold[i] = inZone && speed > 20 ? PIR_HOLD : Math.max(0, hold[i] - dt);
      const motion = hold[i] > 0;
      if (motion && !active[i]) {
        active[i] = true;
        if (owner === -1) { owner = i; target = s.angle; }
      } else if (!motion && active[i]) {
        active[i] = false;
        if (owner === i) {
          owner = -1;
          const j = active.findIndex(Boolean);
          if (j >= 0) { owner = j; target = SENSORS[j].angle; }
        }
      }
    });

    const diff = target - servo;
    servo += Math.sign(diff) * Math.min(Math.abs(diff), SERVO_SPEED * dt);

    draw(pAng, pDist);
    elPir.textContent = hold.map((h) => (h > 0 ? "1" : "0")).join(" ");
    elServo.textContent = `${servo.toFixed(0)}°`;
    elOwner.textContent = owner === -1 ? "—" : SENSORS[owner].name;
    requestAnimationFrame(step);
  }

  function draw(pAng, pDist) {
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(127,216,255,0.12)";
    ctx.lineWidth = 1;
    for (let r = 75; r <= RANGE; r += 75) { ctx.beginPath(); ctx.arc(cam.x, cam.y, r, Math.PI, 0); ctx.stroke(); }

    // PIR regions
    SENSORS.forEach((s, i) => {
      const c = centerOf(s);
      arc(RANGE, c - HALF_ZONE, c + HALF_ZONE);
      ctx.fillStyle = hold[i] > 0 ? `rgba(255,209,102,${0.1 + 0.22 * (hold[i] / PIR_HOLD)})` : "rgba(127,216,255,0.03)";
      ctx.fill();
      ctx.strokeStyle = "rgba(127,216,255,0.35)";
      ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
      const a = rad(c);
      const lx = cam.x + Math.cos(a) * RANGE * 0.82, ly = cam.y - Math.sin(a) * RANGE * 0.82;
      ctx.textAlign = "center";
      ctx.fillStyle = i === owner ? "#ffd166" : hold[i] > 0 ? "#ffd166" : "#7f9fbd";
      ctx.font = "12px 'IBM Plex Mono', monospace";
      ctx.fillText(i === owner ? `${s.name} ★` : s.name, lx, ly);
      ctx.font = "10px 'IBM Plex Mono', monospace";
      ctx.fillText(`servo ${s.angle}°`, lx, ly + 14);

      // preset tick
      ctx.beginPath();
      ctx.moveTo(cam.x + Math.cos(a) * 34, cam.y - Math.sin(a) * 34);
      ctx.lineTo(cam.x + Math.cos(a) * 46, cam.y - Math.sin(a) * 46);
      ctx.strokeStyle = i === owner ? "#ffd166" : "rgba(127,216,255,0.6)";
      ctx.lineWidth = 3; ctx.stroke(); ctx.lineWidth = 1;
    });

    // camera FOV cone
    const view = servo + OFFSET;
    const inFov = Math.abs(pAng - view) <= CAM_FOV / 2 && pDist < RANGE + 40;
    const grad = ctx.createRadialGradient(cam.x, cam.y, 0, cam.x, cam.y, RANGE);
    grad.addColorStop(0, inFov ? "rgba(110,242,176,0.45)" : "rgba(127,216,255,0.4)");
    grad.addColorStop(1, "rgba(127,216,255,0)");
    arc(RANGE, view - CAM_FOV / 2, view + CAM_FOV / 2);
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = "#7fd8ff"; ctx.beginPath();
    ctx.moveTo(cam.x, cam.y); ctx.lineTo(cam.x + Math.cos(rad(view)) * RANGE, cam.y - Math.sin(rad(view)) * RANGE);
    ctx.setLineDash([2, 6]); ctx.stroke(); ctx.setLineDash([]);

    // camera body
    ctx.save();
    ctx.translate(cam.x, cam.y);
    ctx.rotate(-rad(view) + Math.PI / 2);
    ctx.fillStyle = "#0b2545"; ctx.strokeStyle = "#7fd8ff"; ctx.lineWidth = 2;
    ctx.fillRect(-14, -10, 28, 20); ctx.strokeRect(-14, -10, 28, 20);
    ctx.fillStyle = "#7fd8ff"; ctx.fillRect(-5, -16, 10, 6);
    ctx.restore();

    // person
    ctx.beginPath(); ctx.arc(person.x, person.y, 9, 0, Math.PI * 2);
    ctx.fillStyle = inFov ? "#6ef2b0" : "#ff7a7a"; ctx.fill();
    ctx.beginPath(); ctx.arc(person.x, person.y, 15, 0, Math.PI * 2);
    ctx.strokeStyle = inFov ? "rgba(110,242,176,0.5)" : "rgba(255,122,122,0.5)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = inFov ? "#6ef2b0" : "#ff7a7a";
    ctx.font = "11px 'IBM Plex Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText(inFov ? "IN FRAME" : "OUT OF FRAME", 12, 20);
  }

  requestAnimationFrame(step);
})();

/* ---------- Light syntax highlighting for the firmware code blocks ---------- */
document.querySelectorAll("pre.code code").forEach((el) => {
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const KW = /\b(const|int|float|bool|void|struct|unsigned|long|for|if|else|return|break|true|false|size_t|uint8_t|char)\b/;
  const re = /(\/\/.*$)|("(?:[^"\\]|\\.)*")|(#include)|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_]\w*)\b/gm;
  const src = el.textContent;
  let out = "", last = 0, m;
  while ((m = re.exec(src))) {
    out += esc(src.slice(last, m.index));
    const [tok, com, str, inc, num, word] = m;
    if (com) out += `<span class="c-com">${esc(tok)}</span>`;
    else if (str) out += `<span class="c-str">${esc(tok)}</span>`;
    else if (inc) out += `<span class="c-kw">${esc(tok)}</span>`;
    else if (num) out += `<span class="c-num">${tok}</span>`;
    else if (KW.test(word)) out += `<span class="c-kw">${tok}</span>`;
    else if (src[re.lastIndex] === "(") out += `<span class="c-fn">${tok}</span>`;
    else out += tok;
    last = re.lastIndex;
  }
  el.innerHTML = out + esc(src.slice(last));
});
