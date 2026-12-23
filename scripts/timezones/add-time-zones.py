#!/usr/bin/env python3
"""Time zone section, quick stat and FAQ answer of the 100 EN and ES state
pages, and the clocks, map and clock-change dates of the three time zone pages.
Counties come from scripts/data/time-zones.json (build-time-zone-maps.py);
offsets and dates are computed with zoneinfo, not typed. Idempotent.
    python3 scripts/timezones/add-time-zones.py
"""
import html, json, re, sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo
ROOT = Path(__file__).resolve().parents[2]
STATES = json.loads((ROOT / 'data/states.json').read_text(encoding='utf-8')); DATA = json.loads((ROOT / 'scripts/data/time-zones.json').read_text(encoding='utf-8'))
esc = lambda s: html.escape(s, quote=False)
VER = 1
js = re.search(r'local-time\.js\?v=(\d+)', (ROOT / 'learn/states-by-time-zone/index.html').read_text(encoding='utf-8'))
if js: VER = int(js.group(1))
SCRIPT = f'<script src="/js/local-time.js?v={VER}" defer></script>'
IANA = {'E': 'America/New_York', 'C': 'America/Chicago', 'M': 'America/Denver', 'P': 'America/Los_Angeles', 'A': 'America/Anchorage', 'H': 'Pacific/Honolulu', 'AZ': 'America/Phoenix', 'ADAK': 'America/Adak'}
NAME = {'en': {'E': 'Eastern Time', 'C': 'Central Time', 'M': 'Mountain Time', 'P': 'Pacific Time', 'A': 'Alaska Time', 'H': 'Hawaii-Aleutian Time'},
        'es': {'E': 'hora del Este', 'C': 'hora Central', 'M': 'hora de la Montaña', 'P': 'hora del Pacífico', 'A': 'hora de Alaska', 'H': 'hora de Hawái-Aleutianas'},
        'fr': {'E': 'Est', 'C': 'Central', 'M': 'Montagne', 'P': 'Pacifique', 'A': 'Alaska', 'H': 'Hawaï-Aléoutiennes'}}
