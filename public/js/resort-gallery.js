const photos = [
  { file: "resort", label: "Resort grounds", alt: "An illustrated view of the resort pool framed by tropical gardens", height: 1350 },
  { file: "reception", label: "Lobby check-in", alt: "A receptionist hands a room key card to an arriving couple", height: 1600 },
  { file: "pool", label: "Garden pool", alt: "An illustrated view of a woman in a cobalt swimsuit with other guests in the garden pool", height: 1600 },
];
const slideInterval = 8000;
const number = value => String(value).padStart(2, "0");
const arrow = `<svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" fill="none" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>`;

export function renderResortGallery() {
  return `<div class="resort-gallery" data-resort-gallery role="region" aria-roledescription="carousel" aria-label="Resort photos">
    <div class="scene-photos" id="resort-gallery-photos">
      ${photos.map(({ file, alt, height }, i) => {
        const asset = `assets/guest-slides/${file}`;
        const heightBasedWidth = Math.ceil(2400 / height * 100);
        return `<picture>
          <source media="(max-width: 760px)" srcset="${asset}-portrait.jpg">
          <img src="${asset}-1280.jpg" srcset="${asset}-1280.jpg 1280w, ${asset}-wide.jpg 2400w"
               sizes="max(100vw, ${heightBasedWidth}svh)" width="2400" height="${height}" alt="${alt}"
               data-gallery-photo aria-hidden="${i !== 0}" fetchpriority="${i ? "low" : "high"}" decoding="async">
        </picture>`;
      }).join("")}
    </div>
    <div class="scene-controls">
      <span class="sr-only" data-gallery-caption aria-live="off" aria-atomic="true">${photos[0].label}</span>
      <span class="scene-index" aria-hidden="true"><span>01</span><i></i>${number(photos.length)}</span>
      <button type="button" data-step="-1" aria-controls="resort-gallery-photos" aria-label="Previous resort photo">${arrow}</button>
      <button type="button" data-step="1" aria-controls="resort-gallery-photos" aria-label="Next resort photo">${arrow}</button>
    </div>
  </div>`;
}

export function mountResortGallery(root, { photo = 0, rotationStopped = false } = {}) {
  const events = new AbortController();
  const options = { signal: events.signal };
  const images = [...root.querySelectorAll("[data-gallery-photo]")];
  const scene = root.closest(".arrival-scene");
  const controls = root.querySelector(".scene-controls");
  const caption = root.querySelector("[data-gallery-caption]");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0;
  let timer;
  let inView = false;
  let overControls = false;
  let focused = scene.contains(document.activeElement);

  root.toggleAttribute("data-rotation-stopped", rotationStopped);

  function schedule() {
    clearTimeout(timer);
    if (!root.isConnected || rotationStopped || !inView || overControls || focused || motion.matches || document.hidden) return;
    timer = setTimeout(() => {
      advance(1);
      schedule();
    }, slideInterval);
  }

  function advance(step) {
    images[current].setAttribute("aria-hidden", "true");
    current = (current + step + photos.length) % photos.length;
    images[current].setAttribute("aria-hidden", "false");
    root.dataset.currentPhoto = String(current);
    root.querySelector(".scene-index span").textContent = number(current + 1);
    root.style.setProperty("--progress", String((current + 1) / photos.length));
    caption.textContent = `${current + 1} of ${photos.length}, ${photos[current].label}`;
  }
  function select(step) {
    rotationStopped = true;
    root.setAttribute("data-rotation-stopped", "");
    clearTimeout(timer);
    caption.setAttribute("aria-live", "polite");
    advance(step);
  }
  advance(Number.isInteger(photo) && photo >= 0 && photo < photos.length ? photo : 0);
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.intersectionRatio >= .25;
    schedule();
  }, { threshold: .25 });
  visibility.observe(scene);
  motion.addEventListener("change", schedule, options);
  document.addEventListener("visibilitychange", schedule, options);
  controls.addEventListener("pointerenter", event => {
    if (event.pointerType !== "mouse") return;
    overControls = true;
    schedule();
  }, options);
  controls.addEventListener("pointerleave", event => {
    if (event.pointerType !== "mouse") return;
    overControls = false;
    schedule();
  }, options);
  scene.addEventListener("focusin", () => {
    focused = true;
    schedule();
  }, options);
  scene.addEventListener("focusout", event => {
    focused = scene.contains(event.relatedTarget);
    schedule();
  }, options);
  root.addEventListener("click", event => {
    const button = event.target.closest("[data-step]");
    if (button) select(Number(button.dataset.step));
  }, options);
  root.addEventListener("keydown", event => {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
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
    clearTimeout(timer);
    events.abort();
    visibility.disconnect();
    develop.disconnect();
  };
}
