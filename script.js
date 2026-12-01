const $ = id => document.getElementById(id);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const pad = n => String(n).padStart(2, "0");
const now = new Date();
$("today").textContent = now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

const tn = localStorage.getItem("tname"); if (tn) $("today").textContent += " · " + tn;
let token = localStorage.getItem("token") || "";
let scanner = null, lastName = "", lastTime = 0, busy = false;
let present = [], roster = [], tab = "p";
const bdi = s => { const b = document.createElement("bdi"); b.textContent = s; return b; };
let confirmCode = null;
const api = p => fetch(SCRIPT_URL + "?" + new URLSearchParams(p)).then(r => r.json());

function show(text, type) { $("res").className = "msg " + type; $("res").textContent = text; }
const fmt12 = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ""); if (!m) return t || ""; const h = +m[1]; return ((h % 12) || 12) + ":" + m[2] + " " + (h < 12 ? "AM" : "PM"); };
function beep() {
  try {
    const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator();
    o.frequency.value = 880; o.connect(c.destination); o.start(); setTimeout(() => { o.stop(); c.close(); }, 120);
  } catch (e) {}
  if (navigator.vibrate) navigator.vibrate(80);
}

function extractCode(text) {
  const m = text.match(/entry\.473650946=(\d+)/) || text.match(/^\s*(\d{4,8})\s*$/);
  return m ? m[1] : null;
}

// ----- today's list (from the server, so it matches every teacher's scans) -----
async function loadData() {
  try {
    const [t, r] = await Promise.all([api({ action: "today", token }), api({ action: "list", token })]);
    if (t.status === "badtoken" || r.status === "badtoken") return logout();
    present = t.list || []; roster = r.children || [];
    const cur = $("fcls").value;
    $("fcls").innerHTML = ""; $("fcls").append(new Option("All classes", ""));
    [...new Set(roster.map(k => k.cls).filter(Boolean))].forEach(c => $("fcls").append(new Option(c, c)));
    $("fcls").value = cur; draw();
  } catch (e) { draw(); }
}
async function refreshToday() {
  try { const t = await api({ action: "today", token }); if (t.status === "ok") { present = t.list || []; draw(); } } catch (e) {}
}
function draw() {
  const q = $("fq").value.trim().toLowerCase(), c = $("fcls").value, box = $("plist");
  const codes = new Set(present.map(x => x.code));
  const match = k => (!c || k.cls === c) && (!q || String(k.name).toLowerCase().includes(q));
  const pl = present.filter(match).sort((a, b) => (a.time < b.time ? 1 : -1));
  const nl = roster.filter(k => !codes.has(k.code)).filter(match);
  $("tP").textContent = "✅ Present (" + pl.length + ")"; $("tU").textContent = "Not yet (" + nl.length + ")";
  $("tP").className = "sm" + (tab === "p" ? "" : " sec"); $("tU").className = "sm" + (tab === "u" ? "" : " sec");
  box.textContent = "";
  if (tab === "p") {
    if (!pl.length) return box.append(el("div", "empty", present.length ? "No match" : "Nobody yet"));
    pl.forEach(x => {
      const r = el("div", "row"), t = el("div", "", x.name);
      const m = el("div", "meta"); if (x.cls) m.append(bdi(x.cls), " · "); m.append("⏰ " + fmt12(x.time)); t.append(m);
      if (confirmCode === x.code) {
        const yes = el("button", "sm sec danger", "Remove"), no = el("button", "sm sec", "Keep"), g = el("div", "btns"); g.style.marginTop = "0";
        yes.onclick = () => undo(x, yes); no.onclick = () => { confirmCode = null; draw(); };
        g.append(yes, no); r.append(t, g);
      } else {
        const b = el("button", "sm sec danger", "Undo"); b.onclick = () => { confirmCode = x.code; draw(); };
        r.append(t, b);
      }
      box.append(r);
    });
  } else {
    if (!nl.length) return box.append(el("div", "empty", !roster.length ? "No students" : roster.some(k => !codes.has(k.code)) ? "No match" : "Everyone is here ✓"));
    nl.forEach(k => { const r = el("div", "row"), t = el("div", "", k.name); t.append(el("div", "meta", k.cls || "")); r.append(t); box.append(r); });
  }
}
async function undo(x, b) {
  b.disabled = true; confirmCode = null;
  try {
    const d = await api({ action: "unscan", token, code: x.code });
    if (d.status === "badtoken") return logout();
    if (d.status === "ok") { present = present.filter(p => p.code !== x.code); lastName = ""; show("Removed: " + x.name, "ok"); draw(); }
    else { b.disabled = false; show("Couldn't remove. Try again", "err"); refreshToday(); }
  } catch (e) { b.disabled = false; show("Check your internet and try again", "err"); }
  const v = document.querySelector("#reader video"); if (v && v.paused) v.play().catch(() => {});
}

async function onScan(text) {
  if (busy) return;
  if (SCRIPT_URL.includes("PASTE_YOUR")) return show("config.js has not been updated with the script link", "err");
  const code = extractCode(text);
  if (!code) return show("This is not a code", "err");
  if (code === lastName && Date.now() - lastTime < 4000) return;
  lastName = code; lastTime = Date.now(); busy = true;
  try {
    const r = await fetch(SCRIPT_URL + "?token=" + encodeURIComponent(token) + "&code=" + encodeURIComponent(code));
    const d = await r.json();
    const who = d.name ? d.name + (d.cls ? " – " + d.cls : "") : "";
    if (d.status === "ok") {
      beep(); show("✓ Recorded: " + who, "ok");
      if (!present.some(x => x.code === code)) present.push({ code, name: d.name, cls: d.cls || "", time: pad(new Date().getHours()) + ":" + pad(new Date().getMinutes()), by: tn || "" });
      draw(); refreshToday();
    }
    else if (d.status === "dup") show(who + " is already recorded today", "ok");
    else if (d.status === "unknown") show("Code not found in the list", "err");
    else if (d.status === "badtoken") { show("Session expired. Please sign in again", "err"); logout(); }
    else if (d.status === "notthursday") show("Attendance is only available on Thursdays", "err");
    else show("Something went wrong. Try again", "err");
  } catch (e) { show("Check your internet and try again", "err"); }
  busy = false;
}

async function startScanner() {
  loadData();
  scanner = new Html5Qrcode("reader");
  try { await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: 240 }, onScan); }
  catch (e) { show("Allow the browser to use the camera", "err"); }
}
function logout() { localStorage.removeItem("token"); location.href = "teacher.html"; }
$("tP").onclick = () => { tab = "p"; draw(); }; $("tU").onclick = () => { tab = "u"; draw(); };
$("fcls").onchange = draw; $("fq").oninput = draw;
$("out").onclick = async () => { try { if (scanner) await scanner.stop(); } catch (e) {} location.href = "teacher.html"; };
if (!token) location.href = "teacher.html"; else startScanner();
