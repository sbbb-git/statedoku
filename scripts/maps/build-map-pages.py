#!/usr/bin/env python3
"""/learn/us-map/, /fr/learn/carte-des-etats-unis/ and /es/learn/mapa-de-estados-unidos/.
The maps themselves come from build-us-maps.py and render-us-maps.cjs.
    python3 scripts/maps/build-map-pages.py
"""
import html, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from article_kit import *
esc = html.escape; NB = '\u00a0'
LANGS = {'en': '/learn/us-map/', 'fr': '/fr/learn/carte-des-etats-unis/', 'es': '/es/learn/mapa-de-estados-unidos/'}
REG = {'northeast': 9, 'midwest': 12, 'south': 16, 'west': 13}
for r, n in REG.items(): assert sum(s['region'] == r for s in STATES) == n, r
CAN = [s for s in STATES if s['bordersCanada']]; MEX = [s for s in STATES if s['bordersMexico']]
assert len(CAN) == 13 and len(MEX) == 4
IMG = '/img/maps/us/us-map-'
T = {
 'en': dict(
  lic='license', title='US Map: 50 States, Capitals and Abbreviations, Free Download',
  desc='Map of the United States with all 50 states named, plus versions with capitals, abbreviations and blank. Free to download and print as PNG, PDF or SVG.',
  h1='Map of the United States', sub='The 50 states, with their names, their capitals or their abbreviations, or blank. Free to download and print.', crumb='US Map', dl='Download',
  h={'states': 'US map with state names', 'capitals': 'US map with states and capitals', 'abbreviations': 'US map with state abbreviations', 'blank': 'Blank US map'},
  alt={'states': 'Map of the United States with the names of the 50 states', 'capitals': 'Map of the United States with the 50 states and their capitals', 'abbreviations': 'Map of the United States with the two-letter abbreviation of each state', 'blank': 'Blank outline map of the 50 US states'},
  p={'states': '', 'capitals': 'Each red star is a state capital. The capital is often not the largest city: New York\'s is Albany, California\'s is Sacramento, Florida\'s is Tallahassee. The full list is on <a href="/learn/states-and-capitals/">the 50 states and capitals</a>.',
     'abbreviations': 'These are the two-letter codes of the US Postal Service. Eight states start with M and eight with N, which is where most mix-ups happen: MI is Michigan, MN Minnesota, MO Missouri, MS Mississippi. See <a href="/learn/state-abbreviations/">all the state abbreviations</a>.',
     'blank': 'Outlines only, for a quiz or a lesson: print it and fill in the names. To check yourself on screen, <a href="/play/place-the-state/">place each state on the map</a> in the free game.'}),
 'fr': dict(
  lic='licence', title=f'Carte des États-Unis{NB}: les 50 États et leurs capitales',
  desc='Carte des États-Unis avec le nom des 50 États en français, avec les capitales et en version vierge. À télécharger et imprimer gratuitement en PNG ou PDF.',
  h1='Carte des États-Unis', sub='Les 50 États avec leur nom en français, avec leurs capitales, ou sans aucun nom. À télécharger et à imprimer gratuitement.', crumb='Carte des États-Unis', dl='Télécharger',
  h={'states': 'Carte des 50 États avec leurs noms', 'capitals': 'Carte des États-Unis avec les capitales', 'abbreviations': 'Carte avec les abréviations des États', 'blank': 'Carte des États-Unis vierge'},
  alt={'states': 'Carte des États-Unis avec le nom des 50 États en français', 'capitals': 'Carte des États-Unis avec les 50 États et leurs capitales', 'abbreviations': 'Carte des États-Unis avec le code à deux lettres de chaque État', 'blank': 'Carte vierge des 50 États américains'},
  p={'states': '', 'capitals': 'Chaque étoile rouge est une capitale d\'État. Ce n\'est souvent pas la plus grande ville' + NB + ': celle de l\'État de New York est Albany, celle de la Californie Sacramento, celle de la Floride Tallahassee. La liste complète est sur <a href="/fr/learn/capitales-des-etats/">les capitales des 50 États</a>.',
     'abbreviations': 'Ce sont les codes à deux lettres de la poste américaine (USPS), ceux des adresses. Attention aux États en M' + NB + ': MI est le Michigan, MN le Minnesota, MO le Missouri et MS le Mississippi.',
     'blank': 'Seulement les contours, pour un exercice ou une interrogation' + NB + ': imprimez-la et complétez les noms. Pour s\'entraîner à l\'écran, <a href="/fr/play/place-the-state/">placez chaque État sur la carte</a> dans le jeu gratuit.'}),
 'es': dict(
  lic='licencia', title='Mapa de Estados Unidos con los 50 estados y sus capitales',
  desc='Mapa de Estados Unidos con los nombres de los 50 estados en español, con sus capitales y en blanco. Gratis para descargar e imprimir en PNG, PDF o SVG.',
  h1='Mapa de Estados Unidos', sub='Los 50 estados con su nombre en español, con sus capitales o en blanco. Gratis para descargar e imprimir.', crumb='Mapa de Estados Unidos', dl='Descargar',
  h={'states': 'Mapa de Estados Unidos con nombres', 'capitals': 'Mapa de Estados Unidos con estados y capitales', 'abbreviations': 'Mapa con las abreviaturas de los estados', 'blank': 'Mapa de Estados Unidos en blanco'},
  alt={'states': 'Mapa de Estados Unidos con los nombres de los 50 estados en español', 'capitals': 'Mapa de Estados Unidos con los 50 estados y sus capitales', 'abbreviations': 'Mapa de Estados Unidos con la abreviatura de dos letras de cada estado', 'blank': 'Mapa mudo de los 50 estados de Estados Unidos'},
  p={'states': '', 'capitals': 'Cada estrella roja es la capital de un estado. Muchas veces no es la ciudad más grande: la del estado de Nueva York es Albany, la de California es Sacramento y la de Florida es Tallahassee. La lista completa está en <a href="/es/learn/capitales-de-estados/">las capitales de los 50 estados</a>.',
     'abbreviations': 'Son los códigos de dos letras del servicio postal (USPS), los que se usan en las direcciones. Cuidado con los estados que empiezan por M: MI es Michigan, MN Minnesota, MO Misuri y MS Misisipi.',
     'blank': 'Solo los contornos, para un ejercicio o un examen: imprímelo y completa los nombres. Para practicar en pantalla, <a href="/es/play/place-the-state/">coloca cada estado en el mapa</a> en el juego gratuito.'}),
}
def join(xs, l): return ', '.join(xs[:-1]) + {'en': ' and ', 'fr': ' et ', 'es': ' y '}[l] + xs[-1]
def region(r, l): return join([s['names'][l] for s in sorted((s for s in STATES if s['region'] == r), key=lambda s: s['names'][l])], l)
def src(k, l): return IMG + ('blank' if k == 'blank' else f'{k}-{"en" if k == "abbreviations" else l}')

