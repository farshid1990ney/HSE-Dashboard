#!/usr/bin/env node
/* داشبورد HSE — سرور (بدون وابستگی خارجی) */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const PUBLIC = path.join(ROOT, "public");
const DATA = path.join(ROOT, "data");
const SAMPLE = path.join(DATA, "sample");
const TEMPLATES = path.join(DATA, "templates");
const CACHE = path.join(DATA, "cache.json");

/* پارسر اکسل (SheetJS) — برای پشتیبانی از لینک xlsx کامل گوگل شیت */
const XLSX = require(path.join(PUBLIC, "vendor", "xlsx.full.min.js"));

const PORT = process.env.PORT || 8080;

/* ---------- ذخیره وضعیت ---------- */
/* لینک پیش‌فرض گوگل شیت (اکسل کامل)
   می‌توانید با متغیر محیطی HSE_SHEET_URL آن را برای محیط خودتان تنظیم کنید:
   HSE_SHEET_URL="https://docs.google.com/..." node server/server.js */
const DEFAULT_WORKBOOK_URL = process.env.HSE_SHEET_URL || "https://docs.google.com/spreadsheets/d/e/2PACX-1vSqOGc0KoLpI5dDQYHftcSYpTVXaNErrIQ24mI3LHII4F-odahChlkAFP8DTtO7J69RgHMIajJT-blD/pub?output=xlsx";

let state = {
  mode: "sample",           // sample | sheets | uploaded | embedded
  urls: {},                 // dataset -> url
  datasets: {},             // dataset -> array of objects
  errors: {},               // dataset -> error message
  updated: null,            // ISO time
};

function saveCache() {
  try { fs.writeFileSync(CACHE, JSON.stringify(state)); } catch (e) { /* ignore */ }
}
function loadCache() {
  try {
    if (fs.existsSync(CACHE)) {
      const c = JSON.parse(fs.readFileSync(CACHE, "utf8"));
      if (c && c.datasets) state = { ...state, ...c };
    }
  } catch (e) { /* ignore */ }
}

/* ---------- پارسر CSV ---------- */
function parseCSV(text) {
  text = String(text).replace(/^\uFEFF/, "");
  const rows = [];
  let field = "", row = [], inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQ = false;
      } else field += ch;
    } else if (ch === '"') {
      inQ = true;
    } else if (ch === ",") {
      row.push(field); field = "";
    } else if (ch === "\n") {
      row.push(field); rows.push(row); field = ""; row = [];
    } else if (ch === "\r") {
      /* ignore */
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((c) => String(c).trim() !== ""));
}

function toObjects(rows) {
  if (!rows.length) return [];
  const headers = rows[0].map((h) => String(h).trim());
  return rows.slice(1).map((r) => {
    const o = {};
    headers.forEach((h, i) => { o[h] = r[i] !== undefined ? String(r[i]).trim() : ""; });
    return o;
  }).filter((o) => Object.values(o).some((v) => v !== ""));
}

const DATASETS = ["water", "occmed", "incidents", "standards", "settings"];

