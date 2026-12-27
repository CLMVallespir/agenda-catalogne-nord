// PROVISIONAL: s'esborra abans de cap pull request. Només llegeix i escriu al registre.
const adt = require('./adt66-sincronitza.js');
(async () => {
  const flux = await adt.sincronitzaADT66('');
  const of = flux.ofertes; console.log('FLUX', of.length);
  const claus = {}; of.forEach((o) => Object.keys(o).forEach((k) => { if (o[k]) claus[k] = (claus[k] || 0) + 1; }));
  console.log('CAMPS', JSON.stringify(claus));
  for (const o of of) for (const k of Object.keys(o)) if (/photo|cr[ée]dit|copyright|licen|source|droit/i.test(k) && /ZWJQ|ZXZ4|ZXR5|ZWJZ/.test(o.SyndicObjectID)) console.log('F', o.SyndicObjectID, k, '=', String(o[k]).slice(0, 700));
  let n = 0, c = 0; for (const o of of) for (const k of ['LISTINGPHOTO', 'DETAILPHOTO', 'DETAILPHOTO_DIAPO', 'LISTINGPHOTO_DIAPO']) { const t = String(o[k] || ''); if (t) n++; if (/©|&copy;|cr[ée]dit|alt=|title=/i.test(t)) { c++; if (c < 6) console.log('C', o.SyndicObjectID, k, t.slice(0, 500)); } }
  console.log('CAMPS DE FOTO', n, 'AMB CREDIT', c);
})().catch((e) => { console.log('ERROR', e.message); process.exit(1); });
