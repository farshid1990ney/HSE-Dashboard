# -*- coding: utf-8 -*-
"""ساخت فایل قالب اکسل (الگوی گوگل شیت) + فایل‌های CSV قالب"""
import csv, os
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

BASE = os.path.join(os.path.dirname(__file__), "..", "data", "templates")
os.makedirs(BASE, exist_ok=True)

DARK = "1F4E5F"   # سربرگ
LIGHT = "EAF3F7"  # ردیف نمونه
NOTE = "FFF3D6"   # یادداشت
BLUE = "2563EB"

thin = Side(style="thin", color="C9D4DA")
border = Border(left=thin, right=thin, top=thin, bottom=thin)

def style_header(ws, row, ncols, fill=DARK):
    for c in range(1, ncols + 1):
        cell = ws.cell(row=row, column=c)
        cell.font = Font(bold=True, color="FFFFFF", name="Tahoma", size=11)
        cell.fill = PatternFill("solid", fgColor=fill)
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = border

def add_rows(ws, start, data_rows, ncols):
    for i, r in enumerate(data_rows):
        for c in range(1, ncols + 1):
            cell = ws.cell(row=start + i, column=c, value=r[c - 1])
            cell.font = Font(name="Tahoma", size=10)
            cell.border = border
            if i % 2 == 0:
                cell.fill = PatternFill("solid", fgColor=LIGHT)

def set_widths(ws, widths):
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w

wb = Workbook()

# ============ راهنما ============
ws = wb.active
ws.title = "راهنما"
ws.sheet_view.rightToLeft = True
ws.column_dimensions["A"].width = 4
ws.column_dimensions["B"].width = 110
ws.column_dimensions["C"].width = 90

title = ws.cell(row=2, column=2, value="راهنمای استفاده از قالب داشبورد HSE — کارخانه فرآوری سرب و روی")
title.font = Font(bold=True, size=16, color=DARK)
ws.cell(row=3, column=2, value="نسخه ۱ — این فایل را در گوگل شیت آپلود کنید (File > Import > Upload) یا جدول‌ها را کپی کنید")
ws.cell(row=3, column=2).font = Font(size=11, italic=True, color="666666")

guide = [
    ("۱) برگه «آزمایشات آب»", "هر ردیف = یک نمونه‌برداری. تاریخ به شمسی (۱۴۰۳/۰۴/۱۵) یا میلادی (2024-07-05) بنویسید. نقطه نمونه‌برداری از لیست: آب پروسه فلوتاسیون، آب استخر باطله، فاضلاب صنعتی، خروجی تصفیه‌خانه، آب شرب، آب خنک‌کننده. مقادیر با واحد mg/L (pH بدون واحد).", ""),
    ("۲) برگه «معاینات طب کار»", "هر ردیف = یک معاینه. نوع معاینه: بدو استخدام / دوره‌ای / بازگشت به کار / پایش شغلی. سرب خون بر حسب µg/dL. وضعیت تناسب: مناسب / مناسب با محدودیت / نامناسب.", ""),
    ("۳) برگه «حوادث»", "هر ردیف = یک حادثه یا نزدیک به حادثه. شدت: جزئی / متوسط / جدی / بسیار جدی / نزدیک به حادثه. روزهای کاری از دست رفته را بنویسید (برای نزدیک به حادثه صفر).", ""),
    ("۴) برگه «حدود مجاز»", "مقادیر حد مجاز هر پارامتر برای هر نقطه نمونه‌برداری (اختیاری). اگر خالی بماند، داشبورد از مقادیر پیش‌فرض (استاندارد تخلیه و شرب) استفاده می‌کند. برای pH حد پایین و بالا را در دو ستون «حداقل» و «حداکثر» بنویسید.", ""),
    ("۵) برگه «تنظیمات»", "شمارنده‌ها و شاخص‌های واحد: تعداد پرسنل، ساعت کار ماهانه، حد مجاز سرب خون، نام کارخانه. برای محاسبه نرخ تکرار و شدت حادثه استفاده می‌شود.", ""),
    ("اتصال به داشبورد", "در گوگل شیت: File > Share > Publish to web → هر برگه را با فرمت CSV انتشار دهید (Comma-separated values .csv) و لینک آن را در بخش تنظیمات داشبورد وارد کنید. روش دیگر: هر برگه را CSV دانلود و در داشبورد آپلود کنید.", "راهنما"),
]
r = 5
for t, d, _ in guide:
    ws.cell(row=r, column=2, value=t).font = Font(bold=True, size=12, color=BLUE)
    ws.cell(row=r + 1, column=2, value=d).font = Font(size=10.5)
    ws.cell(row=r + 1, column=2).alignment = Alignment(wrap_text=True, vertical="top")
    ws.row_dimensions[r + 1].height = 40
    r += 3

