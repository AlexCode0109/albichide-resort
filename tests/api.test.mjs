import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import { RELEASE } from "../public/js/release.js";
import { today, shiftDate, balance } from "../public/js/domain.js";

test("first admin setup, account boundaries, persistence, and full resort workflow", async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), "azure-test-")),
    port = 31000 + Math.floor(Math.random() * 2000);
  let child;
  async function start() {
    child = spawn(process.execPath, ["server.mjs"], {
      cwd: new URL("../", import.meta.url),
      env: {
        ...process.env,
        PORT: String(port),
        DATA_DIR: dir,
        NODE_ENV: "test",
        APP_ORIGIN: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let errors = "";
    child.stderr.on("data", (c) => (errors += c));
    await Promise.race([
      once(child.stdout, "data"),
      new Promise((_, reject) =>
        setTimeout(
          () => reject(Error("Server startup failed: " + errors)),
          10000,
        ).unref(),
      ),
    ]);
  }
  t.after(async () => {
    if (child.exitCode === null) {
      child.kill();
      await once(child, "exit");
    }
    await rm(dir, { recursive: true, force: true });
  });
  await start();
  const base = `http://127.0.0.1:${port}/api`;
  async function req(route, method = "GET", data, cookie = "") {
    const res = await fetch(base + route, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "AzureHaven",
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(data ? { body: JSON.stringify(data) } : {}),
    });
    return {
      status: res.status,
      data: await res.json(),
      cookie: res.headers.get("set-cookie")?.split(";")[0],
    };
  }
  await t.test("the server, entry point, and bundled assets serve the same release", async () => {
    assert.equal((await req("/config")).data.version, RELEASE);
    const origin = `http://127.0.0.1:${port}`;
    const entry = await fetch(origin + "/");
    assert.equal(entry.status, 200);
    assert.equal(entry.headers.get("cache-control"), "no-cache");
    const html = await entry.text();
    assert.ok(html.includes(`name="app-version" content="${RELEASE}"`));
    const assets = [...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map(match => match[1]);
    assert.ok(assets.includes(`editorial.css?v=${RELEASE}`));
    assert.ok(assets.includes(`selects.css?v=${RELEASE}`));
    assert.ok(assets.includes(`js/app.js?v=${RELEASE}`));
    for (const asset of [...assets, "js/release.js", "js/navigation.js", "js/booking.js", "js/operations.js", "js/resort-map.js", "js/editorial.js", "assets/fonts/editorial-normal.ttf", "assets/fonts/manrope-400.ttf", "assets/single.jpg", "assets/double.jpg", "assets/family.jpg", "assets/company.jpg", "assets/pool.jpg", "assets/map-reception.jpg", "assets/map-restaurant.jpg", "assets/map-bar.jpg", "assets/map-shop.jpg"]) {
      const response = await fetch(origin + "/" + asset);
      assert.equal(response.status, 200, asset);
      assert.ok((await response.arrayBuffer()).byteLength > 0, asset);
    }
    const script = await (await fetch(origin + `/js/app.js?v=${RELEASE}`)).text();
    assert.ok(script.includes("renderResortPage"));
    assert.equal(script.includes("function guestDashboard"), false);
  });
  let admin;
  await t.test(
    "fresh website requires owner setup before serving rooms or private data",
    async () => {
      assert.equal((await req("/config")).data.setupRequired, true);
      assert.equal((await req("/config")).data.canCreateFirstAdmin, true);
      assert.equal((await req("/catalogue")).status, 503);
      assert.equal((await req("/availability")).status, 503);
      assert.equal((await req("/state")).status, 503);
    },
  );
  await t.test(
    "two simultaneous first signups produce exactly one admin",
    async () => {
      const results = await Promise.all([
        req("/register", "POST", {
          name: "Owner One",
          email: "owner1@example.test",
          phone: "09175550101",
          password: "OwnerPassword123!",
          role: "Admin",
        }),
        req("/register", "POST", {
          name: "Owner Two",
          email: "owner2@example.test",
          phone: "09175550102",
          password: "OwnerPassword123!",
          role: "Admin",
        }),
      ]);
      assert.ok(results.every((r) => r.status === 201));
      assert.deepEqual(results.map((r) => r.data.user.role).sort(), [
        "Admin",
        "Guest",
      ]);
      admin = results.find((r) => r.data.user.role === "Admin").cookie;
      assert.equal((await req("/config")).data.setupRequired, false);
      assert.equal((await req("/catalogue")).status, 200);
      assert.equal(
        (await req("/users", "GET", null, admin)).data.users.filter(
          (u) => u.role === "Admin",
        ).length,
        1,
      );
      assert.equal(
        (await req("/state", "GET", null, admin)).data.reservations.length,
        0,
      );
    },
  );
  const staffData = await req(
    "/users",
    "POST",
    {
      name: "Reception Employee",
      email: "employee@example.test",
      password: "EmployeePass123!",
      role: "Employee",
    },
    admin,
  );
  assert.equal(staffData.status, 201);
  const staffLogin = await req("/login", "POST", {
    email: "employee@example.test",
    password: "EmployeePass123!",
  });
  assert.equal(staffLogin.status, 200);
  const staff = staffLogin.cookie;
  const guestReg = await req("/register", "POST", {
    name: "Sofia Reyes",
    email: "sofia@example.test",
    phone: "09175550000",
    password: "GuestPassword123!",
    role: "Admin",
  });
  assert.equal(guestReg.status, 201);
  const guest = guestReg.cookie;
  const guestBooking = await req(
    "/reservations",
    "POST",
    {
      roomId: "201",
      guests: 2,
      arrival: today(),
      departure: shiftDate(today(), 2),
      addons: {},
    },
    guest,
  );
  assert.equal(guestBooking.status, 201);
  const firstId = guestBooking.data.id;
  assert.equal(
    (
      await req(
        `/reservations/${firstId}/payment`,
        "POST",
        { amount: 2800, method: "Cash" },
        staff,
      )
    ).status,
    200,
  );
  await t.test(
    "repeating a payment request ID returns one receipt",
    async () => {
      const r = await req(
        "/reservations",
        "POST",
        {
          guest: "Payment Retry",
          phone: "09175550001",
          roomId: "101",
          guests: 1,
          arrival: today(),
          departure: shiftDate(today(), 2),
          addons: {},
        },
        staff,
      );
      assert.equal(r.status, 201);
      const payload = {
        amount: 1800,
        method: "Cash",
        requestId: "retry-payment-id-1",
      };
      const first = await req(
        `/reservations/${r.data.id}/payment`,
        "POST",
        payload,
        staff,
      );
      const second = await req(
        `/reservations/${r.data.id}/payment`,
        "POST",
        payload,
        staff,
      );
      assert.equal(first.status, 200);
      assert.equal(second.status, 200);
      assert.equal(first.data.id, second.data.id);
      const record = (
        await req("/state", "GET", null, staff)
      ).data.reservations.find((b) => b.id === r.data.id);
      assert.equal(record.payments.length, 1);
      assert.equal(balance(record), 1800);
    },
  );
  await t.test(
    "public room browsing exposes catalogue data without private guest or payment records",
    async () => {
      const result = await req("/catalogue");
      assert.equal(result.status, 200);
      assert.equal(result.data.rooms.length, 12);
      assert.deepEqual(Object.keys(result.data).sort(), [
        "cancellationPolicy",
        "contact",
        "directions",
        "location",
        "rooms",
      ]);
      assert.deepEqual(Object.keys(result.data.rooms[0]).sort(), [
        "capacity",
        "category",
        "condition",
        "id",
        "name",
        "rate",
        "type",
      ]);
      assert.equal((await req("/state")).status, 401);
      assert.equal((await req("/users")).status, 401);
      assert.equal(
        (await req("/reservations", "POST", { roomId: "102" })).status,
        401,
      );
    },
  );
  await t.test(
    "public availability excludes actual reserved inventory",
    async () => {
      const result = await req(
        `/availability?arrival=${today()}&departure=${shiftDate(today(), 1)}`,
      );
      assert.equal(result.status, 200);
      assert.ok(!result.data.rooms.includes("201"));
      assert.ok(result.data.rooms.includes("102"));
      assert.equal(
        (await req(`/availability?arrival=${today()}&departure=${today()}`))
          .status,
        400,
      );
    },
  );
  await t.test("guest data is scoped to their own bookings", async () => {
    const r = await req("/state", "GET", null, guest);
    assert.equal(r.data.reservations.length, 1);
    assert.equal(r.data.reservations[0].guest, "Sofia Reyes");
  });
  await t.test(
    "guest and employee roles cannot manage staff or settings",
    async () => {
      assert.equal((await req("/users", "GET", null, guest)).status, 403);
      assert.equal((await req("/users", "GET", null, staff)).status, 403);
      assert.equal(
        (await req("/rooms/101", "PUT", { rate: 1 }, guest)).status,
        403,
      );
      assert.equal(
        (
          await req(
            "/settings",
            "PUT",
            { paymentInstructions: "x", contact: "", cancellationPolicy: "x" },
            staff,
          )
        ).status,
        403,
      );
    },
  );
  let registered;
  await t.test(
    "later registration cannot grant an injected admin role",
    async () => {
      registered = await req("/register", "POST", {
        name: "New Guest",
        phone: "09175551234",
        email: "new@example.test",
        password: "NewGuestPass123!",
        role: "Admin",
      });
      assert.equal(registered.status, 201);
      assert.equal(registered.data.user.role, "Guest");
    },
  );
  const cookie = registered.cookie;
  let id;
  await t.test(
    "a guest cannot open or cancel another guest booking",
    async () => {
      assert.equal(
        (await req(`/reservations/${firstId}/cancel`, "POST", {}, cookie))
          .status,
        404,
      );
      assert.equal(
        (await req("/state", "GET", null, cookie)).data.reservations.length,
        0,
      );
    },
  );
  await t.test("guest cannot mark their own deposit as received", async () => {
    const r = await req(
      "/reservations",
      "POST",
      {
        roomId: "402",
        guests: 8,
        arrival: today(),
        departure: shiftDate(today(), 2),
        addons: {},
        guest: "Spoof",
        recordDeposit: true,
        method: "Cash",
      },
      cookie,
    );
    assert.equal(r.status, 201);
    assert.equal(r.data.guest, "New Guest");
    assert.equal(r.data.status, "Pending deposit");
    assert.equal(r.data.payments.length, 0);
    id = r.data.id;
    assert.equal(
      (
        await req(
          `/reservations/${id}/payment`,
          "POST",
          { amount: 6500, method: "Cash" },
          cookie,
        )
      ).status,
      403,
    );
  });
  await t.test(
    "overlapping requests cannot both reserve the room",
    async () => {
      const data = {
        roomId: "403",
        guests: 6,
        arrival: shiftDate(today(), 10),
        departure: shiftDate(today(), 12),
        addons: {},
      };
      const responses = await Promise.all([
        req("/reservations", "POST", data, cookie),
        req("/reservations", "POST", data, cookie),
      ]);
      assert.deepEqual(responses.map((r) => r.status).sort(), [201, 400]);
    },
  );
  let paymentRequest;
  await t.test(
    "deposit amount is enforced and staff must verify the reference",
    async () => {
      assert.equal(
        (
          await req(
            `/reservations/${id}/payment-request`,
            "POST",
            { amount: 1, method: "GCash", reference: "REF-INVALID" },
            cookie,
          )
        ).status,
        400,
      );
      const r = await req(
        `/reservations/${id}/payment-request`,
        "POST",
        { amount: 6500, method: "GCash", reference: "REF-GUEST-1" },
        cookie,
      );
      assert.equal(r.status, 200);
      paymentRequest = r.data.id;
      assert.equal(
        (
          await req(
            `/payment-requests/${paymentRequest}/approve`,
            "POST",
            {},
            cookie,
          )
        ).status,
        403,
      );
      assert.equal(
        (
          await req(
            `/payment-requests/${paymentRequest}/approve`,
            "POST",
            {},
            staff,
          )
        ).status,
        200,
      );
      assert.equal(
        (
          await req(
            `/payment-requests/${paymentRequest}/approve`,
            "POST",
            {},
            staff,
          )
        ).status,
        400,
      );
    },
  );
  await t.test("guest cannot check in but employee can", async () => {
    assert.equal(
      (await req(`/reservations/${id}/check-in`, "POST", {}, cookie)).status,
      403,
    );
    assert.equal(
      (await req(`/reservations/${id}/check-in`, "POST", {}, staff)).status,
      200,
    );
  });
  await t.test(
    "teammate sales API bills an in-house room exactly once",
    async () => {
      const charge = {
        description: "Restaurant sale",
        quantity: 2,
        unitPrice: 250,
        source: "Restaurant",
        saleId: "TEST-REST-01",
      };
      assert.equal(
        (await req(`/reservations/${id}/charge`, "POST", charge, cookie))
          .status,
        403,
      );
      assert.equal(
        (await req(`/reservations/${id}/charge`, "POST", charge, staff)).status,
        200,
      );
      assert.equal(
        (await req(`/reservations/${id}/charge`, "POST", charge, staff)).status,
        400,
      );
    },
  );
  await t.test(
    "balance must be settled before check-out and housekeeping follows",
    async () => {
      assert.equal(
        (await req(`/reservations/${id}/check-out`, "POST", {}, staff)).status,
        400,
      );
      const current = (
        await req("/state", "GET", null, cookie)
      ).data.reservations.find((r) => r.id === id);
      assert.equal(balance(current), 7000);
      assert.equal(
        (
          await req(
            `/reservations/${id}/payment`,
            "POST",
            { amount: 7000, method: "Cash" },
            staff,
          )
        ).status,
        200,
      );
      assert.equal(
        (await req(`/reservations/${id}/check-out`, "POST", {}, staff)).status,
        200,
      );
      const next = (await req("/state", "GET", null, staff)).data;
      assert.equal(
        next.rooms.find((r) => r.id === "402").condition,
        "Housekeeping",
      );
      assert.equal(
        next.reservations.find((r) => r.id === id).status,
        "Checked out",
      );
    },
  );
  await t.test(
    "refunds require admin and cannot exceed funds held",
    async () => {
      assert.equal(
        (await req(`/reservations/${firstId}/cancel`, "POST", {}, guest))
          .status,
        200,
      );
      assert.equal(
        (
          await req(
            `/reservations/${firstId}/refund`,
            "POST",
            { amount: 100, reason: "Refund" },
            staff,
          )
        ).status,
        403,
      );
      assert.equal(
        (
          await req(
            `/reservations/${firstId}/refund`,
            "POST",
            { amount: 99999, reason: "Refund" },
            admin,
          )
        ).status,
        400,
      );
      assert.equal(
        (
          await req(
            `/reservations/${firstId}/refund`,
            "POST",
            { amount: 100, reason: "Agreed partial refund" },
            admin,
          )
        ).status,
        200,
      );
    },
  );
  await t.test(
    "admin changes rates, staff cannot, and existing bookings keep their price",
    async () => {
      assert.equal(
        (await req("/rooms/201", "PUT", { rate: 3000 }, staff)).status,
        403,
      );
      assert.equal(
        (await req("/rooms/201", "PUT", { rate: 3000 }, admin)).status,
        200,
      );
      assert.equal(
        (await req("/state", "GET", null, staff)).data.reservations.find(
          (r) => r.id === firstId,
        ).rate,
        2800,
      );
    },
  );
  await t.test("admin payment instructions are visible to guests", async () => {
    assert.equal(
      (
        await req(
          "/settings",
          "PUT",
          {
            paymentInstructions: "Contact reception for verified bank details.",
            contact: "Reception desk",
            cancellationPolicy: "Refunds require review.",
          },
          admin,
        )
      ).status,
      200,
    );
    assert.equal(
      (await req("/state", "GET", null, guest)).data.settings.contact,
      "Reception desk",
    );
  });
  await t.test("admin can create and disable an employee account", async () => {
    const created = await req(
      "/users",
      "POST",
      {
        name: "New Staff",
        email: "newstaff@example.test",
        password: "StaffPassword123!",
        role: "Employee",
      },
      admin,
    );
    assert.equal(created.status, 201);
    assert.equal(
      (
        await req(
          "/users/" + created.data.user.id,
          "PUT",
          { enabled: false },
          admin,
        )
      ).status,
      200,
    );
    assert.equal(
      (
        await req("/login", "POST", {
          email: "newstaff@example.test",
          password: "StaffPassword123!",
        })
      ).status,
      401,
    );
  });
  await t.test(
    "the database and login sessions survive a server restart",
    async () => {
      child.kill();
      await once(child, "exit");
      await start();
      const data = await req("/state", "GET", null, staff);
      assert.equal(data.status, 200);
      assert.equal(
        data.data.reservations.find((r) => r.id === id).status,
        "Checked out",
      );
      assert.equal((await req("/config")).data.setupRequired, false);
    },
  );
  await t.test(
    "sensitive activity is audited and sign-out invalidates the session",
    async () => {
      const logs = await req("/audit", "GET", null, admin);
      assert.equal(logs.status, 200);
      assert.ok(logs.data.events.some((e) => e.action === "check-out"));
      assert.equal((await req("/logout", "POST", {}, cookie)).status, 200);
      assert.equal((await req("/state", "GET", null, cookie)).status, 401);
    },
  );
  await t.test("existing accounts cannot take over an installation with no enabled admin", async () => {
    const database = new DatabaseSync(path.join(dir, "resort.sqlite"));
    try {
      database.exec("UPDATE users SET enabled=0 WHERE role='Admin'");
      assert.equal((await req("/config")).data.setupRequired, true);
      assert.equal((await req("/config")).data.canCreateFirstAdmin, false);
      assert.equal((await req("/catalogue")).status, 503);
      assert.equal((await req("/state", "GET", null, staff)).status, 503);
      const signup = await req("/register", "POST", {
        name: "Another guest",
        email: "another-guest@example.test",
        password: "AnotherPassword123!",
      });
      assert.equal(signup.status, 503);
      assert.equal(database.prepare("SELECT 1 FROM users WHERE email=?").get("another-guest@example.test"), undefined);
    } finally {
      database.close();
    }
  });
});
