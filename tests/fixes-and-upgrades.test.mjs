import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import * as rules from "../public/js/domain.js";
import * as work from "../public/js/workflows.js";
import { seedState } from "../public/js/store.js";
import { calendarMarkup, outletWorkspace } from "../public/js/desk-tools.js";
import { guestHeader } from "../public/js/editorial.js";
import { experiencesMarkup, publicOutletMarkup } from "../public/js/resort-extras.js";
import { MAP_PLACES, renderMapPreview } from "../public/js/resort-map.js";
import { DEFAULT_SOUVENIRS } from "../public/js/souvenir-shop.js";

const day = rules.today();
const nights = (n) => rules.shiftDate(day, n);
const baseDraft = {
  guest: "Audit Guest",
  phone: "09175551234",
  guests: 2,
  roomId: "201",
  arrival: day,
  departure: nights(2),
  addons: {},
};

test("cancelling or expiring a souvenir order removes its room charge and prevents stock duplication", () => {
  const state = seedState();
  const stay = rules.createReservation(state, { ...baseDraft, recordDeposit: true });
  stay.userId = "guest-1";
  rules.checkIn(state, stay.id);
  state.outlets = {
    souvenir: {
      initialized: true,
      products: [
        { id: "suv-tote", name: "Albichide Canvas Tote", price: 450, stock: 2, active: true, status: "Available", version: 0 },
        { id: "suv-packed", name: "Packed Gift", price: 300, stock: 5, active: true, status: "Packed", version: 0 },
      ],
      sales: [],
      orders: [],
    },
  };

  // Packed items cannot be ordered
  assert.throws(() => work.createSouvenirOrder(state, { id: "guest-1" }, {
    requestId: "ord-packed",
    reservationId: stay.id,
    mode: "Purchase",
    items: [{ productId: "suv-packed", quantity: 1 }],
  }), /no longer available/);

  // Duplicate product rows are merged and checked against total stock (2 + 1 > 2)
  assert.throws(() => work.createSouvenirOrder(state, { id: "guest-1" }, {
    requestId: "ord-dup-over",
    reservationId: stay.id,
    mode: "Purchase",
    items: [{ productId: "suv-tote", quantity: 1 }, { productId: "suv-tote", quantity: 2 }],
  }), /no longer available/);

  // Order all remaining stock (2)
  const order = work.createSouvenirOrder(state, { id: "guest-1" }, {
    requestId: "ord-last-two",
    reservationId: stay.id,
    mode: "Reserve",
    items: [{ productId: "suv-tote", quantity: 2 }],
  }, new Date("2026-12-07T10:00:00.000Z"));
  assert.equal(state.outlets.souvenir.products[0].stock, 0);
  assert.equal(stay.charges.length, 1);

  // Retrying the same requestId succeeds even though stock is now 0
  const retried = work.createSouvenirOrder(state, { id: "guest-1" }, {
    requestId: "ord-last-two",
    reservationId: stay.id,
    mode: "Reserve",
    items: [{ productId: "suv-tote", quantity: 2 }],
  });
  assert.equal(retried.id, order.id);
  assert.equal(state.outlets.souvenir.products[0].stock, 0);

  // Expiring restores stock AND removes the room charge
  work.expireSouvenirOrders(state, new Date("2026-12-08T10:00:01.000Z"));
  assert.equal(order.status, "Expired");
  assert.equal(state.outlets.souvenir.products[0].stock, 2);
  assert.equal(stay.charges.length, 0);

  // Closed order cannot be reopened or cancelled again to inflate stock
  assert.throws(() => work.updateSouvenirOrderStatus(state, order.id, "Packed"), /cannot change status/);
  assert.throws(() => work.updateSouvenirOrderStatus(state, order.id, "Cancelled"), /cannot change status/);
  assert.equal(state.outlets.souvenir.products[0].stock, 2);
});

test("saveProduct accepts default magnet asset paths with spaces and blocks path traversal", () => {
  const state = seedState();
  const magnet = DEFAULT_SOUVENIRS.find((item) => item.id === "suv-magnet");
  const saved = work.saveProduct(state, "souvenir", {
    name: magnet.name,
    description: magnet.description,
    category: magnet.category,
    price: magnet.price,
    stock: 150,
    status: "Available",
    imageUrls: magnet.images.join("\n"),
  });
  assert.equal(saved.images.length, magnet.images.length);
  assert.throws(() => work.saveProduct(state, "souvenir", {
    name: "Bad",
    price: 100,
    stock: 1,
    imageUrls: "assets/../secret.txt",
  }), /Image links/);
});

