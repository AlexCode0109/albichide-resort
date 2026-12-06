const STORAGE_KEY = "albichide_souvenir_items_v1";

const DEFAULT_SOUVENIRS = [
  {
    id: "suv-tote",
    name: "Albichide Canvas Tote",
    category: "Apparel & Bags",
    price: 450,
    stock: 25,
    images: ["assets/souvenir-tote.jpg"],
    description: "Heavyweight natural canvas tote with resort wave print.",
  },
  {
    id: "suv-hat",
    name: "Woven Sun Hat",
    category: "Resort Wear",
    price: 380,
    stock: 18,
    images: ["assets/souvenir-hat.jpg"],
    description: "Lightweight wide-brim hat for pool and beach days.",
  },
  {
    id: "suv-mug",
    name: "Ceramic Retreat Mug",
    category: "Keepsakes",
    price: 290,
    stock: 30,
    images: ["assets/souvenir-mug.jpg"],
    description: "Matte stoneware mug inspired by Albichide mornings.",
  },
  {
    id: "suv-magnet",
    name: "Handcrafted Wood Magnet",
    category: "Keepsakes",
    price: 120,
    stock: 160,
    images: ["assets/souvenir-magnet (1).jpg", "assets/souvenir-magnet (2).jpg", "assets/souvenir-magnet (3).jpg", "assets/souvenir-magnet (4).jpg", "assets/souvenir-magnet (5).jpg", "assets/souvenir-magnet (6).jpg", "assets/souvenir-magnet (7).jpg", "assets/souvenir-magnet (8).jpg"],
    description: "Miniature wood magnet with resort logo and wave motif.",
  },
];

function loadItems() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (Array.isArray(saved) && saved.length) return saved;
  } catch {}
  return DEFAULT_SOUVENIRS.map((item) => ({ ...item }));
}

function saveItems(items) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

