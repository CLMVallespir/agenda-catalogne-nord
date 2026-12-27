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
  const D = 'isLocatedAt.address.hasAddressCity.isPartOfDepartment.insee=';
  const ultims = async (nom, filtre, camp) => {
    try {
      const u = new URL('catalog', BASE);
      const q = { filters: filtre, page_size: '3', sort: camp + '[desc]', lang: 'fr', fields: 'identifier,label,lastUpdate,lastUpdateDatatourisme,creationDate,hasBeenPublishedBy' };
      for (const [k, v] of Object.entries(q)) u.searchParams.set(k, v);
      const r = await fetch(u, { headers: { 'X-API-Key': process.env.DATATOURISME_API_KEY }, signal: AbortSignal.timeout(60000) });
      const d = JSON.parse(await r.text());
      console.log('ULTIM', nom, camp, d.meta && d.meta.total, JSON.stringify((d.objects || [d]).map((o) => [o.identifier, o.lastUpdate, o.lastUpdateDatatourisme, o.creationDate, ((o.hasBeenPublishedBy || [])[0] || {}).legalName])));
    } catch (e) { console.log('ULTIM', nom, camp, e.message); }
  };
  await Promise.all(['66', '11', '34', '09', '31', '48', '30', '81'].map((d) => ultims(d, D + d, 'lastUpdateDatatourisme')));
  await ultims('66', D + '66', 'lastUpdate');
  await ultims('66 actes', D + '66 AND type=EntertainmentAndEvent', 'lastUpdate');
  await ultims('66 actes', D + '66 AND type=EntertainmentAndEvent', 'creationDate');
  for (const d of ['2026-12-01', '2026-11-20', '2026-11-10', '2026-11-01', '2026-10-15', '2026-10-01']) {
    console.log('DESDE', d, (await pagina(1, D + '66 AND lastUpdate[gte]=' + d)).meta.total);
  }
})().catch((e) => { console.log('ERROR', e.message); process.exit(1); });
