# Albichide v1.8.0 UI refresh verification

| Area | Verified |
| --- | --- |
| GitHub baseline | Based on GitHub main commit 25b1543 after the merged souvenir workflows. The ZIP and patch preserve product imagery, catalogue and outlet code. |
| Archive and source | Package, browser entry point and server report the same version. Release manifest checks the SHA-256 hashes. The ZIP excludes accounts, database files, build caches and environment credentials. |
| Automated checks | 105 passing checks include availability, capacity, pricing, permissions, deposit expiry, overlaps, group atomicity, stock deductions, sale reversals, receipts and folio splits. |
| Production settings, local | Fresh owner setup rejects attempts without the setup code. Guests remain scoped to their own stays, and outlet/housekeeping accounts see their own tools. |
| Full stay, local | Guest booking, pre-arrival, staff price preview, verified deposit, check-in, shop charge, sale retry/reversal, split payments, checkout and maintenance photo ran against SQLite. |
| Restart and restore, local | Booking, stock and room condition survived server restart and restoration into an unused data folder. Another restore refused to overwrite the folder. Restored accounts signed in again. |
| Guest browser | The Souvenir Shop link opened a public catalogue before sign-in. A Single room displayed both photos and inclusions. The 390px layout opened the shop and Family room details with no horizontal overflow. |
| Staff browser | The workspace showed the new calendar, maintenance, outlet stock and sales links. Reports showed the date-filtered Collections & stays panel and the working report print preview. |

The added UI verification and restaurant integration limits are described in [UI refresh notes](UI_REFRESH.md). Railway redeploy, volume retention, and physical device or printer checks require access to the live deployment. Resend delivery requires a verified sender, provider key and deployed origin. The release uses manual payment verification and HTML/CSV/browser PDF reports.
