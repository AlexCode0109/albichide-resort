# Connect your teammate’s outlet module

The shared navigation already has `#bar`, `#restaurant`, and `#souvenir`. The reserved screen renderer in `public/js/app.js` is `outletPlaceholder()`. It contains no stock management or point of sale implementation.

Give each teammate a separate module directory under `public/js/modules/` and a CSS file under `public/`. Replace only that route’s renderer in `app.js`; keep the sidebar, header, authentication, and theme controls shared. If a teammate chooses a separate HTML page instead, link to its actual file and load the same theme files there. Route names and module ownership should be agreed before merging.

The additional `public/editorial.css` file owns the editorial appearance. Guest pages use `public/js/editorial.js`; employee modules continue to use the shared staff shell in `app.js`. Leave the guest booking bar and public catalogue routes intact when connecting an outlet.

Use `var(--surface)`, `var(--surface-soft)`, `var(--text)`, `var(--navy)`, `var(--muted)`, and `var(--border)` for surfaces and text. The theme is stored in the browser, changes without page reload, and is available as `document.documentElement.dataset.theme`.

## Charge a sale to a room

1. Use `GET /api/state` while signed in as Employee or Admin.
2. Offer room charging only for reservations whose status is `Checked in`. Choose the reservation ID, not a room number from a text field.
3. Submit the sale to the authenticated endpoint below. Render any server rejection beside your form.
4. Use the same unique `saleId` when retrying a sale. The server rejects a duplicate sale across all bookings.

```js
const response = await fetch(`/api/reservations/${reservationId}/charge`, {
  method: "POST",
  credentials: "same-origin",
  headers: {
    "Content-Type": "application/json",
    "X-Requested-With": "AzureHaven",
  },
  body: JSON.stringify({
    description: "Lunch order",
    quantity: 2,
    unitPrice: 350,
    source: "Restaurant", // 'Bar' or 'Souvenir shop' for the other modules
    saleId: "restaurant-sale-unique-id",
  }),
});
const result = await response.json();
if (!response.ok) throw new Error(result.error);
```

Sale IDs must be strings of up to 120 characters. Surrounding whitespace is removed before duplicate checks. Unit prices must remain at least ₱0.01 after rounding to centavos.

The server verifies the employee role, guest check-in status, positive price, quantity, valid source, and unique sale ID. Guests cannot add their own room charges. The recorded charge appears in the guest bill and must be settled before check-out.

The endpoint currently accepts a description and price from an authorized employee. When implementing product inventory, add server-owned product IDs/prices and an atomic stock deduction together with the room charge. Do not rely on a guest browser’s claimed price or deduct inventory before the server confirms the sale. Stock deduction and cancellation/reversal of a sale are part of your teammate’s module work.

Use server endpoints for persistence. Do not create a second localStorage booking database or write directly to the SQLite file from the browser.
