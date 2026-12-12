import test from "node:test";
import assert from "node:assert/strict";
import { frontDeskGroups, cleaningQueue } from "../public/js/operations.js";
import { MAP_PLACES, renderMapPreview, renderResortMap } from "../public/js/resort-map.js";
const now = "2026-12-05";
const booking = (id, status, arrival, departure, roomId = "101") => ({ id, status, arrival, departure, roomId });

test("front desk separates today's arrivals from earlier arrivals still due", () => {
  const records = [booking("today", "Confirmed", now, "2026-12-07"), booking("earlier", "Pending deposit", "2026-12-04", "2026-12-06"), booking("future", "Confirmed", "2026-12-06", "2026-12-07")];
  const result = frontDeskGroups(records, now);
  assert.deepEqual(result.today.map(r => r.id), ["today"]);
  assert.deepEqual(result.arrivals.map(r => r.id), ["today", "earlier"]);
});
test("departures include overdue in-house stays while stayovers continue after today", () => {
  const records = [booking("due", "Checked in", "2026-12-03", now), booking("overdue", "Checked in", "2026-12-02", "2026-12-04"), booking("staying", "Checked in", now, "2026-12-06")];
  const result = frontDeskGroups(records, now);
  assert.deepEqual(result.departures.map(r => r.id), ["due", "overdue"]);
  assert.deepEqual(result.stayovers.map(r => r.id), ["staying"]);
});
test("closed and expired unarrived bookings never appear as active arrivals", () => {
  const records = ["Cancelled", "No-show", "Checked out"].map(status => booking(status, status, now, "2026-12-06"));
  records.push(booking("expired", "Confirmed", "2026-12-01", "2026-12-04"));
  assert.deepEqual(frontDeskGroups(records, now).arrivals, []);
});
test("cleaning queue puts the earliest confirmed arrival first and keeps unbooked rooms last", () => {
  const rooms = ["101", "102", "103"].map(id => ({ id, condition: "Housekeeping" }));
  const records = [booking("later", "Confirmed", "2026-12-07", "2026-12-08", "101"), booking("today", "Confirmed", now, "2026-12-06", "102")];
  const before = structuredClone({ rooms, records });
  assert.deepEqual(cleaningQueue(rooms, records, now).map(entry => entry.room.id), ["102", "101", "103"]);
  assert.deepEqual({ rooms, records }, before);
});
test("ready, maintenance, and occupied rooms are not cleaning tasks", () => {
  const rooms = [{ id: "101", condition: "Ready" }, { id: "102", condition: "Maintenance" }, { id: "103", condition: "Housekeeping" }];
  const records = [booking("occupied", "Checked in", now, "2026-12-06", "103")];
  assert.deepEqual(cleaningQueue(rooms, records, now), []);
});
test("cancelled and unpaid stays do not outrank confirmed arrivals in the cleaning queue", () => {
  const rooms = [{ id: "101", condition: "Housekeeping" }, { id: "102", condition: "Housekeeping" }];
  const records = [booking("unpaid", "Pending deposit", now, "2026-12-06", "101"), booking("cancelled", "Cancelled", now, "2026-12-06", "101"), booking("confirmed", "Confirmed", "2026-12-06", "2026-12-07", "102")];
  assert.equal(cleaningQueue(rooms, records, now)[0].room.id, "102");
});
test("illustrative map identifies all room wings and resort facilities without private records", () => {
  const html = renderResortMap();
  for (const label of ["101–102", "201–204", "301–303", "401–403", "Restaurant", "Pool", "Bar", "Reception", "Souvenir Shop"]) {
    assert.ok(html.includes(label), `${label} appears on the map`);
  }
  assert.equal((html.match(/data-action="map-place"/g) || []).length, MAP_PLACES.length);
  for (const place of MAP_PLACES) {
    assert.match(html, new RegExp(`data-id="${place.id}"[^>]*>${place.name}</button>`));
  }
  assert.doesNotMatch(html, /map-legend|tabindex="-1"/);
  assert.ok(html.includes("Illustrative layout, not to scale"));
  assert.equal(/guest@example|Checked in|occupied|emergency exit/i.test(html), false);
});

test("map room previews show the matching room and cooling illustration", () => {
  for (const [placeId, room] of [["single", "single"], ["double", "double"], ["family", "family"], ["group", "company"]]) {
    const place = MAP_PLACES.find(item => item.id === placeId);
    assert.ok(renderMapPreview(place).includes(`assets/room-views/${room}-ac.jpg`));
    const fan = renderResortMap(placeId, "Non air-conditioned");
    assert.ok(fan.includes(`assets/room-views/${room}-fan.jpg`));
    assert.match(fan, /data-id="Non air-conditioned" data-place="[^"]+" aria-pressed="true"/);
  }
});