ABBR = {'E': ('EST', 'EDT'), 'C': ('CST', 'CDT'), 'M': ('MST', 'MDT'), 'P': ('PST', 'PDT'), 'A': ('AKST', 'AKDT'), 'H': ('HST', 'HST')}
WINTER, SUMMER = datetime(2027, 1, 15, 17, tzinfo=timezone.utc), datetime(2027, 7, 15, 16, tzinfo=timezone.utc)   # both noon in New York
off = lambda tz, t: int(t.astimezone(ZoneInfo(tz)).utcoffset().total_seconds() // 3600)
hour = lambda tz, t: t.astimezone(ZoneInfo(tz)).hour
assert hour(IANA['E'], WINTER) == hour(IANA['E'], SUMMER) == 12
CAP = lambda x: x[0].upper() + x[1:]
def T(h, l):
    if l == 'es': return f'{h}:00'
    if l == 'fr': return f'{h} h'
    return 'noon' if h == 12 else f'{h} a.m.'
def AND(x, l):
    w = {'en': 'and', 'es': 'y', 'fr': 'et'}[l]
    if l == 'es' and re.match(r'I|Hi', x[-1]): w = 'e'
    return x[0] if len(x) == 1 else ', '.join(x[:-1]) + (',' if l == 'en' and len(x) > 2 else '') + f' {w} ' + x[-1]
CSS = '<style>.tzg{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:0 0 14px}.tzc{border:2px solid var(--border);border-radius:10px;padding:12px 14px;line-height:1.35}.tzc b{display:block;font-size:.88rem;color:var(--navy)}.tzc small{display:block;font-size:.8rem;color:var(--text-2)}.tzt{display:block;font-size:1.5rem;font-weight:800;color:var(--navy);font-variant-numeric:tabular-nums;margin:2px 0}.tzd{display:block;font-size:.8rem;color:var(--text-2);min-height:1.35em}</style>'
def card(tz, title, l, sub=''):
    a, b = off(tz, WINTER), off(tz, SUMMER)
    d = {'en': 'winter and summer', 'es': 'invierno y verano', 'fr': 'hiver et été'}[l] if a != b else {'en': 'all year', 'es': 'todo el año', 'fr': "toute l'année"}[l]
    return f'<div class="tzc" data-tz="{tz}"><b>{esc(title)}</b>' + (f'<small>{sub}</small>' if sub else '') + f'<span class="tzt">UTC{a}' + (f' / {b}' if a != b else '') + f'</span><span class="tzd">{d}</span></div>'

# ---- the states a line crosses: main zone, other zone, where, cities, extra ----
CNT = lambda u, z: DATA[u]['zones'][z]
SPLIT = {
 'FL': ('E', 'C', 'Miami, Orlando, Tampa', 'Pensacola, Panama City', 'the western Panhandle', 'el oeste del Panhandle',
        'Gulf County is cut in two: the north is on Central Time, the south coast, with Port St. Joe, on Eastern Time.', 'El condado de Gulf queda partido en dos: el norte tiene hora Central y la costa sur, con Port St. Joe, hora del Este.'),
 'ID': ('M', 'P', 'Boise, Idaho Falls, Pocatello', "Coeur d'Alene, Lewiston", 'the northern panhandle', 'el norte del estado',
        'Idaho County is cut in two along the Salmon River: Pacific Time north and east of the river, Mountain Time south and west of it.', 'El condado de Idaho queda partido por el río Salmon: hora del Pacífico al norte y al este del río, hora de la Montaña al sur y al oeste.'),
 'IN': ('E', 'C', 'Indianapolis, Fort Wayne, South Bend', 'Gary, Evansville', 'the corners near Chicago and Evansville', 'las esquinas cercanas a Chicago y Evansville', '', ''),
 'KS': ('C', 'M', 'Wichita, Topeka, Kansas City', 'Goodland', 'four counties in the far west', 'cuatro condados del extremo oeste', '', ''),
 'KY': ('E', 'C', 'Louisville, Lexington', 'Bowling Green, Owensboro, Paducah', 'the west of the state', 'el oeste del estado', '', ''),
 'MI': ('E', 'C', 'Detroit, Grand Rapids, Marquette', 'Iron Mountain, Ironwood', 'four Upper Peninsula counties on the Wisconsin line', 'cuatro condados de la Península Superior junto a Wisconsin', '', ''),
 'NE': ('C', 'M', 'Omaha, Lincoln, North Platte', 'Scottsbluff, Ogallala', 'the west of the state', 'el oeste del estado',
        'Cherry County is cut in two: Valentine, its seat, is on Central Time, and the western part is on Mountain Time.', 'El condado de Cherry queda partido en dos: Valentine, su sede, tiene hora Central y la parte oeste, hora de la Montaña.'),
 'ND': ('C', 'M', 'Fargo, Bismarck, Minot', 'Dickinson', 'the southwest', 'el suroeste',
        'Three more counties, Dunn, McKenzie and Sioux, are cut in two by the line.', 'Otros tres condados, Dunn, McKenzie y Sioux, quedan partidos por la línea.'),
 'OR': ('P', 'M', 'Portland, Salem, Eugene, Bend', 'Ontario', 'most of Malheur County, on the Idaho line', 'la mayor parte del condado de Malheur, junto a Idaho',
        'The southern end of Malheur County stays on Pacific Time.', 'El extremo sur del condado de Malheur conserva la hora del Pacífico.'),
 'SD': ('C', 'M', 'Sioux Falls, Pierre, Aberdeen', 'Rapid City', 'the west of the state', 'el oeste del estado',
        'Stanley County, across the Missouri River from Pierre, is cut in two by the line: most of it is on Mountain Time, but Fort Pierre, its seat, keeps Central Time like the capital.', 'El condado de Stanley, al otro lado del río Misuri frente a Pierre, queda partido por la línea: la mayor parte tiene hora de la Montaña, pero Fort Pierre, su sede, usa la hora Central, como la capital.'),
 'TN': ('C', 'E', 'Nashville, Memphis', 'Knoxville, Chattanooga', 'most of East Tennessee', 'la mayor parte del este', '', ''),
 'TX': ('C', 'M', 'Houston, Dallas, Austin, San Antonio', 'El Paso', 'El Paso and Hudspeth counties, in the far west', 'los condados de El Paso y Hudspeth, en el extremo oeste',
        'By custom, the Guadalupe Mountains corner of Culberson County also keeps Mountain Time.', 'Por costumbre, la zona de las montañas Guadalupe, en el condado de Culberson, también usa la hora de la Montaña.'),
}
MX = 'America/Mexico_City'
def section(s, l):
    u, name = s['id'], s['names'][l]; z = next(iter(DATA[u]['zones'])); tz = IANA['AZ'] if u == 'AZ' else IANA[z]; nz = NAME[l]
    slug = s['names']['en'].lower().replace(' ', '-'); en = l == 'en'; a, b = off(tz, WINTER), off(tz, SUMMER); w, su = ABBR[z]
    cards = [card(tz, name, l)]; p2 = fig = ''
    offs = (f'{nz[z][0].upper() + nz[z][1:]} is UTC{a} in winter ({w}) and UTC{b} in summer ({su}).' if en else f'La {nz[z]} es UTC{a} en invierno ({w}) y UTC{b} en verano ({su}).') if a != b else ''
    hw, hs = hour(tz, WINTER), hour(tz, SUMMER)
    if u in SPLIT:
        m, o, c1, c2, wh, wes, xe, xs = SPLIT[u]; assert m == z and o in ('E', 'C', 'M', 'P'); tz2 = IANA[o]
        cards = [card(tz, ('Most of ' if en else 'Mayor parte de ') + name, l), card(tz2, c2, l)]
        w2 = ',' if u == 'TX' else (', with ' if en else ', con ') + AND(c2.split(", "), l) + ','
        lead = (f'Most of {name}, including {AND(c1.split(", "), l)}, is on <strong>{nz[m]}</strong>; {wh}{w2} {"are" if re.match("the corners|four|El Paso", wh) else "is"} on <strong>{nz[o]}</strong>.' if en else
                f'La mayor parte de {name}, con {AND(c1.split(", "), l)}, tiene <strong>{nz[m]}</strong>; {wes}{w2} {"tienen" if re.match("las|cuatro|los", wes) else "tiene"} <strong>{nz[o]}</strong>.')
        noon = f'When it is noon in New York, it is {T(hw, l)} in {c1.split(", ")[0]} and {T(hour(tz2, WINTER), l)} in {c2.split(", ")[0]}.' if en else f'Cuando son las 12:00 en Nueva York, son las {T(hw, l)} en {c1.split(", ")[0]} y las {T(hour(tz2, WINTER), l)} en {c2.split(", ")[0]}.'
        if m == 'E': noon = f'When it is noon in {c1.split(", ")[0]}, it is 11 a.m. in {c2.split(", ")[0]}.' if en else f'Cuando son las 12:00 en {c1.split(", ")[0]}, son las 11:00 en {c2.split(", ")[0]}.'
        if u != 'OR':
            cs = DATA[u]['zones'][o]; n = len(cs)
            p2 = (f'The {n if n > 9 else ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine"][n]} counties entirely on {nz[o]} are {AND(cs, l)}.' if en else f'Los {n if n > 9 else ["", "", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve"][n]} condados enteros con {nz[o]} son {AND(cs, l)}.')
        p2 = f'<p style="margin:0 0 14px;line-height:1.7;">{(p2 + " " + (xe if en else xs)).strip()}</p>\n    '
        W, H = DATA[u]['size']; src = f'/img/maps/time-zones/{slug}-time-zone-map-{l}.svg'; ttl = f'{name} time zone map' if en else f'Mapa de las zonas horarias de {name}'
        alt = f'{name} time zone map by county: {nz[m]} and {nz[o]}, with the line between them in red' if en else f'Mapa de {name} por condados: {nz[m]} y {nz[o]}, con la línea entre ambas en rojo'
        fig = f'<figure style="margin:0 0 14px;"><a href="{src}"><img src="{src}" width="{W}" height="{H}" alt="{esc(alt)}" loading="lazy" decoding="async" style="display:block;width:100%;height:auto;border:1px solid var(--border);border-radius:10px;"></a><figcaption style="font-size:.85rem;color:var(--text-2);margin-top:6px;">{esc(ttl)}. {"The red line is the time zone boundary" if en else "La línea roja es el límite entre las dos zonas"}. <a href="{src}" download style="font-weight:700;color:var(--navy);">{"Download (SVG)" if en else "Descargar (SVG)"}</a>.</figcaption></figure>\n    '
    elif u == 'AK':
        cards.append(card(IANA['ADAK'], 'Adak', l))
        lead = f'Alaska is on <strong>Alaska Time</strong>, four hours behind New York. The Aleutian Islands west of 169°30\' W, with Adak and Atka, are on Hawaii-Aleutian Time, one hour further behind, and unlike Hawaii they do change their clocks.' if en else f'Alaska tiene <strong>hora de Alaska</strong>, cuatro horas menos que Nueva York. Las islas Aleutianas al oeste de 169°30\' O, con Adak y Atka, tienen hora de Hawái-Aleutianas, una hora menos, y a diferencia de Hawái sí cambian la hora.'
        noon = 'When it is noon in New York, it is 8 a.m. in Anchorage.' if en else 'Cuando son las 12:00 en Nueva York, son las 8:00 en Anchorage.'; assert hw == hs == 8 and hour(IANA['ADAK'], WINTER) == 7
    elif u == 'AZ':
        cards.append(card(IANA['M'], 'Navajo Nation' if en else 'Nación Navajo', l)); offs = ''; assert (hw, hs) == (10, 9) and a == b == -7
        lead = f'Arizona is on <strong>Mountain Standard Time (MST, UTC-7) all year</strong>: it does not observe daylight saving time. The Navajo Nation, in the northeast, does change its clocks; the Hopi Reservation, which it surrounds, does not.' if en else 'Arizona tiene <strong>hora estándar de la Montaña (MST, UTC-7) todo el año</strong>: no aplica el horario de verano. La Nación Navajo, en el noreste, sí cambia la hora; la reserva hopi, rodeada por ella, no.'
        noon = 'So Phoenix shows the same time as Denver in winter and the same time as Los Angeles in summer. When it is noon in New York, it is 10 a.m. in Phoenix in winter and 9 a.m. in summer.' if en else 'Por eso Phoenix tiene la misma hora que Denver en invierno y la misma que Los Ángeles en verano. Cuando son las 12:00 en Nueva York, en Phoenix son las 10:00 en invierno y las 9:00 en verano.'
    elif u == 'HI':
        assert (hw, hs) == (7, 6) and a == b == -10; offs = ''
        lead = 'Hawaii is on <strong>Hawaii-Aleutian Standard Time (HST, UTC-10) all year</strong>: it does not observe daylight saving time.' if en else 'Hawái tiene <strong>hora estándar de Hawái-Aleutianas (HST, UTC-10) todo el año</strong>: no aplica el horario de verano.'
        noon = 'It is two hours behind Los Angeles and five behind New York in winter, three and six in summer.' if en else 'En invierno tiene dos horas menos que Los Ángeles y cinco menos que Nueva York; en verano, tres y seis.'
    else:
        lead = f'All of {name} is on <strong>{nz[z]}</strong>.' if en else f'Todo {name} tiene <strong>{nz[z]}</strong>.'
        if not en: lead = f'En todo el estado de {name} rige la <strong>{nz[z]}</strong>.'
        if u == 'NV':
            cards.append(card(IANA['M'], 'West Wendover', l))
            lead = 'Nevada is on <strong>Pacific Time</strong>, except the city of West Wendover, on the Utah line, which has officially been on Mountain Time since 1999. Jackpot, on the Idaho line, also keeps Mountain Time by custom.' if en else 'Nevada tiene <strong>hora del Pacífico</strong>, salvo la ciudad de West Wendover, junto a Utah, que oficialmente tiene hora de la Montaña desde 1999. Jackpot, junto a Idaho, también la usa por costumbre.'
        assert hw == hs
        if u == 'AL': lead += ' By custom, Phenix City, next to Columbus, Georgia, keeps Eastern Time.' if en else ' Por costumbre, Phenix City, junto a Columbus (Georgia), usa la hora del Este.'
        if u == 'OK': lead += ' By custom, the village of Kenton, at the western end of the Panhandle, keeps Mountain Time.' if en else ' Por costumbre, el pueblo de Kenton, en el extremo oeste del Panhandle, usa la hora de la Montaña.'
        if z == 'E': noon = f'When it is noon in {name}, it is 9 a.m. in Los Angeles.' if u == 'NY' else f'That is the same time as New York, and three hours ahead of Los Angeles.'
        else: noon = f'When it is noon in New York, it is {T(hw, l)} in {name}.'
        if not en: noon = ('Son tres horas más que en Los Ángeles.' if u == 'NY' else 'Es la misma hora que en Nueva York y tres horas más que en Los Ángeles.') if z == 'E' else f'Cuando son las 12:00 en Nueva York, son las {T(hw, l)} en {name}.'
    if not en:
        d1, d2 = (off(tz, t) - off(MX, t) for t in (WINTER, SUMMER))
        say = lambda d: 'la misma hora que' if d == 0 else f'{["", "una hora", "dos horas", "tres horas", "cuatro horas"][abs(d)]} {"más" if d > 0 else "menos"} que'
        noon += f' Respecto a Ciudad de México, que ya no cambia la hora: {say(d1)} allí en invierno' + (f' y {say(d2)} allí en verano.' if d1 != d2 else ' y en verano.')
    dst = ''
    if u not in ('AZ', 'HI'): dst = (f'<p style="margin:0 0 14px;line-height:1.7;">Clocks go forward one hour on the second Sunday of March and back one hour on the first Sunday of November, at 2 a.m. local time. <span data-tz-next="{tz}"></span></p>' if en else f'<p style="margin:0 0 14px;line-height:1.7;">El reloj se adelanta una hora el segundo domingo de marzo y se atrasa una hora el primer domingo de noviembre, a las 2:00 de la madrugada. <span data-tz-next="{tz}"></span></p>') + '\n    '
    H = f'{name} time zone: what time is it now?' if en else f'Zona horaria de {name}: ¿qué hora es ahora?'
    hub = '<a href="/learn/states-by-time-zone/">US time zone map and the time in every state</a>' if en else '<a href="/es/learn/zonas-horarias-eeuu/">Mapa de zonas horarias de Estados Unidos y hora actual</a>'
    src = 'Source: 49 CFR part 71 (US Department of Transportation) and the county zones of the National Weather Service' if en else 'Fuente: 49 CFR parte 71 (Departamento de Transporte de EE.UU.) y zonas por condado del Servicio Meteorológico Nacional'
    return f'''<!-- state-time -->
    <h2 id="time">{esc(H)}</h2>
    {CSS}
    <div class="tzg">{"".join(cards)}</div>
    <p style="margin:0 0 14px;line-height:1.7;">{re.sub(" +", " ", f"{lead} {offs} {noon}")}</p>
    {p2}{fig}{dst}<p style="font-size:.85rem;color:var(--text-2);">{src}. {hub}.</p>
    {SCRIPT}
    <!-- /state-time -->
    ''', re.sub('<[^>]+>', '', re.sub(' +', ' ', f'{lead} {offs}')).strip()

QS = {'en': {k: v for k, v in NAME['en'].items()}, 'es': {'E': 'Este', 'C': 'Central', 'M': 'Montaña', 'P': 'Pacífico', 'A': 'Alaska', 'H': 'Hawái-Aleutianas'}}
# ---- the three time zone pages ----
def sunday(y, m, nth):
    d = date(y, m, 1); return d + timedelta((6 - d.weekday()) % 7 + 7 * (nth - 1))
MON = {'en': ('March', 'November'), 'fr': ('mars', 'novembre'), 'es': ('marzo', 'noviembre')}
def D(d, l): m = MON[l][d.month == 11]; return f'{m} {d.day}, {d.year}' if l == 'en' else f'{d.day} {m} {d.year}' if l == 'fr' else f'{d.day} de {m} de {d.year}'
HUB = {
 'en': dict(file='learn/states-by-time-zone', table='tbl', first='<h2 id="each-state">', head=[('E', 'New York, Miami'), ('C', 'Chicago, Dallas'), ('M', 'Denver, Salt Lake City'), ('AZ', 'Phoenix'), ('P', 'Los Angeles, Seattle'), ('A', 'Anchorage'), ('H', 'Honolulu')],
   az='Arizona', title='US Time Zone Map: Current Time Now in Every State', desc='US time zone map drawn mostly along county lines, the time now in every zone, what zone each state is in, and a county map of the 12 states the line cuts.',
   h1='US time zone map: what time is it in each state?', now='Current time in the United States', map='US time zone map', alt='Time zone map of the United States with state borders: Pacific, Mountain, Central, Eastern, Alaska and Hawaii-Aleutian, the line drawn mostly along county boundaries',
   cap='When it is noon in the East, it is 11 a.m. Central, 10 a.m. Mountain and 9 a.m. Pacific. The dark line follows the legal boundary, mostly along county lines, through 12 of the lower 48 states. Two small exceptions are not shown: West Wendover, Nevada, on Mountain Time, and the western Aleutians, on Hawaii-Aleutian Time.', free='Free to use with credit to statedoku.com', lic='/learn/us-map/#license', dl='Download',
   law='Dates under current federal law. The House passed a bill for permanent daylight saving time in July 2026; the Senate has not (December 2026).', dst='When do the clocks change?', dp='In every state except Hawaii and Arizona, clocks go forward one hour at 2 a.m. on the second Sunday of March and back one hour at 2 a.m. on the first Sunday of November.', th=('Year', 'Clocks go forward', 'Clocks go back')),
 'fr': dict(file='fr/learn/fuseaux-horaires-etats-unis', table='lt', first='<h2 id="chaque-etat">', head=[('E', 'New York, Miami'), ('C', 'Chicago, Dallas'), ('M', 'Denver, Salt Lake City'), ('AZ', 'Phoenix'), ('P', 'Los Angeles, Las Vegas'), ('A', 'Anchorage'), ('H', 'Honolulu')],
   az='Arizona', title='Fuseaux horaires des États-Unis : carte et heure', desc="Carte des fuseaux horaires des États-Unis, heure actuelle à New York, Chicago, Denver et Los Angeles, fuseau de chaque État et décalage avec la France.",
   h1="Fuseaux horaires des États-Unis : carte et heure actuelle", now='Quelle heure est-il aux États-Unis ?', map='Carte des fuseaux horaires des États-Unis', alt="Carte des fuseaux horaires des États-Unis avec les frontières des États : Pacifique, Montagne, Central, Est, Alaska et Hawaï-Aléoutiennes, la limite suivant les comtés",
   cap="Quand il est midi sur la côte Est, il est 11 h dans la zone Central, 10 h dans les Rocheuses et 9 h sur le Pacifique. Le trait foncé suit la limite légale, le plus souvent le long des comtés. Deux petites exceptions n'y figurent pas : West Wendover (Nevada), à l'heure des Rocheuses, et les Aléoutiennes occidentales, à l'heure d'Hawaï-Aléoutiennes.", free='Carte libre de droits avec crédit à statedoku.com', lic='/fr/learn/carte-des-etats-unis/#licence', dl='Télécharger',
   law="Dates selon la loi fédérale actuelle. La Chambre des représentants a voté en juillet 2026 un texte pour l'heure d'été permanente, pas le Sénat (décembre 2026).", dst="Dates du changement d'heure aux États-Unis", dp="Partout sauf à Hawaï et en Arizona, on avance d'une heure à 2 h du matin le deuxième dimanche de mars et on recule d'une heure à 2 h du matin le premier dimanche de novembre.", th=('Année', "Passage à l'heure d'été", "Retour à l'heure d'hiver")),
 'es': dict(file='es/learn/zonas-horarias-eeuu', table='lt', first='<h2 id="cada-estado">', head=[('E', 'Nueva York, Miami'), ('C', 'Chicago, Dallas'), ('M', 'Denver, Salt Lake City'), ('AZ', 'Phoenix'), ('P', 'Los Ángeles, Las Vegas'), ('A', 'Anchorage'), ('H', 'Honolulu')],
   az='Arizona', title='Zonas horarias de Estados Unidos: mapa y hora actual', desc='Mapa de las zonas horarias de Estados Unidos, qué hora es ahora en Nueva York, Chicago, Denver y Los Ángeles, y la zona horaria de cada estado.',
   h1='Zonas horarias de Estados Unidos: mapa y hora actual', now='¿Qué hora es en Estados Unidos?', map='Mapa de zonas horarias de Estados Unidos', alt='Mapa de las zonas horarias de Estados Unidos con las fronteras de los estados: Pacífico, Montaña, Central, Este, Alaska y Hawái-Aleutianas, con el límite trazado por condados',
   cap='Cuando son las 12:00 en la costa este, son las 11:00 en la zona Central, las 10:00 en la Montaña y las 9:00 en el Pacífico. La línea oscura sigue el límite legal, casi siempre por los bordes de los condados. No se muestran dos pequeñas excepciones: West Wendover (Nevada), con hora de la Montaña, y las Aleutianas occidentales, con hora de Hawái-Aleutianas.', free='Mapa de uso libre con crédito a statedoku.com', lic='/es/learn/mapa-de-estados-unidos/#licencia', dl='Descargar',
   law='Fechas según la ley federal actual. La Cámara de Representantes aprobó en julio de 2026 un proyecto de horario de verano permanente; el Senado, no (diciembre de 2026).', dst='¿Cuándo cambia la hora en Estados Unidos?', dp='En todos los estados salvo Hawái y Arizona, el reloj se adelanta una hora a las 2:00 del segundo domingo de marzo y se atrasa una hora a las 2:00 del primer domingo de noviembre.', th=('Año', 'Empieza el horario de verano', 'Termina el horario de verano')),
}
CITY = [('New York', 'NY', 'E'), ('Los Angeles', 'CA', 'P'), ('Chicago', 'IL', 'C'), ('Houston', 'TX', 'C'), ('Phoenix', 'AZ', 'AZ'), ('Philadelphia', 'PA', 'E'), ('Dallas', 'TX', 'C'), ('Las Vegas', 'NV', 'P'), ('Denver', 'CO', 'M'), ('Miami', 'FL', 'E'), ('Pensacola', 'FL', 'C'),
        ('Atlanta', 'GA', 'E'), ('Boston', 'MA', 'E'), ('Detroit', 'MI', 'E'), ('Nashville', 'TN', 'C'), ('Memphis', 'TN', 'C'), ('Knoxville', 'TN', 'E'), ('Louisville', 'KY', 'E'), ('Indianapolis', 'IN', 'E'), ('Minneapolis', 'MN', 'C'), ('New Orleans', 'LA', 'C'), ('Kansas City', 'MO', 'C'),
        ('El Paso', 'TX', 'M'), ('Salt Lake City', 'UT', 'M'), ('Albuquerque', 'NM', 'M'), ('Boise', 'ID', 'M'), ('Rapid City', 'SD', 'M'), ('Seattle', 'WA', 'P'), ('Portland', 'OR', 'P'), ('Anchorage', 'AK', 'A'), ('Honolulu', 'HI', 'H')]
CL = {'en': ('What time zone is each big city in?', ('City', 'Time zone', 'Time now'), {}, 'all year'),
      'fr': ('Fuseau horaire et heure des grandes villes', ('Ville', 'Fuseau', 'Heure actuelle'), {'Philadelphia': 'Philadelphie', 'New Orleans': 'La Nouvelle-Orléans'}, "toute l'année"),
      'es': ('Zona horaria y hora de las grandes ciudades', ('Ciudad', 'Zona horaria', 'Hora actual'), {'New York': 'Nueva York', 'Los Angeles': 'Los Ángeles', 'Philadelphia': 'Filadelfia', 'New Orleans': 'Nueva Orleans'}, 'todo el año')}
for c, u, z in CITY:      # each city's zone is one of its state's
    assert z == 'AZ' or z in DATA[u]['zones'] or u == 'AZ', (c, u)
def cities(l, cls):
    H, th, ren, ay = CL[l]; by = {x['id']: x['names'][l] for x in STATES}; rows = ''
    for c, u, z in sorted(CITY, key=lambda t: ren.get(t[0], t[0])):
        n = CAP(NAME[l]['M' if z == 'AZ' else z]) if l != 'es' else QS['es']['M' if z == 'AZ' else z]; tz = IANA[z]; a, b = off(tz, WINTER), off(tz, SUMMER)
        rows += f'<tr><td>{ren.get(c, c)}, {by[u]}</td><td>{n}{" (" + ay + ": UTC" + str(a) + ")" if a == b else ""}</td><td data-tzi="{tz}">UTC{a}{" / " + str(b) if a != b else ""}</td></tr>'
    return f'<!-- tz-cities -->\n    <h2 id="cities">{H}</h2>\n    <table class="{cls}"><thead><tr>{"".join(f"<th>{x}</th>" for x in th)}</tr></thead><tbody>{rows}</tbody></table>\n    <!-- /tz-cities -->'
for l, h in HUB.items():
    f = ROOT / h['file'] / 'index.html'; t = f.read_text(encoding='utf-8'); b = f'/img/maps/us/us-time-zone-map-{l}'; A = 'font-weight:700;color:var(--navy);'
    assert (ROOT / h['lic'].split('#')[0].strip('/') / 'index.html').read_text(encoding='utf-8').count(f'id="{h["lic"].split("#")[1]}"') == 1 and 70 <= len(h['desc']) <= 160 and len(h['title']) <= 60, (l, len(h['desc']), len(h['title']))
    cards = ''.join(card(IANA[z], h['az'] if z == 'AZ' else CAP(NAME[l][z]), l, c) for z, c in h['head'])
    block = f'''<!-- tz-map -->
    <h2 id="now">{h['now']}</h2>
    {CSS}
    <div class="tzg">{cards}</div>
    <h2 id="map">{h['map']}</h2>
    <figure style="margin:0 0 18px;"><a href="{b}.svg"><img src="{b}.png" width="2236" height="1446" alt="{esc(h['alt'])}" decoding="async" style="display:block;width:100%;height:auto;border:1px solid var(--border);border-radius:10px;"></a>
      <figcaption style="font-size:.88rem;color:var(--text-2);margin-top:8px;">{h['cap']} <a href="{h['lic']}" style="color:var(--text-2);">{h['free']}</a>. {h['dl']}: <a href="{b}.png" download style="{A}">PNG</a>, <a href="{b}.svg" download style="{A}">SVG</a>, <a href="{b}.pdf" download style="{A}">PDF</a>.</figcaption></figure>
    {SCRIPT}
    <!-- /tz-map -->'''.replace(': <a href="' + b + '.png"', (' : ' if l == 'fr' else ': ') + f'<a href="{b}.png"')
    y0 = 2027; rows = ''.join(f'<tr><td>{y}</td><td>{D(sunday(y, 3, 2), l)}</td><td>{D(sunday(y, 11, 1), l)}</td></tr>' for y in range(y0, y0 + 5))
    for y in range(y0, y0 + 5):       # against the time zone database
        for d, w in ((sunday(y, 3, 2), 1), (sunday(y, 11, 1), -1)):
            o = [datetime(d.year, d.month, d.day, hh, tzinfo=ZoneInfo(IANA['C'])).utcoffset() for hh in (0, 12)]; assert (o[1] - o[0]).total_seconds() == 3600 * w
    dst = f'''<!-- tz-dst -->
    <h2 id="dst">{h['dst']}</h2>
    <p>{h['dp']} <span data-tz-next="America/New_York"></span></p>
    <table class="{h['table']}"><thead><tr>{''.join(f'<th>{x}</th>' for x in h['th'])}</tr></thead><tbody>{rows}</tbody></table>
    <p style="font-size:.88rem;color:var(--text-2);">{h['law']}</p>
    <!-- /tz-dst -->'''
    if '<!-- tz-map -->' in t: t = re.sub(r'<!-- tz-map -->.*?<!-- /tz-map -->', lambda m: block, t, flags=re.S)
    else: t, k = re.subn(r'<figure class="tz-map".*?</figure>', lambda m: block, t, flags=re.S); assert k == 1, l
    # the split states link to their county map
    if l == 'en':
        for u in [*SPLIT, 'AK', 'NV']:
            nm = next(x['names']['en'] for x in STATES if x['id'] == u); t = t.replace(f'<tr><td>{nm}</td><td>', f'<tr><td><a href="/states/{nm.lower().replace(" ", "-")}/#time">{nm}</a></td><td>')
        assert t.count('/#time">') == 14
        t = t.replace('US States by Time Zone (Eastern, Central, Mountain, Pacific)</p>', 'US time zone map</p>')
    if l == 'es':
        by = {x['id']: x for x in STATES}; ln = AND([f'<a href="/es/states/{by[u]["names"]["en"].lower().replace(" ", "-")}/#time">{by[u]["names"]["es"]}</a>' for u in SPLIT], 'es')
        par = f'<!-- tz-split --><p>Mapa por condados y lista de condados de cada zona: {ln}.</p><!-- /tz-split -->'
        t = re.sub(r'\s*<!-- tz-split -->.*?<!-- /tz-split -->', '', t); t, k = re.subn(r'(<h2>Estados que cruzan 2 zonas horarias</h2>.*?</ul>)', lambda m: m.group(1) + '\n    ' + par, t, count=1, flags=re.S); assert k == 1
    ct = cities(l, h['table']); t = re.sub(r'<!-- tz-cities -->.*?<!-- /tz-cities -->\s*', '', t, flags=re.S)
    k = re.search(r'\n\s*<h2[^>]*>(The six US time zones at a glance|Les 6 fuseaux horaires|Las 6 zonas horarias)', t); t = t[:k.start()] + '\n    ' + ct + '\n' + t[k.start():].lstrip('\n') if t[k.start()] == '\n' else t
    if '<!-- tz-dst -->' in t: t = re.sub(r'<!-- tz-dst -->.*?<!-- /tz-dst -->', lambda m: dst, t, flags=re.S)
    else:
        at = {'en': '<h2>Daylight saving time exceptions</h2>', 'fr': "<h2>L'Arizona et l'heure d'été (DST)</h2>", 'es': '<h2>Arizona y el horario de verano</h2>'}[l]; assert t.count(at) == 1; t = t.replace(at, dst + '\n\n    ' + at)
    t = re.sub(r'<title>[^<]*', lambda m: f"<title>{h['title']} | Statedoku" if len(h['title']) <= 48 else f"<title>{h['title']}", t)
    t = re.sub(r'(<meta (?:property|name)="(?:og|twitter):title" content=")[^"]*', lambda m: m.group(1) + h['title'], t)
    t = re.sub(r'(<meta (?:name|property)="(?:og:|twitter:)?description" content=")[^"]*', lambda m: m.group(1) + h['desc'], t)
    t = re.sub(r'("headline": ")[^"]*', lambda m: m.group(1) + h['title'], t); t, k = re.subn(r'<h1>.*?</h1>', lambda m: f"<h1>{h['h1']}</h1>", t); assert k == 1
    assert not re.search('[\u2012-\u2015]', block + dst); f.write_text(t, encoding='utf-8')
print('3 time zone pages: clocks, map, clock changes')

n = 0
for l, d in (('en', 'states'), ('es', 'es/states')):
    for s in STATES:
        f = ROOT / d / s['names']['en'].lower().replace(' ', '-') / 'index.html'; t = f.read_text(encoding='utf-8')
        t = re.sub(r'<!-- state-time -->.*?<!-- /state-time -->\s*', '', t, flags=re.S)
        sec, ans = section(s, l); ans = ans.replace('"', '')
        assert t.count('<!-- state-population -->') == 1; t = t.replace('<!-- state-population -->', sec + '<!-- state-population -->')
        zs = [next(iter(DATA[s['id']]['zones']))] + ([SPLIT[s['id']][1]] if s['id'] in SPLIT else [])
        val = QS[l][zs[0]] if len(zs) == 1 else (f'{QS["en"][zs[0]].replace(" Time", "")} and {QS["en"][zs[1]].replace(" Time", "")}' if l == 'en' else f'{QS["es"][zs[0]]} y {QS["es"][zs[1]]}')
        lab = 'Time zone' if l == 'en' else 'Zona horaria'
        t, k = re.subn(rf'({lab}</div><div class="value">)[^<]*', lambda m: m.group(1) + val, t); assert k == 1, (f, k)
        q = f'What time zone is {s["names"]["en"]} in?' if l == 'en' else f'¿En qué zona horaria está {s["names"]["es"]}?'
        t, k1 = re.subn(re.escape(q) + r'((?:</strong>)?</summary><p[^>]*>).*?</p>', lambda m: q + m.group(1) + esc(ans) + '</p>', t)
        t, k2 = re.subn(re.escape(q) + r'("\s*,\s*"acceptedAnswer"\s*:\s*\{"@type"\s*:\s*"Answer"\s*,\s*"text"\s*:\s*")(?:[^"\\]|\\.)*', lambda m: q + m.group(1) + ans, t)
        assert k1 == 1 and k2 <= 1, (f, k1, k2)
        assert not re.search('[\u2012-\u2015]', sec + ans); f.write_text(t, encoding='utf-8'); n += 1
print(n, 'state pages: time zone section, quick stat, FAQ')
