# Guest and cashier views

Guests can browse **Souvenir Shop** from the public resort header without signing in. They can see product photos, prices and availability. Cashiers sign in to their assigned outlet for shared products, prices, exact stock, sales and reversals. A verified room charge appears in the guest's bill.

The three staff routes are `#bar`, `#restaurant` and `#souvenir`. They share the renderer in `public/js/desk-tools.js` and the workspace shell in `public/js/app.js`. Public catalogues are available at `GET /api/catalogue/:outlet`. Bianca's existing souvenir images and item descriptions are included. Add your group's real menu and stock through the staff product form or build outlet-specific views on these APIs.

## Restaurant contribution

The restaurant team's supplied `resort.html` contains markup, styling, JavaScript, sample dishes, a demonstration staff PIN and browser-local data. The source file remains unchanged. Its standalone login and local storage are kept separate from the live resort accounts, reservations and folios.

The guest restaurant action displays the live shared catalogue when it has published products. While that catalogue is empty, `public/js/dining-preview.js` shows the 12 sample dishes from the supplied file with search, categories and serving-size filters. This read-only menu is explicitly labelled as a sample. It creates no orders, stock changes or room charges.

The restaurant team owns its POS, reservation decisions and menu management. Confirm the menu, prices and stock with that team before publishing products. The shared API below remains the path for real sales and room charges.

### Table requests

Guests sign in and choose **Restaurant → Reserve a table**. The form uses the team's dining areas and seven service times in Philippine time. A guest can request up to 20 seats and optionally reference their own checked-in room. Requests appear in **My table bookings**. Pending requests expire at the requested time, and guests can cancel before service.

Restaurant staff open **Restaurant → Table reservations** to confirm or decline. Confirming requires the actual table code or comma-separated codes for a group. Staff verify the seating capacity before confirming. Each assigned table has a 90-minute reservation window, and the app blocks overlapping assignments. Staff can mark a party seated, complete its seating, cancel, or record a no-show. They can leave a short message for the guest.

Dining records use the resort database and are included in SQLite backups. Restaurant, General and Admin accounts can see the staff queue. Guests see their own bookings. A table request has no charge and allows guests to visit without a room reservation.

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

## Poolside Bar

The bar team supplied the Coastline HTML, CSS, JavaScript, PHP endpoints and ResortBarDB SQL script. The 12 drink records and their ordering, descriptions, prices and initial stock are in `bar-menu.json`. Premium Lager starts at zero. Images are local illustrations. Search, category filtering, price and name sorting, quantities and age confirmation are adapted in `public/js/bar.js` and `public/bar.css`. Keep credentials and PHP connection tests out of the public directory.

The Node server uses the existing SQLite transaction and sales system. There is no second service. On first use the catalogue skips matching existing names or IDs. Edit products in Workspace → Bar after setup. This imports the sample menu only, without copying any external SQL Server orders or account data.

- Visitors may browse. A guest may hold one pickup at a time. The order endpoint reserves stock for 30 minutes. Available quantities exclude holds. Expiration is evaluated when loading bar data.
- Guests can cancel their own pending pickup. Bar staff can cancel or complete it. Verify the customer's reference and age when required. Only the Mocktails and Non-Alcoholic categories skip ID confirmation.
- Cash or room charges are recorded at collection, once per drink line. Use Review pickup for online orders. Record sale is for counter purchases. If the room has checked out, cancel and take a new cash sale. If prices change, cancel and request confirmation of a new order.
- The public menu uses GET /api/catalogue/bar. Guests submit POST /api/outlets/bar/orders. Status changes use POST /api/outlets/bar/orders/{id}. Stock, user ownership, prices and booking status are validated on the server.
