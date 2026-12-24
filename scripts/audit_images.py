#!/usr/bin/env python3
"""Inventarul drepturilor pe imagini: fiecare imagine folosită pe site, unde
apare, din ce grup de proveniență pare să vină și ce credit are deja.

Scrie `Surse/audit-imagini.xlsx`, cu o foaie de rezumat pe grupuri și o foaie
cu câte un rând per imagine. Coloanele `Autor`, `Licență`, `Sursă (URL)` și
`Decizie` sunt de completat de mână; rularea din nou PĂSTREAZĂ ce e completat
(potrivire după calea imaginii), deci scriptul se poate rula după fiecare lot
de imagini noi.

Grupurile sunt deduse din folder și din tiparul numelui de fișier, nu din
metadate: sunt indicii pentru decizie, nu dovezi de proveniență.

    python3 scripts/audit_images.py
"""
import json
import re
from collections import defaultdict
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "galati_map"
OUT = ROOT / "Surse" / "audit-imagini.xlsx"

IMG_RE = re.compile(r"assets/images/[^\"' )\\]+?\.(?:jpe?g|png|webp|gif)", re.I)
# Fișiere care doar repetă referințe (indexul ușor) sau nu sunt publice (admin).
SKIP = {"locations-index.json"}
SKIP_DIRS = {"_admin", "loc", "tour", "hunt", "leg", "triv", "vendor"}

MANUAL_COLS = ["Autor", "Licență", "Sursă (URL)", "Decizie", "Note"]
DECISIONS = ["păstrez (am drept)", "domeniu public", "cer voie", "înlocuiesc", "scot"]

# Proveniența grupurilor e cea confirmată de Vlad pe 24 decembrie 2026.
GROUPS = {
    "commons": ("Wikimedia Commons",
                "Licență liberă cunoscută; trebuie doar afișat autorul și licența."),
    "pubcrawl": ("Grupuri Facebook: fototeca Pub Crawl",
                 "Preluate din grupuri Facebook. Dreptul e al fotografului, nu al celui care a postat."),
    "wordpress": ("Grupuri Facebook: nume de tip WordPress",
                  "Preluate din grupuri Facebook. Dreptul e al fotografului, nu al celui care a postat."),
    "local": ("Grupuri Facebook: imagini locale",
              "Preluate din grupuri Facebook. Dreptul e al fotografului, nu al celui care a postat."),
    "comic": ("Bandă desenată 1918 (Gemini)",
              "Generată cu Gemini. Se poate folosi; se menționează că e generată cu AI."),
    "covers": ("Coperți create de Vlad",
               "Create de Vlad, fără AI. Drept propriu."),
    "root": ("Alte imagini din rădăcină",
             "Origine necunoscută: de identificat sursa fiecăreia."),
}
FACEBOOK = {"pubcrawl", "wordpress", "local"}
# Opera anonimă e protejată 70 de ani de la publicare (Legea 8/1996), deci o
# fotografie de autor necunoscut publicată până în 1955 a ieșit din protecție
# la 1 ianuarie 2026. Dacă autorul e cunoscut, contează anul morții lui.
PD_LAST_YEAR = 1955
MODERN_RE = re.compile(r"\b(astazi|astăzi|azi|prezent|actual|actuala|today|now)\b", re.I)
YEAR_RE = re.compile(r"(?<!\d)(1[89]\d\d|20[0-2]\d)(?!\d)")


def year_of(path: str, years: set, text: str):
    """Cel mai vechi an găsit în date, legendă sau numele fișierului; `None`
    dacă nu se poate estima. Întoarce și dacă imaginea pare actuală."""
    name = path.rsplit("/", 1)[-1].lower()
    name = re.sub(r"(-\d{2,4}x\d{2,4})?(-[0-9a-f]{8,12})?\.(jpe?g|png|webp|gif)$", "", name)
    name = re.sub(r"img_\d+|dsc_?\d+|\d{8}_\d{6}", "", name)
    found = {y for y in years if isinstance(y, int)}
    for src in (name, text):
        found |= {int(m) for m in YEAR_RE.findall(src or "")}
    modern = bool(MODERN_RE.search(name.replace("-", " ") + " " + (text or "")))
    return (min(found) if found else None), modern


