// Loaded before CSS to apply the saved theme without a flash or page refresh.
(() => {
  const key = "resort-color-theme";
  const system = window.matchMedia("(prefers-color-scheme: dark)");
  let saved;
  try {
    saved = localStorage.getItem(key);
  } catch {
    /* Works even when storage is disabled. */
  }
  let release;
  function apply(theme) {
    const root = document.documentElement;
    cancelAnimationFrame(release);
    root.classList.add("theme-changing");
    release = requestAnimationFrame(() => {
      release = requestAnimationFrame(() => root.classList.remove("theme-changing"));
    });
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
      const dark = theme === "dark";
      button.setAttribute(
        "aria-label",
        `Switch to ${dark ? "light" : "dark"} mode`,
      );
      button.setAttribute("aria-pressed", String(dark));
      const label = button.querySelector(".theme-label");
      if (label) label.textContent = dark ? "Light mode" : "Dark mode";
    });
  }
  apply(
    saved === "dark" || saved === "light"
      ? saved
      : system.matches
        ? "dark"
        : "light",
  );
  document.addEventListener("click", (event) => {
    if (!event.target.closest("[data-theme-toggle]")) return;
    const next =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    apply(next);
    saved = next;
    try {
      localStorage.setItem(key, next);
    } catch {
      /* Theme remains usable in this tab. */
    }
  });
  system.addEventListener("change", (event) => {
    if (!saved) apply(event.matches ? "dark" : "light");
  });
  window.addEventListener("storage", (event) => {
    if (event.key === key) {
      saved = event.newValue;
      apply(saved || (system.matches ? "dark" : "light"));
    }
  });
})();
