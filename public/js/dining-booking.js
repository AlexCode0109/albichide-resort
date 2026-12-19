import { shiftDate, today } from "./domain.js";
import { escapeHtml as e } from "./resort-extras.js";
import { photoSources } from "./photos.js";
import {
  DINING_AREAS, DINING_TIMES, MAX_DINING_PARTY, DINING_MINUTES, diningStart, diningTimeLabel,
} from "./dining-rules.js";

const error = '<p class="form-error" role="alert" hidden></p>';
const statusTone = { Pending: "pending", Confirmed: "confirmed", Seated: "confirmed" };
const status = row => `<span class="dining-status ${statusTone[row.status] || "closed"}">${e(row.status)}</span>`;
const dateLabel = value => new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila", weekday: "short", month: "short", day: "numeric", year: "numeric",
}).format(new Date(value + "T00:00:00+08:00"));
const party = count => `${count} guest${count === 1 ? "" : "s"}`;
const when = row => `${dateLabel(row.date)} · ${diningTimeLabel(row.time)}`;
const active = row => ["Pending", "Confirmed", "Seated"].includes(row.status);

export function diningBookingForm(user, stays) {
  const now = Date.now();
  const day = today();
  const date = DINING_TIMES.some(time => diningStart({ date: day, time }) > now) ? day : shiftDate(day, 1);
  const photo = "assets/map-restaurant.jpg";
  const rooms = stays.filter(stay => ["Confirmed", "Checked in"].includes(stay.status) && (stay.departure > day || stay.status === "Checked in"));
  return `<div class="dining-booking-layout">
    <img class="dining-booking-photo" src="${photo}"${photoSources(photo, "(max-width: 680px) 92vw, 360px")}
         alt="Timber tables and warm lights in the garden restaurant" width="1536" height="1024" decoding="async">
    <form id="dining-booking-form" class="workflow-form" data-request="${crypto.randomUUID()}">
      <p class="dining-booking-intro">Choose when you’d like to dine. The restaurant team will review your request and update it in My table bookings.</p>
      ${error}
      <div class="dining-booking-fields">
        <label>Date<input name="date" type="date" min="${day}" value="${date}" required></label>
        <label>Time <span class="muted">(Philippine time)</span><select name="time" required><option value="">Choose a time</option>
          ${DINING_TIMES.map(time => `<option value="${time}">${diningTimeLabel(time)}</option>`).join("")}
        </select></label>
        <label>Party size<input name="guests" type="number" value="2" min="1" max="${MAX_DINING_PARTY}" inputmode="numeric" required></label>
        <label>Name<input name="name" value="${e(user.name)}" autocomplete="name" maxlength="80" required></label>
        <label>Phone<input name="phone" type="tel" value="${e(user.phone)}" autocomplete="tel" maxlength="40" required></label>
        <details class="dining-full preferences"><summary>Area, room and special requests · optional</summary>
        <label>Dining area<select name="area"><option value="">No preference</option>${DINING_AREAS.map(area =>
          `<option>${e(area)}</option>`).join("")}</select></label>
        ${rooms.length ? `<label class="dining-full">Room · optional<select name="roomId"><option value="">No room selected</option>
          ${rooms.map(stay => `<option value="${e(stay.roomId)}" data-arrival="${e(stay.arrival)}" data-departure="${e(stay.departure)}" data-status="${e(stay.status)}">Room ${e(stay.roomId)}${stay.status === "Confirmed" ? " (Confirmed)" : ""}</option>`).join("")}
        </select></label>` : ""}
        <label class="dining-full">Special requests · optional<textarea name="notes" rows="2" maxlength="350" placeholder="High chair, dietary requests or an occasion"></textarea></label></details>
      </div>
      <div class="dining-booking-actions">
        <button type="button" class="btn secondary" data-action="dining-list">My table bookings</button>
        <button type="submit" class="btn primary">Request a table</button>
      </div>
    </form>
  </div>`;
}

