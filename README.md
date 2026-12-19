# Albichide Resort v1.8.8 · UI refresh

Albichide manages a pool resort with a public website, a guest account area, and a staff workspace. Four room types, a shared SQLite database, and light and dark themes ship with the project. The initial room catalogue has 12 rooms. Review their prices before accepting bookings.

Start with [START_HERE.md](START_HERE.md). See the [UI refresh notes](docs/UI_REFRESH.md) for the design changes and team integration boundaries. Node.js 24 or newer is required. There are no npm dependencies to install.

```sh
npm start
```

Open http://localhost:3000. On a fresh local database, the first account becomes the administrator. The public catalogue opens after setup. A fresh production database requires `OWNER_SETUP_CODE` before the administrator can register. Later public registrations create guest accounts.

## Who can do what

| Account | Access |
| --- | --- |
| Visitor | Rooms and their photos, illustrative resort map, pool and dining, and the Souvenir Shop catalogue |
| Guest | Own bookings, payment references, bills and receipts, arrival details and preferences |
| Front desk | Reservations and group bookings, calendar, deposits, room moves, check-in, split bills and checkout |
| Housekeeping | Room readiness and cleaning priority, maintenance tickets and their photos |
| Outlet cashier | Assigned outlet's products, shared stock, cash sales and verified room charges |
| General employee | Front desk, housekeeping and all three outlets |
| Administrator | All operations, reports, refunds, staff access, resort settings, audit and backups |

The API enforces departmental permissions. The app uses salted password hashes and expiring HTTP-only session cookies. Team & access creates staff accounts.

## Dining reservations

The [Poolside Bar](docs/TEAM_INTEGRATION.md#poolside-bar) includes the bar team’s 12 drinks, cart, live stock and cashier pickup queue.

Guests can request a table and follow its status in **My table bookings**. Restaurant staff review requests and assign tables in the workspace. See [outlet integration](docs/TEAM_INTEGRATION.md#table-requests) for the full workflow.

## Stays and payments

- Choose air-conditioned or non air-conditioned. Single fits one, Double fits two, Family fits up to five, and Group fits up to twelve. A fifth Family guest requires additional bedding. The booking form shows any added cost.
- The reservation deposit is **50% of room nights plus bedding booked with the stay**. An unpaid hold expires after 24 hours. A verified partial payment or an outstanding reference under review keeps the room held.
- Guests submit GCash or bank-transfer references. Staff verify funds received and can record cash or card-terminal payments. The website does not collect card details or initiate payment transfers.
- Staff can preview a new room, dates, price and balance before saving changes. The server rechecks availability on save. An in-house move uses the agreed nightly rate and needs a ready destination.
- Staff can book two to six rooms together, each with its own bill. An outstanding in-house bill can be split evenly, including centavo rounding and separate payment receipts.
- Check-in requires a confirmed booking, the deposit, a valid stay date and a ready room. Checkout requires a zero balance and sends the room to housekeeping.
- Outlet cash sales and room charges deduct shared stock. Eligible reversals restore stock and remove their linked room charge or record a cash reversal.
- Before arrival, guests can confirm their details, save an estimated arrival time and leave a note. Reception completes check-in in person.
- Stay dates and reports use Philippine time.

## Reports and receipts

Open **Reports** to set a date range, see collections and refunds, export CSV, or open a branded print preview. Use the browser's **Save as PDF** option for a PDF copy. Room charges count when paid, and cash sales at the outlets are listed separately. Booked accommodation and collected funds are separate totals.

The built-in HTML reports work with the existing Node and SQLite app. [pdfmake](https://pdfmake.github.io/docs/) can generate direct PDF downloads if needed later. [Metabase](https://www.metabase.com/docs/latest/dashboards/introduction) is an option for a separately hosted analytics dashboard. If the rubric specifies SAP Crystal Reports, it will still require an approved `.rpt` integration. Receipts in Albichide are payment acknowledgments.

## Deploy, recover and collaborate

- [GitHub and Railway setup](docs/GITHUB_AND_HOSTING.md) covers Git branches and pull requests, deployment, persistent storage and restoring backups.
- [Outlet integration](docs/TEAM_INTEGRATION.md) covers the guest and cashier views and the shared sales API. Souvenir products and photos from PR #1 are included. Check the starting bar stock and publish the restaurant menu.
- [Feature review](docs/FEATURE_REVIEW.md) shows what shipped and what needs live setup.
- [Photo credits](docs/PHOTO_CREDITS.md) lists the illustrative room and resort imagery. Enter the resort's actual address and directions in Resort settings.
- Optional Resend configuration enables verification, password recovery, booking emails and next-day reminders. It uses the deployment's HTTPS origin and a verified sender.

```sh
npm run verify-install
npm run check
npm test
```

Tests run with disposable databases and accounts. Run the file-integrity check on the downloaded release before making changes.
