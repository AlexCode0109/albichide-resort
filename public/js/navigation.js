// Fragment navigation is independent of booking state and API refreshes.
const sections = new Set(["resort", "resort-rooms", "resort-contact"]);

export function resortSectionForHash(hash = "") {
  const name = hash.replace(/^#/, "");
  if (name === "resort-book") return "resort-rooms";
  return sections.has(name) ? name : null;
}

export function sectionAtScroll({ scrollY, maxScroll, roomsTop, contactTop, stickyBottom, viewportHeight }) {
  if (scrollY <= 2) return "resort";
  if (maxScroll - scrollY <= 2 && contactTop < viewportHeight) return "resort-contact";
  if (contactTop <= stickyBottom + 24) return "resort-contact";
  if (roomsTop <= stickyBottom + 64) return "resort-rooms";
  return "resort";
}

export function createResortNavigation(root, { active = "resort", onActive = () => {}, onRoute = () => {} } = {}) {
  const links = [...root.querySelectorAll("[data-resort-section]")];
  let current, locked = active, frame;
  const view = root.ownerDocument.defaultView;
  const doc = root.ownerDocument;
  const stickyBottom = () =>
    (root.querySelector(".resort-header")?.getBoundingClientRect().height || 0) +
    (root.querySelector(".booking-dock")?.getBoundingClientRect().height || 0);

  function setActive(section) {
    if (!sections.has(section)) return;
    for (const link of links) {
      if (link.dataset.resortSection === section) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
    if (current !== section) {
      current = section;
      onActive(section);
    }
  }
  function updateHeader() {
    root.classList.toggle("past-top", view.scrollY > 24);
  }
  function update() {
    updateHeader();
    frame = undefined;
    if (!root.isConnected) { destroy(); return; }
    if (locked) { setActive(locked); return; }
    setActive(sectionAtScroll({
      scrollY: view.scrollY,
      maxScroll: Math.max(0, doc.documentElement.scrollHeight - view.innerHeight),
      roomsTop: root.querySelector("#resort-rooms").getBoundingClientRect().top,
      contactTop: root.querySelector("#resort-contact").getBoundingClientRect().top,
      stickyBottom: stickyBottom(),
      viewportHeight: view.innerHeight,
    }));
  }
  function schedule() { if (frame === undefined) frame = view.requestAnimationFrame(update); }
  function userScroll(event) {
    if (doc.querySelector("dialog[open]")) return;
    if (event.type === "keydown" &&
      (!['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key) ||
       event.target.closest?.("input, select, textarea, [contenteditable=true]"))) return;
    locked = null;
    schedule();
  }
  function navigate(hash, { scroll = true, instant = false } = {}) {
    const section = resortSectionForHash(hash);
    if (!section) return false;
    locked = section;
    setActive(section);
    if (scroll) {
      const name = hash.replace(/^#/, "");
      const target = name === "resort" ? root : root.querySelector(`#${name}`);
      if (target) {
        const offset = name === "resort-book"
          ? root.querySelector(".resort-header").getBoundingClientRect().height + 8
          : stickyBottom() + 12;
        const top = name === "resort" ? 0 : Math.max(0, view.scrollY + target.getBoundingClientRect().top - offset);
        view.scrollTo({ top, behavior: instant || view.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
      }
    }
    return true;
  }
  function click(event) {
    const link = event.target.closest?.('a[href^="#resort"]');
    if (!link || !root.contains(link) || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const hash = link.getAttribute("href");
    if (!resortSectionForHash(hash)) return;
    event.preventDefault();
    if (view.location.hash !== hash) view.history.pushState(null, "", hash);
    onRoute(hash);
    navigate(hash);
  }
  function destroy() {
    if (frame !== undefined) view.cancelAnimationFrame(frame);
    frame = undefined;
    root.removeEventListener("click", click);
    view.removeEventListener("scroll", schedule);
    view.removeEventListener("resize", schedule);
    view.removeEventListener("wheel", userScroll);
    view.removeEventListener("touchstart", userScroll);
    view.removeEventListener("keydown", userScroll);
  }
  root.addEventListener("click", click);
  view.addEventListener("scroll", schedule, { passive: true });
  view.addEventListener("resize", schedule, { passive: true });
  view.addEventListener("wheel", userScroll, { passive: true });
  view.addEventListener("touchstart", userScroll, { passive: true });
  view.addEventListener("keydown", userScroll);
  updateHeader();
  setActive(active);
  return { navigate, destroy };
}
