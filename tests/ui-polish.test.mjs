import test from "node:test";
import assert from "node:assert/strict";
import { displayStayDate, guestHeader, renderResort, defaultStaySearch, roomCollection, roomDetailsMarkup } from "../public/js/editorial.js";
import { renderResortGallery } from "../public/js/resort-gallery.js";
import { diningPreview, sampleMenu, matchesDish } from "../public/js/dining-preview.js";
import { seedState } from "../public/js/store.js";

test("stay dates keep the intended calendar day across time zones", () => {
  assert.equal(displayStayDate("2026-12-06"), "6 Dec 2026");
  assert.equal(displayStayDate(""), "Choose date");
});

test("homepage uses labelled native inputs and an accessible mobile menu", () => {
  const markup = renderResort({
    rooms: seedState().rooms, search: defaultStaySearch(), themeButton: "",
  });
  for (const [id, name] of [["arrival", "arrival"], ["departure", "departure"]]) {
    assert.match(markup, new RegExp(`<label for="stay-${id}"`));
    assert.match(markup, new RegExp(`id="stay-${id}" name="${name}" type="date"`));
  }
  assert.match(guestHeader({ themeButton: "" }), /aria-controls="guest-links" aria-expanded="false"/);
});

test("resort slideshow opens on the grounds and exposes next and previous buttons", () => {
  const markup = renderResortGallery();
  assert.match(markup, /aria-label="Previous resort photo"/);
  assert.match(markup, /aria-label="Next resort photo"/);
  assert.equal((markup.match(/data-gallery-photo/g) || []).length, 3);
  assert.equal((markup.match(/aria-hidden="false"/g) || []).length, 1);
  assert.deepEqual([...markup.matchAll(/guest-slides\/(\w+)-portrait\.jpg/g)].map((match) => match[1]), ["resort", "reception", "pool"]);
  assert.equal((markup.match(/data-step=/g) || []).length, 2);
  assert.equal((markup.match(/<button /g) || []).length, 2);
  assert.match(markup, /data-gallery-caption aria-live="off"/);
});

test("restaurant sample has the contributed dishes and is labelled read-only", () => {
  assert.equal(sampleMenu.length, 12);
  assert.ok(sampleMenu.some(dish => dish.name === "Albichide Coastal Seafood Boodle" && dish.price === 2250));
  const markup = diningPreview();
  assert.match(markup, /Sample menu/);
  assert.equal((markup.match(/class="dish-card"/g) || []).length, 12);
  assert.equal((markup.match(/src="assets\/menu\//g) || []).length, 12);
  assert.match(guestHeader({ themeButton: "" }), /data-action="browse-outlet" data-id="restaurant"[^>]*>Restaurant/);
  assert.doesNotMatch(markup, /data-action="(sale|souvenir-add-cart|reserve-room)/);
});

test("sample menu filters can combine a category, search and serving size", () => {
  assert.deepEqual(sampleMenu.filter(dish => matchesDish(dish, { category: "Beverages", size: "1" })).map(dish => dish.name), ["Calamansi Lemongrass Cooler"]);
  assert.deepEqual(sampleMenu.filter(dish => matchesDish(dish, { search: "    SEAFOOD  ", size: 5 })).map(dish => dish.name), ["Albichide Coastal Seafood Boodle"]);
  assert.equal(sampleMenu.filter(dish => matchesDish(dish, { search: "zzzz" })).length, 0);
});

test("published restaurant dishes use live prices and availability", () => {
  const markup = diningPreview([{ name: "Crispy Calamari & Sea Salt Aioli", price: 520,
    category: "Starters", available: false, description: "Served with house aioli.", images: [] }]);
  assert.match(markup, /₱520/);
  assert.match(markup, /Unavailable/);
  assert.match(markup, /assets\/menu\/crispy-calamari.jpg/);
  assert.doesNotMatch(markup, /Sample menu|₱460/);
});

test("room comparison uses the selected cooling photo and only shows entered amenities", () => {
  const rooms = seedState().rooms;
  const search = defaultStaySearch();
  assert.match(roomCollection({ rooms, search }), /assets\/room-views\/single-ac.jpg/);
  assert.match(roomCollection({ rooms, search: { ...search, category: "Non air-conditioned" } }), /assets\/room-views\/single-fan.jpg/);
  const room = { ...rooms[1], amenities: { view: "Garden <courtyard>", toiletries: "Soap and shampoo" } };
  const details = roomDetailsMarkup(room);
  assert.match(details, /open bathroom doorway/);
  assert.match(details, /Garden &lt;courtyard&gt;/);
  assert.match(details, /Soap and shampoo/);
  assert.match(details, /<dt>Bathroom<\/dt><dd><span class="muted">Confirm with reception/);
  assert.doesNotMatch(details, /beach view/i);
});

test("each experience photo and its text open the same location", () => {
  const markup = renderResort({rooms:seedState().rooms, search:defaultStaySearch(), themeButton:""});
  const cards = [...markup.matchAll(/<article class="experience-card">([\s\S]*?)<\/article>/g)];
  assert.equal(cards.length,4);
  for (const [index, [,card]] of cards.entries()) {
    const id = ["pool","restaurant","bar","souvenir"][index];
    const action = index ? "browse-outlet" : "resort-map";
    assert.match(card,/class="experience-photo"[^>]*aria-label="Open [^"]+">?[^>]*>\s*<img/);
    assert.equal(card.split(`data-action="${action}" data-id="${id}"`).length,3);
  }
});

test("guest and staff shortcuts respect the account role", () => {
  const header = role => guestHeader({themeButton:"",user:{name:"Alex",role}});
  assert.match(header("Guest"),/data-action="dining-list"/);
  assert.doesNotMatch(header("Guest"),/#dashboard/);
  assert.match(header("Admin"),/#dashboard/);
  assert.doesNotMatch(header("Admin"),/data-action="dining-list"/);
  assert.doesNotMatch(guestHeader({themeButton:""}),/quick-menu/);
});

test("all coastal image sizes ship with the website", async () => {
  const { readFile } = await import("node:fs/promises");
  const asset = file => readFile(new URL("../public/assets/" + file, import.meta.url));
  const files = ["arrival.jpg", "arrival-mobile.jpg", "grounds.webp"];
  for (const slide of ["resort", "reception", "pool"]) {
    for (const variant of ["wide", "1280", "portrait"]) files.push(`guest-slides/${slide}-${variant}.jpg`);
  }
  const places = ["map-reception", "map-restaurant", "map-shop", "map-bar", "pool"];
  for (const room of ["single", "double", "family", "company"]) {
    places.push(`room-views/${room}-ac`, `room-views/${room}-fan`);
  }
  for (const name of places) {
    for (const size of ["", "-480", "-960"]) files.push(name + size + ".jpg");
  }
  for (const file of files) {
    const bytes = await asset(file);
    assert.ok(file.endsWith(".webp") ? bytes.toString("ascii", 8, 12) === "WEBP" : bytes.readUInt16BE(0) === 0xffd8, file);
  }
});

test("map destinations stay on the illustrated grounds and have distinct coordinates", async () => {
  const { MAP_PLACES, renderResortMap } = await import("../public/js/resort-map.js");
  assert.match(renderResortMap(), /src="assets\/grounds.webp"/);
  const points = new Set();
  for (const { x, y, name } of MAP_PLACES) {
    assert.ok(x > 0 && x < 100 && y > 0 && y < 100, name);
    points.add(x + "," + y);
  }
  assert.equal(points.size, MAP_PLACES.length);
});
