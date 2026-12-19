import { money, today, shiftDate, nights } from "./domain.js";
import { photoSources } from "./photos.js";
import { renderResortGallery } from "./resort-gallery.js?v=2.0.1";

import { experiencesMarkup, galleryMarkup, roomPhotoFile } from "./resort-extras.js";

const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
export const ROOM_STYLES = [
  {
    type: "Single",
    name: "The Single",
    image: "single",
    capacity: "One guest",
    layout: "One single bed",
    description:
      "A room for one, with a single bed and space to unpack.",
  },
  {
    type: "Double / Couple",
    name: "The Double",
    image: "double",
    capacity: "Up to two guests",
    layout: "One double bed",
    description:
      "Share a double bed or stretch out on your own after a swim.",
  },
  {
    type: "Family",
    name: "The Family",
    image: "family",
    capacity: "Three to five guests",
    layout:
      "Two double beds; an extra mattress or bed is required for a fifth guest",
    description:
      "Two double beds sleep four. For a fifth guest, add a bed or mattress when you book.",
  },
  {
    type: "Company",
    name: "The Multi-bed Room",
    image: "company",
    capacity: "Six to twelve guests",
    layout: "One room with individual beds",
    description:
      "Sleep up to twelve in one room, with a separate bed for each guest.",
  },
];

