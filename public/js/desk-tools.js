import { ADDONS, balance, CLOSED, money, nights, shiftDate, today } from "./domain.js";
import { OUTLETS, splitShares } from "./workflows.js";
import { escapeHtml as e } from "./resort-extras.js";
import { souvenirPhotos } from "./souvenir-shop.js";

export const formError = '<p class="form-error" role="alert" hidden></p>';
const action = (label, key, id = "") => `<button type="button" class="btn secondary" data-action="${key}" data-id="${e(id)}">${label}</button>`;
const options = (values, selected) => values.map(value => `<option ${value === selected ? "selected" : ""}>${e(value)}</option>`).join("");
const roomOptions = (rooms, current) => rooms.map(room =>
  `<option value="${e(room.id)}" ${room.id === current ? "selected" : ""}>${e(room.id)} · ${e(room.name)} · Up to ${room.capacity}</option>`).join("");

export function outletWorkspace(id, state) {
  const data = state.outlets?.[id] || { products: [], sales: [] };
  return `<section class="card">
    <div class="card-heading"><div><h3>${OUTLETS[id].name} catalogue</h3><p>Shared product prices and stock</p></div>${action("Add product", "outlet-product")}</div>
    ${data.products.length ? `<div class="table-scroll souvenir-table-scroll"><table class="souvenir-admin-table"><thead><tr><th>Product & photos</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead>
    <tbody>${data.products.map(item => {
      const photos = souvenirPhotos(item);
      const status = id === "bar" && !item.stock ? "Sold out" : item.status || (item.active && item.stock ? "Available" : "Unavailable");
      return `<tr><td><div class="souvenir-item-cell">${photos.length ? `<div class="staff-souvenir-gallery" data-souvenir-gallery="0">${photos.map((photo, index) =>
        `<img class="souvenir-item-image gallery-slide ${index ? "" : "active"}" src="${e(photo)}" alt="${e(item.name)}" width="220" height="180" loading="lazy" decoding="async">`).join("")}${photos.length > 1 ? `<div class="gallery-controls"><button type="button" data-action="souvenir-slide" data-souvenir-slide="-1" data-id="${e(item.id)}" aria-label="Previous photo">‹</button><span>More photos · ${photos.length}</span><button type="button" data-action="souvenir-slide" data-souvenir-slide="1" data-id="${e(item.id)}" aria-label="Next photo">›</button></div>` : ""}</div>` : ""}
        <span><strong>${e(item.name)}</strong><small>${item.active ? e(item.category || item.description) : "Hidden from guests"}</small></span></div></td>
        <td>${money(item.price)}</td><td><strong>${item.stock}</strong></td><td><span class="product-status ${status === "Available" ? "available" : "unavailable"}">${e(status)}</span></td><td><div class="outlet-actions">${action("Edit", "outlet-product", item.id)}
        ${item.active && item.stock && (id !== "bar" || status === "Available") ? action("Record sale", "outlet-sale", item.id) : ""}</div></td></tr>`;
    }).join("")}</tbody></table></div>` : '<p class="operation-empty">Add an item to start taking sales at this outlet.</p>'}
  </section>
  ${id === "souvenir" && data.orders?.length ? `<section class="card">
    <div class="card-heading"><div><h3>Souvenir purchases</h3><p>Reservations and room-charge orders</p></div></div>
    <div class="table-scroll"><table><thead><tr><th>Guest / stay</th><th>Items</th><th>Amount</th><th>Status</th><th>Update</th></tr></thead><tbody>
    ${data.orders.slice().reverse().map(order => {
      const closed = ["Collected", "Cancelled", "Expired"].includes(order.status);
      const statusChoices = order.status === "Pending"
        ? ["Pending", "Reserved", "Packed", "Collected", "Cancelled", "Expired"]
        : ["Reserved", "Packed", "Collected", "Cancelled", "Expired"];
      return `<tr><td>${e(order.reservationId)}<small>${e(order.mode)} · ${e(order.createdAt.slice(0, 10))}</small></td>
      <td>${order.items.map(item => `${e(item.name)} × ${item.quantity}`).join("<br>")}</td><td>${money(order.amount)}</td>
      <td><span class="product-status ${["Reserved", "Pending", "Packed"].includes(order.status) ? "available" : "unavailable"}">${e(order.status)}</span></td>
      <td><select class="souvenir-order-status" data-order-id="${e(order.id)}" data-current-status="${e(order.status)}" ${closed ? "disabled" : ""}>${statusChoices.map(st => `<option ${order.status === st ? "selected" : ""}>${st}</option>`).join("")}</select></td></tr>`;
    }).join("")}
    </tbody></table></div>
  </section>` : ""}
  <section class="card">
    <div class="card-heading"><div><h3>Recent sales</h3><p>Cash payments and charges to checked-in rooms</p></div></div>
    ${data.sales.length ? `<div class="table-scroll"><table><thead><tr><th>Product</th><th>Date</th><th>Amount</th><th>Payment</th><th>Status</th><th>Action</th></tr></thead>
    <tbody>${data.sales.slice(-30).reverse().map(sale => `<tr><td>${e(sale.name)} · ${sale.quantity}</td><td>${e(sale.date)}</td><td>${money(sale.amount)}</td><td>${e(sale.method)}<small>${e(sale.reservationId)}</small></td><td>${e(sale.status)}</td><td>${sale.status === "Recorded" ? action("Reverse", "outlet-reverse", sale.id) : e(sale.reason)}</td></tr>`).join("")}</tbody></table></div>` : '<p class="operation-empty">Recorded sales will appear here.</p>'}
  </section>`;
}