def block(k, l, first=False):
    t = T[l]; b = src(k, l)
    return f'''{'' if first else f'    <h2 id="{k}">{t["h"][k]}</h2>' + chr(10)}    <figure class="map-fig" style="margin-top:10px">
      <a href="{b}.svg"><img src="{b}.png" width="1118" height="610" alt="{esc(t['alt'][k])}"{' fetchpriority="high"' if first else ' loading="lazy"'} decoding="async"></a>
    </figure>
    <div class="dl"><a href="{b}.png" download>{t['dl']} PNG</a><a href="{b}.pdf" download>PDF</a><a href="{b}.svg" download>SVG</a></div>
''' + (f'    <p>{t["p"][k]}</p>\n' if t['p'][k] else '')
def table(l, heads):
    base = {'en': '/states/', 'es': '/es/states/', 'fr': '/states/'}[l]
    rows = '\n'.join(f'        <tr><td><a href="{base}{SLUG[s["names"]["en"]]}/#map"{" hreflang=" + chr(34) + "en" + chr(34) if l == "fr" else ""}>{s["names"][l]}</a></td><td>{s["id"]}</td><td>{esc(s["capital"])}</td></tr>' for s in sorted(STATES, key=lambda s: s['names'][l].replace('É', 'E')))
    return f'    <div class="tbl-scroll">\n    <table class="tbl">\n      <thead><tr>{"".join(f"<th>{h}</th>" for h in heads)}</tr></thead>\n      <tbody>\n{rows}\n      </tbody>\n    </table>\n    </div>'