export const ROOM_CATEGORIES = ["Air-conditioned", "Non air-conditioned"];
export function normalizeStaySearch(input = {}, now = today()) {
  return {
    arrival: input.arrival ?? now,
    departure: input.departure ?? shiftDate(now, 1),
    guests: Number(input.guests ?? 1),
    category: ROOM_CATEGORIES.includes(input.category) ? input.category : ROOM_CATEGORIES[0],
  };
}
export function defaultStaySearch() { return normalizeStaySearch(); }
export function validateStaySearch(input, now = today()) {
  const errors = {};
  if (!input.arrival || input.arrival < now) errors.arrival = "Choose today or a future check-in date.";
  try { nights(input.arrival, input.departure); }
  catch { errors.departure = "Choose a check-out date after check-in."; }
  const guests = Number(input.guests);
  if (!Number.isInteger(guests) || guests < 1 || guests > 12) errors.guests = "Choose between 1 and 12 guests.";
  if (input.category && !ROOM_CATEGORIES.includes(input.category)) errors.category = "Choose air-conditioned or non air-conditioned.";
  return errors;
}
export function roomChoices(rooms, search, availableIds = null) {
  return rooms.filter(room => room.condition !== "Maintenance" &&
    room.category === normalizeStaySearch(search).category &&
    room.capacity >= Number(search.guests) &&
    (availableIds === null || availableIds.includes(room.id)));
}
export function roomCardState(rooms, style, search, availableIds, checked) {
  const category = normalizeStaySearch(search).category;
  const selected = rooms.filter(r => r.type === style.type && r.category === category).sort((a,b) => a.rate-b.rate);
  const available = selected.filter(r => r.condition !== "Maintenance" && checked && availableIds?.includes(r.id));
  const suitable = available.filter(r => r.capacity >= Number(search.guests));
  const otherCategory = ROOM_CATEGORIES.find(c => c !== category);
  const alternative = rooms.some(r => r.type === style.type && r.category === otherCategory &&
    r.condition !== "Maintenance" && r.capacity >= Number(search.guests) && checked && availableIds?.includes(r.id));
  const room = suitable[0] || available[0] || selected[0] || null;
  if (Object.keys(validateStaySearch(search)).length) return { room, status:"dates", alternative:false };
  if (!checked) return { room, status:"unchecked", alternative:false };
  if (suitable.length) return { room, status:"available", count:suitable.length, alternative:false };
  if (available.length) return { room, status:"capacity", alternative:false };
  return { room, status:"unavailable", alternative:alternative ? otherCategory : false };
}
export function roomCollection({ rooms, search, availableIds = null, checked = false, loading = false }) {
  search = normalizeStaySearch(search);
  const choices = roomChoices(rooms, search, availableIds);
  const matches = [], others = [];
  const duration = Object.keys(validateStaySearch(search)).length ? 0 : nights(search.arrival, search.departure);
  for (const style of ROOM_STYLES) {
    const result = roomCardState(rooms, style, search, availableIds, checked);
    const { room, status, alternative } = result;
    const cap = room?.capacity || ({Single:1,"Double / Couple":2,Family:5,Company:12})[style.type];
    const capacity = cap === 1 ? "1 guest" : `Up to ${cap} guests`;
    let detail, action;
    if (status === "available") {
      detail = `${capacity} · ${result.count} available`;
      action = `<button type="button" class="btn primary room-reserve" data-action="reserve-room" data-id="${escape(room.id)}" aria-label="Reserve ${escape(style.name)}">Reserve room</button>`;
    } else if (status === "capacity") {
      detail = `${capacity} only · your search has ${Number(search.guests)}`;
      action = `<button type="button" class="btn secondary room-reserve" data-action="reserve-with-guests" data-id="${escape(room.id)}" data-guests="${cap}" aria-label="Reserve ${escape(style.name)} for ${cap} guest${cap === 1 ? "" : "s"}">Reserve for ${cap} guest${cap === 1 ? "" : "s"}</button>`;
    } else if (status === "dates") {
      detail = `${capacity} · choose valid stay dates`;
      action = `<button type="button" class="btn secondary room-reserve" data-action="change-dates">Choose dates</button>`;
    } else if (status === "unchecked") {
      detail = `${capacity} · ${loading ? "checking availability…" : "availability not checked"}`;
      action = `<button type="button" class="btn secondary room-reserve" data-action="retry-search" ${loading ? "disabled" : ""}>${loading ? "Checking…" : "Check availability"}</button>`;
    } else {
      detail = `${capacity} · ${room ? "unavailable for these dates" : "not currently listed in this category"}`;
      action = alternative
        ? `<button type="button" class="btn secondary room-reserve" data-action="room-category" data-id="${escape(alternative)}">Try ${alternative === "Air-conditioned" ? "air-conditioned" : "non air-conditioned"}</button>`
        : `<button type="button" class="btn secondary room-reserve" data-action="change-dates">Try other dates</button>`;
    }
    const photo = roomPhotoFile(style.image, search.category);
    const cooling = search.category === "Air-conditioned" ? "Air-conditioned" : "Without air conditioning";
    const subtotal = status === "available"
      ? `<p class="stay-subtotal">Est. ${money(room.rate * duration)} · ${duration} night${duration === 1 ? "" : "s"}</p>` : "";
    (checked && status !== "available" ? others : matches).push(`<article class="stay-card" data-room-type="${escape(style.type)}"><div class="stay-photo"><img src="assets/${photo}"${photoSources("assets/" + photo, "(max-width: 540px) 91vw, (max-width: 1080px) 46vw, (max-width: 1800px) 24vw, 420px")} alt="Illustrative ${escape(style.name.toLowerCase())} · ${escape(cooling.toLowerCase())}" loading="lazy" decoding="async" width="1104" height="672"><span class="stay-cooling">${cooling}</span></div><div class="stay-card-body"><h3>${style.name}</h3><p class="stay-rate">${room ? `From <strong>${money(room.rate).replace(".00", "")}</strong><span> / night</span>` : "Please ask reception"}</p>${subtotal}<p class="room-card-status" id="room-status-${style.image}">${escape(detail)}</p><button type="button" class="room-gallery-link" data-action="room-gallery" data-id="${style.image}" data-room-id="${escape(room?.id)}" data-category="${escape(search.category)}" aria-label="View ${escape(style.name)} photos and details">View photos &amp; details</button>${action}</div></article>`);
  }
  const grid = rows => rows.length ? `<div class="editorial-room-grid">${rows.join("")}</div>` : "";
  const count = choices.length;
  const summary = loading ? "Checking rooms for your stay…" : checked ? `${count} room${count === 1 ? "" : "s"} available · ${escape(search.category.toLowerCase())}` : "Choose your dates and we’ll check available rooms.";
  return `<div class="rooms-intro">
    <div><p class="eyebrow">STAY AT ALBICHIDE</p><h2>Choose your room</h2></div>
    <div class="room-comfort" role="group" aria-label="Room comfort" data-comfort="${ROOM_CATEGORIES.indexOf(search.category)}">
      ${ROOM_CATEGORIES.map(category => `<button type="button" data-action="room-category" data-id="${category}" aria-pressed="${category === search.category}">${category}</button>`).join("")}
    </div>
  </div><p id="availability-status" class="room-results-note" role="status">${summary}</p>
  <div class="room-results"><p class="room-photo-note">Room images illustrate each room type and cooling option.</p>${grid(matches)}
  ${checked && !count ? '<p class="no-rooms-note">No rooms match just yet. Try another comfort option or different dates, or ask reception for help.</p>' : ""}
  ${others.length ? `<h3 class="other-stays">Other room types</h3>${grid(others)}` : ""}</div>`;
}