export function productForm(product) {
  return `<form id="outlet-product-form" data-id="${e(product?.id)}" data-version="${product?.version || 0}" class="workflow-form">
    ${formError}<label>Product name<input name="name" value="${e(product?.name)}" required maxlength="80"></label>
    <label>Description<textarea name="description" maxlength="220" rows="2">${e(product?.description)}</textarea></label>
    <div class="workflow-fields"><label>Category<input name="category" maxlength="80" value="${e(product?.category || "")}"></label>
      <label>Status<select name="status">${["Available", "Reserved", "Packed", "Unavailable"].map(status =>
        `<option ${ (product?.status || "Available") === status ? "selected" : ""}>${status}</option>`).join("")}</select></label></div>
    <div class="workflow-fields"><label>Unit price (PHP)<input type="number" min=".01" max="1000000" step=".01" name="price" value="${product?.price ?? ""}" required></label>
      <label>Stock count / restock quantity<input type="number" min="0" max="100000" step="1" name="stock" value="${product?.stock ?? 0}" required></label></div>
    <label>Photo paths or URLs<small>For multiple photos, enter one asset path or URL per line or separate with commas.</small><textarea name="imageUrls" maxlength="2000" rows="3">${e((product?.images || souvenirPhotos(product || {})).join("\n"))}</textarea></label>
    <label class="checkbox-line"><input type="checkbox" name="active" ${product?.active !== false ? "checked" : ""}> Show in the guest catalogue</label>
    <button type="submit" class="btn primary">Save product</button></form>`;
}

export function saleForm(product, state) {
  const stays = state.reservations.filter(stay => stay.status === "Checked in");
  return `<form id="outlet-sale-form" data-id="${e(product.id)}" data-price="${product.price}" class="workflow-form">
    ${formError}<p>${e(product.name)} · <strong>${money(product.price)}</strong> each</p>
    <label>Quantity<input type="number" name="quantity" value="1" min="1" max="${Math.min(product.stock, 100)}" step="1" required></label>
    <label>Payment method<select name="method"><option value="Cash">Cash received</option>${stays.length ? '<option>Room charge</option>' : ""}</select></label>
    <label>Room for a room charge<select name="reservationId"><option value="">Choose a room if charging to a stay</option>
    ${stays.map(stay => `<option value="${e(stay.id)}">${e(stay.roomId)} · ${e(stay.id)}</option>`).join("")}</select></label>
    <p class="muted">Record cash after receiving it. For room charges, verify the booking with the guest.</p>
    <button type="submit" class="btn primary">Record sale</button></form>`;
}
export function reverseForm(sale) {
  return `<form id="outlet-reverse-form" data-id="${e(sale.id)}" class="workflow-form">
    ${formError}<p>${e(sale.name)} · ${money(sale.amount)}</p><label>Reason<input name="reason" maxlength="200" required></label>
    ${sale.method === "Cash" ? '<label class="checkbox-line"><input type="checkbox" name="cashReturned" required> Cash was returned to the customer</label>' : ""}
    <button type="submit" class="btn primary">Reverse sale and restore stock</button></form>`;
}

