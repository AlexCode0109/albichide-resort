import test from "node:test";
import assert from "node:assert/strict";
import { createSouvenirShop } from "../public/js/souvenir-shop.js";

test("the souvenir catalog renders an image for each default item", () => {
  globalThis.localStorage = {
    getItem: () => null,
    setItem: () => {},
  };

  const shop = createSouvenirShop({
    state: () => null,
    money: (amount) => `PHP ${amount}`,
    e: (value) => String(value ?? ""),
  });
  const markup = shop.render();

  assert.match(markup, /src="assets\/souvenir-tote\.jpg" alt="Albichide Canvas Tote"/);
  assert.match(markup, /src="assets\/souvenir-hat\.jpg" alt="Woven Sun Hat"/);
  assert.match(markup, /src="assets\/souvenir-mug\.jpg" alt="Ceramic Retreat Mug"/);
  assert.match(markup, /src="assets\/souvenir-magnet \(1\)\.jpg" alt="Handcrafted Wood Magnet"/);
});
