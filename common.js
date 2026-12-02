const $ = id => document.getElementById(id);
function el(t, c, x) { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
const ICONS = { "رحلة": "🚌", "مؤتمر": "✝️", "نشاط": "🎉", "اجتماع": "📅", "Trip": "🚌", "Conference": "✝️", "Activity": "🎉", "Meeting": "📅" };
function metaLine(...parts) { const d = el("div", "meta"); parts.forEach(p => { if (typeof p === "string") d.append(p); else { const b = document.createElement("bdi"); b.textContent = p.t; d.append(b); } }); return d; }
const icon = t => ICONS[t] || "📌";
function fmtDate(s) { try { return new Date(s + "T00:00:00").toLocaleDateString("ar-EG-u-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric" }); } catch (e) { return s; } }
function chk() { if (SCRIPT_URL.includes("PASTE_YOUR")) throw new Error("config"); }
async function api(p) { chk(); return (await fetch(SCRIPT_URL + "?" + new URLSearchParams(p))).json(); }
async function post(b) { chk(); return (await fetch(SCRIPT_URL, { method: "POST", body: JSON.stringify(b) })).json(); }
function fmtTime(t) { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ""); if (!m) return t || "—"; const h = +m[1]; return ((h % 12) || 12) + ":" + m[2] + " " + (h < 12 ? "ص" : "م"); }
