# -*- coding: utf-8 -*-
"""ساخت فایل داده آزمایشی (Test_Data_HSE.xlsx) برای تست اتصال گوگل شیت
   سربرگ‌های فارسی + داده واقع‌گرایانه کارخانه فرآوری سرب و روی (فلوتاسیون)
   خروجی: dashboard/data/templates/Test_Data_HSE.xlsx (قابل دانلود و Import در گوگل شیت)"""
import os, random
import jdatetime
import datetime as dt
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

random.seed(777)

OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "data", "templates")
os.makedirs(OUT_DIR, exist_ok=True)
OUT = os.path.join(OUT_DIR, "Test_Data_HSE.xlsx")

DARK = "1F4E5F"
LIGHT = "EAF3F7"
thin = Side(style="thin", color="C9D4DA")
border = Border(left=thin, right=thin, top=thin, bottom=thin)

def jdate(d):
    jd = jdatetime.date.fromgregorian(date=d)
    return f"{jd.year}/{jd.month:02d}/{jd.day:02d}"

def style_sheet(ws, ncols, nrows):
    for c in range(1, ncols + 1):
        cell = ws.cell(row=1, column=c)
        cell.font = Font(bold=True, color="FFFFFF", name="Tahoma", size=11)
        cell.fill = PatternFill("solid", fgColor=DARK)
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = border
    for r in range(2, nrows + 2):
        for c in range(1, ncols + 1):
            cell = ws.cell(row=r, column=c)
            cell.font = Font(name="Tahoma", size=10)
            cell.border = border
            if (r - 1) % 2 == 0:
                cell.fill = PatternFill("solid", fgColor=LIGHT)
    for i in range(1, ncols + 1):
        ws.column_dimensions[get_column_letter(i)].width = 16
    ws.freeze_panes = "A2"
    ws.sheet_view.rightToLeft = True

wb = Workbook()

# ============================================================
# ۱) آزمایشات آب — ۱۰ ماه، ۶ نقطه
# ============================================================
ws = wb.active
ws.title = "آزمایشات آب"
WATER_H = ["تاریخ", "نقطه نمونه‌برداری", "pH", "TSS (mg/L)", "TDS (mg/L)", "COD (mg/L)", "BOD (mg/L)",
           "سرب (mg/L)", "روی (mg/L)", "کادمیوم (mg/L)", "مس (mg/L)", "آرسنیک (mg/L)",
           "آهن (mg/L)", "سیانید (mg/L)", "سولفات (mg/L)", "سختی (mg/L)"]
ws.append(WATER_H)

POINTS = ["آب پروسه فلوتاسیون", "آب استخر باطله", "فاضلاب صنعتی", "خروجی تصفیه‌خانه", "آب شرب", "آب خنک‌کننده"]
# سطح معمول هر نقطه (کسر از حد مجاز)
FACTOR = {"آب پروسه فلوتاسیون": 0.55, "آب استخر باطله": 0.6, "فاضلاب صنعتی": 0.62,
          "خروجی تصفیه‌خانه": 0.5, "آب شرب": 0.42, "آب خنک‌کننده": 0.5}
# حد مجاز هر پارامتر (برای تولید مقادیر واقع‌گرایانه)
LIM = {
    "pH":  (6.5, 9.0), "TSS": 100, "TDS": 2500, "COD": 200, "BOD": 60,
    "Pb": 2.0, "Zn": 5.0, "Cd": 0.2, "Cu": 2.0, "As": 0.5,
    "Fe": 5.0, "CN": 0.5, "SO4": 1000, "Hardness": 500,
}
BASE = {"pH": 7.6, "TSS": 45, "TDS": 900, "COD": 80, "BOD": 25,
        "Pb": 0.6, "Zn": 4.0, "Cd": 0.06, "Cu": 0.5, "As": 0.08,
        "Fe": 1.2, "CN": 0.15, "SO4": 350, "Hardness": 250}
PARAM_ORDER = ["pH", "TSS", "TDS", "COD", "BOD", "Pb", "Zn", "Cd", "Cu", "As", "Fe", "CN", "SO4", "Hardness"]

