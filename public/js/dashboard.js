import { frontDeskGroups } from "./operations.js";
import { buildReport } from "./reports.js";
import { money, shiftDate } from "./domain.js";

export function overview(state, day, admin) {
  const groups = frontDeskGroups(state.reservations, day);
  const occupied = new Set(groups.inhouse.map(row => row.roomId));
  const rooms = state.rooms.map(room => ({
    ...room, status: occupied.has(room.id) ? "Occupied" : room.condition,
  }));
  const used = rooms.filter(room => room.status === "Occupied").length;
  const week = buildReport(state, shiftDate(day,-6), day);
  return {
    rooms, used, ready: rooms.filter(room => room.status === "Ready").length,
    occupancy: rooms.length ? Math.round(100 * used / rooms.length) : null,
    amount: week.totalsByDate.at(-1)[admin ? "net" : "payments"], week,
    lists: [groups.today, groups.departures, groups.stayovers],
  };
}

export function greeting(name, now = new Date()) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", {timeZone:"Asia/Manila",hour:"2-digit",hourCycle:"h23"}).format(now));
  const period = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
  return "Good " + period + ", " + name.trim().split(/\s+/)[0];
}

export function mountOverview(root, onSelect) {
  const tabs = [...root.querySelectorAll("[data-queue]")];
  for (const tab of tabs) {
    tab.onclick = () => {
      const index = Number(tab.dataset.queue);
      onSelect(index);
      tabs.forEach((button,i) => {
        button.setAttribute("aria-pressed",String(index === i));
        root.querySelector("#queue-"+i).hidden = i !== index;
      });
      tab.parentElement.style.setProperty("--selection", index);
    };
  }
  if (!root.classList.contains("page-arrival")) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  if (reduced.matches) return;
  const counters = [...root.querySelectorAll("[data-count]")].filter(el=>Number(el.dataset.count));
  if (!counters.length) return;
  const start = performance.now();
  function frame(now) {
    if (!root.isConnected) return;
    const t = reduced.matches ? 1 : Math.min(1, Math.max(0,(now-start)/450));
    for (const el of counters) {
      const value = Number(el.dataset.count)*(1-(1-t)**3);
      el.textContent = el.dataset.currency ? money(value) : String(Math.round(value));
    }
    if (t < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

export function arrivalTime(eta) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(eta)) return "";
  const [h, minutes] = eta.split(":");
  return `${Number(h)%12 || 12}:${minutes} ${Number(h)<12?"AM":"PM"}`;
}