/* ---------- تطبیق ستون‌های فارسی/انگلیسی با نام‌های داخلی ---------- */
/* برای هر فیلد داخلی، کلمات کلیدی که در عنوان ستون کاربر جستجو می‌شود */
const FIELD_ALIASES = {
  // مشترک
  date: ["date", "تاریخ", "روز"],
  department: ["department", "بخش", "واحد", "دپارتمان"],
  // آب
  sample_point: ["sample_point", "sample point", "نقطه نمونه", "محل نمونه", "نقطه", "محل برداشت", "منبع"],
  pH: ["ph", "اسیدیته"],
  TSS: ["tss", "کل جامدات معلق", "جامد معلق"],
  TDS: ["tds", "کل جامدات محلول", "جامد محلول"],
  COD: ["cod", "اکسیژن مورد نیاز شیمیایی"],
  BOD: ["bod", "اکسیژن مورد نیاز بیولوژیکی"],
  Pb: ["pb", "سرب"],
  Zn: ["zn", "روی"],
  Cd: ["cd", "کادمیوم", "کادمیم"],
  Cu: ["cu", "مس"],
  As: ["as", "آرسنیک", "ارسنیک"],
  Fe: ["fe", "آهن"],
  CN: ["cn", "سیانید"],
  SO4: ["so4", "سولفات"],
  Hardness: ["hardness", "سختی"],
  // طب کار
  exam_type: ["exam_type", "exam type", "نوع معاینه", "نوع آزمایش"],
  employee_code: ["employee_code", "employee code", "کد پرسنل", "کد کارمند", "کد", "شماره پرسنلی"],
  employee_name: ["employee_name", "employee name", "نام و نام خانوادگی", "نام پرسنل", "نام کارمند", "نام"],
  blood_lead_ugdl: ["blood_lead", "blood lead", "سرب خون", "غلظت سرب"],
  fitness: ["fitness", "تناسب", "وضعیت تناسب", "نتیجه معاینه"],
  // حوادث
  incident_type: ["incident_type", "incident type", "نوع حادثه", "نوع رویداد"],
  severity: ["severity", "شدت", "شدت حادثه"],
  affected_body: ["affected_body", "affected body", "عضو آسیب", "عضو", "ناحیه آسیب"],
  shift: ["shift", "شیفت", "نوبت کاری"],
  lost_days: ["lost_days", "lost days", "روزهای از دست رفته", "روز از دست رفته", "روزهای کاری از دست رفته", "روز غیبت"],
  root_cause: ["root_cause", "root cause", "علت ریشه", "علت ریشه‌ای", "علت"],
  corrective_action: ["corrective_action", "corrective action", "اقدام اصلاحی", "اقدام پیشگیرانه"],
  // استانداردها
  parameter: ["parameter", "پارامتر"],
  unit: ["unit", "واحد", "یکا"],
  min: ["min", "حداقل", "کمینه"],
  max: ["max", "حداکثر", "بیشینه"],
  standard_ref: ["standard_ref", "standard", "مرجع", "استاندارد", "نوع استاندارد"],
  // تنظیمات
  key: ["key", "کلید", "کلید تنظیم"],
  value: ["value", "مقدار", "عدد"],
  description: ["description", "توضیحات", "شرح"],
};

/* تشخیص نام برگه → دیتاست */
function detectDatasetBySheetName(name) {
  const n = String(name || "").trim();
  if (/آب|water|آزمایش/i.test(n)) return "water";
  if (/معاین|طب کار|occmed|medical|پایش شغلی/i.test(n)) return "occmed";
  if (/حادث|incident|رویداد/i.test(n)) return "incidents";
  if (/حدود|استاندارد|limit|standard/i.test(n)) return "standards";
  if (/تنظیمات|تنظیم|setting|config/i.test(n)) return "settings";
  return null;
}

