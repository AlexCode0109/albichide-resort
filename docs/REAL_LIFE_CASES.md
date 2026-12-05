# Real-life situations and current behavior

| Situation                                                | Current handling                                                                                                                   |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Two guests select the same room and dates                | The server transaction accepts one reservation and rejects the overlap.                                                            |
| No one has registered                                    | Owner setup appears. Exactly the first committed account becomes Admin.                                                            |
| Someone changes a registration request to claim Admin    | The server chooses the role; later public accounts are always Guests.                                                              |
| Guest has not paid a deposit                             | The booking holds the room as Pending deposit; staff must cancel stale holds.                                                      |
| Guest submits a payment reference                        | It waits for staff verification. It does not mark the booking paid by itself.                                                      |
| A payment reference is reused                            | Duplicate references are rejected.                                                                                                 |
| A recorded payment response is lost and the form retries | Its request ID returns the existing receipt rather than recording it again.                                                        |
| Guest arrives early or the room is dirty                 | Check-in is blocked outside the booked dates or until the room is Ready. Hourly check-in policies remain a reception decision.     |
| Five guests book a family room                           | An extra bed or mattress is required for the fifth guest.                                                                          |
| Guest wants more bedding                                 | Select it when reserving; later agreed bedding/fees can be entered as a front desk room charge.                                    |
| Bar/restaurant sale is charged twice                     | A unique sale ID blocks duplicate room charges.                                                                                    |
| Guest buys something after checking out                  | The room-charge API rejects the closed booking.                                                                                    |
| Guest wants to check out with an unpaid bill             | Staff must record the remaining payment first.                                                                                     |
| Guest checks out early                                   | The original accommodation amount remains; an automatic price reduction is not applied.                                            |
| Guest overstays                                          | The room remains blocked until actual check-out. Staff review extra nights and add agreed fees manually.                           |
| Booking is cancelled or guest does not arrive            | Inventory is released; funds remain on record for an admin refund decision. No-show can be marked only after the arrival day.      |
| Room needs maintenance but has upcoming bookings         | The server blocks maintenance status until staff resolve those bookings.                                                           |
| Admin changes room prices                                | Existing reservations retain their booked price.                                                                                   |
| Admin changes a rate while a guest is reserving          | The open form cannot submit its old quoted rate. The guest reopens the room to review the current price.                            |
| Guest quickly closes one room form and opens another     | Responses from the old form are ignored. The current form checks its own dates and selected room.                                  |
| Guest changes theme or uses a resort section link         | Appearance changes preserve entered form values; section navigation preserves the search.                                          |
| Employee leaves the team                                 | Admin disables the account; its sessions are revoked.                                                                              |
| Server restarts                                          | Accounts, sessions, reservations, and receipts survive in SQLite. Hosting must use a persistent volume.                            |
| Two users work at once                                   | Each write re-reads the database transactionally. Screens refresh on returning to the tab and every 30 seconds; forms remain open. |

Next-stage requirements to decide with your teacher: automatic unpaid-hold expiration, reservation changes and room transfers, group bookings across several rooms, stock deductions/refunds, email verification/recovery, online payment gateway, legal tax invoice configuration, and actual Crystal Reports integration.
