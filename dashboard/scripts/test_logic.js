/* تست منطق: تقویم شمسی + پردازش داده (بدون مرورگر) */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");

// بارگذاری ماژول‌های خالص در یک سندباکس واحد
const sandbox = {};
function load() {
  const code = ["public/js/jalali.js", "public/js/store.js"]
    .map((f) => fs.readFileSync(path.join(ROOT, f), "utf8"))
    .join("\n");
  const fn = new Function(code + "\n; return { Jalali, parseAnyDate, monthKeyOf, monthLabel, monthLabelShort, todayJalali, faNum, Store, WATER_PARAMS };");
  Object.assign(sandbox, fn());
}
load();
const { Jalali, parseAnyDate, monthKeyOf, monthLabel, faNum, Store, WATER_PARAMS } = sandbox;

// ---- تست ۱: تبدیل شمسی به میلادی ----
const cases = [
  ["1403/01/01", 2024, 3, 20],
  ["1403/04/15", 2024, 7, 5],
  ["1403/12/30", 2025, 3, 20],
  ["1402/06/01", 2023, 8, 23],
  ["2024-07-05", 1403, 4, 15],
];
let pass = 0;
for (const [inp, y, m, d] of cases) {
  const p = parseAnyDate(inp);
  if (inp.startsWith("14")) {
    const g = Jalali.toGregorian(p.jy, p.jm, p.jd);
    const ok = g.gy === y && g.gm === m && g.gd === d;
    console.log(`${ok ? "✅" : "❌"} ${inp} -> ${g.gy}/${g.gm}/${g.gd} (${ok ? "OK" : "expected " + y + "/" + m + "/" + d})`);
    if (ok) pass++;
  } else {
    const ok = p.jy === y && p.jm === m && p.jd === d;
    console.log(`${ok ? "✅" : "❌"} ${inp} -> ${p.jy}/${p.jm}/${p.jd} (${ok ? "OK" : "expected " + y + "/" + m + "/" + d})`);
    if (ok) pass++;
  }
}
if (pass < cases.length) { console.log("FAIL calendar"); process.exit(1); }

// ---- تست ۲: پردازش داده نمونه ----
function parseCSV(text) {
  text = String(text).replace(/^\uFEFF/, "");
  const rows = []; let field = "", row = [], inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) { if (ch === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; } else field += ch; }
    else if (ch === '"') inQ = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n") { row.push(field); rows.push(row); field = ""; row = []; }
    else if (ch === "\r") { /* */ }
    else field += ch;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ""));
}
function toObjects(rows) {
  if (!rows.length) return [];
  const headers = rows[0].map((h) => String(h).trim());
  return rows.slice(1).map((r) => { const o = {}; headers.forEach((h, i) => { o[h] = r[i] !== undefined ? String(r[i]).trim() : ""; }); return o; }).filter((o) => Object.values(o).some((v) => v !== ""));
}

Store.state.datasets = {};
for (const ds of ["water", "occmed", "incidents", "standards", "settings"]) {
  const file = path.join(ROOT, "data", "sample", ds + ".csv");
  Store.state.datasets[ds] = fs.existsSync(file) ? toObjects(parseCSV(fs.readFileSync(file, "utf8"))) : [];
}
Store.process();

console.log("\n---- پردازش ----");
console.log("months:", Store.months.length, "| water:", Store.water.length, "| occmed:", Store.occmed.length, "| incidents:", Store.incidents.length);
if (!Store.water.length || !Store.occmed.length || !Store.incidents.length) { console.log("FAIL empty"); process.exit(1); }

// چند نمونه وضعیت
let alerts = 0;
for (const w of Store.water) for (const p of WATER_PARAMS) if (w.status[p] === "alert") alerts++;
console.log("water alert params:", alerts, "(باید > 0 برای نمایش هشدارها)");

const k = Store.kpis();
console.log("kpis:", JSON.stringify({ waterCount: k.waterCount, compliance: k.compliance, occCount: k.occCount, incCount: k.incCount, lostDays: k.lostDays, nearMiss: k.nearMiss }));
const rates = Store.ltiRates();
console.log("rates:", JSON.stringify({ ltifr: +rates.ltifr.toFixed(1), fr: +rates.fr.toFixed(1), sr: +rates.sr.toFixed(1), lti: rates.lti }));
const s = Store.monthlySeries(Store.incidents, () => 1);
console.log("monthly incident series sum:", s.values.reduce((a, b) => a + b, 0), "== incidents:", Store.incidents.length);

// تاریخ‌های معتبر باشند
const bad = Store.water.filter((w) => !w.parsed.valid);
console.log("water rows با تاریخ نامعتبر:", bad.length);

// چک محدودیت‌ها
const L = Store.limitFor("خروجی تصفیه‌خانه", "Pb");
console.log("limit خروجی/Pb:", JSON.stringify(L));

console.log(pass === cases.length ? "\nALL LOGIC TESTS PASSED ✅" : "\nFAIL");
