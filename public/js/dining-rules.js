// Choices carried over from the restaurant team's reservation form.
export const DINING_TIMES = ["08:00", "11:30", "12:30", "15:00", "18:00", "19:30", "20:30"];
export const DINING_AREAS = ["Garden Pavilion", "Canopy Terrace", "Poolside Lounge", "Indoor Dining"];
export const MAX_DINING_PARTY = 20;
export const DINING_MINUTES = 90;

// The requested time belongs to the resort, wherever the guest signs in from.
export const diningStart = ({ date, time }) => Date.parse(`${date}T${time}:00+08:00`);

export function diningStatus(booking, now = Date.now()) {
  return booking.status === "Pending" && diningStart(booking) <= now ? "Expired" : booking.status;
}

export function diningTimeLabel(time) {
  const [hour, minute] = time.split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}
