import { seedBar, submitBarOrder, resolveBarOrder } from "./server-bar.mjs";
import { createReadStream } from "node:fs";
import { mkdir, readdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { backup } from "node:sqlite";
import * as rules from "./public/js/domain.js";
import * as work from "./public/js/workflows.js";
import { DEFAULT_SOUVENIRS } from "./public/js/souvenir-shop.js";

export function openOperations({ db, dataDir, load, transaction, body, json, ownReservation, audit, mail }) {
  db.exec(`CREATE TABLE IF NOT EXISTS maintenance_photos(
    ticket_id TEXT PRIMARY KEY, mime TEXT NOT NULL, bytes BLOB NOT NULL
  )`);
  const backupDir = path.resolve(dataDir, "backups");
  let backupInProgress;

  function snapshot() {
    if (backupInProgress) return backupInProgress;
    backupInProgress = (async () => {
      await mkdir(backupDir, { recursive: true, mode: 0o700 });
      const name = `albichide-${new Date().toISOString().replaceAll(":", "-")}.sqlite`;
      const target = path.join(backupDir, name);
      try {
        await backup(db, target + ".partial");
        await rename(target + ".partial", target);
      } finally {
        await rm(target + ".partial", { force: true });
      }
      const names = (await readdir(backupDir)).filter(file => /^albichide-[\dTZ.-]+\.sqlite$/.test(file)).sort();
      for (const stale of names.slice(0, -7)) await rm(path.join(backupDir, stale));
      return target;
    })().finally(() => { backupInProgress = null; });
    return backupInProgress;
  }
  function scheduleBackups() {
    const run = () => snapshot().catch(error => console.error("Albichide backup failed:", error.code || error.name));
    const timer = setInterval(run, 24 * 3600 * 1000);
    timer.unref();
    const first = setTimeout(run, 5000);
    first.unref();
  }

  function requireAccess(allowed) {
    if (allowed) return;
    throw Object.assign(Error("You do not have permission for this action."), { status: 403 });
  }

  function seedOutlets(state) {
    seedBar(state);
    const souvenir = work.outletState(state, "souvenir");
    if (!souvenir.initialized) {
      souvenir.products.push(...DEFAULT_SOUVENIRS.filter(item => !souvenir.products.some(product => product.id === item.id))
        .map(({ images, ...item }) => ({ ...item, active: true, version: 0 })));
      souvenir.initialized = true;
    }
    work.expireSouvenirOrders(state);
    return state;
  }

  function visibleProducts(state, id) {
    return work.outletState(seedOutlets(state), id).products.filter(item => item.active)
      .map(({ id: productId, name, price, stock, description, category, status, images }) =>
        ({ id: productId, name, price, ...(id === "bar" ? { stock } : {}), available: stock > 0 && status !== "Unavailable" &&
          status !== "Reserved" && status !== "Packed", description, category,
          status: status || (stock > 0 ? "Available" : "Unavailable"), images: images || [] }));
  }

  function savePreArrival(reservation, input, user) {
    if (!["Confirmed", "Pending deposit"].includes(reservation.status) || reservation.departure <= rules.today())
      throw Error("Pre-arrival details are available before check-in.");
    if (input.confirmed !== true) throw Error("Confirm that the guest details are correct.");
    reservation.preArrival = {
      eta: work.boundedText(input.eta, 5, "Arrival time"),
      notes: work.boundedText(input.notes, 350, "Arrival notes"),
      submittedAt: new Date().toISOString(),
      submittedBy: user.id,
    };
    if (reservation.preArrival.eta && !/^([01]\d|2[0-3]):[0-5]\d$/.test(reservation.preArrival.eta))
      throw Error("Enter a valid arrival time.");
    return { id: reservation.id, preArrival: reservation.preArrival };
  }

  function maintenancePhoto(photo) {
    if (!photo) return null;
    if (typeof photo !== "string" || !/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(photo))
      throw Error("Choose a JPEG or PNG photo.");
    const comma = photo.indexOf(",");
    const mime = photo.slice(5, photo.indexOf(";"));
    const bytes = Buffer.from(photo.slice(comma + 1), "base64");
    const magic = mime === "image/jpeg" ? [255, 216, 255] : [137, 80, 78, 71, 13, 10, 26, 10];
    if (bytes.length > 1200000 || !magic.every((byte, index) => bytes[index] === byte))
      throw Error("Use a valid JPEG or PNG photo smaller than 1.2 MB.");
    return { mime, bytes };
  }

  async function handle(req, res, route, method, user) {
    if (route === "/api/backups/latest" && method === "GET") {
      requireAccess(user.role === "Admin");
      const file = await snapshot();
      audit(user, "Downloaded backup", path.basename(file));
      res.writeHead(200, { "Content-Type": "application/octet-stream", "Content-Disposition": `attachment; filename="${path.basename(file)}"`, "Cache-Control": "no-store" });
      createReadStream(file).on("error", () => res.destroy()).pipe(res);
      return true;
    }

    const barRoute = /^\/api\/outlets\/bar\/orders(?:\/([a-f0-9-]{36}))?$/.exec(route);
    if (barRoute && method === "POST") {
      const id = barRoute[1];
      const input = await body(req);
      requireAccess(id ? work.canRunOutlet(user, "bar") || (user.role === "Guest" && input.status === "Cancelled")
        : user.role === "Guest");
      const order = transaction(user, id ? (input.status === "Cancelled" ? "Cancelled bar pickup" : "Collected bar pickup") : "Requested bar pickup",
        state => id ? resolveBarOrder(state, user, id, input) : submitBarOrder(state, user, input));
      json(res, 200, order);
      return true;
    }

    if (route === "/api/outlets/souvenir/orders" && method === "POST") {
      requireAccess(user.role === "Guest");
      const input = await body(req);
      const result = transaction(user, "Created souvenir purchase", state => {
        seedOutlets(state);
        return work.createSouvenirOrder(state, user, input);
      });
      json(res, 200, result);
      return true;
    }

    const souvenirStatusRoute = /^\/api\/outlets\/souvenir\/orders\/([a-f0-9-]{1,80})\/status$/.exec(route);
    if (souvenirStatusRoute && method === "POST") {
      requireAccess(work.canRunOutlet(user, "souvenir"));
      const input = await body(req);
      const result = transaction(user, "Updated souvenir purchase status", state => {
        seedOutlets(state);
        return work.updateSouvenirOrderStatus(state, souvenirStatusRoute[1], input.status);
      });
      json(res, 200, result);
      return true;
    }

    const outletRoute = /^\/api\/outlets\/(bar|restaurant|souvenir)\/(products|sales)(?:\/([a-f0-9-]{1,80})\/reverse)?$/.exec(route);
    if (outletRoute && method === "POST") {
      const [, id, section, saleId] = outletRoute;
      requireAccess(work.canRunOutlet(user, id));
      const input = await body(req);
      const result = transaction(user, `${id} ${saleId ? "reversal" : section}`, state => {
        seedOutlets(state);
        if (section === "products") return work.saveProduct(state, id, input);
        if (saleId) return work.reverseSale(state, id, saleId, input);
        return work.recordSale(state, id, input);
      });
      json(res, 200, result);
      return true;
    }

    const stayRoute = /^\/api\/reservations\/([^/]+)\/(preview-change|amend|pre-arrival|split)$/.exec(route);
    if (stayRoute && method === "POST") {
      const [, id, action] = stayRoute;
      requireAccess(work.isFrontDesk(user) || (user.role === "Guest" && action === "pre-arrival"));
      const input = await body(req);
      if (action === "preview-change") {
        const state = load();
        json(res, 200, work.previewStayChange(state, ownReservation(state, id, user), input));
        return true;
      }
      const result = transaction(user, action, state => {
        const stay = ownReservation(state, id, user);
        if (action === "amend") return work.applyStayChange(state, stay, input);
        if (action === "pre-arrival") return savePreArrival(stay, input, user);
        if (stay.status !== "Checked in" || !rules.balance(stay)) throw Error("Split an outstanding in-house bill.");
        return { id, folioSplit: work.makeFolioSplit(stay, input.people) };
      });
      json(res, 200, result);
      return true;
    }

    if (route === "/api/groups" && method === "POST") {
      requireAccess(work.isFrontDesk(user));
      const input = await body(req);
      const result = transaction(user, "Created group booking", state => {
        const group = work.createGroup(state, input, `GRP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`);
        const account = input.email && db.prepare("SELECT id FROM users WHERE email=? AND role='Guest' AND enabled=1").get(input.email.trim().toLowerCase());
        for (const stay of group.reservations) stay.userId = account?.id || null;
        return group;
      });
      if (mail) {
        for (const stay of result.reservations) mail.enqueue(stay, "received");
      }
      json(res, 201, result);
      return true;
    }

    if (route === "/api/preferences" && method === "PUT") {
      requireAccess(user.role === "Guest");
      const input = await body(req);
      const result = transaction(user, "Updated stay preferences", state => {
        state.preferences ||= {};
        return state.preferences[user.id] = { notes: work.boundedText(input.notes, 300, "Stay preferences") };
      });
      json(res, 200, result);
      return true;
    }

    const ticketRoute = /^\/api\/maintenance(?:\/([a-f0-9-]+)(\/photo)?)?$/.exec(route);
    if (!ticketRoute) return false;
    requireAccess(work.isHousekeeping(user));
    const [, ticketId, isPhoto] = ticketRoute;
    if (isPhoto && method === "GET") {
      const photo = db.prepare("SELECT mime, bytes FROM maintenance_photos WHERE ticket_id=?").get(ticketId);
      if (!photo) json(res, 404, { error: "Photo not found." });
      else {
        res.writeHead(200, { "Content-Type": photo.mime, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
        res.end(photo.bytes);
      }
      return true;
    }
    if (method !== "POST" || isPhoto) return false;
    const input = await body(req, 1700000);
    const image = ticketId ? null : maintenancePhoto(input.photo);
    const result = transaction(user, ticketId ? "Updated maintenance ticket" : "Reported maintenance", state => {
      state.maintenance ||= [];
      const room = state.rooms.find(item => item.id === input.roomId);
      if (ticketId) {
        const ticket = state.maintenance.find(item => item.id === ticketId);
        if (!ticket || !["Open", "In progress", "Resolved"].includes(input.status)) throw Error("Choose a valid maintenance status.");
        return Object.assign(ticket, { status: input.status, assignedTo: work.boundedText(input.assignedTo, 80, "Assignment") });
      }
      if (!room || !["Routine", "Urgent"].includes(input.priority)) throw Error("Choose a room and priority.");
      if (input.takeOutOfService === true) work.setRoomCondition(state, room, "Maintenance");
      const ticket = { id: crypto.randomUUID(), roomId: room.id, priority: input.priority, title: work.boundedText(input.title, 100, "Problem", true),
        notes: work.boundedText(input.notes, 400, "Maintenance notes"), assignedTo: work.boundedText(input.assignedTo, 80, "Assignment"),
        status: "Open", createdAt: new Date().toISOString(), hasPhoto: !!image };
      if (image) db.prepare("INSERT INTO maintenance_photos VALUES(?,?,?)").run(ticket.id, image.mime, image.bytes);
      state.maintenance.push(ticket);
      return ticket;
    });
    json(res, 200, result);
    return true;
  }

  return { handle, seedOutlets, visibleProducts, scheduleBackups };
}