# ============ آزمایشات آب ============
ws = wb.create_sheet("آزمایشات آب")
ws.sheet_view.rightToLeft = True
water_h = ["date", "sample_point", "pH", "TSS", "TDS", "COD", "BOD", "Pb", "Zn", "Cd", "Cu", "As", "Fe", "CN", "SO4", "Hardness"]
ws.append(water_h)
style_header(ws, 1, len(water_h))
sample = [
    ["1403/04/15", "آب پروسه فلوتاسیون", 7.8, 85, 1400, 180, 35, 1.2, 4.8, 0.09, 0.8, 0.12, 1.8, 0.2, 520, 300],
    ["1403/04/15", "آب استخر باطله", 8.2, 45, 1900, 90, 20, 2.8, 3.9, 0.25, 0.5, 0.3, 2.2, 0.3, 700, 260],
    ["1403/04/15", "خروجی تصفیه‌خانه", 7.4, 18, 600, 38, 12, 0.2, 0.9, 0.03, 0.3, 0.05, 0.9, 0.08, 240, 180],
]
add_rows(ws, 2, sample, len(water_h))
set_widths(ws, [12, 22, 6, 8, 9, 8, 8, 7, 7, 7, 7, 7, 7, 7, 8, 9])
note = ws.cell(row=6, column=1, value="واحد مقادیر: mg/L (pH بی‌واحد). تاریخ شمسی یا میلادی. نقطه‌های نمونه‌برداری دیگر: فاضلاب صنعتی، آب شرب، آب خنک‌کننده")
note.font = Font(size=9, italic=True, color="8A6D00")
note.fill = PatternFill("solid", fgColor=NOTE)

# ============ معاینات طب کار ============
ws = wb.create_sheet("معاینات طب کار")
ws.sheet_view.rightToLeft = True
occ_h = ["date", "exam_type", "employee_code", "employee_name", "department", "blood_lead_ugdl", "fitness", "notes"]
ws.append(occ_h)
style_header(ws, 1, len(occ_h))
sample = [
    ["1403/04/10", "دوره‌ای", "E-312", "علی محمدی", "واحد فلوتاسیون", 22.5, "مناسب", ""],
    ["1403/04/10", "پایش شغلی", "E-401", "رضا حسینی", "واحد متالورژی", 44.0, "مناسب با محدودیت", "ارجاع به پزشک"],
    ["1403/04/12", "بدو استخدام", "E-512", "حامد کریمی", "نگهداری و تعمیرات", 6.2, "مناسب", ""],
]
add_rows(ws, 2, sample, len(occ_h))
set_widths(ws, [12, 16, 14, 22, 24, 16, 20, 18])
note = ws.cell(row=6, column=1, value="سرب خون: µg/dL. بخش‌ها: واحد فلوتاسیون، سنگ‌شکن و آسیاب، واحد متالورژی، آزمایشگاه کنترل کیفیت، نگهداری و تعمیرات، تصفیه‌خانه و محیط زیست، اداری و پشتیبانی")
note.font = Font(size=9, italic=True, color="8A6D00")
note.fill = PatternFill("solid", fgColor=NOTE)

