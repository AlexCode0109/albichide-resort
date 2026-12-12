# UI refresh notes

## Design direction

The public pages pair Cormorant Garamond headings with Manrope controls, using deep forest green, warm sand surfaces and locally stored photography. The guest carousel opens on the resort grounds, then shows the lobby and pool. Photos rotate every eight seconds while the carousel is in view. Using the arrows or swiping stops rotation for the current visit to the page. Reduced motion uses manual navigation. Check-in, check-out and guest count stay together.

The guest account includes photo-led stay cards with the reservation status, dates, balance and next step. Sign-in and registration use the lobby photo and carry the room choice through authentication. The staff overview puts today's figures above the arrivals list and shift queue. Navigation groups operations, management and outlets according to each staff member's access. Small screens show reservation information in readable rows with the action next to the booking details.

## Scope and team boundaries

| Part | Changed |
| --- | --- |
| Homepage, room browsing, account access, guest stays and booking | Layout, wording, imagery, motion and clearer steps |
| Staff overview, reservations, reception, housekeeping, reports, settings and account navigation | Shared workspace, responsive forms and tables, clearer labels and controls |
| Restaurant | Read-only, clearly labelled preview from the 12 contributed dishes when there is no published catalogue. The live catalogue takes priority. |
| Bar | Existing route and workflow retained. Only the common navigation and brand styling change. |
| Souvenir shop | Existing catalogue, ordering, pricing, stock, images, staff tools and workflows retained. Only the common navigation and brand styling change. |
| Server and database | No schema, authorization, pricing, booking policy, payment or outlet business-logic changes. |

The restaurant prototype was provided as a single HTML file with inline styling, scripts and sample data. Its browser-local POS and demo login remain separate from the production SQLite workflow. The original attachment is unchanged. See [outlet integration](TEAM_INTEGRATION.md) before connecting the team's full restaurant module.

## Review and verification

- Base revision: `25b15433cdab4e85ae74c70732cfa2d265652790` on GitHub main.
- `npm run check`, `npm test` (107 passing tests) and `npm run verify-install`.
- Browser smoke tests with disposable SQLite databases and dummy accounts covered public navigation, photos, search, restaurant preview filters, souvenir catalogue, room selection, sign-in with resumed booking, guest folios, the administrator queue, staff permissions and mobile navigation.
- Visual review of six viewport widths from 320 to 1440 pixels covered public, guest and staff screens in light and dark themes and checked reduced motion. The tested routes had no document-level horizontal overflow. The booking calendar retains its horizontal scroll for multiple days.
- The existing photos are illustrative. Review the room and resort images, real contact details and actual menu prices before public deployment.
- The release does not contain live databases, credentials or test accounts. The current frontend requires the existing Node.js 24+ server. No new runtime dependency is required.

Figma required reconnection during this refresh, so the design was implemented and reviewed directly in the running website. Production hosting, physical-device testing and the full restaurant POS/folio integration remain outside this UI update.
