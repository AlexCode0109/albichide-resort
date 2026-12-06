import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { shiftDate, today } from "../public/js/domain.js";

const project = new URL("../", import.meta.url);
const run = promisify(execFile);

test("production owner setup, outlet workflow, restart and clean backup restore", { timeout: 20000 }, async t => {
  const directory = await mkdtemp(path.join(tmpdir(), "albichide-operations-"));
  const dataDir = path.join(directory, "active");
  const portCheck = createServer().listen(0, "127.0.0.1");
  await once(portCheck, "listening");
  const { port } = portCheck.address();
  portCheck.close();
  await once(portCheck, "close");

  let child;
  const ownerSetupCode = "test-owner-setup-code-0000";
  async function stop() {
    if (child && child.exitCode === null && child.signalCode === null) {
      child.kill();
      await once(child, "exit");
    }
  }
  t.after(async () => {
    await stop();
    await rm(directory, { recursive: true, force: true });
  });
  async function start(folder) {
    child = spawn(process.execPath, ["server.mjs"], {
      cwd: project, env: { ...process.env, DATA_DIR: folder, PORT: String(port), NODE_ENV: "production",
        OWNER_SETUP_CODE: ownerSetupCode, APP_ORIGIN: "", RESEND_API_KEY: "", MAIL_FROM: "" },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let errors = "";
    child.stderr.on("data", chunk => { errors += chunk; });
    await Promise.race([once(child.stdout, "data"), once(child, "exit").then(() => { throw Error(errors); })]);
  }
  function request(route, method = "GET", data, cookie = "") {
    return fetch(`http://127.0.0.1:${port}/api${route}`, {
      method, headers: { "Content-Type": "application/json", "X-Requested-With": "AzureHaven", Cookie: cookie },
      ...(data ? { body: JSON.stringify(data) } : {}),
    });
  }
  async function api(route, method = "GET", data, cookie = "", status = 200) {
    const response = await request(route, method, data, cookie);
    const body = await response.json();
    assert.equal(response.status, status, `${route}: ${JSON.stringify(body)}`);
    return { body, cookie: response.headers.get("set-cookie")?.split(";")[0] };
  }

  await start(dataDir);
  assert.equal((await api("/config")).body.ownerSetupCodeRequired, true);
  const credentials = { name: "Owner", email: "owner@example.test", password: "FixtureOwnerPassword1!" };
  await api("/register", "POST", credentials, "", 403);
  const { cookie: admin } = await api("/register", "POST", { ...credentials, ownerSetupCode }, "", 201);
  assert.equal((await api("/config")).body.mailAvailable, false);
  const guest = (await api("/register", "POST", {
    name: "Guest", email: "guest@example.test", phone: "09175555555", password: "FixtureGuestPassword1!",
  }, "", 201)).cookie;
  async function staff(department, email) {
    const entry = { name: department, email, password: "FixtureStaffPassword1!", role: "Employee", department };
    await api("/users", "POST", entry, admin, 201);
    return (await api("/login", "POST", entry)).cookie;
  }
  const cashier = await staff("Souvenir Shop", "outlet@example.test");
  const desk = await staff("Front desk", "desk@example.test");
  const cleaner = await staff("Housekeeping", "cleaning@example.test");

  const guestStart = today();
  const arrival = { roomId: "201", guests: 2, arrival: guestStart, departure: shiftDate(guestStart, 1), addons: {} };
  const { body: booking } = await api("/reservations", "POST", arrival, guest, 201);
  const stay = `/reservations/${booking.id}`;
  await api(stay + "/pre-arrival", "POST", { confirmed: true, eta: "15:30", notes: "Test arrival" }, guest);
  await api("/preferences", "PUT", { notes: "Extra pillows" }, guest);
  const updated = { ...arrival, departure: shiftDate(guestStart, 2) };
  const { body: preview } = await api(stay + "/preview-change", "POST", updated, desk);
  assert.equal(preview.deposit, 2800);
  await api(stay + "/amend", "POST", { ...updated, preview }, desk);
  await api(stay + "/check-in", "POST", {}, cashier, 403);
  await api(stay + "/payment-request", "POST", { amount: preview.deposit, method: "GCash", reference: "TestReference01" }, guest, 200);
  const deskState = (await api("/state", "GET", undefined, desk)).body;
  assert.deepEqual(deskState.outlets, {});
  assert.equal(deskState.reservations[0].preArrival.eta, "15:30");
  assert.equal(deskState.reservations[0].returningPreferences, "Extra pillows");
  await api(`/payment-requests/${deskState.paymentRequests[0].id}/approve`, "POST", {}, desk);
  await api(stay + "/check-in", "POST", {}, desk);

  const catalogue = (await api("/catalogue/souvenir")).body.products;
  const tote = catalogue.find(item => item.id === "suv-tote");
  assert.equal(tote.available, true);
  assert.equal(Object.hasOwn(tote, "stock"), false);
  const price = tote.price;
  const sale = { requestId: "ab-01", productId: tote.id, quantity: 1, expectedPrice: price,
    method: "Room charge", reservationId: booking.id };
  await api("/outlets/bar/sales", "POST", sale, cashier, 403);
  await api("/outlets/souvenir/sales", "POST", sale, cashier);
  await api("/outlets/souvenir/sales", "POST", sale, cashier);
  const followup = (await api("/state", "GET", undefined, cashier)).body;
  assert.equal(followup.outlets.souvenir.sales.length, 1);
  assert.equal(followup.reservations[0].guest, undefined);
  await api("/outlets/souvenir/sales/ab-01/reverse", "POST", { reason: "Replaced item" }, cashier);
  await api("/outlets/souvenir/sales", "POST", { ...sale, requestId: "ab-02" }, cashier);
  const { body: { folioSplit } } = await api(stay + "/split", "POST", { people: 2 }, desk);
  assert.equal(folioSplit.shares.reduce((a, b) => a + b), 2800 + price);
  for (const [index, amount] of folioSplit.shares.entries()) {
    await api(stay + "/payment", "POST", { method: "Cash", amount, splitId: folioSplit.id, splitShare: index + 1 }, desk);
  }
  await api(stay + "/check-out", "POST", {}, desk);
  await api("/rooms/201", "PUT", { condition: "Cleaning" }, cleaner);
  const photo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aC6QAAAAASUVORK5CYII=";
  const { body: ticket } = await api("/maintenance", "POST", {
    roomId: "201", title: "Leaking tap", priority: "Urgent", photo, takeOutOfService: true,
  }, cleaner);
  assert.equal((await request(`/maintenance/${ticket.id}/photo`, "GET", undefined, guest)).status, 403);
  const picture = await request(`/maintenance/${ticket.id}/photo`, "GET", undefined, cleaner);
  assert.equal(picture.headers.get("content-type"), "image/png");
  assert.equal(Buffer.from(await picture.arrayBuffer()).toString("base64"), photo.split(",")[1]);
  const backup = await request("/backups/latest", "GET", undefined, admin);
  assert.equal(backup.status, 200);
  const backupFile = path.join(directory, "backup.sqlite");
  await writeFile(backupFile, Buffer.from(await backup.arrayBuffer()));

  function checkRestored(body) {
    assert.equal(body.reservations[0].status, "Checked out");
    assert.equal(body.reservations[0].charges.length, 1);
    assert.equal(body.outlets.souvenir.products.find(item => item.id === tote.id).stock, 24);
    assert.equal(body.rooms.find(item => item.id === "201").condition, "Maintenance");
  }
  await stop();
  await start(dataDir);
  checkRestored((await api("/state", "GET", undefined, admin)).body);
  await stop();
  const restoredDir = path.join(directory, "restored");
  await run(process.execPath, ["scripts/restore-backup.mjs", backupFile, restoredDir], { cwd: project });
  await assert.rejects(run(process.execPath, ["scripts/restore-backup.mjs", backupFile, restoredDir], { cwd: project }),
    /existing database is never overwritten/);
  await start(restoredDir);
  await api("/state", "GET", undefined, admin, 401);
  const restoredAdmin = (await api("/login", "POST", credentials)).cookie;
  checkRestored((await api("/state", "GET", undefined, restoredAdmin)).body);
});
