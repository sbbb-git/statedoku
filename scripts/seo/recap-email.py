#!/usr/bin/env python3
"""Build the owner's weekly recap email (HTML) from a small JSON of figures.

The owner asked on 5 December 2026 for a short weekly recap of key figures,
then for colours, tables and the logo. The weekly routine fills a JSON like
the example below with figures READ from the snapshots (never invented),
runs this script, and sends the HTML with the Gmail tool (htmlBody, plus a
plain-text body). No attachment: the logo is drawn in HTML, because a PNG
copied by hand into an inline attachment arrived corrupt on 5 December.

    python3 scripts/seo/recap-email.py figures.json > recap.html

figures.json:
{
  "date": "5 décembre 2026",
  "adsense": {"status": "NEEDS_ATTENTION", "note": "..."},
  "kpis": [
    {"label": "Clics Bing (7 j)", "value": "619", "prev": "896", "delta": -31},
    ...
  ],
  "game": [
    {"label": "Grilles affichées", "value": "259", "prev": "199", "delta": 30},
    ...
  ],
  "change": "...",
  "watch": "..."          (optional, one line)
}

delta is a percentage or a count; "delta_unit" may be "%" (default) or "".
A delta of null shows a grey dash-free "n.d.". No unicode dashes anywhere.
"""
import html
import json
import sys

NAVY, RED, GOLD, GREEN, GREY = "#0F2147", "#DC2626", "#F59E0B", "#059669", "#6B7280"
FONT = "font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;"
STATUS = {
    "READY": (GREEN, "#ECFDF5", "Prêt"),
    "GETTING_READY": (GOLD, "#FFFBEB", "En préparation"),
    "REQUIRES_REVIEW": (GOLD, "#FFFBEB", "À examiner"),
    "NEEDS_ATTENTION": (RED, "#FEF2F2", "Action requise"),
}


def e(s):
    return html.escape(str(s))


def badge(item):
    d = item.get("delta")
    unit = item.get("delta_unit", "%")
    if d is None:
        return f'<span style="color:{GREY};font-size:13px;">n.d.</span>'
    good = d >= 0 if not item.get("lower_is_better") else d <= 0
    if d == 0:
        color, bg, arrow = GREY, "#F3F4F6", "="
    else:
        color, bg = (GREEN, "#ECFDF5") if good else (RED, "#FEF2F2")
        arrow = "&#9650;" if d > 0 else "&#9660;"
    sign = "+" if d > 0 else ("-" if d < 0 else "")
    txt = f"{sign}{abs(d)}{(' ' + unit) if unit == '%' else unit}"
    return (f'<span style="display:inline-block;padding:2px 8px;border-radius:10px;'
            f'background:{bg};color:{color};font-size:13px;font-weight:600;">'
            f'{arrow} {e(txt)}</span>')


def tile(item):
    prev = item.get("prev")
    prev_html = (f'<div style="color:{GREY};font-size:12px;margin-top:4px;">'
                 f'semaine d\'avant : {e(prev)}</div>') if prev else ""
    return (f'<td width="50%" valign="top" style="padding:6px;">'
            f'<div style="border:2px solid #E5E7EB;border-radius:10px;padding:14px;background:#fff;">'
            f'<div style="color:{GREY};font-size:13px;">{e(item["label"])}</div>'
            f'<div style="color:{NAVY};font-size:28px;font-weight:700;margin:4px 0;">{e(item["value"])}</div>'
            f'{badge(item)}{prev_html}</div></td>')


def section_title(t):
    return (f'<div style="color:{NAVY};font-size:15px;font-weight:700;margin:22px 0 8px;'
            f'border-left:4px solid {RED};padding-left:8px;">{e(t)}</div>')


def build(f):
    sc, sbg, slabel = STATUS.get(f["adsense"]["status"], (GREY, "#F3F4F6", f["adsense"]["status"]))
    kpis = f["kpis"]
    rows = "".join(
        "<tr>" + "".join(tile(k) for k in kpis[i:i + 2]) + "</tr>"
        for i in range(0, len(kpis), 2))
    game_rows = "".join(
        f'<tr><td style="padding:9px 12px;border-top:1px solid #E5E7EB;color:{NAVY};">{e(g["label"])}</td>'
        f'<td align="right" style="padding:9px 12px;border-top:1px solid #E5E7EB;font-weight:700;color:{NAVY};">{e(g["value"])}</td>'
        f'<td align="right" style="padding:9px 12px;border-top:1px solid #E5E7EB;">{badge(g)}</td></tr>'
        for g in f["game"])
    watch = ""
    if f.get("watch"):
        watch = (section_title("À surveiller") +
                 f'<div style="background:#FFFBEB;border:2px solid {GOLD};border-radius:10px;'
                 f'padding:12px 14px;color:{NAVY};font-size:14px;">{e(f["watch"])}</div>')
    return f"""<!doctype html><html><body style="margin:0;background:#F3F4F6;{FONT}">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#F3F4F6;"><tr><td align="center" style="padding:20px 10px;">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#F9FAFB;border-radius:12px;overflow:hidden;">
<tr><td style="background:#fff;padding:18px 20px;border-bottom:3px solid {RED};">
 <table cellpadding="0" cellspacing="0"><tr>
  <td width="44" height="44" align="center" valign="middle" style="width:44px;height:44px;background:{NAVY};border-radius:9px;border-bottom:4px solid {RED};color:#fff;font-size:28px;font-weight:800;line-height:44px;">S</td>
  <td style="padding-left:12px;">
   <div style="font-size:22px;font-weight:800;"><span style="color:{NAVY};">State</span><span style="color:{RED};">doku</span> &#127482;&#127480;</div>
   <div style="color:{GREY};font-size:13px;">Récap SEO hebdo, {e(f["date"])}</div>
  </td></tr></table>
</td></tr>
<tr><td style="padding:16px 14px 22px;">
 <div style="background:{sbg};border:2px solid {sc};border-radius:10px;padding:12px 14px;">
  <span style="display:inline-block;background:{sc};color:#fff;font-weight:700;font-size:12px;padding:3px 9px;border-radius:10px;">AdSense : {e(slabel)}</span>
  <div style="color:{NAVY};font-size:14px;margin-top:8px;">{e(f["adsense"].get("note", ""))}</div>
 </div>
 {section_title("Les chiffres clés")}
 <table width="100%" cellpadding="0" cellspacing="0">{rows}</table>
 {section_title("Jeu quotidien")}
 <table width="100%" cellpadding="0" cellspacing="0" style="background:#fff;border:2px solid #E5E7EB;border-radius:10px;font-size:14px;">{game_rows}</table>
 {section_title("Changé cette semaine")}
 <div style="background:#ECFDF5;border:2px solid {GREEN};border-radius:10px;padding:12px 14px;color:{NAVY};font-size:14px;">{e(f["change"])}</div>
 {watch}
</td></tr>
<tr><td align="center" style="padding:12px;color:{GREY};font-size:12px;">Envoyé par la routine SEO du samedi, d'après les relevés du vendredi.</td></tr>
</table></td></tr></table></body></html>"""


if __name__ == "__main__":
    out = build(json.load(open(sys.argv[1], encoding="utf-8")))
    for bad in ("—", "–", "‒"):
        assert bad not in out, "unicode dash in the email"
    sys.stdout.write(out)
