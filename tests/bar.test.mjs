import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { seedState } from "../public/js/store.js";
import { seedBar, submitBarOrder, resolveBarOrder } from "../server-bar.mjs";
import { today, shiftDate } from "../public/js/domain.js";

const guest = {id:"guest",role:"Guest",name:"Guest"};
const water = {id:"bar-12",price:50,quantity:2};
const draft = () => ({requestId:crypto.randomUUID(),items:[water]});

test("12 seeded drinks have local JPEGs and preserve existing staff edits",async () => {
  const state=seedState(), bar=seedBar(state);
  assert.equal(bar.products.length,12);
  assert.equal(new Set(bar.products.map(p=>p.category)).size,6);
  for (const product of bar.products) {
    const bytes=await readFile(new URL("../public/"+product.images[0],import.meta.url));
    assert.equal(bytes.readUInt16BE(),0xffd8);
  }
  bar.products[0].stock=0;
  assert.equal(seedBar(state).products[0].stock,0);
  const existing={outlets:{bar:{products:[{name:"Classic Vodka",id:"old",stock:4}],sales:[]}}};
  assert.equal(seedBar(existing).products.length,12);
  assert.equal(existing.outlets.bar.products[0].stock,4);
});

test("pickup expires after 30 minutes and stock returns exactly once",()=>{
  const state=seedState(), bar=seedBar(state), item=bar.products.at(-1);
  const order=submitBarOrder(state,guest,draft(),100);
  assert.equal(item.stock,28);
  seedBar(state,100+1800000);
  assert.equal(order.status,"Expired");
  assert.equal(seedBar(state).products.at(-1).stock,30);
  assert.equal(bar.sales.length,0);
});

test("bad lines, forged prices, sold-out drinks and duplicate rows leave all stock unchanged",()=>{
  const state=seedState(), bar=seedBar(state);
  for(const row of [water,{...water,quantity:0},{...water,price:1},{id:"bar-4",price:130,quantity:1},null]){
    assert.throws(()=>submitBarOrder(state,guest,{...draft(),items:[water,row]}));
  }
  assert.throws(()=>submitBarOrder(state,guest,{...draft(),items:[{...water,price:1}]}),/Price changed/);
  assert.equal(bar.products.at(-1).stock,30);
  assert.equal(bar.orders.length,0);
});

test("a retry returns the same pickup and another guest cannot cancel it",()=>{
  const state=seedState(), input=draft();
  const order=submitBarOrder(state,guest,input);
  assert.equal(submitBarOrder(state,guest,input).id,order.id);
  assert.throws(()=>submitBarOrder(state,guest,draft()),/open pickup/);
  assert.throws(()=>resolveBarOrder(state,{...guest,id:"other"},order.id,{status:"Cancelled"}));
  resolveBarOrder(state,guest,order.id,{status:"Cancelled"});
  assert.equal(seedBar(state).products.at(-1).stock,30);
});

import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";




const project = new URL("../", import.meta.url);


test("real SQLite bar pickup, permissions, restart, competing buyers and room billing", { timeout: 20000 }, async t => {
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
  await api(stay+"/payment","POST",{method:"Cash",amount:1400},desk);
  await api(stay+"/check-in","POST",{},desk);
  const barUser = await staff("Bar","bar@example.test");
  const second = (await api("/register","POST",{name:"Other",email:"other@example.test",password:"AnotherPassword1!"},"",201)).cookie;
  const url="/outlets/bar/orders";
  const order={...draft(),reservationId:booking.id,items:[water,{id:"bar-1",price:180,quantity:1}]};
  await api(url,"POST",order,guest,400);
  order.adult=true;
  await api(url,"POST",order,second,400);
  const result=(await api(url,"POST",order,guest)).body;
  assert.equal(result.amount,280);
  const endpoint=url+"/"+result.id;
  const complete={status:"Collected",confirmed:true,ageVerified:true};
  await api(endpoint,"POST",complete,cashier,403);
  await api(endpoint,"POST",complete,guest,403);
  await api(endpoint,"POST",{...complete,ageVerified:false},barUser,400);
  assert.equal((await api("/state","GET",undefined,second)).body.barOrders.length,0);
  await stop();
  await start(dataDir);
  const adminState=async()=> (await api("/state","GET",undefined,admin)).body;
  assert.equal((await adminState()).outlets.bar.orders[0].id,result.id);
  await api(endpoint,"POST",complete,barUser);
  await api(endpoint,"POST",complete,barUser,400);
  const snapshot=await adminState();
  assert.deepEqual(snapshot.reservations[0].charges.map(c=>c.source),["Bar","Bar"]);
  assert.equal(snapshot.outlets.bar.sales.length,2);
  assert.equal(snapshot.outlets.bar.products.at(-1).stock,28);
  const race=await Promise.all([guest,second].map(cookie=>request(url,"POST",
    {...draft(),items:[{...water,quantity:28}]},cookie)));
  assert.deepEqual(race.map(r=>r.status).sort(),[200,400]);
  const winner=await race.find(r=>r.ok).json();
  await api(url+"/"+winner.id,"POST",{status:"Cancelled"},barUser);
  assert.equal((await adminState()).outlets.bar.products.at(-1).stock,28);
});
