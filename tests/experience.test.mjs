import test from "node:test";
import assert from "node:assert/strict";
import { seedState } from "../public/js/store.js";
import { today, shiftDate, money } from "../public/js/domain.js";
import { roomCollection } from "../public/js/editorial.js";
import { nextDining, diningQueue } from "../public/js/dining-booking.js";
import { renderResortGallery } from "../public/js/resort-gallery.js";
import { calendarMarkup } from "../public/js/desk-tools.js";

test("a six-person search leads with a matching room and a two-night subtotal", () => {
  const { rooms } = seedState();
  const room = rooms.find(r => r.type === "Company" && r.category === "Air-conditioned");
  const search = {arrival: today(), departure: shiftDate(today(),2), guests:6, category:room.category};
  const html = roomCollection({ rooms, search, checked:true, availableIds:rooms.map(r=>r.id) });
  assert.equal(html.match(/data-room-type="([^"]+)"/)[1], "Company");
  assert.ok(html.includes(money(room.rate*2) + " · 2 nights"));
  assert.equal(html.match(/stay-subtotal/g).length,1);
  assert.ok(html.indexOf("Other room types") < html.indexOf('data-room-type="Single"'));
});

test("itinerary skips cancelled requests and escapes restaurant replies", () => {
  const row = {id:"A",date:shiftDate(today(),1),time:"18:00",status:"Confirmed",guests:3,tables:[],response:"<test>",phone:"123"};
  assert.equal(nextDining([{...row,status:"Cancelled"}]),"");
  assert.match(nextDining([row]), /&lt;test&gt;/);
  const html = diningQueue([row,{...row,id:"B",status:"Pending"},{...row,id:"C",date:today()}]);
  assert.ok(html.indexOf("Needs review") < html.indexOf("Today’s service"));
  assert.ok(html.indexOf("Today’s service") < html.indexOf("Upcoming"));
  assert.equal(html.match(/data-action="dining-review"/g).length,3);
});

test("carousel defers both later pictures", () => {
  const html = renderResortGallery();
  assert.equal(html.match(/<img src=/g).length,1);
  assert.equal(html.match(/<img data-src=/g).length,2);
});

test("phone agenda follows arrival and departure boundaries", () => {
  const state = seedState();
  const stay = {roomId:state.rooms[0].id,guest:"Phone guest",status:"Confirmed",id:"Test",arrival:today(),departure:shiftDate(today(),1)};
  state.reservations=[stay];
  const agenda = day => calendarMarkup(state,day).split('class="card-heading"')[0];
  assert.match(agenda(today()),/Phone guest/);
  assert.doesNotMatch(agenda(stay.departure),/Phone guest/);
});
