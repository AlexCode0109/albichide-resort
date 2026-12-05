export function seedState() {
  const rooms = [
    ["101", "Fern", "Single", "Air-conditioned", 1, 1800],
    ["102", "Jasmine", "Single", "Non air-conditioned", 1, 1100],
    ["201", "Azure", "Double / Couple", "Air-conditioned", 2, 2800],
    ["202", "Garden", "Double / Couple", "Air-conditioned", 2, 2800],
    ["203", "Breeze", "Double / Couple", "Non air-conditioned", 2, 1800],
    ["204", "Poolside", "Double / Couple", "Non air-conditioned", 2, 1800],
    ["301", "Palmera", "Family", "Air-conditioned", 5, 4500],
    ["302", "Willow", "Family", "Air-conditioned", 5, 4500],
    ["303", "Lily", "Family", "Non air-conditioned", 5, 3200],
    ["401", "Blue Horizon", "Company", "Air-conditioned", 12, 8500],
    ["402", "Garden House", "Company", "Non air-conditioned", 12, 6500],
    ["403", "Sunset House", "Company", "Air-conditioned", 12, 8500],
  ].map(([id, name, type, category, capacity, rate]) => ({
    id,
    name,
    type,
    category,
    capacity,
    rate,
    condition: "Ready",
  }));
  return {
    version: 1,
    rooms,
    reservations: [],
    paymentRequests: [],
    nextReservation: 1001,
    nextReceipt: 1,
    settings: {
      paymentInstructions:
        "Please contact reception for the resort’s confirmed payment instructions.",
      contact: "",
      cancellationPolicy:
        "Please contact reception to review cancellation and refund terms.",
    },
  };
}
