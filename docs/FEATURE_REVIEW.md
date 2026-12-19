# Feature review

| Area | Included in v1.9.0 | Live setup or remaining work |
| --- | --- | --- |
| Guest experience | Direct public souvenir navigation, room albums and inclusions, pool and facilities showcase, resort map, preference notes and pre-arrival details | Confirm actual rooms, inclusions, local directions, photos, and location in Settings |
| Front desk | Today filters, calendar with drag to preview, deposit deadline, stay changes, groups and bill splits | Rehearse with the rates, policies and room inventory used for the demonstration |
| Housekeeping | Cleaning and inspection, priority queue, periodic shared status refresh, photo tickets, progress and out-of-service control | Assign housekeeping accounts, verify readiness before returning a room to service |
| Table requests | Guests track table requests, while restaurant staff review and assign tables with overlap checks | Confirm the prototype service times and use the restaurant’s real table codes |
| Poolside Bar | Guest cart, cash or checked-in room billing, timed stock holds and pickup review | Check sample quantities, prices and service procedures |
| Outlet staff | Separate department permissions, products and stock, cash/room sales and reversals | Publish the restaurant menu and verify the bar and shop stock |
| Accounts and emails | Restricted first owner setup, verification, reset, booking emails and next-day reminders | Set up a verified Resend sender, test real delivery and keep the service awake for scheduled reminders |
| Reports | Date-filtered charts, payments and refunds, room and outlet cash totals, CSV, printable reports and receipts | Confirm whether the instructor accepts browser PDF or specifically requires Crystal Reports |
| Hosting | SQLite, active-DB snapshots, administrator download and a locally tested restore command | Verify the Railway volume, download a backup off the service, and test booking and login after redeploy |
| Payments | GCash and bank reference verification, plus manual recording of money received | Choose a supported payment provider only if automatic online collection is required |

A connection to the shared server is required to record operational changes. For a temporary internet outage, confirm an uncertain transaction after reconnecting before retrying. Do not take duplicate payments. Independent offline writes across devices would require conflict handling for rooms, payments and stock.
