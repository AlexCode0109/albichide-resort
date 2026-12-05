import test from "node:test";
import assert from "node:assert/strict";
import { matchBookingRoom, familyMattressRequired } from "../public/js/booking.js";
import { seedState } from "../public/js/store.js";
import { quote, today, shiftDate } from "../public/js/domain.js";
import { renderResort } from "../public/js/editorial.js";

const rooms = () => seedState().rooms;
const criteria = (overrides = {}) => ({ guests: 1, category: "Air-conditioned", type: "Single", selectedId: "101", ...overrides });
const choose = (input, inventory = rooms(), ids = inventory.map(r => r.id), options = { autoMatch: true }) => matchBookingRoom(inventory, ids, criteria(input), options);

test("increasing a Single reservation to two guests selects a Double room", () => {
  const result = choose({ guests: 2 });
  assert.equal(result.type, "Double / Couple");
  assert.equal(result.selectedId, "201");
  assert.equal(result.changedType, true);
  assert.ok(result.rooms.every(r => r.capacity >= 2 && r.category === "Air-conditioned"));
});
test("guest counts three through five move to a Family room", () => {
  for (const guests of [3, 4, 5]) {
    const result = choose({ guests });
    assert.equal(result.type, "Family");
    assert.equal(result.selectedId, "301");
  }
});
test("guest counts six through twelve move to a group room", () => {
  for (const guests of [6, 8, 12]) assert.equal(choose({ guests }).type, "Company");
});
test("a room that still fits stays selected, including on guest-count decreases", () => {
  for (const guests of [1, 2, 5]) {
    const result = choose({ guests, type: "Family", selectedId: "302" });
    assert.equal(result.selectedId, "302");
    assert.equal(result.changedType, false);
  }
});
test("automatic matching preserves non-air-conditioned comfort", () => {
  const result = choose({ guests: 6, category: "Non air-conditioned", selectedId: "102" });
  assert.equal(result.type, "Company");
  assert.equal(result.selectedId, "402");
});
test("sold-out preferred type can fall back to a larger available room", () => {
  const result = choose({ guests: 2 }, rooms(), ["301", "401"]);
  assert.equal(result.selectedId, "301");
  assert.equal(result.type, "Family");
});
test("maintenance inventory is never automatically selected", () => {
  const inventory = rooms();
  inventory.find(r => r.id === "201").condition = "Maintenance";
  assert.equal(choose({ guests: 2 }, inventory).selectedId, "202");
});
test("no suitable selected-category room leaves a blank choice without changing comfort", () => {
  const result = choose({ guests: 6 }, rooms(), ["101", "201", "402"]);
  assert.equal(result.selectedId, "");
  assert.deepEqual(result.rooms, []);
  assert.equal(result.changedType, false);
});
test("an explicitly chosen room-type filter remains blank when it cannot fit the group", () => {
  const result = choose({ guests: 6 }, rooms(), rooms().map(r => r.id), { autoMatch: false });
  assert.equal(result.selectedId, "");
  assert.equal(result.type, "Single");
  assert.deepEqual(result.rooms, []);
});
test("all-types and all-comfort filters support automatic fitting", () => {
  const result = choose({ guests: 2, type: "", category: "", selectedId: "" });
  assert.equal(result.selectedId, "203");
  assert.equal(result.type, "Double / Couple");
});
test("invalid guest counts and unverified availability never invent a matching room", () => {
  for (const guests of [0, 13, 1.5, NaN, ""]) assert.equal(choose({ guests }).selectedId, "");
  assert.equal(choose({ guests: 2 }, rooms(), null).selectedId, "");
  assert.equal(choose({ guests: 2 }, rooms(), []).selectedId, "");
});
test("matching is stable when catalogue order changes and does not mutate inventory", () => {
  const inventory = rooms().reverse(), before = structuredClone(inventory);
  assert.equal(choose({ guests: 2 }, inventory).selectedId, "201");
  assert.deepEqual(inventory, before);
});
test("the new room and fifth-guest mattress produce the correct visible cost", () => {
  const inventory = rooms(), result = choose({ guests: 5 }, inventory);
  const selected = inventory.find(r => r.id === result.selectedId);
  assert.equal(familyMattressRequired(selected, 5), true);
  const cost = quote(selected, today(), shiftDate(today(), 2), { mattress: 1 });
  assert.equal(cost.accommodation, 9500);
  assert.equal(cost.deposit, 4750);
  assert.equal(familyMattressRequired(selected, 4), false);
  assert.equal(familyMattressRequired(inventory.find(r => r.id === "401"), 5), false);
});
test("guest pages show Albichide branding and welcoming copy", () => {
  const html = renderResort({ rooms: rooms(), search: { arrival: today(), departure: shiftDate(today(), 1), guests: 1 }, themeButton: "" });
  assert.ok(html.includes("ALBICHIDE"));
  assert.ok(html.includes("Welcome to Albichide."));
  assert.equal(/Azure Haven|AZURE HAVEN|azure haven/.test(html), false);
});