water_rows = []
for i in range(10):  # ۱۰ ماه اخیر تا ۱۴۰۵/۰۵
    m_abs = (1404 * 12 + 5) - i   # i=0 → ۱۴۰۵/۰۵ (ماه جاری)
    jy, jm = divmod(m_abs - 1, 12)
    jy += 1; jm += 1
    d = jdatetime.date(jy, jm, random.randint(5, 25)).togregorian()
    for p in POINTS:
        row = [jdate(d), p]
        for param in PARAM_ORDER:
            if param == "pH":
                lo, hi = LIM["pH"]
                v = random.uniform(lo + 0.2, hi - 0.2)
                if random.random() < 0.04:
                    v = random.uniform(5.8, lo - 0.1) if random.random() < 0.5 else random.uniform(hi + 0.1, hi + 0.6)
                row.append(round(v, 1))
            else:
                hi = LIM[param]
                v = hi * FACTOR[p] * random.uniform(0.55, 1.3)
                if random.random() < 0.04:
                    v = hi * random.uniform(1.06, 1.45)
                row.append(round(v, 2))
        water_rows.append(row)
for r in water_rows:
    ws.append(r)
style_sheet(ws, len(WATER_H), len(water_rows))
print("آزمایشات آب:", len(water_rows), "ردیف")

# ============================================================
# ۲) معاینات طب کار
# ============================================================
ws2 = wb.create_sheet("معاینات طب کار")
OCC_H = ["تاریخ", "نوع معاینه", "کد پرسنل", "نام و نام خانوادگی", "بخش", "سرب خون (µg/dL)", "وضعیت تناسب", "توضیحات"]
ws2.append(OCC_H)

DEPTS = ["واحد فلوتاسیون", "سنگ‌شکن و آسیاب", "واحد متالورژی", "آزمایشگاه کنترل کیفیت", "نگهداری و تعمیرات", "تصفیه‌خانه و محیط زیست", "اداری و پشتیبانی"]
EXAM_TYPES = ["بدو استخدام", "دوره‌ای", "بازگشت به کار", "پایش شغلی"]
FIRST = ["علی", "رضا", "حسین", "محمد", "مهدی", "امیر", "حامد", "سعید", "مجید", "حمید", "کاظم", "یوسف", "فرهاد", "بهرام", "ناصر"]
LAST = ["محمدی", "حسینی", "رضایی", "کریمی", "جعفری", "موسوی", "اکبری", "قاسمی", "نوری", "صادقی", "عظیمی", "رستمی", "شفیعی", "قربانی", "سلطانی"]
BASE_PB = {"واحد فلوتاسیون": 18, "سنگ‌شکن و آسیاب": 14, "واحد متالورژی": 24, "آزمایشگاه کنترل کیفیت": 8,
           "نگهداری و تعمیرات": 12, "تصفیه‌خانه و محیط زیست": 10, "اداری و پشتیبانی": 5}

occ_rows = []
used_names = set()
d = jdatetime.date(1404, 8, 1).togregorian()
while d <= dt.date(2026, 8, 14):
    for _ in range(random.randint(3, 6)):
        et = random.choice(EXAM_TYPES)
        dept = random.choice(DEPTS)
        if et == "پایش شغلی" and dept not in ("واحد فلوتاسیون", "سنگ‌شکن و آسیاب", "واحد متالورژی"):
            dept = random.choice(["واحد فلوتاسیون", "سنگ‌شکن و آسیاب", "واحد متالورژی"])
        name = random.choice(FIRST) + " " + random.choice(LAST)
        while name in used_names:
            name = random.choice(FIRST) + " " + random.choice(LAST)
        used_names.add(name)
        bp = BASE_PB[dept] * random.uniform(0.6, 1.6)
        if random.random() < 0.06:
            bp = random.uniform(41, 60)
        if et == "بدو استخدام":
            bp = random.uniform(3, 14)
        fit = "مناسب"
        note = ""
        if bp > 40:
            fit = random.choice(["مناسب با محدودیت", "نامناسب"])
            note = "ارجاع به پزشک متخصص طب کار"
        elif random.random() < 0.05:
            fit = "مناسب با محدودیت"
            note = "پایش مجدد پس از ۳ ماه"
        occ_rows.append([jdate(d), et, f"E-{random.randint(100, 999)}", name, dept, round(bp, 1), fit, note])
    d += dt.timedelta(days=30)
for r in occ_rows:
    ws2.append(r)
style_sheet(ws2, len(OCC_H), len(occ_rows))
print("معاینات طب کار:", len(occ_rows), "ردیف")

