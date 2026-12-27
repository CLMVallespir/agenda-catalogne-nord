// PROVISIONAL (s'esborra abans de cap pull request): compara DATAtourisme amb
// el flux d'ara. Només llegeix i escriu al registre; cap contacte de ningú.
const BASE = 'https://api.datatourisme.fr/v1/';
const adt = require('./adt66-sincronitza.js');
const FORA = /contact|email|telephone|phone|fax/i;

function net(v) {
  if (Array.isArray(v)) return v.map(net);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).filter(([k]) => !FORA.test(k)).map(([k, x]) => [k, net(x)]));
  return typeof v === 'string' && v.length > 300 ? v.slice(0, 300) + '…' : v;
}
async function demana(cami, params) {
  const u = new URL(cami, BASE);
  for (const [k, v] of Object.entries(params || {})) u.searchParams.set(k, v);
  const r = await fetch(u, { headers: { 'X-API-Key': process.env.DATATOURISME_API_KEY || '' }, signal: AbortSignal.timeout(60000) });
  const t = await r.text();
  if (!r.ok) { console.log('ERROR', r.status, u.search, t.slice(0, 400)); return null; }
  return JSON.parse(t);
}
(async () => {
  if (!process.env.DATATOURISME_API_KEY) { console.log('SENSE CLAU'); process.exit(1); }
  const dep = 'isLocatedAt.address.hasAddressCity.isPartOfDepartment.insee';
  let bo = null;
  for (const [k, v] of [[dep, '66'], [dep + '[in]', '66'], ['isLocatedAt.address.postalCode[prefix]', '66']]) {
    const d = await demana('entertainmentAndEvent', { [k]: v, page_size: '3', lang: 'fr' });
    if (d) { console.log('FILTRE', k, v, JSON.stringify(d.meta)); if (!bo && d.meta.total) bo = d; }
  }
  if (!bo) return;
  console.log('PER DEFECTE', JSON.stringify(net(bo.objects), null, 1));
  for (const o of bo.objects) {
    const s = await demana('catalog/' + o.uuid, {});
    if (s) console.log('SENCER', Object.keys(s).join(','), JSON.stringify(net(s), null, 1));
    const f = await demana('catalog/' + o.uuid, { fields: 'uuid,uri,identifier,label,type,takesPlaceAt,hasMainRepresentation,hasRepresentation,hasBeenCreatedBy,hasBeenPublishedBy,lastUpdate,lastUpdateDatatourisme,hasTheme' });
    if (f) console.log('CAMPS', JSON.stringify(net(f), null, 1));
  }
})();