# ============ حوادث ============
ws = wb.create_sheet("حوادث")
ws.sheet_view.rightToLeft = True
inc_h = ["date", "incident_type", "severity", "affected_body", "department", "shift", "lost_days", "root_cause", "corrective_action"]
ws.append(inc_h)
style_header(ws, 1, len(inc_h))
sample = [
    ["1403/04/08", "گیرکردگی در ماشین‌آلات", "متوسط", "دست", "واحد فلوتاسیون", "صبح", 6, "عدم رعایت دستورالعمل کاری", "بازنگری دستورالعمل و آموزش"],
    ["1403/04/11", "نزدیک به حادثه", "نزدیک به حادثه", "پا", "سنگ‌شکن و آسیاب", "عصر", 0, "نبودن علائم و حفاظ‌ها", "نصب علائم و حفاظ‌ها"],
    ["1403/04/19", "آسیب چشم بر اثر ذرات", "جزئی", "چشم", "واحد فلوتاسیون", "شب", 1, "عدم استفاده از تجهیزات حفاظت فردی", "تأمین و الزام استفاده از PPE"],
]
add_rows(ws, 2, sample, len(inc_h))
set_widths(ws, [12, 24, 14, 14, 22, 10, 12, 26, 26])
note = ws.cell(row=6, column=1, value="شیفت: صبح/عصر/شب/رسمی. علت ریشه‌ای و اقدام اصلاحی را کامل بنویسید؛ داشبورد تحلیل پارتو و ماتریس ریسک می‌سازد")
note.font = Font(size=9, italic=True, color="8A6D00")
note.fill = PatternFill("solid", fgColor=NOTE)

# ============ حدود مجاز ============
ws = wb.create_sheet("حدود مجاز")
ws.sheet_view.rightToLeft = True
lim_h = ["sample_point", "parameter", "unit", "min", "max", "standard_ref"]
ws.append(lim_h)
style_header(ws, 1, len(lim_h))
sample = [
    ["خروجی تصفیه‌خانه", "Pb", "mg/L", "", 1.0, "استاندارد تخلیه"],
    ["خروجی تصفیه‌خانه", "COD", "mg/L", "", 60, "استاندارد تخلیه"],
    ["آب شرب", "Pb", "mg/L", "", 0.01, "استاندارد شرب"],
    ["آب پروسه فلوتاسیون", "pH", "-", 6.5, 9.0, "داخلی"],
]
add_rows(ws, 2, sample, len(lim_h))
set_widths(ws, [24, 12, 8, 9, 9, 22])

# ============ تنظیمات ============
ws = wb.create_sheet("تنظیمات")
ws.sheet_view.rightToLeft = True
set_h = ["key", "value", "description"]
ws.append(set_h)
style_header(ws, 1, 3)
sample = [
    ["workforce_count", "187", "تعداد کل پرسنل"],
    ["monthly_work_hours", "33000", "ساعت کار کل در ماه"],
    ["blood_lead_limit", "40", "حد مجاز سرب خون (µg/dL)"],
    ["plant_name", "کارخانه فرآوری سرب و روی (فلوتاسیون)", "نام واحد"],
]
add_rows(ws, 2, sample, 3)
set_widths(ws, [22, 14, 40])

wb.save(os.path.join(BASE, "HSE_Dashboard_Template.xlsx"))
print("xlsx saved")

# ============ CSV قالب‌ها ============
csv_templates = {
    "water_template.csv": (water_h, [["1403/04/15", "آب پروسه فلوتاسیون", 7.8, 85, 1400, 180, 35, 1.2, 4.8, 0.09, 0.8, 0.12, 1.8, 0.2, 520, 300]]),
    "occmed_template.csv": (occ_h, [["1403/04/10", "دوره‌ای", "E-312", "علی محمدی", "واحد فلوتاسیون", 22.5, "مناسب", ""]]),
    "incidents_template.csv": (inc_h, [["1403/04/08", "گیرکردگی در ماشین‌آلات", "متوسط", "دست", "واحد فلوتاسیون", "صبح", 6, "عدم رعایت دستورالعمل کاری", "بازنگری دستورالعمل و آموزش"]]),
}
for fn, (h, rows) in csv_templates.items():
    with open(os.path.join(BASE, fn), "w", newline="", encoding="utf-8-sig") as f:
        w = csv.writer(f)
        w.writerow(h)
        w.writerows(rows)
    print("saved", fn)
