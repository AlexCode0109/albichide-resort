import { ADDONS, CLOSED, addRoomCharge, balance, createReservation, isRoomAvailable, nights, paid, quote, round, today, total } from "./domain.js";

export const OUTLETS = {
  bar: { name: "Bar", photo: "map-bar.jpg", department: "Bar" },
  restaurant: { name: "Restaurant", photo: "map-restaurant.jpg", department: "Restaurant" },
  souvenir: { name: "Souvenir Shop", source: "Souvenir shop", photo: "map-shop.jpg", department: "Souvenir Shop" },
};
export const DEPARTMENTS = ["General", "Front desk", "Housekeeping", ...Object.values(OUTLETS).map(outlet => outlet.department)];
export const HOLD_DURATION = 24 * 60 * 60 * 1000;
export const isFrontDesk = user => user?.role === "Admin" || user?.role === "Employee" && ["General", "Front desk"].includes(user.department || "General");
export const isHousekeeping = user => isFrontDesk(user) || user?.role === "Employee" && user.department === "Housekeeping";
export const canRunOutlet = (user, outlet) => user?.role === "Admin" || user?.role === "Employee" &&
  ["General", OUTLETS[outlet]?.department].includes(user.department || "General");

export function boundedText(value, limit, label, required = false) {
  const text = typeof value === "string" ? value.trim() : "";
  if (text.length > limit || required && !text) throw Error(`${label} must contain ${required ? "1–" : "at most "}${limit} characters.`);
  return text;
}
export function expiryOf(reservation) {
  if (reservation.depositDueAt) return Date.parse(reservation.depositDueAt);
  return Date.parse(`${reservation.createdAt}T00:00:00+08:00`) + 2 * HOLD_DURATION;
}
export function applyHoldExpiry(state, now = Date.now()) {
  const reviewing = new Set((state.paymentRequests || []).filter(p => p.status === "Pending").map(p => p.reservationId));
  for (const reservation of state.reservations) {
    // Repair open discounted bookings saved before the revised deposit cap.
    if (reservation.status === "Pending deposit" && reservation.discounts?.length) {
      reservation.deposit = Math.min(reservation.deposit, total(reservation));
      if (paid(reservation) >= reservation.deposit) reservation.status = "Confirmed";
    }
    if (reservation.status === "Pending deposit" && !paid(reservation) && !reviewing.has(reservation.id) &&
        expiryOf(reservation) <= now) {
      reservation.status = "Expired";
      reservation.closedAt = new Date(now).toISOString();
    }
  }
  return state;
}
export function stampDepositDeadline(reservation, now = Date.now()) {
  reservation.depositDueAt = new Date(now + HOLD_DURATION).toISOString();
  return reservation;
}

export function setRoomCondition(state, room, condition) {
  if (room.condition === condition) return;
  if (!["Ready", "Housekeeping", "Cleaning", "Inspection", "Maintenance"].includes(condition))
    throw Error("Invalid room condition.");
  const openStays = state.reservations.filter(stay => stay.roomId === room.id && !CLOSED.includes(stay.status));
  if (openStays.some(stay => stay.status === "Checked in"))
    throw Error("An occupied room cannot change housekeeping status.");
  if (condition === "Maintenance" && openStays.length)
    throw Error("Move or cancel upcoming reservations before taking this room out of service.");
  room.condition = condition;
  room.conditionChangedAt = new Date().toISOString();
}