export function createSouvenirShop({ state, money, e, onCharge, onRefresh }) {
  let items = loadItems();
  let cart = {}; // { [itemId]: qty }
  let selectedCategory = "All";
  let searchText = "";
  let showAddForm = false;

  function activeStays() {
    return (state?.reservations || []).filter((r) => r.status === "Checked in");
  }

  function roomLabel(reservation) {
    const room = (state?.rooms || []).find((rm) => rm.id === reservation.roomId);
    return room ? `${room.name} (${room.id})` : `Room ${reservation.roomId}`;
  }

  function cartEntries() {
    return Object.entries(cart)
      .map(([id, qty]) => {
        const item = items.find((x) => x.id === id);
        if (!item || qty <= 0) return null;
        return { item, qty, subtotal: item.price * qty };
      })
      .filter(Boolean);
  }

  function setQty(itemId, nextQty) {
    const item = items.find((x) => x.id === itemId);
    if (!item) return;
    const clamped = Math.max(0, Math.min(Number(nextQty) || 0, item.stock));
    if (clamped === 0) delete cart[itemId];
    else cart[itemId] = clamped;
  }

  function render() {
    const categories = ["All", ...new Set(items.map((x) => x.category))];
    const filtered = items.filter((item) => {
      const matchesCat = selectedCategory === "All" || item.category === selectedCategory;
      const needle = searchText.trim().toLowerCase();
      const matchesQuery =
        !needle ||
        item.name.toLowerCase().includes(needle) ||
        item.category.toLowerCase().includes(needle) ||
        item.description.toLowerCase().includes(needle);
      return matchesCat && matchesQuery;
    });

    const stays = activeStays();
    const entries = cartEntries();
    const cartTotal = entries.reduce((sum, entry) => sum + entry.subtotal, 0);

    return `
      <div class="souvenir-layout" id="souvenir-shop-view">
        <div class="souvenir-catalog-col">
          <section class="card">
            <div class="card-heading">
              <div>
                <h3>Souvenir catalog</h3>
                <p class="muted">Select items and quantities to charge to an in-house guest’s room bill.</p>
              </div>
              <button type="button" class="btn secondary" data-souvenir-action="toggle-add">
                ${showAddForm ? "Close item form" : "+ Add item"}
              </button>
            </div>

            ${
              showAddForm
                ? `<form id="souvenir-add-form" class="form-grid" style="margin-bottom: 1rem;">
                    <label>Item name<input name="name" required maxlength="80" placeholder="e.g. Resort Postcard Set"></label>
                    <label>Category<input name="category" required maxlength="40" placeholder="e.g. Keepsakes"></label>
                    <label>Price (PHP)<input name="price" type="number" min="1" step="0.01" required placeholder="150"></label>
                    <label>Stock qty<input name="stock" type="number" min="0" step="1" required value="10"></label>
                    <label class="full-span">Description<input name="description" maxlength="160" placeholder="Short description of the souvenir"></label>
                    <div class="full-span">
                      <button type="submit" class="btn primary">Save souvenir item</button>
                    </div>
                  </form>`
                : ""
            }

            <div class="toolbar" style="gap: 0.75rem; flex-wrap: wrap; margin-bottom: 1rem;">
              <label class="search-field" style="flex: 1; min-width: 200px;">
                <input
                  type="search"
                  data-souvenir-search
                  value="${e(searchText)}"
                  placeholder="Search souvenirs…"
                  aria-label="Search souvenirs"
                >
              </label>
              <div class="filter-tabs" role="group" aria-label="Souvenir categories">
                ${categories
                  .map(
                    (cat) =>
                      `<button type="button" class="${cat === selectedCategory ? "active" : ""}" data-souvenir-action="category" data-category="${e(cat)}">${e(cat)}</button>`,
                  )
                  .join("")}
              </div>
            </div>

            ${
              filtered.length
                ? `<div class="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Item</th>
                          <th>Category</th>
                          <th>Price</th>
                          <th>Stock</th>
                          <th>Qty to charge</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${filtered
                          .map((item) => {
                            const qty = cart[item.id] || 0;
                            const outOfStock = item.stock <= 0;
                            const photos = Array.isArray(item.images) ? item.images.filter(Boolean) : [];
                            return `
                              <tr>
                                <td>
                                  <div class="souvenir-item-cell">
                                    ${photos[0] ? `<img class="souvenir-item-image" src="${e(photos[0])}" alt="${e(item.name)}" loading="lazy">` : ""}
                                    <div>
                                      <strong>${e(item.name)}</strong>
                                      ${item.description ? `<small>${e(item.description)}</small>` : ""}
                                    </div>
                                  </div>
                                </td>
                                <td><span class="subtle-tag">${e(item.category)}</span></td>
                                <td><strong>${money(item.price)}</strong></td>
                                <td>${outOfStock ? `<span class="pill red">Out of stock</span>` : `${item.stock} left`}</td>
                                <td>
                                  <div class="button-group">
                                    <button type="button" class="btn secondary table-btn" data-souvenir-action="dec" data-id="${e(item.id)}" ${qty <= 0 ? "disabled" : ""}>-</button>
                                    <span style="min-width: 2ch; text-align: center; display: inline-block;">${qty}</span>
                                    <button type="button" class="btn secondary table-btn" data-souvenir-action="inc" data-id="${e(item.id)}" ${outOfStock || qty >= item.stock ? "disabled" : ""}>+</button>
                                  </div>
                                </td>
                              </tr>
                            `;
                          })
                          .join("")}
                      </tbody>
                    </table>
                  </div>`
                : `<div class="empty"><strong>No matching souvenirs</strong><span>Try another search term or category.</span></div>`
            }
          </section>
        </div>

        <aside class="souvenir-charge-col">
          <section class="card">
            <div class="card-heading">
              <div>
                <h3>Charge to guest stay</h3>
                <p class="muted">Only currently checked-in guests can receive room charges.</p>
              </div>
            </div>

            <form id="souvenir-charge-form">
              <p class="form-error" role="alert" hidden></p>

              <label>
                Checked-in guest & room
                <select name="reservationId" ${stays.length ? "" : "disabled"} required>
                  ${
                    stays.length
                      ? stays
                          .map(
                            (r) =>
                              `<option value="${e(r.id)}">${e(r.guest)} · ${e(roomLabel(r))} (${e(r.id)})</option>`,
                          )
                          .join("")
                      : `<option value="">No checked-in guests right now</option>`
                  }
                </select>
              </label>

              <div class="bill-lines" style="margin: 1rem 0;">
                ${
                  entries.length
                    ? entries
                        .map(
                          ({ item, qty, subtotal }) => `
                            <div>
                              <span>${e(item.name)} <small>${qty} × ${money(item.price)}</small></span>
                              <strong>${money(subtotal)}</strong>
                            </div>
                          `,
                        )
                        .join("")
                    : `<p class="muted small-text">No items selected yet. Use + on the catalog to add souvenirs.</p>`
                }
                <div class="bill-total">
                  <span>Charge total</span>
                  <strong>${money(cartTotal)}</strong>
                </div>
              </div>

              <div class="button-group">
                <button
                  type="submit"
                  class="btn primary"
                  ${!stays.length || !entries.length ? "disabled" : ""}
                >
                  Post to room bill
                </button>
                ${
                  entries.length
                    ? `<button type="button" class="btn secondary" data-souvenir-action="clear-cart">Clear</button>`
                    : ""
                }
              </div>
            </form>
          </section>
        </aside>
      </div>
    `;
  }

  async function handleClick(event, rerender) {
    const btn = event.target.closest("[data-souvenir-action]");
    if (!btn) return false;

    const action = btn.dataset.souvenirAction;
    const id = btn.dataset.id;

    if (action === "toggle-add") {
      showAddForm = !showAddForm;
      rerender();
      return true;
    }
    if (action === "category") {
      selectedCategory = btn.dataset.category || "All";
      rerender();
      return true;
    }
    if (action === "inc") {
      setQty(id, (cart[id] || 0) + 1);
      rerender();
      return true;
    }
    if (action === "dec") {
      setQty(id, (cart[id] || 0) - 1);
      rerender();
      return true;
    }
    if (action === "clear-cart") {
      cart = {};
      rerender();
      return true;
    }
    return false;
  }

  function handleInput(event, rerender) {
    if (event.target.matches("[data-souvenir-search]")) {
      const start = event.target.selectionStart;
      searchText = event.target.value;
      rerender();
      const input = document.querySelector("[data-souvenir-search]");
      if (input) {
        input.focus();
        input.setSelectionRange(start, start);
      }
      return true;
    }
    return false;
  }

  async function handleSubmit(event, rerender) {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return false;

    if (form.id === "souvenir-add-form") {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const newItem = {
        id: `suv-${Date.now()}`,
        name: String(data.name || "").trim(),
        category: String(data.category || "General").trim() || "General",
        price: Number(data.price),
        stock: Math.max(0, parseInt(data.stock, 10) || 0),
        description: String(data.description || "").trim(),
        images: String(data.images || "").split(",").map((s) => s.trim()).filter(Boolean)
      };
      if (!newItem.name || !(newItem.price > 0)) return true;
      items = [newItem, ...items];
      saveItems(items);
      showAddForm = false;
      rerender();
      return true;
    }

    if (form.id === "souvenir-charge-form") {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const reservationId = data.reservationId;
      const entries = cartEntries();
      if (!reservationId || !entries.length) return true;

      for (const { item, qty } of entries) {
        await onCharge(reservationId, {
          description: `Souvenir: ${item.name}`,
          quantity: qty,
          unitPrice: item.price,
          source: "Souvenir shop",
        });
        item.stock = Math.max(0, item.stock - qty);
      }

      saveItems(items);
      cart = {};
      if (onRefresh) await onRefresh();
      rerender();
      return true;
    }

    return false;
  }

  return {
    render,
    handleClick,
    handleInput,
    handleSubmit,
  };
}