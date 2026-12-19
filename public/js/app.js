import { flagPassword, reveal, slide } from "./motion.js";
import { openBar, barReview, barQueue } from "./bar.js";
import { frontDeskGroups, cleaningQueue } from "./operations.js";
import { MAP_PLACES, renderMapPreview, renderResortMap } from "./resort-map.js";
import { createResortNavigation, resortSectionForHash } from "./navigation.js";
import { matchBookingRoom, familyMattressRequired } from "./booking.js";
import { diningPreview, bindDiningFilters } from "./dining-preview.js";
import { bindDiningDate, diningBookingForm, staffDiningBookingForm, diningCancelForm, diningQueue, diningReviewForm, nextDining, guestDiningBookings } from "./dining-booking.js";
import { publicOutletMarkup, roomPhotoFile } from "./resort-extras.js";
import { photoSources } from "./photos.js";
import { buildReport, reportAnalytics, reportRange } from "./reports.js";
import { OUTLETS, DEPARTMENTS, isFrontDesk, isHousekeeping, canRunOutlet, expiryOf, splitShares } from "./workflows.js";
import { outletWorkspace, productForm, saleForm, reverseForm, amendForm, groupForm, calendarMarkup,
  splitForm, splitSummary, maintenanceMarkup, maintenanceForm, preArrivalForm, formError as errorMarkup } from "./desk-tools.js";
import { mountResortGallery } from "./resort-gallery.js?v=1.8.9";
import { RELEASE } from "./release.js?v=1.8.9";
import {
  renderResort,
  guestHeader,
  displayStayDate,
  crest,
  guestFooter,
  roomCollection,
  roomDetailsMarkup,
  defaultStaySearch,
  normalizeStaySearch,
  ROOM_CATEGORIES,
  ROOM_STYLES,
  validateStaySearch,
} from "./editorial.js";
import {
  ADDONS,
  ROOM_AMENITIES,
  ROOM_AMENITY_LIMIT,
  CLOSED,
  money,
  today,
  shiftDate,
  nights,
  quote,
  paid,
  discountTotal,
  total,
  balance,
  round,
} from "./domain.js";

const $ = (s) => document.querySelector(s);
const app = $("#app"),
  modal = $("#modal");
let state,
  user,
  setupRequired = null,
  canCreateFirstAdmin = false,
  ownerSetupCodeRequired = false,
  mailAvailable = false,
  calendarStart = today(),
  lastRefresh = 0,
  query = "",
  roomFilter = "All rooms",
  deskFilter = "all",
  reportFrom = today().slice(0, 8) + "01",
  reportTo = today(),
  users = [];
let catalogue = { rooms: [], contact: "", cancellationPolicy: "" };
let souvenirCart = [];
let souvenirProducts = [];
let mapCooling;
let pendingDining = false, pendingBar = false;
let staySearch = defaultStaySearch(),
  availableRoomIds = null,
  searchChecked = false,
  pendingBooking = null,
  dockObserver,
  searchRequest = 0,
  searchTimer,
  searchLoading = false,
  disposeResortGallery,
  resortNavigation,
  activeResortSection = resortSectionForHash(location.hash) || "resort",
  lastPortal = null;
try {
  pendingDining = sessionStorage.getItem("albichide-dining-signin") === "1";
  const saved = JSON.parse(
    sessionStorage.getItem("azure-stay-search") || "null",
  );
  if (saved && !Object.keys(validateStaySearch(saved)).length)
    staySearch = normalizeStaySearch(saved);
  const pending = JSON.parse(
    sessionStorage.getItem("azure-pending-stay") || "null",
  );
  if (pending && !Object.keys(validateStaySearch(pending)).length)
    pendingBooking = normalizeStaySearch(pending);
  if (pendingBooking) pendingBooking.roomId = pending.roomId;
} catch {}
const publicRooms = () => (user && state ? state.rooms : catalogue.rooms);
const receptionContact = () =>
  state?.settings?.contact || catalogue.contact || "";

let page = location.hash.slice(1) || "dashboard",
  authTab = "login";
const salesPages = Object.keys(OUTLETS);
const roomImages = {
  Single: "single",
  "Double / Couple": "double",
  Family: "family",
  Company: "company",
};
const roomLayout = {
  Single: "1 single bed",
  "Double / Couple": "1 double bed for 2 guests",
  Family: "2 double beds; add a mattress for a 5th guest",
  Company: "Shared group room with individual beds · 6–12 guests",
};
function roomPhotoAttributes(room, sizes) {
  const src = "assets/" + roomPhotoFile(roomImages[room.type], room.category);
  return `src="${src}"${photoSources(src, sizes)} decoding="async"`;
}
function themeButton() {
  const dark = document.documentElement.dataset.theme === "dark";
  return `<button type="button" class="theme-toggle icon-btn" data-theme-toggle aria-label="Switch to ${dark ? "light" : "dark"} mode" aria-pressed="${dark}"><svg class="icon theme-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/></svg><svg class="icon theme-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/></svg><span class="theme-label">${dark ? "Light mode" : "Dark mode"}</span></button>`;
}
const icons = {
  dashboard:
    '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 11h18m-12 5h2m3 0h2"/>',
  key: '<circle cx="8" cy="9" r="5"/><path d="m12 13 9 9m-3-3 3-3m-6 0 3-3"/>',
  bed: '<path d="M3 18v3m18-3v3M3 11V5m0 9h18v4H3zm2-7h5v7H5zm7 0h7a2 2 0 0 1 2 2v5h-9z"/>',
  wallet:
    '<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 9h18m-4 5h4M7 5V3h11v2"/>',
  chart: '<path d="M4 3v18h17M8 16v-4m5 4V8m5 8V5"/>',
  team: '<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3m1-16a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  logout: '<path d="M9 4H4v16h5m6-13 5 5-5 5M9 12h11"/>',
  wave: '<path d="M2 10c5-8 7 8 12 0s7 8 12 0M2 18c5-8 7 8 12 0s7 8 12 0"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  print: '<path d="M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-11v1"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
};
icons.bar = '<path d="M5 3h14l-2 8a5 5 0 0 1-10 0L5 3zm7 13v5m-4 0h8"/>';
icons.restaurant =
  '<path d="M5 3v7m3-7v7m3-7v7M5 7h6m-3 3v11m10 0V3c-4 3-4 9 0 9"/>';
icons.souvenir = '<path d="M4 7h16v14H4zm4 0V5a4 4 0 0 1 8 0v2"/>';
const icon = (name, cls = "") =>
  `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.info}</svg>`;
const e = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const date = (v, opts = { month: "short", day: "numeric" }) =>
  new Intl.DateTimeFormat("en-PH", opts).format(new Date(v + "T12:00:00Z"));
const initials = (n) =>
  n
    .split(" ")
    .map((x) => x[0])
    .slice(0, 2)
    .join("");
const staff = () => !!user && user.role !== "Guest",
  admin = () => user?.role === "Admin";
const roomOf = (r) => state.rooms.find((x) => x.id === r.roomId);
const booking = (id) => state.reservations.find((r) => r.id === id);
const pill = (status) =>
  `<span class="pill ${{ Confirmed: "blue", "Pending deposit": "amber", "Checked in": "green", "Checked out": "gray", Cancelled: "red", "No-show": "red", Ready: "green", Housekeeping: "amber", Cleaning: "amber", Inspection: "blue", Expired: "gray", Maintenance: "gray", Approved: "green", Pending: "amber", Rejected: "red" }[status] || "gray"}">${e(status)}</span>`;
const empty = (title, detail = "") =>
  `<div class="empty">${icon("calendar")}<strong>${e(title)}</strong><span>${e(detail)}</span></div>`;
const button = (text, action, id = "", cls = "primary", ico = "") =>
  `<button class="btn ${cls}" data-action="${action}" ${id ? `data-id="${e(id)}"` : ""}>${ico ? icon(ico) : ""}${text}</button>`;
const byArrival = (a, b) => a.arrival.localeCompare(b.arrival);
const refunded = (r) => (r.refunds || []).reduce((s, p) => s + p.amount, 0);
const pending = (id) =>
  (state.paymentRequests || []).some(
    (p) => p.reservationId === id && p.status === "Pending",
  );
async function api(path, options = {}) {
  const res = await fetch("/api" + path, {
    ...options,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "AzureHaven",
      ...options.headers,
    },
  });
  const raw = await res.text();
  let data = {};
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    if (!res.ok) throw Error(`Server returned HTTP ${res.status}. Please try again.`);
    throw Error("Received an unexpected response from the server.");
  }
  if (!res.ok) {
    if (res.status === 401 && user) {
      user = null;
      souvenirCart = [];
      modal.close();
      renderAuth();
      prepareForms(app);
    }
    throw Error(data.error || "Unable to complete the request.");
  }
  return data;
}
const post = (path, data = {}) =>
  api(path, { method: "POST", body: JSON.stringify(data) });