export function previewStayChange(state, reservation, input, now = today()) {
  if (!["Pending deposit", "Confirmed", "Checked in"].includes(reservation.status)) throw Error("Only open stays can be changed.");
  if (state.paymentRequests?.some(p => p.reservationId === reservation.id && p.status === "Pending"))
    throw Error("Review the submitted deposit before changing the stay.");
  const room = state.rooms.find(item => item.id === input.roomId);
  const inHouse = reservation.status === "Checked in";
  const arrival = input.arrival;
  const departure = input.departure;
  if (!room || room.capacity < reservation.guests) throw Error("Choose a room that fits all guests.");
  if (inHouse && (arrival !== reservation.arrival || departure < reservation.departure || departure <= now))
    throw Error("An in-house stay can change rooms or extend its checkout date.");
  if (!inHouse && arrival < now) throw Error("Choose an arrival date of today or later.");
  const moving = room.id !== reservation.roomId;
  if (inHouse && moving && room.condition !== "Ready") throw Error("Prepare the destination room before moving an in-house guest.");
  const addons = input.addons && typeof input.addons === "object" && !Array.isArray(input.addons)
    ? Object.fromEntries(ADDONS.map(item => [item.id, Number(input.addons[item.id] || 0)]).filter(([, qty]) => qty > 0))
    : reservation.addons || {};
  if (room.type === "Family" && reservation.guests === 5 && !(Number(addons.mattress) || Number(addons.bed)))
    throw Error("A fifth Family guest needs a mattress or extra bed. Add bedding or choose a different room.");
  const useRoomRate = moving && (!inHouse || input.useRoomRate === true);
  const rate = useRoomRate ? room.rate : reservation.rate;
  const pricing = quote({ rate }, arrival, departure, addons);
  if (!isRoomAvailable(state, room.id, inHouse && moving ? now : arrival, departure, reservation.id, now))
    throw Error("That room overlaps another booking or is out of service.");
  const amountPaid = paid(reservation);
  const nextTotal = Math.max(0, round(pricing.accommodation + total(reservation) - reservation.accommodation));
  pricing.deposit = Math.min(pricing.deposit, nextTotal);
  if (amountPaid > nextTotal) throw Error("That change would leave an overpayment. Review it with reception before proceeding.");
  return { ...pricing, roomId: room.id, arrival, departure, rate, addons, useRoomRate, total: nextTotal, previousTotal: total(reservation),
    paid: amountPaid, balance: round(nextTotal - amountPaid), revision: reservation.revision || 0 };
}

export function applyStayChange(state, reservation, input) {
  const fresh = previewStayChange(state, reservation, input);
  const checks = ["revision", "roomId", "arrival", "departure", "rate", "total", "deposit", "paid"];
  if (!input.preview || checks.some(key => fresh[key] !== input.preview[key]))
    throw Error("The stay or price changed. Review the new quote before saving.");
  const { total: ignoredTotal, previousTotal, paid: ignoredPaid, balance: ignoredBalance, revision, useRoomRate: ignoredRateFlag, ...fields } = fresh;
  const previous = { roomId: reservation.roomId, arrival: reservation.arrival, departure: reservation.departure, rate: reservation.rate };
  if (reservation.status === "Checked in" && reservation.roomId !== fresh.roomId) {
    state.rooms.find(room => room.id === reservation.roomId).condition = "Housekeeping";
  }
  Object.assign(reservation, fields, { revision: revision + 1 });
  reservation.history ||= [];
  reservation.history.push({
    at: new Date().toISOString(),
    from: previous,
    to: { roomId: fresh.roomId, arrival: fresh.arrival, departure: fresh.departure, rate: fresh.rate },
  });
  if (reservation.status !== "Checked in") {
    reservation.status = paid(reservation) >= reservation.deposit ? "Confirmed" : "Pending deposit";
    // Repair open discounted bookings saved before the revised deposit cap.
    if (reservation.status === "Pending deposit" && reservation.discounts?.length) {
      reservation.deposit = Math.min(reservation.deposit, total(reservation));
      if (paid(reservation) >= reservation.deposit) reservation.status = "Confirmed";
    }
    if (reservation.status === "Pending deposit" && !paid(reservation)) stampDepositDeadline(reservation);
  }
  return reservation;
}

