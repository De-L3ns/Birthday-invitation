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
  const invitationTitle = document.querySelector("#invitation-title");
  const conveyorItems = document.querySelector("#conveyor-items");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const SNACK_CROPS = [
    [52, 29, 231, 278], [317, 60, 304, 223], [679, 27, 264, 278], [937, 74, 300, 201],
    [15, 344, 279, 268], [327, 357, 288, 228], [639, 346, 288, 268], [946, 346, 298, 257],
    [30, 636, 255, 302], [338, 672, 264, 249], [662, 633, 227, 310], [956, 659, 275, 262],
    [8, 979, 295, 250], [325, 977, 280, 250], [626, 937, 307, 288], [945, 990, 299, 218],
  ];
  const actors = new Set();
  const images = new Map();
  let phase = "closed";
  let hits = 0;
  let angle = .025;
  let velocity = 0;
  let lastFrame = 0;
  let frameId = 0;
  let returnFocus = false;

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
      const apex = { x: outerX, y: Math.max(item.height / 2 + 16, Math.min(origin.y, target.y) - 130) };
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
      if (returnFocus) invitationTitle.focus({ preventScroll: true });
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
      const anticipation = new Promise(resolve => setTimeout(resolve, 420));
      void Promise.all([assetsReady, anticipation]).then(() => {
        if (phase === "charging") beginBurst();
      });
    } else {
      pinata.setAttribute("aria-label", `Geef de piñata een tik. Nog ${remaining} ${remaining === 1 ? "tikje" : "tikjes"} tot het feest.`);
      status.textContent = `Nog ${remaining} ${remaining === 1 ? "tikje" : "tikjes"}.`;
    }
  });

  scheduleFrame();
})();

