import { money, today, shiftDate, nights } from "./domain.js";
import { renderResortGallery } from "./resort-gallery.js?v=1.7.1";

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
      "A little space of your own. A simple, comfortable room for an unhurried solo stay.",
  },
  {
    type: "Double / Couple",
    name: "The Double",
    image: "double",
    capacity: "Up to two guests",
    layout: "One double bed",
    description:
      "For time together. A double bed and a comfortable place to return to after a day by the pool.",
  },
  {
    type: "Family",
    name: "The Family",
    image: "family",
    capacity: "Three to five guests",
    layout:
      "Two double beds; an extra mattress or bed is required for a fifth guest",
    description:
      "Room for the people who make a getaway feel like home. Choose extra bedding when you book.",
  },
  {
    type: "Company",
    name: "The Group",
    image: "company",
    capacity: "Six to twelve guests",
    layout: "A shared group room with individual beds",
    description:
      "Keep everyone together. A practical shared space for company outings, reunions, and a little time away.",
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
  const cards = ROOM_STYLES.map(style => {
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
    return `<article class="stay-card" data-room-type="${escape(style.type)}"><div class="stay-photo"><img src="assets/${style.image}.jpg" alt="${escape(style.layout)}" loading="lazy" width="1000" height="667"></div><div class="stay-card-body"><h3>${style.name}</h3><p class="stay-rate">${room ? `From <strong>${money(room.rate).replace(".00", "")}</strong><span> / night</span>` : "Please ask reception"}</p><p class="room-card-status" id="room-status-${style.image}">${escape(detail)}</p>${action}</div></article>`;
  }).join("");
  const count = choices.length;
  const summary = loading ? "Checking rooms for your stay…" : checked ? `${count} room${count === 1 ? "" : "s"} available · ${escape(search.category.toLowerCase())}` : "Choose your dates and we’ll check available rooms.";
  return `<div class="rooms-intro">
    <div><p class="eyebrow">ROOMS & STAYS</p><h2>Find a room you’ll love.</h2></div>
    <div class="room-comfort" role="group" aria-label="Room comfort" data-comfort="${ROOM_CATEGORIES.indexOf(search.category)}">
      ${ROOM_CATEGORIES.map(category => `<button type="button" data-action="room-category" data-id="${category}" aria-pressed="${category === search.category}">${category}</button>`).join("")}
    </div>
  </div><p id="availability-status" class="room-results-note" role="status">${summary}</p>
  <div class="room-results"><div class="editorial-room-grid">${cards}</div>
  ${checked && !count ? '<p class="no-rooms-note">No rooms match just yet. Try another comfort option or different dates, or ask reception for help.</p>' : ""}</div>`;
}