export function createGroup(state, input, groupId) {
  if (!Array.isArray(input.rooms) || input.rooms.length < 2 || input.rooms.length > 6 ||
      new Set(input.rooms.map(room => room.roomId)).size !== input.rooms.length)
    throw Error("Choose two to six different rooms.");
  const draft = { ...state, reservations: [...state.reservations] };
  const reservations = input.rooms.map(({ roomId, guests }) => {
    const room = draft.rooms.find(item => item.id === roomId);
    const addons = room?.type === "Family" && Number(guests) === 5 ? { mattress: 1 } : {};
    const reservation = stampDepositDeadline(createReservation(draft, { ...input, roomId, guests, addons, recordDeposit: false }));
    reservation.groupId = groupId;
    return reservation;
  });
  Object.assign(state, { reservations: draft.reservations, nextReservation: draft.nextReservation });
  return { id: groupId, reservations };
}

export function splitAmount(amount, people) {
  if (!Number.isInteger(people) || people < 2 || people > 12) throw Error("Split between two to twelve people.");
  const cents = Math.round(amount * 100);
  if (cents < people) throw Error("The balance is too small for that split.");
  const part = Math.floor(cents / people);
  return Array.from({ length: people }, (_, index) => (part + (index < cents % people ? 1 : 0)) / 100);
}

export function outletState(state, id) {
  if (!Object.hasOwn(OUTLETS, id)) throw Error("Unknown outlet.");
  state.outlets ||= {};
  return state.outlets[id] ||= { products: [], sales: [], orders: [] };
}
export function saveProduct(state, id, input) {
  const outlet = outletState(state, id);
  const name = boundedText(input.name, 80, "Product name", true);
  const description = boundedText(input.description, 220, "Description");
  const category = boundedText(input.category, 80, "Category");
  const price = round(Number(input.price));
  const stock = Number(input.stock);
  const status = boundedText(input.status, 30, "Product status") || "Available";
  if (!["Available", "Reserved", "Packed", "Unavailable"].includes(status))
    throw Error("Choose a valid souvenir status.");
  const images = typeof input.imageUrls === "string"
    ? input.imageUrls.split(/[,\n]/).map(value => value.trim()).filter(Boolean).slice(0, 12)
    : [];
  const validAsset = (image) => /^assets\/[A-Za-z0-9._/() -]+$/.test(image) && !image.includes("..");
  if (images.some(image => !validAsset(image) && !/^https?:\/\/[^\s]+$/i.test(image)))
    throw Error("Image links must be assets paths or http(s) URLs.");
  if (!Number.isFinite(price) || price < 0.01 || price > 1000000) throw Error("Enter a valid product price.");
  if (!Number.isInteger(stock) || stock < 0 || stock > 100000) throw Error("Enter a stock count between 0 and 100,000.");
  const existing = outlet.products.find(product => product.id === input.productId);
  if (input.productId && !existing) throw Error("Product no longer exists.");
  if (existing && Number(input.version) !== (existing.version || 0)) throw Error("Stock changed. Reopen the product before editing.");
  const data = { name, description, category, price, stock, status, images, active: input.active !== false };
  if (existing) return Object.assign(existing, data, { version: (existing.version || 0) + 1 });
  const product = { id: crypto.randomUUID(), ...data, version: 0 };
  outlet.products.push(product);
  return product;
}

export function recordSale(state, id, input, now = today()) {
  const outlet = outletState(state, id);
  const requestId = boundedText(input.requestId, 80, "Sale retry ID", true);
  const existing = outlet.sales.find(sale => sale.id === requestId);
  if (existing) return existing;
  const product = outlet.products.find(item => item.id === input.productId && item.active);
  const quantity = Number(input.quantity);
  if (!product || (id === "bar" && product.status && product.status !== "Available") || !Number.isInteger(quantity) || quantity < 1 || quantity > 100 || quantity > product.stock)
    throw Error("Choose an available product and quantity.");
  if (round(Number(input.expectedPrice)) !== product.price) throw Error("Price changed. Reopen the sale and confirm the current amount.");
  if (!["Cash", "Room charge"].includes(input.method)) throw Error("Choose cash or charge to room.");
  const sale = { id: requestId, productId: product.id, name: product.name, quantity, unitPrice: product.price,
    amount: round(product.price * quantity), method: input.method, reservationId: "", chargeId: "", status: "Recorded", date: now };
  if (input.method === "Room charge") {
    const meta = OUTLETS[id];
    const charge = addRoomCharge(state, input.reservationId, { description: product.name, quantity,
      unitPrice: product.price, source: meta.source || meta.name, saleId: `outlet-${id}-${requestId}` });
    sale.reservationId = input.reservationId;
    sale.chargeId = charge.id;
  }
  product.stock -= quantity;
  product.version = (product.version || 0) + 1;
  outlet.sales.push(sale);
  return sale;
}

