const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, "0");
const now = new Date();
const day = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
$("today").textContent = now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

const tn = localStorage.getItem("tname"); if (tn) $("today").textContent += " · Teacher " + tn;
let token = localStorage.getItem("token") || "";
let scanner = null, lastName = "", lastTime = 0, busy = false;
let today = [];
try { const s = JSON.parse(localStorage.getItem("today") || "{}"); if (s.day === day) today = s.list; } catch (e) {}

function show(text, type) { $("res").className = "msg " + type; $("res").textContent = text; }
function save() { localStorage.setItem("today", JSON.stringify({ day, list: today })); }
function renderList() {
  $("cnt").textContent = today.length;
  $("list").innerHTML = "";
  today.slice().reverse().forEach(n => { const li = document.createElement("li"); li.textContent = n; $("list").appendChild(li); });
}
function beep() {
  try {
    const c = new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator();
    o.frequency.value = 880; o.connect(c.destination); o.start(); setTimeout(() => { o.stop(); c.close(); }, 120);
  } catch (e) {}
  if (navigator.vibrate) navigator.vibrate(80);
}

function extractCode(text) {
  // Accepts the student code directly, or the old Google Form QR
  const m = text.match(/entry\.473650946=(\d+)/) || text.match(/^\s*(\d{4,8})\s*$/);
  return m ? m[1] : null;
}

async function onScan(text) {
  if (busy) return;
  if (SCRIPT_URL.includes("PASTE_YOUR")) return show("config.js has not been updated with the script link", "err");
  const code = extractCode(text);
  if (!code) return show("This is not a student code", "err");
  if (code === lastName && Date.now() - lastTime < 4000) return;
  lastName = code; lastTime = Date.now(); busy = true;
  try {
    const r = await fetch(SCRIPT_URL + "?token=" + encodeURIComponent(token) + "&code=" + encodeURIComponent(code));
    const d = await r.json();
    const who = d.name ? d.name + (d.cls ? " – " + d.cls : "") : "";
    if (d.status === "ok") { beep(); show("✓ Recorded: " + who, "ok"); if (!today.includes(d.name)) today.push(d.name); save(); renderList(); }
    else if (d.status === "dup") show(who + " is already recorded today", "ok");
    else if (d.status === "unknown") show("Code not found in the list", "err");
    else if (d.status === "badtoken") { show("Session expired. Please sign in again", "err"); logout(); }
    else if (d.status === "notthursday") show("Attendance is only available on Thursdays", "err");
    else show("Something went wrong. Try again", "err");
  } catch (e) { show("Check your internet and try again", "err"); }
  busy = false;
}

async function startScanner() {
  renderList();
  scanner = new Html5Qrcode("reader");
  try { await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: 240 }, onScan); }
  catch (e) { show("Allow the browser to use the camera", "err"); }
}
function logout() { localStorage.removeItem("token"); location.href = "teacher.html"; }
$("out").onclick = async () => { try { if (scanner) await scanner.stop(); } catch (e) {} location.href = "teacher.html"; };
if (!token) location.href = "teacher.html"; else startScanner();