function toast(message, error = false) {
  const box = $("#toast");
  box.textContent = message;
  box.className = "toast visible" + (error ? " error" : "");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (box.className = "toast"), 4500);
}
async function refresh({background = false} = {}) {
  const sessionUser = user?.id;
  const nextState = await api("/state");
  if (!user || user.id !== sessionUser) return;
  state = nextState;
  lastRefresh = Date.now();
  if (admin()) users = (await api("/users")).users;
  if (searchChecked) {
    const search = { ...staySearch };
    try {
      const result = await api(`/availability?arrival=${encodeURIComponent(search.arrival)}&departure=${encodeURIComponent(search.departure)}`);
      if (searchChecked && sameSearch(search, staySearch)) availableRoomIds = result.rooms;
    } catch {
      searchChecked = false;
      availableRoomIds = null;
    }
  }
  if (background && (modal.open || $(".quick-menu[open]") || $(".mobile-open, .resort-menu[aria-expanded=true]") || document.activeElement?.matches("input,select,textarea") || document.querySelector("form[data-dirty=true]"))) return;
  render();
}
async function change(path, data, message, method = "POST") {
  await api(path, { method, body: JSON.stringify(data) });
  modal.close();
  await refresh();
  toast(message);
}
function openModal(title, content, wide = false) {
  modal.innerHTML = `<div class="modal-heading"><div><p class="eyebrow">ALBICHIDE</p><h2 id="modal-title">${e(title)}</h2></div><div class="modal-controls">${themeButton()}<button class="icon-btn" data-action="close-modal" aria-label="Close dialog">${icon("close")}</button></div></div>${content}`;
  modal.className = wide ? "wide" : "";
  prepareForms(modal);
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function openDiningDialog(title, markup, wide = true) {
  openModal(title, markup, wide);
  modal.scrollTop = 0;
  const heading = modal.querySelector("#modal-title");
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}
function clearDiningIntent() {
  pendingDining = false;
  try { sessionStorage.removeItem("albichide-dining-signin"); } catch {}
}
function showDiningBooking() {
  if (!user) {
    pendingDining = true;
    pendingBooking = null;
    try {
      sessionStorage.setItem("albichide-dining-signin", "1");
      sessionStorage.removeItem("azure-pending-stay");
    } catch {}
    modal.close();
    authTab = "login";
    location.hash = "signin";
    return;
  }
  if (user.role !== "Guest") return;
  openDiningDialog("Reserve a table", diningBookingForm(user, state?.reservations || []));
  bindDiningDate(modal.querySelector("#dining-booking-form"));
}
async function showDiningBookings(confirmation) {
  const owner = user?.id;
  const { reservations } = await api("/dining/reservations");
  if (user?.id !== owner) return;
  if (state) state.diningReservations = reservations;
  const summary = document.querySelector("#upcoming");
  if (summary) summary.innerHTML = upcoming(reservations);
  openDiningDialog("My table bookings", guestDiningBookings(reservations, confirmation));
}
async function showDiningReview(id) {
  const reviewer = user?.id;
  const { reservations } = await api("/dining/reservations");
  if (user?.id !== reviewer) return;
  const row = reservations.find(item => item.id === id);
  if (row) openDiningDialog("Review table booking", diningReviewForm(row), false);
}
async function showBar() {
  const owner = user?.id;
  const guest = user?.role === "Guest";
  const data = await api(guest ? "/state" : "/catalogue/bar");
  if (user?.id !== owner) return;
  if (guest) state = data;
  openBar({ products: guest ? data.catalogues.bar : data.products, guest, staff:staff(),
    orders:data.barOrders || [], stays:(data.reservations || []).filter(r => r.status === "Checked in"),
    modal, openModal,
    signIn() {
      clearDiningIntent();
      pendingBooking = null;
      try { sessionStorage.removeItem("azure-pending-stay"); } catch {}
      pendingBar = true;
      modal.close();
      authTab = "login";
      location.hash = "signin";
    },
    async submit(input) {
      const order = await post("/outlets/bar/orders", input);
      if (user?.id === owner) state.barOrders = [order];
      return order;
    },
  });
}

function openSouvenirCart(mode = "Purchase") {
  const stays = (state?.reservations || []).filter(stay => stay.status === "Checked in");
  if (!souvenirCart.length) {
    openModal("Souvenir cart", '<p class="notice">Your cart is empty.</p>', true);
    return;
  }
  const cartTotal = round(souvenirCart.reduce((sum, item) => sum + item.price * item.quantity, 0));
  openModal("Souvenir cart", `<form id="souvenir-order-form" data-request="${crypto.randomUUID()}">
    ${errorMarkup}<div class="souvenir-cart-lines">${souvenirCart.map(item =>
      `<div class="souvenir-cart-line"><div><strong>${e(item.name)}</strong><span>${money(item.price)} × ${item.quantity}</span></div><div class="cart-qty-controls"><button type="button" class="icon-btn" data-action="souvenir-cart-qty" data-delta="-1" data-id="${e(item.productId)}" aria-label="Decrease ${e(item.name)} quantity">−</button><span class="cart-qty-value">${item.quantity}</span><button type="button" class="icon-btn" data-action="souvenir-cart-qty" data-delta="1" data-id="${e(item.productId)}" aria-label="Increase ${e(item.name)} quantity">+</button></div><strong>${money(round(item.price * item.quantity))}</strong><button type="button" class="icon-btn" data-action="souvenir-cart-remove" data-id="${e(item.productId)}" aria-label="Remove ${e(item.name)}">×</button></div>`
    ).join("")}</div>
    <label>Order type<select name="mode"><option ${mode === "Purchase" ? "selected" : ""}>Purchase</option><option ${mode === "Reserve" ? "selected" : ""}>Reserve</option></select></label>
    ${stays.length ? `<label>Checked-in stay<select name="reservationId">${stays.map(stay =>
      `<option value="${e(stay.id)}">${e(stay.roomId)} · ${e(stay.id)}</option>`).join("")}</select></label>` :
      '<p class="notice warning">Souvenirs can be added to a room bill only for a checked-in stay. Check in at reception first.</p>'}
    <div class="souvenir-cart-summary"><span data-cart-mode-note>${mode === "Reserve" ? "Full amount charged to room fee for 24-hour hold" : "Amount charged to room fee"}</span><strong>${money(cartTotal)}</strong></div>
    <div class="modal-footer"><button type="button" class="btn secondary" data-action="close-modal">Continue shopping</button><button type="submit" class="btn primary" data-cart-submit ${stays.length ? "" : "disabled"}>${mode === "Reserve" ? "Pay & reserve" : "Add to room bill"}</button></div>
  </form>`, true);
}
function formError(err) {
  const box = modal.open
    ? modal.querySelector(".form-error")
    : app.querySelector(".form-error");
  if (box) {
    box.textContent = err.message;
    box.hidden = false;
  } else toast(err.message, true);
}
const registrationFields = `<label>Full name<input name="name" required maxlength="80" autocomplete="name"></label>
  <label>Mobile number<input name="phone" type="tel" required maxlength="40" autocomplete="tel"></label>`;
const showPassword = '<label class="checkbox-label password-visibility"><input type="checkbox" data-show-password> Show password</label>';

function authShell({ title, description, content, setup = false }) {
  return `<main class="auth-layout">
    <div class="auth-image">
      <img src="assets/guest-slides/reception-1280.jpg" srcset="assets/guest-slides/reception-1280.jpg 1280w, assets/guest-slides/reception-wide.jpg 2400w" sizes="max(100svh, 58vw)" alt="Reception staff welcoming arriving guests" width="1280" height="853" fetchpriority="high" decoding="async">
      <div class="brand brand-light">${crest}<span>Albichide<small>RESORT & RETREAT</small></span></div>
    </div>
    <section class="auth-panel" aria-labelledby="auth-title">
      <div class="auth-theme">${setup ? "<span>First-time setup</span>" : `<a class="auth-back" href="#resort">${icon("chevron")}Back to the resort</a>`}${themeButton()}</div>
      <div class="auth-form-wrap">
        <h1 id="auth-title" tabindex="-1">${title}</h1>
        <p class="auth-intro">${description}</p>
        ${content}
      </div>
    </section>
  </main>`;
}

function renderSetup() {
  authTab = "register";
  app.innerHTML = authShell({
    title: "Create your admin account",
    description: "Set up the resort before welcoming guests and inviting staff.",
    setup: true,
    content: `<form id="auth-form" class="setup-form">
      <p class="form-error" role="alert" hidden></p>
      ${registrationFields}
      <label>Email address<input name="email" type="email" required maxlength="150" autocomplete="username"></label>
      <label>Password <small>At least 10 characters</small><input name="password" type="password" required minlength="10" maxlength="128" autocomplete="new-password"></label>
      ${showPassword}
      ${ownerSetupCodeRequired ? '<label>Owner setup code<input name="ownerSetupCode" type="password" maxlength="200" required autocomplete="off"></label>' : ""}
      <button class="btn primary full" type="submit">Create administrator account</button>
    </form>`,
  });
}

function renderAuth(email = "") {
  disposeResortGallery?.();
  disposeResortGallery = null;
  if (setupRequired) {
    renderSetup();
    return;
  }
  const registering = authTab === "register";
  const picked = catalogue.rooms.find(room => room.id === pendingBooking?.roomId);
  const summary = picked ? `<div class="chosen-stay">
    <img alt="" ${roomPhotoAttributes(picked, "172px")}>
    <div><strong>${e(picked.name)} · ${pendingBooking.guests} guest${pendingBooking.guests === 1 ? "" : "s"}</strong>
    <span>${displayStayDate(pendingBooking.arrival)} – ${displayStayDate(pendingBooking.departure)}</span></div>
    <a href="#resort-rooms" data-action="edit-choice">Edit</a>
  </div>` : "";
  app.innerHTML = authShell({
    title: registering ? "Create your account" : "Sign in",
    description: picked ? "Your room choice is saved. You can review the price before confirming."
      : pendingDining ? "Use a guest account to request a restaurant table."
      : registering ? "Book rooms and keep your reservations and receipts in one place."
      : "Manage your stay or open your staff workspace.",
    content: `${summary}
      <form id="auth-form">
        <p class="form-error" role="alert" hidden></p>
        ${registering ? registrationFields : ""}
        <label>Email address<input name="email" type="email" required maxlength="150" autocomplete="username" value="${e(email)}"></label>
        <label>Password ${registering ? "<small>At least 10 characters</small>" : ""}<input name="password" type="password" required minlength="10" maxlength="128" autocomplete="${registering ? "new-password" : "current-password"}"></label>
        <div class="auth-options">${showPassword}
          ${registering ? "" : '<button type="button" class="auth-link" data-action="recover-password">Forgot password?</button>'}
        </div>
        <button class="btn primary full" type="submit">${registering ? "Create account" : "Sign in"}</button>
      </form>
      <div class="auth-switch"><span>${registering ? "Already have an account?" : "New to Albichide?"}</span>
        <button type="button" class="auth-link" data-action="${registering ? "auth-login" : "auth-register"}">${registering ? "Sign in" : "Create guest account"}</button></div>`,
  });
}
const navItems = () =>
  staff()
    ? [
        ["bar", "bar", "Bar"],
        ["restaurant", "restaurant", "Restaurant"],
        ["souvenir", "souvenir", "Souvenir shop"],
        ["dashboard", "dashboard", "Overview"],
        ["reservations", "calendar", "Reservations"],
        ["stays", "key", "Front desk"],
        ["rooms", "bed", "Rooms"],
        ["payments", "wallet", "Billing & receipts"],
        ["calendar", "calendar", "Booking calendar"],
        ["maintenance", "info", "Maintenance"],
        ...(admin()
          ? [
              ["reports", "chart", "Reports"],
              ["team", "team", "Team & access"],
              ["settings", "info", "Resort settings"],
            ]
          : []),
      ].filter(([id]) => salesPages.includes(id) ? canRunOutlet(user, id) :
        ["rooms", "maintenance"].includes(id) ? isHousekeeping(user) : isFrontDesk(user))
    : [
        ["dashboard", "dashboard", "Explore & book"],
        ["reservations", "calendar", "My reservations"],
        ["payments", "wallet", "My payments"],
      ];
function workspaceNav(items) {
  const groups = [
    ["Operations", items.filter(([id]) => !salesPages.includes(id) && !["reports", "team", "settings"].includes(id))],
    ["Management", items.filter(([id]) => ["reports", "team", "settings"].includes(id))],
    ["Outlets", items.filter(([id]) => salesPages.includes(id))],
  ];
  const counts = {
    reservations: { n: state.reservations.filter(stay => !CLOSED.includes(stay.status)).length, label: "open bookings", alert: false },
    payments: { n: (state.paymentRequests || []).filter(p => p.status === "Pending").length, label: "pending payment reviews", alert: true },
    bar: { n: (state.outlets?.bar?.orders || []).filter(o => o.status === "Pending").length, label: "waiting bar pickups", alert: true },
    restaurant: { n: (state.diningReservations || []).filter(r => r.status === "Pending").length, label: "pending table requests", alert: true },
    rooms: { n: cleaningQueue(state.rooms, state.reservations).length, label: "rooms in cleaning queue", alert: true },
    maintenance: { n: (state.maintenance || []).filter(t => t.status !== "Resolved" && t.priority === "Urgent").length, label: "urgent repair tickets", alert: true },
  };
  return groups.filter(([label, links]) => links.length || label === "Operations").map(([label, links]) =>
    `<div class="workspace-nav-group"><p class="nav-label">${label}</p><nav aria-label="${label}">
      ${links.map(([id, glyph, name]) => {
        const badge = counts[id];
        const showBadge = badge && (id === "reservations" || badge.n > 0);
        return `<a href="#${id}" class="nav-link${page === id ? " active" : ""}" ${page === id ? 'aria-current="page"' : ""}>
        ${icon(glyph)}<span>${name}</span>${showBadge ? `<span class="nav-count${badge.alert && badge.n > 0 ? " waiting" : ""}" aria-label="${badge.n} ${badge.label}">${badge.n}</span>` : ""}
      </a>`;
      }).join("")}
      ${label === "Operations" ? `<button type="button" class="nav-link map-nav-button" data-action="resort-map" aria-haspopup="dialog">${icon("info")}<span>Resort map</span></button>` : ""}
    </nav></div>`
  ).join("");
}
function enterPortal(next) {
  const switched = lastPortal !== null && lastPortal !== next;
  lastPortal = next;
  if (!switched || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const target = next === "workspace" ? $(".main-content") : $(".compact-resort");
  target?.classList.add("portal-entering");
}
function render() {
  disposeResortGallery?.();
  disposeResortGallery = null;
  resortNavigation?.destroy();
  resortNavigation = null;
  dockObserver?.disconnect();
  if (setupRequired === null) return;
  if (setupRequired) {
    if (canCreateFirstAdmin) renderSetup();
    else app.innerHTML = `<main class="connection-error"><h1>Albichide is temporarily closed.</h1><p>The resort owner must configure the owner setup code or restore administrator access before opening.</p>${button("Check again", "reload", "", "primary")}</main>`;
    prepareForms(app);
    return;
  }
  if (
    page.startsWith("resort") ||
    (!user &&
      page !== "signin" &&
      page !== "reservations" &&
      page !== "payments") ||
    (user?.role === "Guest" && page === "dashboard")
  ) {
    renderResortPage();
    return;
  }
  if (!user) {
    renderAuth();
    prepareForms(app);
    return;
  }
  if (!staff()) {
    renderGuestPage();
    return;
  }

  const nav = navItems();
  if (!nav.some((x) => x[0] === page)) page = nav.find(([id]) => id === "dashboard")?.[0] || nav[0][0];
  const title = nav.find((x) => x[0] === page)[2];
  const heading = {
    bar: "Bar workspace",
    restaurant: "Restaurant workspace",
    souvenir: "Souvenir shop workspace",
    dashboard: "Resort overview",
    reservations: staff()
      ? "Guest reservations"
      : "Your reservations",
    stays: "Arrivals & departures",
    rooms: "Rooms & housekeeping",
    payments: staff()
      ? "Payments & receipts"
      : "Your payments & receipts.",
    reports: "Resort reports",
    team: "Your team",
    settings: "Resort settings",
    calendar: "Booking calendar",
    maintenance: "Maintenance",
  }[page];
  const changedPage = $(".main-content")?.dataset.page !== page;
  const outlet = salesPages.includes(page);
  const description = {
    dashboard: date(today(), { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + " · Philippine time",
    reservations: "Find bookings and check deposits.",
    restaurant: "Review table bookings, update the menu and record sales.",
    stays: "Track check-ins, check-outs and balances.",
    rooms: "Check which rooms are ready for guests.",
    payments: "Verify payments and print receipts.",
    reports: "Review payments and booked stays.",
    team: "Manage staff accounts and access.",
    settings: "Set payment instructions, contact details and cancellation terms.",
    calendar: "See bookings across rooms and dates.",
    maintenance: "Track repairs and follow up with staff.",
  }[page] || "Purchases charged to a room appear on the guest’s bill.";
  const actions = outlet || ["settings", "maintenance"].includes(page)
    ? ""
    : page === "rooms" ? (isHousekeeping(user) ? button("Print cleaning sheet", "print-cleaning-sheet", "", "secondary", "print") + button("Cleaning queue", "room-filter", "Housekeeping", "primary", "bed") : "")
    : !isFrontDesk(user) ? ""
    : page === "team" ? button("Add team member", "new-user", "", "primary", "plus")
    : page === "reports" ? ""
    : page === "payments" ? button("Review payments", "billing-review", "", "primary", "wallet")
    : page === "stays" ? button("Print shift sheet", "print-shift-sheet", "", "secondary", "print") + button("New reservation", "new-booking", "", "primary", "plus")
    : (["reservations", "calendar"].includes(page) ? button("Group booking", "new-group", "", "secondary", "team") : "")
      + button("New reservation", "new-booking", "", "primary", "plus");
  const content = outlet
    ? (page === "restaurant" ? diningQueue(state.diningReservations || []) : page === "bar" ? barQueue(state.outlets.bar.orders) : "") + outletWorkspace(page, state)
    : {
    calendar: () => calendarMarkup(state, calendarStart),
    maintenance: () => maintenanceMarkup(state),
    dashboard, reservations: reservationsPage, stays: staysPage, rooms: roomsPage,
    payments: paymentsPage, reports: reportsPage, team: teamPage, settings: settingsPage,
  }[page]();
  app.innerHTML = `<div class="app-shell">
    <aside class="sidebar" id="sidebar">
      <button type="button" class="close-menu" data-action="close-menu" aria-label="Close navigation">${icon("close")}</button>
      <a class="brand" href="#dashboard">${crest}<span>Albichide<small>RESORT & RETREAT</small></span></a>
      ${workspaceNav(nav)}
      <div class="sidebar-bottom"><button class="profile" data-action="account">
        <span class="avatar">${e(initials(user.name))}</span>
        <span><strong>${e(user.name)}</strong><small>${e(admin() ? "Administrator" : user.department || user.role)}</small></span>
        ${icon("down")}
      </button></div>
    </aside>
    <div class="menu-backdrop" data-action="close-menu"></div>
    <div class="main-shell">
      <header class="topbar">
        <div class="breadcrumb">
          <button class="icon-btn mobile-menu" data-action="mobile-menu" aria-controls="sidebar" aria-expanded="false" aria-label="Open navigation">${icon("menu")}</button>
          <span>Workspace</span>${icon("chevron")}<strong>${e(title)}</strong>
        </div>
        <div class="topbar-right">
          <a class="workspace-resort-link" href="#resort">View resort</a>
          ${button("Help", "help", "", "secondary", "info")}${themeButton()}
          <details class="quick-menu"><summary class="avatar small profile-trigger" aria-label="Workspace menu">${e(initials(user.name))}</summary>
            <div><button data-action="account">Account settings</button>
              ${isFrontDesk(user) ? '<button data-action="new-booking">New reservation</button><a href="#calendar">Booking calendar</a>' : ""}
              <button data-action="help">Help</button><button data-action="logout">Sign out</button>
            </div></details>
        </div>
      </header>
      <main class="main-content${outlet ? " outlet-view" : " operations-view"}" data-page="${e(page)}">
        <div class="page-heading"><div>${outlet ? `<p class="eyebrow">${e(title.toUpperCase())}</p>` : ""}
          <h1>${heading}</h1><p class="muted">${description}</p>
        </div>${actions}</div>
        ${content}
      </main>
    </div>
  </div>`;
  prepareForms(app);
  labelTables();
  if (changedPage) {
    $(".main-content").classList.add("page-arrival");
    reveal($(".main-content"));
  }
  enterPortal("workspace");
}
function renderResortPage() {
  const enteringResort = !app.querySelector(".compact-resort");
  const previousGallery = $("[data-resort-gallery]");
  app.innerHTML = renderResort({
    active: activeResortSection,
    rooms: publicRooms(),
    search: staySearch,
    availableIds: availableRoomIds,
    checked: searchChecked,
    user,
    themeButton: themeButton(),
    contact: receptionContact(),
    location: catalogue.location,
    directions: catalogue.directions,
    personalNextStep: user?.role === "Guest" ? guestNextStep() : "",
  });
  prepareForms(app);
  dockObserver?.disconnect();
  const dock = $(".booking-dock");
  if (dock) {
    dockObserver = new ResizeObserver(entries => {
      for (const entry of entries) document.documentElement.style.setProperty(
        entry.target.matches(".resort-header") ? "--resort-header-height" : "--booking-dock-height",
        `${entry.target.getBoundingClientRect().height}px`,
      );
    });
    dockObserver.observe(dock);
    const header = $(".resort-header");
    if (header) dockObserver.observe(header);
  }
  const form = $("#resort-search");
  if (!searchChecked && !Object.keys(validateStaySearch(staySearch)).length)
    queueMicrotask(() => { if (form?.isConnected) searchStays(form, {scroll:false, quiet:true}); });
  const root = $(".compact-resort");
  root.classList.toggle("is-entering", enteringResort);
  disposeResortGallery = mountResortGallery(root.querySelector("[data-resort-gallery]"), {
    photo: Number(previousGallery?.dataset.currentPhoto || 0),
  });
  if (enteringResort) reveal(root);
  enterPortal("resort");
  resortNavigation = createResortNavigation(root, {
    active: activeResortSection,
    onActive: section => { activeResortSection = section; },
    onRoute: hash => { page = hash.slice(1); },
  });
}
function guestStays() {
  const rows = state.reservations
    .filter(r => [r.id, r.roomId, roomOf(r).name, r.guest].some(value => value.toLowerCase().includes(query.trim().toLowerCase())))
    .sort((a,b) => {
      const aClosed = CLOSED.includes(a.status), bClosed = CLOSED.includes(b.status);
      if (aClosed !== bClosed) return aClosed ? 1 : -1;
      return aClosed ? byArrival(b,a) : byArrival(a,b);
    });
  if (!state.reservations.length) return `<section class="first-stay">
    <img src="assets/double-wide.jpg" alt="A double room with a timber ceiling" width="1300" height="867" decoding="async">
    <div><h2>No stays booked yet</h2><p>Choose your dates to compare rooms and nightly rates. You’ll see the full price and deposit before you reserve.</p>
    <a class="btn primary" href="#resort-book">Browse rooms</a></div></section>`;
  return `<div class="stay-history">
    <label class="search-field">${icon("search")}<input id="booking-search" data-filter="query" placeholder="Search by booking or room" value="${e(query)}" aria-label="Search reservations"></label>
    ${rows.length ? rows.map(r => {
      const room = roomOf(r), closed = CLOSED.includes(r.status);
      const next = pending(r.id) ? "Reception is checking your payment reference." :
        r.status === "Pending deposit" ? `${money(Math.max(0, round(r.deposit-paid(r))))} left to confirm your stay.` :
        r.status === "Confirmed" ? "Bring your booking reference to reception." :
        r.status === "Checked in" ? "Review your room charges before check-out." : "";
      return `<article class="stay-record">
        <img ${roomPhotoAttributes(room, "160px")} alt="" loading="lazy">
        <div class="record-body"><div>${pill(r.status)} <small>${e(r.id)}</small></div>
          <h2>${e(room.name)} · Room ${e(room.id)}</h2>
          <p>${displayStayDate(r.arrival)} – ${displayStayDate(r.departure)} · ${r.guests} guest${r.guests > 1 ? "s" : ""}</p>
          ${next ? `<p class="record-next">${e(next)}</p>` : ""}
        </div>
        <div class="record-action"><span>${closed ? "Paid" : "Balance"}</span><strong>${money(closed ? round(paid(r) - refunded(r)) : balance(r))}</strong>
          ${button(closed ? "View details" : "Manage stay", "folio", r.id, closed ? "secondary" : "primary")}</div>
      </article>`;
    }).join("") : empty("No matching stays", "Try a room name, number or booking reference.")}
  </div>`;
}

function upcoming(rows) {
  const stay = state.reservations.filter(r => !CLOSED.includes(r.status))
    .sort(byArrival)[0];
  const dining = nextDining(rows);
  if (!stay && !dining) return "";
  const deposit = stay && (pending(stay.id) ? "Payment under review" :
    stay.status === "Pending deposit" ? money(Math.max(0, round(stay.deposit-paid(stay)))) + " deposit due" :
    paid(stay) >= stay.deposit ? "Deposit covered" : "Balance " + money(balance(stay)));
  return `<section class="itinerary"><h2>Upcoming</h2>
    ${stay ? `<div><strong>Room ${e(stay.roomId)} · ${e(stay.status)}</strong>
      <p>${displayStayDate(stay.arrival)} – ${displayStayDate(stay.departure)}</p>
      <p>${deposit}</p></div>` : ""}${dining}</section>`;
}

function renderGuestPage() {
  const isPayments = page === "payments";
  if (!isPayments) page = "reservations";
  app.innerHTML = `<div class="editorial-site">${guestHeader({ user, themeButton: themeButton(), active: page })}
    <main class="guest-account-main"><div class="guest-page-heading">
      <div><p class="eyebrow">${e(user.name)} · GUEST ACCOUNT</p>
      <h1>${isPayments ? "Payments & receipts" : "My stays"}</h1>
      <p>${isPayments ? "Check your balance, track a payment or print a receipt." : "Manage your bookings, send a deposit reference and plan your arrival."}</p></div>
      <div class="dining-booking-actions">
        ${isPayments ? "" : '<button type="button" class="btn secondary" data-action="dining-list">My table bookings</button>'}
        ${isPayments || state.reservations.length ? '<a class="btn primary" href="#resort-book">Book a stay</a>' : ""}
      </div>
    </div>${isPayments ? paymentsPage() : `<div id="upcoming">${upcoming(state.diningReservations || [])}</div>` + guestStays()}</main>${guestFooter({ contact: receptionContact(), user })}</div>`;
  prepareForms(app);
  labelTables();
}
function labelTables() {
  // Preserve real column headings when ordinary tables stack on smaller screens.
  for (const table of app.querySelectorAll(".main-content table:not(.booking-calendar), .guest-account-main .table-scroll table")) {
    table.setAttribute("role", "table");
    for (const group of table.querySelectorAll("thead, tbody, tfoot")) group.setAttribute("role", "rowgroup");
    for (const row of table.rows) row.setAttribute("role", "row");
    for (const heading of table.querySelectorAll("th")) heading.setAttribute("role", "columnheader");
    for (const cell of table.querySelectorAll("td")) cell.setAttribute("role", "cell");
    const columns = [...table.querySelectorAll("thead th")].map(cell => cell.textContent);
    if (!columns.length) continue;
    for (const row of table.querySelectorAll("tbody tr")) {
      [...row.cells].forEach((cell,i) => { cell.dataset.heading = columns[i] || ""; });
    }
  }
}
function showRoomDetails(id) {
  const room = publicRooms().find((r) => r.id === id);
  if (!room)
    throw Error("That room is no longer listed. Please refresh the rooms.");
  openModal("Make yourself at home", roomDetailsMarkup(room), true);
  modal.classList.add("room-detail-modal");
}
function reserveRoom(id, requestedGuests = null) {
  const room = publicRooms().find((r) => r.id === id);
  if (!room) throw Error("Please choose a room.");
  const draft = {
    ...staySearch,
    guests: requestedGuests ?? Number(staySearch.guests),
    category: room.category,
    roomId: id,
  };
  if (draft.guests > room.capacity) throw Error(`This room holds up to ${room.capacity} guest${room.capacity === 1 ? "" : "s"}. Choose a larger room or explicitly change your guest count.`);
  if (requestedGuests !== null) {
    staySearch = normalizeStaySearch(draft);
    const form = $("#resort-search");
    if (form) form.elements.guests.value = draft.guests;
    storeStaySearch();
    paintRoomCollection();
  }
  const errors = validateStaySearch(draft);
  if (Object.keys(errors).length) {
    modal.close();
    const form = $("#resort-search");
    if (form) {
      for (const [key, message] of Object.entries(errors)) {
        form.elements[key].setAttribute("aria-invalid", "true");
        form.querySelector(`[data-error-for="${key}"]`).textContent = message;
      }
      form.elements[Object.keys(errors)[0]].focus();
    }
    return;
  }
  if (!user) {
    clearDiningIntent();
    pendingBooking = draft;
    try {
      sessionStorage.setItem("azure-pending-stay", JSON.stringify(draft));
    } catch {}
    modal.close();
    authTab = "login";
    page = "signin";
    location.hash = "signin";
    return;
  }
  showBooking(id, draft);
}
function storeStaySearch() {
  try {
    sessionStorage.setItem("azure-stay-search", JSON.stringify(staySearch));
  } catch {}
}
function sameSearch(a, b) {
  return a.arrival === b.arrival && a.departure === b.departure && Number(a.guests) === Number(b.guests) && normalizeStaySearch(a).category === normalizeStaySearch(b).category;
}
function paintRoomCollection({ animate = false } = {}) {
  const collection = $("#room-collection");
  if (!collection) return;
  const next = document.createElement("template");
  next.innerHTML = roomCollection({
    rooms: publicRooms(), search: staySearch, availableIds: availableRoomIds,
    checked: searchChecked, loading: searchLoading,
  });
  const comfort = collection.querySelector(".room-comfort");
  const oldResults = collection.querySelector(".room-results");
  const focused = document.activeElement;
  comfort.dataset.comfort = String(ROOM_CATEGORIES.indexOf(staySearch.category));
  for (const button of comfort.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.id === staySearch.category));
  }
  if (oldResults.contains(focused) && focused.dataset.action === "room-category") {
    [...comfort.querySelectorAll("button")].find(button => button.dataset.id === staySearch.category)?.focus({ preventScroll: true });
  }
  const status = collection.querySelector("#availability-status");
  status.textContent = next.content.querySelector("#availability-status").textContent;
  const nextResults = next.content.querySelector(".room-results");
  const cards = [...oldResults.querySelectorAll(".stay-card")];
  for (const nextCard of nextResults.querySelectorAll(".stay-card")) {
    const card = cards.find(item => item.dataset.roomType === nextCard.dataset.roomType);
    const photo = card.querySelector(".stay-photo");
    const nextPhoto = nextCard.querySelector(".stay-photo");
    if (photo.querySelector("img").getAttribute("src") !== nextPhoto.querySelector("img").getAttribute("src")) {
      nextPhoto.classList.toggle("results-entering", animate);
      photo.replaceWith(nextPhoto);
    }
    const body = nextCard.querySelector(".stay-card-body");
    body.classList.toggle("results-entering", animate);
    card.querySelector(".stay-card-body").replaceWith(body);
    nextCard.replaceWith(card);
  }
  nextResults.querySelector(".no-rooms-note")?.classList.toggle("results-entering", animate);
  oldResults.replaceWith(nextResults);
  if (!animate) reveal($(".compact-resort"));
}
async function searchStays(form, { scroll = true, quiet = false, animate = false } = {}) {
  clearTimeout(searchTimer);
  const request = ++searchRequest;
  const input = normalizeStaySearch(Object.fromEntries(new FormData(form)));
  const errors = validateStaySearch(input);
  for (const name of ["arrival", "departure", "guests"]) {
    const field = form.elements[name];
    field.setAttribute("aria-invalid", String(!quiet && !!errors[name]));
    form.querySelector(`[data-error-for="${name}"]`).textContent = quiet ? "" : errors[name] || "";
  }
  if (Object.keys(errors).length) {
    searchLoading = false;
    searchChecked = false;
    availableRoomIds = null;
    paintRoomCollection();
    if (!quiet) form.elements[Object.keys(errors)[0]]?.focus();
    return;
  }
  staySearch = input;
  storeStaySearch();
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  submit.querySelector("span").textContent = "Checking…";
  searchLoading = true;
  searchChecked = false;
  paintRoomCollection();
  try {
    const result = await api(`/availability?arrival=${encodeURIComponent(input.arrival)}&departure=${encodeURIComponent(input.departure)}`);
    if (request !== searchRequest || !form.isConnected || !sameSearch(input, staySearch)) return;
    availableRoomIds = result.rooms;
    searchChecked = true;
    $("#booking-search-message").textContent = "";
    if (scroll) resortNavigation?.navigate("#resort-rooms");
  } catch (err) {
    if (request === searchRequest && form.isConnected) {
      availableRoomIds = null;
      searchChecked = false;
      $("#booking-search-message").textContent = "We couldn’t check availability. Choose Check availability to retry, or contact reception.";
    }
  } finally {
    if (request === searchRequest && form.isConnected) {
      searchLoading = false;
      submit.disabled = false;
      submit.querySelector("span").textContent = "Find rooms";
      paintRoomCollection({ animate });
    }
  }
}
function prepareForms(root) {
  for (const form of root.querySelectorAll("form")) form.noValidate = true;
}
function validateField(field) {
  if (!field.willValidate) return true;
  const invalid = !field.validity.valid;
  field.setAttribute("aria-invalid", String(invalid));
  const label = field.closest("label");
  if (!label) return !invalid;
  let feedback = label.querySelector(".field-error");
  if (!feedback) {
    feedback = document.createElement("small");
    feedback.className = "field-error";
    feedback.id = `${field.form?.id || "form"}-${field.name}-feedback`;
    label.append(feedback);
    field.setAttribute("aria-describedby", feedback.id);
  }
  feedback.textContent = invalid ? field.validationMessage : "";
  return !invalid;
}
function validateForm(form) {
  let first;
  for (const field of form.elements) {
    if (!validateField(field) && !first) first = field;
  }
  if (first) {
    if (first.matches('input[autocomplete$="password"]')) flagPassword(first);
    else first.focus();
    return false;
  }
  return true;
}
function kpi(label, value, detail, ico, color = "blue") {
  const route = page === "dashboard" && ({bed:"rooms",calendar:"stays",key:"stays",wallet:"payments"})[ico];
  const filter = ico === "calendar" ? "today" : ico === "key" ? "departures" : "all";
  return `<article class="kpi" data-tone="${color}">${route ? `<a class="metric-link" href="#${route}" data-filter="${filter}" aria-label="View ${e(label.toLowerCase())}"></a>` : ""}<div class="kpi-top"><span>${label}</span><span class="kpi-icon ${color}">${icon(ico)}</span></div><strong>${value}</strong><p>${detail}</p></article>`;
}
function shiftTasks() {
  const cleaning = cleaningQueue(state.rooms, state.reservations);
  const requests = state.paymentRequests.filter(item => item.status === "Pending").length;
  const urgent = state.maintenance?.filter(ticket => ticket.status !== "Resolved" && ticket.priority === "Urgent").length || 0;
  const tasks = [
    ["wallet", "Payment reviews", requests, "payments"],
    ["bed", "Cleaning queue", cleaning.length, "rooms"],
    ["info", "Urgent repairs", urgent, "maintenance"],
  ];
  return `<section class="shift-tasks" aria-labelledby="shift-title">
    <h2 id="shift-title">Shift tasks</h2>
    ${tasks.map(([glyph, title, count, route]) => `<a href="#${route}" ${route === "rooms" ? 'data-action="open-queue"' : ""}>
      ${icon(glyph)}<span>${title}</span><strong class="${count ? "waiting" : ""}">${count}</strong>${icon("chevron")}
    </a>`).join("")}
  </section>`;
}

function dashboard() {
  const dateToday = today();
  const { inhouse: active, today: arrivals, departures } = frontDeskGroups(state.reservations, dateToday);
  const daily = buildReport(state, dateToday, dateToday);
  const pendingRepairs = (state.maintenance || []).filter(ticket => ticket.status !== "Resolved");
  const urgentRepairs = pendingRepairs.filter(ticket => ticket.priority === "Urgent").length;
  const ready = state.rooms.filter(room => room.condition === "Ready" && !active.some(stay => stay.roomId === room.id)).length;
  const awaiting = arrivals.filter(r => r.status === "Pending deposit").length;
  const setup = admin() && state.reservations.length === 0 ? `<section class="next-step">
    ${icon("info")}<div><h3>Before your first booking</h3><p>Check room rates, payment instructions and team access.</p></div>
    <a class="btn secondary" href="#settings">Resort settings</a><a class="btn secondary" href="#team">Add staff</a>
  </section>` : "";
  return `<section class="kpi-grid shift-metrics" aria-label="Today’s figures">
    ${kpi("Rooms occupied", `${active.length}<span class="kpi-denom"> / ${state.rooms.length}</span>`, `${ready} ready for check-in`, "bed")}
    ${kpi("Arrivals today", arrivals.length, `${arrivals.length-awaiting} confirmed · ${awaiting} awaiting deposit`, "calendar", "cyan")}
    ${kpi("Departures due", departures.length, `${departures.filter(r=>r.departure < dateToday).length} overdue`, "key", "purple")}
    ${kpi(admin() ? "Net collections" : "Room payments", money(admin() ? daily.net : daily.collected), admin() ? "Today, after refunds" : "Today, before refunds", "wallet", "green")}
  </section>
  <div class="shift-board">
  <section class="card arrivals-card"><div class="card-heading"><div><h3>Arrivals remaining <span class="count-chip">${arrivals.length}</span></h3>
    <p>${arrivals.length > 5 ? "Showing the first five arrivals for today" : "Today’s confirmed and pending bookings"}</p></div>
    <a class="text-link" href="#stays">Front desk ${icon("chevron")}</a></div>
    ${arrivals.length ? bookingTable(arrivals.slice(0,5)) : empty("No more arrivals due today", "Check the booking calendar for upcoming stays.")}
  </section>
  ${shiftTasks()}
  </div>
  ${setup}
  <section class="room-board card"><div class="card-heading"><h3>Room conditions</h3><a class="text-link" href="#rooms">Manage rooms</a></div>
    <div class="room-strip">${state.rooms.map(room => {
      const busy = active.some(stay => stay.roomId === room.id);
      const status = busy ? "Occupied" : room.condition;
      const tone = busy ? "blue" : status === "Ready" ? "green" : status === "Maintenance" ? "red" : "purple";
      return `<button data-tone="${tone}" data-action="manage-room" data-id="${e(room.id)}"><strong>${e(room.id)}</strong><span>${e(status)}</span></button>`;
    }).join("")}</div>
  </section>
  <div class="dashboard-grid">
  <section class="card"><div class="card-heading"><div><h3>Room payments</h3><p>Last 7 days · before refunds</p></div><span class="subtle-tag">PHP</span></div>${collectionChart()}</section>
  <section class="card room-snapshot"><div class="card-heading"><div><h3>Room status</h3><p>${state.rooms.length} rooms at Albichide</p></div><a href="#rooms" class="text-link">View rooms</a></div>
<div class="occupancy"><div class="occupancy-ring" style="--occupancy:${(active.length / state.rooms.length) * 100}%"><span><strong>${Math.round((active.length / state.rooms.length) * 100)}%</strong><small>occupied</small></span></div><div class="room-legend">${[
    ["Occupied", active.length, "blue"],
    ["Ready", ready, "green"],
    [
      "Housekeeping",
      state.rooms.filter((r) => ["Housekeeping", "Cleaning", "Inspection"].includes(r.condition)).length,
      "amber",
    ],
    [
      "Maintenance",
      state.rooms.filter((r) => r.condition === "Maintenance").length,
      "gray",
    ],
  ]
    .map(
      ([label, n, color]) =>
        `<div><span><i class="legend-dot ${color}"></i>${label}</span><strong>${n}</strong></div>`,
    )
    .join(
      "",
    )}</div></div><p class="shift-repairs"><a class="text-link" href="#maintenance">${pendingRepairs.length} open repair tickets</a> · ${urgentRepairs} urgent</p></section></div><div class="notice">${icon("info")}<p><strong>Before check-in</strong> Verify the 50% deposit and confirm the room is ready. Checked-out rooms go to the cleaning queue.</p></div>`;
}
function collectionChart() {
  const days = Array.from({ length: 7 }, (_, i) => shiftDate(today(), i - 6));
  const values = days.map((d) =>
    state.reservations
      .flatMap((r) => r.payments)
      .filter((p) => p.date === d)
      .reduce((s, p) => s + p.amount, 0),
  );
  const max = Math.max(1000, ...values) * 1.15,
    points = values.map((v, i) => `${i * 80},${140 - (v / max) * 125}`),
    sum = values.reduce((a, b) => a + b, 0);
  return `<div class="chart-total">${money(sum)}<span>over 7 days</span></div><div class="chart-wrap"><div class="chart-axis"><span>${money(max).replace(".00", "")}</span><span>${money(max / 2).replace(".00", "")}</span><span>₱0</span></div><div class="chart"><svg viewBox="0 0 480 150" preserveAspectRatio="none" role="img" aria-label="Seven day payment collections: ${days.map((d, i) => date(d) + " " + money(values[i])).join(", ")}"><defs><linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#569885" stop-opacity=".18"/><stop offset="100%" stop-color="#569885" stop-opacity=".01"/></linearGradient></defs><path d="M0 15H480M0 77H480M0 140H480" stroke="#e8eef3" stroke-dasharray="3 4"/><polygon points="0,140 ${points.join(" ")} 480,140" fill="url(#chart-fill)"/><polyline points="${points.join(" ")}" stroke="#448a78" stroke-width="2.5" fill="none" stroke-linejoin="round"/>${points.map((p) => `<circle cx="${p.split(",")[0]}" cy="${p.split(",")[1]}" r="3.5" fill="white" stroke="#448a78" stroke-width="2"/>`).join("")}</svg><div class="chart-labels">${days.map((d) => `<span>${date(d, { weekday: "short" })}</span>`).join("")}</div></div></div>`;
}
function guestNextStep() {
  const r = state.reservations
    .filter((x) => !CLOSED.includes(x.status))
    .sort(byArrival)[0];
  let title = "Start with a room you love",
    detail =
      "Choose your dates, room, and guest count. You’ll see the complete accommodation cost before reserving.";
  if (!r) return "";
  if (r) {
    title =
      pending(r.id) ? "Your payment is under review" :
      r.status === "Pending deposit"
        ? "Next: submit your 50% deposit"
        : r.status === "Confirmed"
          ? "Your stay is confirmed"
          : "Enjoy your stay — view your room bill";
    detail = pending(r.id)
      ? "Your payment is waiting for staff verification. You do not need to submit it again."
      : r.status === "Pending deposit"
        ? `Open ${r.id} and submit a payment reference for ${money(r.deposit - paid(r))}.`
        : r.status === "Confirmed"
          ? `Bring your booking reference ${r.id} to reception on ${date(r.arrival)}. Staff will complete check-in.`
          : "Room extras appear on your bill. Settle any balance before staff complete check-out.";
  }
  return `<section class="next-step">${icon("info")}<div><h3>${e(title)}</h3><p>${e(detail)}</p></div>${button(r ? "Open my stay" : "Choose a room", r ? "folio" : "new-booking", r?.id || "", "primary")}</section>`;
}
function bookingTable(rows) {
  if (!rows.length)
    return query ? empty("No matching reservations", "Try another guest name, booking number, or room.") : empty("No reservations yet", "Your reservations will appear here.");
  return `<div class="table-scroll"><table class="booking-list"><thead><tr><th>Guest & reservation</th><th>Room</th><th>Stay dates</th><th>Status</th><th>Balance</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${rows.map((r) => `<tr><td><div class="guest-cell"><span class="avatar ${Number(r.roomId) % 2 ? "sand" : "aqua"}">${e(initials(r.guest))}</span><span><strong>${e(r.guest)}</strong><small>${e(r.id)}${r.groupId ? " · " + e(r.groupId) : ""} · ${r.guests} guest${r.guests > 1 ? "s" : ""}</small></span></div></td><td><strong>${e(roomOf(r).name)}</strong><small>Room ${e(r.roomId)} · ${e(roomOf(r).type)}</small></td><td><strong>${date(r.arrival)} – ${date(r.departure)}</strong><small>${r.nights} night${r.nights > 1 ? "s" : ""}</small></td><td>${pill(r.status)}</td><td><strong>${CLOSED.includes(r.status) && r.status !== "Checked out" ? '<span class="muted">Closed</span>' : money(balance(r))}</strong><small>${paid(r) ? money(paid(r)) + " paid" : "Deposit not received"}</small></td><td><button class="table-btn" data-action="folio" data-id="${e(r.id)}" aria-label="View reservation ${e(r.id)}">View</button></td></tr>`).join("")}</tbody></table></div>`;
}
function reservationsPage() {
  const rows = state.reservations
    .filter((r) =>
      (r.guest + " " + r.id + " " + r.roomId)
        .toLowerCase()
        .includes(query.toLowerCase()),
    )
    .sort(byArrival);
  return `<section class="card"><div class="toolbar"><label class="search-field">${icon("search")}<input id="booking-search" data-filter="query" placeholder="Search guest, booking, or room…" value="${e(query)}" aria-label="Search reservations"></label><span class="muted">${rows.length} reservation${rows.length !== 1 ? "s" : ""}</span></div>${bookingTable(rows)}</section><div class="notice">${icon("info")}<p><strong>Reservation deposit</strong> Pay 50% of the room and bedding to confirm. Settle the rest and any room charges before check-out.</p></div>`;
}
function staysPage() {
  const groups = frontDeskGroups(state.reservations);
  const { arrivals, inhouse } = groups;
  const tabs = [["all", "All activity", arrivals.length + inhouse.length], ["today", "Arrivals today", groups.today.length], ["departures", "Departures due", groups.departures.length], ["stayovers", "Stayovers", groups.stayovers.length]];
  const selected = tabs.find(tab => tab[0] === deskFilter) || tabs[0];
  const activity = deskFilter === "all"
    ? `<section class="card"><div class="card-heading"><div><h3>Arrivals & check-in</h3><p>Open a stay to verify the deposit and check in</p></div></div>${arrivals.length ? bookingTable(arrivals) : empty("No arrivals waiting", "Upcoming guests will appear here on their arrival date.")}</section><section class="card"><div class="card-heading"><div><h3>In-house & check-out</h3><p>Open a stay to view charges or complete check-out</p></div></div>${inhouse.length ? bookingTable(inhouse) : empty("No guests checked in", "Current stays will appear here after check-in.")}</section>`
    : `<section class="card"><div class="card-heading"><h3>${selected[1]}</h3></div>${groups[deskFilter].length ? bookingTable(groups[deskFilter]) : empty("Nothing waiting here", "Choose another view to see more resort activity.")}</section>`;
  return `<section class="kpi-grid three">${kpi("Confirmed arrivals", arrivals.filter(r => r.status === "Confirmed").length, "Today and earlier arrivals still due", "calendar")}${kpi("In-house guests", inhouse.reduce((sum, r) => sum + r.guests, 0), `${inhouse.length} occupied rooms`, "team", "green")}${kpi("Departures due", groups.departures.length, "Settle bills before checking out", "key", "purple")}</section><div class="filter-tabs desk-filters" role="group" aria-label="Front desk views">${tabs.map(([id, label, count]) => `<button type="button" data-action="desk-filter" data-id="${id}" class="${id === deskFilter ? "active" : ""}" aria-pressed="${id === deskFilter}">${label} (${count})</button>`).join("")}</div>${activity}`;
}
function roomsPage() {
  let rows = state.rooms.filter(
    (r) =>
      roomFilter === "All rooms" ||
      r.category === roomFilter ||
      r.type === roomFilter || r.condition === roomFilter,
  );
  const queue = cleaningQueue(state.rooms, state.reservations);
  const queueNote = roomFilter === "Housekeeping" ? `<div class="notice compact"><p>Rooms with the earliest confirmed arrivals come first. Mark each room ready after inspection.</p></div>` : "";
  if (roomFilter === "Housekeeping") rows = queue.map(entry => entry.room);
  const roomStyles = [...ROOM_CATEGORIES, ...ROOM_STYLES.map(style => style.type)];
  return `<div class="filter-tabs room-filters" role="group" aria-label="Filter rooms">${["All rooms", "Housekeeping", "Maintenance"].map((f) => `<button class="${f === roomFilter ? "active" : ""}" aria-pressed="${f === roomFilter}" data-action="room-filter" data-id="${e(f)}">${f === "Housekeeping" ? `Cleaning queue (${queue.length})` : e(f)}</button>`).join("")}
    <select id="room-style" aria-label="Filter rooms by type or comfort"><option value="All rooms">Type or comfort</option>
      ${roomStyles.map(style => `<option ${roomFilter === style ? "selected" : ""} value="${e(style)}">${style === "Company" ? "Group" : e(style)}</option>`).join("")}
    </select></div>${queueNote}${!rows.length ? roomFilter === "Housekeeping" ? empty("Cleaning queue is clear", "Rooms appear here after check-out.") : empty("No rooms in this view", "Choose another room filter.") : ""}<div class="room-grid">${rows
    .map((r) => {
      const occupied = state.reservations.some(
        (b) => b.roomId === r.id && b.status === "Checked in",
      );
      return `<article class="room-card"><div class="room-image"><img ${roomPhotoAttributes(r, "(max-width: 680px) 48vw, 380px")} alt="Illustrative ${e(roomLayout[r.type])}" loading="lazy"><span class="photo-label">Room style photo</span><span class="room-number">${e(r.id)}</span>${pill(occupied ? "Checked in" : r.condition)}</div><div class="room-card-body"><p class="eyebrow">${e(r.type === "Company" ? "Group" : r.type)}</p><h3>${e(r.name)}</h3><p class="room-layout">${e(roomLayout[r.type])}</p>${roomFilter === "Housekeeping" ? `<p class="room-next-arrival">${queue.find(entry => entry.room.id === r.id)?.nextArrival ? "Next arrival: " + date(queue.find(entry => entry.room.id === r.id).nextArrival) : "No confirmed arrival waiting"}</p>` : ""}<p class="room-features">${icon("sun")}${e(r.category)} <span>·</span> Up to ${r.capacity}</p><div class="room-bottom"><span><strong>${money(r.rate)}</strong><small> / night</small></span>${button("Manage", "manage-room", r.id, "secondary")}</div></div></article>`;
    })
    .join("")}</div>`;
}
function paymentsPage() {
  const receipts = state.reservations
    .flatMap((r) => r.payments.map((p) => ({ ...p, r })))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const requests = (state.paymentRequests || []).filter(
    (p) => p.status === "Pending",
  );
  const collection = receipts.reduce((s, p) => s + p.amount, 0),
    refunds = state.reservations.reduce((s, r) => s + refunded(r), 0),
    due = state.reservations
      .filter((r) => !CLOSED.includes(r.status))
      .reduce((s, r) => s + balance(r), 0);
  return `<section class="kpi-grid three">${kpi("Payments recorded", money(collection), "All recorded receipts, before refunds", "wallet")}${kpi("Outstanding balance", money(due), "Active bookings only", "clock", "purple")}${kpi("Refunds recorded", money(refunds), "Approved refunds on closed bookings", "chart", "green")}</section>${requests.length ? `<section class="card" tabindex="-1" id="payment-review"><div class="card-heading"><div><h3>Payment verification <span class="count-chip">${requests.length}</span></h3><p>${staff() ? "Verify the money was received before approving." : "Your reference has been submitted for staff verification."}</p></div></div><div class="table-scroll"><table><thead><tr><th>Booking</th><th>Method & reference</th><th>Amount</th><th>Status</th><th>Review</th></tr></thead><tbody>${requests.map((p) => `<tr><td><strong>${e(booking(p.reservationId)?.guest)}</strong><small>${e(p.reservationId)}</small></td><td>${e(p.method)}<small>${e(p.reference)}</small></td><td><strong>${money(p.amount)}</strong></td><td>${pill(p.status)}</td><td>${staff() ? button("Review", "review-payment", p.id, "table-btn") : button("View stay", "folio", p.reservationId, "table-btn")}</td></tr>`).join("")}</tbody></table></div></section>` : ""}<section class="card" tabindex="-1" id="receipt-list"><div class="card-heading"><div><h3>Payment receipts</h3><p>A receipt is created for every verified payment</p></div>${staff() ? button("Export CSV", "export-payments", "", "secondary", "download") : ""}</div>${receipts.length ? `<div class="table-scroll"><table><thead><tr><th>Receipt</th><th>Guest / booking</th><th>Date</th><th>Method</th><th>Amount</th><th>Receipt</th></tr></thead><tbody>${receipts.map((p) => `<tr><td><strong>${e(p.id)}</strong></td><td>${e(p.r.guest)}<small>${e(p.r.id)}</small></td><td>${date(p.date)}</td><td>${e(p.method)}</td><td><strong>${money(p.amount)}</strong></td><td>${button("Print", "receipt", p.r.id + ":" + p.id, "table-btn", "print")}</td></tr>`).join("")}</tbody></table></div>` : empty("No payments recorded", "Verified payments will appear here.")}</section>${admin() ? refundTable() : ""}`;
}
function refundTable() {
  const rows = state.reservations.filter(
    (r) =>
      ["Cancelled", "No-show"].includes(r.status) && paid(r) - refunded(r) > 0,
  );
  if (!rows.length) return "";
  return `<section class="card"><div class="card-heading"><div><h3>Closed bookings with funds held</h3><p>Review the resort’s agreed cancellation policy before issuing a refund.</p></div></div><div class="table-scroll"><table><thead><tr><th>Guest</th><th>Status</th><th>Amount held</th><th>Review</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${e(r.guest)}<small>${e(r.id)}</small></td><td>${pill(r.status)}</td><td>${money(paid(r) - refunded(r))}</td><td>${button("Review refund", "refund", r.id, "table-btn")}</td></tr>`).join("")}</tbody></table></div></section>`;
}
function reportData() {
  return buildReport(state, reportFrom, reportTo);
}
function reportsPage() {
  const data = reportData();
  return `<form class="card report-filter" id="report-filter">${errorMarkup}
    <label>From<input type="date" name="from" value="${reportFrom}" required></label>
    <label>To<input type="date" name="to" value="${reportTo}" required></label>
    <button class="btn primary" type="submit">Apply dates</button>
    </form>
    ${reportAnalytics(data)}
    <div class="report-tools">
    ${button("Print or save PDF", "print-report", "", "secondary", "print")}
    ${button("Export bookings", "export-bookings", "", "secondary", "download")}
    ${button("Export daily totals", "export-daily", "", "secondary", "download")}
    </div>
    <section class="card"><div class="card-heading"><div><h3>Arrivals in this period</h3><p>${e(data.period)}</p></div></div>${bookingTable(data.stays)}</section>`;
}
function settingsPage() {
  const settings = state.settings || {};
  return `<section class="card settings-card"><form id="settings-form"><p class="form-error" role="alert" hidden></p><label>Reception contact details<input name="contact" maxlength="200" value="${e(settings.contact || "")}" placeholder="Phone, email, or reception instructions"></label><label>Resort location<input name="location" maxlength="200" value="${e(settings.location || "")}"></label><label>Directions link<input type="url" name="directions" maxlength="500" value="${e(settings.directions || "")}" placeholder="https://…"></label><label>Payment instructions for guests<textarea name="paymentInstructions" rows="5" maxlength="2000" required>${e(settings.paymentInstructions || "")}</textarea><small>Enter only payment receiving details intended for guests. Never enter passwords or access keys.</small></label><label>Cancellation and refund policy<textarea name="cancellationPolicy" rows="4" maxlength="1000" required>${e(settings.cancellationPolicy || "")}</textarea></label><button type="submit" class="btn primary">Save resort settings</button></form><p style="margin-top:16px"><a class="btn secondary" href="/api/backups/latest">Download database backup</a></p></section>`;
}
function teamPage() {
  return `<section class="card"><div class="card-heading"><div><h3>Team members</h3><p>Guests see their own bookings. Employees help with daily resort work.</p></div>${button("View activity", "audit", "", "secondary", "clock")}</div><div class="table-scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Access</th><th>Action</th></tr></thead><tbody>${users
    .map(
      (u) =>
        `<tr><td><strong>${e(u.name)}</strong></td><td>${e(u.email)}</td><td><span class="subtle-tag">${e(u.role)}${u.role === "Employee" ? " · " + e(u.department) : ""}</span></td><td>${pill(
          u.enabled ? "Ready" : "Cancelled",
        )
          .replace("Ready", "Enabled")
          .replace(
            "Cancelled",
            "Disabled",
          )}</td><td><div class="outlet-actions">${button("Edit / reset", "edit-user", u.id, "table-btn")}${u.id === user.id ? '<span class="muted">Your account</span>' : button(u.enabled ? "Disable" : "Enable", "toggle-user", u.id, "table-btn")}</div></td></tr>`,
    )
    .join("")}</tbody></table></div></section><div class="permission-grid">${[
    [
      "Guest",
      "Browse rooms, reserve, submit payment references, view own receipts, cancel upcoming stays.",
    ],
    [
      "Employee",
      "Manage reservations, verify payments, check guests in/out, record charges, update housekeeping.",
    ],
    [
      "Admin",
      "All employee permissions, plus room rates, staff access, financial reports, refunds, and activity logs.",
    ],
  ]
    .map(
      ([role, detail]) =>
        `<section class="card"><h3>${role}</h3><p class="muted">${detail}</p></section>`,
    )
    .join("")}</div>`;
}

function bookingCoolingLabel(category) {
  return category === ROOM_CATEGORIES[1] ? "No A/C" : category;
}
function bookingRoomOption(room, selectedId) {
  return `<option value="${e(room.id)}"${room.id === selectedId ? " selected" : ""}>${e(room.name)} · ${e(room.id)} · ${e(bookingCoolingLabel(room.category))} · ${money(room.rate)}/night · up to ${room.capacity}</option>`;
}
function showBooking(roomId = "", draft = {}) {
  openModal(
    staff() ? "New reservation" : "Plan your stay",
    `<form id="booking-form"><p class="form-error" role="alert" hidden></p><div class="booking-columns"><div><div class="form-grid">${staff() ? '<label>Guest full name<input name="guest" required maxlength="80" placeholder="Guest’s full name"></label><label>Email (optional)<input name="email" type="email" maxlength="150" placeholder="guest@example.com"></label>' : `<div class="full-span notice compact">${icon("team")}<span>Booking for <strong>${e(user.name)}</strong> · ${e(user.email)}</span></div>`}<label>Mobile number<input name="phone" type="tel" required maxlength="40" value="${e(staff() ? "" : user.phone)}" placeholder="09XX XXX XXXX"></label><label>Number of guests<input name="guests" type="number" min="1" max="12" value="1" required></label><label>Check-in date<input name="arrival" type="date" min="${today()}" value="${today()}" required></label><label>Check-out date<input name="departure" type="date" min="${shiftDate(today(), 1)}" value="${shiftDate(today(), 1)}" required></label><label>Room comfort<select name="category"><option value="">All categories</option>${ROOM_CATEGORIES.map(category => `<option value="${category}">${bookingCoolingLabel(category)}</option>`).join("")}</select></label><label>Room type<select name="type"><option value="">All types</option>${["Single", "Double / Couple", "Family", "Company"].map((t) => `<option value="${e(t)}">${e(t === "Company" ? "Group / company" : t)}</option>`).join("")}</select></label><label class="full-span">Available room<select name="roomId" required>${state.rooms.map(room => bookingRoomOption(room, roomId)).join("")}</select><small id="availability-note" role="status">Checking available rooms…</small><small id="room-match-note" role="status" hidden></small></label></div><details class="booking-extras"><summary>Extra bedding & requests</summary><p class="muted small-text">Optional, except a mattress or bed for a fifth Family guest. Prices are per night.</p><div class="addon-grid">${ADDONS.map((a) => `<label>${a.name}<small>${money(a.rate)} / night</small><select name="${a.id}"><option value="0">None</option><option value="1">1</option><option value="2">2</option></select></label>`).join("")}</div><label>Requests or notes (optional)<textarea name="notes" maxlength="400" rows="2" placeholder="Anything we can prepare for your stay?"></textarea></label></details>${staff() ? `<label class="checkbox-label"><input type="checkbox" name="recordDeposit"> Record the 50% deposit now (already received)</label><div class="form-grid"><label>Payment method<select name="method"><option>Cash</option><option>GCash</option><option>Bank transfer</option><option>Card</option></select></label><label>Reference (required for non-cash)<input name="reference" maxlength="100" placeholder="Verified transaction reference"></label></div>` : ""}</div><aside class="quote-panel" id="booking-summary"></aside></div><div class="modal-footer"><span class="muted small-text">${staff() ? "Unpaid holds expire after 24 hours unless a payment is under review." : "Your reservation stays pending until staff verify the 50% deposit."}</span><button class="btn primary" type="submit">${staff() ? "Save reservation" : "Reserve this stay"}</button></div></form>`,
    true,
  );
  const form = $("#booking-form");
  if (draft.arrival) form.elements.arrival.value = draft.arrival;
  if (draft.departure) form.elements.departure.value = draft.departure;
  if (draft.guests) form.elements.guests.value = draft.guests;
  const preferredRoom = state.rooms.find((r) => r.id === roomId);
  form.elements.category.value = preferredRoom?.category || normalizeStaySearch(draft).category;
  if (preferredRoom) form.elements.type.value = preferredRoom.type;
  let request = 0, checking = true, autoMatch = true, automaticMattress = false;
  let preferredSelection = roomId || form.elements.roomId.value;
  const matchNote = form.querySelector("#room-match-note");
  const submit = form.querySelector('[type="submit"]');
  function reconcileBedding(room) {
    const needsMattress = familyMattressRequired(room, form.elements.guests.value);
    if (automaticMattress && !needsMattress) {
      form.elements.mattress.value = "0";
      automaticMattress = false;
    }
    if (needsMattress && Number(form.elements.mattress.value) + Number(form.elements.bed.value) === 0) {
      form.elements.mattress.value = "1";
      automaticMattress = true;
    }
    if (needsMattress) form.querySelector(".booking-extras").open = true;
  }
  async function availability() {
    const version = ++request;
    checking = true;
    submit.disabled = true;
    preferredSelection = form.elements.roomId.value || preferredSelection;
    form.elements.roomId.innerHTML = '<option value="">Finding a room…</option>';
    form.elements.roomId.disabled = true;
    form.querySelector("#availability-note").textContent = "Checking available rooms…";
    matchNote.hidden = true;
    updateQuote();
    const a = form.elements.arrival.value, b = form.elements.departure.value;
    try {
      nights(a, b);
      if (a < today()) throw Error("Choose today or a later check-in date.");
      const guests = Number(form.elements.guests.value);
      if (!Number.isInteger(guests) || guests < 1 || guests > 12) throw Error("Please enter 1–12 guests.");
      const [data, latestCatalogue] = await Promise.all([
        api(`/availability?arrival=${encodeURIComponent(a)}&departure=${encodeURIComponent(b)}`),
        api("/catalogue"),
      ]);
      if (version !== request || !form.isConnected || $("#booking-form") !== form) return;
      state.rooms = latestCatalogue.rooms;
      const result = matchBookingRoom(state.rooms, data.rooms, {
        guests, category: form.elements.category.value, type: form.elements.type.value,
        selectedId: preferredSelection,
      }, { autoMatch });
      if (result.selectedId && autoMatch) form.elements.type.value = result.type;
      form.elements.roomId.innerHTML = result.rooms.length ? result.rooms.map(room => bookingRoomOption(room, result.selectedId)).join("") : '<option value="">No matching room</option>';
      preferredSelection = result.selectedId;
      const chosen = state.rooms.find(r => r.id === result.selectedId);
      reconcileBedding(chosen);
      const notes = [];
      if (result.changedType) notes.push(`We selected a ${result.type === "Company" ? "group" : result.type.toLowerCase()} room for ${guests} guests.`);
      if (automaticMattress) notes.push("One mattress was added for the fifth guest. Its price is shown in your total.");
      matchNote.textContent = notes.join(" ");
      matchNote.hidden = !notes.length;
      const category = form.elements.category.value;
      const otherComfortAvailable = !result.rooms.length && category && state.rooms.some(r => data.rooms.includes(r.id) && r.condition !== "Maintenance" && r.category !== category && (!form.elements.type.value || r.type === form.elements.type.value) && r.capacity >= guests);
      form.querySelector("#availability-note").textContent = result.rooms.length
        ? `${result.rooms.length} room${result.rooms.length === 1 ? "" : "s"} available for your stay`
        : otherComfortAvailable ? "No room fits in this category. Try the other room category or different dates."
        : "No room matches these choices. Try another room type or different dates.";
      autoMatch = false;
      checking = false;
      form.elements.roomId.disabled = !result.rooms.length;
      updateQuote();
    } catch (err) {
      if (version !== request || !form.isConnected) return;
      checking = false;
      form.elements.roomId.innerHTML = '<option value="">Choose a room</option>';
      form.elements.roomId.disabled = true;
      form.querySelector("#availability-note").textContent = err.message;
      updateQuote();
    }
  }
  function updateQuote() {
    const summary = form.querySelector("#booking-summary");
    if (!summary) return;
    submit.disabled = true;
    delete form.dataset.quotedRate;
    if (checking) {
      summary.innerHTML = '<p class="muted" role="status">Finding a room for your stay…</p>';
      return;
    }
    try {
      const r = state.rooms.find(r => r.id === form.elements.roomId.value);
      if (!r) throw Error("Your room and total will appear here once a room is available.");
      const guests = Number(form.elements.guests.value);
      if (!Number.isInteger(guests) || guests < 1 || guests > r.capacity) throw Error("Please choose a room that fits everyone.");
      const addons = Object.fromEntries(ADDONS.map(a => [a.id, Number(form.elements[a.id].value)]));
      if (familyMattressRequired(r, guests) && addons.mattress + addons.bed < 1) throw Error("Please add a mattress or extra bed for the fifth guest.");
      const q = quote(r, form.elements.arrival.value, form.elements.departure.value, addons);
      form.dataset.quotedRate = String(r.rate);
      submit.disabled = false;
      summary.innerHTML = `<img class="quote-photo" ${roomPhotoAttributes(r, "450px")} alt=""><p class="eyebrow">YOUR STAY</p><h3>${e(r.name)}</h3><p class="muted">Room ${r.id} · ${e(r.type === "Company" ? "Group" : r.type)}<br>${e(bookingCoolingLabel(r.category))} · Up to ${r.capacity} guest${r.capacity === 1 ? "" : "s"}</p><div class="quote-line"><span>${q.nights} night${q.nights > 1 ? "s" : ""} × ${money(r.rate)}</span><strong>${money(q.roomTotal)}</strong></div><div class="quote-line"><span>Extra bedding</span><strong>${money(q.extras)}</strong></div><div class="quote-line quote-total"><span>Stay total</span><strong>${money(q.accommodation)}</strong></div><div class="deposit-box"><span>50% reservation deposit</span><strong>${money(q.deposit)}</strong><small>To confirm your reservation</small></div><p class="small-text muted">Pay the remaining ${money(q.accommodation - q.deposit)}, plus any later room charges, before check-out.</p>`;
    } catch (err) {
      summary.innerHTML = `<p class="muted" role="status">${e(err.message)}</p>`;
    }
  }
  function handleBookingInput(ev) {
    const name = ev.target.name;
    if (["mattress", "bed"].includes(name)) {
      if (name === "bed" && automaticMattress && Number(form.elements.bed.value) > 0) form.elements.mattress.value = "0";
      automaticMattress = false;
      matchNote.hidden = true;
    }
    if (["arrival", "departure", "category", "type", "guests"].includes(name)) {
      if (name === "guests") autoMatch = true;
      if (name === "type") autoMatch = false;
      try {
        if (name === "arrival" && form.elements.departure.value <= form.elements.arrival.value) form.elements.departure.value = shiftDate(form.elements.arrival.value, 1);
        form.elements.departure.min = shiftDate(form.elements.arrival.value, 1);
      } catch {}
      availability();
    } else {
      if (name === "roomId") {
        preferredSelection = form.elements.roomId.value;
        reconcileBedding(state.rooms.find(r => r.id === preferredSelection));
      }
      updateQuote();
    }
  }
  form.addEventListener("input", ev => { if (ev.target.tagName !== "SELECT") handleBookingInput(ev); });
  form.addEventListener("change", ev => { if (ev.target.tagName === "SELECT") handleBookingInput(ev); });
  availability();
}
function showFolio(id) {
  const r = booking(id),
    room = roomOf(r),
    closed = CLOSED.includes(r.status),
    eligible =
      staff() &&
      r.status === "Confirmed" &&
      r.arrival <= today() &&
      r.departure > today();
  const requests = (state.paymentRequests || []).filter(
    (p) => p.reservationId === id,
  );
  openModal(
    `Stay ${r.id}`,
    `${
      !staff() && !CLOSED.includes(r.status)
        ? `<ol class="flow-steps" aria-label="Your booking progress">${[
            "Reserved",
            "Deposit verified",
            "Checked in",
            "Bill settled",
            "Checked out",
          ]
            .map((label, i) => {
              const stage =
                r.status === "Pending deposit"
                  ? 0
                  : r.status === "Confirmed"
                    ? 1
                    : r.status === "Checked in"
                      ? balance(r) === 0
                        ? 3
                        : 2
                      : 4;
              return `<li class="${i < stage ? "done" : ""}" ${i === stage ? 'aria-current="step"' : ""}>${e(label)}</li>`;
            })
            .join("")}</ol>`
        : ""
    }<div class="folio-top"><div><h3>${e(r.guest)}</h3><p>${e(room.name)} · Room ${r.roomId} · ${r.guests} guest${r.guests > 1 ? "s" : ""}</p><p>${date(r.arrival, { month: "long", day: "numeric", year: "numeric" })} – ${date(r.departure, { month: "long", day: "numeric", year: "numeric" })} · ${r.nights} night${r.nights === 1 ? "" : "s"}</p></div>${pill(r.status)}</div>${r.groupId ? `<p class="muted">Group booking ${e(r.groupId)}</p>` : ""}${r.status === "Pending deposit" && !paid(r) && !pending(r.id) && Number.isFinite(expiryOf(r)) ? `<p class="muted">Deposit due ${new Intl.DateTimeFormat("en-PH", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Manila" }).format(expiryOf(r))} Philippine time.</p>` : ""}${r.preArrival ? `<div class="notice compact"><p><strong>Arrival details sent</strong> ${e(r.preArrival.eta || "Time to be confirmed")} ${e(r.preArrival.notes)}</p></div>` : ""}${splitSummary(r, isFrontDesk(user))}${r.returningPreferences ? `<div class="notice compact"><p><strong>Guest’s saved preferences</strong> ${e(r.returningPreferences)}</p></div>` : ""}${r.notes ? `<div class="notice compact">${icon("info")}<p>${e(r.notes)}</p></div>` : ""}${r.status === "Checked in" && r.departure < today() ? '<div class="notice warning"><p>This stay is overdue. The room remains blocked. Review any extra-night charges with the guest before check-out.</p></div>' : ""}${eligible && room.condition !== "Ready" ? `<div class="notice warning"><p>Room ${e(room.id)} is currently marked <strong>${e(room.condition)}</strong>. Mark it Ready in Rooms before checking the guest in.</p></div>` : ""}<div class="folio-summary"><div><small>Room & booked bedding</small><strong>${money(r.accommodation)}</strong></div><div><small>Paid</small><strong>${money(paid(r))}</strong></div><div><small>${closed && r.status !== "Checked out" ? "Funds held after refunds" : "Outstanding balance"}</small><strong>${money(closed && r.status !== "Checked out" ? paid(r) - refunded(r) : balance(r))}</strong></div></div><div class="bill-lines"><div><span>${r.nights} night${r.nights === 1 ? "" : "s"} × ${money(r.rate)}</span><strong>${money(r.roomTotal)}</strong></div>${r.extras ? `<div><span>Booked bedding / mattresses / beds</span><strong>${money(r.extras)}</strong></div>` : ""}${r.charges.map((c) => `<div><span>${e(c.description)} <small>${c.quantity} × ${money(c.unitPrice)} · ${e(c.source)}</small></span><strong>${money(c.quantity * c.unitPrice)}</strong></div>`).join("")}${(r.discounts || []).map((d) => `<div><span>Discount: ${e(d.label)}${d.reference ? ` <small>ID ${e(d.reference)}</small>` : ""}</span><strong>−${money(d.amount)}</strong></div>`).join("")}<div class="bill-total"><span>Bill total</span><strong>${money(total(r))}</strong></div></div>${r.payments.length ? `<h3 class="form-section-title">Verified payments</h3><div class="bill-lines">${r.payments.map((p) => `<div><span>${e(p.id)} <small>${date(p.date)} · ${e(p.method)}${p.reference ? " · " + e(p.reference) : ""}</small></span><strong>${money(p.amount)}</strong>${button("Receipt", "receipt", r.id + ":" + p.id, "table-btn")}</div>`).join("")}</div>` : ""}${requests.length ? `<h3 class="form-section-title">Payment submissions</h3>${requests.map((p) => `<div class="request-line"><span>${e(p.method)} · ${e(p.reference)} · ${money(p.amount)}</span>${pill(p.status)}</div>`).join("")}` : ""}${r.refunds?.length ? `<h3 class="form-section-title">Recorded refunds</h3>${r.refunds.map((p) => `<p>${date(p.date)} · ${money(p.amount)} · ${e(p.reason)}</p>`).join("")}` : ""}${r.history?.length ? `<h3 class="form-section-title">Stay changes</h3><div class="bill-lines">${r.history.slice(-5).reverse().map((h) => `<div><span>Room ${e(h.from.roomId)} → ${e(h.to.roomId)} <small>${e(h.from.arrival)}–${e(h.from.departure)} → ${e(h.to.arrival)}–${e(h.to.departure)}</small></span><small>${e(new Date(h.at).toLocaleString("en-PH"))}</small></div>`).join("")}</div>` : ""}${["Cancelled", "No-show"].includes(r.status) ? '<div class="notice compact"><p>This booking is closed. Any funds held require an admin refund review under the agreed cancellation policy.</p></div>' : ""}<div class="modal-footer wrap"><div class="button-group">${button("Print bill", "print-folio", id, "secondary", "print")}${isFrontDesk(user) && !closed ? button("Edit stay", "amend", id, "secondary") : ""}${isFrontDesk(user) && !closed && balance(r) > 0 ? button("Apply discount", "discount", id, "secondary") : ""}${isFrontDesk(user) && r.status === "Checked in" && balance(r) ? button("Split bill", "split", id, "secondary") : ""}${["Confirmed", "Pending deposit"].includes(r.status) ? button("Pre-arrival details", "pre-arrival", id, "secondary") : ""}${!closed && balance(r) > 0 && !pending(id) ? button(staff() ? "Record payment" : "Submit payment reference", staff() ? "payment" : "payment-request", id, "primary", "wallet") : ""}${pending(id) ? '<span class="pill amber">Payment verification pending</span>' : ""}${eligible ? button("Check in guest", "check-in", id, "primary", "key") : ""}${staff() && r.status === "Checked in" ? button("Add room charge", "charge", id, "secondary", "plus") + button("Check out guest", "check-out", id, balance(r) ? "secondary" : "primary", "check") : ""}</div><div class="button-group">${["Pending deposit", "Confirmed"].includes(r.status) ? button("Cancel booking", "cancel", id, "danger-text") : ""}${staff() && ["Pending deposit", "Confirmed"].includes(r.status) && r.arrival < today() ? button("Mark no-show", "no-show", id, "danger-text") : ""}</div></div>`,
    true,
  );
}
function paymentForm(id, request = false, shareNumber = null) {
  const r = booking(id);
  const share = shareNumber && splitShares(r).find(item => item.number === shareNumber && !item.paid);
  if (shareNumber && !share) throw Error("That share was already paid or the split changed.");
  const depositDue = round(r.deposit - paid(r));
  const fullDue = balance(r);
  const canChooseFull = !share && r.status === "Pending deposit" && depositDue > 0 && depositDue < fullDue;
  const amount = share ? share.amount : r.status === "Pending deposit" ? depositDue : fullDue;
  openModal(
    request ? "Submit payment reference" : "Record a verified payment",
    `<form id="payment-form" data-id="${e(id)}" data-request="${request}">${share ? `<input type="hidden" name="splitShare" value="${share.number}"><input type="hidden" name="splitId" value="${e(r.folioSplit.id)}"><p>Share ${share.number} · ${money(share.amount)}</p>` : ""}<p class="form-error" role="alert" hidden></p><div class="notice compact">${icon("info")}<p>${request ? "Transfer funds through the resort’s confirmed payment instructions, then submit your transaction reference. This form does not move money." : "Confirm the money has been received before recording this payment. For card payments use the terminal reference only."}</p></div><p class="payment-instructions">${e(state.settings?.paymentInstructions || "Contact reception for payment instructions.")}</p><p class="muted">${e(state.settings?.contact || "")}</p><p><strong>${e(r.guest)}</strong> · ${e(r.id)}</p>${canChooseFull ? `<label>Payment option<select data-payment-option><option value="${depositDue}">50% deposit (${money(depositDue)})</option><option value="${fullDue}">Pay in full (${money(fullDue)})</option></select></label>` : ""}<label>Amount (${r.status === "Pending deposit" ? "50% deposit or full balance" : "remaining balance up to " + money(fullDue)})<input name="amount" type="number" min="0.01" step="0.01" max="${fullDue}" value="${amount}" ${r.status === "Pending deposit" || share ? "readonly" : ""} required></label><label>Payment method<select name="method">${(request ? ["GCash", "Bank transfer"] : ["Cash", "GCash", "Bank transfer", "Card"]).map((m) => `<option>${m}</option>`).join("")}</select></label><label>Transaction reference ${request ? "" : "(required for non-cash)"}<input name="reference" maxlength="100" ${request ? "required" : ""} placeholder="Reference number from the transaction"></label><div class="modal-footer"><button class="btn primary" type="submit">${request ? "Submit for verification" : "Record payment & create receipt"}</button></div></form>`,
  );
}
function chargeForm(id) {
  const presets = [
    ["Early check-in fee", 500],
    ["Late check-out fee", 500],
    ["Extra towel & linen set", 150],
    ["Lost keycard replacement", 300],
  ];
  openModal(
    "Add a front desk charge",
    `<form id="charge-form" data-id="${e(id)}"><p class="form-error" role="alert" hidden></p><p class="muted">Record an agreed fee or additional bedding. Prices entered here are per unit for the complete charge.</p><div class="preset-row">${presets.map(([label, price]) => `<button type="button" class="btn secondary" data-action="charge-preset" data-label="${e(label)}" data-price="${price}">${e(label)} · ${money(price).replace(".00", "")}</button>`).join("")}</div><label>Description<input name="description" required maxlength="120" placeholder="e.g. Extra mattress, 2 nights"></label><div class="form-grid"><label>Quantity<input name="quantity" type="number" min="1" max="100" value="1" required></label><label>Unit price (PHP)<input name="unitPrice" type="number" min="0.01" step="0.01" required></label></div><div class="modal-footer"><button class="btn primary" type="submit">Add to room bill</button></div></form>`,
  );
}
function discountForm(id) {
  const r = booking(id);
  const due = balance(r);
  const scPwd = Math.min(due, round(r.accommodation * 0.2));
  openModal(
    "Apply bill discount",
    `<form id="discount-form" data-id="${e(id)}"><p class="form-error" role="alert" hidden></p><p class="muted">Current balance: <strong>${money(due)}</strong>. Verify eligible Senior Citizen / PWD ID or management approval before applying.</p><div class="preset-row"><button type="button" class="btn secondary" data-action="discount-preset" data-label="Senior Citizen discount (20%)" data-amount="${scPwd}">Senior Citizen 20% (${money(scPwd)})</button><button type="button" class="btn secondary" data-action="discount-preset" data-label="PWD discount (20%)" data-amount="${scPwd}">PWD 20% (${money(scPwd)})</button><button type="button" class="btn secondary" data-action="discount-preset" data-label="Promotional discount" data-amount="">Custom promo</button></div><label>Discount description<input name="label" required maxlength="100" placeholder="e.g. Senior Citizen discount (20%)"></label><label>Discount amount (PHP)<input name="amount" type="number" min="0.01" max="${due}" step="0.01" required></label><label>ID number or approval note (optional)<input name="reference" maxlength="80" placeholder="OSCA / PWD ID or promo code"></label><div class="modal-footer"><button type="submit" class="btn primary">Apply discount</button></div></form>`,
  );
}
function manageRoom(id) {
  const r = state.rooms.find((r) => r.id === id);
  const amenities = admin() ? `<fieldset class="room-amenities-form">
    <legend>Guest-facing room amenities</legend>
    <p class="muted">Enter the features for this room. Leave a field blank if guests should confirm it with reception.</p>
    <div class="form-grid">
      ${ROOM_AMENITIES.map(({ key, label, example }) => `<label>${label}
        <input name="amenity-${key}" maxlength="${ROOM_AMENITY_LIMIT}" placeholder="e.g. ${e(example)}" value="${e(r.amenities?.[key] || "")}">
      </label>`).join("")}
    </div>
  </fieldset>` : "";
  openModal(
    `Manage room ${r.id} · ${r.name}`,
    `<form id="room-form" data-id="${e(id)}"><p class="form-error" role="alert" hidden></p><label>Room condition<select name="condition">${["Ready", "Housekeeping", "Cleaning", "Inspection", "Maintenance"].map((c) => `<option ${r.condition === c ? "selected" : ""}>${c}</option>`).join("")}</select></label>${admin() ? `<label>Nightly rate (PHP)<input name="rate" type="number" min="1" max="1000000" step="0.01" value="${r.rate}" required><small>Existing reservations keep their booked rate.</small></label>` : ""}${amenities}<p class="muted">Occupied rooms cannot change condition. Maintenance is blocked while active bookings exist.</p><div class="modal-footer"><button class="btn primary" type="submit">Save room</button></div></form>`,
  );
}
function confirmAction(id, action) {
  const r = booking(id);
  const messages = {
    "check-in": [
      "Check in this guest?",
      `Verify the guest’s identity and room readiness. ${r.guest} will be checked into room ${r.roomId}.`,
    ],
    "check-out": [
      "Check out this guest?",
      `The bill must be fully settled. Room ${r.roomId} will move to housekeeping. Early check-out does not automatically reduce the booked accommodation total.`,
    ],
    cancel: [
      "Cancel this reservation?",
      !staff() && r.arrival <= today()
        ? `This stay begins today or earlier. The room will be released and any verified payments remain subject to the resort’s cancellation policy (${state.settings?.cancellationPolicy || "contact reception for refund review"}).`
        : `The room will be released. Verified payments remain on record for admin refund review; no automatic refund is made.`,
    ],
    "no-show": [
      "Mark this booking as a no-show?",
      "The room will be released. Paid deposits remain for an admin review under the resort’s policy.",
    ],
  };
  openModal(
    messages[action][0],
    `<form id="confirm-form" data-id="${e(id)}" data-kind="${action}"><p class="form-error" role="alert" hidden></p><p>${e(messages[action][1])}</p><div class="modal-footer">${button("Go back", "folio", id, "secondary")}<button type="submit" class="btn primary">Confirm ${action.replaceAll("-", " ")}</button></div></form>`,
  );
}
function printable(title, body, note = "Payment acknowledgment / internal bill. Not a BIR registered tax invoice.") {
  const markup = `<div class="print-brand">ALBICHIDE <small>RESORT & RETREAT</small></div><h1>${e(title)}</h1><p>${date(today(), { month: "long", day: "numeric", year: "numeric" })} · PHP</p>${body}<p class="print-note">${e(note)}</p>`;
  $("#print-area").innerHTML = markup;
  openModal(
    title,
    `<div class="print-preview">${markup}</div><div class="modal-footer">${button("Print / save as PDF", "do-print", "", "primary", "print")}</div>`,
    true,
  );
}
function printReceipt(id) {
  const [rid, pid] = id.split(":"),
    r = booking(rid),
    p = r.payments.find((p) => p.id === pid);
  printable(
    "Payment receipt",
    `<div class="print-meta"><p><strong>Receipt:</strong> ${e(p.id)}<br><strong>Booking:</strong> ${e(r.id)}<br><strong>Received from:</strong> ${e(r.guest)}<br><strong>Payment date:</strong> ${date(p.date)}<br><strong>Method:</strong> ${e(p.method)}<br><strong>Reference:</strong> ${e(p.reference || "Cash payment")}</p><p><strong>Room:</strong> ${r.roomId} · ${e(roomOf(r).name)}<br><strong>Stay:</strong> ${date(r.arrival)} – ${date(r.departure)}</p></div><div class="print-amount"><span>Amount received</span><strong>${money(p.amount)}</strong></div><p>Receipt acknowledges this payment only. Current booking balance: ${money(balance(r))}.</p>`,
  );
}
function printFolio(id) {
  const r = booking(id);
  printable(
    "Guest room bill",
    `<p><strong>${e(r.guest)}</strong> · ${e(r.id)}<br>Room ${r.roomId} · ${date(r.arrival)} – ${date(r.departure)}<br>Status: ${e(r.status)}</p><table><thead><tr><th>Description</th><th>Amount</th></tr></thead><tbody><tr><td>${r.nights} room nights × ${money(r.rate)}</td><td>${money(r.roomTotal)}</td></tr><tr><td>Booked bedding / beds</td><td>${money(r.extras)}</td></tr>${r.charges.map((c) => `<tr><td>${e(c.description)} (${c.quantity} × ${money(c.unitPrice)}) · ${e(c.source)}</td><td>${money(c.quantity * c.unitPrice)}</td></tr>`).join("")}${(r.discounts || []).map((d) => `<tr><td>Discount: ${e(d.label)}${d.reference ? ` (ID ${e(d.reference)})` : ""}</td><td>−${money(d.amount)}</td></tr>`).join("")}<tr><td><strong>Total bill</strong></td><td><strong>${money(total(r))}</strong></td></tr><tr><td>Verified payments</td><td>${money(paid(r))}</td></tr><tr><td>Refunds recorded</td><td>${money(refunded(r))}</td></tr><tr><td><strong>${["Cancelled", "No-show"].includes(r.status) ? "Funds held pending policy review" : "Balance due"}</strong></td><td><strong>${money(["Cancelled", "No-show"].includes(r.status) ? paid(r) - refunded(r) : balance(r))}</strong></td></tr></tbody></table>`,
  );
}
function printShiftSheet() {
  const groups = frontDeskGroups(state.reservations);
  const section = (title, rows) => `<h3>${title} (${rows.length})</h3>${rows.length ? `<table><thead><tr><th>Booking</th><th>Guest</th><th>Room</th><th>Dates</th><th>Status</th><th>Balance</th></tr></thead><tbody>${rows.map(r => `<tr><td>${e(r.id)}</td><td>${e(r.guest)} (${r.guests})</td><td>${e(r.roomId)} · ${e(roomOf(r)?.name)}</td><td>${e(r.arrival)} – ${e(r.departure)}</td><td>${e(r.status)}${r.preArrival?.eta ? ` · ETA ${e(r.preArrival.eta)}` : ""}</td><td>${money(balance(r))}</td></tr>`).join("")}</tbody></table>` : '<p class="muted">None scheduled.</p>'}`;
  printable(
    "Front desk shift sheet",
    section("Arrivals & check-ins due", groups.arrivals) +
      section("Departures due (including overdue)", groups.departures) +
      section("Stayovers in house", groups.stayovers),
    "Internal front desk shift manifest.",
  );
}
function printCleaningSheet() {
  const queue = cleaningQueue(state.rooms, state.reservations);
  const openTickets = (state.maintenance || []).filter(t => t.status !== "Resolved");
  printable(
    "Housekeeping & maintenance sheet",
    `<h3>Cleaning priority queue (${queue.length})</h3>${queue.length ? `<table><thead><tr><th>Room</th><th>Type</th><th>Current condition</th><th>Next confirmed arrival</th></tr></thead><tbody>${queue.map(({ room, nextArrival }) => `<tr><td>${e(room.id)} · ${e(room.name)}</td><td>${e(room.type)} · ${e(room.category)}</td><td>${e(room.condition)}</td><td>${nextArrival ? date(nextArrival) : "No confirmed arrival"}</td></tr>`).join("")}</tbody></table>` : '<p class="muted">All rooms are ready.</p>'}<h3>Open maintenance tickets (${openTickets.length})</h3>${openTickets.length ? `<table><thead><tr><th>Room</th><th>Priority</th><th>Issue</th><th>Assigned to</th><th>Status</th></tr></thead><tbody>${openTickets.map(t => `<tr><td>${e(t.roomId)}</td><td>${e(t.priority)}</td><td>${e(t.title)}</td><td>${e(t.assignedTo || "Unassigned")}</td><td>${e(t.status)}</td></tr>`).join("")}</tbody></table>` : '<p class="muted">No open maintenance tickets.</p>'}`,
    "Internal housekeeping shift checklist.",
  );
}
function bindGroupForm(form) {
  if (!form) return;
  let availableIds = null;
  let request = 0;
  const quoteBox = form.querySelector("[data-group-quote]");
  const roomSelects = [...form.querySelectorAll("[data-group-room]")];
  const guestInputs = [...form.querySelectorAll("[data-group-guests]")];

  function updatePreview() {
    const arrival = form.elements.arrival.value;
    const departure = form.elements.departure.value;
    const pickedIds = new Set();
    let totalRoomCost = 0;
    let totalExtras = 0;
    let totalRooms = 0;
    let totalGuests = 0;
    let issue = "";
    try {
      const stayNights = nights(arrival, departure);
      if (arrival < today()) throw Error("Choose today or a future arrival date.");
      roomSelects.forEach((select, index) => {
        const roomId = select.value;
        const guestField = guestInputs[index];
        if (!roomId) {
          guestField.max = "12";
          return;
        }
        if (pickedIds.has(roomId)) issue ||= `Room ${roomId} is selected more than once.`;
        pickedIds.add(roomId);
        const room = state.rooms.find(item => item.id === roomId);
        if (!room) return;
        guestField.max = String(room.capacity);
        const guests = Number(guestField.value);
        if (!Number.isInteger(guests) || guests < 1 || guests > room.capacity)
          issue ||= `Room ${room.id} holds up to ${room.capacity} guest${room.capacity === 1 ? "" : "s"}.`;
        if (availableIds && !availableIds.includes(roomId))
          issue ||= `Room ${room.id} is unavailable for ${arrival} – ${departure}.`;
        const addons = room.type === "Family" && guests === 5 ? { mattress: 1 } : {};
        const q = quote(room, arrival, departure, addons);
        totalRoomCost = round(totalRoomCost + q.roomTotal);
        totalExtras = round(totalExtras + q.extras);
        totalRooms++;
        totalGuests += guests;
      });
      if (issue) {
        quoteBox.textContent = issue;
      } else if (totalRooms < 2) {
        quoteBox.textContent = `Selected ${totalRooms} room (${stayNights} night${stayNights === 1 ? "" : "s"}). Choose at least 2 different rooms.`;
      } else {
        const grandTotal = round(totalRoomCost + totalExtras);
        const deposit = round(grandTotal * 0.5);
        quoteBox.textContent = `${totalRooms} rooms · ${totalGuests} guests · ${stayNights} night${stayNights === 1 ? "" : "s"} · Combined total ${money(grandTotal)} · 50% deposit ${money(deposit)}`;
      }
    } catch (err) {
      quoteBox.textContent = err.message;
    }
  }

  async function checkAvailability() {
    const version = ++request;
    const arrival = form.elements.arrival.value;
    const departure = form.elements.departure.value;
    availableIds = null;
    try {
      nights(arrival, departure);
      if (arrival < today()) return updatePreview();
      quoteBox.textContent = "Checking room availability…";
      const data = await api(`/availability?arrival=${encodeURIComponent(arrival)}&departure=${encodeURIComponent(departure)}`);
      if (version !== request || !form.isConnected) return;
      availableIds = data.rooms;
      for (const select of roomSelects) {
        for (const option of select.options) {
          if (!option.value) continue;
          const room = state.rooms.find(r => r.id === option.value);
          if (!room) continue;
          const free = availableIds.includes(option.value);
          option.disabled = !free;
          option.textContent = `${room.id} · ${room.name} · Up to ${room.capacity}${free ? "" : " (Unavailable)"}`;
        }
      }
    } catch {}
    updatePreview();
  }

  form.addEventListener("input", event => {
    if (["arrival", "departure"].includes(event.target.name)) {
      if (event.target.name === "arrival" && form.elements.departure.value <= form.elements.arrival.value) {
        try { form.elements.departure.value = shiftDate(form.elements.arrival.value, 1); } catch {}
      }
      checkAvailability();
    } else updatePreview();
  });
  form.addEventListener("change", event => {
    if (["arrival", "departure"].includes(event.target.name)) checkAvailability();
    else updatePreview();
  });
  checkAvailability();
}
async function openAuditModal(initialQuery = "") {
  const renderRows = (events) => events.length
    ? `<div class="table-scroll"><table><thead><tr><th>Who</th><th>Action</th><th>When</th></tr></thead><tbody>${events.map((a) => `<tr><td>${e(a.name || "System")}</td><td>${e(a.action)}<small>${e(a.details)}</small></td><td>${e(new Date(a.created_at).toLocaleString("en-PH"))}</td></tr>`).join("")}</tbody></table></div>`
    : empty("No matching activity", "Try another staff name, action, or booking ID.");
  const { events } = await api(`/audit?limit=200&q=${encodeURIComponent(initialQuery)}`);
  openModal(
    "Recent activity",
    `<div class="audit-toolbar"><label class="search-field">${icon("search")}<input id="audit-search" type="search" value="${e(initialQuery)}" placeholder="Filter by staff name, action, or ID…" aria-label="Filter activity log"></label></div><div id="audit-results">${renderRows(events)}</div>`,
    true,
  );
  let auditReq = 0;
  let auditTimer;
  modal.querySelector("#audit-search")?.addEventListener("input", event => {
    clearTimeout(auditTimer);
    const term = event.target.value;
    auditTimer = setTimeout(async () => {
      const seq = ++auditReq;
      try {
        const next = await api(`/audit?limit=200&q=${encodeURIComponent(term)}`);
        if (seq === auditReq && modal.open) {
          const box = modal.querySelector("#audit-results");
          if (box) box.innerHTML = renderRows(next.events);
        }
      } catch {}
    }, 220);
  });
}
function csv(name, rows) {
  const text = rows
    .map((row) =>
      row
        .map((v) => {
          let s = String(v ?? "");
          if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
          return '"' + s.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
  const link = document.createElement("a");
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + text], { type: "text/csv;charset=utf-8;" }),
  );
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setStaffMenu(open) {
  const sidebar = $("#sidebar"), trigger = $(".mobile-menu");
  if (!sidebar || !trigger) return;
  sidebar.classList.toggle("mobile-open", open);
  trigger.setAttribute("aria-expanded", String(open));
  $(".main-shell").inert = open;
  (open ? sidebar.querySelector(".close-menu") : trigger).focus({preventScroll: true});
}
window.matchMedia("(max-width: 760px)").addEventListener("change", () => {
  if ($(".mobile-open")) setStaffMenu(false);
});
function closeGuestMenu(restoreFocus = false) {
  const trigger = $('.resort-menu[aria-expanded="true"]');
  if (!trigger) return;
  trigger.setAttribute("aria-expanded", "false");
  if (restoreFocus) trigger.focus({preventScroll:true});
}
document.addEventListener("keydown", event => {
  const sidebar = $(".sidebar.mobile-open");
  if (event.key === "Tab" && sidebar && !modal.open) {
    const items = [...sidebar.querySelectorAll("a[href], button:not([disabled])")].filter(item => item.getClientRects().length);
    if (items.length && (event.shiftKey && document.activeElement === items[0] || !event.shiftKey && document.activeElement === items.at(-1))) {
      event.preventDefault();
      (event.shiftKey ? items.at(-1) : items[0]).focus();
    }
  }
  if (event.key === "Escape" && !modal.open) {
    closeGuestMenu(true);
    if ($(".mobile-open")) setStaffMenu(false);
  }
});
document.addEventListener("focusin", event => {
  if (!event.target.closest("#guest-links, .resort-menu")) closeGuestMenu();
});
document.addEventListener("click", async (event) => {
  const dateInput = event.target.closest(".booking-bar input[type=date]");
  if (dateInput && typeof dateInput.showPicker === "function" && !dateInput.matches(":focus-visible")) {
    try { dateInput.showPicker(); } catch { /* Native input remains available. */ }
  }
  if ($(".mobile-open") && event.target.closest(".sidebar a, .sidebar [data-action]:not(.close-menu)")) setStaffMenu(false);
  const deskLink = event.target.closest('a[href="#stays"]');
  if (deskLink) deskFilter = deskLink.dataset.filter || "all";
  if (event.target.closest('a[href="#rooms"]:not([data-action])')) {
    roomFilter = "All rooms";
    if (page === "rooms") render();
  }
  const menu = event.target.closest(".resort-menu");
  if (menu) {
    menu.setAttribute("aria-expanded", String(menu.getAttribute("aria-expanded") !== "true"));
    return;
  }
  closeGuestMenu(!!event.target.closest("#guest-links"));
  const b = event.target.closest("[data-action]");
  if (!b) return;
  const action = b.dataset.action,
    id = b.dataset.id;
  try {
    if (action === "browse-outlet" && Object.hasOwn(OUTLETS, id)) {
      if (id === "bar") return await showBar();
      const { products } = await api(`/catalogue/${id}`);
      if (id === "restaurant") {
        openModal("Restaurant", diningPreview(products, { canBook: !staff(), signedIn: Boolean(user) }), true);
        modal.classList.add("restaurant-dialog");
        const reserve = modal.querySelector('[data-action="dining-book"]');
        if (reserve) modal.querySelector(".modal-heading").append(reserve);
        modal.scrollTop = 0;
        bindDiningFilters(modal.querySelector(".menu-sample"), products);
        return;
      }
      if (id === "souvenir") {
        souvenirProducts = products;
      }
      openModal(OUTLETS[id].name, publicOutletMarkup(id, products, {
        user,
        orders: state?.souvenirOrders || [],
      }), true);
    }
    if (action === "bar-review") {
      const orders = staff() ? state.outlets?.bar?.orders : state.barOrders;
      const order = orders?.find(o => o.id === id && o.status === "Pending");
      if (!order) throw Error("This pickup is no longer pending.");
      openModal("Review bar pickup", barReview(order,staff()));
    }
    if (action === "dining-book") showDiningBooking();
    if (action === "dining-staff-new" && canRunOutlet(user, "restaurant")) {
      openDiningDialog("New table reservation", staffDiningBookingForm(state?.reservations || []), false);
      bindDiningDate(modal.querySelector("#dining-booking-form"));
    }
    if (action === "dining-list" && user?.role === "Guest") await showDiningBookings();
    if (action === "dining-review" && canRunOutlet(user, "restaurant")) await showDiningReview(id);
    if (action === "dining-cancel" && user?.role === "Guest") {
      const { reservations } = await api("/dining/reservations");
      const row = reservations.find(item => item.id === id);
      if (row) openDiningDialog("Cancel table booking", diningCancelForm(row), false);
    }
    if (action === "souvenir-slide") {
      const gallery = b.closest("[data-souvenir-gallery]");
      if (!gallery) return;
      const slides = [...gallery.querySelectorAll(".gallery-slide")];
      if (!slides.length) return;
      let index = Number(gallery.dataset.souvenirGallery || 0);
      index = (index + Number(b.dataset.souvenirSlide) + slides.length) % slides.length;
      gallery.dataset.souvenirGallery = String(index);
      slide(slides[index],Number(b.dataset.souvenirSlide));
      slides.forEach((slide, slideIndex) => slide.classList.toggle("active", slideIndex === index));
    }
    if (action === "souvenir-add-cart") {
      if (!user) { location.hash = "signin"; return; }
      if (user.role !== "Guest") throw Error("Switch to a guest account to place a souvenir room order.");
      const product = souvenirProducts.find(item => item.id === id);
      if (!product?.available) throw Error("This souvenir is not available.");
      const maxQty = typeof product.stock === "number" ? product.stock : 100;
      const existing = souvenirCart.find(item => item.productId === id);
      if (existing) existing.quantity = Math.min(existing.quantity + 1, maxQty);
      else souvenirCart.push({ productId: id, name: product.name, price: product.price, quantity: 1 });
      openSouvenirCart();
    }
    if (action === "souvenir-cart-qty") {
      const delta = Number(b.dataset.delta || 0);
      const item = souvenirCart.find(entry => entry.productId === id);
      const currentMode = modal.querySelector('#souvenir-order-form select[name="mode"]')?.value || "Purchase";
      if (item) {
        const nextQty = item.quantity + delta;
        if (nextQty <= 0) souvenirCart = souvenirCart.filter(entry => entry.productId !== id);
        else item.quantity = Math.min(100, nextQty);
      }
      openSouvenirCart(currentMode);
    }
    if (action === "souvenir-reserve") {
      if (!user) { location.hash = "signin"; return; }
      if (user.role !== "Guest") throw Error("Switch to a guest account to reserve a souvenir.");
      const product = souvenirProducts.find(item => item.id === id);
      if (!product?.available) throw Error("This souvenir is not available.");
      souvenirCart = [{ productId: id, name: product.name, price: product.price, quantity: 1 }];
      openSouvenirCart("Reserve");
    }
    if (action === "souvenir-cart-remove") {
      const currentMode = modal.querySelector('#souvenir-order-form select[name="mode"]')?.value || "Purchase";
      souvenirCart = souvenirCart.filter(item => item.productId !== id);
      openSouvenirCart(currentMode);
    }
    if (action === "room-gallery") {
      const style = ROOM_STYLES.find(item => item.image === id);
      const room = publicRooms().find(item => item.id === b.dataset.roomId);
      if (style) {
        openModal(style.name, roomDetailsMarkup(room, style, room?.category || b.dataset.category), true);
        modal.classList.add("room-detail-modal");
      }
    }
    if (action === "outlet-product") openModal("Product details", productForm(state.outlets?.[page]?.products.find(item => item.id === id)));
    if (action === "outlet-sale") openModal("Record sale", saleForm(state.outlets[page].products.find(item => item.id === id), state));
    if (action === "outlet-reverse") openModal("Reverse sale", reverseForm(state.outlets[page].sales.find(item => item.id === id)));
    if (action === "new-group") {
      openModal("New group booking", groupForm(state.rooms), true);
      bindGroupForm(modal.querySelector("#group-form"));
    }
    if (action === "print-shift-sheet") printShiftSheet();
    if (action === "print-cleaning-sheet") printCleaningSheet();
    if (action === "billing-review") {
      const target = document.querySelector("#payment-review, #receipt-list");
      target?.focus();
      target?.scrollIntoView({block:"center"});
    }
    if (action === "calendar-week") {
      const direction = id.localeCompare(calendarStart);
      const index = [...app.querySelectorAll('[data-action="calendar-week"]')].indexOf(b);
      calendarStart = id;
      render();
      slide($(".day-agenda"),direction);
      slide($(".booking-calendar"),direction);
      app.querySelectorAll('[data-action="calendar-week"]')[index]?.focus({preventScroll:true});
    }
    if (action === "amend") openModal("Edit stay", amendForm(booking(id), state.rooms));
    if (action === "split") openModal("Split room bill", splitForm(booking(id)));
    if (action === "pay-split-share") {
      const [stay, share] = id.split(":");
      paymentForm(stay, false, Number(share));
    }
    if (action === "pre-arrival") openModal("Pre-arrival details", preArrivalForm(booking(id)));
    if (action === "maintenance-new") openModal("Report a maintenance issue", maintenanceForm(state.rooms));
    if (action === "maintenance-edit") openModal("Maintenance ticket", maintenanceForm(state.rooms, state.maintenance.find(item => item.id === id)));
    if (action === "recover-password") {
      const email = $("#auth-form")?.elements.email.value || "";
      openModal("Reset your password", mailAvailable
        ? `<form id="recover-form" class="workflow-form">${errorMarkup}
          <p class="muted">Enter the verified email address on your Albichide account.</p>
          <label>Account email<input name="email" type="email" maxlength="150" required autocomplete="email" value="${e(email)}"></label>
          <button type="submit" class="btn primary">Send reset link</button></form>`
        : '<p class="notice">Password reset emails are unavailable at the moment. Contact reception for help with your account.</p>');
    }
    if (action === "send-verification") {
      await post("/email/verify");
      toast("Verification email requested.");
    }
    if (action === "preferences") openModal("Stay preferences", `<form id="preferences-form" class="workflow-form">${errorMarkup}
      <label>Preferences for future stays<textarea name="notes" maxlength="300" rows="4">${e(state.preference?.notes)}</textarea></label>
      <p class="muted">Avoid medical or other sensitive information. Clear the field to remove your preferences.</p>
      <button type="submit" class="btn primary">Save preferences</button></form>`);
    if (action === "resort-map") {
      mapCooling = staySearch.category;
      openModal("Explore Albichide", renderResortMap(id, mapCooling), true);
      modal.classList.add("resort-map-dialog");
      modal.querySelector("#place-picker").addEventListener("change", event => {
        [...modal.querySelectorAll(".map-place")].find(pin => pin.dataset.id === event.target.value)?.click();
      });
      modal.scrollTop = 0;
    }
    if (action === "map-place" || action === "map-cooling") {
      const changingCooling = action === "map-cooling";
      const place = MAP_PLACES.find(place => place.id === (changingCooling ? b.dataset.place : id));
      if (place && (!changingCooling || ROOM_CATEGORIES.includes(id))) {
        if (changingCooling) mapCooling = id;
        const detail = modal.querySelector("#map-place-detail");
        modal.querySelector("#place-picker").value = place.id;
        modal.querySelectorAll(".map-place").forEach(node => node.setAttribute("aria-pressed", String(node.dataset.id === place.id)));
        detail.innerHTML = renderMapPreview(place, { category: mapCooling, animate: true });
        if (changingCooling) {
          detail.querySelector('.map-cooling [aria-pressed="true"]')?.focus({ preventScroll: true });
        } else if (matchMedia("(max-width: 760px)").matches) {
          const copy = detail.querySelector(".map-place-copy");
          if (copy.getBoundingClientRect().bottom > modal.getBoundingClientRect().bottom) {
            copy.scrollIntoView({
              behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
              block: "nearest",
            });
          }
        }
      }
    }
    if (action === "desk-filter" && ["all", "today", "departures", "stayovers"].includes(id)) {
      const tabs = ["all","today","departures","stayovers"];
      const direction = tabs.indexOf(id) - tabs.indexOf(deskFilter);
      deskFilter = id;
      render();
      slide($(".main-content > .card"),direction);
      app.querySelector(`[data-action="desk-filter"][data-id="${id}"]`)?.focus({ preventScroll: true });
    }
    if (action === "help")
      openModal(
        "How can we help?",
        `<ol class="help-list">${(staff()
          ? [
              [
                "Reservations",
                "Create a booking or open an existing stay. Unpaid bookings hold their rooms until staff cancel or mark a no-show.",
              ],
              [
                "Billing & receipts",
                "Verify guest payment references or record payments already received. A 50% accommodation deposit confirms a reservation.",
              ],
              [
                "Front desk",
                "Open a confirmed booking to check in. Add agreed room charges during the stay. Settle the balance before check-out.",
              ],
              [
                "Rooms",
                "Mark cleaned rooms Ready. Admins can adjust nightly rates without changing existing bookings.",
              ],
              [
                "Resort outlets",
                "Contact reception for outlet purchases. Recorded room charges appear on the guest bill.",
              ],
            ]
          : [
              [
                "Rooms & stays",
                "Choose your dates and guest count, then select Reserve room. We’ll help match the room to your group and show the total before you reserve.",
              ],
              [
                "My reservations",
                "Open a booking to see your progress, submit a payment reference, or cancel an upcoming stay.",
              ],
              [
                "Deposit verification",
                "The resort confirms your booking after staff verify your 50% deposit. Submitting a reference does not move money.",
              ],
              [
                "During your stay",
                "Reception handles check-in and check-out. Your room bill includes any extra charges.",
              ],
              [
                "My payments",
                "View verified payments and print your receipts.",
              ],
            ]
        )
          .map(
            ([title, detail]) =>
              `<li><strong>${title}</strong><br>${detail}</li>`,
          )
          .join(
            "",
          )}</ol><p class="muted small-text">The light/dark button is available in the header and in dialogs. It keeps your current work open.</p>`,
      );
    if (action === "room-details") showRoomDetails(id);
    if (action === "reserve-room") reserveRoom(id);
    if (action === "reserve-with-guests") reserveRoom(id, Number(b.dataset.guests));
    if (action === "room-category" && ROOM_CATEGORIES.includes(id) && id !== staySearch.category) {
      const form = $("#resort-search");
      if (form) {
        form.elements.category.value = id;
        staySearch = normalizeStaySearch(Object.fromEntries(new FormData(form)));
        storeStaySearch();
        // Availability is returned for all categories on the selected dates.
        if (searchChecked && !searchLoading) paintRoomCollection({ animate: true });
        else await searchStays(form, { scroll: false, quiet: true, animate: true });
      }
    }
    if (action === "change-dates") {
      $("#resort-book")?.scrollIntoView({block:"start"});
      $("#stay-arrival")?.focus({preventScroll:true});
    }
    if (action === "retry-search" && $("#resort-search")) await searchStays($("#resort-search"), {scroll:false});
    if (action === "guest-help")
      openModal(
        "Help with your stay",
        `<div class="editorial-help"><p>A 50% accommodation deposit confirms your reservation after staff verify your payment. Sign in to see your dates, bill, and receipts under My stays.</p><h3>Reception</h3><p>${e(receptionContact() || "Please speak with reception for help with your stay.")}</p><h3>Cancellation & refunds</h3><p>${e(state?.settings?.cancellationPolicy || catalogue.cancellationPolicy || "Please contact reception before cancelling a stay.")}</p></div>`,
      );
    if (action === "reload") location.reload();
    if (action === "close-modal") modal.close();
    if (action === "edit-choice") {
      pendingBooking = null;
      try { sessionStorage.removeItem("azure-pending-stay"); } catch {}
    }
    if (action === "auth-login" || action === "auth-register") {
      const email = $("#auth-form")?.elements.email.value;
      authTab = action === "auth-login" ? "login" : "register";
      renderAuth(email);
      slide($("#auth-form"), action === "auth-login" ? -1 : 1);
      prepareForms(app);
      $("#auth-title").focus({ preventScroll: true });
    }
    if (action === "new-booking" || action === "book-room") {
      if (user) showBooking(id, staySearch);
      else {
        page = "resort-book";
        location.hash = page;
        render();
      }
    }
    if (action === "folio") showFolio(id);
    if (action === "payment" || action === "payment-request")
      paymentForm(id, action === "payment-request");
    if (["check-in", "check-out", "cancel", "no-show"].includes(action))
      confirmAction(id, action);
    if (action === "charge") chargeForm(id);
    if (action === "charge-preset") {
      const form = modal.querySelector("#charge-form");
      if (form) {
        form.elements.description.value = b.dataset.label || "";
        form.elements.unitPrice.value = b.dataset.price || "";
        form.elements.description.focus();
      }
    }
    if (action === "discount") discountForm(id);
    if (action === "discount-preset") {
      const form = modal.querySelector("#discount-form");
      if (form) {
        form.elements.label.value = b.dataset.label || "";
        if (b.dataset.amount) form.elements.amount.value = b.dataset.amount;
        form.elements.amount.focus();
      }
    }
    if (action === "manage-room") manageRoom(id);
    if (action === "open-queue") roomFilter = "Housekeeping";
    if (action === "room-filter") {
      roomFilter = id;
      render();
      $(".room-filters [aria-pressed=true]")?.focus({preventScroll: true});
    }
    if (action === "mobile-menu") setStaffMenu(true);
    if (action === "close-menu") setStaffMenu(false);
    if (action === "receipt") printReceipt(id);
    if (action === "print-folio") printFolio(id);
    if (action === "do-print") window.print();
    if (action === "logout") {
      await post("/logout");
      user = null;
      state = null;
      souvenirCart = [];
      catalogue = await api("/catalogue");
      modal.close();
      page = "resort";
      location.hash = "resort";
      render();
    }
    if (action === "account")
      openModal(
        "Your account",
        `<p><strong>${e(user.name)}</strong><br>${e(user.email)} · ${e(user.role)}</p><div class="outlet-actions">${user.role === "Guest" ? button("Stay preferences", "preferences", "", "secondary") : ""}${mailAvailable ? (user.emailVerified ? '<span class="pill green">Email verified</span>' : button("Verify email", "send-verification", "", "secondary")) : ""}</div><form id="profile-form" class="workflow-form"><p class="form-error" role="alert" hidden></p><h3 class="form-section-title">Profile details</h3><label>Full name<input name="name" maxlength="80" value="${e(user.name)}" required></label><label>Mobile number<input name="phone" type="tel" maxlength="40" value="${e(user.phone || "")}"></label><button type="submit" class="btn secondary">Save profile</button></form><form id="password-form"><p class="form-error" role="alert" hidden></p><h3 class="form-section-title">Change password</h3><label>Current password<input type="password" name="current" autocomplete="current-password" maxlength="128" required></label><label>New password<input type="password" name="password" minlength="10" maxlength="128" autocomplete="new-password" required></label>${showPassword}<div class="modal-footer">${button("Sign out", "logout", "", "secondary", "logout")}<button type="submit" class="btn primary">Change password</button></div></form>`,
      );
    if (action === "edit-user") {
      const u = users.find((x) => x.id === id);
      if (u) {
        const isStaffAccount = u.role !== "Guest";
        openModal(
          `Manage ${u.name}`,
          `<form id="edit-user-form" data-id="${e(id)}" class="workflow-form"><p class="form-error" role="alert" hidden></p><p class="muted">${e(u.email)} · ${e(u.role)}</p><label>Full name<input name="name" maxlength="80" value="${e(u.name)}" required></label><label>Mobile number<input name="phone" type="tel" maxlength="40" value="${e(u.phone || "")}"></label>${isStaffAccount && u.id !== user.id ? `<div class="workflow-fields"><label>Role<select name="role"><option ${u.role === "Employee" ? "selected" : ""}>Employee</option><option ${u.role === "Admin" ? "selected" : ""}>Admin</option></select></label><label>Department<select name="department">${DEPARTMENTS.map(item => `<option ${(u.department || "General") === item ? "selected" : ""}>${e(item)}</option>`).join("")}</select></label></div>` : ""}<label>Reset password (optional)<input type="password" name="password" minlength="10" maxlength="128" autocomplete="new-password" placeholder="Leave blank to keep current password"><small>Setting a new password signs this account out everywhere.</small></label>${showPassword}<div class="modal-footer"><button type="submit" class="btn primary">Save account changes</button></div></form>`,
        );
      }
    }
    if (action === "new-user")
      openModal(
        "Add a team member",
        `<form id="user-form"><p class="form-error" role="alert" hidden></p><label>Full name<input name="name" maxlength="80" required></label><label>Email<input type="email" name="email" maxlength="150" required></label><label>Role<select name="role"><option>Employee</option><option>Admin</option></select></label><label>Department<select name="department">${DEPARTMENTS.map(item => `<option>${e(item)}</option>`).join("")}</select></label><label>Initial password<input type="password" name="password" minlength="10" maxlength="128" autocomplete="new-password" required><small>Share privately. The team member can change this in their account.</small></label>${showPassword}<div class="modal-footer"><button class="btn primary" type="submit">Create staff account</button></div></form>`,
      );
    if (action === "toggle-user") {
      const u = users.find((x) => x.id === id);
      openModal(
        `${u.enabled ? "Disable" : "Enable"} ${u.name}?`,
        `<form id="toggle-user-form" data-id="${e(id)}" data-enabled="${!u.enabled}"><p class="form-error" role="alert" hidden></p><p>${u.enabled ? "This account will be signed out and blocked from signing in." : "This account will be allowed to sign in again."}</p><div class="modal-footer"><button class="btn primary" type="submit">Confirm access change</button></div></form>`,
      );
    }
    if (action === "review-payment") {
      const p = state.paymentRequests.find((p) => p.id === id);
      openModal(
        "Verify this payment",
        `<form id="review-form" data-id="${e(id)}"><p class="form-error" role="alert" hidden></p><div class="notice warning"><p>Check the resort’s actual GCash or bank account. Approving creates a receipt and updates the booking; this action does not collect money.</p></div><div class="bill-lines"><div><span>Guest</span><strong>${e(booking(p.reservationId)?.guest)}</strong></div><div><span>Amount</span><strong>${money(p.amount)}</strong></div><div><span>Method</span><strong>${e(p.method)}</strong></div><div><span>Reference</span><strong>${e(p.reference)}</strong></div></div><label>Verification result<select name="result"><option value="approve">Received — approve payment</option><option value="reject">Not received / invalid — reject</option></select></label><div class="modal-footer"><button type="submit" class="btn primary">Save verification</button></div></form>`,
      );
    }
    if (action === "refund") {
      const r = booking(id);
      openModal(
        "Record a completed refund",
        `<form id="refund-form" data-id="${e(id)}"><p class="form-error" role="alert" hidden></p><p>Held amount: <strong>${money(paid(r) - refunded(r))}</strong>. Send the approved refund through your payment channel first, then record it here.</p><label>Refund amount<input type="number" name="amount" min="0.01" step="0.01" max="${paid(r) - refunded(r)}" value="${paid(r) - refunded(r)}" required></label><label>Reason / refund reference<textarea name="reason" maxlength="200" required></textarea></label><div class="modal-footer"><button type="submit" class="btn primary">Record refund</button></div></form>`,
      );
    }
    if (action === "audit") await openAuditModal();
    if (action === "export-payments")
      csv("albichide-payments.csv", [
        [
          "Receipt",
          "Booking",
          "Guest",
          "Date",
          "Method",
          "Reference",
          "Amount PHP",
        ],
        ...state.reservations.flatMap((r) =>
          r.payments.map((p) => [
            p.id,
            r.id,
            r.guest,
            p.date,
            p.method,
            p.reference,
            p.amount,
          ]),
        ),
      ]);
    if (action === "export-bookings")
      csv("albichide-bookings.csv", [
        [
          "Booking",
          "Guest",
          "Room",
          "Arrival",
          "Departure",
          "Status",
          "Accommodation PHP",
          "Discounts PHP",
          "Bill PHP",
          "Paid PHP",
          "Refunds PHP",
        ],
        ...reportData().stays.map((r) => [
          r.id,
          r.guest,
          r.roomId,
          r.arrival,
          r.departure,
          r.status,
          r.accommodation,
          discountTotal(r),
          total(r),
          paid(r),
          refunded(r),
        ]),
      ]);
    if (action === "export-daily")
      csv(`albichide-daily-${reportFrom}-${reportTo}.csv`, [
        ["Date", "Room-bill payments PHP", "Room-bill refunds PHP", "Outlet net cash PHP", "Total net PHP"],
        ...reportData().totalsByDate.map(row => [row.date, row.payments, row.refunds, row.outletCash, row.net]),
      ]);
    if (action === "print-report")
      printable("Collections report", reportAnalytics(reportData(), { printable: true }), "Internal management report.");
  } catch (err) {
    toast(err.message, true);
  }
});
document.addEventListener("change", async (event) => {
  if (event.target.form?.id === "amend-form") {
    delete event.target.form.dataset.preview;
    const saveBtn = event.target.form.querySelector('[value="save"]');
    if (saveBtn) saveBtn.disabled = true;
    const quoteBox = event.target.form.querySelector("[data-amend-quote]");
    if (quoteBox) quoteBox.textContent = "";
  }
  const modeSelect = event.target.closest('#souvenir-order-form select[name="mode"]');
  if (modeSelect) {
    const form = modeSelect.form;
    const isReserve = modeSelect.value === "Reserve";
    const note = form?.querySelector("[data-cart-mode-note]");
    const btn = form?.querySelector("[data-cart-submit]");
    if (note) note.textContent = isReserve ? "Full amount charged to room fee for 24-hour hold" : "Amount charged to room fee";
    if (btn) btn.textContent = isReserve ? "Pay & reserve" : "Add to room bill";
    return;
  }
  const paymentOption = event.target.closest("[data-payment-option]");
  if (paymentOption?.form) {
    paymentOption.form.elements.amount.value = paymentOption.value;
    return;
  }
  const select = event.target.closest(".souvenir-order-status");
  if (!select) return;
  try {
    await change(`/outlets/souvenir/orders/${select.dataset.orderId}/status`, { status: select.value }, "Souvenir purchase status updated.");
  } catch (error) {
    if (select.dataset.currentStatus) select.value = select.dataset.currentStatus;
    toast(error.message, true);
  }
});

document.addEventListener("submit", async (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  if (form.id === "resort-search") {
    await searchStays(form);
    return;
  }
  if (!validateForm(form)) return;
  if (form.id === "account-link-form" && form.dataset.kind === "reset" &&
      form.elements.password.value !== form.elements.confirmPassword.value) {
    const confirmation = form.elements.confirmPassword;
    confirmation.setCustomValidity("Enter the same password in both fields.");
    validateField(confirmation);
    confirmation.focus();
    confirmation.setCustomValidity("");
    return;
  }
  const input = Object.fromEntries(new FormData(form));
  if (form.id === "payment-form")
    input.requestId = form.dataset.requestId ||= crypto.randomUUID();
  const submit = event.submitter instanceof HTMLButtonElement
    ? event.submitter
    : form.querySelector('[type="submit"]');
  if (submit) submit.disabled = true;
  const box = form.querySelector(".form-error");
  if (box) box.hidden = true;
  try {
    if (form.id === "bar-review") {
      const status = submit.value;
      await change("/outlets/bar/orders/" + form.dataset.id, {
        status, confirmed:input.payment === "on", ageVerified:input.age === "on"
      }, status === "Collected" ? "Pickup recorded." : "Pickup cancelled. Stock restored.");
      return;
    }
    if (form.id === "dining-booking-form") {
      if (form.dataset.staff === "true") {
        await change("/dining/reservations", { ...input, requestId: form.dataset.request }, "Table reservation saved.");
      } else {
        const { reservation } = await post("/dining/reservations", { ...input, requestId: form.dataset.request });
        if (form.isConnected) await showDiningBookings(reservation);
      }
    }
    if (form.id === "dining-review-form" || form.id === "dining-cancel-form") {
      const cancelling = form.id === "dining-cancel-form";
      const path = `/dining/reservations/${form.dataset.id}`;
      const data = {
        ...input, revision: Number(form.dataset.revision),
        ...(cancelling && { status: "Cancelled" }),
      };
      if (cancelling) {
        await api(path, { method: "PUT", body: JSON.stringify(data) });
        if (form.isConnected) await showDiningBookings();
        toast("Table booking cancelled.");
      } else await change(path, data, "Table booking updated.", "PUT");
    }
    if (form.id === "outlet-product-form") await change(`/outlets/${page}/products`, {
      ...input, productId: form.dataset.id, version: form.dataset.version, active: form.elements.active.checked,
    }, "Product saved.");
    if (form.id === "outlet-sale-form") await change(`/outlets/${page}/sales`, {
      ...input, productId: form.dataset.id, expectedPrice: form.dataset.price,
      requestId: form.dataset.requestId ||= crypto.randomUUID(),
    }, "Sale recorded.");
    if (form.id === "outlet-reverse-form") await change(`/outlets/${page}/sales/${form.dataset.id}/reverse`, {
      ...input, cashReturned: form.elements.cashReturned?.checked === true,
    }, "Sale reversed and stock restored.");
    if (form.id === "souvenir-order-form") {
      await change("/outlets/souvenir/orders", {
        ...input,
        requestId: form.dataset.request,
        items: souvenirCart.map(item => ({ productId: item.productId, quantity: item.quantity })),
      }, input.mode === "Reserve" ? "Souvenir reserved for 24 hours." : "Souvenir purchase added to your room bill.");
      souvenirCart = [];
    }
    if (form.id === "amend-form") {
      const endpoint = `/reservations/${form.dataset.id}`;
      const payload = {
        ...input,
        addons: Object.fromEntries(ADDONS.map(a => [a.id, Number(input[`addon-${a.id}`] || 0)])),
        useRoomRate: form.elements.useRoomRate?.checked === true,
      };
      if (event.submitter?.value === "save") await change(`${endpoint}/amend`, { ...payload, preview: JSON.parse(form.dataset.preview || "null") }, "Stay updated.");
      else {
        const preview = await post(`${endpoint}/preview-change`, payload);
        if (![...new FormData(form)].every(([key, value]) => value === input[key])) return;
        form.dataset.preview = JSON.stringify(preview);
        form.querySelector("[data-amend-quote]").textContent =
          `Current bill ${money(preview.previousTotal)} · New bill ${money(preview.total)} · Deposit ${money(preview.deposit)} · Balance ${money(preview.balance)}`;
        form.querySelector('[value="save"]').disabled = false;
      }
    }
    if (form.id === "group-form") {
      input.rooms = Array.from({ length: 6 }, (_, i) => ({ roomId: input["room" + i], guests: input["guests" + i] })).filter(item => item.roomId);
      await change("/groups", input, "Group reservations saved.");
    }
    if (form.id === "split-form") await change(`/reservations/${form.dataset.id}/split`, input, "Split saved.");
    if (form.id === "pre-arrival-form") await change(`/reservations/${form.dataset.id}/pre-arrival`,
      { ...input, confirmed: form.elements.confirmed.checked }, "Arrival details saved.");
    if (form.id === "preferences-form") await change("/preferences", input, "Preferences saved.", "PUT");
    if (form.id === "maintenance-form") {
      const photo = form.elements.photoFile?.files?.[0];
      delete input.photoFile;
      input.takeOutOfService = form.elements.takeOutOfService?.checked === true;
      if (photo) {
        if (photo.size > 1200000 || !["image/jpeg", "image/png"].includes(photo.type)) throw Error("Choose a JPEG or PNG smaller than 1.2 MB.");
        const reader = new FileReader();
        input.photo = await new Promise((resolve, reject) => {
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(Error("Could not read that photo."));
          reader.readAsDataURL(photo);
        });
      }
      await change(`/maintenance${form.dataset.id ? "/" + form.dataset.id : ""}`, input, "Maintenance ticket saved.");
    }
    if (form.id === "recover-form") {
      await post("/email/recover", input);
      openModal("Check your email", '<p>If a verified account matches that address, we’ll send a password reset link.</p>');
    }
    if (form.id === "account-link-form") {
      const reset = form.dataset.kind === "reset";
      await post(`/email/${form.dataset.kind}`, { password: input.password, token: form.dataset.token });
      modal.close();
      if (reset) {
        user = null;
        authTab = "login";
        page = "signin";
      }
      await init();
      toast(reset ? "Password reset. Sign in with your new password." : "Email verified.");
    }
    if (form.id === "auth-form") {
      user = (
        await post(authTab === "register" ? "/register" : "/login", input)
      ).user;
      setupRequired = false;
      authTab = "login";
      page = ["reservations", "payments"].includes(page) ? page : "dashboard";
      history.replaceState(null, "", "#" + page);
      await refresh();
      if (pendingBar) {
        pendingBar = false;
        if (user.role === "Guest" && !pendingBooking && !pendingDining) await showBar();
      }
      if (pendingDining) {
        clearDiningIntent();
        if (user.role === "Guest") showDiningBooking();
      }
      if (pendingBooking) {
        const resume = pendingBooking;
        pendingBooking = null;
        try {
          sessionStorage.removeItem("azure-pending-stay");
        } catch {}
        if (user.role === "Guest") showBooking(resume.roomId, resume);
      }
    }
    if (form.id === "booking-form") {
      input.expectedRate = Number(form.dataset.quotedRate);
      input.addons = Object.fromEntries(
        ADDONS.map((a) => [a.id, Number(input[a.id])]),
      );
      input.recordDeposit = form.elements.recordDeposit?.checked || false;
      await change("/reservations", input, staff() ? "Reservation saved." : "Room held. Open your stay to submit the deposit.");
      if (!staff()) location.hash = "reservations";
    }
    if (form.id === "payment-form")
      await change(
        `/reservations/${form.dataset.id}/${form.dataset.request === "true" ? "payment-request" : "payment"}`,
        input,
        form.dataset.request === "true"
          ? "Reference submitted for verification."
          : "Payment recorded. Receipt created.",
      );
    if (form.id === "confirm-form")
      await change(
        `/reservations/${form.dataset.id}/${form.dataset.kind}`,
        {},
        "Stay updated.",
      );
    if (form.id === "charge-form")
      await change(
        `/reservations/${form.dataset.id}/charge`,
        { ...input, source: "Front desk" },
        "Room charge added.",
      );
    if (form.id === "discount-form")
      await change(
        `/reservations/${form.dataset.id}/discount`,
        input,
        "Discount applied to room bill.",
      );
    if (form.id === "profile-form") {
      const updated = await api("/me", { method: "PUT", body: JSON.stringify(input) });
      user = updated.user;
      modal.close();
      await refresh();
      toast("Profile details updated.");
    }
    if (form.id === "edit-user-form") {
      const payload = { name: input.name, phone: input.phone };
      if (input.role) payload.role = input.role;
      if (input.department) payload.department = input.department;
      if (input.password) payload.password = input.password;
      await change(
        `/users/${form.dataset.id}`,
        payload,
        input.password ? "Account updated and password reset." : "Account updated.",
        "PUT",
      );
    }
    if (form.id === "room-form") {
      const { condition, rate } = input;
      const update = { condition };
      if (admin()) {
        update.rate = rate;
        update.amenities = Object.fromEntries(ROOM_AMENITIES.map(({ key }) => [key, input[`amenity-${key}`]]));
      }
      await change(`/rooms/${form.dataset.id}`, update, "Room updated.", "PUT");
    }
    if (form.id === "password-form")
      await change(
        "/password",
        input,
        "Password changed. Other sessions signed out.",
      );
    if (form.id === "settings-form") {
      await change("/settings", input, "Resort settings saved.", "PUT");
      catalogue = await api("/catalogue");
    }
    if (form.id === "user-form")
      await change("/users", input, "Team member created.");
    if (form.id === "toggle-user-form")
      await change(
        `/users/${form.dataset.id}`,
        { enabled: form.dataset.enabled === "true" },
        "Account access updated.",
        "PUT",
      );
    if (form.id === "review-form")
      await change(
        `/payment-requests/${form.dataset.id}/${input.result}`,
        {},
        "Payment verification saved.",
      );
    if (form.id === "refund-form")
      await change(
        `/reservations/${form.dataset.id}/refund`,
        input,
        "Refund recorded.",
      );
    if (form.id === "report-filter") {
      reportRange(input.from, input.to);
      if (input.from > input.to)
        throw Error("The start date must come before the end date.");
      reportFrom = input.from;
      reportTo = input.to;
      render();
    }
  } catch (err) {
    formError(err);
    if (/incorrect.*password|password.*incorrect/i.test(err.message))
      flagPassword(form.querySelector('[autocomplete="current-password"],[name="currentPassword"]'));
  } finally {
    if (submit) {
      const keepDisabled =
        (form.id === "booking-form" && !form.dataset.quotedRate) ||
        (form.id === "amend-form" && submit.value === "save" && !form.dataset.preview);
      submit.disabled = keepDisabled;
    }
  }
});
document.addEventListener(
  "blur",
  (event) => {
    const form = event.target.form;
    if (
      event.target.matches("input,select,textarea") &&
      form?.id !== "resort-search" &&
      form?.id !== "recover-form" &&
      !form?.querySelector("[data-show-password]")
    )
      validateField(event.target);
  },
  true,
);
let calendarDrag = "";
document.addEventListener("dragstart", event => {
  const button = event.target.closest('.booking-calendar [draggable="true"]');
  if (button) {
    calendarDrag = button.dataset.id;
    event.dataTransfer.setData("text/plain", calendarDrag);
    event.dataTransfer.effectAllowed = "move";
  }
});
document.addEventListener("dragend", () => { calendarDrag = ""; });
document.addEventListener("dragover", event => {
  if (calendarDrag && event.target.closest("[data-drop-room]")) event.preventDefault();
});
document.addEventListener("drop", event => {
  const cell = event.target.closest("[data-drop-room]");
  if (!cell || !calendarDrag) return;
  event.preventDefault();
  const stay = booking(calendarDrag);
  calendarDrag = "";
  if (stay) openModal("Preview booking move", amendForm(stay, state.rooms, { roomId: cell.dataset.dropRoom, arrival: cell.dataset.dropDate }));
});
document.addEventListener("change", event => {
  if (event.target.matches("input[data-show-password]")) {
    for (const field of event.target.form.querySelectorAll('input[autocomplete="current-password"], input[autocomplete="new-password"]')) {
      field.type = event.target.checked ? "text" : "password";
    }
    return;
  }
  if (event.target.id !== "room-style") return;
  roomFilter = event.target.value;
  render();
  $("#room-style").focus({ preventScroll:true });
});
document.addEventListener("input", (event) => {
  const form = event.target.form;
  if (form?.id === "amend-form") {
    delete form.dataset.preview;
    form.querySelector('[value="save"]').disabled = true;
    form.querySelector("[data-amend-quote]").textContent = "";
  }
  if (form?.id === "resort-search") {
    ++searchRequest;
    clearTimeout(searchTimer);
    searchChecked = false;
    availableRoomIds = null;
    searchLoading = false;
    const arrival = form.elements.arrival.value;
    try {
      if (event.target.name === "arrival" && arrival && form.elements.departure.value <= arrival) form.elements.departure.value = shiftDate(arrival, 1);
      if (arrival) form.elements.departure.min = shiftDate(arrival, 1);
    } catch {}
    staySearch = normalizeStaySearch(Object.fromEntries(new FormData(form)));
    storeStaySearch();
    paintRoomCollection();
    for (const field of form.querySelectorAll(".date-field")) {
      const input = field.querySelector("input");
      field.querySelector(".booking-value").textContent = displayStayDate(input.value);
    }
    const feedback = form.querySelector(`[data-error-for="${event.target.name}"]`);
    if (feedback) feedback.textContent = "";
    event.target.removeAttribute("aria-invalid");
    form.querySelector('[type="submit"]').disabled = false;
    form.querySelector('[type="submit"] span').textContent = "Find rooms";
    if (!Object.keys(validateStaySearch(staySearch)).length) searchTimer = setTimeout(() => {if (form.isConnected) searchStays(form, {scroll:false, quiet:true});}, 250);
  } else if (form) form.dataset.dirty = "true";
  if (event.target.getAttribute("aria-invalid") === "true")
    validateField(event.target);
  if (event.target.dataset.filter === "query") {
    query = event.target.value;
    const cursor = event.target.selectionStart;
    render();
    const search = $("#booking-search");
    search.focus();
    search.setSelectionRange(cursor, cursor);
  }
});
window.addEventListener("hashchange", () => {
  if (modal.open) modal.close();
  page = location.hash.slice(1) || "dashboard";
  query = "";
  const section = resortSectionForHash(page);
  if (section) {
    activeResortSection = section;
    if (!$(".compact-resort")) render();
    resortNavigation?.navigate(page);
  } else {
    render();
    window.scrollTo({top:0,behavior:"instant"});
  }
});
modal.addEventListener("click", (event) => {
  if (event.target === modal) {
    const rect = modal.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      modal.close();
  }
});
// Refresh shared server data when returning to the app. Server validates every write.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && user && !modal.open)
    if (
      !document.activeElement?.matches("input,select,textarea") &&
      !document.querySelector("form[data-dirty=true]")
    )
      refresh({background:true}).catch((err) => toast(err.message, true));
});
setInterval(() => {
  if (
    user &&
    !modal.open &&
    Date.now() - lastRefresh >= (["rooms", "stays", "calendar", "maintenance", "bar"].includes(page) ? 7000 : 29500) &&
    document.visibilityState === "visible" &&
    !document.activeElement?.matches("input,select,textarea") &&
    !document.querySelector("form[data-dirty=true]")
  )
    refresh({background:true}).catch(() => {});
}, 7500);
async function init() {
  const params = new URLSearchParams(location.search);
  const reset = params.has("reset");
  const token = params.get(reset ? "reset" : "verify");
  if (token !== null) {
    if (reset) page = "signin";
    history.replaceState(null, "", location.pathname + (reset ? "#signin" : location.hash || "#signin"));
  }
  app.innerHTML = '<div class="loading">Opening Albichide…</div>';
  try {
    const config = await api("/config");
    if (config.version !== RELEASE) {
      app.innerHTML = `<div class="connection-error"><h1>A website update is ready.</h1><p>Refresh this page to load the current website. If this message remains, stop the older server and open the latest project folder.</p>${button("Refresh website", "reload", "", "primary")}</div>`;
      return;
    }
    setupRequired = config.setupRequired;
    canCreateFirstAdmin = config.canCreateFirstAdmin;
    ownerSetupCodeRequired = config.ownerSetupCodeRequired;
    mailAvailable = config.mailAvailable;
    if (setupRequired) {
      if (location.hash !== "#signin") history.replaceState(null, "", "#signin");
      page = "signin";
      render();
      return;
    }
    catalogue = await api("/catalogue");
    const me = await fetch("/api/me").then((r) => (r.ok ? r.json() : null));
    if (me) {
      user = me.user;
      await refresh();
    } else render();
    prepareForms(app);
    if (token !== null) {
      openModal(reset ? "Choose a new password" : "Verify your email", `<form id="account-link-form" data-token="${e(token)}"
        data-kind="${reset ? "reset" : "confirm"}" class="workflow-form">${errorMarkup}
        ${reset ? `<p class="muted">Use at least 10 characters.</p>
          <label>New password<input type="password" name="password" minlength="10" maxlength="128" autocomplete="new-password" required></label>
          <label>Confirm new password<input type="password" name="confirmPassword" minlength="10" maxlength="128" autocomplete="new-password" required></label>
          ${showPassword}` : "<p>Confirm that this email belongs to you.</p>"}
        <button type="submit" class="btn primary">${reset ? "Reset password" : "Verify email"}</button></form>`);
    }
    if (resortSectionForHash(location.hash)) requestAnimationFrame(() => resortNavigation?.navigate(location.hash, {instant:true}));
  } catch (err) {
    app.innerHTML = `<div class="connection-error"><h1>We couldn’t reach the resort.</h1><p>Please check your connection and try again. If the issue continues, contact reception.</p>${button("Try again", "reload", "", "primary")}</div>`;
  }
}
init();