def embed(l):
    b = SITE + src('states', l) + '.png'
    return esc(f'<a href="{SITE}{LANGS[l]}"><img src="{b}" width="1118" height="610" style="max-width:100%;height:auto" alt="{T[l]["alt"]["states"]}"></a><br>Statedoku')
def imgs(l):
    return [{'@context': 'https://schema.org', '@type': 'ImageObject', 'contentUrl': SITE + src(k, l) + '.png', 'name': T[l]['h'][k], 'description': T[l]['alt'][k], 'width': 2236, 'height': 1220,
             'license': f'{SITE}{LANGS[l]}#{T[l]["lic"]}', 'acquireLicensePage': f'{SITE}{LANGS[l]}#{T[l]["lic"]}', 'creditText': 'Statedoku', 'copyrightNotice': 'Statedoku', 'creator': {'@type': 'Organization', 'name': 'Statedoku', 'url': SITE + '/'}}
            for k in ('states', 'capitals', 'abbreviations', 'blank')]
W = '    <textarea readonly rows="4" style="width:100%;font:.8rem/1.5 monospace;padding:10px;border:1px solid var(--border);border-radius:8px;" onclick="this.select()" aria-label="{}">{}</textarea>'

en = f'''    <p><strong>The United States has 50 states.</strong> Forty-eight of them share one landmass between Canada and Mexico. Alaska is at the northwest end of the continent, on the other side of Canada, and Hawaii is a chain of islands in the Pacific Ocean, so maps show both in a corner.</p>
{block('states', 'en', True)}    <p>Tap the map to open it full size. Alaska is drawn at about a third of the scale of the other states: it is more than twice as big as Texas.</p>
{block('capitals', 'en')}{block('abbreviations', 'en')}{block('blank', 'en')}
    <h2>How to read the US map</h2>
    <ul>
      <li><strong>Four regions.</strong> The Census Bureau counts 9 states in the Northeast, 12 in the Midwest, 16 in the South and 13 in the West. They are explained on <a href="/learn/us-regions/">US regions</a>.</li>
      <li><strong>Borders with neighbors.</strong> <a href="/learn/states-bordering-canada/">Thirteen states border Canada</a>, by land or water, and <a href="/learn/states-bordering-mexico/">four border Mexico</a>: California, Arizona, New Mexico and Texas.</li>
      <li><strong>Four Corners.</strong> Arizona, Colorado, New Mexico and Utah meet at one point, the only place where four states do.</li>
      <li><strong>Most neighbors.</strong> Missouri and Tennessee each touch eight other states. Maine touches one, New Hampshire. Alaska and Hawaii touch none.</li>
      <li><strong>Not on the map.</strong> Washington, D.C., between Maryland and Virginia, is a federal district and not a state. <a href="/learn/us-territories/">Puerto Rico, Guam and the other territories</a> are not states either.</li>
    </ul>

    <h2>A map of each state</h2>
    <p>Every state has its own map with counties, main cities, the capital and its neighbors, free to download too.</p>
{table('en', ['State (map)', 'Code', 'Capital'])}

    <h2 id="license">Using these maps</h2>
    <p>You can use these maps for free in class, in an article, on a website or in print. Credit statedoku.com, with a link when it is online. Please do not sell them on their own. To show the map on your site, paste this code:</p>
{W.format('Embed code', embed('en'))}
    <p>State outlines come from the US Census Bureau's boundary files, which are in the public domain.</p>'''
faq_en = [('How many states are on the US map?', 'Fifty. Forty-eight are between Canada and Mexico, and the other two are Alaska and Hawaii. Washington, D.C. is a federal district, not a state.'),
          ('Where can I get a free US map to print?', 'On this page: each map downloads as a one-page PDF in landscape format on Letter paper, or as a PNG or SVG image. No sign-up is needed.'),
          ('What are the 48 contiguous states?', 'The 48 states that share one landmass between Canada and Mexico, that is every state except Alaska and Hawaii. They are also called the Lower 48.'),
          ('Which state is the largest on the map?', 'Alaska, although most maps shrink it to fit. Texas is second and California third. Rhode Island is the smallest.')]