# ============================================================
# ۳) حوادث
# ============================================================
ws3 = wb.create_sheet("حوادث")
INC_H = ["تاریخ", "نوع حادثه", "شدت", "عضو آسیب‌دیده", "بخش", "شیفت", "روزهای از دست رفته", "علت ریشه‌ای", "اقدام اصلاحی"]
ws3.append(INC_H)

ACC_TYPES = ["بریدگی و زخم", "سقوط از ارتفاع", "گیرکردگی در ماشین‌آلات", "سوختگی شیمیایی", "آسیب چشم بر اثر ذرات",
             "کمردرد و آسیب عضلانی‌اسکلتی", "استنشاق گردوغبار و گاز", "حادثه ترافیکی", "نزدیک به حادثه"]
SEV = {"جزئی": (0, 1), "متوسط": (2, 9), "جدی": (10, 45), "بسیار جدی": (46, 120)}
CAUSES = ["عدم استفاده از تجهیزات حفاظت فردی", "نقص فنی و نگهداری ناقص", "عدم رعایت دستورالعمل کاری",
          "شرایط نامناسب محیط کار", "آموزش و مهارت ناکافی", "خطای انسانی و خستگی", "نبودن علائم و حفاظ‌ها"]
FIXES = ["تأمین و الزام استفاده از PPE", "اصلاح و تعمیر تجهیزات", "بازنگری دستورالعمل و آموزش",
         "بهسازی محیط کار", "برگزاری دوره آموزشی", "کنترل ساعات کار و استراحت", "نصب علائم و حفاظ‌ها"]
BODIES = ["دست", "پا", "چشم", "سر", "کمر", "سیستم تنفسی", "پوست", "انگشتان"]

inc_rows = []
d = jdatetime.date(1404, 7, 1).togregorian()
end = jdatetime.date(1405, 5, 22).togregorian()
while d <= end:
    d += dt.timedelta(days=random.randint(3, 20))
    if d > end: break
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
    inc_rows.append([jdate(d), atype, sev, random.choice(BODIES), dept, shift, lost, CAUSES[ci], FIXES[ci]])
for r in inc_rows:
    ws3.append(r)
style_sheet(ws3, len(INC_H), len(inc_rows))
print("حوادث:", len(inc_rows), "ردیف")

# ============================================================
# ۴) حدود مجاز (سفارشی — برای تست override)
# ============================================================
ws4 = wb.create_sheet("حدود مجاز")
LIM_H = ["نقطه نمونه‌برداری", "پارامتر", "واحد", "حداقل", "حداکثر", "مرجع"]
ws4.append(LIM_H)
custom_limits = [
    ["خروجی تصفیه‌خانه", "سرب", "mg/L", "", 0.5, "استاندارد تخلیه داخلی"],
    ["خروجی تصفیه‌خانه", "COD", "mg/L", "", 50, "استاندارد تخلیه داخلی"],
    ["خروجی تصفیه‌خانه", "روی", "mg/L", "", 2.0, "استاندارد تخلیه داخلی"],
    ["آب شرب", "سرب", "mg/L", "", 0.01, "استاندارد ملی شرب"],
    ["آب شرب", "pH", "-", 6.5, 8.5, "استاندارد ملی شرب"],
    ["آب استخر باطله", "سرب", "mg/L", "", 3.0, "استاندارد پایش استخر"],
    ["آب پروسه فلوتاسیون", "pH", "-", 6.5, 9.0, "داخلی"],
]
for r in custom_limits:
    ws4.append(r)
style_sheet(ws4, len(LIM_H), len(custom_limits))
print("حدود مجاز:", len(custom_limits), "ردیف")

# ============================================================
# ۵) تنظیمات
# ============================================================
ws5 = wb.create_sheet("تنظیمات")
SET_H = ["کلید", "مقدار", "توضیحات"]
ws5.append(SET_H)
settings = [
    ["plant_name", "کارخانه فرآوری سرب و روی (فلوتاسیون) — داده آزمایشی", "نام واحد"],
    ["workforce_count", "187", "تعداد کل پرسنل"],
    ["monthly_work_hours", "33000", "ساعت کار کل در ماه"],
    ["blood_lead_limit", "40", "حد مجاز سرب خون (µg/dL)"],
]
for r in settings:
    ws5.append(r)
style_sheet(ws5, len(SET_H), len(settings))
print("تنظیمات:", len(settings), "ردیف")

wb.save(OUT)
print("ذخیره شد:", OUT, f"({os.path.getsize(OUT)//1024} KB)")
