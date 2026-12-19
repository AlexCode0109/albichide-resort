import { randomBytes } from "node:crypto";
import { today } from "./public/js/domain.js";
import { boundedText, canRunOutlet } from "./public/js/workflows.js";
import {
  DINING_TIMES, DINING_AREAS, MAX_DINING_PARTY, DINING_MINUTES, diningStart, diningStatus,
} from "./public/js/dining-rules.js";

const ACTIVE = ["Pending", "Confirmed", "Seated"];
const STAFF_TRANSITIONS = {
  Pending: ["Confirmed", "Declined"],
  Confirmed: ["Seated", "Cancelled", "No-show"],
  Seated: ["Completed"],
};
const fail = (status, message) => Object.assign(Error(message), { status });
const bookings = state => state.diningReservations ?? [];
const minutes = n => n * 60000;

function overlaps(first, second) {
  return Math.abs(diningStart(first) - diningStart(second)) < minutes(DINING_MINUTES);
}

function publicBooking({ id, date, time, guests, area, roomId, notes, status, tables, response, revision, name, phone }) {
  return { id, date, time, guests, area, roomId, notes, status, tables, response, revision, name, phone };
}

export function visibleDiningReservations(state, user, now = Date.now()) {
  const rows = user.role === "Guest"
    ? bookings(state).filter(row => row.userId === user.id)
    : canRunOutlet(user, "restaurant") ? bookings(state) : [];
  return rows.map(row => publicBooking({ ...row, status: diningStatus(row, now) }))
    .sort((a, b) => diningStart(a) - diningStart(b) || a.id.localeCompare(b.id));
}

function createBooking(state, user, input, now = Date.now()) {
  if (!input || typeof input !== "object") throw Error("Enter the reservation details.");
  const guest = user.role === "Guest";
  const requestId = input.requestId;
  if (typeof requestId !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(requestId))
    throw Error("Open a new reservation form and try again.");
  const date = input.date;
  const day = typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Date(date + "T00:00:00Z") : new Date(NaN);
  if (!Number.isFinite(+day) || day.toISOString().slice(0, 10) !== date)
    throw Error("Choose a valid dining date.");
  const time = input.time;
  if (!DINING_TIMES.includes(time)) throw Error("Choose one of the listed dining times.");
  const guests = Number(input.guests);
  if ((typeof input.guests !== "number" && typeof input.guests !== "string") ||
      !Number.isInteger(guests) || guests < 1 || guests > MAX_DINING_PARTY)
    throw Error(`Enter a party size from 1 to ${MAX_DINING_PARTY}.`);
  const area = input.area || "";
  if (area && !DINING_AREAS.includes(area)) throw Error("Choose a listed dining area or No preference.");
  const name = boundedText(input.name, 80, "Name", true);
  const phone = boundedText(input.phone, 40, "Phone", true);
  if (!/^\+?[0-9(). -]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, "")))
    throw Error("Enter a phone number the restaurant can call.");
  const notes = boundedText(input.notes, 350, "Dining requests");
  const roomId = boundedText(input.roomId, 24, "Room");
  const details = { date, time, guests, area, name, phone, notes, roomId };
  const own = guest
    ? bookings(state).filter(row => row.userId === user.id)
    : bookings(state).filter(row => row.createdBy === user.id);
  const previous = own.find(row => row.requestId === requestId);
  if (previous) {
    if (Object.keys(details).every(key => previous[key] === details[key])) return previous;
    throw fail(409, "This request was already submitted with different details. Check table bookings first.");
  }
  if (diningStart(details) <= now) throw Error("Choose a dining time in the future. Times are in the Philippines.");
  const currentDay = today();
  const roomMatchesStay = stay =>
    stay.roomId === roomId &&
    ["Confirmed", "Checked in"].includes(stay.status) &&
    ((date >= stay.arrival && date < stay.departure) ||
      (stay.status === "Checked in" && stay.departure <= currentDay && date === currentDay));
  if (roomId && !state.reservations.some(stay => (!guest || stay.userId === user.id) && roomMatchesStay(stay)))
    throw Error(guest
      ? "Choose your active stay room for that date or leave the room selection blank."
      : "Choose an active confirmed or checked-in room for that date, or leave it blank.");
  if (guest && own.some(row => ACTIVE.includes(diningStatus(row, now)) && overlaps(row, details)))
    throw fail(409, "You already have a table request or reservation around that time. Check My table bookings.");

  let initialStatus = "Pending";
  let tables = [];
  let response = "";
  if (!guest && typeof input.tables === "string" && input.tables.trim()) {
    tables = assignTables(input.tables);
    if (bookings(state).some(other => ["Confirmed", "Seated"].includes(other.status) &&
        overlaps(details, other) && other.tables.some(table => tables.includes(table)))) {
      throw fail(409, "One of those tables is already reserved around that time. Choose a different table.");
    }
    initialStatus = "Confirmed";
    response = boundedText(input.response, 240, "Message to guest");
  }

  const linkedStay = !guest && roomId
    ? state.reservations.find(roomMatchesStay)
    : null;
  const booking = {
    id: "DT-" + randomBytes(6).toString("hex").toUpperCase(),
    userId: guest ? user.id : (linkedStay?.userId || null),
    createdBy: user.id,
    requestId, ...details, status: initialStatus, revision: 0,
    tables, response,
  };
  (state.diningReservations ||= []).push(booking);
  return booking;
}

