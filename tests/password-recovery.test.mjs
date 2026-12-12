import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";
import { pathToFileURL } from "node:url";

test("admin, employee and guest accounts can reset passwords with a verified email", { timeout: 20000 }, async t => {
  const project = new URL("../", import.meta.url);
  const directory = await mkdtemp(path.join(tmpdir(), "albichide-password-reset-"));
  const outbox = path.join(directory, "outbox.jsonl");
  const mailStub = path.join(directory, "mail-stub.mjs");
  let child;
  t.after(async () => {
    if (child && child.exitCode === null && child.signalCode === null) {
      child.kill();
      await once(child, "exit");
    }
    await rm(directory, { recursive: true, force: true });
  });

  await writeFile(outbox, "");
  await writeFile(mailStub, `import { appendFile } from "node:fs/promises";
globalThis.fetch = async (url, options) => {
  if (String(url) !== "https://api.resend.com/emails") throw Error("Unexpected outbound request");
  await appendFile(process.env.ALBICHIDE_TEST_OUTBOX, options.body + "\\n");
  return new Response(null, {status: 202});
};
`);

  const portCheck = createServer().listen(0, "127.0.0.1");
  await once(portCheck, "listening");
  const { port } = portCheck.address();
  portCheck.close();
  await once(portCheck, "close");

  child = spawn(process.execPath, ["--import", pathToFileURL(mailStub).href, "server.mjs"], {
    cwd: project,
    env: {
      ...process.env,
      DATA_DIR: path.join(directory, "data"),
      PORT: String(port),
      NODE_ENV: "test",
      OWNER_SETUP_CODE: "",
      APP_ORIGIN: "https://resort.example.test",
      RESEND_API_KEY: "test-mail-key",
      MAIL_FROM: "Albichide <accounts@resort.example.test>",
      ALBICHIDE_TEST_OUTBOX: outbox,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let errors = "";
  child.stderr.on("data", chunk => { errors += chunk; });
  await Promise.race([
    once(child.stdout, "data"),
    once(child, "exit").then(() => { throw Error(errors); }),
  ]);

  const origin = `http://127.0.0.1:${port}`;
  async function api(route, { data, cookie = "", status = 200 } = {}) {
    const response = await fetch(origin + "/api" + route, {
      method: data ? "POST" : "GET",
      headers: { "Content-Type": "application/json", "X-Requested-With": "AzureHaven", Cookie: cookie },
      ...(data ? { body: JSON.stringify(data) } : {}),
    });
    const body = await response.json();
    assert.equal(response.status, status, `${route}: ${JSON.stringify(body)}`);
    const session = response.headers.get("set-cookie");
    return { body, cookie: session?.split(";")[0], session };
  }

  async function messages() {
    return (await readFile(outbox, "utf8")).trim().split("\n").filter(Boolean).map(line => JSON.parse(line));
  }
  async function readLink(email, kind) {
    for (let attempt = 0; attempt < 80; attempt++) {
      const message = (await messages()).find(item => item.to.includes(email) && item.text.includes(`?${kind}=`));
      if (message) {
        const link = message.text.match(/https:\/\/[^\s]+/)[0];
        return new URL(link).searchParams.get(kind);
      }
      await delay(25);
    }
    assert.fail(`No ${kind} email for ${email}`);
  }

  assert.equal((await api("/config")).body.mailAvailable, true);
  const password = "PasswordBefore123";
  const newPassword = "PasswordAfter456";
  const owner = { name: "Test administrator", email: "admin@example.test", password, role: "Admin" };
  const guest = { name: "Test guest", email: "guest@example.test", password, role: "Guest" };
  const staff = { name: "Test employee", email: "staff@example.test", password, role: "Employee", department: "Front desk" };
  owner.cookie = (await api("/register", { data: owner, status: 201 })).cookie;
  guest.cookie = (await api("/register", { data: guest, status: 201 })).cookie;
  await api("/users", { data: staff, cookie: owner.cookie, status: 201 });
  staff.cookie = (await api("/login", { data: staff })).cookie;

  for (const email of [guest.email, "unknown@example.test"]) {
    assert.deepEqual((await api("/email/recover", { data: { email }, status: 202 })).body, { ok: true });
  }
  assert.deepEqual(await messages(), []);

  for (const account of [owner, staff, guest]) {
    await api("/email/verify", { data: {}, cookie: account.cookie, status: 202 });
    await api("/email/confirm", { data: { token: await readLink(account.email, "verify") } });
    await api("/email/recover", { data: { email: account.email }, status: 202 });
    const token = await readLink(account.email, "reset");
    const landing = await fetch(`${origin}/?reset=${token}`);
    assert.equal(landing.headers.get("referrer-policy"), "no-referrer");
    assert.equal(landing.headers.get("cache-control"), "no-store");
    await landing.body?.cancel();

    const reset = await api("/email/reset", { data: { token, password: newPassword }, cookie: account.cookie });
    assert.match(reset.session, /^coastal_session=;.*Max-Age=0/);
    await api("/me", { cookie: account.cookie, status: 401 });
    await api("/email/reset", { data: { token, password: newPassword }, status: 400 });
    await api("/login", { data: { email: account.email, password }, status: 401 });
    const updated = await api("/login", { data: { email: account.email, password: newPassword } });
    assert.equal(updated.body.user.role, account.role);
  }
});
