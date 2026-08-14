/* ============ تقویم جلالی (شمسی) — الگوریتم استاندارد jalaali-js ============ */
"use strict";

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const EN_DIGITS = "0123456789";

const MONTHS_FA = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const WEEKDAYS_FA = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];

const Jalali = (() => {
  const breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  const div = (a, b) => ~~(a / b);
  const mod = (a, b) => a - ~~(a / b) * b;

  function jalCal(jy) {
    const bl = breaks.length;
    const gy = jy + 621;
    let leapJ = -14, jp = breaks[0], jump = 0;
    for (let i = 1; i < bl; i += 1) {
      const jm = breaks[i];
      jump = jm - jp;
      if (jy < jm) break;
      leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
      jp = jm;
    }
    let n = jy - jp;
    leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
    if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
    const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
    const march = 20 + leapJ - leapG;
    if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
    let leap = mod(mod(n + 1, 33) - 1, 4);
    if (leap === -1) leap = 4;
    return { leap, gy, march };
  }

  function g2d(gy, gm, gd) {
    let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4)
      + div(153 * mod(gm + 9, 12) + 2, 5)
      + gd - 34840408;
    d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
    return d;
  }

  function d2g(jdn) {
    let j = 4 * jdn + 139361631;
    j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
    const i = div(mod(j, 1461), 4) * 5 + 308;
    const gd = div(mod(i, 153), 5) + 1;
    const gm = mod(div(i, 153), 12) + 1;
    const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
    return { gy, gm, gd };
  }

  function d2j(jdn) {
    const gy = d2g(jdn).gy;
    let jy = gy - 621;
    const r = jalCal(jy);
    const jdn1f = g2d(gy, 3, r.march);
    let jd, jm, k = jdn - jdn1f;
    if (k >= 0) {
      if (k <= 185) { jm = 1 + div(k, 31); jd = mod(k, 31) + 1; return { jy, jm, jd }; }
      k -= 186;
    } else {
      jy -= 1;
      k += 179;
      if (r.leap === 1) k += 1;
    }
    jm = 7 + div(k, 30);
    jd = mod(k, 30) + 1;
    return { jy, jm, jd };
  }

  function j2d(jy, jm, jd) {
    const r = jalCal(jy);
    return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
  }

  return {
    toGregorian(jy, jm, jd) {
      const { gy, gm, gd } = d2g(j2d(jy, jm, jd));
      return { gy, gm, gd };
    },
    fromGregorian(gy, gm, gd) {
      return d2j(g2d(gy, gm, gd));
    },
    monthLength(jy, jm) {
      if (jm <= 6) return 31;
      if (jm <= 11) return 30;
      return this.isLeap(jy) ? 30 : 29;
    },
    isLeap(jy) {
      // سال کبیسه = باقیمانده محاسبه‌شده صفر باشد (روش jalCalLeap استاندارد)
      let jp = breaks[0];
      for (let i = 1; i < breaks.length; i += 1) {
        if (jy < breaks[i]) break;
        jp = breaks[i];
      }
      const n = jy - jp;
      let leap = mod(mod(n + 1, 33) - 1, 4);
      if (leap === -1) leap = 4;
      return leap === 0;
    },
  };
})();

/* ---------- ابزار کمکی ---------- */
function toEnDigits(str) {
  return String(str).replace(/[۰-۹]/g, (c) => EN_DIGITS[FA_DIGITS.indexOf(c)]);
}
function toFaDigits(num) {
  return String(num).replace(/[0-9]/g, (c) => FA_DIGITS[EN_DIGITS.indexOf(c)]);
}
function faNum(x, digits) {
  if (x == null) return "—";
  const n = typeof x === "number" ? x : parseFloat(String(x).replace(/,/g, ""));
  if (isNaN(n)) return toFaDigits(String(x));
  const s = Number.isInteger(n) ? String(n) : n.toFixed(digits == null ? 1 : digits);
  return toFaDigits(s);
}

/* تبدیل رشته تاریخ (شمسی یا میلادی) به شیء استاندارد
   ورودی: "1403/04/15" یا "2024-07-05" یا با ارقام فارسی
   خروجی: { g: Date, jy, jm, jd, label, valid } */
function parseAnyDate(str) {
  const s = toEnDigits(String(str || "").trim());
  if (!s) return { valid: false };
  const m = s.match(/^(\d{4})[\s/\-.](\d{1,2})[\s/\-.](\d{1,2})$/);
  if (!m) return { valid: false, raw: s };
  let y = +m[1], mo = +m[2], d = +m[3];
  let gy, gm, gd, jy, jm, jd;
  if (y < 1500) { // شمسی (سال‌های ۱۴xx)
    jy = y; jm = mo; jd = d;
    if (jm < 1 || jm > 12 || jd < 1 || jd > Jalali.monthLength(jy, jm)) return { valid: false, raw: s };
    const g = Jalali.toGregorian(jy, jm, jd);
    gy = g.gy; gm = g.gm; gd = g.gd;
  } else { // میلادی
    gy = y; gm = mo; gd = d;
    const j = Jalali.fromGregorian(gy, gm, gd);
    jy = j.jy; jm = j.jm; jd = j.jd;
  }
  const dt = new Date(Date.UTC(gy, gm - 1, gd, 12, 0, 0));
  return { valid: true, g: dt, jy, jm, jd, label: `${faNum(jd)} ${MONTHS_FA[jm - 1]} ${faNum(jy)}` };
}

function monthKeyOf(parsed) {
  return parsed.valid ? `${parsed.jy}/${String(parsed.jm).padStart(2, "0")}` : "نامشخص";
}
function monthLabel(key) {
  const m = key.match(/^(\d+)\/(\d+)$/);
  if (!m) return key;
  return `${MONTHS_FA[+m[2] - 1]} ${faNum(m[1])}`;
}
function monthLabelShort(key) {
  const m = key.match(/^(\d+)\/(\d+)$/);
  if (!m) return key;
  return `${MONTHS_FA[+m[2] - 1]}`;
}

function todayJalali() {
  const n = new Date();
  return Jalali.fromGregorian(n.getFullYear(), n.getMonth() + 1, n.getDate());
}
function todayKey() {
  const t = todayJalali();
  return `${t.jy}/${String(t.jm).padStart(2, "0")}`;
}