export function amendForm(stay, rooms, target = {}) {
  const inHouse = stay.status === "Checked in";
  let arrival = target.arrival || stay.arrival, departure = stay.departure;
  if (target.arrival) departure = shiftDate(arrival, nights(stay.arrival, stay.departure));
  const addons = stay.addons || {};
  return `<form id="amend-form" class="workflow-form" data-id="${e(stay.id)}">
    ${formError}<label>Room<select name="roomId" required>${roomOptions(rooms.filter(room => room.capacity >= stay.guests), target.roomId || stay.roomId)}</select></label>
    <div class="workflow-fields"><label>Arrival<input type="date" name="arrival" value="${e(arrival)}" ${inHouse ? "readonly" : `min="${today()}"`} required></label>
      <label>Departure<input type="date" name="departure" value="${e(departure)}" required></label></div>
    <details class="booking-extras"><summary>Extra bedding (${ADDONS.reduce((n, a) => n + Number(addons[a.id] || 0), 0)} selected)</summary>
      <div class="addon-grid">${ADDONS.map(a => `<label>${e(a.name)}<small>${money(a.rate)} / night</small><select name="addon-${a.id}">${[0, 1, 2].map(n => `<option value="${n}" ${Number(addons[a.id] || 0) === n ? "selected" : ""}>${n || "None"}</option>`).join("")}</select></label>`).join("")}</div>
    </details>
    ${inHouse ? '<label class="checkbox-line"><input type="checkbox" name="useRoomRate"> Apply new room’s nightly rate when moving rooms (paid upgrade)</label>' : ""}
    <p class="muted">${inHouse ? "By default, in-house room moves keep the agreed nightly rate. A room move requires a ready destination." : "Moving to a different room uses its current nightly rate."}</p>
    <div class="amend-quote" data-amend-quote aria-live="polite"></div>
    <div class="outlet-actions"><button type="submit" class="btn secondary" value="preview">Preview changes</button><button type="submit" class="btn primary" value="save" disabled>Save changes</button></div></form>`;
}

export function groupForm(rooms) {
  return `<form id="group-form" class="workflow-form">${formError}
    <div class="workflow-fields"><label>Group contact name<input name="guest" maxlength="80" required></label><label>Phone<input name="phone" type="tel" maxlength="40" required></label>
    <label>Email<input name="email" type="email" maxlength="150"></label><label>Arrival<input name="arrival" type="date" value="${today()}" min="${today()}" required></label>
    <label>Departure<input name="departure" type="date" value="${shiftDate(today(), 1)}" required></label></div>
    <p class="muted">Choose two to six rooms. The system books the whole group together and creates a linked bill per room. A five-person Family room includes a paid mattress.</p>
    <div class="workflow-fields">${Array.from({ length: 6 }, (_, i) => `<label>Room ${i + 1}<select name="room${i}" data-group-room="${i}" ${i < 2 ? "required" : ""}><option value="">Choose room</option>${roomOptions(rooms.filter(room => room.condition !== "Maintenance"))}</select></label>
    <label>Guests for room ${i + 1}<input name="guests${i}" data-group-guests="${i}" type="number" min="1" max="12" value="1" required></label>`).join("")}</div>
    <div class="amend-quote" data-group-quote aria-live="polite">Choose two to six available rooms to see the combined stay total and 50% deposit.</div>
    <button type="submit" class="btn primary">Book group</button></form>`;
}

export function calendarMarkup(state, start) {
  const week = Array.from({ length: 7 }, (_, n) => shiftDate(start, n));
  const occupiedList = (room, day) => state.reservations.filter(r => r.roomId === room.id && !CLOSED.includes(r.status) &&
    day >= r.arrival && (day < r.departure || (r.status === "Checked in" && r.departure <= today())));
  return `<section class="card">
    <div class="day-agenda">
      <h3>Room agenda · ${start}</h3>
      <div class="outlet-actions">${[-1,0,1].map((offset,i) => action(["Previous","Today","Next"][i], "calendar-week", offset ? shiftDate(start,offset) : today())).join("")}</div>
      ${state.rooms.map(room => {
        const stays = occupiedList(room, start);
        const label = e(room.id + " · " + room.name);
        return stays.length ? stays.map(stay => `<button type="button" data-action="amend" data-id="${e(stay.id)}"><strong>${label}</strong>${e(stay.guest || stay.id)} · ${e(stay.status)}${stays.length > 1 ? " · Conflict" : ""}</button>`).join("")
          : `<p><strong>${label}</strong>${room.condition === "Maintenance" ? "Out of service" : "Open"}</p>`;
      }).join("")}
    </div>
    <div class="card-heading"><div><h3>Booking calendar</h3><p>Open a stay to edit, or drag an upcoming booking to a room and date.</p></div>
    <div class="outlet-actions">${action("Previous 7 days", "calendar-week", shiftDate(start, -7))}${action("Next 7 days", "calendar-week", shiftDate(start, 7))}</div></div>
    <div class="table-scroll"><table class="booking-calendar"><thead><tr><th>Room</th>${week.map(day => `<th>${day.slice(5)}</th>`).join("")}</tr></thead>
    <tbody>${state.rooms.map(room => `<tr><th scope="row">${e(room.id)} · ${e(room.name)}</th>${week.map(day => {
      const stays = occupiedList(room, day);
      const conflict = stays.length > 1;
      return `<td data-drop-room="${e(room.id)}" data-drop-date="${day}"${conflict ? ' class="calendar-conflict" title="Overdue stay overlaps an upcoming booking"' : ""}>${stays.length ?
        stays.map(stay => `<button class="btn table-btn" type="button" draggable="${["Confirmed","Pending deposit"].includes(stay.status)}" data-action="amend" data-id="${e(stay.id)}" aria-label="Edit ${e(stay.id)} for ${e(stay.guest)}">${e(stay.id)}</button>`).join(" ") :
        room.condition === "Maintenance" ? '<span class="muted">Out of service</span>' : '<span class="muted">Open</span>'}</td>`;
    }).join("")}</tr>`).join("")}</tbody></table></div></section>`;
}

