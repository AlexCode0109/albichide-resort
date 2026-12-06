import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SOUVENIRS } from "../public/js/souvenir-shop.js";
import { publicOutletMarkup } from "../public/js/resort-extras.js";
import { guestHeader, roomDetailsMarkup, ROOM_STYLES } from "../public/js/editorial.js";

test("the public navigation opens the souvenir catalogue without requiring a guest login", () => {
  assert.match(guestHeader({ themeButton: "" }), /data-action="browse-outlet" data-id="souvenir"[^>]*>Souvenir Shop/);
  const markup = publicOutletMarkup("souvenir", DEFAULT_SOUVENIRS.map(item => ({ ...item, available: true })));
  for (const product of DEFAULT_SOUVENIRS) {
    assert.ok(markup.includes(`src="${product.images[0]}" alt="${product.name}"`));
  }
  assert.match(markup, /More photos/);
  assert.doesNotMatch(markup, /Record sale|Add product/);
});

test("the four room albums retain the original image and add an illustrated width view", () => {
  for (const style of ROOM_STYLES) {
    const gallery = roomDetailsMarkup(null, style);
    assert.ok(gallery.includes(`assets/${style.image}-wide.jpg`));
    assert.ok(gallery.includes(`assets/${style.image}.jpg`));
    assert.match(gallery, /Included in room rate/);
    assert.match(gallery, /Illustrative room photos/);
  }
});
