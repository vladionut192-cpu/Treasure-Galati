#!/usr/bin/env python3
"""Lista de fotografiat: clădirile care stau încă în picioare și au pe site
fotografii recente preluate din grupuri Facebook (deci protejate). O poză
proprie le înlocuiește legal.

Citește recomandările din `Surse/audit-imagini.xlsx` (rulează întâi
`scripts/audit_images.py`) și scrie `Surse/de-fotografiat.md`, grupat pe
cartiere (poligoanele din `cartiere.geojson`), cu link de hartă per obiectiv.

    python3 scripts/photo_walks.py
"""
import json
import re
from collections import defaultdict
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "galati_map"
AUDIT = ROOT / "Surse" / "audit-imagini.xlsx"
OUT = ROOT / "Surse" / "de-fotografiat.md"

RECENT = "fotografie recentă"
PROBABLY_RECENT = "anul necunoscut, color"
STANDING = {"active", "ruin"}


def inside(lon, lat, ring):
    """Ray casting: punctul e în poligon?"""
    hit = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi) + xi:
            hit = not hit
        j = i
    return hit


def main():
    locs = {l["id"]: l for l in json.loads((SITE / "locations.json").read_text(encoding="utf-8"))}
    areas = []
    for f in json.loads((SITE / "cartiere.geojson").read_text(encoding="utf-8"))["features"]:
        geom = f["geometry"]
        rings = [geom["coordinates"][0]] if geom["type"] == "Polygon" else [p[0] for p in geom["coordinates"]]
        areas.append((f["properties"].get("name", "?"), rings))

    def area_of(l):
        for name, rings in areas:
            if any(inside(float(l["lon"]), float(l["lat"]), r) for r in rings):
                return name
        return "În afara cartierelor (județ, periferie)"

    ws = load_workbook(AUDIT)["Imagini"]
    hdr = [c.value for c in ws[1]]
    per_loc = defaultdict(lambda: {"recent": 0, "maybe": 0})
    for row in ws.iter_rows(min_row=2, values_only=True):
        r = dict(zip(hdr, row))
        rec = r.get("Recomandare") or ""
        if r.get("Decizie") or not (rec.startswith(RECENT) or rec.startswith(PROBABLY_RECENT)):
            continue
        for lid in set(re.findall(r"\b(loc-\d+)\b", r.get("Folosită în") or "")):
            l = locs.get(lid)
            if l and l.get("status") in STANDING and l.get("lat") and l.get("lon"):
                per_loc[lid]["recent" if rec.startswith(RECENT) else "maybe"] += 1

    by_area = defaultdict(list)
    for lid, n in per_loc.items():
        by_area[area_of(locs[lid])].append((lid, n))

    total_imgs = sum(n["recent"] + n["maybe"] for n in per_loc.values())
    lines = [
        "# De fotografiat",
        "",
        f"{len(per_loc)} obiective care stau încă în picioare au pe site {total_imgs} fotografii "
        "preluate din grupuri Facebook care par recente, deci protejate. O poză făcută de tine "
        "le înlocuiește legal. Generat de `scripts/photo_walks.py` din `audit-imagini.xlsx`; "
        "obiectivele dispar din listă pe măsură ce completezi coloana „Decizie” acolo.",
        "",
        "„recente” = anul fotografiei e după 1955; „probabil recente” = fără an, dar color.",
        "",
    ]
    for area in sorted(by_area, key=lambda a: (-len(by_area[a]), a)):
        items = sorted(by_area[area], key=lambda x: locs[x[0]]["title"])
        lines += [f"## {area} ({len(items)})", ""]
        for lid, n in items:
            l = locs[lid]
            addr = l.get("location") or ""
            parts = []
            if n["recent"]:
                parts.append(f"{n['recent']} recente")
            if n["maybe"]:
                parts.append(f"{n['maybe']} probabil recente")
            link = f"https://www.google.com/maps/search/?api=1&query={l['lat']},{l['lon']}"
            ruin = " (ruină)" if l.get("status") == "ruin" else ""
            addr_txt = f" · {addr}" if addr and addr != l["title"] else ""
            lines.append(f"- [ ] **{l['title']}**{ruin}{addr_txt} · {', '.join(parts)} · [hartă]({link}) · `{lid}`")
        lines.append("")
    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"{len(per_loc)} obiective, {total_imgs} imagini, {len(by_area)} zone → {OUT.relative_to(ROOT)}")
    for area in sorted(by_area, key=lambda a: -len(by_area[a]))[:8]:
        print(f"  {area:<40} {len(by_area[area])}")


if __name__ == "__main__":
    main()
