// Poolside Bar. Menu values come from the team's ResortBarDB Drinks seed.
import menu from "./bar-menu.json" with { type: "json" };
import { outletState, recordSale } from "./public/js/workflows.js";
import { round } from "./public/js/domain.js";

const pickupWindow = 30 * 60_000;
const alcoholFree = new Set(["Mocktails", "Non-Alcoholic"]);

function release(bar, order, status) {
  for (const item of order.items) {
    const product = bar.products.find(p => p.id === item.id);
    if (product) {
      product.stock += item.quantity;
      product.version = (product.version || 0) + 1;
    }
  }
  order.status = status;
}

export function seedBar(state, now = Date.now()) {
  const bar = outletState(state, "bar");
  bar.orders ||= [];
  if (!bar.menuImported) {
    for (const item of menu) {
      if (!bar.products.some(p => p.id === item.id || p.name.trim().toLowerCase() === item.name.toLowerCase()))
        bar.products.push({ ...item, active:true, status:"Available", version:0 });
    }
    bar.menuImported = true;
  }
  for (const order of bar.orders)
    if (order.status === "Pending" && now >= order.expiresAt) release(bar, order, "Expired");
  return bar;
}

export function submitBarOrder(state, user, input, now = Date.now()) {
  const bar = seedBar(state, now);
  if (!/^[0-9a-f-]{36}$/i.test(input?.requestId || "") || typeof input.requestId !== "string" ||
      !Array.isArray(input.items) || !input.items.length || input.items.length > 50)
    throw Error("Check your cart and try again.");
  const reservationId = input.reservationId || "";
  const signature = JSON.stringify([reservationId,input.items.map(i=>[i?.id,i?.quantity,i?.price])]);
  const prior = bar.orders.find(o => o.userId === user.id && o.requestId === input.requestId);
  if (prior) {
    if (signature !== prior.signature) throw Error("Your cart changed. Check your last order first.");
    return prior;
  }
  if (bar.orders.some(o => o.userId === user.id && o.status === "Pending"))
    throw Error("You have an open pickup. Collect it or cancel before ordering again.");
  if (reservationId && !state.reservations.some(r => r.id === reservationId && r.userId === user.id && r.status === "Checked in"))
    throw Error("Choose your checked-in room or pay cash at the bar.");
  const seen = new Set();
  const items = input.items.map(row => {
    const product = bar.products.find(p => p.id === row?.id);
    if (!product?.active || (product.status && product.status !== "Available") || seen.has(row.id))
      throw Error("A drink is unavailable or listed twice. Reopen the menu.");
    seen.add(row.id);
    if (!Number.isInteger(row.quantity) || row.quantity < 1 || row.quantity > 100 || row.quantity > product.stock)
      throw Error("Insufficient stock for " + product.name + ". Reopen the menu.");
    if (row.price !== product.price) throw Error("Price changed. Reopen the menu to confirm.");
    return {id:product.id, name:product.name, quantity:row.quantity, price:product.price,
      ageCheck:!alcoholFree.has(product.category)};
  });
  const ageCheck = items.some(i => i.ageCheck);
  if (ageCheck && input.adult !== true) throw Error("Please confirm you are 18 or older.");
  const order = {id:crypto.randomUUID(), requestId:input.requestId, signature, userId:user.id,
    name:user.name, reservationId, items, ageCheck, status:"Pending", createdAt:now,
    expiresAt:now + pickupWindow, amount:round(items.reduce((sum,i) => sum+i.price*i.quantity,0))};
  for (const item of items) {
    const product = bar.products.find(p => p.id === item.id);
    product.stock -= item.quantity;
    product.version = (product.version || 0) + 1;
  }
  bar.orders.push(order);
  return order;
}

export function resolveBarOrder(state, user, id, input, now = Date.now()) {
  const bar = seedBar(state, now);
  const order = bar.orders.find(o => o.id === id && (user.role !== "Guest" || user.id === o.userId));
  if (!order || order.status !== "Pending") throw Error("This pickup is closed or expired. Refresh the bar.");
  if (input.status === "Cancelled") {
    release(bar,order,"Cancelled");
    return order;
  }
  if (user.role === "Guest" || input.status !== "Collected" || input.confirmed !== true ||
      (order.ageCheck && input.ageVerified !== true))
    throw Error("Verify pickup and payment before completing this order.");
  const stay = state.reservations.find(r => r.id === order.reservationId);
  if (order.reservationId && (stay?.userId !== order.userId || stay.status !== "Checked in"))
    throw Error("This stay has ended. Cancel the pickup and record a cash sale.");
  // recordSale consumes inventory. Release the hold in the same SQLite transaction first.
  for (const item of order.items) {
    const product = bar.products.find(p => p.id === item.id);
    if (!product?.active || (product.status && product.status !== "Available") || product.price !== item.price)
      throw Error("Menu changed. Cancel this pickup and confirm a new order.");
    product.stock += item.quantity;
    const sale = recordSale(state,"bar",{productId:item.id, expectedPrice:item.price, quantity:item.quantity,
      requestId:crypto.randomUUID(), method:order.reservationId ? "Room charge" : "Cash", reservationId:order.reservationId});
    sale.orderId = order.id;
  }
  order.status = "Collected";
  return order;
}
