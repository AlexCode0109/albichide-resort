# Albichide Resort — v1.7.1

A website for a swimming pool resort, with botanical light/dark themes, separate guest and staff experiences, and a shared SQLite database. There are no demo accounts, fake reservations, or automatically recorded payments. The initial room catalogue contains 12 rooms; an admin should review their rates before accepting bookings.

**New to this project? Start with [START_HERE.md](START_HERE.md).**

Already running the previous version? Use [DESIGN_UPDATE.md](DESIGN_UPDATE.md) to apply the editorial redesign while keeping your accounts and database. Guests see all four room types with an air-conditioned preset, live availability, capacity explanations, and direct reservation actions. Reserving and accessing bills require an account.

Version 1.7.1 improves dropdown readability in both themes across guest and staff views. The opening slideshow and the resort map use updated pool and common-area pictures with guests and staff. The resort opens to public browsing after an enabled admin exists. See [docs/MOTION_AND_NAVIGATION.md](docs/MOTION_AND_NAVIGATION.md) for the interaction details.

## Run

Requires Node.js 24 or newer. No `npm install` is required.

```sh
npm start
```

Open http://localhost:3000. The first account on an empty database becomes **Admin**. Later public registrations become **Guest**. An admin creates employee and additional admin accounts through **Team & access**. The database transaction prevents simultaneous first registrations from both becoming admin.

## Permissions

| Feature                                                | Guest        | Employee     | Admin        |
| ------------------------------------------------------ | ------------ | ------------ | ------------ |
| Browse rooms and reserve                               | Own bookings | All bookings | All bookings |
| Submit payment reference                               | Own bookings | All bookings | All bookings |
| Read bills / print receipts                            | Own bookings | All bookings | All bookings |
| Cancel a booking before check-in                       | Own bookings | All bookings | All bookings |
| Verify deposits and record payments                    | No           | Yes          | Yes          |
| Check guests in / out                                  | No           | Yes          | Yes          |
| Add room charges and housekeeping updates              | No           | Yes          | Yes          |
| Change room prices / guest policies                    | No           | No           | Yes          |
| Financial reports, refunds, staff access, activity log | No           | No           | Yes          |

Permissions are checked by the server. Hiding a navigation item is not the security mechanism. Passwords use salted scrypt hashes, and sessions use expiring HTTP-only cookies. The database is never served as a public file.

## Reservation and billing rules

- Categories: air-conditioned and non air-conditioned.
- Room types: single (1), double/couple (2), family (3–5), and company/group (6–12). A larger room may be booked for fewer guests, but its room rate still applies.
- Family rooms use two double beds; a fifth guest needs an extra mattress or bed. Room capacity is never increased by ordering bedding.
- Bedding is priced per night: bedding set ₱150, mattress ₱250, extra bed ₱400. These initial configured prices are in `public/js/domain.js`.
- Deposit = **50% of all booked room nights plus bedding selected when reserving**. Later purchases and fees are added to the bill, without changing the original deposit.
- Unpaid reservations have **Pending deposit** status and hold the room until staff cancel or mark a no-show. There is no automatic hold expiry in this version.
- Guests submit GCash/bank transfer references; staff verify receipt of funds before approval. Employees can also record cash or card-terminal payments already received. This website does not initiate bank transfers or collect card numbers.
- Only confirmed, paid-deposit bookings within their stay dates can check in, and the room must be Ready.
- Room charges require an in-house guest. External sales require a unique sale ID to prevent duplicate charges.
- Double bookings and payments above the balance are rejected. The payment form reuses a request ID when retrying a submission, so a lost response does not record the same payment again.
- Check-out requires a zero balance and moves the room to Housekeeping. Staff must mark it Ready after cleaning.
- Overdue in-house guests continue blocking the room until actual check-out. Extra nights must be reviewed and charged manually; automatic stay extensions are not included.
- Cancellations/no-shows release the room. Payments remain for admin refund review. Refunds are recorded after the resort sends them through its payment channel.
- Room rates are locked on each reservation. Changing a room’s price affects future bookings. If a rate changes while a guest has a reservation form open, submission asks them to reopen the room and review its current price.
- Calendar rules use Philippine dates (`Asia/Manila`); hourly early/late check-in policies are not automatically enforced.

## Reports

Working: collections by date, recorded refunds, net collections, booked accommodation, CSV exports, printable bills, and payment receipts. CSV values are escaped to reduce spreadsheet-formula injection. Receipts acknowledge payments; these are not BIR registered tax invoices.

**SAP Crystal Reports is not integrated.** Printing and CSV export do not replace the Crystal Reports engine. If your teacher requires actual `.rpt` files, that integration requires a supported reporting runtime/service. See https://pages.community.sap.com/topics/crystal-reports/visual-studio.

## Teammate modules

The Bar, Restaurant, and Souvenir Shop navigation links work and open reserved module screens. Their stock management, point of sale screens, and sales logic are intentionally left for your teammates. See [docs/TEAM_INTEGRATION.md](docs/TEAM_INTEGRATION.md) for routes, source ownership, and the room-charge API.

## Files

| File                                             | Responsibility                                                        |
| ------------------------------------------------ | --------------------------------------------------------------------- |
| `public/index.html`                              | Website entry point                                                   |
| `public/editorial.css`, `public/js/editorial.js` | Editorial guest website, sticky booking bar, room details, and search |
| `public/botanical.css`, `public/motion.css`, `public/js/navigation.js` | Theme animations, reduced-motion overrides, active section and scrolling |
| `public/styles.css`                              | Layout and light theme                                                |
| `public/theme.css`, `public/js/theme.js`         | Dark theme and persistent, non-blocking toggle                        |
| `public/js/app.js`                               | Screens, routing, forms, and API requests                             |
| `public/js/booking.js`, `public/js/operations.js`, `public/js/resort-map.js` | Automatic room matching, front-desk/cleaning helpers, illustrative map |
| `public/js/domain.js`                            | Pricing and reservation / billing rules                               |
| `public/js/store.js`                             | Initial room catalogue; no user or booking records                    |
| `server.mjs`                                     | Authentication, permissions, API, transactions, audit, database       |
| `data/resort/resort.sqlite`                      | Created when running locally; ignored by Git                          |
| `tests/`                                         | Automated business-rule and API tests in isolated temporary databases |

## Checks

```sh
npm run verify-install
npm run check
npm test
```

The tests create their own temporary accounts and records. They do not populate your website database.

## Quality-of-life review

See [docs/FEATURE_REVIEW.md](docs/FEATURE_REVIEW.md) for the requested feature checklist, what is available now, and the next useful additions. The map is an illustrative layout; it is not a surveyed property plan or emergency route. Internal session keys, API request headers, reservation numbers, and database paths are retained for compatibility with earlier installations.

## Hosting and further work

Run a single Node server instance with a persistent volume on Railway, or on another Node host with persistent storage. Vercel’s frontend hosting alone cannot run this SQLite architecture durably. To use Vercel, migrate the data layer to a hosted database such as PostgreSQL and adapt the server to that platform.

See [docs/GITHUB_AND_HOSTING.md](docs/GITHUB_AND_HOSTING.md). Before operational use beyond the school project, finish email verification/account recovery, backup scheduling, reservation changes/room transfers, your resort’s cancellation and tax rules, and any online payment gateway or Crystal Reports integration your final specification requires.

Photographs are stored locally; sources and licenses are in [docs/PHOTO_CREDITS.md](docs/PHOTO_CREDITS.md). They illustrate room styles and do not represent photographs of a supplied real property.
