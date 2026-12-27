// PROVISIONAL: s'esborra abans de cap pull request. Només llegeix i escriu al registre.
const RE = /distillerie|le pr[ée]au|no[ëe]l magique|FMALAR066V52Z[W-Z]|FMALAR066V530/i;
(async () => {
  const d = await (await fetch('https://www.data.gouv.fr/api/1/datasets/5b598be088ee387c0c353714/')).json();
  console.log('CONJUNT', d.title, d.last_modified, d.frequency);
  for (const r of d.resources) console.log('R', r.title, '|', r.last_modified, '|', r.filesize, '|', r.format, '|', r.url);
  const tria = d.resources.filter((r) => /fma|f[êe]te|manifestation|occ|66|pyr/i.test(r.title + ' ' + r.url)).slice(0, 4);
  await Promise.all(tria.map(async (r) => {
    try {
      const x = await fetch(r.url, { signal: AbortSignal.timeout(150000) });
      const t = await x.text(); const ls = t.split('\n');
      const n66 = ls.filter((l) => /cdt66|LAR066|[,"#]66\d{3}#/.test(l));
      const dates = {}; n66.forEach((l) => { const m = l.match(/202\d-\d\d-\d\d(?!T|<|>)/g) || []; const u = m[m.length - 1]; if (u) dates[u.slice(0, 7)] = (dates[u.slice(0, 7)] || 0) + 1; });
      console.log('\n## ' + r.title, x.status, x.headers.get('last-modified'), 'files', ls.length, '66:', n66.length, JSON.stringify(dates));
      console.log(ls[0].slice(0, 600)); console.log(n66.slice(0, 2).map((l) => l.slice(0, 900)).join('\n'));
      n66.filter((l) => RE.test(l)).slice(0, 25).forEach((l) => console.log('OK ' + l.slice(0, 500)));
    } catch (e) { console.log('\n## ' + r.title, 'ERROR', e.message); }
  }));
})();
