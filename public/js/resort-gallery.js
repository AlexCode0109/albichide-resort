const photos = [
  { file: "resort", label: "Resort grounds", alt: "Palm trees frame the infinity pool, hotel balconies and the sea beyond", width: 1881, height: 836 },
  { file: "reception", label: "Lobby check-in", alt: "Two staff members welcome a couple at the open-air reception desk", width: 1774, height: 887 },
  { file: "pool", label: "Poolside", alt: "A family plays with a yellow float while guests relax on the pool deck", width: 1860, height: 845 },
];
const slideInterval = 6000;
const number = value => String(value).padStart(2, "0");
const arrow = `<svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" fill="none" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>`;

export function renderResortGallery() {
  return `<div class="resort-gallery" data-resort-gallery role="region" aria-roledescription="carousel" aria-label="Resort photos">
    <div class="scene-photos" id="resort-gallery-photos">
      ${photos.map(({ file, alt, width, height }, i) => {
        const asset = `assets/guest-slides/${file}`;
        const heightBasedWidth = Math.ceil(width / height * 100);
        return `<picture>
          <source media="(max-width: 760px)" ${i ? "data-srcset" : "srcset"}="${asset}-portrait.jpg">
          <img ${i ? "data-src" : "src"}="${asset}-1280.jpg" ${i ? "data-srcset" : "srcset"}="${asset}-1280.jpg 1280w, ${asset}-wide.jpg ${width}w"
               sizes="max(100vw, ${heightBasedWidth}svh)" width="${width}" height="${height}" alt="${alt}"
               data-gallery-photo aria-hidden="${i !== 0}" fetchpriority="${i ? "low" : "high"}" decoding="async">
        </picture>`;
      }).join("")}
    </div>
    <div class="scene-controls">
      <span class="sr-only" data-gallery-caption aria-live="off" aria-atomic="true">${photos[0].label}</span>
      <span class="scene-index" aria-hidden="true"><span>01</span><i><span class="scene-progress"></span></i>${number(photos.length)}</span>
      <button type="button" data-step="-1" aria-controls="resort-gallery-photos" aria-label="Previous resort photo">${arrow}</button>
      <button type="button" data-step="1" aria-controls="resort-gallery-photos" aria-label="Next resort photo">${arrow}</button>
    </div>
  </div>`;
}

export function mountResortGallery(root, { photo = 0 } = {}) {
  const events = new AbortController();
  const options = { signal: events.signal };
  const images = [...root.querySelectorAll("[data-gallery-photo]")];
  const scene = root.closest(".arrival-scene");
  const controls = root.querySelector(".scene-controls");
  const caption = root.querySelector("[data-gallery-caption]");
  const counter = root.querySelector(".scene-index > span");
  const progress = root.querySelector(".scene-progress");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0;
  let timer;
  let countdown;
  let inView = false;
  const hasKeyboardFocus = target => target instanceof Element && controls.contains(target) && target.matches(":focus-visible");
  let keyboardFocus = hasKeyboardFocus(document.activeElement);

  let warmup;
  function load(index) {
    const image = images[index];
    if (image.dataset.src) {
      const source = image.parentElement.querySelector("source");
      source.srcset = source.dataset.srcset;
      image.srcset = image.dataset.srcset;
      image.src = image.dataset.src;
      delete image.dataset.src;
    }
    return image;
  }
  function stopTimer() {
    clearTimeout(warmup);
    clearTimeout(timer);
    countdown?.cancel();
  }

  function canRotate() {
    return root.isConnected && inView && !keyboardFocus && !motion.matches && !document.hidden;
  }

  function schedule() {
    stopTimer();
    if (!canRotate()) return;
    warmup = setTimeout(() => load((current + 1) % images.length), slideInterval / 2);
    countdown = progress.animate([{ transform: "translateX(-100%)" }, { transform: "translateX(0)" }], {
      duration: slideInterval, fill: "forwards",
    });
    timer = setTimeout(() => {
      if (canRotate()) {
        caption.setAttribute("aria-live", "off");
        advance(1);
      }
      schedule();
    }, slideInterval);
  }

  let movement = [];
  function advance(step, initial = false) {
    const next = load((current + step + photos.length) % photos.length);
    if (!next.complete || !next.naturalWidth) {
      if (!next.complete) {
        const origin = current;
        next.addEventListener("load", () => {
          if (current === origin && root.isConnected) { advance(step, initial); schedule(); }
        }, { once:true, signal: events.signal });
      }
      return;
    }
    const previous = images[current];
    movement.forEach(animation => animation.cancel());
    movement = [];
    if (!initial && !motion.matches && previous !== next) {
      const distance = Math.sign(step) * 100;
      const options = { duration: 540, easing: "cubic-bezier(.25,.75,.25,1)" };
      movement = [
        previous.animate([{ transform:"translateX(0)", opacity:1 },
          { transform:`translateX(${-distance}%)`, opacity:1 }], options),
        next.animate([{ transform:`translateX(${distance}%)` }, { transform:"translateX(0)" }], options),
      ];
    }
    previous.setAttribute("aria-hidden", "true");
    current = (current + step + photos.length) % photos.length;
    images[current].setAttribute("aria-hidden", "false");
    root.dataset.currentPhoto = String(current);
    counter.textContent = number(current + 1);
    caption.textContent = `${current + 1} of ${photos.length}, ${photos[current].label}`;
  }
  function select(step) {
    caption.setAttribute("aria-live", "polite");
    advance(step);
    schedule();
  }
  advance(Number.isInteger(photo) && photo >= 0 && photo < photos.length ? photo : 0, true);
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= .25;
    schedule();
  }, { threshold: .25 });
  visibility.observe(scene);
  motion.addEventListener("change", schedule, options);
  document.addEventListener("visibilitychange", schedule, options);
  controls.addEventListener("focusin", event => {
    keyboardFocus = hasKeyboardFocus(event.target);
    schedule();
  }, options);
  controls.addEventListener("focusout", event => {
    keyboardFocus = hasKeyboardFocus(event.relatedTarget);
    schedule();
  }, options);
  root.addEventListener("click", event => {
    const button = event.target.closest("[data-step]");
    if (!button) return;
    keyboardFocus = event.detail === 0 && hasKeyboardFocus(button);
    select(Number(button.dataset.step));
  }, options);
  root.addEventListener("keydown", event => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      keyboardFocus = true;
      select(event.key === "ArrowRight" ? 1 : -1);
    }
  }, options);
  let start;
  scene.addEventListener("touchstart", event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { ...options, passive: true });
  scene.addEventListener("touchend", event => {
    if (!start) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(52, 1.5 * Math.abs(dy))) select(dx < 0 ? 1 : -1);
  }, options);

  const develop = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.add("in-view");
      develop.unobserve(entry.target);
    }
  }, {threshold: .08});
  root.closest(".is-entering")?.querySelectorAll(".stay-photo, .experience-card").forEach(element => develop.observe(element));
  return () => {
    stopTimer();
    events.abort();
    visibility.disconnect();
    develop.disconnect();
  };
}