export function guestHeader({ user, themeButton, active = "resort" }) {
  const employee = user && user.role !== "Guest";
  const sectionLink = (id, label) => `<a href="#${id}" data-resort-section="${id}" aria-label="${label}" ${active === id ? 'aria-current="location"' : ""}>${id === "resort-rooms" ? '<span class="nav-wide">Rooms & stays</span><span class="nav-short">Rooms</span>' : label}</a>`;
  return `<header class="resort-header"><a class="resort-wordmark" href="#resort" aria-label="Albichide Resort home"><span>ALBICHIDE</span><small>RESORT & RETREAT</small></a><nav class="resort-navigation" aria-label="Resort navigation">${sectionLink("resort", "The resort")}${sectionLink("resort-rooms", "Rooms & stays")}${sectionLink("resort-contact", "Contact")}<button type="button" class="resort-map-link" data-action="resort-map" aria-haspopup="dialog" aria-label="Resort map"><span class="nav-wide">Resort map</span><span class="nav-short">Map</span></button>${user ? `<a href="#${employee ? "dashboard" : "reservations"}" ${active === "reservations" ? 'aria-current="page"' : ""}>${employee ? "Workspace" : "My stays"}</a>${!employee ? `<a href="#payments" ${active === "payments" ? 'aria-current="page"' : ""}>Payments</a>` : ""}` : '<a href="#signin">Sign in</a>'}</nav><div class="resort-header-actions">${themeButton}${user ? `<button class="resort-account" data-action="account" aria-label="Open account menu">${escape(user.name.split(" ")[0])}</button>` : ""}</div></header>`;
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
  active = "resort",
}) {
  return `<div class="editorial-site compact-resort" id="resort">
    ${guestHeader({ user, themeButton, active })}
    <main>
      <section class="editorial-hero" aria-labelledby="resort-hero-title">
        <div class="hero-copy">
          <p class="eyebrow">YOUR POOLSIDE GETAWAY</p>
          <h1 id="resort-hero-title">Welcome to Albichide.<br><em>Stay, swim, and unwind.</em></h1>
        </div>
        ${renderResortGallery()}
      </section>
      <section class="booking-dock" id="resort-book" aria-label="Find your stay">
        <form id="resort-search" class="booking-bar" novalidate>
          <input type="hidden" name="category" value="${escape(normalizeStaySearch(search).category)}">
          <label for="stay-arrival">Check-in
            <input id="stay-arrival" name="arrival" type="date" value="${escape(search.arrival)}" min="${today()}" required aria-describedby="arrival-feedback">
            <small class="field-error" id="arrival-feedback" data-error-for="arrival"></small>
          </label>
          <label for="stay-departure">Check-out
            <input id="stay-departure" name="departure" type="date" value="${escape(search.departure)}" min="${shiftDate(search.arrival || today(), 1)}" required aria-describedby="departure-feedback">
            <small class="field-error" id="departure-feedback" data-error-for="departure"></small>
          </label>
          <label for="stay-guests">Guests
            <select id="stay-guests" name="guests" aria-describedby="guests-feedback">
              ${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${Number(search.guests) === i + 1 ? "selected" : ""}>${i + 1} guest${i ? "s" : ""}</option>`).join("")}
            </select>
            <small class="field-error" id="guests-feedback" data-error-for="guests"></small>
          </label>
          <button type="submit" class="btn primary booking-submit">Find rooms</button>
          <p class="booking-search-message" id="booking-search-message" role="status"></p>
        </form>
      </section>
      <section class="editorial-rooms" id="resort-rooms">
        <div id="room-collection">${roomCollection({ rooms, search, availableIds, checked })}</div>
      </section>
      ${personalNextStep ? `<div class="personal-stay">${personalNextStep}</div>` : ""}
      <section class="compact-policies" aria-label="Before you book">
        <details><summary>50% deposit</summary><p>Pay half of your booked room nights and bedding. Reception verifies your payment before confirming the reservation.</p></details>
        <details><summary>Beds & guest limits</summary><p>Single: 1. Double: 2. Family: up to 5, with an extra mattress or bed for the fifth guest. Group: up to 12. Extra bedding does not raise these limits.</p></details>
        <details><summary>Check-in & your bill</summary><p>Reception handles check-in and check-out. Later room charges are added to your bill and settled before check-out. Sign in to manage your own stays.</p></details>
      </section>
    </main>
    ${guestFooter({ contact, user })}
  </div>`;
}

export function roomDetailsMarkup(room) {
  const style = ROOM_STYLES.find((s) => s.type === room.type);
  return `<div class="room-detail-photograph"><img src="assets/${style.image}.jpg" alt="${escape(style.layout)}" width="1000" height="667"></div><div class="room-detail-copy"><p class="eyebrow">${escape(room.category)}</p><h3>${style.name}</h3><p>${style.description}</p><dl class="room-details-list"><div><dt>Your room</dt><dd>${escape(room.name)} · ${escape(room.id)}</dd></div><div><dt>Guests</dt><dd>${style.capacity}</dd></div><div><dt>Beds</dt><dd>${style.layout}</dd></div><div><dt>Nightly rate</dt><dd>${money(room.rate)}</dd></div></dl><p class="room-detail-note">Reserve with a 50% accommodation deposit. Extra bedding is priced per night and shown before you confirm.</p><button type="button" class="btn primary full" data-action="reserve-room" data-id="${escape(room.id)}">Reserve this room</button></div>`;
}