(() => {
  "use strict";

  const carousel = document.querySelector(".video-carousel");
  const track = document.querySelector("#carousel-track");
  const slides = [...document.querySelectorAll(".carousel-slide")];
  const players = slides.map(slide => slide.querySelector("iframe"));
  const previous = document.querySelector("#carousel-prev");
  const next = document.querySelector("#carousel-next");
  const status = document.querySelector("#carousel-status");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const loadTimers = new Map();
  const loaders = players.map(createLoader);
  let active = 0;
  let entered = false;
  let scrollTimer;

  function createLoader(player, index) {
    const panel = document.createElement("div");
    panel.className = "video-loading";
    const portraits = document.createElement("div");
    portraits.className = "loading-angels";
    portraits.setAttribute("aria-hidden", "true");
    for (const name of ["aline", "emma"]) {
      const portrait = document.createElement("span");
      portrait.className = "loading-angel";
      for (const layer of ["angel-outline", "angel-fill"]) {
        const image = document.createElement("img");
        image.className = layer;
        image.src = `./assets/images/engel-${name}-cutout.png`;
        image.alt = "";
        image.draggable = false;
        portrait.append(image);
      }
      portraits.append(portrait);
    }
    const message = document.createElement("p");
    message.className = "video-loading-message";
    message.setAttribute("role", "status");
    message.textContent = "TikTok-video wordt geladen…";
    const retry = document.createElement("button");
    retry.className = "video-retry";
    retry.type = "button";
    retry.textContent = "Opnieuw proberen";
    retry.hidden = true;
    retry.addEventListener("click", () => {
      delete player.dataset.loaded;
      player.removeAttribute("src");
      loadPlayer(index);
    });
    panel.append(portraits, message, retry);
    player.parentElement.append(panel);
    player.setAttribute("aria-busy", "true");
    player.addEventListener("load", () => {
      if (player.dataset.loaded && player.getAttribute("src") && ["loading", "slow"].includes(player.dataset.state)) {
        setPlayerState(index, "available");
      }
    });
    player.addEventListener("error", () => {
      if (player.dataset.loaded) setPlayerState(index, "error");
    });
    return { panel, message, retry };
  }

  function setPlayerState(index, state) {
    const player = players[index];
    const loader = loaders[index];
    const failed = state === "error" || state === "slow";
    player.dataset.state = state;
    player.setAttribute("aria-busy", String(state === "loading"));
    loader.panel.hidden = state === "ready" || state === "available";
    loader.panel.classList.toggle("is-error", failed);
    loader.retry.hidden = !failed;
    loader.message.textContent = failed
      ? `${state === "slow" ? "Het laden duurt langer." : "Deze video laadt niet."} Probeer opnieuw of bekijk de video op TikTok.`
      : "TikTok-video wordt geladen…";
    if (state !== "loading") {
      clearTimeout(loadTimers.get(index));
      loadTimers.delete(index);
    }
  }

  function loadPlayer(index) {
    const player = players[index];
    if (player.dataset.loaded) return;
    clearTimeout(loadTimers.get(index));
    player.dataset.loaded = "true";
    setPlayerState(index, "loading");
    player.src = player.dataset.src;
    loadTimers.set(index, setTimeout(() => setPlayerState(index, "slow"), 18000));
  }

  // Reveal the iframe when its document is available, even if TikTok never sends
  // onPlayerReady. Our loading overlay must not block TikTok's own play/login UI.
  window.addEventListener("message", event => {
    if (event.origin !== "https://www.tiktok.com" || !event.source) return;
    let data = event.data;
    if (typeof data === "string") {
      try { data = JSON.parse(data); } catch { return; }
    }
    if (!data || typeof data !== "object" || data["x-tiktok-player"] !== true) return;
    const index = players.findIndex(player => player.contentWindow === event.source);
    if (index < 0 || !players[index].dataset.loaded) return;
    if (data.type === "onPlayerReady" || (data.type === "onStateChange" && [0, 1, 2].includes(data.value))) {
      setPlayerState(index, "ready");
      if (index !== active) pausePlayer(index);
    } else if (data.type === "onPlayerError" || data.type === "onError") {
      if (data.value?.errorCode === 3002 || data.value === 3002) return;
      setPlayerState(index, "error");
    }
  });

  function pausePlayer(index) {
    const player = players[index];
    if (player.dataset.loaded) {
      player.contentWindow?.postMessage({ type: "pause", "x-tiktok-player": true }, "https://www.tiktok.com");
    }
  }

  function setActive(index) {
    if (index !== active) pausePlayer(active);
    active = index;
    slides.forEach((slide, i) => {
      slide.inert = i !== active;
      slide.setAttribute("aria-hidden", String(i !== active));
    });
    previous.disabled = active === 0;
    next.disabled = active === slides.length - 1;
    status.textContent = `Video ${active + 1} van ${slides.length}`;
    if (entered) loadPlayer(active);
  }

  function showSlide(index) {
    const target = Math.max(0, Math.min(slides.length - 1, index));
    entered = true;
    setActive(target);
    track.scrollTo({
      left: slides[target].offsetLeft - slides[0].offsetLeft,
      behavior: reducedMotion.matches ? "auto" : "smooth",
    });
  }

  previous.addEventListener("click", () => showSlide(active - 1));
  next.addEventListener("click", () => showSlide(active + 1));
  track.addEventListener("keydown", event => {
    if (event.target !== track) return;
    const targets = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: slides.length - 1 };
    if (!(event.key in targets)) return;
    event.preventDefault();
    showSlide(targets[event.key]);
  });
  track.addEventListener("scroll", () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      let nearest = 0;
      slides.forEach((slide, index) => {
        const distance = Math.abs(slide.offsetLeft - slides[0].offsetLeft - track.scrollLeft);
        const nearestDistance = Math.abs(slides[nearest].offsetLeft - slides[0].offsetLeft - track.scrollLeft);
        if (distance < nearestDistance) nearest = index;
      });
      setActive(nearest);
    }, 120);
  }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pausePlayer(active);
  });

  setActive(0);
  if ("IntersectionObserver" in window) {
    const observer = new window.IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      entered = true;
      loadPlayer(active);
      observer.disconnect();
    }, { rootMargin: "150px 0px" });
    observer.observe(carousel);
  } else {
    entered = true;
    loadPlayer(active);
  }
})();