/* تشخیص دیتاست از روی ستون‌ها (وقتی نام برگه عمومی مثل Sheet1 است) */
function detectDatasetByHeaders(headers) {
  const h = headers.join(" ");
  const score = {};
  const counts = { water: 0, occmed: 0, incidents: 0, standards: 0 };
  const check = (dataset, fieldAliases) => {
    for (const field of Object.keys(fieldAliases)) {
      const al = fieldAliases[field] || [];
      if (al.some((kw) => new RegExp("(^|[\\s_])" + kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[\\s_\\/()])", "i").test(h))) counts[dataset]++;
    }
  };
  check("water", { sample_point: FIELD_ALIASES.sample_point, Pb: FIELD_ALIASES.Pb, TSS: FIELD_ALIASES.TSS, pH: FIELD_ALIASES.pH });
  check("occmed", { exam_type: FIELD_ALIASES.exam_type, blood_lead_ugdl: FIELD_ALIASES.blood_lead_ugdl, fitness: FIELD_ALIASES.fitness });
  check("incidents", { incident_type: FIELD_ALIASES.incident_type, severity: FIELD_ALIASES.severity, root_cause: FIELD_ALIASES.root_cause });
  check("standards", { parameter: FIELD_ALIASES.parameter, max: FIELD_ALIASES.max });
  let best = null, bestScore = 0;
  for (const [ds, sc] of Object.entries(counts)) {
    if (sc > bestScore) { bestScore = sc; best = ds; }
  }
  return bestScore >= 1 ? best : null;
}

/* بازنویسی ردیف‌ها به نام‌های داخلی با توجه به عنوان ستون‌ها */
function normalizeRows(dataset, rawRows) {
  if (!rawRows.length) return [];
  const headers = rawRows[0];
  const fieldDefs = {
    water: ["date", "sample_point", "pH", "TSS", "TDS", "COD", "BOD", "Pb", "Zn", "Cd", "Cu", "As", "Fe", "CN", "SO4", "Hardness"],
    occmed: ["date", "exam_type", "employee_code", "employee_name", "department", "blood_lead_ugdl", "fitness", "notes"],
    incidents: ["date", "incident_type", "severity", "affected_body", "department", "shift", "lost_days", "root_cause", "corrective_action"],
    standards: ["sample_point", "parameter", "unit", "min", "max", "standard_ref"],
    settings: ["key", "value", "description"],
  }[dataset] || [];

  const map = {}; // index -> internal field
  headers.forEach((hRaw, i) => {
    const h = String(hRaw || "").trim();
    if (!h) return;
    // اگر خود عنوان انگلیسیِ یک فیلد داخلی است
    const fields = fieldDefs;
    if (fields.includes(h)) { map[i] = h; return; }
    // جستجوی کلمات کلیدی
    for (const field of fields) {
      const al = FIELD_ALIASES[field] || [];
      if (al.some((kw) => {
        const re = new RegExp("(^|[\\s_\\/()\\-])" + kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[\\s_\\/()\\-])", "i");
        return re.test(h) || h.toLowerCase() === kw;
      })) { map[i] = field; break; }
    }
  });

  const out = [];
  for (let r = 1; r < rawRows.length; r++) {
    const row = rawRows[r];
    const o = {};
    let has = false;
    for (const [i, field] of Object.entries(map)) {
      const v = row[i] !== undefined && row[i] !== null ? String(row[i]).trim() : "";
      if (v !== "") has = true;
      o[field] = v;
    }
    if (has) out.push(o);
  }
  return out;
}

/* دانلود و استخراج دیتاست‌ها از فایل اکسل کامل (output=xlsx) */
async function loadWorkbook(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000), redirect: "follow" });
  if (!res.ok) throw new Error("خطای HTTP " + res.status + " در دریافت اکسل");
  const buf = Buffer.from(await res.arrayBuffer());
  const wb = XLSX.read(buf, { type: "buffer" });

  const found = {};   // dataset -> rows
  const sheets = [];
  for (const name of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: "" });
    if (!rows.length) continue;
    const nonEmpty = rows.filter((r) => r.some((c) => String(c == null ? "" : c).trim() !== ""));
    if (!nonEmpty.length) continue;
    sheets.push(name);

    let ds = detectDatasetBySheetName(name);
    if (!ds) ds = detectDatasetByHeaders(nonEmpty[0].map((c) => String(c == null ? "" : c).trim()));
    if (!ds) continue;
    const normalized = normalizeRows(ds, nonEmpty);
    if (normalized.length) found[ds] = normalized;
  }
  return { found, sheets };
}

function loadSample() {
  state.mode = "sample";
  state.urls = {};
  state.errors = {};
  state.datasets = {};
  for (const ds of DATASETS) {
    const file = path.join(SAMPLE, ds + ".csv");
    if (fs.existsSync(file)) {
      const rows = toObjects(parseCSV(fs.readFileSync(file, "utf8")));
      state.datasets[ds] = rows;
      if (ds === "standards") state.datasets[ds] = rows.length ? rows : [];
    }
  }
  state.updated = new Date().toISOString();
  saveCache();
}

async function fetchCSV(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(25000), redirect: "follow" });
  if (!res.ok) throw new Error("خطای HTTP " + res.status);
  const text = await res.text();
  const t = text.trim();
  if (/^<!doctype html/i.test(t) || /^<html/i.test(t)) throw new Error("خروجی HTML است؛ لینک CSV معتبر نیست");
  return text;
}

