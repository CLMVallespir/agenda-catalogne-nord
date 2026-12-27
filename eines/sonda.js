// PROVISIONAL: s'esborra abans de cap pull request. Només compta: cap adreça ni cap nom de persona al registre.
const adt = require('./adt66-sincronitza.js'); const { extreuIdentificadors } = require('./adt66-identificador.js');
const fs = require('fs'); const L = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const compta = (a, f) => { const n = {}; a.forEach((x) => { const k = f(x); n[k] = (n[k] || 0) + 1; }); return Object.entries(n).sort((x, y) => y[1] - x[1]); };
async function flux() {
  const of = {}; (await adt.sincronitzaADT66('')).ofertes.forEach((o) => { of[o.SyndicObjectID] = o; });
  const files = L('pendents.json');
  for (const estat of ['publicat', 'pendent']) {
    const os = files.filter((x) => x.estat === estat).flatMap((x) => extreuIdentificadors(x.nota_curador).slice(0, 1)).map((i) => of[i]).filter(Boolean);
    const oficina = (o) => { const t = (o.CHAMPSYSTEME || '').replace(/<[^>]+>/g, '').replace(/.*\bpar\s+/i, '').trim(); return /tourisme|\bOTI?\b|office|mairie|ville|\b066\b|information|destination|perpignan|canet|argel/i.test(t) ? t.slice(0, 60) : 'altre'; };
    const correu = (o) => (String(o.DETAILCOURRIEL || '').match(/[\w.+-]+@[\w.-]+/) || [''])[0].toLowerCase();
    const web = (o) => (String(o.DETAILSITEWEB || '').match(/https?:\/\/(?:www\.)?([^\/'"\s>]+)/) || ['', ''])[1].toLowerCase();
    console.log('\n## ' + estat, os.length, 'al flux');
    console.log('OFICINES', JSON.stringify(compta(os, oficina)));
    console.log('AMB CORREU', os.filter(correu).length, 'correus diferents', new Set(os.map(correu).filter(Boolean)).size, '| TELEFON', os.filter((o) => o.DETAILTELEPHONE).length, '| WEB', os.filter(web).length);
    console.log('WEBS', JSON.stringify(compta(os.filter(web), web).slice(0, 25)));
    console.log('SENSE CAP CONTACTE', os.filter((o) => !correu(o) && !web(o) && !o.DETAILTELEPHONE).length);
    const d = compta(os.filter(correu), (o) => correu(o)); console.log('ACTES PER CORREU', d.map((x) => x[1]).join(','));
  }
}
async function openagenda() {
  const base = 'https://public.opendatasoft.com/api/explore/v2.1/catalog/datasets/evenements-publics-openagenda/records';
  const q = async (where, extra) => { const u = new URL(base); u.searchParams.set('where', where); for (const [k, v] of Object.entries(extra)) u.searchParams.set(k, v); const r = await fetch(u, { signal: AbortSignal.timeout(40000) }); const t = await r.text(); if (!r.ok) throw new Error(r.status + t.slice(0, 200)); return JSON.parse(t); };
  const dep = 'location_department="Pyrénées-Orientales"'; const fut = dep + ' and lastdate_end >= date\'2026-12-27\'';
  const a = await q(dep, { limit: 1 }); const f = await q(fut, { limit: 100 });
  console.log('\n## OPENAGENDA dep', a.total_count, 'futurs', f.total_count); console.log('CAMPS', Object.keys((a.results || [])[0] || {}).join(','));
  console.log('PER POBLE', JSON.stringify(compta(f.results, (x) => x.location_city).slice(0, 30))); console.log('PER AGENDA', JSON.stringify(compta(f.results, (x) => x.originagenda_title).slice(0, 30)));
  f.results.slice(0, 40).forEach((x) => console.log('OA', x.title_fr, '|', x.location_city, '|', x.firstdate_begin, '|', x.imagecredits || '-', '|', !!x.image));
}
(async () => { for (const f of [flux, openagenda]) try { await f(); } catch (e) { console.log('ERROR', f.name, e.message); } })();
