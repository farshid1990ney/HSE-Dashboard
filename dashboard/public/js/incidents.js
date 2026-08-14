/* ============ صفحه: حوادث و تحلیل ============ */
"use strict";

window.PageModule = {
  state: { from: null, to: null, type: "همه", dept: "همه", sev: "همه" },

  render() {
    const content = document.getElementById("content");
    const s = this.state;
    const types = [...new Set(Store.incidents.map((i) => i.type))].sort();
    const depts = [...new Set(Store.incidents.map((i) => i.dept))].sort();
    const typeOpts = ["همه", ...types].map((t) => `<option ${t === s.type ? "selected" : ""}>${t}</option>`).join("");
    const deptOpts = ["همه", ...depts].map((d) => `<option ${d === s.dept ? "selected" : ""}>${d}</option>`).join("");
    const sevOpts = ["همه", ...SEV_ORDER].map((v) => `<option ${v === s.sev ? "selected" : ""}>${v}</option>`).join("");

    content.innerHTML = `
      <div class="filterbar">
        <div class="filter-group"><label class="field-label">از ماه</label>${monthSelect("iFrom", s.from, true)}</div>
        <div class="filter-group"><label class="field-label">تا ماه</label>${monthSelect("iTo", s.to, true)}</div>
        <div class="filter-group"><label class="field-label">نوع حادثه</label><select id="iType">${typeOpts}</select></div>
        <div class="filter-group"><label class="field-label">بخش</label><select id="iDept">${deptOpts}</select></div>
        <div class="filter-group"><label class="field-label">شدت</label><select id="iSev">${sevOpts}</select></div>
        <button class="btn btn-soft" id="iReset">✕ پاک کردن فیلتر</button>
      </div>
      <div id="incKpis"></div>
      <div class="grid-2">
        ${card("روند ماهانه حوادث", "تعداد حوادث و روزهای کاری از دست رفته", chartDiv("iTrend"))}
        ${card("تحلیل پارتو — علل ریشه‌ای", "بیشترین سهم از کل حوادث کدام علت است؟ (خط = سهم تجمعی)", chartDiv("iPareto"))}
      </div>
      <div class="grid-2" style="margin-top:16px">
        ${card("ماتریس ریسک", "احتمال (فراوانی علت) × شدت پیامد — سلول پررنگ‌تر = ریسک بالاتر", chartDiv("iMatrix", "chart-box-lg"))}
        ${card("حوادث بر اساس بخش", "توزیع بخشی", chartDiv("iDeptD"))}
      </div>
      <div class="grid-3" style="margin-top:16px">
        ${card("نوع حادثه", "توزیع انواع حوادث", chartDiv("iTypeD"))}
        ${card("شدت حوادث", "توزیع شدت", chartDiv("iSevD"))}
        ${card("شیفت وقوع", "توزیع شیفتی", chartDiv("iShiftD"))}
      </div>
      <div style="margin-top:16px">
        ${card("ثبت حوادث", "فهرست کامل در بازه انتخابی", '<div class="table-wrap" style="max-height:400px"><table class="data-table" id="incTable"></table></div>')}
      </div>
    `;

    document.getElementById("iFrom").addEventListener("change", (e) => { this.state.from = e.target.value === "همه" ? null : e.target.value; this.render(); });
    document.getElementById("iTo").addEventListener("change", (e) => { this.state.to = e.target.value === "همه" ? null : e.target.value; this.render(); });
    document.getElementById("iType").addEventListener("change", (e) => { this.state.type = e.target.value; this.render(); });
    document.getElementById("iDept").addEventListener("change", (e) => { this.state.dept = e.target.value; this.render(); });
    document.getElementById("iSev").addEventListener("change", (e) => { this.state.sev = e.target.value; this.render(); });
    document.getElementById("iReset").addEventListener("click", () => { this.state = { from: null, to: null, type: "همه", dept: "همه", sev: "همه" }; this.render(); });

    this._charts();
  },

  _filtered() {
    const s = this.state;
    let rows = Store.incidents;
    rows = rows.filter((r) => (!s.from || r.key >= s.from) && (!s.to || r.key <= s.to));
    if (s.type !== "همه") rows = rows.filter((r) => r.type === s.type);
    if (s.dept !== "همه") rows = rows.filter((r) => r.dept === s.dept);
    if (s.sev !== "همه") rows = rows.filter((r) => r.severity === s.sev);
    return rows;
  },

  _charts() {
    const rows = this._filtered();
    const rates = Store.ltiRates();
    const k = Store.kpis();

    if (!rows.length) {
      document.querySelectorAll(".chart-box").forEach((el) => { el.innerHTML = empty("در بازه انتخابی داده‌ای نیست"); });
      document.getElementById("incTable").innerHTML = "";
      document.getElementById("incKpis").innerHTML = "";
      return;
    }

    const lost = rows.reduce((s2, r) => s2 + r.lostDays, 0);
    const near = rows.filter((r) => r.severity === "نزدیک به حادثه").length;
    document.getElementById("incKpis").innerHTML = `
      <div class="kpi-grid">
        ${kpi("حوادث بازه", faNum(rows.length, 0), "", "", rows.length ? "red" : "green")}
        ${kpi("حوادث ماه جاری", faNum(k.incCount, 0), "", "", "accent")}
        ${kpi("LTIFR (دوره)", faNum(rates.ltifr, 1), "", "", "purple", `نرخ تکرار: ${faNum(rates.fr, 1)}`)}
        ${kpi("روزهای از دست رفته", faNum(lost, 0), "روز", "", lost ? "amber" : "green")}
        ${kpi("نزدیک به حادثه", faNum(near, 0), "مورد", "", "blue", "فرصت یادگیری و پیشگیری")}
      </div>`;

    // روند
    const monSeries = Store.monthlySeries(rows, () => 1);
    const lostSeries = Store.monthlySeries(rows, (i) => i.lostDays);
    Charts.barChart(document.getElementById("iTrend"), {
      keys: monSeries.keys.map(monthLabelShort), series: [
        { name: "حوادث", data: monSeries.values, color: "#ef4444" },
        { name: "روزهای از دست رفته", data: lostSeries.values, color: "#f59e0b", yAxis: 1 },
      ], digits: 0, y2: true,
    });

    // پارتو
    const causeC = {};
    for (const i of rows) causeC[i.cause] = (causeC[i.cause] || 0) + 1;
    const causeData = Object.entries(causeC).map(([n, v]) => ({ name: n, value: v })).sort((a, b) => b.value - a.value);
    Charts.paretoChart(document.getElementById("iPareto"), { data: causeData });

    // ماتریس ریسک
    const sevIdx = { "جزئی": 1, "متوسط": 2, "جدی": 3, "بسیار جدی": 4 };
    const causeCount = {};
    for (const i of rows) if (i.severity !== "نزدیک به حادثه") causeCount[i.cause] = (causeCount[i.cause] || 0) + 1;
    const sorted = Object.entries(causeCount).sort((a, b) => b[1] - a[1]);
    const bandOf = {};
    const nCauses = sorted.length;
    sorted.forEach(([c, v], idx) => {
      const pct = nCauses ? idx / nCauses : 0;
      bandOf[c] = pct < 0.25 ? 4 : pct < 0.5 ? 3 : pct < 0.75 ? 2 : 1;
    });
    const pLabels = ["خیلی کم", "کم", "متوسط", "زیاد"];
    const sLabels = SEV_ORDER.slice(0, 4);
    const cells = {};
    for (const i of rows) {
      if (i.severity === "نزدیک به حادثه") continue;
      const x = sevIdx[i.severity] - 1;
      const y = (bandOf[i.cause] || 1) - 1;
      const key = x + "_" + y;
      cells[key] = cells[key] || { n: 0, score: 0 };
      cells[key].n++;
      cells[key].score = Math.max(cells[key].score, sevIdx[i.severity] * (bandOf[i.cause] || 1));
    }
    const mData = [];
    for (const key in cells) {
      const [x, y] = key.split("_").map(Number);
      mData.push([x, y, cells[key].score, cells[key].n]);
    }
    if (mData.length) {
      Charts.riskMatrixChart(document.getElementById("iMatrix"), { data: mData, xLabels: sLabels, yLabels: pLabels });
    } else {
      document.getElementById("iMatrix").innerHTML = empty("حوادث قابل ارزیابی (غیر از نزدیک به حادثه) در بازه نیست");
    }

    // بخش
    const deptC = {};
    for (const i of rows) deptC[i.dept] = (deptC[i.dept] || 0) + 1;
    Charts.donutChart(document.getElementById("iDeptD"), { data: Object.entries(deptC).sort((a, b) => b[1] - a[1]).map(([n, v]) => ({ name: n, value: v })) });

    // نوع
    const typeC = {};
    for (const i of rows) typeC[i.type] = (typeC[i.type] || 0) + 1;
    const tData = Object.entries(typeC).sort((a, b) => b[1] - a[1]);
    Charts.barChart(document.getElementById("iTypeD"), { keys: tData.map(([n]) => n), series: [{ name: "تعداد", data: tData.map(([, v]) => v), color: "#3b82f6" }], digits: 0 });
    Charts.get(document.getElementById("iTypeD")).setOption({
      xAxis: { axisLabel: { rotate: 30, interval: 0, color: Charts.C().text2, fontFamily: "'Vazirmatn'", fontSize: 10 } },
      series: [{ label: { show: true, position: "top", fontSize: 10, color: Charts.C().text2, fontFamily: "'Vazirmatn'", formatter: (p) => p.value ? faNum(p.value, 0) : "" } }],
    });

    // شدت
    const sevC = {};
    for (const i of rows) sevC[i.severity] = (sevC[i.severity] || 0) + 1;
    Charts.donutChart(document.getElementById("iSevD"), { data: SEV_ORDER.filter((s) => sevC[s]).map((s) => ({ name: s, value: sevC[s] })) });

    // شیفت
    const shiftC = {};
    for (const i of rows) shiftC[i.shift] = (shiftC[i.shift] || 0) + 1;
    Charts.donutChart(document.getElementById("iShiftD"), { data: Object.entries(shiftC).sort((a, b) => b[1] - a[1]).map(([n, v]) => ({ name: n || "نامشخص", value: v })) });

    // جدول
    const tbl = rows.slice().reverse();
    document.getElementById("incTable").innerHTML = `<thead><tr><th>تاریخ</th><th>نوع حادثه</th><th>شدت</th><th>عضو آسیب‌دیده</th><th>بخش</th><th>شیفت</th><th>روزهای از دست رفته</th><th>علت ریشه‌ای</th><th>اقدام اصلاحی</th></tr></thead><tbody>${
      tbl.map((i) => `<tr>
        <td>${i.parsed.label}</td><td>${i.type}</td><td>${sevBadge(i.severity)}</td><td>${i.body || "—"}</td><td>${i.dept}</td><td>${i.shift || "—"}</td>
        <td class="num">${i.lostDays ? faNum(i.lostDays, 0) : "—"}</td><td style="max-width:180px;white-space:normal">${i.cause}</td><td style="max-width:180px;white-space:normal">${i.action || "—"}</td></tr>`).join("")
    }</tbody>`;
  },
};

document.addEventListener("DOMContentLoaded", () => bootPage("incidents", "حوادث و تحلیل", "ثبت و تحلیل حوادث، علل ریشه‌ای، ماتریس ریسک و شاخص‌های ایمنی"));
