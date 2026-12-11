/* ================================================================
   Camera Tracker site — vanilla JS, no dependencies
   ================================================================ */

/* ---------- Image frames ----------
   Every <figure class="frame" data-img="images/xyz.jpg"> shows a labeled
   placeholder. If that file exists in /images, it is swapped in automatically.
   So to add a photo: just save it with the filename shown on the placeholder. */
document.querySelectorAll(".frame[data-img]").forEach((frame) => {
  ["tl", "tr", "bl", "br"].forEach((c) => {
    const s = document.createElement("span");
    s.className = `corner ${c}`;
    frame.appendChild(s);
  });

  const src = frame.dataset.img;
  const ph = document.createElement("div");
  ph.className = "ph";
  ph.textContent = `[ IMG: ${src.split("/").pop()} ]`;
  frame.prepend(ph);

  const img = new Image();
  img.alt = frame.querySelector("figcaption")?.textContent ?? "";
  img.onload = () => {
    ph.remove();
    frame.prepend(img);
    frame.classList.add("has-img");
  };
  img.src = src;
});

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

/* ---------- Tracking simulation ----------
   Top-down view. N PIR sensors each cover an angular slice. A PIR only fires
   while the person is MOVING, and holds HIGH for a short time afterward
   (just like real PIRs). The servo steps toward the center of the active
   zone(s) at a limited speed. */
(() => {
  const canvas = document.getElementById("trackSim");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const W = canvas.width, H = canvas.height;

  // ---- tweak these to match your real build ----
  const PIR_COUNT = 3;        // number of PIR sensors
  const SWEEP_MIN = 20;       // degrees covered by the PIR array
  const SWEEP_MAX = 160;
  const PIR_HOLD = 0.9;       // seconds a PIR stays HIGH after motion
  const SERVO_SPEED = 110;    // degrees / second
  const CAM_FOV = 50;         // camera field of view in degrees
  const RANGE = 300;          // detection range in px
  // ----------------------------------------------

  const cam = { x: W / 2, y: H - 22 };
  const zoneW = (SWEEP_MAX - SWEEP_MIN) / PIR_COUNT;
  const pir = new Array(PIR_COUNT).fill(0);   // remaining hold time
  let servo = 90, target = 90;
  let person = { x: W / 2, y: 120 }, prev = { ...person };
  let mouse = null, t = 0, last = performance.now();

  const elPir = document.getElementById("pirState");
  const elServo = document.getElementById("servoAngle");
  const elTarget = document.getElementById("targetAngle");

  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) };
  };
  canvas.addEventListener("pointermove", (e) => { mouse = toCanvas(e); });
  canvas.addEventListener("pointerleave", () => { mouse = null; });

  const rad = (d) => (d * Math.PI) / 180;
  const angleOf = (p) => (Math.atan2(cam.y - p.y, p.x - cam.x) * 180) / Math.PI;
  // canvas arc angles: our 0° = right, 90° = up  →  canvas angle = -deg
  const arc = (r, a0, a1) => { ctx.beginPath(); ctx.moveTo(cam.x, cam.y); ctx.arc(cam.x, cam.y, r, -rad(a1), -rad(a0)); ctx.closePath(); };

  function step(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now; t += dt;

    // person: follow cursor, otherwise wander (with pauses to show PIR limits)
    prev = { ...person };
    if (mouse) {
      person = mouse;
    } else {
      const walking = (t % 9) < 6.5;
      if (walking) {
        const k = t * 0.55;
        person = { x: W / 2 + Math.sin(k) * 200, y: 150 + Math.sin(k * 1.7) * 60 };
      }
    }
    const speed = Math.hypot(person.x - prev.x, person.y - prev.y) / (dt || 1 / 60);
    const pAng = angleOf(person);
    const pDist = Math.hypot(person.x - cam.x, person.y - cam.y);

    // PIRs
    for (let i = 0; i < PIR_COUNT; i++) {
      const a0 = SWEEP_MIN + i * zoneW, a1 = a0 + zoneW;
      const inZone = pAng >= a0 && pAng < a1 && pDist < RANGE;
      if (inZone && speed > 20) pir[i] = PIR_HOLD;
      else pir[i] = Math.max(0, pir[i] - dt);
    }
    const active = pir.map((h, i) => (h > 0 ? i : -1)).filter((i) => i >= 0);
    if (active.length) {
      // zones are numbered right→left, so zone i center angle:
      target = active.reduce((s, i) => s + SWEEP_MIN + zoneW * (i + 0.5), 0) / active.length;
    }
    const diff = target - servo;
    servo += Math.sign(diff) * Math.min(Math.abs(diff), SERVO_SPEED * dt);

    draw(pAng, pDist);
    elPir.textContent = [...pir].reverse().map((h) => (h > 0 ? "1" : "0")).join(" ");
    elServo.textContent = `${servo.toFixed(0)}°`;
    elTarget.textContent = `${target.toFixed(0)}°`;
    requestAnimationFrame(step);
  }

  function draw(pAng, pDist) {
    ctx.clearRect(0, 0, W, H);

    // range rings
    ctx.strokeStyle = "rgba(127,216,255,0.12)";
    ctx.lineWidth = 1;
    for (let r = 75; r <= RANGE; r += 75) {
      ctx.beginPath(); ctx.arc(cam.x, cam.y, r, Math.PI, 0); ctx.stroke();
    }

    // PIR zones
    for (let i = 0; i < PIR_COUNT; i++) {
      const a0 = SWEEP_MIN + i * zoneW, a1 = a0 + zoneW;
      arc(RANGE, a0, a1);
      ctx.fillStyle = pir[i] > 0 ? `rgba(255,209,102,${0.1 + 0.22 * (pir[i] / PIR_HOLD)})` : "rgba(127,216,255,0.03)";
      ctx.fill();
      ctx.strokeStyle = "rgba(127,216,255,0.35)";
      ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
      const mid = rad(a0 + zoneW / 2);
      ctx.fillStyle = pir[i] > 0 ? "#ffd166" : "#7f9fbd";
      ctx.font = "12px 'IBM Plex Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(`PIR ${PIR_COUNT - i}`, cam.x + Math.cos(mid) * (RANGE + 0) * 0.86, cam.y - Math.sin(mid) * RANGE * 0.86);
    }

    // camera FOV cone
    const inFov = Math.abs(pAng - servo) <= CAM_FOV / 2 && pDist < RANGE + 40;
    const grad = ctx.createRadialGradient(cam.x, cam.y, 0, cam.x, cam.y, RANGE);
    grad.addColorStop(0, inFov ? "rgba(110,242,176,0.45)" : "rgba(127,216,255,0.4)");
    grad.addColorStop(1, "rgba(127,216,255,0)");
    arc(RANGE, servo - CAM_FOV / 2, servo + CAM_FOV / 2);
    ctx.fillStyle = grad; ctx.fill();
    ctx.strokeStyle = "#7fd8ff"; ctx.beginPath();
    ctx.moveTo(cam.x, cam.y); ctx.lineTo(cam.x + Math.cos(rad(servo)) * RANGE, cam.y - Math.sin(rad(servo)) * RANGE);
    ctx.setLineDash([2, 6]); ctx.stroke(); ctx.setLineDash([]);

    // camera body
    ctx.save();
    ctx.translate(cam.x, cam.y);
    ctx.rotate(-rad(servo) + Math.PI / 2);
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
