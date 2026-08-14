# -*- coding: utf-8 -*-
"""تولید داده‌های نمونه واقع‌گرایانه برای داشبورد HSE کارخانه فرآوری سرب و روی
   بازه: ۱۴۰۳/۰۶ تا ۱۴۰۵/۰۵ (۲۴ ماه — تا ماه جاری)"""
import csv, random, os
import jdatetime
import datetime as dt

random.seed(1402)

OUT = os.path.join(os.path.dirname(__file__), "..", "data", "sample")
os.makedirs(OUT, exist_ok=True)

def jdate(d):
    jd = jdatetime.date.fromgregorian(date=d)
    return f"{jd.year}/{jd.month:02d}/{jd.day:02d}"

# ---------- پارامترها و حد مجاز ----------
POINTS = ["آب پروسه فلوتاسیون", "آب استخر باطله", "فاضلاب صنعتی", "خروجی تصفیه‌خانه", "آب شرب", "آب خنک‌کننده"]

LIMITS = {
    "pH":       (None, {"آب پروسه فلوتاسیون": (6.5, 9.0), "آب استخر باطله": (6.0, 9.0), "فاضلاب صنعتی": (6.0, 9.0),
                        "خروجی تصفیه‌خانه": (6.5, 8.5), "آب شرب": (6.5, 8.5), "آب خنک‌کننده": (6.5, 9.0)}),
    "TSS":      (100,  {"آب پروسه فلوتاسیون": 100, "آب استخر باطله": 50, "فاضلاب صنعتی": 60, "خروجی تصفیه‌خانه": 40, "آب شرب": None, "آب خنک‌کننده": 30}),
    "TDS":      (1500, {"آب پروسه فلوتاسیون": 2500, "آب استخر باطله": 2500, "فاضلاب صنعتی": 2500, "خروجی تصفیه‌خانه": 2000, "آب شرب": 1000, "آب خنک‌کننده": 1500}),
    "COD":      (120,  {"آب پروسه فلوتاسیون": 200, "آب استخر باطله": 100, "فاضلاب صنعتی": 200, "خروجی تصفیه‌خانه": 60, "آب شرب": None, "آب خنک‌کننده": 75}),
    "BOD":      (40,   {"آب پروسه فلوتاسیون": 60, "آب استخر باطله": 30, "فاضلاب صنعتی": 80, "خروجی تصفیه‌خانه": 30, "آب شرب": None, "آب خنک‌کننده": 20}),
    "Pb":       (0.8,  {"آب پروسه فلوتاسیون": 2.0, "آب استخر باطله": 3.0, "فاضلاب صنعتی": 1.0, "خروجی تصفیه‌خانه": 1.0, "آب شرب": 0.01, "آب خنک‌کننده": 0.05}),
    "Zn":       (3.5,  {"آب پروسه فلوتاسیون": 5.0, "آب استخر باطله": 5.0, "فاضلاب صنعتی": 5.0, "خروجی تصفیه‌خانه": 2.0, "آب شرب": 3.0, "آب خنک‌کننده": 1.0}),
    "Cd":       (0.05, {"آب پروسه فلوتاسیون": 0.2, "آب استخر باطله": 0.5, "فاضلاب صنعتی": 0.1, "خروجی تصفیه‌خانه": 0.1, "آب شرب": 0.003, "آب خنک‌کننده": 0.01}),
    "Cu":       (0.5,  {"آب پروسه فلوتاسیون": 2.0, "آب استخر باطله": 1.0, "فاضلاب صنعتی": 1.0, "خروجی تصفیه‌خانه": 1.0, "آب شرب": 2.0, "آب خنک‌کننده": 0.5}),
    "As":       (0.06, {"آب پروسه فلوتاسیون": 0.5, "آب استخر باطله": 0.5, "فاضلاب صنعتی": 0.5, "خروجی تصفیه‌خانه": 0.1, "آب شرب": 0.01, "آب خنک‌کننده": 0.05}),
    "Fe":       (1.2,  {"آب پروسه فلوتاسیون": 5.0, "آب استخر باطله": 3.0, "فاضلاب صنعتی": 3.0, "خروجی تصفیه‌خانه": 3.0, "آب شرب": 0.3, "آب خنک‌کننده": 0.3}),
    "CN":       (0.12, {"آب پروسه فلوتاسیون": 0.5, "آب استخر باطله": 0.5, "فاضلاب صنعتی": 0.5, "خروجی تصفیه‌خانه": 0.1, "آب شرب": 0.07, "آب خنک‌کننده": 0.1}),
    "SO4":      (450,  {"آب پروسه فلوتاسیون": 1000, "آب استخر باطله": 1000, "فاضلاب صنعتی": 1000, "خروجی تصفیه‌خانه": 400, "آب شرب": 250, "آب خنک‌کننده": 250}),
    "Hardness": (280,  {"آب پروسه فلوتاسیون": None, "آب استخر باطله": None, "فاضلاب صنعتی": None, "خروجی تصفیه‌خانه": None, "آب شرب": 500, "آب خنک‌کننده": 350}),
}
PARAMS = list(LIMITS.keys())