async function loadFromUrls(urls) {
  state.mode = "sheets";
  state.urls = urls;
  state.errors = {};
  const results = {};

  // اول: لینک اکسل کامل (workbook) — اگر موجود باشد همه دیتاست‌ها از آن استخراج می‌شود
  const wbUrl = (urls && urls.workbook) || "";
  if (wbUrl) {
    try {
      const { found, sheets } = await loadWorkbook(wbUrl);
      const ok = Object.keys(found).length;
      if (!ok && !sheets.length) {
        state.errors.workbook = "فایل اکسل دانلود شد اما خالی است. لطفاً ابتدا داده‌ها را در شیت وارد کنید.";
        results.workbook = { rows: 0, error: state.errors.workbook, sheets };
      } else if (!ok) {
        state.errors.workbook = "برگه‌ای شناسایی نشد. نام برگه‌ها باید شامل «آب»، «معاینات»، «حوادث» باشد یا ستون‌های استاندارد قالب را داشته باشد.";
        results.workbook = { rows: 0, error: state.errors.workbook, sheets };
      } else {
        for (const ds of DATASETS) {
          if (found[ds]) state.datasets[ds] = found[ds];
        }
        results.workbook = { rows: Object.values(found).reduce((s, r) => s + r.length, 0), error: null, sheets, found: Object.keys(found) };
      }
    } catch (e) {
      state.errors.workbook = String(e.message || e);
      results.workbook = { rows: 0, error: state.errors.workbook };
    }
    // اگر لینک‌های مجزای CSV هم داده شده بود، روی داده اکسل اولویت ندارند (اکسل کامل منبع اصلی است)
    state.updated = new Date().toISOString();
    saveCache();
    return results;
  }

  // حالت قبل: لینک CSV مجزا برای هر دیتاست
  await Promise.all(DATASETS.map(async (ds) => {
    const u = (urls && urls[ds]) || "";
    if (!u) { results[ds] = { rows: 0, error: null }; return; }
    try {
      const text = await fetchCSV(u);
      const rows = toObjects(parseCSV(text));
      state.datasets[ds] = rows;
      results[ds] = { rows: rows.length, error: null };
    } catch (e) {
      state.errors[ds] = String(e.message || e);
      results[ds] = { rows: state.datasets[ds] ? state.datasets[ds].length : 0, error: state.errors[ds] };
    }
  }));
  state.updated = new Date().toISOString();
  saveCache();
  return results;
}

/* ---------- MIME ---------- */
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".csv": "text/csv; charset=utf-8",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".ico": "image/x-icon",
};

function sendJSON(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (c) => { data += c; if (data.length > 50e6) { reject(new Error("حجم زیاد")); req.destroy(); } });
    req.on("end", () => resolve(data));
    req.on("error", reject);
  });
}

