import test from "node:test";
import assert from "node:assert/strict";
import * as work from "../public/js/workflows.js";
import { createReservation, recordPayment, today, shiftDate, total } from "../public/js/domain.js";
import { seedState } from "../public/js/store.js";
import { buildReport } from "../public/js/reports.js";

const day = today();
const nights = days => shiftDate(day, days);
const draft = { guest: "QA Guest", phone: "09000000000", guests: 1, roomId: "101", arrival: day, departure: nights(1), addons: {} };

test("unpaid holds expire and references in review still protect their booking", () => {
  const state = seedState();
  const start = Date.now();
  const first = work.stampDepositDeadline(createReservation(state, draft), start);
  const second = work.stampDepositDeadline(createReservation(state, { ...draft, roomId: "102" }), start);
  state.paymentRequests.push({ reservationId: second.id, status: "Pending" });
  work.applyHoldExpiry(state, start + work.HOLD_DURATION);
  assert.equal(first.status, "Expired");
  assert.equal(second.status, "Pending deposit");
  state.paymentRequests[0].status = "Rejected";
  work.applyHoldExpiry(state, start + work.HOLD_DURATION);
  assert.equal(second.status, "Expired");
});

test("rescheduling only commits the quoted price and rejects overlapping rooms", () => {
  const state = seedState();
  const stay = createReservation(state, draft);
  createReservation(state, { ...draft, roomId: "102" });
  assert.throws(() => work.previewStayChange(state, stay, { ...draft, roomId: "102" }), /overlaps/);
  const change = { ...draft, roomId: "201", departure: nights(2) };
  const preview = work.previewStayChange(state, stay, change);
  assert.equal(preview.total, 5600);
  assert.throws(() => work.applyStayChange(state, stay, { ...change, preview: { ...preview, rate: 100 } }), /changed/);
  work.applyStayChange(state, stay, { ...change, preview });
  assert.equal(stay.roomId, "201");
  assert.equal(stay.deposit, 2800);
  assert.equal(stay.revision, 1);
});

test("an unavailable room aborts the whole group without consuming booking numbers", () => {
  const state = seedState();
  createReservation(state, draft);
  const before = state.nextReservation;
  assert.throws(() => work.createGroup(state, { ...draft, rooms: [{ roomId: "102", guests: 1 }, { roomId: "101", guests: 1 }] }, "GRP-test"));
  assert.equal(state.reservations.length, 1);
  assert.equal(state.nextReservation, before);
  const group = work.createGroup(state, { ...draft, rooms: [{ roomId: "102", guests: 1 }, { roomId: "301", guests: 5 }] }, "GRP-test");
  assert.equal(group.reservations.length, 2);
  assert.equal(group.reservations[1].addons.mattress, 1);
  assert.equal(group.reservations[1].groupId, "GRP-test");
});

test("sales atomically reduce inventory and reverse their open room charge once", () => {
  const state = seedState();
  const stay = createReservation(state, draft);
  stay.status = "Checked in";
  const p = work.saveProduct(state, "bar", { name: "Juice", price: 80, stock: 5 });
  const input = { requestId: "sale-test", productId: p.id, quantity: 2, expectedPrice: 80, method: "Room charge", reservationId: stay.id };
  assert.throws(() => work.recordSale(state, "bar", { ...input, expectedPrice: 1 }), /Price changed/);
  assert.equal(p.stock, 5);
  const sale = work.recordSale(state, "bar", input);
  work.recordSale(state, "bar", input);
  assert.equal(p.stock, 3);
  assert.equal(stay.charges.length, 1);
  assert.equal(total(stay), stay.accommodation + 160);
  work.reverseSale(state, "bar", sale.id, { reason: "Duplicate counter order" });
  assert.equal(p.stock, 5);
  assert.equal(stay.charges.length, 0);
  assert.throws(() => work.reverseSale(state, "bar", sale.id, { reason: "Repeat" }), /already reversed/);
});

test("cash recorded at an outlet is separate from room collections and reverses on its own date", () => {
  const state = seedState();
  const stay = createReservation(state, { ...draft, recordDeposit: true });
  stay.status = "Checked in";
  const item = work.saveProduct(state, "souvenir", { name: "Postcard", price: 120, stock: 4 });
  const data = { productId: item.id, quantity: 1, expectedPrice: 120 };
  const trans = work.recordSale(state, "souvenir", { ...data, requestId: "cash", method: "Cash" }, nights(-1));
  work.recordSale(state, "souvenir", { ...data, requestId: "bill", method: "Room charge", reservationId: stay.id });
  work.reverseSale(state, "souvenir", trans.id, { reason: "Cash already returned", cashReturned: true });
  const result = buildReport(state, day, day);
  assert.equal(result.collected, stay.deposit);
  assert.equal(result.outletCash, -120);
  assert.equal(result.net, stay.deposit - 120);
});

test("individual split payments preserve other shares and reject a duplicate", () => {
  const state = seedState();
  const stay = createReservation(state, { ...draft, recordDeposit: true });
  stay.status = "Checked in";
  const split = work.makeFolioSplit(stay, 7);
  const firstPayment = { splitId: split.id, splitShare: 1, amount: split.shares[0] };
  const validated = work.validateSharePayment(stay, firstPayment);
  const receipt = recordPayment(state, stay.id, firstPayment.amount, "Cash");
  Object.assign(receipt, validated);
  assert.equal(work.splitShares(stay)[0].paid, true);
  assert.equal(work.splitShares(stay)[1].amount, split.shares[1]);
  assert.throws(() => work.validateSharePayment(stay, firstPayment), /already settled/);
});

test("departmental permissions are scoped to housekeeping or the correct outlet", () => {
  const shop = { role: "Employee", department: "Souvenir Shop" };
  assert.equal(work.canRunOutlet(shop, "souvenir"), true);
  assert.equal(work.canRunOutlet(shop, "bar"), false);
  assert.equal(work.isFrontDesk(shop), false);
  assert.equal(work.isHousekeeping(shop), false);
  assert.equal(work.isHousekeeping({ role: "Employee", department: "Housekeeping" }), true);
});