const glyphs = {
  menu: "M2 8h20M2 16h20",
  close: "m5 5 14 14M19 5 5 19",
  user: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0",
  calendar: "M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3ZM7 2v6m10-6v6M3 11h18",
  guests: "M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM2 21v-1a7 6 0 0 1 14 0v1m0-17a4 4 0 0 1 0 8m2 3a6 6 0 0 1 4 6",
  chevron: "m6 9 6 6 6-6",
  down: "M12 3v17m-7-7 7 7 7-7",
};
const symbol = key => `<svg class="line-icon ${key}" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${glyphs[key]}"/></svg>`;

// Keep the sun and ripples from the resort's favicon at every entry point.
export const crest = `<svg class="resort-crest" viewBox="0 0 52 44" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
  <path d="M15 25a11 11 0 0 1 22 0M26 2v8m-9-6 3 7M9 9l6 6M4 16l8 3M35 4l-3 7m11-2-6 6m11 1-8 3"/>
  <path d="M2 26q6-4 12 0t12 0 12 0 12 0M5 32q5-3 10 0t11 0 11 0 10 0M11 38q4-2 8 0t8 0 8 0 6 0"/>
</svg>`;

export function guestHeader({ user, themeButton, active = "resort" }) {
  const employee = user && user.role !== "Guest";
  const link = (id, label) => `<a href="#${id}" data-resort-section="${id}" ${active === id ? 'aria-current="location"' : ""}>${label}</a>`;
  return `<header class="resort-header">
    <a class="resort-logo" href="#resort" aria-label="Albichide Resort home">${crest}<span>Albichide<small>Resort & Retreat</small></span></a>
    <button type="button" class="resort-menu" aria-controls="guest-links" aria-expanded="false" aria-label="Resort navigation">${symbol("menu")}${symbol("close")}</button>
    <nav id="guest-links" class="resort-navigation" aria-label="Resort navigation">
      ${link("resort", "The resort")}${link("resort-rooms", "Rooms & stays")}
      <button type="button" data-action="resort-map" aria-haspopup="dialog">Resort map</button>
      <button type="button" class="public-restaurant-link" data-action="browse-outlet" data-id="restaurant" aria-haspopup="dialog">Restaurant</button>
      <button type="button" class="public-bar-link" data-action="browse-outlet" data-id="bar" aria-haspopup="dialog">Bar</button>
      <button type="button" class="public-souvenir-link" data-action="browse-outlet" data-id="souvenir" aria-haspopup="dialog">Souvenir Shop</button>
      ${link("resort-contact", "Contact")}
      ${user ? `<a href="#${employee ? "dashboard" : "reservations"}" ${active === "reservations" ? 'aria-current="page"' : ""}>${employee ? "Workspace" : "My stays"}</a>${!employee ? `<a href="#payments" ${active === "payments" ? 'aria-current="page"' : ""}>Payments</a>` : ""}` : ""}
    </nav>
    <div class="resort-header-actions">${themeButton}${user
      ? `<details class="quick-menu"><summary class="guest-access" aria-label="Account menu">${symbol("user")}<span>${escape(user.name.split(" ")[0])}</span></summary>
      <div><button data-action="account">Account settings</button>
      ${employee ? '<a href="#dashboard">Workspace</a>' : '<a href="#reservations">My stays</a><button data-action="dining-list">My table bookings</button><a href="#payments">Payments</a>'}
      <button data-action="logout">Sign out</button></div></details>`
      : `<a class="guest-access" href="#signin">${symbol("user")}Sign in</a>`}
    </div>
  </header>`;
}

