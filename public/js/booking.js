// Room matching is shared by guest and reception reservation forms.
export function matchBookingRoom(rooms, availableIds, { guests, category = "", type = "", selectedId = "" }, { autoMatch = false } = {}) {
  guests = Number(guests);
  if (!Number.isInteger(guests) || guests < 1 || guests > 12 || !Array.isArray(availableIds))
    return { rooms: [], selectedId: "", type, changedType: false };
  const suitable = rooms.filter(room => availableIds.includes(room.id) &&
    room.condition !== "Maintenance" && (!category || room.category === category) && room.capacity >= guests)
    .sort((a, b) => a.capacity - b.capacity || a.rate - b.rate || a.id.localeCompare(b.id, "en", { numeric: true }));
  const filtered = suitable.filter(room => !type || room.type === type);
  const current = suitable.find(room => room.id === selectedId && (!type || room.type === type));
  const chosen = current || filtered[0] || (autoMatch ? suitable[0] : null);
  const resolvedType = autoMatch && chosen ? chosen.type : type;
  return {
    rooms: suitable.filter(room => !resolvedType || room.type === resolvedType),
    selectedId: chosen?.id || "",
    type: resolvedType,
    changedType: !!chosen && !!type && resolvedType !== type,
  };
}

export function familyMattressRequired(room, guests) {
  return room?.type === "Family" && Number(guests) === 5;
}