export function staffDiningBookingForm(stays = []) {
  const now = Date.now();
  const day = today();
  const date = DINING_TIMES.some(time => diningStart({ date: day, time }) > now) ? day : shiftDate(day, 1);
  const rooms = stays.filter(stay => ["Confirmed", "Checked in"].includes(stay.status) && (stay.departure > day || stay.status === "Checked in"));
  return `<form id="dining-booking-form" class="workflow-form" data-request="${crypto.randomUUID()}" data-staff="true">
    <p class="muted">Record a walk-in or phone reservation. Enter table codes to confirm immediately, or leave blank to save as pending.</p>
    ${error}
    <div class="dining-booking-fields">
      <label>Date<input name="date" type="date" min="${day}" value="${date}" required></label>
      <label>Time <span class="muted">(Philippine time)</span><select name="time" required><option value="">Choose a time</option>
        ${DINING_TIMES.map(time => `<option value="${time}">${diningTimeLabel(time)}</option>`).join("")}
      </select></label>
      <label>Party size<input name="guests" type="number" value="2" min="1" max="${MAX_DINING_PARTY}" inputmode="numeric" required></label>
      <label>Guest name<input name="name" maxlength="80" required placeholder="Full name"></label>
      <label>Phone<input name="phone" type="tel" maxlength="40" required placeholder="09XX XXX XXXX"></label>
      <label>Dining area<select name="area"><option value="">No preference</option>${DINING_AREAS.map(area =>
        `<option>${e(area)}</option>`).join("")}</select></label>
      ${rooms.length ? `<label class="dining-full">Linked room · optional<select name="roomId"><option value="">Walk-in / no room</option>
        ${rooms.map(stay => `<option value="${e(stay.roomId)}" data-arrival="${e(stay.arrival)}" data-departure="${e(stay.departure)}" data-status="${e(stay.status)}">Room ${e(stay.roomId)} · ${e(stay.guest || stay.id)}</option>`).join("")}
      </select></label>` : ""}
      <label class="dining-full">Table codes · optional (confirm immediately)<input name="tables" maxlength="120" placeholder="e.g. T2 or T2, T3"></label>
      <label class="dining-full">Special requests · optional<textarea name="notes" rows="2" maxlength="350" placeholder="High chair, dietary requests or an occasion"></textarea></label>
    </div>
    <div class="dining-booking-actions">
      <button type="submit" class="btn primary">Save table reservation</button>
    </div>
  </form>`;
}

export function bindDiningDate(form) {
  const { date, time, roomId } = form.elements;
  function updateChoices() {
    const now = Date.now();
    const currentDay = today();
    for (const option of time.options) {
      if (option.value) option.disabled = !date.value || diningStart({ date: date.value, time: option.value }) <= now;
    }
    if (time.selectedOptions[0]?.disabled) time.value = "";
    for (const option of roomId?.options || []) {
      if (option.value) {
        const overdue = option.dataset.status === "Checked in" && option.dataset.departure <= currentDay && date.value === currentDay;
        option.disabled = !date.value || (!overdue && (date.value < option.dataset.arrival || date.value >= option.dataset.departure));
      }
    }
    if (roomId?.selectedOptions[0]?.disabled) roomId.value = "";
  }
  date.addEventListener("input", updateChoices);
  date.addEventListener("change", updateChoices);
  updateChoices();
}

function bookingDetails(row, staff = false) {
  return `<p class="dining-when">${e(staff ? when(row) : dateLabel(row.date))} · ${party(row.guests)}</p>
    ${row.area ? `<p class="muted">Preferred area · ${e(row.area)}</p>` : ""}
    ${row.roomId ? `<p class="muted">Room ${e(row.roomId)}</p>` : ""}
    ${staff ? `<p><a href="tel:${e(row.phone.replace(/[^+0-9]/g, ""))}">${e(row.phone)}</a></p>` : ""}
    ${row.notes ? `<p class="dining-note"><strong>Guest request</strong> · ${e(row.notes)}</p>` : ""}
    ${row.tables.length && !["Cancelled", "Declined", "Expired"].includes(row.status) ? `<p class="muted">Table${row.tables.length === 1 ? "" : "s"} · ${e(row.tables.join(", "))}</p>` : ""}
    ${row.response ? `<p class="dining-note"><strong>Restaurant</strong> · ${e(row.response)}</p>` : ""}`;
}

function bookingCard(row, staff) {
  const canCancel = ["Pending", "Confirmed"].includes(row.status) && diningStart(row) > Date.now();
  return `<article class="dining-reservation">
    <div class="dining-reservation-heading">
      <div><p class="dining-reference">${e(row.id)}</p><h3>${staff ? e(row.name) : e(diningTimeLabel(row.time))}</h3></div>
      ${status(row)}
    </div>
    ${bookingDetails(row, staff)}
    ${staff && active(row) ? `<button type="button" class="btn secondary" data-action="dining-review" data-id="${e(row.id)}">${row.status === "Pending" ? "Review request" : "Manage booking"}</button>`
      : !staff && canCancel ? `<button type="button" class="dining-cancel-link" data-action="dining-cancel" data-id="${e(row.id)}">${row.status === "Pending" ? "Cancel request" : "Cancel booking"}</button>` : ""}
  </article>`;
}

