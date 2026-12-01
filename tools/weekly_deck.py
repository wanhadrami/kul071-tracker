"""KUL071 weekly deck generator.
extract: deck.pptx -> weekly_input.xlsx (Meta, T_<slide>_<n> table grids, Text)
build:   deck.pptx + weekly_input.xlsx -> new deck (dates/week auto-rolled)
"""
import sys, re, datetime as dt
from pptx import Presentation
from openpyxl import Workbook, load_workbook

MY_SLIDES = range(3, 17)          # Street Lighting .. Manpower Resource Loading
REF_DATE, REF_WEEK = dt.date(2026, 11, 25), 75

def week_of(d): return REF_WEEK + (d - REF_DATE).days // 7

def tables(prs):
    for si, s in enumerate(prs.slides, 1):
        if si not in MY_SLIDES: continue
        n = 0
        for sh in s.shapes:
            if sh.has_table:
                n += 1
                yield f"T_{si}_{n}", sh.table

def texts(prs):
    for si, s in enumerate(prs.slides, 1):
        if si not in MY_SLIDES: continue
        for sh in s.shapes:
            if sh.has_text_frame and sh.text_frame.text.strip():
                yield si, sh

def norm(t): return (t or "").replace("\x0b", "\n")

def set_text(tf, text):
    lines = str(text).split("\n")
    paras = tf.paragraphs
    for i, line in enumerate(lines):
        if i < len(paras):
            p = paras[i]
            if p.runs:
                p.runs[0].text = line
                for r in p.runs[1:]: r.text = ""
            else:
                p.text = line
        else:
            tf.add_paragraph().text = line
    for p in paras[len(lines):]:
        for r in p.runs: r.text = ""

def extract(deck, out):
    prs, wb = Presentation(deck), Workbook()
    m = wb.active; m.title = "Meta"
    m.append(["meeting_date", REF_DATE]); m.append(["note", "Edit yellow values only; week no is auto."])
    for name, t in tables(prs):
        ws = wb.create_sheet(name)
        for row in t.rows:
            ws.append([("" if c.is_spanned else norm(c.text)) for c in row.cells])
    tx = wb.create_sheet("Text"); tx.append(["slide", "shape_id", "text"])
    for si, sh in texts(prs):
        tx.append([si, sh.shape_id, norm(sh.text_frame.text)])
    wb.save(out)

def roll(text, d):
    w, mp = week_of(d), d - dt.timedelta(days=7)
    text = re.sub(r"(as of )\d{1,2}/\d{1,2}/\d{2}( \(W)\d+(\))",
                  lambda x: f"{x[1]}{d:%d/%m/%y}{x[2]}{w}{x[3]}", text, flags=re.I)
    text = re.sub(r"(Total Manpower as of )\d{1,2} \w{3} \d{4}", lambda x: f"{x[1]}{mp:%d %b %Y}", text)
    text = re.sub(r"KUL 071 \(W\d+\)", f"KUL 071 (W{w})", text)
    text = re.sub(r"(?m)^\d{1,2} [A-Z]{3} \d{4}$", d.strftime("%d %b %Y").upper(), text)
    sl = d - dt.timedelta(days=1)  # street lighting cut-off = Tue
    text = re.sub(r"(Street Lighting as of )\d{2}/\d{2}/\d{2}", lambda x: f"{x[1]}{sl:%d/%m/%y}", text)
    return text

def build(deck, xlsx, out):
    prs, wb = Presentation(deck), load_workbook(xlsx, data_only=True)
    d = wb["Meta"]["B1"].value
    d = d.date() if isinstance(d, dt.datetime) else d
    for name, t in tables(prs):
        if name not in wb.sheetnames: continue
        ws = wb[name]
        for r, row in enumerate(t.rows, 1):
            for c, cell in enumerate(row.cells, 1):
                if cell.is_spanned: continue
                v = ws.cell(r, c).value
                v = "" if v is None else (f"{v:.2%}" if isinstance(v, float) and abs(v) <= 1.5 and "%" in cell.text else str(v))
                if v != norm(cell.text): set_text(cell.text_frame, v)
    edits = {(r[0], r[1]): r[2] for r in wb["Text"].iter_rows(min_row=2, values_only=True)}
    for si, sh in texts(prs):
        new = edits.get((si, sh.shape_id), norm(sh.text_frame.text)) or ""
        new = roll(new, d)
        if new != norm(sh.text_frame.text): set_text(sh.text_frame, new)
    # cover slide date + week
    for sh in prs.slides[0].shapes:
        if sh.has_text_frame:
            t = sh.text_frame.text
            n = roll(norm(t), d)
            if n != norm(t): set_text(sh.text_frame, n)
    prs.save(out)