def is_monochrome(path: Path):
    """Alb-negru sau sepia: saturația medie mică sau o singură nuanță. E un
    indiciu de fotografie veche, nu o dovadă (o fotografie nouă poate fi alb-negru)."""
    try:
        from PIL import Image
        im = Image.open(path).convert("RGB")
        im.thumbnail((96, 96))
        hsv = im.convert("HSV")
        px = list(hsv.get_flattened_data()) if hasattr(hsv, "get_flattened_data") else list(hsv.getdata())
    except Exception:
        return None
    sat = [p[1] for p in px]
    mean_s = sum(sat) / len(sat)
    if mean_s < 28:  # din 255: practic gri
        return True
    hues = [p[0] for p in px if p[1] > 40]
    if len(hues) > len(px) * 0.5:
        hs = sorted(hues)
        spread = hs[int(len(hs) * 0.9)] - hs[int(len(hs) * 0.1)]
        if spread < 14:  # o singură nuanță (sepia, virat)
            return True
    return False


def recommend(group: str, year, modern: bool, mono=None) -> str:
    if group == "commons":
        return "licență liberă: afișez autorul și licența"
    if group == "covers":
        return "drept propriu: păstrez"
    if group == "comic":
        return "generată cu AI: păstrez, cu mențiunea „generat cu Gemini”"
    if group == "root":
        return "origine necunoscută: identifică sursa"
    if modern or (year and year > PD_LAST_YEAR):
        return "fotografie recentă, protejată: cer voie autorului sau înlocuiesc"
    if year:
        return f"probabil domeniu public (publicată înainte de {PD_LAST_YEAR + 1}, autor necunoscut)"
    if mono:
        return "anul necunoscut, dar alb-negru/sepia: probabil veche, de confirmat anul"
    if mono is False:
        return "anul necunoscut, color: probabil recentă, de confirmat"
    return "anul necunoscut: de stabilit dacă e veche sau recentă"


PREFILL = {
    "commons": {"Decizie": "păstrez (am drept)"},
    "covers": {"Autor": "Vlad Ionuț", "Decizie": "păstrez (am drept)"},
    "comic": {"Autor": "generat cu Gemini (AI)", "Decizie": "păstrez (am drept)"},
}


def group_of(path: str, credited: bool) -> str:
    rel = path.split("assets/images/", 1)[1]
    first = rel.split("/")[0] if "/" in rel else ""
    if first == "commons" or credited:
        return "commons"
    if first == "pubcrawl":
        return "pubcrawl"
    if first == "local":
        return "local"
    if first.startswith("comic"):
        return "comic"
    if first in ("event-covers", "hunts", "tours", "covers"):
        return "covers"
    if re.search(r"-\d{2,4}x\d{2,4}(?:-[0-9a-f]{8,})?\.", rel) or "-scaled" in rel:
        return "wordpress"
    return "root"


def hints(path: str, years: set) -> str:
    name = path.rsplit("/", 1)[-1].lower()
    out = []
    if "sursa" in name:
        m = re.search(r"sursa-([a-z0-9]+)", name)
        out.append(f"numele indică sursa: {m.group(1).upper() if m else '?'}")
    if any(k in name for k in ("pixelcut", "enhanced", "upscal")):
        out.append("prelucrată cu un instrument AI (pixelcut/enhanced)")
    if "copy" in name:
        out.append("copie a unui fișier existent")
    if re.search(r"img_\d{4}|\d{8}_\d{6}|dsc_?\d{4}", name):
        out.append("nume de cameră/telefon: probabil fotografie proprie")
    old = sorted(y for y in years if isinstance(y, int) and y < 1950)
    if old:
        out.append(f"fotografie veche ({old[0]}): poate fi domeniu public, de verificat")
    return "; ".join(out)