test("pending bookings accept either 50% deposit or 100% full payment and support itemized discounts", () => {
  const state = seedState();
  const r = rules.createReservation(state, baseDraft);
  assert.equal(r.accommodation, 5600);
  assert.equal(r.deposit, 2800);

  // Full payment upfront is allowed and confirms the booking with zero balance
  rules.recordPayment(state, r.id, 5600, "Cash");
  assert.equal(r.status, "Confirmed");
  assert.equal(rules.balance(r), 0);

  // Discounts reduce bill total and cannot exceed remaining balance
  const r2 = rules.createReservation(state, { ...baseDraft, roomId: "202" });
  const discount = rules.addDiscount(state, r2.id, {
    label: "Senior Citizen discount (20%)",
    amount: 1120,
    reference: "OSCA-1234",
  });
  assert.equal(discount.amount, 1120);
  assert.equal(rules.discountTotal(r2), 1120);
  assert.equal(rules.total(r2), 4480);
  assert.throws(() => rules.addDiscount(state, r2.id, { label: "Too much", amount: 99999 }), /remaining balance/);
});

test("stay amendments support editing bedding, paid in-house upgrades, and stay history", () => {
  const state = seedState();
  const stay = rules.createReservation(state, { ...baseDraft, roomId: "201", guests: 2, recordDeposit: true });
  rules.checkIn(state, stay.id);

  // Paid upgrade from Double (2800) to Family (4500) + extra bedding
  const upgradeInput = {
    roomId: "301",
    arrival: stay.arrival,
    departure: stay.departure,
    addons: { bedding: 1 },
    useRoomRate: true,
  };
  const preview = work.previewStayChange(state, stay, upgradeInput);
  assert.equal(preview.rate, 4500);
  assert.equal(preview.extras, 300);
  assert.equal(preview.total, 9300);

  work.applyStayChange(state, stay, { ...upgradeInput, preview });
  assert.equal(stay.roomId, "301");
  assert.equal(stay.rate, 4500);
  assert.equal(stay.addons.bedding, 1);
  assert.equal(stay.history.length, 1);
  assert.equal(stay.history[0].from.roomId, "201");
  assert.equal(stay.history[0].to.roomId, "301");
});

test("calendar shows overlapping overdue conflict, souvenir status handles Pending, and Bar menu is public", () => {
  const state = seedState();
  state.reservations = [
    { id: "CH-OVERDUE", roomId: "101", guest: "Overdue Guest", status: "Checked in", arrival: nights(-2), departure: nights(-1) },
    { id: "CH-NEXT", roomId: "101", guest: "Next Guest", status: "Confirmed", arrival: day, departure: nights(1) },
  ];
  const cal = calendarMarkup(state, day);
  assert.match(cal, /calendar-conflict/);
  assert.match(cal, /CH-OVERDUE/);
  assert.match(cal, /CH-NEXT/);

  // Souvenir workspace dropdown includes Pending for Pending orders and disables closed ones
  state.outlets = {
    souvenir: {
      products: [],
      sales: [],
      orders: [
        { id: "o-1", reservationId: "CH-1", mode: "Purchase", items: [{ name: "Mug", quantity: 1 }], amount: 290, status: "Pending", createdAt: new Date().toISOString() },
        { id: "o-2", reservationId: "CH-2", mode: "Reserve", items: [{ name: "Hat", quantity: 1 }], amount: 380, status: "Cancelled", createdAt: new Date().toISOString() },
      ],
    },
  };
  const ws = outletWorkspace("souvenir", state);
  assert.match(ws, /<option selected>Pending<\/option>/);
  assert.match(ws, /data-order-id="o-2"[^>]*disabled/);

  // Public Bar navigation, resort map preview, and guest-only souvenir buttons
  assert.match(guestHeader({ themeButton: "" }), /data-action="browse-outlet" data-id="bar"/);
  assert.match(experiencesMarkup(), /data-id="bar"/);
  assert.match(renderMapPreview(MAP_PLACES.find((p) => p.id === "bar")), /data-action="browse-outlet" data-id="bar"/);
  const staffShop = publicOutletMarkup("souvenir", [{ ...DEFAULT_SOUVENIRS[0], available: true }], { user: { role: "Admin" } });
  assert.doesNotMatch(staffShop, /souvenir-add-cart|souvenir-reserve/);
});

