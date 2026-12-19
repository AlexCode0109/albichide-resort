import { randomBytes } from "node:crypto";
import { shiftDate, today } from "./public/js/domain.js";

const minute = 60 * 1000;
const accountMessage = {
  verify: { title: "Verify your Albichide email", query: "verify", minutes: 60 },
  reset: { title: "Reset your Albichide password", query: "reset", minutes: 30 },
};

export function openMail({ db, hashToken, hashPassword, passwordCheck, load, audit }) {
  const apiKey = process.env.RESEND_API_KEY;
  const sender = process.env.MAIL_FROM;
  const origin = process.env.APP_ORIGIN;
  let validOrigin = false;
  try { validOrigin = new URL(origin).origin === origin && /^https:\/\//.test(origin); } catch {}
  const available = !!(apiKey && sender && validOrigin);
  db.exec(`CREATE TABLE IF NOT EXISTS account_links(
      token TEXT PRIMARY KEY, user_id TEXT NOT NULL, purpose TEXT NOT NULL, expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS stay_mail(
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, stay_id TEXT NOT NULL, kind TEXT NOT NULL,
      created_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, next_at INTEGER NOT NULL, sent_at INTEGER
    )`);

  function ensureAvailable() {
    if (!available) throw Object.assign(Error("Email delivery is not configured. Contact reception for help."), { status: 503 });
  }

  async function send({ id, to, subject, text }) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": id,
      },
      body: JSON.stringify({ from: sender, to: [to], subject, text }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw Error(`Email provider returned HTTP ${response.status}.`);
    }
    await response.body?.cancel();
  }

  async function sendAccountLink(user, purpose) {
    ensureAvailable();
    if (!user.enabled) return;
    const spec = accountMessage[purpose];
    const token = randomBytes(32).toString("base64url");
    const hash = hashToken(token);
    db.prepare("DELETE FROM account_links WHERE expires<?").run(Date.now());
    db.prepare("DELETE FROM account_links WHERE user_id=? AND purpose=?").run(user.id, purpose);
    db.prepare("INSERT INTO account_links VALUES(?,?,?,?)").run(hash, user.id, purpose, Date.now() + spec.minutes * minute);
    try {
      await send({ id: `account-${hash}`, to: user.email, subject: spec.title,
        text: `${spec.title}\n\n${origin}/?${spec.query}=${token}\n\nThis link expires in ${spec.minutes} minutes. If you did not request it, you can ignore this email.` });
    } catch (error) {
      db.prepare("DELETE FROM account_links WHERE token=?").run(hash);
      throw error;
    }
  }

  function useAccountLink(input, purpose) {
    ensureAvailable();
    if (typeof input.token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(input.token)) throw Error("This link is invalid or expired.");
    if (purpose === "reset") passwordCheck(input.password);
    db.exec("BEGIN IMMEDIATE");
    try {
      const hash = hashToken(input.token);
      const link = db.prepare(`SELECT l.*, u.enabled FROM account_links l JOIN users u ON u.id=l.user_id
        WHERE l.token=? AND l.purpose=? AND l.expires>?`).get(hash, purpose, Date.now());
      if (!link?.enabled) throw Error("This link is invalid or expired.");
      if (purpose === "verify") db.prepare("UPDATE users SET email_verified=1 WHERE id=?").run(link.user_id);
      else {
        db.prepare("UPDATE users SET password=?,email_verified=1 WHERE id=?").run(hashPassword(input.password), link.user_id);
        db.prepare("DELETE FROM sessions WHERE user_id=?").run(link.user_id);
      }
      db.prepare("DELETE FROM account_links WHERE user_id=? AND purpose=?").run(link.user_id, purpose);
      audit({ id: link.user_id }, purpose === "verify" ? "Verified email" : "Reset password", "");
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  function enqueue(stay, kind) {
    if (!available || !stay?.userId) return;
    const id = `stay-${stay.id}-${kind}-${kind === "reminder" ? stay.arrival : "once"}`;
    db.prepare("INSERT OR IGNORE INTO stay_mail(id,user_id,stay_id,kind,created_at,next_at) VALUES(?,?,?,?,?,?)")
      .run(id, stay.userId, stay.id, kind, Date.now(), Date.now());
  }

  let working = false;
  async function deliverStayMail() {
    if (working) return;
    working = true;
    try {
      const { reservations } = load();
      const byId = new Map(reservations.map(stay => [stay.id, stay]));
      const tomorrow = shiftDate(today(), 1);
      for (const stay of reservations) {
        if (stay.status === "Confirmed" && stay.arrival === tomorrow) enqueue(stay, "reminder");
      }
      const jobs = db.prepare(`SELECT m.*,u.email,u.email_verified,u.enabled FROM stay_mail m
        JOIN users u ON u.id=m.user_id WHERE m.sent_at IS NULL AND m.next_at<=? AND m.attempts<5
        ORDER BY m.next_at LIMIT 8`).all(Date.now());
      for (const job of jobs) {
        const stay = byId.get(job.stay_id);
        if (!stay || !job.enabled || stay.userId !== job.user_id ||
            (job.kind === "reminder" && (stay.status !== "Confirmed" || stay.arrival !== tomorrow)) ||
            (job.kind === "confirmed" && !["Confirmed", "Checked in"].includes(stay.status)) ||
            (job.kind === "received" && ["Checked out", "Cancelled", "No-show", "Expired"].includes(stay.status))) {
          db.prepare("UPDATE stay_mail SET attempts=5 WHERE id=?").run(job.id);
          continue;
        }
        if (!job.email_verified) {
          db.prepare("UPDATE stay_mail SET next_at=? WHERE id=?").run(Date.now() + 15 * minute, job.id);
          if (stay.departure <= today()) db.prepare("UPDATE stay_mail SET attempts=5 WHERE id=?").run(job.id);
          continue;
        }
        const subject = job.kind === "reminder" ? "Your Albichide stay starts tomorrow" :
          job.kind === "confirmed" ? "Your Albichide reservation is confirmed" : "Albichide received your reservation";
        try {
          await send({ id: job.id, to: job.email, subject,
            text: `${subject}\n\nBooking ${stay.id}\nArrival ${stay.arrival}\nDeparture ${stay.departure}\n\nSign in to see your stay details at ${origin}/#reservations.` });
          db.prepare("UPDATE stay_mail SET sent_at=? WHERE id=?").run(Date.now(), job.id);
        } catch (error) {
          db.prepare("UPDATE stay_mail SET attempts=attempts+1,next_at=? WHERE id=?")
            .run(Date.now() + Math.min(60, 2 ** job.attempts) * minute, job.id);
          console.error("Albichide email delivery failed:", error.name);
        }
      }
    } finally {
      working = false;
    }
  }

  if (available) {
    const timer = setInterval(() => deliverStayMail().catch(() => console.error("Albichide email queue unavailable")), minute);
    timer.unref();
  }

  return { available, ensureAvailable, sendAccountLink, useAccountLink, enqueue };
}
