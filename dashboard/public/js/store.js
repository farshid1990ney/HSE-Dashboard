/* ============ لایه داده و محاسبات ============ */
"use strict";

/* داده داخلی (جاسازی‌شده) — برای کار بدون سرور یا باز کردن مستقیم فایل‌ها */
const EMBEDDED = (typeof window !== "undefined" && window.__EMBEDDED_DATA__) || null;

const WATER_PARAMS = ["pH", "TSS", "TDS", "COD", "BOD", "Pb", "Zn", "Cd", "Cu", "As", "Fe", "CN", "SO4", "Hardness"];

/* حد مجاز پیش‌فرض: point -> param -> {min, max} */
const DEFAULT_LIMITS = {
  "آب پروسه فلوتاسیون": {
    pH: { min: 6.5, max: 9.0 }, TSS: { max: 100 }, TDS: { max: 2500 }, COD: { max: 200 }, BOD: { max: 60 },
    Pb: { max: 2.0 }, Zn: { max: 5.0 }, Cd: { max: 0.2 }, Cu: { max: 2.0 }, As: { max: 0.5 },
    Fe: { max: 5.0 }, CN: { max: 0.5 }, SO4: { max: 1000 },
  },
  "آب استخر باطله": {
    pH: { min: 6.0, max: 9.0 }, TSS: { max: 50 }, TDS: { max: 2500 }, COD: { max: 100 }, BOD: { max: 30 },
    Pb: { max: 3.0 }, Zn: { max: 5.0 }, Cd: { max: 0.5 }, Cu: { max: 1.0 }, As: { max: 0.5 },
    Fe: { max: 3.0 }, CN: { max: 0.5 }, SO4: { max: 1000 },
  },
  "فاضلاب صنعتی": {
    pH: { min: 6.0, max: 9.0 }, TSS: { max: 60 }, TDS: { max: 2500 }, COD: { max: 200 }, BOD: { max: 80 },
    Pb: { max: 1.0 }, Zn: { max: 5.0 }, Cd: { max: 0.1 }, Cu: { max: 1.0 }, As: { max: 0.5 },
    Fe: { max: 3.0 }, CN: { max: 0.5 }, SO4: { max: 1000 },
  },
  "خروجی تصفیه‌خانه": {
    pH: { min: 6.5, max: 8.5 }, TSS: { max: 40 }, TDS: { max: 2000 }, COD: { max: 60 }, BOD: { max: 30 },
    Pb: { max: 1.0 }, Zn: { max: 2.0 }, Cd: { max: 0.1 }, Cu: { max: 1.0 }, As: { max: 0.1 },
    Fe: { max: 3.0 }, CN: { max: 0.1 }, SO4: { max: 400 },
  },
  "آب شرب": {
    pH: { min: 6.5, max: 8.5 }, TDS: { max: 1000 }, BOD: { max: 5 },
    Pb: { max: 0.01 }, Zn: { max: 3.0 }, Cd: { max: 0.003 }, Cu: { max: 2.0 }, As: { max: 0.01 },
    Fe: { max: 0.3 }, CN: { max: 0.07 }, SO4: { max: 250 }, Hardness: { max: 500 },
  },
  "آب خنک‌کننده": {
    pH: { min: 6.5, max: 9.0 }, TSS: { max: 30 }, TDS: { max: 1500 }, COD: { max: 75 }, BOD: { max: 20 },
    Pb: { max: 0.05 }, Zn: { max: 1.0 }, Cd: { max: 0.01 }, Cu: { max: 0.5 }, As: { max: 0.05 },
    Fe: { max: 0.3 }, CN: { max: 0.1 }, SO4: { max: 250 }, Hardness: { max: 350 },
  },
};

