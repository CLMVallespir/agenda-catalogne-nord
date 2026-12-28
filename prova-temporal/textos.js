// One-off test (removed afterwards): the new translation call on 60 published offers without organiser.
var fs = require('fs'), crypto = require('crypto');
var adt66 = require('../eines/adt66-sincronitza.js'), mapeig = require('../eines/mapeja-adt66.js');
var ident = require('../eines/adt66-identificador.js'), passada = require('../eines/sincronitza-programada.js');
var claude = require('../eines/crides-claude.js');
function xifra(text) {
  var clau = crypto.randomBytes(32), iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', clau, iv);
  var cos = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return [crypto.publicEncrypt(process.env.CLAU_PUBLICA, clau), iv, c.getAuthTag(), cos].map(function (b) { return b.toString('base64'); }).join('.');
}
async function principal() {
  var tags = JSON.parse(fs.readFileSync(__dirname + '/tags.json', 'utf8'));
  var ofertes = (await adt66.sincronitzaADT66('')).ofertes, files = {};
  ofertes.forEach(function (o) { var f = mapeig.mapejaOfertaADT66(o).fila; var t = ident.extreuIdentificador(f.nota_curador); if (t) { files[t] = f; } });
  var criteri = passada.llegeixCriteriEditorial(passada.RUTA_CRITERI_EDITORIAL), tokens = claude.nouComptador(), sortida = [], fora = 0;
  for (var i = 0; i < tags.length; i++) {
    var fila = files[tags[i].tag];
    if (!fila) { fora++; continue; }
    var abans = JSON.parse(JSON.stringify(fila)), camps = null;
    var r = await passada.tradueixLot([fila], { pressupost: 1, pausaMs: 0, tempsMs: 180000, motiuSenseTraduccio: '',
      cridaClaude: async function (f) { camps = await passada.demanaTraduccioClaude(f, process.env.ANTHROPIC_API_KEY, criteri, tokens); return camps; } });
    sortida.push({ i: tags[i].i, abans: abans, camps: camps, despres: r.files[0] || null, error: r.informe.motiusDeFallada });
    if (r.informe.exhauridesPerQuota) { console.log('quota'); break; }
  }
  console.log('offers ' + ofertes.length + ', read ' + sortida.length + ', not in feed ' + fora + ' · ' + claude.descriuTokens(tokens));
  xifra(JSON.stringify(sortida)).match(/.{1,3000}/g).forEach(function (t) { console.log('RESULT ' + t); });
}
principal().catch(function (e) { console.error(e.message); process.exit(1); });
