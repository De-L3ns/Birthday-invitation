(() => {
  "use strict";

  const HITS_TO_OPEN = 5;
  const stage = document.querySelector(".playground");
  const landing = document.querySelector("#landing");
  const hanger = document.querySelector("#hanger");
  const swing = document.querySelector("#swing");
  const pinata = document.querySelector("#pinata");
  const pinataImage = document.querySelector("#pinata-image");
  const pinataOrigin = document.querySelector("#pinata-origin");
  const rope = document.querySelector(".rope");
  const burst = document.querySelector("#burst");
  const celebration = document.querySelector("#celebration");
  const angels = [...document.querySelectorAll(".angel")];
  const parchment = document.querySelector("#parchment");
  const progress = document.querySelector("#hit-progress");
  const status = document.querySelector("#live-status");
  const note = document.querySelector("#revealed-note");
  const replay = document.querySelector("#replay");
  const conveyor = document.querySelector("#conveyor");
  const conveyorItems = document.querySelector("#conveyor-items");
  const conveyorToggle = document.querySelector("#conveyor-toggle");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SNACK_CROPS = [
    [52, 29, 231, 278], [317, 60, 304, 223], [679, 27, 264, 278], [937, 74, 300, 201],
    [15, 344, 279, 268], [327, 357, 288, 228], [639, 346, 288, 268], [946, 346, 298, 257],
    [30, 636, 255, 302], [338, 672, 264, 249], [662, 633, 227, 310], [956, 659, 275, 262],
    [8, 979, 295, 250], [325, 977, 280, 250], [626, 937, 307, 288], [945, 990, 299, 218],
  ];
  const actors = new Set();
  const timers = new Set();
  const images = new Map();
  let phase = "closed";
  let hits = 0;
  let angle = .025;
  let velocity = 0;
  let lastFrame = 0;
  let frameId = 0;
  let cycle = 0;
  let returnFocus = false;
  let conveyorPaused = reducedMotion.matches;

  // Decode everything that must emerge before starting the reveal.
  const assetsReady = Promise.all([
    "snacks.png", "flesjes.png", "engel-aline-cutout.png", "engel-emma-cutout.png",
  ].map(async file => {
    const image = new Image();
    image.src = `./assets/images/${file}`;
    images.set(file, image);
    try { await image.decode(); } catch { /* The remaining assets and invitation still work. */ }
  }));
  void assetsReady.then(buildConveyor);
  updateConveyor();
  conveyorToggle.addEventListener("click", () => {
    conveyorPaused = !conveyorPaused;
    updateConveyor();
  });

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - (1 - t) ** 3;

  function bezier(a, b, c, d, t) {
    const s = 1 - t;
    return {
      x: s ** 3 * a.x + 3 * s * s * t * b.x + 3 * s * t * t * c.x + t ** 3 * d.x,
      y: s ** 3 * a.y + 3 * s * s * t * b.y + 3 * s * t * t * c.y + t ** 3 * d.y,
    };
  }

  function scheduleFrame() {
    if (!frameId) frameId = requestAnimationFrame(tick);
  }

  // A single clock controls the pendulum and all flying objects. Clicks add momentum,
  // rather than cancelling an animation and jumping back to its first keyframe.
  function tick(time) {
    frameId = 0;
    const dt = lastFrame ? Math.min((time - lastFrame) / 1000, .032) : 1 / 60;
    lastFrame = time;
    if (phase === "closed" || phase === "charging") {
      const idle = reducedMotion.matches ? 0 : Math.sin(time / 1200) * .022;
      velocity += (-10 * (angle - idle) - 1.5 * velocity) * dt;
      angle += velocity * dt;
      swing.style.transform = `rotate(${angle * 180 / Math.PI}deg)`;
    }
    for (const actor of [...actors]) {
      if (time < actor.start) continue;
      const p = clamp((time - actor.start) / actor.duration, 0, 1);
      actor.draw(p);
      if (p === 1) {
        actors.delete(actor);
        actor.finish?.();
      }
    }
    if (actors.size || phase === "closed" || phase === "charging") scheduleFrame();
  }

  function fly(duration, draw, finish, delay = 0) {
    actors.add({ start: performance.now() + delay, duration, draw, finish });
    scheduleFrame();
  }

  function later(callback, delay) {
    const timer = setTimeout(() => { timers.delete(timer); callback(); }, delay);
    timers.add(timer);
  }

  function particle(className, width, height, tag = "span", parent = burst) {
    const element = document.createElement(tag);
    element.className = `burst-piece ${className}`;
    element.style.width = `${width}px`;
    element.style.height = `${height}px`;
    parent.append(element);
    return { element, width, height };
  }

  function place(item, point, scale = 1, rotation = 0) {
    item.element.style.transform = `translate3d(${point.x - item.width / 2}px, ${point.y - item.height / 2}px, 0) rotate(${rotation}deg) scale(${scale})`;
  }

  function sprite(file, crop, height, parent = burst) {
    const [x, y, cropWidth, cropHeight] = crop;
    const sheet = images.get(file);
    const width = height * cropWidth / cropHeight;
    const item = particle("sprite", width, height, "span", parent);
    const image = document.createElement("img");
    image.src = sheet.src;
    image.alt = "";
    image.draggable = false;
    const sheetWidth = sheet.naturalWidth || 1254;
    const sheetHeight = sheet.naturalHeight || 1254;
    Object.assign(image.style, {
      width: `${sheetWidth / cropWidth * 100}%`,
      height: `${sheetHeight / cropHeight * 100}%`,
      left: `${-x / cropWidth * 100}%`,
      top: `${-y / cropHeight * 100}%`,
    });
    item.element.append(image);
    return item;
  }

  function updateConveyor() {
    conveyor.classList.toggle("is-paused", conveyorPaused);
    conveyorToggle.setAttribute("aria-pressed", String(conveyorPaused));
    conveyorToggle.textContent = conveyorPaused ? "Band laten lopen" : "Band pauzeren";
  }

  function buildConveyor() {
    const menu = [
      ["snacks.png", SNACK_CROPS[12], 64],
      ["flesjes.png", [538, 418, 185, 418], 91],
      ["snacks.png", SNACK_CROPS[4], 68],
      ["flesjes.png", [145, 0, 185, 418], 91],
      ["snacks.png", SNACK_CROPS[14], 65],
      ["snacks.png", SNACK_CROPS[3], 51],
      ["flesjes.png", [930, 836, 185, 418], 98],
      ["snacks.png", SNACK_CROPS[13], 65],
      ["snacks.png", SNACK_CROPS[7], 68],
      ["flesjes.png", [930, 418, 185, 418], 91],
      ["snacks.png", SNACK_CROPS[15], 56],
      ["snacks.png", SNACK_CROPS[2], 78],
    ];
    // Two identical groups make the transition at -50% seamless.
    for (let copy = 0; copy < 2; copy++) {
      const group = document.createElement("div");
      group.className = "conveyor-group";
      for (const [file, crop, height] of menu) {
        const slot = document.createElement("span");
        slot.className = "conveyor-item";
        sprite(file, crop, height, slot);
        group.append(slot);
      }
      conveyorItems.append(group);
    }
  }

  function releaseTreats(origin, bounds) {
    const treats = [];
    for (const crop of SNACK_CROPS) treats.push({ file: "snacks.png", crop });
    // Bottles occupy only the narrow middle of their cells. Tight crops make
    // individual bottles readable instead of animating mostly transparent space.
    for (let row = 0; row < 3; row++) {
      for (const x of [145, 538, 930]) {
        treats.push({ file: "flesjes.png", crop: [x, row * 418, 185, 418] });
      }
    }
    // Alternate launch lanes across the screen, keeping food visible on a phone.
    const lanes = Array.from({ length: treats.length }, (_, i) => i);
    for (let i = lanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lanes[i], lanes[j]] = [lanes[j], lanes[i]];
    }
    treats.forEach((treat, i) => {
      const isBottle = treat.file === "flesjes.png";
      const height = (bounds.width < 600 ? (isBottle ? 86 : 56) : (isBottle ? 115 : 76)) + i % 3 * 5;
      const item = sprite(treat.file, treat.crop, height);
      const margin = item.width / 2 + 12;
      const laneX = lerp(margin, bounds.width - margin, (lanes[i] + .5) / treats.length);
      const lift = Math.min(210, Math.max(100, origin.y - 100));
      const a = { x: origin.x + i % 3 * 3 - 3, y: origin.y };
      const b = { x: lerp(origin.x, laneX, .7), y: origin.y - lift * 1.9 };
      const c = { x: laneX, y: origin.y - lift * 1.2 };
      const d = { x: laneX, y: bounds.height + height };
      const rotation = (lanes[i] % 2 ? 1 : -1) * (isBottle ? 115 : 250);
      fly(2800 + i % 4 * 160, p => {
        place(item, bezier(a, b, c, d, p), lerp(.28, 1, Math.min(1, p / .1)), rotation * p);
        item.element.style.opacity = String(Math.min(1, p / .035, (1 - p) / .12));
      }, () => item.element.remove(), 35 + i * 24);
    });
    const colors = ["#a5443e", "#bfa36b", "#617456", "#e5c992"];
    for (let i = 0; i < 28; i++) {
      const item = particle("confetti", 5, 9);
      item.element.style.backgroundColor = colors[i % colors.length];
      const endX = bounds.width * (.04 + .92 * i / 27);
      fly(3000 + i % 5 * 130, p => {
        const point = bezier(origin, { x: endX, y: origin.y - 240 }, { x: endX, y: origin.y - 80 }, { x: endX, y: bounds.height + 30 }, p);
        place(item, point, 1, p * (i % 2 ? 550 : -550));
        item.element.style.opacity = String(Math.min(1, p * 20, (1 - p) * 5));
      }, () => item.element.remove(), i * 12);
    }
  }

  function splitPinata(bounds) {
    const rect = pinataImage.getBoundingClientRect();
    const size = pinata.offsetWidth;
    const center = { x: rect.left - bounds.left + rect.width / 2, y: rect.top - bounds.top + rect.height / 2 };
    const polygons = [
      "polygon(0 0, 55% 0, 47% 22%, 58% 40%, 42% 60%, 50% 100%, 0 100%)",
      "polygon(55% 0, 100% 0, 100% 100%, 50% 100%, 42% 60%, 58% 40%, 47% 22%)",
    ];
    polygons.forEach((polygon, i) => {
      const item = particle("pinata-shard", size, size);
      item.element.style.clipPath = polygon;
      const direction = i === 0 ? -1 : 1;
      const startAngle = angle * 180 / Math.PI;
      fly(1450, p => {
        const point = { x: center.x + direction * 125 * easeOut(p), y: center.y - Math.sin(p * Math.PI) * 55 + p * p * bounds.height };
        place(item, point, 1 - p * .15, startAngle + direction * p * 65);
        item.element.style.opacity = String(Math.min(1, (1 - p) * 2.5));
      }, () => item.element.remove());
    });
  }

  function releaseAngels(origin, bounds) {
    let landed = 0;
    angels.forEach((angel, i) => {
      // Animate a separate image in the SAME stage coordinate system as the food.
      // Swap it for the banner image only at the identical final position and size.
      const rect = angel.getBoundingClientRect();
      const target = { x: rect.left - bounds.left + rect.width / 2, y: rect.top - bounds.top + rect.height / 2 };
      const item = particle("flying-angel", angel.offsetWidth, angel.offsetHeight, "img");
      item.element.src = angel.currentSrc || angel.src;
      item.element.alt = "";
      const direction = i === 0 ? -1 : 1;
      const outerX = i === 0 ? Math.max(bounds.width * .1, target.x - 45) : Math.min(bounds.width * .9, target.x + 45);
      const apex = { x: outerX, y: Math.max(95, Math.min(origin.y, target.y) - 130) };
      fly(2500 + i * 150, p => {
        let point;
        if (p < .58) {
          point = bezier(origin, { x: origin.x + direction * bounds.width * .2, y: origin.y + 12 }, { x: outerX, y: apex.y + 60 }, apex, p / .58);
        } else {
          point = bezier(apex, { x: outerX, y: apex.y - 35 }, { x: target.x - direction * 22, y: target.y - 60 }, target, (p - .58) / .42);
        }
        place(item, point, lerp(.15, 1, easeOut(p)), direction * (9 + Math.sin(p * Math.PI) * 14));
        item.element.style.opacity = String(Math.min(1, p / .06));
      }, () => {
        angel.style.opacity = "1";
        item.element.remove();
        landed += 1;
        if (landed === angels.length) unrollBanner();
      }, 180 + i * 140);
    });
  }

  function unrollBanner() {
    celebration.setAttribute("aria-hidden", "false");
    fly(900, p => {
      parchment.style.opacity = String(Math.min(1, p * 5));
      parchment.style.transform = `scaleX(${lerp(.03, 1, easeOut(p))}) scaleY(${lerp(.86, 1, easeOut(p))})`;
    }, () => {
      phase = "open";
      landing.classList.replace("is-opening", "is-open");
      note.hidden = false;
      fly(450, p => {
        note.style.opacity = String(p);
        note.style.transform = `translateY(${(1 - easeOut(p)) * 12}px)`;
      });
      status.textContent = "De piñata is open! Welkom om 18:30 bij Emma thuis. De uitnodiging staat onder de banner.";
      if (returnFocus) replay.focus({ preventScroll: true });
    });
  }

  function beginBurst() {
    const bounds = stage.getBoundingClientRect();
    const originRect = pinataOrigin.getBoundingClientRect();
    const origin = { x: originRect.left - bounds.left, y: originRect.top - bounds.top };
    phase = "burst";
    landing.classList.remove("is-charging");
    landing.classList.add("is-opening");
    splitPinata(bounds);
    pinata.style.visibility = "hidden";
    pinata.setAttribute("aria-label", "De piñata is open.");
    releaseTreats(origin, bounds);
    releaseAngels(origin, bounds);
    fly(500, p => { rope.style.opacity = String(1 - p); }, () => { hanger.style.visibility = "hidden"; });
  }

  pinata.addEventListener("click", event => {
    if (phase !== "closed") return;
    hits += 1;
    progress.value = hits;
    const rect = pinataImage.getBoundingClientRect();
    const side = event.detail && Math.abs(event.clientX - rect.left - rect.width / 2) > 15
      ? (event.clientX > rect.left + rect.width / 2 ? -1 : 1)
      : (Math.sign(velocity) || (hits % 2 ? -1 : 1));
    const limit = stage.clientWidth < 600 ? .28 : .38;
    const maximumSpeed = Math.sqrt(10 * Math.max(.004, limit * limit - angle * angle));
    velocity = clamp(velocity + side * (1.05 + hits * .08), -maximumSpeed, maximumSpeed);
    scheduleFrame();
    const remaining = HITS_TO_OPEN - hits;
    if (remaining === 0) {
      phase = "charging";
      returnFocus = document.activeElement === pinata;
      pinata.disabled = true;
      landing.classList.add("is-charging");
      const version = cycle;
      const anticipation = new Promise(resolve => later(resolve, 420));
      void Promise.all([assetsReady, anticipation]).then(() => {
        if (cycle === version && phase === "charging") beginBurst();
      });
    } else {
      pinata.setAttribute("aria-label", `Geef de piñata een tik. Nog ${remaining} ${remaining === 1 ? "tikje" : "tikjes"} tot het feest.`);
      status.textContent = `Nog ${remaining} ${remaining === 1 ? "tikje" : "tikjes"}.`;
    }
  });

  replay.addEventListener("click", () => {
    cycle += 1;
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    actors.clear();
    burst.replaceChildren();
    phase = "closed";
    hits = 0;
    angle = 0;
    velocity = 0;
    lastFrame = 0;
    landing.classList.remove("is-charging", "is-opening", "is-open");
    pinata.disabled = false;
    pinata.style.visibility = "";
    pinata.setAttribute("aria-label", "Geef de piñata een tik. Nog 5 tikjes tot het feest.");
    hanger.style.visibility = "";
    rope.style.opacity = "";
    swing.style.transform = "rotate(0deg)";
    angels.forEach(angel => { angel.style.opacity = ""; });
    parchment.style.opacity = "";
    parchment.style.transform = "";
    celebration.setAttribute("aria-hidden", "true");
    note.hidden = true;
    note.style.opacity = "";
    note.style.transform = "";
    progress.value = 0;
    status.textContent = "De piñata hangt weer klaar. Nog 5 tikjes.";
    pinata.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    scheduleFrame();
  });

  scheduleFrame();
})();
