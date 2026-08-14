/* ============ صفحه اصلی: نمای کلی (مرکز داشبورد) ============ */
"use strict";

const HUB_DESC = {
  water: "پایش کیفیت آب پروسه، استخر باطله، فاضلاب و خروجی تصفیه‌خانه",
  occmed: "معاینات دوره‌ای، پایش سرب خون و وضعیت تناسب پرسنل",
  incidents: "تحلیل پارتو، ماتریس ریسک و شاخص‌های LTIFR",
  reports: "گزارش ماهانه قابل چاپ و خروجی اکسل/CSV",
  settings: "اتصال به گوگل شیت، آپلود داده و تنظیم شاخص‌ها",
};

window.PageModule = {
  render() {
    const content = document.getElementById("content");
    const k = Store.kpis();
    const nData = Store.water.length + Store.occmed.length + Store.incidents.length;
    if (!nData) {
      content.innerHTML = `
        <div class="empty-state" style="padding:60px 20px">
          <div class="big">📋</div>
          <div style="font-size:1.05rem;font-weight:700;color:var(--text);margin-bottom:8px">هنوز داده‌ای وارد نشده است</div>
          <div style="line-height:2;max-width:520px;margin:0 auto">
            اگر شیت شما خالی است، مراحل زیر را انجام دهید:<br>
            <b>۱.</b> از صفحه «گزارش‌گیری» قالب <b>HSE_Dashboard_Template.xlsx</b> را دانلود کنید<br>
            <b>۲.</b> در گوگل شیت: File → Import → Upload → فایل قالب را وارد کنید (ستون‌ها آماده می‌شود)<br>
            <b>۳.</b> داده‌های خود را وارد و File → Share → Publish to web (فرمت Excel) را بزنید<br>
            <b>۴.</b> لینک را در «اتصال و تنظیمات» بچسبانید و بارگذاری کنید
          </div>
          <a class="btn btn-primary" style="margin-top:16px" href="settings.html">رفتن به اتصال و تنظیمات</a>
        </div>`;
      return;
    }

    const rates = Store.ltiRates();
    const compD = deltaArrow(k.compliance, k.compliancePrev, true);
    const incD = deltaArrow(k.incCount, k.incPrev, false);
    const lostD = deltaArrow(k.lostDays, k.lostPrev, false);

    // آخرین رویدادها
    const recentInc = Store.incidents.slice(-6).reverse();
    const recentAlerts = [];
    for (const w of Store.water.slice(-40).reverse()) {
      for (const p of WATER_PARAMS) {
        if (w.status[p] === "alert") { recentAlerts.push({ d: w.parsed.label, pt: w.point, p, v: w.values[p] }); break; }
      }
      if (recentAlerts.length >= 6) break;
    }

    content.innerHTML = `
      <div class="section-title">دسترسی سریع</div>
      <div class="hub-grid">
        ${NAV.filter((n) => n.page !== "index").map((n) => `
          <a class="hub-card" href="${pageHref(n.page)}">
            <div class="ic">${n.icon}</div>
            <div class="t">${n.label}</div>
            <div class="d">${HUB_DESC[n.page]}</div>
            <div class="go">ورود به بخش ←</div>
          </a>`).join("")}
      </div>

      <div class="kpi-grid">
        ${kpi("نمونه‌های آب (ماه جاری)", faNum(k.waterCount, 0), "نمونه", deltaArrow(k.waterCount, k.waterPrev, true), "accent")}
        ${kpi("انطباق آب با حد مجاز", k.compliance == null ? "—" : faNum(k.compliance, 0), "٪", compD, k.compliance != null && k.compliance < 90 ? "amber" : "green")}
        ${kpi("معاینات طب کار (ماه جاری)", faNum(k.occCount, 0), "نفر", "", "blue", `پوشش: ${k.coverage == null ? "—" : faNum(k.coverage, 0) + "٪"}`)}
        ${kpi("حوادث (ماه جاری)", faNum(k.incCount, 0), "", incD, k.incCount > 0 ? "red" : "green", k.nearMiss ? `نزدیک به حادثه: ${faNum(k.nearMiss, 0)}` : "بدون نزدیک به حادثه")}
        ${kpi("روزهای کاری از دست رفته", faNum(k.lostDays, 0), "روز", lostD, k.lostDays > 0 ? "amber" : "green")}
        ${kpi("LTIFR (دوره)", faNum(rates.ltifr, 1), "", "", "purple", `نرخ تکرار: ${faNum(rates.fr, 1)}`)}
      </div>

      <div class="grid-2">
        ${card("حوادث و روزهای از دست رفته", "روند ماهانه", chartDiv("ovInc", "chart-box-sm"))}
        ${card("شدت حوادث", "توزیع بر اساس طبقه‌بندی شدت", chartDiv("ovSev", "chart-box-sm"))}
      </div>
      <div class="grid-2" style="margin-top:16px">
        ${card("روند انطباق آب", "درصد انطباق ماهانه با حد مجاز", chartDiv("ovComp", "chart-box-sm"))}
        ${card("معاینات ماهانه", "تعداد معاینات بر اساس نوع", chartDiv("ovOcc", "chart-box-sm"))}
      </div>
      <div class="grid-3" style="margin-top:16px">
        ${card("انطباق کلی آب", "نمونه‌های منطبق در بازه کل", chartDiv("ovGauge"))}
        ${card("حوادث بر اساس بخش", "سهم هر بخش", chartDiv("ovDept"))}
        ${card("پارامترهای پرخطر آب", "تعداد موارد عدم انطباق هر پارامتر", chartDiv("ovRisk"))}
      </div>
      <div class="grid-2" style="margin-top:16px">
        ${card("آخرین حوادث", "جدیدترین ثبت‌شده‌ها", `<div class="table-wrap" style="max-height:300px"><table class="data-table" id="hubInc"></table></div>`)}
        ${card("آخرین موارد عدم انطباق آب", "جدیدترین نمونه‌های خارج از حد مجاز", `<div class="table-wrap" style="max-height:300px"><table class="data-table" id="hubAlert"></table></div>`)}
      </div>
    `;

    // ---- نمودارها ----
    const incSeries = Store.monthlySeries(Store.incidents, () => 1);
    const lostSeries = Store.monthlySeries(Store.incidents, (i) => i.lostDays);
    Charts.barChart(document.getElementById("ovInc"), {
      keys: incSeries.keys.map(monthLabelShort), series: [
        { name: "حوادث", data: incSeries.values, color: "#ef4444" },
        { name: "روزهای از دست رفته", data: lostSeries.values, color: "#f59e0b", yAxis: 1 },
      ], digits: 0, y2: true,
    });

    const sevCount = {};
    for (const i of Store.incidents) sevCount[i.severity] = (sevCount[i.severity] || 0) + 1;
    Charts.donutChart(document.getElementById("ovSev"), { data: SEV_ORDER.filter((s) => sevCount[s]).map((s) => ({ name: s, value: sevCount[s] })) });

    const compKeys = Store.months.map((mk) => {
      const rows = Store.water.filter((w) => w.key === mk);
      let ok = 0, tot = 0;
      for (const w of rows) for (const p of WATER_PARAMS) {
        if (w.status[p] === "alert") tot++;
        else if (w.status[p] === "ok" || w.status[p] === "warn") { ok++; tot++; }
      }
      return tot ? Math.round((ok / tot) * 100) : null;
    });
    Charts.lineChart(document.getElementById("ovComp"), {
      keys: Store.months.map(monthLabelShort), unit: "٪", digits: 0,
      series: [{ name: "انطباق", data: compKeys, color: "#10b981", area: true }],
    });

    const occByMonth = {}, occTypes = {};
    for (const o of Store.occmed) {
      if (o.key === "نامشخص") continue;
      occByMonth[o.key] = occByMonth[o.key] || {};
      occByMonth[o.key][o.type] = (occByMonth[o.key][o.type] || 0) + 1;
      occTypes[o.type] = 1;
    }
    const types = Object.keys(occTypes).length ? Object.keys(occTypes) : EXAM_TYPES;
    Charts.barChart(document.getElementById("ovOcc"), {
      keys: Store.months.map(monthLabelShort), stacked: true, digits: 0,
      series: types.map((t) => ({ name: t, data: Store.months.map((m) => (occByMonth[m] || {})[t] || 0) })),
    });

    Charts.gaugeChart(document.getElementById("ovGauge"), { value: k.compliance || 0, title: "انطباق آب (٪)", suffix: "٪" });

    const deptCount = {};
    for (const i of Store.incidents) deptCount[i.dept] = (deptCount[i.dept] || 0) + 1;
    Charts.donutChart(document.getElementById("ovDept"), { data: Object.entries(deptCount).sort((a, b) => b[1] - a[1]).map(([n, v]) => ({ name: n, value: v })) });

    const paramAlert = {};
    for (const w of Store.water) for (const p of WATER_PARAMS) if (w.status[p] === "alert") paramAlert[p] = (paramAlert[p] || 0) + 1;
    const riskData = WATER_PARAMS.filter((p) => paramAlert[p]).map((p) => ({ name: p, value: paramAlert[p] }));
    Charts.paretoChart(document.getElementById("ovRisk"), { data: riskData.length ? riskData : [{ name: "بدون عدم انطباق", value: 0 }] });

    // ---- جداول ----
    document.getElementById("hubInc").innerHTML = `<thead><tr><th>تاریخ</th><th>نوع</th><th>شدت</th><th>بخش</th><th>روزهای از دست</th></tr></thead><tbody>${
      recentInc.map((i) => `<tr><td>${i.parsed.label}</td><td>${i.type}</td><td>${sevBadge(i.severity)}</td><td>${i.dept}</td><td class="num">${i.lostDays ? faNum(i.lostDays, 0) : "—"}</td></tr>`).join("")
    }</tbody>`;

    document.getElementById("hubAlert").innerHTML = recentAlerts.length
      ? `<thead><tr><th>تاریخ</th><th>نقطه</th><th>پارامتر</th><th>مقدار</th></tr></thead><tbody>${
          recentAlerts.map((a) => `<tr><td>${a.d}</td><td>${a.pt}</td><td><b>${a.p}</b></td><td class="num" style="color:var(--red);font-weight:700">${faNum(a.v, 2)}</td></tr>`).join("")
        }</tbody>`
      : `<tr><td style="padding:18px;color:var(--text-3)">عدم انطباق جدیدی ثبت نشده است ✅</td></tr>`;
  },
};

document.addEventListener("DOMContentLoaded", () => bootPage("index", "نمای کلی", "شاخص‌های کلیدی ایمنی، بهداشت و محیط زیست — مرکز دسترسی سریع"));
