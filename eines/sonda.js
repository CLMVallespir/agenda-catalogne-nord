// PROVISIONAL: s'esborra abans de cap pull request. Només llegeix i escriu al registre.
const C = 'uuid,identifier,label,type,takesPlaceAt,isLocatedAt,hasMainRepresentation,hasBeenCreatedBy,hasBeenPublishedBy,lastUpdate,lastUpdateDatatourisme';
async function crida(ruta, q) {
  const u = new URL(ruta, 'https://api.datatourisme.fr/v1/');
  for (const [k, v] of Object.entries({ fields: C, page_size: '10', lang: 'fr', ...q })) u.searchParams.set(k, v);
  const r = await fetch(u, { headers: { 'X-API-Key': process.env.DATATOURISME_API_KEY || '' }, signal: AbortSignal.timeout(40000) });
  const t = await r.text();
  if (!r.ok) throw new Error(r.status + ' ' + t.slice(0, 250));
  return JSON.parse(t);
}
const fr = (x) => !x ? '' : typeof x === 'string' ? x : x['@fr'] || Object.values(x)[0] || '';
const linia = (o) => { const a = (((o.isLocatedAt || [])[0] || {}).address || [])[0] || {}; const m = (o.hasMainRepresentation || [])[0] || {};
  return [o.identifier, fr(o.label).slice(0, 60), fr((a.hasAddressCity || {}).label) || a.postalCode, (o.takesPlaceAt || []).slice(0, 1).map((x) => x.startDate + '>' + x.endDate).join(), 'lu ' + o.lastUpdate, 'ld ' + String(o.lastUpdateDatatourisme).slice(0, 16),
    (o.hasBeenPublishedBy || []).map((x) => x.legalName).join('/'), (((m.hasAnnotation || [])[0] || {}).credits || []).join('/'), (((m.hasRelatedResource || [])[0] || {}).locator || [])[0]].join(' | '); };
const dep = 'isLocatedAt.address.hasAddressCity.isPartOfDepartment.insee=66';
const PROVES = [
  ['A distillerie', 'catalog', { search: 'Noël de la Distillerie' }],
  ['A distillerie geo', 'catalog', { search: 'Distillerie', geo_distance: '42.655,2.795,15km' }],
  ['B preau', 'catalog', { search: 'Noël magique du Préau' }],
  ['C prada', 'catalog', { search: 'Animations de Noël', geo_distance: '42.617,2.421,10km' }],
  ['D codis', 'catalog', { filters: 'identifier[in]=FMALAR066V52ZWJQ,FMALAR066V52ZXR5,FMALAR066V52ZXZ4,FMALAR066V52ZZR8,TFOFMALAR066V52ZWJQ,TFOFMALAR066V52ZXR5,TFOFMALAR066V52ZXZ4' }],
  ['D prefix TFO', 'catalog', { filters: 'identifier[prefix]=TFO' }],
  ['D prefix V52ZW', 'catalog', { filters: 'identifier[prefix]=FMALAR066V52ZW' }],
  ['D prefix V52ZX', 'catalog', { filters: 'identifier[prefix]=FMALAR066V52ZX' }],
  ['D prefix V530', 'catalog', { filters: 'identifier[prefix]=FMALAR066V530' }],
  ['E geo 60km recents', 'entertainmentAndEvent', { geo_distance: '42.6,2.6,60km', filters: 'takesPlaceAt.endDate[gte]=2026-12-27', sort: 'lastUpdate[desc]' }],
  ['E dep66 qualsevol cosa', 'catalog', { filters: dep, sort: 'lastUpdate[desc]' }],
  ['E dep66 actes', 'entertainmentAndEvent', { filters: dep, sort: 'lastUpdate[desc]' }],
  ['E desembre dep66', 'entertainmentAndEvent', { filters: dep + ' AND takesPlaceAt.startDate[between]=2026-12-15,2026-12-31', sort: 'lastUpdate[desc]' }],
  ['F França recents', 'entertainmentAndEvent', { sort: 'lastUpdate[desc]' }],
  ['F França ld', 'entertainmentAndEvent', { sort: 'lastUpdateDatatourisme[desc]' }],
  ['F França >=12-20', 'entertainmentAndEvent', { filters: 'lastUpdate[gte]=2026-12-20' }],
  ['F Aude recents', 'entertainmentAndEvent', { filters: dep.replace('66', '11'), sort: 'lastUpdate[desc]' }],
  ['F Hérault recents', 'entertainmentAndEvent', { filters: dep.replace('66', '34'), sort: 'lastUpdate[desc]' }],
  ['G Nadal dep66', 'entertainmentAndEvent', { search: 'Noël', filters: dep + ' AND takesPlaceAt.endDate[gte]=2026-12-01', sort: 'lastUpdate[desc]', page_size: '30' }],
];
(async () => {
  for (let i = 0; i < PROVES.length; i += 4) {
    const res = await Promise.all(PROVES.slice(i, i + 4).map(async ([n, r, q]) => {
      try { const d = await crida(r, q); return '\n## ' + n + ' · total ' + d.meta.total + '\n' + d.objects.map(linia).join('\n'); } catch (e) { return '\n## ' + n + ' ERROR ' + e.message; }
    }));
    console.log(res.join('\n'));
  }
})();
