// Business rules shared by the UI and future sales modules. No DOM or storage here.
export const ADDONS = [
  { id: "bedding", name: "Extra bedding set", rate: 150 },
  { id: "mattress", name: "Extra mattress", rate: 250 },
  { id: "bed", name: "Extra bed", rate: 400 },
];
export const ROOM_AMENITIES = [
  { key: "bathroom", label: "Bathroom", example: "Private bathroom with shower" },
  { key: "view", label: "Room view", example: "Garden, pool or beach view" },
  { key: "toiletries", label: "Toiletries", example: "Soap and shampoo provided" },
  { key: "extras", label: "Other amenities", example: "Wi-Fi, towels or a mini fridge" },
];
export const ROOM_AMENITY_LIMIT = 160;
export const CLOSED = ["Checked out", "Cancelled", "No-show", "Expired"];
export const money = (amount) =>
  new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 2,
  }).format(amount);
export const round = (amount) =>
  Math.round((amount + Number.EPSILON) * 100) / 100;
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export function shiftDate(date, days) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function nights(arrival, departure) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(arrival || "") ||
    !/^\d{4}-\d{2}-\d{2}$/.test(departure || "")
  )
    throw Error("Choose valid arrival and departure dates.");
  const a = new Date(arrival + "T00:00:00Z"),
    b = new Date(departure + "T00:00:00Z");
  if (
    !Number.isFinite(+a) ||
    !Number.isFinite(+b) ||
    a.toISOString().slice(0, 10) !== arrival ||
    b.toISOString().slice(0, 10) !== departure
  )
    throw Error("Choose valid dates.");
  const value = (b - a) / 86400000;
  if (value < 1) throw Error("Check-out must be after check-in.");
  return value;
}
export function quote(room, arrival, departure, addons = {}) {
  const count = nights(arrival, departure);
  let extras = 0;
  for (const item of ADDONS) {
    const qty = Number(addons[item.id] || 0);
    if (!Number.isInteger(qty) || qty < 0 || qty > 2)
      throw Error("Choose 0–2 of each bedding option.");
    extras += qty * item.rate * count;
  }
  if (Number(addons.bed || 0) + Number(addons.mattress || 0) > 2)
    throw Error(
      "A room can fit at most two extra beds or mattresses combined.",
    );
  const roomTotal = round(room.rate * count),
    accommodation = round(roomTotal + extras);
  return {
    nights: count,
    roomTotal,
    extras: round(extras),
    accommodation,
    deposit: round(accommodation * 0.5),
  };
}
export const paid = (reservation) =>
  round(reservation.payments.reduce((sum, p) => sum + p.amount, 0));
export const discountTotal = (reservation) =>
  round((reservation.discounts || []).reduce((sum, d) => sum + d.amount, 0));
export const total = (reservation) =>
  Math.max(
    0,
    round(
      reservation.accommodation +
        reservation.charges.reduce((sum, c) => sum + c.quantity * c.unitPrice, 0) -
        discountTotal(reservation),
    ),
  );
export const balance = (reservation) =>
  Math.max(0, round(total(reservation) - paid(reservation)));