fr = f'''    <p><strong>Les États-Unis comptent 50 États.</strong> Quarante-huit forment un seul bloc entre le Canada et le Mexique. L'Alaska occupe l'extrémité nord-ouest du continent, de l'autre côté du Canada, et Hawaï est un archipel du Pacifique{NB}: les cartes les placent dans un coin.</p>
{block('states', 'fr', True)}    <p>Touchez la carte pour l'ouvrir en grand. L'Alaska est dessiné à environ un tiers de l'échelle du reste de la carte{NB}: il est plus de deux fois plus grand que le Texas.</p>
{block('capitals', 'fr')}{block('abbreviations', 'fr')}{block('blank', 'fr')}
    <h2>Lire la carte des États-Unis</h2>
    <ul>
      <li><strong>Quatre régions.</strong> Le Census Bureau compte 9 États dans le Nord-Est, 12 dans le Midwest, 16 dans le Sud et 13 dans l'Ouest. Voir <a href="/fr/learn/regions-des-etats-unis/">les régions des États-Unis</a>.</li>
      <li><strong>Frontières.</strong> Treize États touchent le Canada, sur terre ou sur l'eau, et quatre le Mexique{NB}: la Californie, l'Arizona, le Nouveau-Mexique et le Texas.</li>
      <li><strong>Four Corners.</strong> L'Arizona, le Colorado, le Nouveau-Mexique et l'Utah se touchent en un point, le seul du pays où quatre États se rencontrent.</li>
      <li><strong>Le plus de voisins.</strong> Le Missouri et le Tennessee touchent chacun huit autres États. Le Maine n'en touche qu'un, le Nouveau-Hampshire.</li>
      <li><strong>Absents de la carte.</strong> Washington, D.C., entre le Maryland et la Virginie, est un district fédéral et non un État. <a href="/fr/learn/territoires-americains/">Porto Rico, Guam et les autres territoires</a> n'en sont pas non plus.</li>
    </ul>

    <h2>Les 50 États, leur code et leur capitale</h2>
    <p>Chaque lien ouvre la carte de l'État (page en anglais), avec ses comtés, ses villes et ses voisins.</p>
{table('fr', ['État (carte)', 'Code', 'Capitale'])}

    <h2 id="licence">Utiliser ces cartes</h2>
    <p>Ces cartes sont gratuites en classe, dans un article, sur un site ou sur papier. Citez statedoku.com, avec un lien si c'est en ligne. Merci de ne pas les vendre telles quelles. Pour afficher la carte sur votre site, copiez ce code{NB}:</p>
{W.format("Code d'intégration", embed('fr'))}
    <p>Les contours des États viennent des fichiers du US Census Bureau, dans le domaine public.</p>'''
faq_fr = [(f"Combien y a-t-il d'États sur la carte des États-Unis{NB}?", "Cinquante. Quarante-huit se trouvent entre le Canada et le Mexique, les deux autres sont l'Alaska et Hawaï. Washington, D.C. est un district fédéral, pas un État."),
          (f'Où trouver une carte des États-Unis à imprimer{NB}?', 'Sur cette page : chaque carte se télécharge gratuitement en PDF d\'une page, au format paysage, ou en image PNG ou SVG.'.replace(' :', NB + ':')),
          (f'Quel est le plus grand État des États-Unis{NB}?', "L'Alaska, que la plupart des cartes réduisent pour le faire tenir. Viennent ensuite le Texas et la Californie. Le Rhode Island est le plus petit.")]
