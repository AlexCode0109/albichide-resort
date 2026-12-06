import { today } from "./domain.js";

export function frontDeskGroups(reservations, now = today()) {
  const arrivals = reservations.filter(r => ["Confirmed", "Pending deposit"].includes(r.status) && r.arrival <= now && r.departure > now);
  const inhouse = reservations.filter(r => r.status === "Checked in");
  return {
    arrivals,
    inhouse,
    today: arrivals.filter(r => r.arrival === now),
    departures: inhouse.filter(r => r.departure <= now),
    stayovers: inhouse.filter(r => r.departure > now),
  };
}

export function cleaningQueue(rooms, reservations, now = today()) {
  return rooms.filter(room => ["Housekeeping", "Cleaning", "Inspection"].includes(room.condition) && !reservations.some(r => r.roomId === room.id && r.status === "Checked in"))
    .map(room => ({ room, nextArrival: reservations.filter(r => r.roomId === room.id && r.status === "Confirmed" && r.departure > now).map(r => r.arrival).sort()[0] || null }))
    .sort((a, b) => (a.nextArrival || "9999").localeCompare(b.nextArrival || "9999") || a.room.id.localeCompare(b.room.id, "en", { numeric: true }));
}
