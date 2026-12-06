# Guest and cashier views

Guests can browse **Souvenir Shop** from the public resort header without signing in. They can see product photos, prices and availability. Cashiers sign in to their assigned outlet for shared products, prices, exact stock, sales and reversals. A verified room charge appears in the guest's bill.

The three staff routes are `#bar`, `#restaurant` and `#souvenir`. They share the renderer in `public/js/desk-tools.js` and the workspace shell in `public/js/app.js`. Public catalogues are available at `GET /api/catalogue/:outlet`. Bianca's existing souvenir images and item descriptions are included. Add your group's real menu and stock through the staff product form or build outlet-specific views on these APIs.

## Record a sale

Use `GET /api/state` while signed in to populate the assigned outlet and checked-in room choices. Send the booking ID for room charges. Use a UUID per sale and keep it on a retry of the same sale.

```js
const response = await fetch("/api/outlets/restaurant/sales", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-Requested-With": "AzureHaven",
  },
  body: JSON.stringify({
    requestId,
    productId: selectedProduct.id,
    expectedPrice: selectedProduct.price,
    quantity: 2,
    method: "Room charge",
    reservationId,
  }),
});
const result = await response.json();
if (!response.ok) throw new Error(result.error);
```

Use `method: "Cash"` to record cash received at the counter. The server checks the current price, available stock, outlet access and in-house status. A room charge and its stock deduction commit together. Retry the same request ID after a lost response. `POST /api/outlets/:outlet/sales/:saleId/reverse` accepts a `reason`, plus `cashReturned: true` when reversing cash after returning it. A room-charge reversal requires an open bill and can’t leave an overpayment.

Use `POST /api/outlets/:outlet/products` with name, description, price, stock and active status. Include `productId` and the loaded `version` when editing. If the stock changed while the form was open, reload the product and review the current count before saving.

The front desk can still post a manual charge when required. Outlet sales should use the sales endpoint so the transaction is tracked in stock and reporting. The old per-browser souvenir stock is local to each browser. Compare physical stock with the seeded counts and update it in the cashier view before opening.
