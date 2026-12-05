import test from "node:test";
import assert from "node:assert/strict";
import * as d from "../public/js/domain.js";
import { seedState } from "../public/js/store.js";
const setup = () => {
  const s = seedState();
  s.reservations = [];
  return s;
};
const input = () => ({
  guest: "Test Guest",
  phone: "09175550000",
  roomId: "301",
  guests: 4,
  arrival: d.today(),
  departure: d.shiftDate(d.today(), 2),
  addons: { mattress: 1 },
});
test("50% deposit includes every booked night and bedding", () => {
  const s = setup(),
    r = d.createReservation(s, input());
  assert.equal(r.roomTotal, 9000);
  assert.equal(r.extras, 500);
  assert.equal(r.deposit, 4750);
  assert.equal(r.status, "Pending deposit");
});
test("same-day check-out and invalid dates are rejected", () => {
  assert.throws(() => d.nights("2026-12-04", "2026-12-04"));
  assert.throws(() => d.nights("2026-02-30", "2026-03-04"));
});
test("overlapping stays are blocked, adjacent stays are allowed", () => {
  const s = setup(),
    r = d.createReservation(s, input());
  assert.throws(() => d.createReservation(s, input()), /unavailable/);
  assert.equal(
    d.isRoomAvailable(s, "301", r.departure, d.shiftDate(r.departure, 1)),
    true,
  );
});
test("an overdue in-house stay blocks later dates until actual check-out", () => {
  const s = setup(),
    r = d.createReservation(s, { ...input(), recordDeposit: true });
  d.checkIn(s, r.id);
  assert.equal(
    d.isRoomAvailable(
      s,
      r.roomId,
      d.shiftDate(r.departure, 10),
      d.shiftDate(r.departure, 12),
      null,
      r.departure,
    ),
    false,
  );
});
test("an occupied room can accept a future booking after its scheduled departure", () => {
  const s = setup(),
    r = d.createReservation(s, { ...input(), recordDeposit: true });
  d.checkIn(s, r.id);
  const next = d.createReservation(s, {
    ...input(), arrival: r.departure, departure: d.shiftDate(r.departure, 2),
  });
  assert.equal(next.status, "Pending deposit");
  assert.equal(s.reservations.length, 2);
  d.recordPayment(s, next.id, next.deposit, "Cash");
  assert.throws(() => d.checkIn(s, next.id, r.departure), /still using/);
  d.recordPayment(s, r.id, d.balance(r), "Cash");
  d.checkOut(s, r.id, r.departure);
  s.rooms.find(x => x.id === r.roomId).condition = "Ready";
  d.checkIn(s, next.id, r.departure);
  assert.equal(next.status, "Checked in");
});
test("extra bedding does not bypass capacity and cannot exceed space limits", () => {
  const s = setup();
  assert.throws(
    () => d.createReservation(s, { ...input(), guests: 6 }),
    /limit/,
  );
  assert.throws(
    () =>
      d.createReservation(s, { ...input(), addons: { bed: 2, mattress: 1 } }),
    /at most two/,
  );
});
test("invalid deposit does not leave a booking or consume a booking number", () => {
  const s = setup(),
    next = s.nextReservation;
  assert.throws(
    () =>
      d.createReservation(s, {
        ...input(),
        recordDeposit: true,
        method: "GCash",
      }),
    /reference/,
  );
  assert.equal(s.reservations.length, 0);
  assert.equal(s.nextReservation, next);
});
test("pending bookings require exactly 50%, and check-in requires payment", () => {
  const s = setup(),
    r = d.createReservation(s, input());
  assert.throws(() => d.checkIn(s, r.id), /50%/);
  assert.throws(() => d.recordPayment(s, r.id, r.deposit - 1, "Cash"), /50%/);
  d.recordPayment(s, r.id, r.deposit, "Cash");
  assert.equal(r.status, "Confirmed");
  d.checkIn(s, r.id);
  assert.equal(r.status, "Checked in");
});
test("not-ready rooms and early arrivals cannot check in", () => {
  const s = setup(),
    r = d.createReservation(s, { ...input(), recordDeposit: true });
  s.rooms.find((x) => x.id === r.roomId).condition = "Housekeeping";
  assert.throws(() => d.checkIn(s, r.id), /ready/);
  s.rooms.find((x) => x.id === r.roomId).condition = "Ready";
  assert.throws(() => d.checkIn(s, r.id, d.shiftDate(r.arrival, -1)), /dates/);
});
test("sales-module room charges require an in-house guest and unique sale ID", () => {
  const s = setup(),
    r = d.createReservation(s, { ...input(), recordDeposit: true });
  const item = {
    description: "Lunch order",
    quantity: 2,
    unitPrice: 350,
    source: "Restaurant",
    saleId: "rest-1",
  };
  assert.throws(() => d.addRoomCharge(s, r.id, item), /checked-in/);
  d.checkIn(s, r.id);
  d.addRoomCharge(s, r.id, item);
  assert.equal(d.total(r), 10200);
  assert.throws(() => d.addRoomCharge(s, r.id, item), /already/);
});
test("overpayments, negative charges, and duplicate references are rejected", () => {
  const s = setup(),
    r = d.createReservation(s, {
      ...input(),
      recordDeposit: true,
      method: "GCash",
      reference: "gcash-1",
    });
  d.checkIn(s, r.id);
  assert.throws(() => d.recordPayment(s, r.id, 999999, "Cash"));
  assert.throws(() =>
    d.addRoomCharge(s, r.id, { description: "bad", unitPrice: -1 }),
  );
  assert.throws(
    () => d.recordPayment(s, r.id, 100, "GCash", "gcash-1"),
    /already/,
  );
});
test("check-out needs a settled bill and moves the room to housekeeping", () => {
  const s = setup(),
    r = d.createReservation(s, { ...input(), recordDeposit: true });
  d.checkIn(s, r.id);
  assert.throws(() => d.checkOut(s, r.id), /Settle/);
  d.recordPayment(s, r.id, d.balance(r), "Cash");
  d.checkOut(s, r.id);
  assert.equal(r.status, "Checked out");
  assert.equal(
    s.rooms.find((x) => x.id === r.roomId).condition,
    "Housekeeping",
  );
});
test("cancellation releases inventory, retains receipts, and closes payments", () => {
  const s = setup(),
    r = d.createReservation(s, { ...input(), recordDeposit: true });
  d.closeReservation(s, r.id, "Cancelled");
  assert.equal(d.isRoomAvailable(s, r.roomId, r.arrival, r.departure), true);
  assert.equal(d.paid(r), r.deposit);
  assert.throws(() => d.recordPayment(s, r.id, 100, "Cash"), /closed/);
});
test("no-show is unavailable before the arrival day has ended", () => {
  const s = setup(),
    r = d.createReservation(s, input());
  assert.throws(() => d.closeReservation(s, r.id, "No-show"), /after/);
  d.closeReservation(s, r.id, "No-show", d.shiftDate(r.arrival, 1));
  assert.equal(r.status, "No-show");
});
test("confirmed bookings retain booked rates after room prices change", () => {
  const s = setup(),
    r = d.createReservation(s, input());
  s.rooms.find((x) => x.id === r.roomId).rate = 99999;
  assert.equal(r.rate, 4500);
  assert.equal(r.accommodation, 9500);
});