export function nextDining(rows) {
  const row = rows.filter(active).sort((a,b) => diningStart(a) - diningStart(b))
    .find(r => diningStart(r) >= Date.now() || r.status === "Seated");
  return row ? `<div><strong>Restaurant · ${e(row.status)}</strong>${bookingDetails(row)}
    <p>${e(diningTimeLabel(row.time))} · Philippine time</p></div>` : "";
}

function bookingList(rows, staff) {
  const current = rows.filter(active);
  const past = rows.filter(row => !active(row)).reverse();
  const day = today();
  const sections = staff ? [
    ["Needs review", current.filter(r => r.status === "Pending")],
    ["Today’s service", current.filter(r => r.status !== "Pending" && r.date <= day)],
    ["Upcoming", current.filter(r => r.status !== "Pending" && r.date > day)],
  ] : [["", current]];
  const cards = sections.filter(([,items]) => items.length).map(([label,items]) =>
    (label ? `<h4>${label} · ${items.length}</h4>` : "") + items.map(row => bookingCard(row, staff)).join("")).join("");
  return `<div class="dining-reservation-list">${current.length ? cards
    : `<p class="dining-empty">${staff ? "No active table requests or bookings." : "You have no active table bookings."}</p>`}</div>
    ${past.length ? `<details class="dining-history"><summary>History · ${past.length}</summary>
      <div class="dining-reservation-list">${past.map(row => bookingCard(row, staff)).join("")}</div>
    </details>` : ""}`;
}

export function guestDiningBookings(rows, confirmation) {
  return `${confirmation ? `<p class="dining-receipt" role="status"><strong>${confirmation.status === "Pending" ? "Request received" : "Request already received"}</strong>
    <span>${e(confirmation.id)} · ${confirmation.status === "Pending" ? "Waiting for the restaurant team to confirm." : "See the latest status below."}</span></p>` : ""}
    ${bookingList(rows, false)}
    <div class="dining-booking-actions"><button type="button" class="btn secondary" data-action="browse-outlet" data-id="restaurant">Restaurant menu</button>
      <button type="button" class="btn primary" data-action="dining-book">Reserve a table</button></div>`;
}

export function diningQueue(rows) {
  const pending = rows.filter(row => row.status === "Pending").length;
  return `<section class="card dining-queue" aria-labelledby="dining-queue-title">
    <div class="card-heading">
      <div><h3 id="dining-queue-title">Table reservations</h3>
      <p>${pending ? `${pending} request${pending === 1 ? "" : "s"} awaiting review` : "No requests awaiting review"} · Philippine time</p></div>
      <button type="button" class="btn secondary" data-action="dining-staff-new">New table booking</button>
    </div>
    ${bookingList(rows, true)}
  </section>`;
}

export function diningReviewForm(row) {
  const actions = {
    Pending: [["Confirmed", "Confirm reservation"], ["Declined", "Decline request"]],
    Confirmed: [["Seated", "Mark as seated"], ["Cancelled", "Cancel reservation"], ["No-show", "Mark as no-show"]],
    Seated: [["Completed", "Complete seating"]],
  }[row.status] || [];
  return `<form class="workflow-form" id="dining-review-form" data-id="${e(row.id)}" data-revision="${row.revision}">
    <div class="dining-review-summary">${status(row)}<h3>${e(row.name)}</h3>${bookingDetails(row, true)}</div>
    ${error}
    ${actions.length ? `<label>Action<select name="status" required>
      ${actions.map(([value, label]) => `<option value="${value}">${label}</option>`).join("")}
    </select></label>
    ${row.status === "Pending" ? `<label class="dining-tables-field">Table codes for confirmation<input name="tables" maxlength="120" placeholder="e.g. T2 or T2, T3">
      <span class="muted">Choose tables that fit the party. Each reservation blocks its tables for ${DINING_MINUTES} minutes.</span></label>` : ""}
    <label>Message to guest · optional<textarea name="response" maxlength="240" rows="2"></textarea></label>
    <button type="submit" class="btn primary">Save status</button>` : ""}
  </form>`;
}

export function diningCancelForm(row) {
  return `<form id="dining-cancel-form" class="workflow-form" data-id="${e(row.id)}" data-revision="${row.revision}">
    <p>Cancel your table booking for ${party(row.guests)} on ${e(when(row))}?</p>
    ${error}<div class="dining-booking-actions">
      <button type="button" class="btn secondary" data-action="dining-list">Keep booking</button>
      <button type="submit" class="btn primary">Confirm cancellation</button>
    </div>
  </form>`;
}