const Store = {
  state: { mode: "sample", urls: {}, datasets: {}, errors: {}, updated: null },
  water: [],      // ردیف‌های پردازش‌شده آب
  occmed: [],
  incidents: [],
  standards: [],  // ردیف‌های حدود مجاز از شیت
  limits: {},     // limits[point][param] = {min, max} (پیش‌فرض + شیت)
  settings: {},   // key -> value

  async fetchState() {
    try {
      const r = await fetch("api/data");
      if (!r.ok) throw new Error("HTTP " + r.status);
      this.state = await r.json();
      return true;
    } catch (e) {
      // سرور در دسترس نیست → استفاده از داده داخلی
      if (EMBEDDED) {
        this.state = {
          mode: "embedded", urls: {}, datasets: JSON.parse(JSON.stringify(EMBEDDED.datasets)),
          errors: {}, updated: EMBEDDED.updated,
        };
        return false;
      }
      throw e;
    }
  },

  async loadSample() {
    try {
      const r = await fetch("api/load-sample", { method: "POST" });
      const j = await r.json();
      await this.fetchState();
      return j;
    } catch (e) {
      // بدون سرور: بارگذاری محلی از داده داخلی
      if (EMBEDDED) {
        this.state = {
          mode: "embedded", urls: {}, datasets: JSON.parse(JSON.stringify(EMBEDDED.datasets)),
          errors: {}, updated: EMBEDDED.updated,
        };
        return { ok: true, mode: "embedded", offline: true };
      }
      throw e;
    }
  },

  async loadUrls(urls) {
    try {
      const r = await fetch("api/load", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ urls }) });
      const j = await r.json();
      await this.fetchState();
      return j;
    } catch (e) {
      throw new Error("سرور در دسترس نیست؛ برای اتصال به گوگل شیت سرور را اجرا کنید (node server/server.js)");
    }
  },

  async uploadDataset(dataset, text) {
    try {
      const r = await fetch("api/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ dataset, text }) });
      const j = await r.json();
      await this.fetchState();
      return j;
    } catch (e) {
      throw new Error("سرور در دسترس نیست؛ برای آپلود سرور را اجرا کنید (node server/server.js)");
    }
  },

  /* ---------- پردازش ---------- */
  process() {
    this.standards = (this.state.datasets.standards || []).map((r) => ({
      point: (r.sample_point || "").trim(), param: (r.parameter || "").trim(),
      min: num(r.min), max: num(r.max), unit: (r.unit || "").trim(), ref: (r.standard_ref || "").trim(),
    })).filter((s) => s.point && s.param);

    this.limits = JSON.parse(JSON.stringify(DEFAULT_LIMITS));
    for (const s of this.standards) {
      const L = this.limits[s.point] || (this.limits[s.point] = {});
      L[s.param] = { min: s.min, max: s.max, ref: s.ref };
    }

    this.settings = {};
    for (const r of this.state.datasets.settings || []) {
      if (r.key) this.settings[r.key.trim()] = (r.value || "").trim();
    }

    this.water = (this.state.datasets.water || []).map((r) => {
      const p = parseAnyDate(r.date);
      const point = (r.sample_point || "").trim() || "نامشخص";
      const values = {}, status = {};
      for (const param of WATER_PARAMS) {
        const v = num(r[param]);
        values[param] = v;
        if (v == null) { status[param] = null; continue; }
        const L = (this.limits[point] || {})[param];
        if (!L || (L.min == null && L.max == null)) { status[param] = "na"; continue; }
        if (L.max != null && v > L.max) status[param] = "alert";
        else if (L.min != null && v < L.min) status[param] = "alert";
        else if (L.max != null && v >= 0.9 * L.max) status[param] = "warn";
        else status[param] = "ok";
      }
      return { ...r, point, parsed: p, key: monthKeyOf(p), values, status };
    }).sort((a, b) => (a.parsed.g || 0) - (b.parsed.g || 0));

    this.occmed = (this.state.datasets.occmed || []).map((r) => {
      const p = parseAnyDate(r.date);
      return { ...r, parsed: p, key: monthKeyOf(p), bloodLead: num(r.blood_lead_ugdl), dept: (r.department || "").trim() || "نامشخص", type: (r.exam_type || "").trim() || "نامشخص", fitness: (r.fitness || "").trim() || "نامشخص" };
    }).sort((a, b) => (a.parsed.g || 0) - (b.parsed.g || 0));

    this.incidents = (this.state.datasets.incidents || []).map((r) => {
      const p = parseAnyDate(r.date);
      return {
        ...r, parsed: p, key: monthKeyOf(p),
        type: (r.incident_type || "").trim(), severity: (r.severity || "").trim(),
        body: (r.affected_body || "").trim(), dept: (r.department || "").trim() || "نامشخص",
        shift: (r.shift || "").trim(), lostDays: num(r.lost_days) || 0,
        cause: (r.root_cause || "").trim() || "نامشخص",
        action: (r.corrective_action || "").trim(),
      };
    }).sort((a, b) => (a.parsed.g || 0) - (b.parsed.g || 0));

    this.months = this.allMonths();
  },

  allMonths() {
    const set = new Set();
    for (const w of this.water) if (w.key !== "نامشخص") set.add(w.key);
    for (const i of this.incidents) if (i.key !== "نامشخص") set.add(i.key);
    return Array.from(set).sort();
  },

  limitFor(point, param) {
    return ((this.limits[point] || {})[param]) || null;
  },

  waterStatusBadge(st) {
    if (st === "ok") return { cls: "green", txt: "مطابق" };
    if (st === "warn") return { cls: "amber", txt: "نزدیک حد" };
    if (st === "alert") return { cls: "red", txt: "عدم انطباق" };
    return { cls: "gray", txt: "—" };
  },

  /* شاخص‌های کلیدی */
  kpis() {
    const nowKey = this.months.length ? this.months[this.months.length - 1] : null;
    const prevKey = this.months.length > 1 ? this.months[this.months.length - 2] : null;
    const waterNow = this.water.filter((w) => w.key === nowKey);
    const waterPrev = this.water.filter((w) => w.key === prevKey);
    const incNow = this.incidents.filter((i) => i.key === nowKey);
    const incPrev = this.incidents.filter((i) => i.key === prevKey);
    const occNow = this.occmed.filter((o) => o.key === nowKey);

    const compliance = (rows) => {
      let ok = 0, tot = 0;
      for (const w of rows) for (const p of WATER_PARAMS) {
        if (w.status[p] === "alert") { tot++; }
        else if (w.status[p] === "ok" || w.status[p] === "warn") { ok++; tot++; }
      }
      return tot ? Math.round((ok / tot) * 100) : null;
    };
    const cNow = compliance(waterNow), cPrev = compliance(waterPrev);

    const lostNow = incNow.reduce((s, i) => s + i.lostDays, 0);
    const lostPrev = incPrev.reduce((s, i) => s + i.lostDays, 0);

    const workforce = +this.settings.workforce_count || 0;
    const coverage = workforce ? Math.round(((occNow.length || 0) / workforce) * 100) : null;

    return {
      nowKey, prevKey,
      waterCount: waterNow.length, waterPrev: waterPrev.length,
      compliance: cNow, compliancePrev: cPrev,
      occCount: occNow.length, coverage,
      incCount: incNow.length, incPrev: incPrev.length,
      lostDays: lostNow, lostPrev: lostPrev,
      nearMiss: incNow.filter((i) => i.severity === "نزدیک به حادثه").length,
      alerts: waterNow.filter((w) => WATER_PARAMS.some((p) => w.status[p] === "alert")).length,
    };
  },

  ltiRates() {
    const m = this.incidents.filter((i) => i.key !== "نامشخص");
    const monthsSet = new Set(m.map((i) => i.key));
    const nMonths = Math.max(1, monthsSet.size);
    const hoursPerMonth = +this.settings.monthly_work_hours || 30000;
    const hours = hoursPerMonth * nMonths;
    const lti = m.filter((i) => i.lostDays > 0 && i.severity !== "نزدیک به حادثه").length;
    const all = m.length;
    const lostDays = m.reduce((s, i) => s + i.lostDays, 0);
    return {
      ltifr: hours ? (lti * 1e6 / hours) : 0,
      fr: hours ? (all * 1e6 / hours) : 0,
      sr: hours ? (lostDays * 1e6 / hours) : 0,
      lti, all, lostDays, nMonths,
    };
  },

  /* سری ماهانه یک شاخص از لیست ردیف‌ها */
  monthlySeries(rows, valueFn) {
    const map = {};
    for (const key of this.months) map[key] = 0;
    for (const r of rows) {
      if (r.key === "نامشخص") continue;
      const v = valueFn(r);
      map[r.key] = (map[r.key] || 0) + v;
    }
    return { keys: this.months, values: this.months.map((k) => map[k] || 0) };
  },
};

function num(v) {
  if (v == null) return null;
  const s = toEnDigits(String(v).trim()).replace(/,/g, "");
  if (s === "" || s === "-") return null;
  const n = parseFloat(s);
  return isNaN(n) ? null : n;
}