es = f'''    <p><strong>Estados Unidos tiene 50 estados.</strong> Cuarenta y ocho forman un solo bloque entre Canadá y México. Alaska ocupa el extremo noroeste del continente, al otro lado de Canadá, y Hawái es un archipiélago del Pacífico, por eso los mapas los ponen en una esquina.</p>
{block('states', 'es', True)}    <p>Toca el mapa para abrirlo en grande. Alaska está dibujada a cerca de un tercio de la escala del resto del mapa: es más de dos veces más grande que Texas.</p>
{block('capitals', 'es')}{block('abbreviations', 'es')}{block('blank', 'es')}
    <h2>Cómo leer el mapa de Estados Unidos</h2>
    <ul>
      <li><strong>Cuatro regiones.</strong> La Oficina del Censo cuenta 9 estados en el Noreste, 12 en el Medio Oeste, 16 en el Sur y 13 en el Oeste: ver <a href="/es/learn/regiones-de-eeuu/">las regiones de EE.UU.</a></li>
      <li><strong>Fronteras.</strong> Trece estados limitan con Canadá, por tierra o por agua, y cuatro con México: California, Arizona, Nuevo México y Texas.</li>
      <li><strong>Four Corners.</strong> Arizona, Colorado, Nuevo México y Utah se tocan en un punto, el único del país donde coinciden cuatro estados.</li>
      <li><strong>Más vecinos.</strong> Misuri y Tennessee limitan cada uno con otros ocho estados. Maine solo limita con uno, Nuevo Hampshire.</li>
      <li><strong>Fuera del mapa.</strong> Washington, D.C., entre Maryland y Virginia, es un distrito federal y no un estado. <a href="/es/learn/territorios-eeuu/">Puerto Rico, Guam y los demás territorios</a> tampoco lo son.</li>
    </ul>

    <h2>Un mapa de cada estado</h2>
    <p>Cada estado tiene su propio mapa, con condados, ciudades principales, capital y estados vecinos.</p>
{table('es', ['Estado (mapa)', 'Código', 'Capital'])}

    <h2 id="licencia">Usar estos mapas</h2>
    <p>Puedes usar estos mapas gratis en clase, en un artículo, en una web o en papel. Cita a statedoku.com, con un enlace si es en línea. No los vendas tal cual. Para mostrar el mapa en tu web, copia este código:</p>
{W.format('Código para insertar', embed('es'))}
    <p>Los contornos de los estados vienen de los archivos de la Oficina del Censo, de dominio público.</p>'''
faq_es = [('¿Cuántos estados hay en el mapa de Estados Unidos?', 'Cincuenta. Cuarenta y ocho están entre Canadá y México, y los otros dos son Alaska y Hawái. Washington, D.C. es un distrito federal, no un estado.'),
          ('¿Dónde hay un mapa de Estados Unidos para imprimir?', 'En esta página: cada mapa se descarga gratis en PDF de una página, en horizontal, o como imagen PNG o SVG.'),
          ('¿Cuál es el estado más grande de Estados Unidos?', 'Alaska, aunque la mayoría de los mapas la reducen para que quepa. Le siguen Texas y California. Rhode Island es el más pequeño.')]
REL = {'en': [('/learn/states-and-capitals/', '50 states and capitals'), ('/learn/list-of-us-states/', 'List of states to copy or download'), ('/learn/printable-us-states-map/', 'Printable worksheets'), ('/learn/states-by-time-zone/', 'Time zone map'), ('/learn/states-by-population/', 'States by population'), ('/learn/presidential-election-maps/', 'Presidential election maps'), ('/learn/largest-states/', 'Largest states'), ('/play/place-the-state/', 'Place the State game')],
       'fr': [('/fr/learn/liste-des-50-etats/', 'Liste des 50 États'), ('/fr/learn/capitales-des-etats/', 'Capitales des États'), ('/fr/learn/fuseaux-horaires-etats-unis/', 'Fuseaux horaires'), ('/fr/learn/etats-par-population/', 'États par population'), ('/fr/learn/cartes-elections-presidentielles/', 'Cartes des élections'), ('/fr/play/place-the-state/', 'Jeu : placer les États')],
       'es': [('/es/learn/lista-de-los-50-estados/', 'Lista de los 50 estados'), ('/es/learn/capitales-de-estados/', 'Capitales de los estados'), ('/es/learn/zonas-horarias-eeuu/', 'Zonas horarias'), ('/es/learn/estados-mas-poblados/', 'Estados más poblados'), ('/es/learn/mapas-elecciones-presidenciales/', 'Mapas de elecciones'), ('/es/play/place-the-state/', 'Juego: colocar los estados')]}
REL['fr'] = [(a, b.replace(' :', NB + ':')) for a, b in REL['fr']]
for l, body, faq in (('en', en, faq_en), ('fr', fr, faq_fr), ('es', es, faq_es)):
    for h, _ in REL[l]:
        assert h == '/learn/list-of-us-states/' or (ROOT / h.strip('/') / 'index.html').exists(), h
    t = T[l]; render(l, LANGS[l], t['title'], t['desc'], t['h1'], t['sub'], body, faq, REL[l], t['crumb'], LANGS, og=f'/og/og-us-map-{l}.png', extra_ld=imgs(l))
print('3 map pages')
