// PROVISIONAL (s'esborra abans de cap pull request): compara DATAtourisme amb
// el flux d'ara. Només llegeix i escriu al registre; cap contacte de ningú.
const BASE = 'https://api.datatourisme.fr/v1/';
const adt = require('./adt66-sincronitza.js');
const fs = require('fs');
const AVUI = new Date().toISOString().slice(0, 10);

async function pagina(p, filtre) {
  const u = new URL('entertainmentAndEvent', BASE);
  const q = { filters: filtre, page_size: '100', page: String(p), lang: 'fr',
    fields: 'uuid,uri,identifier,label,type,takesPlaceAt,isLocatedAt,hasMainRepresentation,hasRepresentation,hasBeenCreatedBy,hasBeenPublishedBy,lastUpdate,lastUpdateDatatourisme,hasTheme' };
  for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
  const r = await fetch(u, { headers: { 'X-API-Key': process.env.DATATOURISME_API_KEY || '' }, signal: AbortSignal.timeout(60000) });
  const t = await r.text();
  if (!r.ok) throw new Error(r.status + ' ' + t.slice(0, 300));
  return JSON.parse(t);
}
const fr = (x) => !x ? '' : typeof x === 'string' ? x : x['@fr'] || Object.values(x)[0] || '';
const imatge = (r) => {
  const a = (r.hasAnnotation || [])[0] || {};
  const m = (r.hasRelatedResource || [])[0] || {};
  return { u: (m.locator || [])[0] || '', c: (a.credits || []).join(' / '), l: a.isCoveredBy || '', t: fr(a.title),
    altres: Object.keys(a).filter((k) => !['credits', 'isCoveredBy', 'title'].includes(k)).map((k) => k + '=' + JSON.stringify(a[k])).join(';') };
};
(async () => {
  const filtre = 'isLocatedAt.address.hasAddressCity.isPartOfDepartment.insee=66 AND takesPlaceAt.endDate[gte]=' + AVUI;
  const primer = await pagina(1, filtre);
  console.log('META', JSON.stringify({ ...primer.meta, next: undefined }));
  let tot = primer.objects;
  const n = Math.min(primer.meta.total_pages, 40);
  for (let p = 2; p <= n; p += 4) {
    const blocs = await Promise.all([0, 1, 2, 3].filter((i) => p + i <= n).map((i) => pagina(p + i, filtre)));
    for (const b of blocs) tot = tot.concat(b.objects);
  }
  console.log('REBUTS', tot.length);
  for (const o of tot) {
    const ll = (o.isLocatedAt || [])[0] || {}; const ad = (ll.address || [])[0] || {};
    console.log('DT ' + JSON.stringify({ i: o.identifier, u: o.uuid, t: fr(o.label), y: o.type, m: fr((ad.hasAddressCity || {}).label), cp: ad.postalCode,
      d: (o.takesPlaceAt || []).map((x) => [x.startDate, x.endDate, x.startTime || '', x.endTime || '']).slice(0, 40), nd: (o.takesPlaceAt || []).length,
      im: (o.hasMainRepresentation || []).map(imatge), nr: (o.hasRepresentation || []).length,
      cr: (o.hasBeenCreatedBy || {}).legalName, pb: (o.hasBeenPublishedBy || []).map((x) => x.legalName), lu: o.lastUpdate, ld: o.lastUpdateDatatourisme, th: (o.hasTheme || []).map((x) => x.key || fr(x.label)) }));
  }
  const flux = await adt.sincronitzaADT66('');
  console.log('FLUX', flux.ofertes.length);
  for (const o of flux.ofertes) {
    const dates = adt.datesDeLoferta(o).filter((x) => x >= AVUI).sort();
    if (!dates.length) continue;
    const d = { data_inici: dates[0], data_fi: dates[dates.length - 1] };
    console.log('TS ' + JSON.stringify({ i: o.SyndicObjectID, t: o.SyndicObjectName, m: o.Commune, a: d.data_inici, b: d.data_fi, y: o.RechercheTYPE, f: !!o.LISTINGPHOTO, w: (o.CHAMPSYSTEME || '').replace(/<[^>]+>/g, '').replace(/.*par /, '') }));
  }
})().catch((e) => { console.log('ERROR', e.message); process.exit(1); });