export function splitForm(stay) {
  return `<form id="split-form" data-id="${e(stay.id)}" class="workflow-form">${formError}
    <p>Current balance <strong>${money(balance(stay))}</strong>. Split it evenly. Staff still record each received payment on the room bill.</p>
    <label>People<input name="people" type="number" min="2" max="12" required value="${stay.folioSplit?.shares.length || 2}"></label>
    <button type="submit" class="btn primary">Save split</button></form>`;
}
export function splitSummary(stay, staff) {
  const shares = splitShares(stay);
  if (!shares.length) return "";
  const allocatedDue = shares.filter(share => !share.paid).reduce((sum, share) => sum + share.amount, 0);
  return `<section class="notice compact"><div><p><strong>Bill shares</strong></p>
     <ul>${shares.map(item => `<li>Share ${item.number} · ${money(item.amount)} · ${item.paid ? "Paid" : "Due"}
     ${!item.paid && staff && stay.status === "Checked in" && item.amount <= balance(stay) ? action("Record this share", "pay-split-share", stay.id + ":" + item.number) : ""}</li>`).join("")}</ul>
     ${Math.abs(allocatedDue - balance(stay)) > 0.009 && !CLOSED.includes(stay.status) ? '<p>Other payments or charges changed the balance. Reception can split the remaining balance again.</p>' : ""}</div></section>`;
}

export function maintenanceMarkup(state) {
  const tickets = state.maintenance || [];
  return `<section class="card"><div class="card-heading"><div><h3>Maintenance tickets</h3><p>Priorities, assigned staff and progress</p></div>${action("Report issue", "maintenance-new")}</div>
    ${tickets.length ? `<div class="table-scroll"><table><thead><tr><th>Room and issue</th><th>Priority</th><th>Assigned to</th><th>Status</th><th>Action</th></tr></thead>
    <tbody>${[...tickets].reverse().map(ticket => `<tr><td><strong>${e(ticket.roomId)} · ${e(ticket.title)}</strong><small>${e(ticket.notes)}</small></td><td>${e(ticket.priority)}</td><td>${e(ticket.assignedTo) || "Unassigned"}</td><td>${e(ticket.status)}</td><td>${action("Open ticket", "maintenance-edit", ticket.id)}</td></tr>`).join("")}</tbody></table></div>` : '<p class="operation-empty">No maintenance issues have been reported.</p>'}</section>`;
}

export function maintenanceForm(rooms, ticket) {
  return `<form id="maintenance-form" data-id="${e(ticket?.id)}" class="workflow-form">${formError}
    ${ticket ? `<p><strong>${e(ticket.roomId)} · ${e(ticket.title)}</strong></p><p>${e(ticket.notes)}</p>${ticket.hasPhoto ? `<img class="maintenance-photo" src="/api/maintenance/${e(ticket.id)}/photo" alt="Photo of the reported issue">` : ""}<label>Status<select name="status">${options(["Open", "In progress", "Resolved"], ticket.status)}</select></label>` :
    `<label>Room<select name="roomId" required><option value="">Choose room</option>${roomOptions(rooms)}</select></label>
    <label>Issue<input name="title" maxlength="100" required></label><label>Priority<select name="priority">${options(["Routine", "Urgent"])}</select></label>
    <label>Details<textarea name="notes" rows="3" maxlength="400"></textarea></label><label>Photo (optional, JPEG or PNG under 1.2 MB)<input type="file" name="photoFile" accept="image/jpeg,image/png"></label><label class="checkbox-line"><input name="takeOutOfService" type="checkbox"> Take this room out of service</label>`}
    <label>Assigned staff<input name="assignedTo" maxlength="80" value="${e(ticket?.assignedTo)}"></label><button type="submit" class="btn primary">Save ticket</button></form>`;
}

export function preArrivalForm(stay) {
  return `<form id="pre-arrival-form" data-id="${e(stay.id)}" class="workflow-form">${formError}
    <p>Help reception prepare for your arrival. Staff will complete check-in at the resort.</p>
    <label>Estimated arrival time (Philippine time)<input name="eta" type="time" value="${e(stay.preArrival?.eta)}"></label>
    <label>Arrival notes<textarea name="notes" maxlength="350" rows="3">${e(stay.preArrival?.notes)}</textarea></label>
    <label class="checkbox-line"><input type="checkbox" name="confirmed" required> I’ve reviewed my arrival details.</label>
    <button type="submit" class="btn primary">Send arrival details</button></form>`;
}
