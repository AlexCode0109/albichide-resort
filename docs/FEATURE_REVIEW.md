# Quality-of-life feature review

This checklist distinguishes working features from follow-up ideas. A related screen does not mean the full workflow is implemented.

| Requested feature | Current status and decision |
| --- | --- |
| Drag-and-drop booking calendar | Follow-up. Useful for reception, but room moves and date changes need server overlap checks, updated pricing/deposits, an audit trail, and keyboard/touch alternatives. Those changes should be completed before adding drag-and-drop. |
| Quick arrivals/departures/stayovers | Added. Front desk has one-click views for today's arrivals, departures due including overdue guests, and in-house guests staying beyond today. |
| Pre-arrival digital check-in | Follow-up. Existing reservation notes can capture requests. ID uploads and waivers need private storage, controlled access, retention rules, and staff verification before check-in. |
| Folio splitting and room-charge routing | Partial. Bar, Restaurant, Souvenir shop, and reception charges can already be added to an in-house booking. Splitting a bill among guests is not implemented. It needs consistent payment allocation and refund handling. |
| Live room status | Partial. Ready, Housekeeping, and Maintenance are shared in SQLite. The server rejects check-in to an unready room. Screens refresh on tab return and roughly every 30 seconds when idle; this is not instant push sync or a Dirty/Cleaning/Inspected workflow. |
| Maintenance tickets with photos | Follow-up. Maintenance room flags already exist and block new availability. Photos, assignment, priority, and repair histories need a separate ticket workflow and private file storage. |
| Smart cleaning queue | Added in a limited, useful form. Rooms → Housekeeping orders rooms by the earliest confirmed arrival and excludes occupied rooms. Early-arrival times and VIP tags are not implemented. Staff mark Ready after cleaning and checking the room. |
| Returning-guest preferences | Partial. Notes are saved on each booking. They are not a persistent guest-preference profile and are not automatically carried to a return visit. Add such profiles only with clear guest control and restricted staff access. |
| Automated SMS/email/chat | Follow-up. An actual delivery provider, guest preferences, message templates, scheduling, and delivery/error handling are needed. No automatic messages are sent by this release. |
| Local guide and transport | Resort map added. Room wings and facilities are illustrated. Actual transport advice, public directions, Wi-Fi details, schedules, or nearby recommendations need verified resort information first. No fabricated address or local business information is shown. |
| Role permissions by department | Partial. Guest, Employee, and Admin permissions are enforced on the server. Employees currently share operational access; separate housekeeping and F&B roles require endpoint-level permissions, not merely hidden navigation. |
| Offline/low-signal operation | Follow-up. The server validates every booking and payment. Offline check-ins could conflict across devices; a safe design needs an explicit pending-action queue, reconciliation, and conflict review. This release requires a connection and does not silently claim an offline update succeeded. |
| Automatic backups | High-priority next step before real operation. SQLite persistence is present, but persistence alone is not a backup. Add scheduled consistent snapshots, retention, off-device storage, and a tested restore procedure. Current backup/update instructions require stopping the server and copying the complete data folder. |
| One-view shift summary | Already present. Overview shows occupied rooms, expected arrivals, departures due, payments collected today, and housekeeping/maintenance counts. Collections are displayed as money received, not accounting revenue. |
| Resort map | Added for guests and staff. Select a room wing or facility for a brief description. The layout is intentionally illustrative, not a surveyed map, accessible-route claim, or emergency evacuation plan. |

Recommended next priorities: automatic backup and restore; reservation changes/room transfers; granular departmental permissions; then communication and maintenance workflows. Keep these modules small and complete rather than adding buttons that cannot carry out the promised action.

Outlet inventory, menus, sales interfaces, and stock adjustments remain the groupmates' modules. The map only shows where those facilities sit in the illustrated layout.