test("a room-charge price cannot round down to a free purchase", () => {
  const s = setup(), r = d.createReservation(s, {...input(), recordDeposit:true});
  d.checkIn(s,r.id);
  assert.throws(() => d.addRoomCharge(s,r.id,{description:"Snack",unitPrice:0.001}), /0.01/);
  assert.equal(r.charges.length,0);
});
test("external sale IDs are normalized so whitespace cannot duplicate a room charge", () => {
  const s = setup(), r = d.createReservation(s, {...input(), recordDeposit:true});
  d.checkIn(s,r.id);
  d.addRoomCharge(s,r.id,{description:"Lunch",unitPrice:350,source:"Restaurant",saleId:"  order-001  "});
  assert.equal(r.charges[0].saleId,"order-001");
  assert.throws(() => d.addRoomCharge(s,r.id,{description:"Lunch",unitPrice:350,source:"Restaurant",saleId:"order-001"}),/already/);
  assert.throws(() => d.addRoomCharge(s,r.id,{description:"Lunch",unitPrice:350,source:"Restaurant",saleId:123}),/sale ID/);
  assert.equal(r.charges.length,1);
});

test("a changed room rate requires reviewing the new price before creating a reservation", () => {
  const s=setup(), details=input(), room=s.rooms.find(r=>r.id===details.roomId);
  const previousRate=room.rate, sequence=s.nextReservation;
  room.rate+=500;
  assert.throws(()=>d.createReservation(s,{...details,expectedRate:previousRate}),/nightly rate changed/);
  assert.equal(s.reservations.length,0);assert.equal(s.nextReservation,sequence);
  const r=d.createReservation(s,{...details,expectedRate:room.rate});
  assert.equal(r.rate,room.rate);
});