# سطح معمول هر نقطه نسبت به حد مجاز (کسر از حد)
FACTOR = {"آب پروسه فلوتاسیون": 0.55, "آب استخر باطله": 0.6, "فاضلاب صنعتی": 0.62,
          "خروجی تصفیه‌خانه": 0.5, "آب شرب": 0.42, "آب خنک‌کننده": 0.5}

# ---------- ۱) آزمایشات آب: ۲۴ ماه شمسی از ۱۴۰۳/۰۶ تا ۱۴۰۵/۰۵ ----------
water_rows = []
for i in range(24):
    m_abs = (1404 * 12 + 5) - i          # شماره مطلق ماه (از ۱۴۰۵/۰۵ به عقب)
    jy, jm = divmod(m_abs - 1, 12)
    jy += 1; jm += 1
    day = random.randint(1, 25)
    d = jdatetime.date(jy, jm, min(day, 29)).togregorian()
    for p in POINTS:
        row = {"date": jdate(d), "sample_point": p}
        for param in PARAMS:
            unit, lims = LIMITS[param]
            hi = lims[p] if isinstance(lims, dict) else None
            if isinstance(lims, dict):
                hi = lims[p]
            if param == "pH":
                lo, hi = lims[p]
                v = random.uniform(lo + 0.15, hi - 0.15)
                if random.random() < 0.03:  # خارج از بازه
                    v = random.uniform(5.6, lo - 0.1) if random.random() < 0.5 else random.uniform(hi + 0.1, hi + 0.8)
                row[param] = round(v, 1)
                continue
            if hi is None:
                # بدون حد مجاز: مقدار معمول
                base = LIMITS[param][0]
                v = base * FACTOR[p] * random.uniform(0.6, 1.4)
                row[param] = round(v, 2)
                continue
            v = hi * FACTOR[p] * random.uniform(0.6, 1.35)
            if random.random() < 0.04:      # عدم انطباق واقعی
                v = hi * random.uniform(1.06, 1.5)
            row[param] = round(v, 2 if param != "pH" else 1)
        water_rows.append(row)

with open(os.path.join(OUT, "water.csv"), "w", newline="", encoding="utf-8-sig") as f:
    w = csv.DictWriter(f, fieldnames=["date", "sample_point"] + PARAMS)
    w.writeheader(); w.writerows(water_rows)
print("water rows:", len(water_rows))

# ---------- ۲) معاینات طب کار: از ۱۴۰۲/۱۰ تا ۱۴۰۵/۰۵ ----------
DEPTS = ["واحد فلوتاسیون", "سنگ‌شکن و آسیاب", "واحد متالورژی", "آزمایشگاه کنترل کیفیت", "نگهداری و تعمیرات", "تصفیه‌خانه و محیط زیست", "اداری و پشتیبانی"]
EXAM_TYPES = ["بدو استخدام", "دوره‌ای", "بازگشت به کار", "پایش شغلی"]
first_names = ["علی", "رضا", "حسین", "محمد", "مهدی", "امیر", "حامد", "سعید", "مجید", "حمید", "کاظم", "یوسف", "فرهاد", "بهرام", "ناصر", "غلامرضا"]
last_names = ["محمدی", "حسینی", "رضایی", "کریمی", "جعفری", "موسوی", "اکبری", "قاسمی", "نوری", "صادقی", "عظیمی", "رستمی", "شفیعی", "قربانی", "سلطانی", "توکلی"]

occ_rows = []
d = dt.date(2023, 10, 1)
while d <= dt.date(2026, 8, 14):
    n = random.randint(4, 9)
    for _ in range(n):
        et = random.choice(EXAM_TYPES)
        dept = random.choice(DEPTS)
        if et == "پایش شغلی" and dept not in ("واحد فلوتاسیون", "سنگ‌شکن و آسیاب", "واحد متالورژی"):
            dept = random.choice(["واحد فلوتاسیون", "سنگ‌شکن و آسیاب", "واحد متالورژی"])
        code = f"E-{random.randint(100, 999)}"
        name = random.choice(first_names) + " " + random.choice(last_names)
        base_pb = {"واحد فلوتاسیون": 18, "سنگ‌شکن و آسیاب": 14, "واحد متالورژی": 24,
                   "آزمایشگاه کنترل کیفیت": 8, "نگهداری و تعمیرات": 12,
                   "تصفیه‌خانه و محیط زیست": 10, "اداری و پشتیبانی": 5}[dept]
        bp = base_pb * random.uniform(0.6, 1.6)
        if random.random() < 0.05:
            bp = random.uniform(41, 62)
        if et == "بدو استخدام":
            bp = random.uniform(3, 15)
        fit = "مناسب"
        if bp > 40:
            fit = random.choice(["مناسب با محدودیت", "نامناسب"])
        elif random.random() < 0.05:
            fit = "مناسب با محدودیت"
        occ_rows.append({
            "date": jdate(d), "exam_type": et, "employee_code": code, "employee_name": name,
            "department": dept, "blood_lead_ugdl": round(bp, 1), "fitness": fit, "notes": "",
        })
    d += dt.timedelta(days=28)