export function isRoomAvailable(
  state,
  roomId,
  arrival,
  departure,
  exceptId = null,
  now = today(),
) {
  const room = state.rooms.find((r) => r.id === roomId);
  if (!room || room.condition === "Maintenance") return false;
  return !state.reservations.some(
    (r) =>
      r.id !== exceptId &&
      r.roomId === roomId &&
      !CLOSED.includes(r.status) &&
      arrival <
        (r.status === "Checked in" && r.departure <= now
          ? "9999-12-31"
          : r.departure) &&
      departure > r.arrival,
  );
}
export function createReservation(state, input, now = today()) {
  const room = state.rooms.find((r) => r.id === input.roomId);
  if (!room) throw Error("Choose a room.");
  if (!input.guest?.trim() || !input.phone?.trim())
    throw Error("Enter the guest name and contact number.");
  if (input.guest.trim().length > 80 || input.phone.trim().length > 40)
    throw Error("Guest details are too long.");
  if (input.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email))
    throw Error("Enter a valid email address.");
  const guests = Number(input.guests);
  if (!Number.isInteger(guests) || guests < 1 || guests > room.capacity)
    throw Error(
      `This room allows 1–${room.capacity} guests. Extra bedding does not increase its guest limit.`,
    );
  if (input.expectedRate !== undefined && round(Number(input.expectedRate)) !== room.rate)
    throw Error("The nightly rate changed. Close this form and reopen the room to review the current price before reserving.");
  const pricing = quote(room, input.arrival, input.departure, input.addons);
  if (
    room.type === "Family" &&
    guests === 5 &&
    Number(input.addons?.bed || 0) + Number(input.addons?.mattress || 0) < 1
  )
    throw Error(
      "A family room has two double beds. Add a mattress or extra bed for the fifth guest.",
    );
  if (input.arrival < now)
    throw Error("A new reservation cannot start in the past.");
  if (!isRoomAvailable(state, room.id, input.arrival, input.departure, null, now))
    throw Error(
      "This room is unavailable for those dates. Choose another room or date.",
    );
  const sequence = state.nextReservation;
  const r = {
    id: `CH-${String(sequence).padStart(4, "0")}`,
    guest: input.guest.trim(),
    phone: input.phone.trim(),
    email: (input.email || "").trim(),
    guests,
    roomId: room.id,
    arrival: input.arrival,
    departure: input.departure,
    addons: Object.fromEntries(
      ADDONS.map((item) => [item.id, Number(input.addons?.[item.id] || 0)]).filter(
        ([, qty]) => qty > 0,
      ),
    ),
    rate: room.rate,
    ...pricing,
    status: "Pending deposit",
    notes: (input.notes || "").trim().slice(0, 400),
    charges: [],
    payments: [],
    createdAt: now,
  };
  const temporary = { ...state, reservations: [...state.reservations, r] };
  if (input.recordDeposit)
    recordPayment(
      temporary,
      r.id,
      pricing.deposit,
      input.method || "Cash",
      input.reference || "",
      now,
    );
  state.reservations.push(r);
  state.nextReservation++;
  state.nextReceipt = temporary.nextReceipt;
  return r;
}
export function recordPayment(
  state,
  reservationId,
  amount,
  method,
  reference = "",
  date = today(),
) {
  const r = state.reservations.find((r) => r.id === reservationId);
  if (!r || CLOSED.includes(r.status)) throw Error("This booking is closed.");
  amount = round(Number(amount));
  if (!Number.isFinite(amount) || amount <= 0 || amount > balance(r))
    throw Error(
      "Enter an amount above zero and no higher than the remaining balance.",
    );
  if (!["Cash", "GCash", "Bank transfer", "Card"].includes(method))
    throw Error("Choose a payment method.");
  if (method !== "Cash" && !reference.trim())
    throw Error("Enter the payment reference number.");
  const depositDue = round(r.deposit - paid(r));
  if (r.status === "Pending deposit" && amount !== depositDue && amount !== balance(r))
    throw Error(
      "The reservation deposit must equal 50% of the booked accommodation cost (or the full remaining balance).",
    );
  if (reference.length > 100) throw Error("The reference number is too long.");
  if (
    reference.trim() &&
    state.reservations.some((b) =>
      b.payments.some(
        (p) => p.method === method && p.reference === reference.trim(),
      ),
    )
  )
    throw Error("That payment reference has already been recorded.");
  const payment = {
    id: `RCP-${String(state.nextReceipt++).padStart(5, "0")}`,
    amount,
    method,
    reference: reference.trim(),
    date,
  };
  r.payments.push(payment);
  if (r.status === "Pending deposit" && paid(r) >= r.deposit)
    r.status = "Confirmed";
  return payment;
}
export function checkIn(state, id, date = today()) {
  const r = state.reservations.find((r) => r.id === id);
  if (!r || r.status !== "Confirmed" || paid(r) < r.deposit)
    throw Error("Record the 50% deposit before check-in.");
  if (date < r.arrival || date >= r.departure)
    throw Error("Check-in must take place within the booked stay dates.");
  const room = state.rooms.find((x) => x.id === r.roomId);
  if (room.condition !== "Ready")
    throw Error("The room must be ready before check-in.");
  if (!isRoomAvailable(state, room.id, r.arrival, r.departure, id, date))
    throw Error("Another guest is still using this room.");
  r.status = "Checked in";
  r.actualCheckIn = date;
}
export function checkOut(state, id, date = today()) {
  const r = state.reservations.find((r) => r.id === id);
  if (!r || r.status !== "Checked in")
    throw Error("Only an in-house guest can check out.");
  if (balance(r) > 0)
    throw Error("Settle the full room bill before check-out.");
  r.status = "Checked out";
  r.actualCheckOut = date;
  state.rooms.find((x) => x.id === r.roomId).condition = "Housekeeping";
}
// Sales modules can call this with a unique saleId; duplicate sale IDs are rejected.
export function addRoomCharge(
  state,
  reservationId,
  { description, quantity = 1, unitPrice, source = "Front desk", saleId = "" },
) {
  const r = state.reservations.find((r) => r.id === reservationId);
  if (!r || r.status !== "Checked in")
    throw Error("Room charges are allowed only for checked-in guests.");
  if (!description?.trim() || description.length > 120)
    throw Error("Enter a charge description, up to 120 characters.");
  if (!["Front desk", "Bar", "Restaurant", "Souvenir shop"].includes(source))
    throw Error("Unknown charge source.");
  if (
    !Number.isInteger(Number(quantity)) ||
    Number(quantity) < 1 ||
    Number(quantity) > 100
  )
    throw Error("Enter a quantity from 1 to 100.");
  const price = round(Number(unitPrice));
  if (!Number.isFinite(price) || price < 0.01 || price > 1000000)
    throw Error("Enter a price from 0.01 to 1,000,000.");
  if (typeof saleId !== "string" || saleId.length > 120)
    throw Error("Use a sale ID of up to 120 characters.");
  saleId = saleId.trim();
  if (source !== "Front desk" && !saleId)
    throw Error("A sale ID is required for sales-module charges.");
  if (
    saleId &&
    state.reservations.some((b) => b.charges.some((c) => c.saleId?.trim() === saleId))
  )
    throw Error("This sale has already been charged.");
  const charge = {
    id: crypto.randomUUID(),
    description: description.trim(),
    quantity: Number(quantity),
    unitPrice: price,
    source,
    saleId,
    date: today(),
  };
  r.charges.push(charge);
  return charge;
}
export function addDiscount(
  state,
  reservationId,
  { label, amount, reference = "" },
  date = today(),
) {
  const r = state.reservations.find((r) => r.id === reservationId);
  if (!r || CLOSED.includes(r.status))
    throw Error("Discounts can only be applied to open bookings.");
  if (typeof label !== "string" || !label.trim() || label.trim().length > 100)
    throw Error("Enter a discount description of up to 100 characters.");
  const value = round(Number(amount));
  const maxDiscount = balance(r);
  if (!Number.isFinite(value) || value < 0.01 || value > maxDiscount)
    throw Error("Enter a discount above zero and no higher than the remaining balance.");
  if (typeof reference !== "string" || reference.trim().length > 80)
    throw Error("Use an ID or reference of up to 80 characters.");
  r.discounts ||= [];
  const discount = {
    id: crypto.randomUUID(),
    label: label.trim(),
    amount: value,
    reference: reference.trim(),
    date,
  };
  r.discounts.push(discount);
  if (r.status === "Pending deposit") r.deposit = Math.min(r.deposit, total(r));
  if (r.status === "Pending deposit" && paid(r) >= r.deposit)
    r.status = "Confirmed";
  return discount;
}
export function closeReservation(state, id, status, date = today()) {
  const r = state.reservations.find((r) => r.id === id);
  if (!r || !["Pending deposit", "Confirmed"].includes(r.status))
    throw Error("Only an upcoming booking can be closed.");
  if (!["Cancelled", "No-show"].includes(status))
    throw Error("Invalid booking status.");
  if (status === "No-show" && date <= r.arrival)
    throw Error("Mark a no-show only after the scheduled arrival date.");
  r.status = status;
  r.closedAt = date;
}