def collect():
    """{cale: {"uses": set(str), "years": set, "credit": str}}"""
    imgs = defaultdict(lambda: {"uses": set(), "years": set(), "credit": "", "text": ""})

    def norm(p):
        return "assets/images/" + p.split("assets/images/", 1)[1]

    # locations.json: rolul exact al fiecărei imagini și creditul Commons.
    for l in json.loads((SITE / "locations.json").read_text(encoding="utf-8")):
        tag = f"{l['id']} {l.get('title', '')}"
        cc = l.get("commons_credit") or {}
        credit = ""
        if cc:
            credit = f"{cc.get('credit') or cc.get('uploader', '')}, {cc.get('license', '')}".strip(", ")
        elif l.get("local_credit"):
            credit = str(l["local_credit"])
        for role in ("image", "image_then", "image_now"):
            if l.get(role) and "assets/images/" in l[role]:
                e = imgs[norm(l[role])]
                e["uses"].add(f"{tag} ({'principală' if role == 'image' else role})")
                if role == "image" and credit:
                    e["credit"] = credit
        for g in l.get("gallery") or []:
            src = g.get("src") if isinstance(g, dict) else g
            if src and "assets/images/" in src:
                e = imgs[norm(src)]
                e["uses"].add(f"{tag} (galerie)")
                if isinstance(g, dict):
                    if g.get("year"):
                        e["years"].add(g["year"])
                    e["text"] += " " + (g.get("caption") or g.get("alt") or "")

    # galati-altadata.json: fotografiile vechi georeferențiate.
    alt = json.loads((SITE / "galati-altadata.json").read_text(encoding="utf-8"))
    items = alt if isinstance(alt, list) else next(v for v in alt.values() if isinstance(v, list))
    for x in items:
        if "assets/images/" in x.get("src", ""):
            e = imgs[norm(x["src"])]
            e["uses"].add(f"Galațiul de altădată: {x.get('caption_ro', '')[:60]}")
            e["text"] += " " + (x.get("caption_ro") or "")
            if x.get("year"):
                e["years"].add(x["year"])

    # Restul: orice referință din fișierele publice ale site-ului.
    for f in SITE.rglob("*"):
        if f.suffix not in (".json", ".js", ".html") or f.name in SKIP:
            continue
        if set(f.relative_to(SITE).parts[:-1]) & SKIP_DIRS:
            continue
        if f.name in ("locations.json", "galati-altadata.json"):
            continue
        for m in IMG_RE.findall(f.read_text(encoding="utf-8", errors="ignore")):
            if "assets/images/x/" in m:  # exemplul dintr-un comentariu din core-map.js
                continue
            imgs[norm(m)]["uses"].add(str(f.relative_to(SITE)))

    # Banda desenată își încarcă paginile printr-un șablon (`thumb-${pad(n)}`),
    # deci numele nu apar literal în cod: luăm tot folderul.
    for f in sorted((ROOT / "assets/images/comic-1918").glob("*")):
        if f.suffix.lower() in (".jpg", ".jpeg", ".png"):
            imgs["assets/images/comic-1918/" + f.name]["uses"].add("batalia-galati-1918 (bandă desenată)")

    # Variantele .webp generate automat nu sunt imagini separate.
    return {p: v for p, v in imgs.items() if not p.endswith(".jpg.webp") and not p.endswith(".png.webp")}


