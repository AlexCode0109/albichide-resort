# Albichide v2.0.1 release verification

| Area | Verified |
| --- | --- |
| GitHub baseline | Image refresh based on v2.0.0 at da320be. |
| Archive and source | Package, browser entry point and server report the same version. Release manifest checks the SHA-256 hashes. The ZIP excludes accounts, database files, build caches and environment credentials. |
| Automated checks | 132 passing checks include password recovery for all account types, availability, capacity, pricing, permissions, deposit expiry, overlaps, stock deductions, sale reversals and receipts. |
| UI checks | Chromium with simulated touch and desktop input. Checked header positioning, account menus, experience photo destinations, sign-in feedback, reduced motion, room management and front desk links. |
| Coastal artwork | Responsive gallery, sign-in, venue cards, room photos and illustrated map checked in Chromium. All nine named locations and both cooling variants work on desktop and phone. |
| Production settings, local | Fresh owner setup rejects attempts without the setup code. Guests remain scoped to their own stays, and outlet/housekeeping accounts see their own tools. |
| Full stay, local | Guest booking, staff price preview, verified deposit, check-in, shop charge, sale retry/reversal, balance settlement, checkout and maintenance photo ran against SQLite. |
| Restart and restore, local | Booking, stock and room condition survived server restart and restoration into an unused data folder. Another restore refused to overwrite the folder. Restored accounts signed in again. |
| Guest browser | The sign-in screen exposes Show password and Forgot password. Reset forms validate password confirmation and return to sign-in. The carousel rotates on desktop and phone, resumes after a manual click, and respects reduced motion. Available room choices show their cooling category in both guest and reception booking. |
| Dining reservations | Guest sign-in handoff, request, restaurant staff confirmation, live status and cancellation verified on phone and desktop. API checks cover duplicate requests, overlapping assignments, permissions, expiry, and persistence after restart. |
| Staff browser | The workspace showed the new calendar, maintenance, outlet stock and sales links. Reports showed the date-filtered Collections & stays panel and the working report print preview. |

The added UI verification and restaurant integration limits are described in [UI refresh notes](UI_REFRESH.md). Railway redeploy, volume retention, and physical device or printer checks require access to the live deployment. Resend delivery requires a verified sender, provider key and deployed origin. The release uses manual payment verification and HTML/CSV/browser PDF reports.
