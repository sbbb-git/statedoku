// The New Year edition of the daily email: replaces the reminder on
// 2 January 2027 (UTC) only, for subscribers, with the same unsubscribe link
// and headers. Asked for on the evening of 1 January, when most subscribers'
// hour had already passed, hence the 2nd. Greetings only: no fact to check.
export const NEW_YEAR_DATE = '2027-01-02';

const SITE = 'https://statedoku.com';
const T = {
  en: { subject: 'Statedoku wishes you a Happy New Year', pre: 'Statedoku wishes you a', big: 'Happy New Year 2027',
    line: 'Thank you for playing with us. A new grid of US states is waiting for you every day of 2027.',
    play: "Play today's grid", more: 'Try the 21 geography games', moreUrl: '/play/' },
  fr: { subject: 'Statedoku vous souhaite une bonne année', pre: 'Statedoku vous souhaite une', big: 'Bonne année 2027',
    line: "Merci de jouer avec nous. Une nouvelle grille des États américains vous attend chaque jour de 2027.",
    play: 'Jouer la grille du jour', more: 'Essayer les 21 jeux de géographie', moreUrl: '/fr/play/' },
  es: { subject: 'Statedoku te desea un feliz Año Nuevo', pre: 'Statedoku te desea un', big: 'Feliz Año Nuevo 2027',
    line: 'Gracias por jugar con nosotros. Una nueva cuadrícula de los estados de EE. UU. te espera cada día de 2027.',
    play: 'Jugar la cuadrícula de hoy', more: 'Probar los 21 juegos de geografía', moreUrl: '/es/play/' },
};
const F = 'font-family:Arial,sans-serif;';

export function newYearEmail(lang, playHref, unsubHtml) {
  const t = T[lang] || T.en;
  const html = `<table width="100%" cellpadding="0" cellspacing="0" role="presentation" bgcolor="#eef2f8"><tr><td align="center" style="padding:24px 10px"><table width="560" cellpadding="0" cellspacing="0" role="presentation" bgcolor="#ffffff" style="max-width:560px;width:100%;border-radius:12px">
<tr><td align="center" style="padding:28px 32px 0"><img src="${SITE}/logo-mark-192.png" width="48" height="48" alt="Statedoku" style="display:block"></td></tr>
<tr><td align="center" style="padding:16px 32px 0;${F}font-size:16px;color:#475569">${t.pre}</td></tr>
<tr><td align="center" style="padding:4px 32px 0;${F}font-size:34px;line-height:1.2;font-weight:bold;color:#0F2147">${t.big}</td></tr>
<tr><td align="center" style="padding:14px 32px 0"><table cellpadding="0" cellspacing="0" role="presentation"><tr><td width="56" height="4" bgcolor="#DC2626" style="font-size:0;line-height:0">&nbsp;</td></tr></table></td></tr>
<tr><td align="center" style="padding:22px 32px 4px;${F}font-size:17px;line-height:1.5;color:#334155">${t.line}</td></tr>
<tr><td style="padding:20px 32px 0"><table width="100%" cellpadding="0" cellspacing="0" role="presentation"><tr><td align="center" bgcolor="#F59E0B" style="border-radius:8px;padding:15px 10px;${F}font-size:17px;font-weight:bold"><a href="${playHref}" style="color:#0F2147;text-decoration:none;display:block">${t.play}</a></td></tr></table></td></tr>
<tr><td align="center" style="padding:16px 32px 28px;${F}font-size:15px"><a href="${SITE}${t.moreUrl}" style="color:#0F2147">${t.more}</a></td></tr>
<tr><td align="center" style="padding:0 32px 22px;border-top:1px solid #e2e8f0;${F}">${unsubHtml}</td></tr>
</table></td></tr></table>`;
  return { subject: t.subject, html };
}
