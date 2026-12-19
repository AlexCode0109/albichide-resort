import http from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import * as rules from "./public/js/domain.js";
import { RELEASE } from "./public/js/release.js";
import { seedState } from "./public/js/store.js";
import * as work from "./public/js/workflows.js";
import { openOperations } from "./server-operations.mjs";
import { openMail } from "./server-mail.mjs";
import { openDining, visibleDiningReservations } from "./server-dining.mjs";

const root = path.resolve(fileURLToPath(new URL("./public/", import.meta.url)));
const production = process.env.NODE_ENV === "production";
const ownerSetupCode = process.env.OWNER_SETUP_CODE || "";
const setupAllowed = !production || (ownerSetupCode.length >= 20 && ownerSetupCode.length <= 200);
const volumeMount = process.env.RAILWAY_VOLUME_MOUNT_PATH || "";
const dataDir =
  (process.env.DATA_DIR && (!volumeMount || process.env.DATA_DIR !== "/app/data" || volumeMount === "/app/data")
    ? process.env.DATA_DIR
    : volumeMount) ||
  fileURLToPath(new URL("./data/resort/", import.meta.url));
await mkdir(dataDir, { recursive: true });
const db = new DatabaseSync(path.join(dataDir, "resort.sqlite"));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, phone TEXT NOT NULL DEFAULT '', password TEXT NOT NULL, role TEXT NOT NULL, enabled INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS resort(id INTEGER PRIMARY KEY CHECK(id=1),data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT,user_id TEXT NOT NULL,action TEXT NOT NULL,details TEXT NOT NULL,created_at TEXT NOT NULL);
`);
const columns = new Set(db.prepare("PRAGMA table_info(users)").all().map(row => row.name));
if (!columns.has("department")) db.exec("ALTER TABLE users ADD COLUMN department TEXT NOT NULL DEFAULT 'General'");
if (!columns.has("email_verified")) db.exec("ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0");
const hashToken = (v) => createHash("sha256").update(v).digest("hex");
const hashPassword = (password) => {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(password, salt, 64).toString("hex");
};
function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(":");
  const key = scryptSync(password, salt, 64);
  return timingSafeEqual(key, Buffer.from(hash, "hex"));
}
function passwordCheck(password) {
  if (
    typeof password !== "string" ||
    password.length < 10 ||
    password.length > 128
  )
    throw Error("Use a password of 10–128 characters.");
}
function emailCheck(email) {
  if (
    typeof email !== "string" ||
    email.length > 150 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  )
    throw Error("Enter a valid email address.");
  return email.trim().toLowerCase();
}
function addUser({ name, email, phone = "", password, role = "Guest", department = "General" }) {
  if (!work.DEPARTMENTS.includes(department)) throw Error("Choose a staff department.");
  if (typeof name !== "string" || !name.trim() || name.length > 80)
    throw Error("Enter a name of up to 80 characters.");
  passwordCheck(password);
  email = emailCheck(email);
  const id = randomBytes(12).toString("hex");
  try {
    db.prepare(
      "INSERT INTO users(id,name,email,phone,password,role,department) VALUES(?,?,?,?,?,?,?)",
    ).run(
      id,
      name.trim(),
      email,
      String(phone).slice(0, 40),
      hashPassword(password),
      role,
      department,
    );
  } catch (e) {
    if (e.message.includes("UNIQUE"))
      throw Error("That email is already registered.");
    throw e;
  }
  return db.prepare("SELECT * FROM users WHERE id=?").get(id);
}
let seed = seedState();
seed.paymentRequests = [];
if (!db.prepare("SELECT id FROM resort WHERE id=1").get())
  db.prepare("INSERT INTO resort VALUES(1,?)").run(JSON.stringify(seed));
const safeUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  department: u.department || "General",
  emailVerified: !!u.email_verified,
  enabled: !!u.enabled,
});
const load = () =>
  work.applyHoldExpiry(JSON.parse(db.prepare("SELECT data FROM resort WHERE id=1").get().data));
const hasAccounts = db.prepare("SELECT 1 FROM users LIMIT 1");
const enabledAdmin = db.prepare("SELECT 1 FROM users WHERE role='Admin' AND enabled=1 LIMIT 1");
const audit = (u, action, details) =>
  db
    .prepare(
      "INSERT INTO audit(user_id,action,details,created_at) VALUES(?,?,?,?)",
    )
    .run(u.id, action, String(details), new Date().toISOString());
function transaction(user, action, fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const state = load();
    state.paymentRequests ||= [];
    const result = fn(state);
    db.prepare("UPDATE resort SET data=? WHERE id=1").run(
      JSON.stringify(state),
    );
    audit(user, action, result?.id || "");
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
// Keep older SQLite backups intact without exposing retired metadata to clients.
const retiredFields = new Set(["preferences","returningPreferences","preArrival","groupId","folioSplit","splitId","splitShare"]);
function json(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(JSON.stringify(body, (key,value) => retiredFields.has(key) ? undefined : value));
}
async function body(req, limit = 20000) {
  if (!String(req.headers["content-type"] || "").startsWith("application/json"))
    throw Error("Send JSON data.");
  let content = "";
  for await (const chunk of req) {
    content += chunk;
    if (content.length > limit) throw Error("Request too large.");
  }
  return content ? JSON.parse(content) : {};
}
function getSession(req) {
  const token = String(req.headers.cookie || "")
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("coastal_session="))
    ?.slice(16);
  if (!token) return null;
  return db
    .prepare(
      "SELECT users.* FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.token=? AND sessions.expires>? AND users.enabled=1",
    )
    .get(hashToken(token), Date.now());
}
function session(req, res, u) {
  const old = String(req.headers.cookie || "")
    .split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("coastal_session="))
    ?.slice(16);
  if (old) db.prepare("DELETE FROM sessions WHERE token=?").run(hashToken(old));
  const token = randomBytes(32).toString("hex");
  db.prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
  db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
    hashToken(token),
    u.id,
    Date.now() + 8 * 3600000,
  );
  res.setHeader(
    "Set-Cookie",
    `coastal_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800${production ? "; Secure" : ""}`,
  );
}
function clearSessionCookie(res) {
  res.setHeader(
    "Set-Cookie",
    `coastal_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${production ? "; Secure" : ""}`,
  );
}
const limits = new Map();
function tryParseUrl(value) {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}
function clientIp(req) {
  if (production || process.env.TRUST_PROXY === "1") {
    const forwarded = String(req.headers["x-forwarded-for"] || "")
      .split(",")[0]
      .trim();
    if (forwarded) return forwarded;
  }
  return req.socket.remoteAddress || "unknown";
}
function rateLimit(req, type, max, scope = "") {
  const key = type + ":" + clientIp(req) + (scope ? ":" + scope : ""),
    now = Date.now();
  if (limits.size > 5000)
    for (const [k, v] of limits) if (v.until < now) limits.delete(k);
  const item = limits.get(key);
  if (item && item.until > now) {
    if (item.count >= max)
      throw Error("Too many attempts. Try again in 15 minutes.");
    item.count++;
  } else limits.set(key, { count: 1, until: now + 900000 });
}
function requireRole(user, ...roles) {
  if (!user || !roles.includes(user.role)) {
    const e = Error("You do not have permission for this action.");
    e.status = 403;
    throw e;
  }
}
function ownReservation(state, id, user) {
  const r = state.reservations.find((x) => x.id === id);
  if (!r || (user.role === "Guest" && r.userId !== user.id)) {
    const e = Error("Booking not found.");
    e.status = 404;
    throw e;
  }
  return r;
}
function visibleState(user) {
  const state = load();
  operations.seedOutlets(state);
  if (user.role === "Guest") {
    const outlets = Object.fromEntries(Object.keys(work.OUTLETS).map(id => [id, operations.visibleProducts(state, id)]));
    const souvenirOrders = (state.outlets?.souvenir?.orders || []).filter(order => order.userId === user.id)
      .map(order => ({ ...order }));
    state.reservations = state.reservations.filter((r) => r.userId === user.id);
    const ids = new Set(state.reservations.map((r) => r.id));
    state.paymentRequests = (state.paymentRequests || []).filter((p) =>
      ids.has(p.reservationId),
    );
    const { rooms, settings, reservations, paymentRequests } = state;
    return { rooms, settings, reservations, paymentRequests, catalogues: outlets, barOrders: state.outlets.bar.orders.filter(o => o.userId === user.id).slice(-10), souvenirOrders, diningReservations: visibleDiningReservations(state, user) };
  }
  if (!work.isFrontDesk(user)) {
    const accepted = Object.keys(work.OUTLETS).filter(id => work.canRunOutlet(user, id));
    const outlets = Object.fromEntries(accepted.map(id => [id, state.outlets[id]]));
    const reservations = state.reservations.filter(stay => work.isHousekeeping(user) || stay.status === "Checked in")
      .map(({ id, roomId, arrival, departure, status }) => ({ id, roomId, arrival, departure, status }));
    return { rooms: state.rooms, reservations, paymentRequests: [], settings: {}, outlets,
      maintenance: work.isHousekeeping(user) ? state.maintenance || [] : [],
      diningReservations: visibleDiningReservations(state, user) };
  }
  state.outlets = Object.fromEntries(Object.entries(state.outlets).filter(([id]) => work.canRunOutlet(user, id)));
  state.diningReservations = visibleDiningReservations(state, user);
  return state;
}

const mail = openMail({ db, hashToken, hashPassword, passwordCheck, load, audit });
const operations = openOperations({ db, dataDir, load, transaction, body, json, ownReservation, audit });
const handleDining = openDining({ load, transaction, body, json });
if (production) operations.scheduleBackups();

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".woff2": "font/woff2",
  ".json": "application/json; charset=utf-8",
};
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost"),
      route = url.pathname,
      method = req.method;
    if (route.startsWith("/api/")) {
      if (["POST", "PUT", "DELETE", "PATCH"].includes(method)) {
        const origin = req.headers.origin;
        const requestHost = req.headers["x-forwarded-host"] || req.headers.host;
        const parsedOrigin = origin ? tryParseUrl(origin) : null;
        const validOrigin =
          !origin ||
          (process.env.APP_ORIGIN
            ? origin === process.env.APP_ORIGIN
            : !!parsedOrigin &&
              ["http:", "https:"].includes(parsedOrigin.protocol) &&
              parsedOrigin.host === requestHost);
        if (!validOrigin || req.headers["x-requested-with"] !== "AzureHaven")
          return json(res, 403, { error: "Request origin not allowed." });
      }
      const isRegistration = route === "/api/register" && method === "POST";
      const resortOpen = !!enabledAdmin.get();
      if (route === "/api/config" && method === "GET")
        return json(res, 200, {
          version: RELEASE,
          setupRequired: !resortOpen,
          canCreateFirstAdmin: !resortOpen && !hasAccounts.get() && setupAllowed,
          ownerSetupCodeRequired: production && !hasAccounts.get(),
          mailAvailable: mail.available,
        });
      if (!resortOpen && !isRegistration) {
        return json(res, 503, { error: "Albichide will open when an administrator is available." });
      }
      if (route === "/api/login" && method === "POST") {
        rateLimit(req, "login", 30);
        const input = await body(req);
        const email = emailCheck(input.email);
        const u = db.prepare("SELECT * FROM users WHERE email=?").get(email);
        const password =
          typeof input.password === "string" && input.password.length <= 128
            ? input.password
            : "";
        if (!u || !u.enabled || !verifyPassword(password, u.password))
          return json(res, 401, { error: "Incorrect email or password." });
        session(req, res, u);
        audit(u, "Signed in", "");
        return json(res, 200, { user: safeUser(u) });
      }
      if (isRegistration) {
        rateLimit(req, "register", 10);
        const input = await body(req);
        // Reserve first-owner creation in the same database write transaction.
        db.exec("BEGIN IMMEDIATE");
        let u;
        try {
          const firstAccount = !hasAccounts.get();
          if (!firstAccount && !enabledAdmin.get()) {
            db.exec("ROLLBACK");
            return json(res, 503, { error: "Ask the resort owner to restore administrator access." });
          }
          if (firstAccount && production && (!setupAllowed ||
              typeof input.ownerSetupCode !== "string" ||
              !timingSafeEqual(Buffer.from(hashToken(input.ownerSetupCode), "hex"), Buffer.from(hashToken(ownerSetupCode), "hex"))))
            throw Object.assign(Error("Enter the owner setup code configured for this deployment."), { status: 403 });
          u = addUser({ ...input, role: firstAccount ? "Admin" : "Guest", department: "General" });
          db.exec("COMMIT");
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
        session(req, res, u);
        audit(
          u,
          u.role === "Admin"
            ? "Completed first administrator setup"
            : "Created guest account",
          "",
        );
        return json(res, 201, { user: safeUser(u) });
      }
      if (route === "/api/catalogue" && method === "GET") {
        const state = load();
        return json(res, 200, {
          rooms: state.rooms.map(
            ({ id, name, type, category, capacity, rate, condition, amenities }) => ({
              id,
              name,
              type,
              category,
              capacity,
              rate,
              condition,
              ...(amenities && { amenities }),
            }),
          ),
          contact: state.settings?.contact || "",
          cancellationPolicy: state.settings?.cancellationPolicy || "",
          location: state.settings?.location || "",
          directions: state.settings?.directions || "",
        });
      }
      const publicOutlet = /^\/api\/catalogue\/(bar|restaurant|souvenir)$/.exec(route);
      if (publicOutlet && method === "GET")
        return json(res, 200, { products: operations.visibleProducts(load(), publicOutlet[1]) });
      if (route === "/api/availability" && method === "GET") {
        const arrival = url.searchParams.get("arrival"),
          departure = url.searchParams.get("departure");
        rules.nights(arrival, departure);
        const state = load();
        return json(res, 200, {
          rooms: state.rooms
            .filter((r) =>
              rules.isRoomAvailable(state, r.id, arrival, departure),
            )
            .map((r) => r.id),
        });
      }
      if (route === "/api/email/recover" && method === "POST") {
        mail.ensureAvailable();
        rateLimit(req, "recover", 8);
        const input = await body(req);
        const email = emailCheck(input.email);
        const account = db.prepare("SELECT * FROM users WHERE enabled=1 AND email_verified=1 AND email=?").get(email);
        if (account) void mail.sendAccountLink(account, "reset").catch(() => console.error("Albichide recovery email failed"));
        return json(res, 202, { ok: true });
      }
      if (["/api/email/reset", "/api/email/confirm"].includes(route) && method === "POST") {
        rateLimit(req, "email-link", 30);
        const reset = route === "/api/email/reset";
        mail.useAccountLink(await body(req), reset ? "reset" : "verify");
        if (reset) clearSessionCookie(res);
        return json(res, 200, { ok: true });
      }
      const user = getSession(req);
      if (!user)
        return json(res, 401, { error: "Please sign in to continue." });
      if (route === "/api/email/verify" && method === "POST") {
        mail.ensureAvailable();
        rateLimit(req, "send-verification", 8);
        if (!user.email_verified) await mail.sendAccountLink(user, "verify");
        return json(res, 202, { ok: true });
      }
      if (route === "/api/me" && method === "GET")
        return json(res, 200, { user: safeUser(user) });
      if (route === "/api/me" && method === "PUT") {
        const input = await body(req);
        const name = work.boundedText(input.name, 80, "Full name", true);
        const phone = work.boundedText(input.phone, 40, "Mobile number");
        db.prepare("UPDATE users SET name=?, phone=? WHERE id=?").run(
          name,
          phone,
          user.id,
        );
        const updated = db.prepare("SELECT * FROM users WHERE id=?").get(user.id);
        audit(user, "Updated profile details", "");
        return json(res, 200, { user: safeUser(updated) });
      }
      if (route === "/api/logout" && method === "POST") {
        const token = String(req.headers.cookie || "")
          .split(";")
          .map((s) => s.trim())
          .find((s) => s.startsWith("coastal_session="))
          ?.slice(16);
        db.prepare("DELETE FROM sessions WHERE token=?").run(
          hashToken(token || ""),
        );
        clearSessionCookie(res);
        return json(res, 200, { ok: true });
      }
      if (route === "/api/password" && method === "POST") {
        rateLimit(req, "password", 10);
        const input = await body(req);
        passwordCheck(input.password);
        if (
          typeof input.current !== "string" ||
          input.current.length > 128 ||
          !verifyPassword(input.current, user.password)
        )
          throw Error("The current password is incorrect.");
        db.prepare("UPDATE users SET password=? WHERE id=?").run(
          hashPassword(input.password),
          user.id,
        );
        db.prepare("DELETE FROM sessions WHERE user_id=?").run(user.id);
        session(req, res, user);
        audit(user, "Changed password", "");
        return json(res, 200, { ok: true });
      }
      if (route === "/api/state" && method === "GET")
        return json(res, 200, visibleState(user));
      if (await handleDining(req, res, route, method, user)) return;
      if (await operations.handle(req, res, route, method, user)) return;
      if (route === "/api/settings" && method === "PUT") {
        requireRole(user, "Admin");
        const input = await body(req);
        for (const [key, max] of [
          ["paymentInstructions", 2000],
          ["contact", 200],
          ["cancellationPolicy", 1000],
        ]) {
          if (typeof input[key] !== "string" || input[key].length > max)
            throw Error("Enter valid resort settings within the field limits.");
        }
        if (
          !input.paymentInstructions.trim() ||
          !input.cancellationPolicy.trim()
        )
          throw Error("Enter payment instructions and a cancellation policy.");
        const location = work.boundedText(input.location, 200, "Location");
        const directions = work.boundedText(input.directions, 500, "Directions URL");
        if (directions && tryParseUrl(directions)?.protocol !== "https:")
          throw Error("Use an HTTPS link for directions (for example, https://maps.google.com/...).");
        const settings = transaction(
          user,
          "Updated resort settings",
          (state) => {
            state.settings = {
              paymentInstructions: input.paymentInstructions.trim(),
              contact: input.contact.trim(),
              cancellationPolicy: input.cancellationPolicy.trim(),
              location, directions,
            };
            return state.settings;
          },
        );
        return json(res, 200, settings);
      }
      if (route === "/api/reservations" && method === "POST") {
        if (user.role !== "Guest" && !work.isFrontDesk(user)) requireRole(user, "Admin");
        const input = await body(req);
        const r = transaction(user, "Created reservation", (state) => {
          const data =
            user.role === "Guest"
              ? {
                  ...input,
                  guest: user.name,
                  phone: user.phone || input.phone,
                  email: user.email,
                  recordDeposit: false,
                }
              : input;
          const booking = work.stampDepositDeadline(rules.createReservation(state, data));
          const existingGuest = data.email
            ? db
                .prepare(
                  "SELECT id FROM users WHERE email=? AND role='Guest' AND enabled=1",
                )
                .get(data.email.trim().toLowerCase())
            : null;
          booking.userId =
            user.role === "Guest" ? user.id : existingGuest?.id || null;
          return booking;
        });
        mail.enqueue(r, r.status === "Confirmed" ? "confirmed" : "received");
        return json(res, 201, r);
      }
      const bookingRoute = route.match(
        /^\/api\/reservations\/([^/]+)\/(check-in|check-out|cancel|no-show|payment|charge|discount|payment-request|refund)$/,
      );
      if (bookingRoute && method === "POST") {
        const [, id, action] = bookingRoute,
          input = await body(req);
        if (user.role !== "Guest" && !work.isFrontDesk(user)) requireRole(user, "Admin");
        const result = transaction(user, action, (state) => {
          const r = ownReservation(state, id, user);
          if (action === "cancel") {
            rules.closeReservation(state, id, "Cancelled");
            for (const p of state.paymentRequests) {
              if (p.reservationId === id && p.status === "Pending") {
                p.status = "Cancelled";
                p.reviewedBy = user.id;
              }
            }
            return r;
          }
          if (action === "payment-request") {
            if (rules.CLOSED.includes(r.status))
              throw Error("This booking is closed.");
            if (
              state.paymentRequests.some(
                (p) => p.reservationId === id && p.status === "Pending",
              )
            )
              throw Error("A payment is already waiting for verification.");
            if (
              !["GCash", "Bank transfer"].includes(input.method) ||
              typeof input.reference !== "string" ||
              !input.reference.trim() ||
              input.reference.length > 100
            )
              throw Error(
                "Choose GCash or bank transfer and enter a reference number.",
              );
            const amount = rules.round(Number(input.amount));
            const depositDue = rules.round(r.deposit - rules.paid(r));
            const remaining = rules.balance(r);
            if (
              !Number.isFinite(amount) ||
              amount <= 0 ||
              amount > remaining ||
              (r.status === "Pending deposit" &&
                amount !== depositDue &&
                amount !== remaining)
            )
              throw Error(
                "Enter the required 50% deposit, the full remaining balance, or an amount within the balance.",
              );
            if (
              state.paymentRequests.some(
                (p) =>
                  p.method === input.method &&
                  p.reference === input.reference.trim() &&
                  p.status !== "Rejected",
              ) ||
              state.reservations.some((b) =>
                b.payments.some(
                  (p) =>
                    p.method === input.method &&
                    p.reference === input.reference.trim(),
                ),
              )
            )
              throw Error("This payment reference is already recorded.");
            const request = {
              id: randomBytes(12).toString("hex"),
              reservationId: id,
              amount,
              method: input.method,
              reference: input.reference.trim(),
              status: "Pending",
              date: rules.today(),
            };
            state.paymentRequests.push(request);
            return request;
          }
          requireRole(user, "Employee", "Admin");
          if (action === "check-in") rules.checkIn(state, id);
          if (action === "check-out") rules.checkOut(state, id);
          if (action === "no-show") {
            rules.closeReservation(state, id, "No-show");
            for (const p of state.paymentRequests) {
              if (p.reservationId === id && p.status === "Pending") {
                p.status = "Cancelled";
                p.reviewedBy = user.id;
              }
            }
          }
          if (action === "payment") {
            if (input.requestId) {
              if (
                typeof input.requestId !== "string" ||
                input.requestId.length > 80
              )
                throw Error("Invalid payment request ID.");
              const previous = r.payments.find(
                (p) => p.requestId === input.requestId,
              );
              if (previous) return previous;
            }
            if (
              state.paymentRequests.some(
                (p) => p.reservationId === id && p.status === "Pending",
              )
            )
              throw Error(
                "Review the pending payment request first to avoid recording it twice.",
              );
            if ("splitShare" in input || "splitId" in input)
              throw Error("This payment form is outdated. Reopen the bill to record a payment.");
            const receipt = rules.recordPayment(
              state,
              id,
              input.amount,
              input.method,
              input.reference || "",
            );
            if (input.requestId) receipt.requestId = input.requestId;
            if (r.status === "Confirmed") mail.enqueue(r, "confirmed");
            return receipt;
          }
          if (action === "charge") return rules.addRoomCharge(state, id, input);
          if (action === "discount") return rules.addDiscount(state, id, input);
          if (action === "refund") {
            requireRole(user, "Admin");
            if (!["Cancelled", "No-show"].includes(r.status))
              throw Error(
                "Refund review is for cancelled and no-show bookings.",
              );
            r.refunds ||= [];
            const refundable = rules.round(
              rules.paid(r) - r.refunds.reduce((s, p) => s + p.amount, 0),
            );
            const amount = rules.round(Number(input.amount));
            if (
              !Number.isFinite(amount) ||
              amount <= 0 ||
              amount > refundable ||
              !input.reason?.trim()
            )
              throw Error(
                "Enter a refund within the amount held and a reason.",
              );
            const refund = {
              id: `REF-${randomBytes(5).toString("hex")}`,
              amount,
              reason: String(input.reason).trim().slice(0, 200),
              date: rules.today(),
            };
            r.refunds.push(refund);
            return refund;
          }
          return r;
        });
        return json(res, 200, result);
      }
      const reviewRoute = route.match(
        /^\/api\/payment-requests\/([^/]+)\/(approve|reject)$/,
      );
      if (reviewRoute && method === "POST") {
        if (!work.isFrontDesk(user)) requireRole(user, "Admin");
        const [, id, action] = reviewRoute;
        const result = transaction(user, `Payment ${action}`, (state) => {
          const p = state.paymentRequests.find((p) => p.id === id);
          if (!p || p.status !== "Pending")
            throw Error("This request has already been reviewed.");
          if (action === "approve") {
            const receipt = rules.recordPayment(
              state,
              p.reservationId,
              p.amount,
              p.method,
              p.reference,
            );
            p.receiptId = receipt.id;
            const stay = state.reservations.find(item => item.id === p.reservationId);
            if (stay?.status === "Confirmed") mail.enqueue(stay, "confirmed");
          }
          p.status = action === "approve" ? "Approved" : "Rejected";
          p.reviewedBy = user.id;
          return p;
        });
        return json(res, 200, result);
      }
      const roomRoute = route.match(/^\/api\/rooms\/([^/]+)$/);
      if (roomRoute && method === "PUT") {
        if (!work.isHousekeeping(user)) requireRole(user, "Admin");
        const input = await body(req);
        const result = transaction(user, "Updated room", (state) => {
          const r = state.rooms.find((r) => r.id === roomRoute[1]);
          if (!r) throw Error("Room not found.");
          if (input.condition !== undefined) work.setRoomCondition(state, r, input.condition);
          if (input.rate !== undefined) {
            requireRole(user, "Admin");
            if (
              !Number.isFinite(Number(input.rate)) ||
              Number(input.rate) < 1 ||
              Number(input.rate) > 1000000
            )
              throw Error("Enter a room rate between 1 and 1,000,000.");
            r.rate = rules.round(Number(input.rate));
          }
          if (input.amenities !== undefined) {
            requireRole(user, "Admin");
            if (!input.amenities || typeof input.amenities !== "object" || Array.isArray(input.amenities)) {
              throw Error("Enter valid room amenities.");
            }
            const amenities = { ...r.amenities };
            for (const { key, label } of rules.ROOM_AMENITIES) {
              if (!Object.hasOwn(input.amenities, key)) continue;
              if (typeof input.amenities[key] !== "string") throw Error(`Enter text for ${label.toLowerCase()}.`);
              const value = work.boundedText(input.amenities[key], rules.ROOM_AMENITY_LIMIT, label);
              if (value) amenities[key] = value;
              else delete amenities[key];
            }
            if (Object.keys(amenities).length) r.amenities = amenities;
            else delete r.amenities;
          }
          return r;
        });
        return json(res, 200, result);
      }
      if (route === "/api/users" && method === "GET") {
        requireRole(user, "Admin");
        return json(res, 200, {
          users: db
            .prepare("SELECT * FROM users ORDER BY role,name")
            .all()
            .map(safeUser),
        });
      }
      if (route === "/api/users" && method === "POST") {
        requireRole(user, "Admin");
        const input = await body(req);
        if (!["Employee", "Admin"].includes(input.role))
          throw Error("Choose Employee or Admin.");
        const u = addUser(input);
        audit(user, "Created staff account", u.id);
        return json(res, 201, { user: safeUser(u) });
      }
      const userRoute = route.match(/^\/api\/users\/([^/]+)$/);
      if (userRoute && method === "PUT") {
        requireRole(user, "Admin");
        const input = await body(req);
        const targetUser = db.prepare("SELECT * FROM users WHERE id=?").get(userRoute[1]);
        if (!targetUser) return json(res, 404, { error: "Account not found." });
        if (input.enabled !== undefined && !input.enabled && userRoute[1] === user.id)
          throw Error("You cannot disable your own account.");
        if (input.role !== undefined && input.role !== targetUser.role && userRoute[1] === user.id)
          throw Error("You cannot change your own role.");
        const nextEnabled = input.enabled !== undefined ? (input.enabled ? 1 : 0) : targetUser.enabled;
        const nextName = input.name !== undefined ? work.boundedText(input.name, 80, "Full name", true) : targetUser.name;
        const nextPhone = input.phone !== undefined ? work.boundedText(input.phone, 40, "Mobile number") : targetUser.phone;
        let nextRole = targetUser.role;
        if (input.role !== undefined) {
          if (targetUser.role === "Guest" && input.role !== "Guest")
            throw Error("Guest accounts cannot be converted to staff here. Create a staff account instead.");
          if (targetUser.role !== "Guest" && !["Employee", "Admin"].includes(input.role))
            throw Error("Choose Employee or Admin.");
          nextRole = input.role;
        }
        let nextDepartment = targetUser.department || "General";
        if (input.department !== undefined) {
          if (!work.DEPARTMENTS.includes(input.department))
            throw Error("Choose a staff department.");
          nextDepartment = nextRole === "Admin" ? "General" : input.department;
        }
        if (input.password !== undefined && input.password !== "") {
          passwordCheck(input.password);
          db.prepare(
            "UPDATE users SET enabled=?, name=?, phone=?, role=?, department=?, password=? WHERE id=?",
          ).run(
            nextEnabled,
            nextName,
            nextPhone,
            nextRole,
            nextDepartment,
            hashPassword(input.password),
            userRoute[1],
          );
          db.prepare("DELETE FROM sessions WHERE user_id=?").run(userRoute[1]);
          audit(user, "Reset account password", userRoute[1]);
        } else {
          db.prepare(
            "UPDATE users SET enabled=?, name=?, phone=?, role=?, department=? WHERE id=?",
          ).run(nextEnabled, nextName, nextPhone, nextRole, nextDepartment, userRoute[1]);
          if (!nextEnabled)
            db.prepare("DELETE FROM sessions WHERE user_id=?").run(userRoute[1]);
          audit(user, "Updated account access", userRoute[1]);
        }
        const updated = db.prepare("SELECT * FROM users WHERE id=?").get(userRoute[1]);
        return json(res, 200, { ok: true, user: safeUser(updated) });
      }
      if (route === "/api/audit" && method === "GET") {
        requireRole(user, "Admin");
        const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
        const requestedLimit = Number(url.searchParams.get("limit") || 100);
        const limit = Number.isInteger(requestedLimit) && requestedLimit >= 1 && requestedLimit <= 500 ? requestedLimit : 100;
        const events = q
          ? db
              .prepare(
                "SELECT audit.*,users.name FROM audit LEFT JOIN users ON users.id=audit.user_id WHERE COALESCE(users.name,'') LIKE ? OR audit.action LIKE ? OR audit.details LIKE ? ORDER BY audit.id DESC LIMIT ?",
              )
              .all(`%${q}%`, `%${q}%`, `%${q}%`, limit)
          : db
              .prepare(
                "SELECT audit.*,users.name FROM audit LEFT JOIN users ON users.id=audit.user_id ORDER BY audit.id DESC LIMIT ?",
              )
              .all(limit);
        return json(res, 200, { events });
      }
      return json(res, 404, { error: "Endpoint not found." });
    }
    if (!["GET", "HEAD"].includes(method)) {
      res.writeHead(405).end();
      return;
    }
    const target = path.resolve(
      root,
      "." + decodeURIComponent(route === "/" ? "/index.html" : route),
    );
    if (!target.startsWith(root + path.sep)) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    const bytes = await readFile(target);
    const hasAccountToken = url.searchParams.has("reset") || url.searchParams.has("verify");
    res.writeHead(200, {
      "Content-Type": types[path.extname(target)] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": hasAccountToken ? "no-referrer" : "strict-origin-when-cross-origin",
      "X-Frame-Options": "DENY",
      "Content-Security-Policy":
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'self'",
      "Cache-Control": hasAccountToken ? "no-store" : "no-cache",
    });
    res.end(method === "HEAD" ? undefined : bytes);
  } catch (error) {
    if (req.url.startsWith("/api/"))
      json(res, error.status || 400, {
        error: error.message || "Unable to complete this action.",
      });
    else res.writeHead(404).end("Not found");
  }
});
const cliPortIndex = process.argv.indexOf("--port");
const port = Number(
  process.env.PORT ||
    (cliPortIndex >= 0 ? process.argv[cliPortIndex + 1] : 3000),
);
server.listen(port, "0.0.0.0", () => {
  console.log(
    `Albichide v${RELEASE} — http://localhost:${port}\nProject folder: ${path.dirname(fileURLToPath(import.meta.url))}\nData folder: ${dataDir}\nDatabase-backed reservations and accounts.`,
  );
  if (production && process.env.RAILWAY_ENVIRONMENT && !volumeMount) {
    console.warn(
      "WARNING: Running on Railway without a mounted Volume (RAILWAY_VOLUME_MOUNT_PATH is unset). Attach a persistent Volume (e.g. /app/data) with RAILWAY_RUN_UID=0 so the SQLite database does not reset on redeploy.",
    );
  }
});

let closing = false;
function shutdown() {
  if (closing) return;
  closing = true;
  server.close(() => {
    try {
      db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
      db.close();
    } catch {}
    process.exit(0);
  });
  setTimeout(() => {
    try {
      db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
      db.close();
    } catch {}
    process.exit(0);
  }, 4000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${port} is already in use. Stop the previous website with Ctrl+C in its terminal, then start this folder again.`);
    process.exit(1);
  }
  throw error;
});
