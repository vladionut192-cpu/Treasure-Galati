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

GROUPS = {
    "commons": ("Wikimedia Commons",
                "Licență liberă cunoscută; trebuie doar afișat autorul și licența."),
    "pubcrawl": ("Fototeca Pub Crawl (adăugată 4 mai 2026)",
                 "Fotografii istorice. De unde au venit? Colecție proprie, arhivă, grup online?"),
    "wordpress": ("Descărcate de pe un site WordPress",
                  "Numele au sufixe de redimensionare WordPress (ex. -1024x683). De pe ce site?"),
    "local": ("Imagini locale (adăugate prin admin)",
              "Nume generate din titlu + cod. Proveniența nu e notată nicăieri."),
    "comic": ("Bandă desenată Bătălia 1918",
              "Cine a desenat-o și cu ce drepturi se folosește?"),
    "covers": ("Coperți de evenimente, tururi, vânători",
               "Create pentru proiect (ilustrații / AI) sau preluate?"),
    "root": ("Alte imagini din rădăcină",
             "Nume fără tipar clar. Origine necunoscută."),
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
    imgs = defaultdict(lambda: {"uses": set(), "years": set(), "credit": ""})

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
                if isinstance(g, dict) and g.get("year"):
                    e["years"].add(g["year"])

    # galati-altadata.json: fotografiile vechi georeferențiate.
    alt = json.loads((SITE / "galati-altadata.json").read_text(encoding="utf-8"))
    items = alt if isinstance(alt, list) else next(v for v in alt.values() if isinstance(v, list))
    for x in items:
        if "assets/images/" in x.get("src", ""):
            e = imgs[norm(x["src"])]
            e["uses"].add(f"Galațiul de altădată: {x.get('caption_ro', '')[:60]}")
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
        rows.append({
            "Imagine": path,
            "Grup": GROUPS[g][0],
            "Folosită în": " | ".join(sorted(v["uses"])),
            "Nr. folosiri": len(v["uses"]),
            "Credit existent": v["credit"],
            "Indicii": hints(path, v["years"]) + ("" if exists else "; FIȘIER LIPSĂ pe disc"),
            **{k: (previous.get(path, {}).get(k) or "") for k in MANUAL_COLS},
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
              "Credit existent": 24, "Indicii": 45, "Autor": 20, "Licență": 16,
              "Sursă (URL)": 30, "Decizie": 20, "Note": 30}
    for i, c in enumerate(cols, 1):
        ws.column_dimensions[ws.cell(1, i).column_letter].width = widths.get(c, 15)
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.alignment = Alignment(vertical="top", wrap_text=cell.column_letter in ("C", "F"))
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
        print(f"  {row[0]:<44} {row[1]:>4}  cu credit: {row[2]}")


if __name__ == "__main__":
    main()