def _plan(z, d):
    """weighted plan % at date d from SL plan dates (linear between start/end)"""
    def frac(a, b):
        a, b = dt.date.fromisoformat(a), dt.date.fromisoformat(b)
        return 1.0 if d >= b else 0.0 if d < a else ((d - a).days + 1) / ((b - a).days + 1)
    T = sum(x[1] for x in z)
    return sum(x[1] * (.6 * frac(x[3], x[4]) + .2 * frac(x[5], x[6]) + .2 * frac(x[7], x[8])) for x in z if x[1]) / T

def _act(z, v):
    T = sum(x[1] for x in z)
    return sum(wt * sum(v[k]) / T for k, wt in (("f", .6), ("p", .2), ("c", .2)))

def fill(pack_zip, xlsx):
    """pack.json (from app 'Weekly slides pack') -> street lighting + P6 sheets of weekly_input.xlsx"""
    import zipfile, json
    pk = json.loads(zipfile.ZipFile(pack_zip).read("pack.json"))
    wb = load_workbook(xlsx); d = dt.date.fromisoformat(pk["cut"]); wb["Meta"]["B1"] = d
    sl, z = pk["sl"], pk["sl"]["zones"]; now, prev = sl["now"], sl["prev"]
    sld, pct = d - dt.timedelta(days=1), lambda x: f"{x:.0%}"
    dm = lambda s: f"{dt.date.fromisoformat(s).day}/{dt.date.fromisoformat(s).month}/{dt.date.fromisoformat(s).year}"
    ws = wb["T_5_2"]
    for i, zz in enumerate(z):
        r = 4 + i
        if not zz[1]:
            continue
        for k, c in (("f", 5), ("p", 9), ("c", 13)):
            ws.cell(r, c).value = now[k][i]; ws.cell(r, c + 1).value = pct(now[k][i] / zz[1])
        for j, c in enumerate((7, 8, 11, 12, 15, 16)):
            ws.cell(r, c).value = dm(zz[3 + j])
        ws.cell(r, 17).value = now["r"][i]
    T = sum(x[1] for x in z); tr = 4 + len(z)
    for k, c, wt in (("f", 5, .6), ("p", 9, .2), ("c", 13, .2)):
        ws.cell(tr, c).value = sum(now[k]); ws.cell(tr, c + 1).value = pct(wt * sum(now[k]) / T)
    ws = wb["T_5_1"]; pd_ = sld - dt.timedelta(days=7)
    ws["B1"], ws["C1"] = f"As of ({pd_:%d/%m/%y})", f"As of ({sld:%d/%m/%y})"
    for col, v, dd in (("B", prev, pd_), ("C", now, sld)):
        pl, ac = _plan(z, dd), _act(z, v)
        ws[f"{col}2"], ws[f"{col}3"], ws[f"{col}4"] = pct(pl), pct(ac), pct(ac - pl)
        ws[f"{col}5"] = v.get("fc") or ws[f"{col}5"].value
    ws = wb["T_12_1"]; p6 = pk["p6"]; rows = [p6["ov"]] + p6["rows"]
    for r, x in enumerate(rows, 2):
        if not x: continue
        p, c = x.get("pl", x.get("p")), x.get("p6", x.get("c"))
        if p is None or c is None: continue
        v = x.get("v", c - p)
        ws.cell(r, 2).value, ws.cell(r, 3).value, ws.cell(r, 4).value = f"{p:.2f}%", f"{c:.2f}%", f"{v:.2f}%"
    wb.save(xlsx)
    print(f"W{pk['w']} cut {pk['cut']} · SL actual {_act(z, now):.0%} · SRP exported: {pk['srpExported']}")

if __name__ == "__main__":
    {"extract": extract, "build": build, "fill": fill}[sys.argv[1]](*sys.argv[2:])
