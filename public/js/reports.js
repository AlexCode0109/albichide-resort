import { money, nights, round, shiftDate } from "./domain.js";
import { escapeHtml as e } from "./resort-extras.js";
import { OUTLETS } from "./workflows.js";

export function reportRange(from, to) {
  const date = new Date(to + "T00:00:00Z");
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== to)
    throw Error("Choose a valid report end date.");
  const days = nights(from, shiftDate(to, 1));
  if (days > 366) throw Error("Choose a reporting period of up to 366 days.");
  return days;
}
export function buildReport(state, from, to) {
  const days = reportRange(from, to);
  const included = day => day >= from && day <= to;
  const payments = state.reservations.flatMap(stay => stay.payments.filter(item => included(item.date))
    .map(item => ({ ...item, bookingId: stay.id })));
  const refunds = state.reservations.flatMap(stay => (stay.refunds || []).filter(item => included(item.date))
    .map(item => ({ ...item, bookingId: stay.id })));
  const stays = state.reservations.filter(stay => included(stay.arrival) && !["Cancelled", "No-show", "Expired"].includes(stay.status));
  const cashSales = Object.keys(OUTLETS).flatMap(id => (state.outlets?.[id]?.sales || [])
    .filter(item => item.method === "Cash")
    .flatMap(sale => [
      ...(included(sale.date) ? [{ ...sale, outlet: OUTLETS[id].name, kind: "Sale" }] : []),
      ...(sale.status === "Reversed" && included(sale.reversedDate) ?
        [{ ...sale, outlet: OUTLETS[id].name, kind: "Reversal", date: sale.reversedDate, amount: -sale.amount }] : []),
    ]));
  const collected = round(payments.reduce((sum, item) => sum + item.amount, 0));
  const returned = round(refunds.reduce((sum, item) => sum + item.amount, 0));
  const booked = round(stays.reduce((sum, stay) => sum + stay.accommodation, 0));
  const outletTotals = Object.values(OUTLETS).map(({ name }) => ({
    name, net: round(cashSales.filter(sale => sale.outlet === name).reduce((sum, sale) => sum + sale.amount, 0)),
  }));
  const outletCash = round(outletTotals.reduce((sum, row) => sum + row.net, 0));

  const dayRows = Array.from({ length: days }, (_, index) => ({
    date: shiftDate(from, index), payments: 0, refunds: 0, outletCash: 0,
  }));
  const byDate = new Map(dayRows.map(row => [row.date, row]));
  for (const [items, field] of [[payments, "payments"], [refunds, "refunds"], [cashSales, "outletCash"]])
    for (const item of items) byDate.get(item.date)[field] = round(byDate.get(item.date)[field] + item.amount);
  const totalsByDate = dayRows.map(row => ({ ...row, net: round(row.payments - row.refunds + row.outletCash) }));
  const fromLabel = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(from));
  const toLabel = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(to));
  return { from, to, period: `${fromLabel} – ${toLabel}`, payments, refunds, stays, cashSales, collected, returned, booked,
    outletCash, outletTotals, totalsByDate, net: round(collected - returned + outletCash) };
}

export function reportAnalytics(data, { printable = false } = {}) {
  const peak = Math.max(1, ...data.totalsByDate.map(row => Math.abs(row.net)));
  const chartRows = data.totalsByDate.filter(row => row.net !== 0);
  const outletRows = data.outletTotals.map(row => `<tr><td>${e(row.name)}</td><td>${money(row.net)}</td></tr>`).join("");
  const entries = [
    ...data.payments.map(item => ({ date: item.date, source: item.bookingId, type: "Booking payment", amount: item.amount })),
    ...data.refunds.map(item => ({ date: item.date, source: item.bookingId, type: "Booking refund", amount: -item.amount })),
    ...data.cashSales.map(item => ({ date: item.date, source: item.outlet, type: item.kind, amount: item.amount })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const table = entries.length ? `<div class="table-scroll"><table><thead><tr><th>Date</th><th>Booking or outlet</th><th>Activity</th><th>Net amount</th></tr></thead><tbody>
    ${entries.map(row => `<tr><td>${e(row.date)}</td><td>${e(row.source)}</td><td>${e(row.type)}</td><td>${money(row.amount)}</td></tr>`).join("")}</tbody></table></div>` : '<p class="operation-empty">No collections or refunds in this period.</p>';
  return `<article class="resort-report${printable ? " report-print" : ""}">
    <div class="report-title"><p class="eyebrow">ALBICHIDE RESORT</p><h3>Collections &amp; stays</h3><p>${e(data.period)} · Philippine dates</p></div>
    <div class="report-summary"><div><span>Room-bill payments</span><strong>${money(data.collected)}</strong></div>
      <div><span>Room-bill refunds</span><strong>${money(data.returned)}</strong></div>
      <div><span>Net outlet cash</span><strong>${money(data.outletCash)}</strong></div>
      <div><span>Net collections</span><strong>${money(data.net)}</strong></div>
      <div><span>Booked room &amp; bedding</span><strong>${money(data.booked)}</strong></div>
      <div><span>Arrivals booked</span><strong>${data.stays.length}</strong></div></div>
    <section class="report-chart"><h4>Daily net collections</h4>
      ${chartRows.length ? `<ul>${chartRows.map(row => `<li><time datetime="${e(row.date)}">${e(row.date)}</time><span class="report-track" aria-hidden="true"><span class="${row.net < 0 ? "negative" : ""}" style="--bar:${(100 * Math.abs(row.net) / peak).toFixed(2)}%"></span></span><strong>${money(row.net)}</strong></li>`).join("")}</ul>`
      : '<p class="muted">No daily activity to chart.</p>'}</section>
    <section class="report-outlet"><h4>Counter sales by outlet</h4><table><thead><tr><th>Outlet</th><th>Net cash</th></tr></thead><tbody>${outletRows}</tbody></table></section>
    <section class="report-activity"><h4>Collection and refund detail</h4>${table}</section>
    <p class="muted report-note">Room charges appear in collections when the room bill is paid. Booked amounts are reported separately from collections.</p>
  </article>`;
}
