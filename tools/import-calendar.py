"""Turns the yearly training calendar (Excel, one sheet per topic, one column per month) into src/data/schedule.csv.
Run: python tools/import-calendar.py "BIGTECH_Training_Calendar_2027.xlsx"      (needs: pip install openpyxl)
Dates are kept exactly as typed. Anything that looks like a slip is marked "confirm" and listed at the end."""
import collections, csv, datetime as D, json, pathlib, re, sys
import openpyxl
sys.stdout.reconfigure(encoding='utf-8')
ROOT = pathlib.Path(__file__).resolve().parent.parent
MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
ALT = {'mac': 'mar', 'mei': 'may', 'ogos': 'aug', 'okt': 'oct', 'dis': 'dec'}
topics = json.loads((ROOT / 'src/data/topics.json').read_text(encoding='utf-8'))
wb = openpyxl.load_workbook(sys.argv[1], data_only=True)

def month(word): word = ALT.get(word, word[:3]); return MON.index(word) + 1 if word in MON else None
def read(value, year):
    """Returns (start, end). A real Excel date keeps its day and month; the year comes from the sheet title, because Excel fills in the year of typing."""
    if isinstance(value, D.datetime): d = D.date(year, value.month, value.day); return d, d
    m = re.fullmatch(r'\s*(\d{1,2})\s*([a-z]*)\s*(?:-\s*(\d{1,2})\s*([a-z]+))?\s*(?:\d{4})?\s*', str(value).lower().replace('–', '-').replace('&', '-'))
    if not m: raise ValueError('cannot read this date')
    last = month(m[4] or m[2]); first = month(m[2]) if m[2] else last
    return D.date(year, first, int(m[1])), D.date(year, last, int(m[3] or m[1]))

rows, doubts, empty, where = [], [], [], collections.defaultdict(set)
for ws in wb:
    title = str(ws['A1'].value); year = int(re.search(r'20\d\d', title)[0]); name = title.split('|')[-1].strip()
    topic = next((t['id'] for t in topics if t['sheet'] == name), None)
    if not topic: sys.exit(f'Sheet "{name}" is not in src/data/topics.json')
    for r in ws.iter_rows(min_row=6):
        course = re.sub(r'\s+', ' ', str(r[1].value or '')).strip().replace('Powerpoint', 'PowerPoint')
        if not course: continue
        days = int(r[2].value); found = 0; where[course.lower()].add(name)
        for i, c in enumerate(r[3:15], 1):
            if c.value is None or not str(c.value).strip(' -–'): continue
            cell = f'{ws.title} {c.coordinate}'
            try: a, b = read(c.value, year)
            except Exception as e: doubts.append((cell, course, c.value, f'left out: {e}')); continue
            why = []
            if a.month != i: why.append(f'typed under {MON[i - 1].title()}')
            if (b - a).days + 1 != days: why.append(f'{(b - a).days + 1} days, but the course is {days}')
            if any((a + D.timedelta(k)).weekday() > 4 for k in range((b - a).days + 1)): why.append('falls on a weekend')
            if b < a: doubts.append((cell, course, c.value, 'left out: ends before it starts')); continue
            if why: doubts.append((cell, course, f'{a:%d %b} - {b:%d %b}', '; '.join(why)))
            rows.append([course, topic, days, a, b, '', '', 'confirm' if why else '']); found += 1
        if not found: empty.append(course)
# A course listed on two sheets is one course on the website: it goes under the later sheet, with the dates from both
home = {r[0].lower(): (r[0], r[1]) for r in rows}
seen, out = set(), []
for r in rows:
    r[0], r[1] = home[r[0].lower()]; k = (r[0], r[3], r[4])
    if k not in seen: seen.add(k); out.append(r)
order = [t['id'] for t in topics]; first = {}
for r in out: first.setdefault(r[0], len(first))
out.sort(key=lambda r: (order.index(r[1]), first[r[0]], r[3]))
with open(ROOT / 'src/data/schedule.csv', 'w', encoding='utf-8', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['course', 'topic', 'days', 'start_date', 'end_date', 'venue', 'status', 'note']); w.writerows(out)
print(f'{len(out)} classes, {len(first)} courses, {sum(r[7] != "" for r in out)} marked to confirm')
print('\nTo confirm:'); [print(' ', *d, sep=' | ') for d in doubts]
print('\nNo dates:', *empty, sep='\n  '); print('\nOn two sheets:', *[k for k, v in where.items() if len(v) > 1], sep='\n  ')
