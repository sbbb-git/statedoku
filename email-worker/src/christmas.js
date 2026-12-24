// The Christmas edition of the daily email: replaces the reminder on
// 25 December 2026 (UTC) only, for subscribers, with the same unsubscribe
// link and headers. The four places were checked on 24 December 2026.
export const CHRISTMAS_DATE = '2026-12-25';

const SITE = 'https://statedoku.com';
const T = {
  en: { subject: 'Statedoku wishes you a Merry Christmas', pre: 'Statedoku wishes you a', big: 'Merry Christmas',
    alt: 'Map of the United States with four places numbered 1 to 4', head: 'Four real places on the map',
    states: ['Indiana', 'Alaska', 'Florida', 'Pennsylvania'], play: "Play today's grid", map: 'Print a free blank US map', mapUrl: '/learn/us-map/' },
  fr: { subject: 'Statedoku vous souhaite un joyeux Noël', pre: 'Statedoku vous souhaite un', big: 'Joyeux Noël',
    alt: 'Carte des États-Unis avec quatre lieux numérotés de 1 à 4', head: 'Quatre vrais lieux sur la carte',
    states: ['Indiana', 'Alaska', 'Floride', 'Pennsylvanie'], play: 'Jouer la grille du jour', map: 'Imprimer une carte vierge gratuite', mapUrl: '/fr/learn/carte-des-etats-unis/' },
  es: { subject: 'Statedoku te desea una feliz Navidad', pre: 'Statedoku te desea una', big: 'Feliz Navidad',
    alt: 'Mapa de Estados Unidos con cuatro lugares numerados del 1 al 4', head: 'Cuatro lugares reales en el mapa',
    states: ['Indiana', 'Alaska', 'Florida', 'Pensilvania'], play: 'Jugar la cuadrícula de hoy', map: 'Imprimir un mapa en blanco gratis', mapUrl: '/es/learn/mapa-de-estados-unidos/' },
};
const PLACES = ['Santa Claus', 'North Pole', 'Christmas', 'Bethlehem'];
const F = 'font-family:Arial,sans-serif;';

function row(i, state) {
  const line = i < 3 ? 'border-bottom:1px solid #e2e8f0;' : '';
  return `<tr><td width="28" style="padding:12px 0;${line}"><table cellpadding="0" cellspacing="0" role="presentation"><tr><td width="28" height="28" align="center" valign="middle" bgcolor="#DC2626" style="border-radius:14px;${F}font-size:14px;font-weight:bold;color:#ffffff">${i + 1}</td></tr></table></td><td style="padding:12px 0 12px 14px;${line}${F}font-size:17px;font-weight:bold;color:#0F2147">${PLACES[i]}</td><td align="right" style="padding:12px 0;${line}${F}font-size:16px;color:#475569">${state}</td></tr>`;
}

export function christmasEmail(lang, playHref, unsubHtml) {
  const t = T[lang] || T.en;
  const html = `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" bgcolor="#eef2f8"><tr><td align="center" style="padding:24px 10px"><table width="560" cellpadding="0" cellspacing="0" role="presentation" bgcolor="#ffffff" style="max-width:560px;width:100%">
<tr><td align="center" style="padding:28px 32px 0"><img src="${SITE}/logo-mark-192.png" width="48" height="48" alt="Statedoku" style="display:block"></td></tr>
<tr><td align="center" style="padding:16px 32px 0;${F}font-size:16px;color:#475569">${t.pre}</td></tr>
<tr><td align="center" style="padding:4px 32px 26px;${F}font-size:34px;line-height:1.2;font-weight:bold;color:#0F2147">${t.big}</td></tr>
<tr><td><img src="${SITE}/media/email/merry-christmas-2026.jpg" width="560" alt="${t.alt}" style="display:block;width:100%;height:auto"></td></tr>
<tr><td align="center" style="padding:28px 32px 12px;${F}font-size:18px;font-weight:bold;color:#0F2147">${t.head}</td></tr>
<tr><td style="padding:0 32px"><table width="100%" cellpadding="0" cellspacing="0" role="presentation">${t.states.map((s, i) => row(i, s)).join('')}</table></td></tr>
<tr><td style="padding:20px 32px 0"><table width="100%" cellpadding="0" cellspacing="0" role="presentation"><tr><td align="center" bgcolor="#F59E0B" style="border-radius:8px;padding:15px 10px;${F}font-size:17px;font-weight:bold"><a href="${playHref}" style="color:#0F2147;text-decoration:none">${t.play}</a></td></tr></table></td></tr>
<tr><td align="center" style="padding:16px 32px 28px;${F}font-size:15px"><a href="${SITE}${t.mapUrl}" style="color:#0F2147">${t.map}</a></td></tr>
<tr><td align="center" style="padding:0 32px 22px;border-top:1px solid #e2e8f0;${F}">${unsubHtml}</td></tr>
</table></td></tr></table>`;
  return { subject: t.subject, html };
}