/* ---------- مسیرها ---------- */
const server = http.createServer(async (req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  const method = req.method;

  try {
    // API
    if (url === "/api/state" && method === "GET") {
      const info = {};
      for (const ds of DATASETS) info[ds] = (state.datasets[ds] || []).length;
      return sendJSON(res, 200, { mode: state.mode, urls: state.urls, counts: info, errors: state.errors, updated: state.updated });
    }
    if (url === "/api/data" && method === "GET") {
      return sendJSON(res, 200, state);
    }
    if (url === "/api/load-sample" && method === "POST") {
      loadSample();
      const info = {};
      for (const ds of DATASETS) info[ds] = (state.datasets[ds] || []).length;
      return sendJSON(res, 200, { ok: true, mode: state.mode, counts: info, errors: state.errors });
    }
    if (url === "/api/load" && method === "POST") {
      const body = JSON.parse(await readBody(req));
      const results = await loadFromUrls(body.urls || {});
      return sendJSON(res, 200, { ok: true, results, errors: state.errors });
    }
    if (url === "/api/upload" && method === "POST") {
      const body = JSON.parse(await readBody(req));
      const ds = body.dataset;
      if (!DATASETS.includes(ds)) return sendJSON(res, 400, { ok: false, error: "dataset نامعتبر" });
      if (!body.text || !String(body.text).trim()) return sendJSON(res, 400, { ok: false, error: "محتوا خالی است" });
      try {
        const rows = toObjects(parseCSV(body.text));
        if (!rows.length) return sendJSON(res, 400, { ok: false, error: "هیچ ردیفی یافت نشد؛ ستون اول باید عنوان ستون‌ها باشد" });
        state.datasets[ds] = rows;
        state.errors[ds] = null;
        state.mode = "uploaded";
        state.updated = new Date().toISOString();
        saveCache();
        return sendJSON(res, 200, { ok: true, rows: rows.length });
      } catch (e) {
        return sendJSON(res, 400, { ok: false, error: String(e.message || e) });
      }
    }
    if (url === "/api/export" && method === "GET") {
      const ds = req.url.split("?")[1];
      const params = new URLSearchParams(ds || "");
      const name = params.get("dataset") || "water";
      const rows = state.datasets[name] || [];
      if (!rows.length) return sendJSON(res, 404, { ok: false, error: "داده‌ای نیست" });
      const headers = Object.keys(rows[0]);
      const esc = (v) => {
        v = String(v == null ? "" : v);
        return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      };
      const csv = "\uFEFF" + headers.map(esc).join(",") + "\n" + rows.map((r) => headers.map((h) => esc(r[h])).join(",")).join("\n");
      res.writeHead(200, { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"` });
      return res.end(csv);
    }
    if (url.startsWith("/api/template/") && method === "GET") {
      const name = path.basename(url.slice("/api/template/".length));
      const file = path.join(TEMPLATES, name);
      if (!fs.existsSync(file)) return sendJSON(res, 404, { ok: false, error: "فایل نیست" });
      const ext = path.extname(file).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream", "Content-Disposition": `attachment; filename="${name}"` });
      return fs.createReadStream(file).pipe(res);
    }
    if (url === "/api/templates" && method === "GET") {
      const files = fs.readdirSync(TEMPLATES).filter((f) => /\.(csv|xlsx)$/i.test(f));
      return sendJSON(res, 200, { files });
    }

    // فایل‌های استاتیک
    let rel = url === "/" ? "/index.html" : url;
    let file = path.normalize(path.join(PUBLIC, rel));
    if (!file.startsWith(PUBLIC)) return sendJSON(res, 403, { ok: false, error: "forbidden" });
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
    if (!fs.existsSync(file)) return sendJSON(res, 404, { ok: false, error: "not found" });
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream", "Cache-Control": "no-cache" });
    return fs.createReadStream(file).pipe(res);
  } catch (e) {
    return sendJSON(res, 500, { ok: false, error: String(e.message || e) });
  }
});

loadCache();
if (!Object.keys(state.datasets).length) loadSample();

/* در شروع، اگر لینک پیش‌فرض تنظیم شده، داده از گوگل شیت واقعی بارگذاری شود */
(async () => {
  try {
    const { found } = await loadWorkbook(DEFAULT_WORKBOOK_URL);
    if (found && Object.keys(found).length) {
      for (const ds of DATASETS) {
        if (found[ds]) state.datasets[ds] = found[ds];
      }
      state.mode = "sheets";
      state.urls = { workbook: DEFAULT_WORKBOOK_URL };
      state.errors = {};
      state.updated = new Date().toISOString();
      saveCache();
      console.log("داده از گوگل شیت بارگذاری شد:", Object.keys(found).join(","));
    }
  } catch (e) {
    console.log("گوگل شیت در دسترس نیست؛ داده نمونه استفاده می‌شود:", String(e.message || e).slice(0, 80));
  }
})();

server.listen(PORT, "0.0.0.0", () => {
  console.log("HSE Dashboard running on http://0.0.0.0:" + PORT);
  console.log("mode:", state.mode, "| datasets:", Object.keys(state.datasets).join(","));
});
