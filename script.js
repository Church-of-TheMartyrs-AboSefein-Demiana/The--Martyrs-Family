const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, "0");
const now = new Date();
const day = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());
$("today").textContent = now.toLocaleDateString("ar-EG", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

let pin = localStorage.getItem("pin") || "";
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
  // يقبل كود الطالب مباشرة، أو QR القديم الخاص بـ Google Form
  const m = text.match(/entry\.473650946=(\d+)/) || text.match(/^\s*(\d{4,8})\s*$/);
  return m ? m[1] : null;
}

async function onScan(text) {
  if (busy) return;
  if (SCRIPT_URL.includes("PASTE_YOUR")) return show("ملف config.js لم يتم تحديثه برابط السكريبت", "err");
  const code = extractCode(text);
  if (!code) return show("هذا ليس كود طالب", "err");
  if (code === lastName && Date.now() - lastTime < 4000) return;
  lastName = code; lastTime = Date.now(); busy = true;
  try {
    const r = await fetch(SCRIPT_URL + "?pin=" + encodeURIComponent(pin) + "&code=" + encodeURIComponent(code));
    const d = await r.json();
    const who = d.name ? d.name + (d.cls ? " – " + d.cls : "") : "";
    if (d.status === "ok") { beep(); show("✓ تم تسجيل " + who, "ok"); if (!today.includes(d.name)) today.push(d.name); save(); renderList(); }
    else if (d.status === "dup") show(who + " مسجل بالفعل اليوم", "ok");
    else if (d.status === "unknown") show("الكود غير موجود في القائمة", "err");
    else if (d.status === "badpin") { show("الرقم السري غير صحيح", "err"); logout(); }
    else if (d.status === "notthursday") show("التسجيل متاح يوم الخميس فقط", "err");
    else show("حصل خطأ، حاول مرة أخرى", "err");
  } catch (e) { show("تأكد من الإنترنت وحاول مرة أخرى", "err"); }
  busy = false;
}

async function startScanner() {
  $("login").classList.add("hide"); $("scanner").classList.remove("hide"); renderList();
  scanner = new Html5Qrcode("reader");
  try { await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox: 240 }, onScan); }
  catch (e) { show("اسمح للمتصفح باستخدام الكاميرا", "err"); }
}
async function logout() {
  localStorage.removeItem("pin"); pin = "";
  try { if (scanner) await scanner.stop(); } catch (e) {}
  $("scanner").classList.add("hide"); $("login").classList.remove("hide");
}
$("enter").onclick = () => { pin = $("pin").value.trim(); if (!pin) return; localStorage.setItem("pin", pin); startScanner(); };
$("out").onclick = logout;
if (pin) startScanner();
