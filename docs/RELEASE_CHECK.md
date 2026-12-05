# Albichide v1.7.1 — release verification

The complete ZIP was extracted into a clean folder for syntax, automated, file-integrity, and startup checks. Browser review used disposable accounts and a separate database; final startup and public navigation were also checked from the extracted application. None of that review data or review tooling is in this download.

| Area | Verification |
| --- | --- |
| Version consistency | Browser entry point, scripts, server configuration, and package identify v1.7.1. Startup prints the project folder. |
| Archive | Every listed file has a SHA-256 hash; archive CRCs and paths are checked. No database, account credentials, environment secrets, or internal review tools are shipped. |
| Automated checks | 89 passing checks: first-admin race, role boundaries, guest record isolation, persistence, dates, availability, capacity, 50% deposit, charges, payments, refunds, and checkout. |
| Guest website | Compact top navigation, pool imagery, one search action, all four visible room types, automatic availability, AC/non-AC switching, direct reservation, own stays, bills, and receipts. |
| Staff workspace | Overview, reservations, front desk, rooms, housekeeping, billing, and all three outlet navigation links reviewed. |
| Admin workspace | Reports, team/access, activity log, and resort settings reviewed; employees do not receive these controls. |
| Full stay | API regression checks cover reservation, deposit verification, check-in, room charges, balance settlement, checkout, and housekeeping. Browser checks cover a saved Family reservation, account views, and employee/admin controls. |
| Dark mode | Light/dark switching preserves an open form and its entered notes. Both guest and staff themes reviewed. |
| Navigation and motion | Correct active underline after section clicks, browser Back, keyboard activation, and manual scrolling. Search values survive section links. Subtle button/photo effects and dialog entry reviewed; reduced-motion CSS and navigation branch inspected. |
| Form races and pricing | Rapidly replacing booking dialogs with delayed availability responses retains the current Family selection. Changed-rate submissions fail without creating a reservation. |
| New room matching | Single → Double → Family → Group changes, preserved comfort, manual no-match filters, mattress cost/reversal, and invalid guest counts checked. A five-guest Family booking was saved in browser review. |
| Staff shortcuts and map | Front-desk quick filters, room condition update, housekeeping filter, illustrative map interactions, centered search, and both portal transition directions reviewed. |
| v1.7.1 menus | Guest count, staff room type and payment menus checked in the cloud browser in light and dark mode. Option selection, Escape and a phone-width layout were verified. |
| v1.7.1 photos and layout | Updated pool and reception slides, five shared-space map previews, the 12-guest search result, equal room-card alignment, and phone-width fit were checked in the cloud browser. All four room files match the prior release. |
| v1.7.0 slideshow | Original pool, Double and reception photos load locally. Three dots, keyboard selection, autoplay, pause, both themes, and the 390px embed were checked in the cloud browser. The booking search still returns availability. |
| v1.6.1 hero | The pool photo fades toward the headline on desktop and from the top on phones. The welcome message slides in when entering the resort and stays steady during scrolling. Checked in both themes. |
| v1.6.0 changes | First-admin gate and post-setup public browsing, alabaster surfaces, photo fade at sign-in, room selector keyboard focus and transition, booking field padding, map previews, and phone-width fit. |
| Readability | Stronger light-theme supporting text, table headings, and status colors; key color pairs checked numerically. |
| Photos | One single bed for Single; one double bed for Double; two double beds for Family; several individual beds for the group-room illustration. Pool image and fonts are bundled locally. |
| Availability correction | Occupied rooms accept bookings after their scheduled departure. A room still occupied on its due date stays blocked until checkout. Displayed availability refreshes after a booking. |

## Scope and remaining work

- Bar, Restaurant, and Souvenir stock/POS screens are reserved for teammates. Navigation and the authenticated room-charge API are provided.
- Payment references and already-received payments are recorded and verified. No online money transfer or card collection is initiated.
- Printable bills, payment receipts, and CSV reports are implemented. The receipt preview was reviewed. Actual printer hardware and SAP Crystal Reports are not integrated or tested.
- This release is checked on a desktop cloud browser, a 390px embedded browser layout, and Node 24. No horizontal overflow was observed in the mobile page or booking dialog. A physical-phone and native-Windows check has not been performed here. An operating-system reduced-motion setting was not emulated; its CSS and JavaScript handling were inspected.
- GitHub publishing and hosting are not completed by this download. Follow the included guide; persistent SQLite hosting needs the server and database storage together.
- No unpaid-hold expiry, guest password recovery/email verification, automatic room transfer, or automatic stay extension is implemented. The README and real-life case guide describe these limits.

## Recognize this release

The guest hero reads **“Welcome to Albichide. Stay, swim, and unwind.”** The pool photo appears first with three dots below it. The startup terminal reads **Albichide v1.7.1**. Run `npm run verify-install` before editing to confirm that all bundled files match. Later source edits naturally change the recorded hashes and do not block normal startup.

## Room search scenario review

- A two-person search still shows Single and clearly offers an explicit one-person reservation.
- Reserving that Single fills its selected comfort category and charges its actual nightly rate.
- A sold-out AC Single remains visible and can offer the available non-AC Single.
- Large-group capacity, empty catalogue, all sold out, maintenance, invalid dates, and unverified availability are automated cases.
- Main search changes automatically recheck inventory, ignore stale responses, and move checkout forward when arrival passes the old checkout.
- Staff arrivals precede analytics; the marketing banner and duplicate public booking calls to action are removed.
