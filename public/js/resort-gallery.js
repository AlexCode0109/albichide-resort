const photos = [
  { file: "pool.jpg", label: "Pool & garden", alt: "Two guests chatting by a turquoise pool in the garden", position: "center 58%" },
  { file: "double.jpg", label: "The Double", alt: "A double bed in a timber room overlooking the garden", position: "center 58%" },
  { file: "map-reception.jpg", label: "Reception", alt: "A receptionist greeting a guest at an open-air lobby desk", position: "center 52%" },
];

export function renderResortGallery() {
  return `<div class="resort-gallery" data-resort-gallery role="region" aria-roledescription="carousel" aria-label="Resort photos">
    <div class="resort-gallery-photos hero-photograph" id="resort-gallery-photos">
      ${photos.map(({ file, alt, position }, index) => `<img src="assets/${file}" alt="${alt}" style="object-position:${position}" data-gallery-photo data-state="${index === 0 ? "current" : "hidden"}" aria-hidden="${index !== 0}" fetchpriority="${index === 0 ? "high" : "low"}" decoding="async">`).join("")}
    </div>
    <div class="resort-gallery-controls">
      <p class="resort-gallery-caption" data-gallery-caption aria-live="off" aria-atomic="true">${photos[0].label}</p>
      <div class="resort-gallery-navigation" role="group" aria-label="Slideshow controls">
        <button type="button" class="resort-gallery-play" data-gallery-play aria-controls="resort-gallery-photos" aria-label="Pause slideshow" hidden>
          <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path class="gallery-pause-icon" d="M5 3v10M11 3v10" fill="none" stroke="currentColor" stroke-width="1.5"/><path class="gallery-play-icon" d="m5 3 8 5-8 5Z" fill="currentColor"/></svg>
        </button>
        ${photos.map(({ label }, index) => `<button type="button" class="resort-gallery-dot" data-gallery-dot="${index}" aria-controls="resort-gallery-photos" aria-label="Show photo ${index + 1} of ${photos.length}: ${label}" ${index === 0 ? 'aria-current="true"' : ""} hidden></button>`).join("")}
      </div>
    </div>
  </div>`;
}

export function mountResortGallery(root) {
  const doc = root.ownerDocument;
  const view = doc.defaultView;
  const reducedMotion = view.matchMedia("(prefers-reduced-motion: reduce)");
  const hoverPointer = view.matchMedia("(hover: hover) and (pointer: fine)");
  const images = [...root.querySelectorAll("[data-gallery-photo]")];
  const dots = [...root.querySelectorAll("[data-gallery-dot]")];
  const play = root.querySelector("[data-gallery-play]");
  const caption = root.querySelector("[data-gallery-caption]");
  const events = new AbortController();
  const options = { signal: events.signal };
  let current = 0;
  let playing = !reducedMotion.matches;
  let visible = false;
  let hovered = false;
  let timer;

  function show(index, direction) {
    if (index === current) return;
    root.dataset.galleryAnimated = "";
    root.style.setProperty("--gallery-direction", direction);
    for (const [i, image] of images.entries()) {
      image.dataset.state = i === index ? "current" : i === current ? "leaving" : "hidden";
      image.setAttribute("aria-hidden", String(i !== index));
      if (i === index) dots[i].setAttribute("aria-current", "true");
      else dots[i].removeAttribute("aria-current");
    }
    current = index;
    caption.textContent = photos[index].label;
  }

  function schedule() {
    view.clearTimeout(timer);
    if (playing && visible && !hovered && !doc.hidden) {
      timer = view.setTimeout(() => {
        show((current + 1) % photos.length, 1);
        schedule();
      }, 7000);
    }
  }

  function setPlaying(value) {
    playing = value;
    play.dataset.playing = String(value);
    play.setAttribute("aria-label", value ? "Pause slideshow" : "Play slideshow");
    caption.setAttribute("aria-live", value ? "off" : "polite");
    schedule();
  }

  dots.forEach((dot, index) => {
    dot.hidden = false;
    dot.addEventListener("click", () => {
      setPlaying(false);
      show(index, index > current ? 1 : -1);
    }, options);
  });
  play.hidden = false;
  play.addEventListener("click", () => setPlaying(!playing), options);
  root.addEventListener("keydown", event => {
    if (!(event.target.matches("[data-gallery-dot]") && ["ArrowLeft", "ArrowRight"].includes(event.key))) return;
    event.preventDefault();
    const direction = event.key === "ArrowRight" ? 1 : -1;
    const index = (Number(event.target.dataset.galleryDot) + direction + photos.length) % photos.length;
    dots[index].focus();
    setPlaying(false);
    show(index, direction);
  }, options);
  root.addEventListener("focusin", event => {
    if (event.target.matches("[data-gallery-dot]")) setPlaying(false);
  }, options);
  root.addEventListener("pointerenter", () => { hovered = hoverPointer.matches; schedule(); }, options);
  root.addEventListener("pointerleave", () => { hovered = false; schedule(); }, options);
  doc.addEventListener("visibilitychange", schedule, options);
  reducedMotion.addEventListener("change", event => {
    if (event.matches) setPlaying(false);
  }, options);
  const observer = new view.IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }, { rootMargin: "-80px 0px 0px", threshold: .2 });
  observer.observe(root);
  setPlaying(playing);
  return () => {
    events.abort();
    observer.disconnect();
    view.clearTimeout(timer);
  };
}