export function reverseSale(state, id, saleId, input) {
  const outlet = outletState(state, id);
  const sale = outlet.sales.find(item => item.id === saleId);
  if (!sale || sale.status !== "Recorded") throw Error("This sale is already reversed or missing.");
  const reason = boundedText(input.reason, 200, "Reversal reason", true);
  if (sale.method === "Cash" && input.cashReturned !== true) throw Error("Confirm the cash was returned first.");
  if (sale.chargeId) {
    const reservation = state.reservations.find(item => item.id === sale.reservationId);
    if (reservation?.status !== "Checked in" || paid(reservation) > round(total(reservation) - sale.amount))
      throw Error("The bill is closed or paid. Ask the manager to review the refund.");
    reservation.charges = reservation.charges.filter(charge => charge.id !== sale.chargeId);
  }
  const product = outlet.products.find(item => item.id === sale.productId);
  product.stock += sale.quantity;
  product.version = (product.version || 0) + 1;
  return Object.assign(sale, { status: "Reversed", reason, reversedDate: today() });
}

export function createSouvenirOrder(state, user, input, now = new Date()) {
  if (!state.reservations) throw Error("A checked-in room is required.");
  const reservation = state.reservations.find(stay =>
    stay.id === input.reservationId && stay.userId === user.id && stay.status === "Checked in");
  if (!reservation) throw Error("Choose one of your checked-in stays.");
  const orderId = boundedText(input.requestId, 80, "Order retry ID", true);
  const outlet = outletState(state, "souvenir");
  outlet.orders ||= [];
  const existing = outlet.orders.find(order => order.id === orderId);
  if (existing) {
    if (existing.userId !== user.id) throw Error("That order ID is already in use.");
    return existing;
  }
  const mode = input.mode === "Reserve" ? "Reserve" : "Purchase";
  if (!Array.isArray(input.items) || !input.items.length || input.items.length > 20)
    throw Error("Choose at least one souvenir.");

  const merged = new Map();
  for (const requested of input.items) {
    const productId = requested?.productId;
    const quantity = Number(requested?.quantity);
    if (typeof productId !== "string" || !Number.isInteger(quantity) || quantity < 1 || quantity > 100)
      throw Error("One or more souvenirs are no longer available.");
    merged.set(productId, (merged.get(productId) || 0) + quantity);
  }
  const orderItems = [];
  for (const [productId, quantity] of merged) {
    const product = outlet.products.find(item => item.id === productId && item.active);
    if (!product || ["Unavailable", "Reserved", "Packed"].includes(product.status) ||
      quantity < 1 || quantity > 100 || quantity > product.stock)
      throw Error("One or more souvenirs are no longer available.");
    orderItems.push({
      productId: product.id,
      name: product.name,
      quantity,
      unitPrice: product.price,
      amount: round(product.price * quantity),
    });
  }

  const createdAt = now.toISOString();
  const reservedUntil = mode === "Reserve"
    ? new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString()
    : null;
  const order = {
    id: orderId,
    userId: user.id,
    reservationId: reservation.id,
    mode,
    items: orderItems,
    amount: round(orderItems.reduce((sum, item) => sum + item.amount, 0)),
    status: mode === "Reserve" ? "Reserved" : "Pending",
    createdAt,
    reservedUntil,
    chargeIds: [],
  };
  for (const item of orderItems) {
    const saleId = `outlet-souvenir-${orderId}-${item.productId}`;
    const charge = addRoomCharge(state, reservation.id, {
      description: item.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      source: "Souvenir shop",
      saleId,
    });
    order.chargeIds.push(charge.id);
    const product = outlet.products.find(productItem => productItem.id === item.productId);
    product.stock -= item.quantity;
    product.version = (product.version || 0) + 1;
  }
  outlet.orders.push(order);
  return order;
}