with open(os.path.join(OUT, "occmed.csv"), "w", newline="", encoding="utf-8-sig") as f:
    w = csv.DictWriter(f, fieldnames=["date", "exam_type", "employee_code", "employee_name", "department", "blood_lead_ugdl", "fitness", "notes"])
    w.writeheader(); w.writerows(occ_rows)
print("occmed rows:", len(occ_rows), "| last:", occ_rows[-1]["date"])

# ---------- ۳) حوادث: ۱۴۰۳/۰۴ تا ۱۴۰۵/۰۵ ----------
ACC_TYPES = ["بریدگی و زخم", "سقوط از ارتفاع", "گیرکردگی در ماشین‌آلات", "سوختگی شیمیایی", "آسیب چشم بر اثر ذرات", "کمردرد و آسیب عضلانی‌اسکلتی", "استنشاق گردوغبار و گاز", "حادثه ترافیکی", "نزدیک به حادثه"]
SEV = {"جزئی": (0, 1), "متوسط": (2, 9), "جدی": (10, 45), "بسیار جدی": (46, 120)}
CAUSES = ["عدم استفاده از تجهیزات حفاظت فردی", "نقص فنی و نگهداری ناقص", "عدم رعایت دستورالعمل کاری", "شرایط نامناسب محیط کار", "آموزش و مهارت ناکافی", "خطای انسانی و خستگی", "نبودن علائم و حفاظ‌ها"]
FIXES = ["تأمین و الزام استفاده از PPE", "اصلاح و تعمیر تجهیزات", "بازنگری دستورالعمل و آموزش", "بهسازی محیط کار", "برگزاری دوره آموزشی", "کنترل ساعات کار و استراحت", "نصب علائم و حفاظ‌ها"]
BODIES = ["دست", "پا", "چشم", "سر", "کمر", "سیستم تنفسی", "پوست", "انگشتان"]

inc_rows = []
d = jdatetime.date(1403, 4, 3).togregorian()
end_d = jdatetime.date(1405, 5, 25).togregorian()
while d <= end_d:
    d += dt.timedelta(days=random.randint(4, 24))
    if d > end_d: break
    atype = random.choice(ACC_TYPES)
    if atype == "نزدیک به حادثه":
        sev = "نزدیک به حادثه"; lost = 0
    else:
        sev = random.choices(list(SEV.keys()), weights=[55, 30, 12, 3])[0]
        lo, hi = SEV[sev]
        lost = random.randint(lo, hi)
    dept = random.choice(DEPTS)
    shift = random.choices(["صبح", "عصر", "شب", "رسمی"], weights=[45, 25, 20, 10])[0]
    ci = random.randrange(len(CAUSES))
    inc_rows.append({
        "date": jdate(d), "incident_type": atype, "severity": sev, "affected_body": random.choice(BODIES),
        "department": dept, "shift": shift, "lost_days": lost, "root_cause": CAUSES[ci],
        "corrective_action": FIXES[ci],
    })

with open(os.path.join(OUT, "incidents.csv"), "w", newline="", encoding="utf-8-sig") as f:
    w = csv.DictWriter(f, fieldnames=["date", "incident_type", "severity", "affected_body", "department", "shift", "lost_days", "root_cause", "corrective_action"])
    w.writeheader(); w.writerows(inc_rows)
print("incident rows:", len(inc_rows), "| last:", inc_rows[-1]["date"])

# ---------- ۴) تنظیمات نمونه ----------
with open(os.path.join(OUT, "settings.csv"), "w", newline="", encoding="utf-8-sig") as f:
    w = csv.writer(f)
    w.writerow(["key", "value", "description"])
    w.writerow(["workforce_count", "187", "تعداد کل پرسنل"])
    w.writerow(["monthly_work_hours", "33000", "ساعت کار کل در ماه"])
    w.writerow(["blood_lead_limit", "40", "حد مجاز سرب خون (µg/dL)"])
    w.writerow(["near_miss_target", "8", "هدف ماهانه گزارش نزدیک به حادثه"])
    w.writerow(["plant_name", "کارخانه فرآوری سرب و روی (فلوتاسیون)", "نام واحد"])
print("done")
