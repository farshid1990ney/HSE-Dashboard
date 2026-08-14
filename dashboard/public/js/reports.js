/* ============ صفحه: گزارش‌گیری ============ */
"use strict";

function openReport(monthKey) {
  if (!Store.months.length) { App.toast("داده‌ای برای گزارش وجود ندارد", "warn"); return; }
  const mk = monthKey && monthKey !== "همه" ? monthKey : Store.months[Store.months.length - 1];
  document.getElementById("reportModalBody").innerHTML = buildReport(mk);
  document.getElementById("reportModal").classList.add("open");
}

function printReport() {
  const sheet = document.getElementById("reportSheet");
  if (!sheet) return;
  document.getElementById("reportPrintRoot").innerHTML = sheet.outerHTML;
  window.print();
}

function buildReport(mk) {
  const plant = Store.settings.plant_name || "کارخانه فرآوری سرب و روی (فلوتاسیون)";
  const wRows = Store.water.filter((w) => w.key === mk);
  const iRows = Store.incidents.filter((i) => i.key === mk);
  const oRows = Store.occmed.filter((o) => o.key === mk);

  let ok = 0, warn = 0, alert = 0, tot = 0;
  const alertItems = [];
  for (const w of wRows) for (const p of WATER_PARAMS) {
    if (w.status[p] === "alert") { alert++; const L = Store.limitFor(w.point, p); alertItems.push({ d: w.parsed.label, pt: w.point, p, v: w.values[p], L }); }
    else if (w.status[p] === "ok" || w.status[p] === "warn") { (w.status[p] === "ok" ? ok++ : warn++); }
    tot++;
  }
  const comp = tot ? Math.round(((ok + warn) / tot) * 100) : null;

  const lost = iRows.reduce((s, i) => s + i.lostDays, 0);
  const causeC = {};
  for (const i of iRows) causeC[i.cause] = (causeC[i.cause] || 0) + 1;
  const topCause = Object.entries(causeC).sort((a, b) => b[1] - a[1])[0];
  const rates = Store.ltiRates();

  const occTypes = {};
  for (const o of oRows) occTypes[o.type] = (occTypes[o.type] || 0) + 1;
  const highLead = oRows.filter((o) => o.bloodLead != null && o.bloodLead >= (+Store.settings.blood_lead_limit || 40));

  const fa = (x, d) => x == null ? "—" : faNum(x, d == null ? 0 : d);
  const tr = (cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`;
  const th = (cells) => `<tr>${cells.map((c) => `<th>${c}</th>`).join("")}</tr>`;
  const tj = todayJalali();

  return `
    <div class="report-sheet" id="reportSheet">
      <div class="rep-head">
        <div>
          <h4>گزارش ماهانه ایمنی، بهداشت و محیط زیست</h4>
          <div class="rep-meta">${plant} · دوره: ${monthLabel(mk)} · تاریخ تهیه: ${faNum(tj.jy)}/${faNum(tj.jm)}/${faNum(tj.jd)}</div>
        </div>
        <div style="text-align:left"><div style="font-weight:700;font-size:1.1rem">HSE</div><div class="rep-meta">گزارش ${monthLabel(mk)}</div></div>
      </div>

      <div class="report-grid">
        <div class="rep-kpi"><div class="v">${fa(comp)}٪</div><div class="l">انطباق آب با حد مجاز</div></div>
        <div class="rep-kpi"><div class="v">${fa(wRows.length)}</div><div class="l">نمونه‌برداری آب</div></div>
        <div class="rep-kpi"><div class="v">${fa(iRows.length)}</div><div class="l">حوادث (شامل نزدیک به حادثه)</div></div>
        <div class="rep-kpi"><div class="v">${fa(lost)}</div><div class="l">روزهای کاری از دست رفته</div></div>
        <div class="rep-kpi"><div class="v">${fa(rates.ltifr, 1)}</div><div class="l">LTIFR (دوره)</div></div>
        <div class="rep-kpi"><div class="v">${fa(oRows.length)}</div><div class="l">معاینات طب کار</div></div>
      </div>

      <h5>حوادث ماه ${monthLabel(mk)}</h5>
      ${iRows.length ? `
        <table>
          ${th(["تاریخ", "نوع حادثه", "شدت", "بخش", "شیفت", "روزهای از دست رفته", "علت ریشه‌ای"])}
          ${iRows.slice().reverse().map((i) => tr([i.parsed.label, i.type, i.severity, i.dept, i.shift || "—", i.lostDays ? fa(i.lostDays) : "—", i.cause])).join("")}
        </table>
        ${topCause ? `<div style="font-size:0.78rem;margin-top:6px;color:var(--text-2)">⚑ پرتکرارترین علت: <b>${topCause[0]}</b> (${fa(topCause[1])} مورد — ${fa(Math.round(topCause[1] / iRows.length * 100))}٪ از حوادث ماه)</div>` : ""}`
      : `<div style="color:var(--text-3);font-size:0.8rem">در این ماه حادثه‌ای ثبت نشده است ✅</div>`}

      <h5>کیفیت آب — موارد عدم انطباق</h5>
      ${alertItems.length ? `
        <table>
          ${th(["تاریخ", "نقطه نمونه‌برداری", "پارامتر", "مقدار", "حد مجاز"])}
          ${alertItems.map((a) => tr([a.d, a.pt, a.p, fa(a.v, 2), a.L && a.L.max != null ? "≤ " + fa(a.L.max, 2) : (a.L && a.L.min != null ? "≥ " + fa(a.L.min, 2) : "—")])).join("")}
        </table>`
      : `<div style="color:var(--text-3);font-size:0.8rem">همه نمونه‌های آب این ماه در حد مجاز بوده‌اند ✅</div>`}

      <h5>معاینات و طب کار</h5>
      <table>
        ${th(["نوع معاینه", "تعداد"])}
        ${Object.keys(occTypes).length ? Object.entries(occTypes).map(([t, v]) => tr([t, fa(v)])).join("") : tr(["بدون معاینه ثبت‌شده", "۰"])}
      </table>
      ${highLead.length ? `<div style="font-size:0.78rem;margin-top:6px;color:var(--red)">⚠ ${fa(highLead.length)} نفر سرب خون بالاتر از حد مجاز دارند: ${highLead.map((h) => h.employee_name || h.employee_code).join("، ")}</div>` : ""}

      <div style="margin-top:18px;display:flex;gap:40px;font-size:0.75rem;color:var(--text-3)">
        <div>تهیه‌کننده: <span style="border-bottom:1px dotted var(--border-strong)">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span></div>
        <div>مدیر HSE: <span style="border-bottom:1px dotted var(--border-strong)">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span></div>
        <div>مدیر کارخانه: <span style="border-bottom:1px dotted var(--border-strong)">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span></div>
      </div>
    </div>`;
}

window.PageModule = {
  render() {
    const content = document.getElementById("content");
    content.innerHTML = `
      <div class="filterbar">
        <div class="filter-group"><label class="field-label">دوره گزارش</label>${monthSelect("rMonth", null)}</div>
        <button class="btn btn-primary" id="rBuild">📄 تولید گزارش ماهانه</button>
      </div>

      <div class="section-title">خروجی داده</div>
      <div class="grid-3">
        ${card("دانلود داده آب", "خروجی کامل آزمایشات آب", `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" onclick="App.downloadXlsx('water')">⬇ اکسل</button><button class="btn btn-soft btn-sm" onclick="App.downloadExport('water')">⬇ CSV</button></div>`)}
        ${card("دانلود داده معاینات", "خروجی کامل معاینات طب کار", `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" onclick="App.downloadXlsx('occmed')">⬇ اکسل</button><button class="btn btn-soft btn-sm" onclick="App.downloadExport('occmed')">⬇ CSV</button></div>`)}
        ${card("دانلود داده حوادث", "خروجی کامل حوادث", `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" onclick="App.downloadXlsx('incidents')">⬇ اکسل</button><button class="btn btn-soft btn-sm" onclick="App.downloadExport('incidents')">⬇ CSV</button></div>`)}
      </div>

      <div class="section-title">داده آزمایشی (برای تست اتصال)</div>
      <div class="help-note">
        اگر می‌خواهید اتصال گوگل شیت را با داده آماده تست کنید: فایل <b>Test_Data_HSE.xlsx</b> را دانلود کنید،
        در گوگل شیت <b>File → Import → Upload</b> کنید، سپس <b>File → Share → Publish to web</b> (فرمت Excel)
        را بزنید و لینک را در «اتصال و تنظیمات» وارد کنید. داشبورد خودش همه برگه‌ها را تشخیص می‌دهد.
      </div>
      <div class="grid-4">
        ${card("داده آزمایشی کامل", "۵ برگه: آب، معاینات، حوادث، حدود مجاز، تنظیمات", `<button class="btn btn-primary btn-sm" onclick="App.downloadTemplate('Test_Data_HSE.xlsx')">⬇ دانلود داده آزمایشی</button>`)}
      </div>

      <div class="section-title">قالب‌های ورود داده</div>
      <div class="help-note">
        <b>نحوه ساخت گوگل شیت:</b> فایل <b>HSE_Dashboard_Template.xlsx</b> را دانلود کنید و در گوگل شیت وارد کنید
        (Google Sheets → File → Import → Upload) — تمام برگه‌ها، عنوان ستون‌ها و راهنما آماده است.
        سپس از منوی <b>File → Share → Publish to web</b> لینک CSV هر برگه را در بخش «اتصال و تنظیمات» وارد کنید.
      </div>
      <div class="grid-4">
        ${card("قالب اکسل کامل", "همه برگه‌ها + راهنما", `<button class="btn btn-primary btn-sm" onclick="App.downloadTemplate('HSE_Dashboard_Template.xlsx')">⬇ دانلود قالب xlsx</button>`)}
        ${card("قالب آزمایشات آب", "CSV — ستون‌های آب", `<button class="btn btn-soft btn-sm" onclick="App.downloadTemplate('water_template.csv')">⬇ دانلود water_template.csv</button>`)}
        ${card("قالب معاینات", "CSV — ستون‌های طب کار", `<button class="btn btn-soft btn-sm" onclick="App.downloadTemplate('occmed_template.csv')">⬇ دانلود occmed_template.csv</button>`)}
        ${card("قالب حوادث", "CSV — ستون‌های حوادث", `<button class="btn btn-soft btn-sm" onclick="App.downloadTemplate('incidents_template.csv')">⬇ دانلود incidents_template.csv</button>`)}
      </div>
    `;
    document.getElementById("rBuild").addEventListener("click", () => openReport(document.getElementById("rMonth").value));
  },
};

document.addEventListener("DOMContentLoaded", () => {
  bootPage("reports", "گزارش‌گیری", "تولید گزارش ماهانه، خروجی اکسل و دانلود قالب‌ها");
  document.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest(".modal-overlay").classList.remove("open")));
  document.querySelectorAll(".modal-overlay").forEach((o) => o.addEventListener("click", (e) => { if (e.target === o) o.classList.remove("open"); }));
  document.getElementById("printReportBtn").addEventListener("click", printReport);
});