export function expireSouvenirOrders(state, now = new Date()) {
  const outlet = outletState(state, "souvenir");
  outlet.orders ||= [];
  for (const order of outlet.orders) {
    if (order.status === "Reserved" && order.reservedUntil && new Date(order.reservedUntil) <= now) {
      try {
        updateSouvenirOrderStatus(state, order.id, "Expired", { automatic: true });
      } catch {}
    }
  }
  return outlet.orders;
}

export function updateSouvenirOrderStatus(state, orderId, status, { automatic = false } = {}) {
  const outlet = outletState(state, "souvenir");
  const order = outlet.orders?.find(item => item.id === orderId);
  if (!order) throw Error("Purchase no longer exists.");
  if (!["Pending", "Reserved", "Packed", "Collected", "Cancelled", "Expired"].includes(status))
    throw Error("Choose a valid purchase status.");
  if (order.status === status) return order;
  if (["Cancelled", "Expired", "Collected"].includes(order.status))
    throw Error("Closed or collected souvenir orders cannot change status.");
  if (status === "Cancelled" || status === "Expired") {
    const reservation = state.reservations?.find(item => item.id === order.reservationId);
    if (reservation) {
      const prefix = `outlet-souvenir-${order.id}-`;
      const chargeIdSet = new Set(order.chargeIds || []);
      const matching = reservation.charges.filter(charge =>
        chargeIdSet.has(charge.id) || (charge.saleId && charge.saleId.startsWith(prefix)));
      const chargeAmount = round(matching.reduce((sum, c) => sum + c.quantity * c.unitPrice, 0));
      if (matching.length) {
        const canRemoveCharge = reservation.status === "Checked in" &&
          paid(reservation) <= round(total(reservation) - chargeAmount);
        if (!canRemoveCharge) {
          if (!automatic) throw Error("The room bill is already settled or closed. Handle this adjustment with management.");
        } else {
          const removeIds = new Set(matching.map(c => c.id));
          reservation.charges = reservation.charges.filter(charge => !removeIds.has(charge.id));
        }
      }
    }
    for (const item of order.items) {
      const product = outlet.products.find(productItem => productItem.id === item.productId);
      if (product) {
        product.stock += item.quantity;
        product.version = (product.version || 0) + 1;
      }
    }
  }
  order.status = status;
  order.statusUpdatedAt = new Date().toISOString();
  return order;
}

export function makeFolioSplit(reservation, people) {
  const shares = splitAmount(balance(reservation), Number(people));
  return reservation.folioSplit = { id: crypto.randomUUID(), shares };
}

export function splitShares(reservation) {
  const split = reservation.folioSplit;
  if (!split) return [];
  const paidShares = new Set(reservation.payments.filter(payment => payment.splitId === split.id).map(payment => payment.splitShare));
  return split.shares.map((amount, index) => ({ number: index + 1, amount, paid: paidShares.has(index + 1) }));
}

export function validateSharePayment(reservation, input) {
  if (!input.splitShare) return null;
  const share = splitShares(reservation).find(item => item.number === Number(input.splitShare));
  if (!share || share.paid || reservation.status !== "Checked in" ||
      input.splitId !== reservation.folioSplit.id || round(Number(input.amount)) !== share.amount || share.amount > balance(reservation))
    throw Error("That share changed or is already settled. Reopen the bill before recording the payment.");
  return { splitId: reservation.folioSplit.id, splitShare: share.number };
}