def main():
    imgs = collect()
    previous = {}
    if OUT.exists():
        ws = load_workbook(OUT)["Imagini"]
        hdr = [c.value for c in ws[1]]
        for row in ws.iter_rows(min_row=2, values_only=True):
            rec = dict(zip(hdr, row))
            previous[rec["Imagine"]] = {k: rec.get(k) for k in MANUAL_COLS}

    rows = []
    for path, v in imgs.items():
        g = group_of(path, bool(v["credit"]))
        exists = (ROOT / path).exists()
        year, modern = year_of(path, v["years"], v["text"])
        mono = is_monochrome(ROOT / path) if (g in FACEBOOK and not year and not modern and exists) else None
        prev = previous.get(path, {})
        manual = {k: (prev.get(k) or PREFILL.get(g, {}).get(k, "")) for k in MANUAL_COLS}
        rows.append({
            "Imagine": path,
            "Grup": GROUPS[g][0],
            "Folosită în": " | ".join(sorted(v["uses"])),
            "Nr. folosiri": len(v["uses"]),
            "Credit existent": v["credit"],
            "An estimat": year or ("recentă" if modern else ""),
            "Recomandare": recommend(g, year, modern, mono),
            "Indicii": hints(path, v["years"]) + ("" if exists else "; FIȘIER LIPSĂ pe disc"),
            **manual,
        })
    order = list(GROUPS)
    key = {GROUPS[k][0]: i for i, k in enumerate(order)}
    rows.sort(key=lambda r: (key[r["Grup"]], r["Imagine"]))

    wb = Workbook()
    head_font = Font(bold=True, color="FFFFFF")
    head_fill = PatternFill("solid", fgColor="2D2F5A")

    rez = wb.active
    rez.title = "Rezumat"
    rez.append(["Grup", "Imagini", "Cu credit", "Decise", "Întrebarea de lămurit"])
    for k in order:
        name, q = GROUPS[k]
        grp = [r for r in rows if r["Grup"] == name]
        if not grp:
            continue
        rez.append([name, len(grp), sum(1 for r in grp if r["Credit existent"] or r["Autor"]),
                    sum(1 for r in grp if r["Decizie"]), q])
    rez.append(["TOTAL", len(rows), sum(1 for r in rows if r["Credit existent"] or r["Autor"]),
                sum(1 for r in rows if r["Decizie"]), ""])
    for c in rez[1]:
        c.font, c.fill = head_font, head_fill
    rez[rez.max_row][0].font = Font(bold=True)
    rez.append([])
    rez.append(["Recomandare", "Imagini"])
    for c in rez[rez.max_row]:
        c.font, c.fill = head_font, head_fill
    counts = defaultdict(int)
    for r in rows:
        counts[r["Recomandare"]] += 1
    for rec, n in sorted(counts.items(), key=lambda kv: -kv[1]):
        rez.append([rec, n])
    for col, w in zip("ABCDE", (42, 10, 11, 9, 90)):
        rez.column_dimensions[col].width = w

    ws = wb.create_sheet("Imagini")
    cols = list(rows[0])
    ws.append(cols)
    for r in rows:
        ws.append([r[c] for c in cols])
    for c in ws[1]:
        c.font, c.fill = head_font, head_fill
    widths = {"Imagine": 60, "Grup": 30, "Folosită în": 70, "Nr. folosiri": 8,
              "Credit existent": 24, "An estimat": 10, "Recomandare": 42, "Indicii": 45, "Autor": 20, "Licență": 16,
              "Sursă (URL)": 30, "Decizie": 20, "Note": 30}
    for i, c in enumerate(cols, 1):
        ws.column_dimensions[ws.cell(1, i).column_letter].width = widths.get(c, 15)
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.alignment = Alignment(vertical="top", wrap_text=cell.column_letter in ("C", "G", "H"))
    ws.freeze_panes = "B2"
    ws.auto_filter.ref = ws.dimensions
    dcol = ws.cell(1, cols.index("Decizie") + 1).column_letter
    dv = DataValidation(type="list", formula1='"' + ",".join(DECISIONS) + '"', allow_blank=True)
    ws.add_data_validation(dv)
    dv.add(f"{dcol}2:{dcol}{ws.max_row}")

    OUT.parent.mkdir(exist_ok=True)
    wb.save(OUT)
    print(f"{len(rows)} imagini → {OUT.relative_to(ROOT)}")
    for row in rez.iter_rows(min_row=2, values_only=True):
        if row and row[0]:
            print(f"  {str(row[0]):<72} {row[1]}")


if __name__ == "__main__":
    main()