const dateFormat = new Intl.DateTimeFormat("en-GB", { day:"numeric", month:"short", year:"numeric", timeZone:"UTC" });
export function displayStayDate(value) {
  const date = new Date(value + "T00:00Z");
  return Number.isFinite(+date) ? dateFormat.format(date) : "Choose date";
}

function dateField(key, title, value, min) {
  return `<label for="stay-${key}" class="date-field">
    ${symbol("calendar")}<span class="booking-label">${title}</span>
    <span class="booking-value" aria-hidden="true">${displayStayDate(value)}</span>${symbol("chevron")}
    <input id="stay-${key}" name="${key}" type="date" value="${escape(value)}" min="${min}" required aria-describedby="${key}-feedback">
    <small class="field-error" id="${key}-feedback" data-error-for="${key}"></small>
  </label>`;
}
export function guestFooter({ contact = "", user }) {
  return `<footer class="resort-footer compact-footer"><span>© ${new Date().getFullYear()} Albichide Resort · Philippines</span><div id="resort-contact">${contact ? `<span class="reception-contact">${escape(contact)}</span>` : "Questions about your stay?"}<button class="footer-help" data-action="guest-help">Contact reception</button></div></footer>`;
}
export function renderResort({
  rooms,
  search,
  availableIds = null,
  checked = false,
  user,
  themeButton,
  contact = "",
  personalNextStep = "",
  location = "",
  directions = "",
  active = "resort",
}) {
  return `<div class="editorial-site compact-resort" id="resort">
    ${guestHeader({ user, themeButton, active })}
    <main>
      <section class="arrival-scene" aria-labelledby="resort-hero-title" data-enter>
        <div class="arrival-copy">
          <p class="arrival-kicker">Albichide Resort <span>Philippines</span></p>
          <h1 id="resort-hero-title">Slow days<br><em>by the pool.</em></h1>
          <a href="#resort-rooms" class="explore-stays">${symbol("down")}Explore our rooms</a>
        </div>
        ${renderResortGallery()}
      </section>
      <div class="stay-planner">
      <section class="booking-dock" id="resort-book" aria-label="Find your stay">
        <form id="resort-search" class="booking-bar" novalidate>
          <input type="hidden" name="category" value="${escape(normalizeStaySearch(search).category)}">
          ${dateField("arrival", "Check-in", search.arrival, today())}
          ${dateField("departure", "Check-out", search.departure, shiftDate(search.arrival || today(), 1))}
          <label for="stay-guests" class="guest-field">
            ${symbol("guests")}<span class="booking-label">Guests</span>${symbol("chevron")}
            <select id="stay-guests" name="guests" aria-describedby="guests-feedback">
              ${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${Number(search.guests) === i + 1 ? "selected" : ""}>${i + 1} guest${i ? "s" : ""}</option>`).join("")}
            </select>
            <small class="field-error" id="guests-feedback" data-error-for="guests"></small>
          </label>
          <button type="submit" class="btn primary booking-submit"><span>Find rooms</span>${symbol("down")}</button>
          <p class="booking-search-message" id="booking-search-message" role="status"></p>
        </form>
      </section>
      <section class="editorial-rooms" id="resort-rooms" aria-label="Rooms and availability">
        <div id="room-collection">${roomCollection({ rooms, search, availableIds, checked })}</div>
      </section>
      </div>
      ${personalNextStep ? `<div class="personal-stay">${personalNextStep}</div>` : ""}
      ${experiencesMarkup({ location, directions })}
      <section class="compact-policies" aria-label="Before you book">
        <details><summary>50% deposit</summary><p>Pay half the cost of your room and bedding. Reception confirms your stay after verifying the deposit.</p></details>
        <details><summary>Beds & guest limits</summary><p>Singles sleep one, doubles sleep two and multi-bed rooms sleep up to twelve. Family rooms sleep four, or five with an extra bed or mattress.</p></details>
        <details><summary>Check-in & your bill</summary><p>Check in at reception with your booking reference. You can review room charges in My stays and settle the balance before you leave.</p></details>
      </section>
    </main>
    ${guestFooter({ contact, user })}
  </div>`;
}

export function roomDetailsMarkup(room, style = ROOM_STYLES.find(item => item.type === room?.type), category = room?.category) {
  return galleryMarkup(style, room, category);
}
