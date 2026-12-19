import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_SOUVENIRS } from "../public/js/souvenir-shop.js";
import { publicOutletMarkup } from "../public/js/resort-extras.js";
import { guestHeader, roomDetailsMarkup, ROOM_STYLES } from "../public/js/editorial.js";
import { createSouvenirOrder, updateSouvenirOrderStatus } from "../public/js/workflows.js";

test("the public navigation opens the souvenir catalogue without requiring a guest login", () => {
  assert.match(guestHeader({ themeButton: "" }), /data-action="browse-outlet" data-id="souvenir"[^>]*>Souvenir Shop/);
  const markup = publicOutletMarkup("souvenir", DEFAULT_SOUVENIRS.map(item => ({ ...item, available: true })));
  for (const product of DEFAULT_SOUVENIRS) {
    assert.ok(markup.includes(`src="${product.images[0]}" alt="${product.name}"`));
  }
  assert.match(markup, /More photos/);
  assert.doesNotMatch(markup, /Record sale|Add product/);
});

test("the four room albums show air-conditioned and fan-cooled views", () => {
  for (const style of ROOM_STYLES) {
    const gallery = roomDetailsMarkup(null, style);
    assert.ok(gallery.includes(`assets/${style.image}-wide.jpg`));
    assert.match(gallery, /Air-conditioned/);
    assert.match(gallery, /Fan-cooled/);
    assert.ok(gallery.includes(`assets/${style.image}.jpg`));
    assert.match(gallery, /Included in room rate/);
    assert.match(gallery, /Illustrative room photos/);
  }
});

test("souvenir reservations reduce stock, charge the room, and expose purchase status", () => {
  const state = {
    reservations: [{
      id: "STAY-1",
      userId: "guest-1",
      roomId: "101",
      status: "Checked in",
      charges: [],
      payments: [],
    }],
    outlets: {
      souvenir: {
        products: [{ id: "suv-tote", name: "Albichide Canvas Tote", price: 450, stock: 25, active: true, status: "Available", version: 0 }],
        sales: [],
        orders: [],
      },
    },
  };
  const order = createSouvenirOrder(state, { id: "guest-1" }, {
    requestId: "souvenir-order-1",
    reservationId: "STAY-1",
    mode: "Reserve",
    items: [{ productId: "suv-tote", quantity: 2 }],
  }, new Date("2026-12-07T10:00:00.000Z"));

  assert.equal(order.status, "Reserved");
  assert.equal(order.amount, 900);
  assert.equal(state.outlets.souvenir.products[0].stock, 23);
  assert.equal(state.reservations[0].charges.length, 1);
  assert.equal(state.reservations[0].charges[0].quantity, 2);
  assert.ok(order.reservedUntil.startsWith("2026-12-08T10:00"));

  const packed = updateSouvenirOrderStatus(state, order.id, "Packed");
  assert.equal(packed.status, "Packed");
});
