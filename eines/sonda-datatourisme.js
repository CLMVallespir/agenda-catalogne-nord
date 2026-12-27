// PROVISIONAL (s'esborra abans de cap pull request): mira si l'exportació de
// data.gouv.fr porta els actes del 66 posteriors al 6 de novembre.
(async () => {
  const r = await fetch('https://www.data.gouv.fr/api/1/datasets/5b598be088ee387c0c353714/', { signal: AbortSignal.timeout(30000) });
  const d = await r.json();
  console.log('DATASET', d.title, d.last_modified, d.license, d.frequency);
  for (const x of d.resources) console.log('RES', x.title, '|', x.format, x.filesize, x.last_modified, x.latest);
  const fma = d.resources.find((x) => /fma|f[eê]te|manifest|EntertainmentAndEvent|event/i.test(x.title + x.url)) ;
  const occ = d.resources.find((x) => /occ/i.test(x.title + x.url));
  for (const x of [fma, occ]) {
    if (!x) continue;
    const t = await (await fetch(x.url, { signal: AbortSignal.timeout(120000) })).text();
    const l = t.split('\n').filter((s) => /cdt66|[",#]66\d{3}#/.test(s) );
    const dates = l.map((s) => (s.match(/20\d\d-\d\d-\d\d(?=[^"]*"?[^"]*$)/g) || []).pop()).filter(Boolean).sort();
    console.log('CSV', x.title, t.length, 'files 66:', l.length, 'dates', dates.slice(-3), 'cap', t.split('\n')[0].slice(0, 300));
    console.log('MOSTRA', (l[0] || '').slice(0, 700));
    for (const n of ['LA LOOSE', 'ANTAN EN MULTIPLEX', 'FRÈRE DE SOUL', 'SUPERNOVA']) console.log('CERCA', n, l.filter((s) => s.toUpperCase().includes(n)).length);
  }
})().catch((e) => { console.log('ERROR', e.message, e.cause && e.cause.code); process.exit(1); });
