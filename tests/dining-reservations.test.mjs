import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";

test("table requests are private, persistent and safe to retry or review concurrently", { timeout: 20000 }, async t => {
  const dir = await mkdtemp(path.join(tmpdir(), "albichide-dining-"));
  const clock = path.join(dir, "clock");
  const clockModule = path.join(dir, "clock.mjs");
  const setTime = value => writeFile(clock, String(Date.parse(value)));
  await setTime("2030-03-01T23:00:00Z"); // 7 AM, March 2 in the Philippines
  await writeFile(clockModule, `import { readFileSync } from "node:fs";
Date.now = () => Number(readFileSync(process.env.ALBICHIDE_DINING_TEST_CLOCK, "utf8"));
`);
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  await new Promise(resolve => probe.close(resolve));

  let server;
  async function stop() {
    if (server?.exitCode === null && server.signalCode === null) {
      server.kill();
      await once(server, "exit");
    }
  }
  t.after(async () => { await stop(); await rm(dir, { recursive: true, force: true }); });

  async function start() {
    server = spawn(process.execPath, ["--import", pathToFileURL(clockModule).href, "server.mjs"], {
      cwd: new URL("../", import.meta.url),
      env: { ...process.env, DATA_DIR: path.join(dir, "data"), PORT: String(port), NODE_ENV: "test",
        OWNER_SETUP_CODE: "", APP_ORIGIN: "", RESEND_API_KEY: "", MAIL_FROM: "",
        ALBICHIDE_DINING_TEST_CLOCK: clock },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let errors = "";
    server.stderr.on("data", data => { errors += data; });
    await Promise.race([once(server.stdout, "data"), once(server, "exit").then(() => { throw Error(errors); })]);
  }
  async function request(route, cookie, data, method = data ? "POST" : "GET") {
    const response = await fetch(`http://127.0.0.1:${port}/api${route}`, {
      method,
      headers: { "Content-Type": "application/json", "X-Requested-With": "AzureHaven", Cookie: cookie || "" },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
    return { code: response.status, body: await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0] };
  }
  async function api(route, cookie, data, method, expected = data ? 201 : 200) {
    const result = await request(route, cookie, data, method);
    assert.equal(result.code, expected, `${route}: ${JSON.stringify(result.body)}`);
    return result;
  }
  const credentials = name => ({ name, email: name + "@example.test", phone: "09175551234", password: "SampleDining01!" });
  const root = "/dining/reservations";
  const details = { date: "2030-03-02", time: "11:30", guests: 4, area: "Garden Pavilion",
    name: "Guest One", phone: "+63 917 555 1234", notes: "High chair requested" };
  const draft = overrides => ({ ...details, requestId: randomUUID(), ...overrides });

  await start();
  const admin = (await api("/register", "", credentials("owner"))).cookie;
  assert.equal((await request(root)).code, 401);
  const guest = (await api("/register", "", credentials("guest"))).cookie;
  const second = (await api("/register", "", credentials("second"))).cookie;
  async function staff(name, department) {
    await api("/users", admin, { ...credentials(name), role: "Employee", department });
    return (await api("/login", "", credentials(name), "POST", 200)).cookie;
  }
  let restaurant = await staff("restaurant", "Restaurant");
  const bar = await staff("bar", "Bar");
  const desk = await staff("desk", "Front desk");
  assert.equal((await request(root, bar)).code, 403);
  assert.equal((await request(root, desk)).code, 403);

  for (const bad of [{ date: "2030-02-30" }, { date: "2030-03-01" }, { time: "06:00" },
    { guests: 21 }, { guests: 1.5 }, { phone: "123" }, { roomId: "101" }]) {
    await api(root, guest, draft(bad), "POST", 400);
  }
  const firstInput = draft({});
  const duplicates = await Promise.all([api(root, guest, firstInput), api(root, guest, firstInput)]);
  const first = duplicates[0].body.reservation;
  assert.equal(first.id, duplicates[1].body.reservation.id);
  assert.equal(first.status, "Pending");
  assert.equal(first.requestId, undefined);
  assert.equal((await api(root, guest)).body.reservations.length, 1);
  assert.equal((await api(root, second)).body.reservations.length, 0);
  await api(root, guest, { ...firstInput, guests: 6 }, "POST", 409);
  await api(root, guest, draft({ time: "12:30" }), "POST", 409);
  const other = (await api(root, second, draft({ name: "Second guest", time: "12:30" }))).body.reservation;
  await api(root + "/" + first.id, second, { status: "Cancelled", revision: 0 }, "PUT", 404);
  await api(root + "/" + first.id, guest, { status: "Confirmed", tables: "T9", revision: 0 }, "PUT", 409);
  assert.equal((await api("/state", desk)).body.diningReservations.length, 0);
  assert.equal((await api("/state", bar)).body.diningReservations.length, 0);
  assert.equal((await api("/state", restaurant)).body.diningReservations.length, 2);
  assert.equal((await api("/state", admin)).body.diningReservations.length, 2);

  const confirm = (row, tables) => request(root + "/" + row.id, restaurant,
    { status: "Confirmed", revision: row.revision, tables }, "PUT");
  const attempts = await Promise.all([confirm(first, "T2, T3"), confirm(other, "t2")]);
  assert.deepEqual(attempts.map(result => result.code).sort(), [200, 409]);
  const winner = attempts.find(result => result.code === 200).body.reservation;
  const loser = winner.id === first.id ? other : first;
  const loserCookie = loser.id === first.id ? guest : second;
  const winnerCookie = winner.id === first.id ? guest : second;
  const retry = await confirm(loser, "T5");
  assert.equal(retry.code, 200);
  await api(root + "/" + winner.id, restaurant, { status: "Cancelled", revision: 0 }, "PUT", 409);
  await api(root + "/" + winner.id, restaurant, { status: "No-show", revision: 1 }, "PUT", 400);
  await api(root + "/" + winner.id, restaurant, { status: "Seated", revision: 1 }, "PUT", 400);
  const cancelled = (await api(root + "/" + loser.id, loserCookie, { status: "Cancelled", revision: 1 }, "PUT", 200)).body.reservation;
  assert.equal(cancelled.status, "Cancelled");
  const followUp = (await api(root, loserCookie, draft({ time: "15:00" }))).body.reservation;
  await api(root + "/" + followUp.id, restaurant, { status: "Declined", revision: 0, response: "Private event" }, "PUT", 200);
  assert.equal((await api(root, loserCookie)).body.reservations.find(row => row.id === followUp.id).response, "Private event");

  await setTime(winner.time === "11:30" ? "2030-03-02T03:20:00Z" : "2030-03-02T04:20:00Z");
  const seated = (await api(root + "/" + winner.id, restaurant, { status: "Seated", revision: 1 }, "PUT", 200)).body.reservation;
  assert.equal(seated.status, "Seated");
  await api(root + "/" + winner.id, winnerCookie, { status: "Cancelled", revision: 2 }, "PUT", 409);
  await api(root + "/" + winner.id, restaurant, { status: "Completed", revision: 2 }, "PUT", 200);
  const expires = (await api(root, loserCookie, draft({ time: "18:00" }))).body.reservation;
  await setTime("2030-03-02T10:01:00Z");
  await stop();
  await start();
  restaurant = (await api("/login", "", credentials("restaurant"), "POST", 200)).cookie;
  const final = (await api(root, restaurant)).body.reservations;
  assert.equal(final.find(row => row.id === winner.id).status, "Completed");
  assert.equal(final.find(row => row.id === expires.id).status, "Expired");
  assert.equal((await confirm(expires, "T8")).code, 409);
});