test("end-to-end API covers staff edit/reset, profile edit, walk-in dining, discounts, audit filter, and error handling", { timeout: 20000 }, async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "albichide-upgrades-"));
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));

  const child = spawn(process.execPath, ["server.mjs"], {
    cwd: new URL("../", import.meta.url),
    env: { ...process.env, DATA_DIR: dir, PORT: String(port), NODE_ENV: "test", TRUST_PROXY: "1", APP_ORIGIN: "" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let errors = "";
  child.stderr.on("data", (c) => { errors += c; });
  t.after(async () => {
    if (child.exitCode === null) {
      child.kill();
      await once(child, "exit");
    }
    await rm(dir, { recursive: true, force: true });
  });
  await Promise.race([
    once(child.stdout, "data"),
    once(child, "exit").then(() => { throw Error("Server exited: " + errors); }),
  ]);

  const base = `http://127.0.0.1:${port}/api`;
  async function api(route, method = "GET", data, cookie = "", extraHeaders = {}) {
    const res = await fetch(base + route, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "AzureHaven",
        ...(cookie ? { Cookie: cookie } : {}),
        ...extraHeaders,
      },
      ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
    });
    return { status: res.status, data: await res.json(), cookie: res.headers.get("set-cookie")?.split(";")[0] };
  }

  const admin = (await api("/register", "POST", { name: "Owner", email: "owner@test.ph", phone: "09170000001", password: "OwnerPassword123!" })).cookie;
  const guestReg = await api("/register", "POST", { name: "Maria Cruz", email: "maria@test.ph", phone: "09170000002", password: "GuestPassword123!" });
  const guest = guestReg.cookie;

  // Malformed Origin returns 403 instead of 400 Invalid URL
  const badOrigin = await api("/me", "PUT", { name: "Test" }, guest, { Origin: "null" });
  assert.equal(badOrigin.status, 403);

  // Invalid directions URL returns clean 400 message
  const badSettings = await api("/settings", "PUT", {
    paymentInstructions: "Pay via GCash",
    contact: "Front desk",
    cancellationPolicy: "24h notice",
    directions: "not-a-url",
  }, admin);
  assert.equal(badSettings.status, 400);
  assert.match(badSettings.data.error, /HTTPS link/);

  // Guest profile edit via PUT /api/me
  const profile = await api("/me", "PUT", { name: "Maria Clara Cruz", phone: "09179998888" }, guest);
  assert.equal(profile.status, 200);
  assert.equal(profile.data.user.name, "Maria Clara Cruz");
  assert.equal(profile.data.user.phone, "09179998888");

  // Admin creates staff, updates department, and resets password (revoking old session)
  const createdStaff = await api("/users", "POST", {
    name: "Chef Leo", email: "leo@test.ph", password: "StaffPassword123!", role: "Employee", department: "Bar",
  }, admin);
  assert.equal(createdStaff.status, 201);
  const oldStaffCookie = (await api("/login", "POST", { email: "leo@test.ph", password: "StaffPassword123!" })).cookie;
  const updatedStaff = await api(`/users/${createdStaff.data.user.id}`, "PUT", {
    department: "Restaurant",
    password: "NewStaffPassword456!",
  }, admin);
  assert.equal(updatedStaff.status, 200);
  assert.equal(updatedStaff.data.user.department, "Restaurant");
  assert.equal((await api("/me", "GET", undefined, oldStaffCookie)).status, 401);
  const restCookie = (await api("/login", "POST", { email: "leo@test.ph", password: "NewStaffPassword456!" })).cookie;

  // Restaurant staff creates a walk-in dining booking confirmed immediately with trailing comma in tables
  const walkIn = await api("/dining/reservations", "POST", {
    requestId: randomUUID(),
    date: nights(1),
    time: "18:00",
    guests: 4,
    area: "Garden Pavilion",
    name: "Walk-in Party",
    phone: "09171234567",
    tables: "T1, T2,",
  }, restCookie);
  assert.equal(walkIn.status, 201);
  assert.equal(walkIn.data.reservation.status, "Confirmed");
  assert.deepEqual(walkIn.data.reservation.tables, ["T1", "T2"]);

  // Full payment request + cancellation auto-closing pending payment request
  const b1 = (await api("/reservations", "POST", { roomId: "101", guests: 1, arrival: day, departure: nights(2), addons: {} }, guest)).data;
  const fullReq = await api(`/reservations/${b1.id}/payment-request`, "POST", { amount: 3600, method: "GCash", reference: "FULL-001" }, guest);
  assert.equal(fullReq.status, 200);
  await api(`/reservations/${b1.id}/cancel`, "POST", {}, guest);
  const afterCancel = (await api("/state", "GET", undefined, admin)).data;
  assert.equal(afterCancel.paymentRequests.find((p) => p.id === fullReq.data.id).status, "Cancelled");

  // Discount API
  const b2 = (await api("/reservations", "POST", { roomId: "102", guests: 1, arrival: day, departure: nights(2), addons: {} }, guest)).data;
  const disc = await api(`/reservations/${b2.id}/discount`, "POST", { label: "PWD discount (20%)", amount: 440, reference: "PWD-99" }, admin);
  assert.equal(disc.status, 200);

  // Searchable audit log
  const filteredAudit = await api("/audit?q=Reset%20account%20password", "GET", undefined, admin);
  assert.equal(filteredAudit.status, 200);
  assert.ok(filteredAudit.data.events.some((ev) => ev.action === "Reset account password"));
});

test("a guest who pays the entire discounted total can check in, including legacy stays", () => {
  const state = seedState();
  const stay = rules.createReservation(state, { ...baseDraft, departure:nights(1) });
  rules.addDiscount(state,stay.id,{label:"Manager adjustment",amount:2000});
  assert.equal(stay.deposit,800);
  assert.equal(work.previewStayChange(state,stay,{roomId:stay.roomId, arrival:day, departure:nights(1)}).deposit,800);
  rules.recordPayment(state,stay.id,800,"Cash");
  assert.equal(stay.status,"Confirmed");
  Object.assign(stay,{status:"Pending deposit",deposit:1400});
  work.applyHoldExpiry(state);
  rules.checkIn(state,stay.id);
  assert.equal(stay.status,"Checked in");
});