function assignTables(input) {
  const raw = boundedText(input, 120, "Table codes", true);
  const tables = [...new Set(raw.split(",").map(table => table.trim().toUpperCase().replace(/ +/g, " ")).filter(Boolean))];
  if (!tables.length || tables.length > 8 || tables.some(table => !/^[A-Z0-9][A-Z0-9 -]{0,19}$/.test(table)))
    throw Error("Enter up to eight table codes, separated by commas.");
  return tables;
}

function changeBooking(state, user, id, input, now = Date.now()) {
  const guest = user.role === "Guest";
  const row = bookings(state).find(booking => booking.id === id && (!guest || booking.userId === user.id));
  if (!row) throw fail(404, "Table reservation not found.");
  if (!Number.isInteger(input?.revision) || input.revision !== row.revision)
    throw fail(409, "This reservation has changed. Refresh it before trying again.");

  const status = diningStatus(row, now);
  const intent = input.status;
  const start = diningStart(row);
  if (guest ? intent !== "Cancelled" || !["Pending", "Confirmed"].includes(status) || start <= now
    : !STAFF_TRANSITIONS[status]?.includes(intent)) {
    throw fail(409, "That action is no longer available for this reservation.");
  }

  if (intent === "Confirmed") {
    const tables = assignTables(input.tables);
    if (bookings(state).some(other => other.id !== id && ["Confirmed", "Seated"].includes(other.status) &&
        overlaps(row, other) && other.tables.some(table => tables.includes(table)))) {
      throw fail(409, "One of those tables is already reserved around that time. Choose a different table.");
    }
    row.tables = tables;
  }
  if (intent === "Seated") {
    if (now < start - minutes(15) || now >= start + minutes(DINING_MINUTES))
      throw Error("Seat the party from 15 minutes before the reservation until the end of its seating window.");
    if (bookings(state).some(other => other.id !== id && other.status === "Seated" &&
        other.tables.some(table => row.tables.includes(table))))
      throw fail(409, "One of these tables still has a seated party. Complete that seating first.");
  }
  if (intent === "No-show" && now < start)
    throw Error("You can mark a no-show once the scheduled time has passed.");

  const response = guest ? "" : boundedText(input.response, 240, "Message to guest");
  if (response || ["Cancelled", "Declined", "No-show"].includes(intent)) row.response = response;
  row.status = intent;
  row.revision++;
  return row;
}

export function openDining({ load, transaction, body, json }) {
  return async (req, res, route, method, user) => {
    const root = "/api/dining/reservations";
    const update = /^\/api\/dining\/reservations\/(DT-[A-F0-9]{12})$/.exec(route);
    if (route !== root && !update) return false;
    const guest = user.role === "Guest";
    if (!guest && !canRunOutlet(user, "restaurant"))
      throw fail(403, "You do not have access to table reservations.");
    if (route === root && method === "GET") {
      json(res, 200, { reservations: visibleDiningReservations(load(), user) });
      return true;
    }
    if (route === root && method === "POST") {
      const input = await body(req);
      const booking = transaction(user, guest ? "Requested dining table" : "Created dining reservation", state => createBooking(state, user, input));
      json(res, 201, { reservation: publicBooking({ ...booking, status: diningStatus(booking) }) });
      return true;
    }
    if (update && method === "PUT") {
      const input = await body(req);
      const booking = transaction(user, "Updated dining reservation", state => changeBooking(state, user, update[1], input));
      json(res, 200, { reservation: publicBooking(booking) });
      return true;
    }
    throw fail(405, "This action is unavailable.");
  };
}
