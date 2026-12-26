// ---------------------------------------------------------------------------
// PROVES DE L'ESCRIPTURA DE L'ACTION
//
// `proves/passada-action.test.js` és en sec i no arriba mai a l'escriptura.
// Aquí es fa la passada de debò, amb el flux, Claude i GitHub falsos, per
// provar el que costa diners quan falla: que un 502 de l'últim pas no llenci
// una hora de traducció, que la passada plegui a temps d'escriure, i que un
// flux escapçat no es prengui per una setmana tranquil·la.
//
// Ús: node --test proves/escriptura-de-la-passada.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var path = require('path');
var adt66 = require('../eines/adt66-sincronitza.js');
var sincronitzaProgramada = require('../eines/sincronitza-programada.js').sincronitzaProgramada;
var llegeixFonts = require('../eines/fonts-entitats.js').llegeixFonts;

var AVUI = '2026-10-06';
var FLUX = JSON.parse(fs.readFileSync(path.join(__dirname, 'dades', 'flux-adt66.json'), 'utf8'));


// --- Els serveis falsos -----------------------------------------------------

// Un GitHub amb `pendents.json` i `events.json` a la memòria i pauses que no
// esperen. `codisDelPut` són les respostes dels primers PUT (null: va bé).
// Torna { cua, puts }: la cua d'ara i quants PUT s'han fet.
function simulaGitHub(t, cua, codisDelPut) {
  var estat = { cua: cua, puts: 0, missatges: [] };
  var versio = 1;

  t.mock.method(globalThis, 'setTimeout', function (feina) { return setImmediate(feina); });
  t.mock.method(globalThis, 'fetch', async function (adreca, init) {
    assert.ok(adreca.indexOf('https://api.github.com/') === 0, 'crida inesperada a ' + adreca);

    if (init.method === 'PUT') {
      estat.puts++;
      assert.ok(adreca.indexOf('pendents.json') !== -1, 'només s\'escriu pendents.json');
      var codi = codisDelPut[estat.puts - 1] || null;
      if (codi !== null) {
        return new Response('{"message":"error simulat"}', { status: codi });
      }
      var cos = JSON.parse(init.body);
      assert.equal(cos.sha, 'sha-' + versio);
      versio++;
      estat.cua = JSON.parse(Buffer.from(cos.content, 'base64').toString('utf8'));
      estat.missatges.push(cos.message);
      return new Response(JSON.stringify({ content: { sha: 'sha-' + versio } }), { status: 200 });
    }

    var dades = adreca.indexOf('events.json') !== -1 ? [] : estat.cua;
    var text = JSON.stringify(dades, null, 2);
    return new Response(JSON.stringify({
      sha: 'sha-' + versio, size: text.length, encoding: 'base64',
      content: Buffer.from(text, 'utf8').toString('base64')
    }), { status: 200 });
  });

  return estat;
}

// Fa que el flux de l'ADT66 torni aquestes ofertes.
function simulaFlux(t, ofertes) {
  t.mock.method(adt66, 'sincronitzaADT66', async function () { return { ofertes: ofertes }; });
}

// Una traducció que sempre va bé.
async function tradueix(fila) {
  return { titol: 'CA ' + fila.titol, descripcio_ca: 'Text català.', descripcio_fr: 'Texte français.' };
}

// Una passada de debò (no en sec) amb el que s'hi vulgui canviar.
function passada(canvis) {
  var opcions = { token: 'fals', avui: AVUI, pausaMs: 0, minimOfertes: 0, cridaClaude: tradueix };
  Object.keys(canvis || {}).forEach(function (clau) { opcions[clau] = canvis[clau]; });
  return sincronitzaProgramada(opcions);
}


// --- El pas de l'ADT66 ------------------------------------------------------

test('un 502 i un conflicte a l’últim pas no perden la passada, i no es torna a traduir', async function (t) {
  simulaFlux(t, FLUX);
  var vella = { titol: 'Una fila sense data', estat: 'pendent', data_inici: '', data_fi: '', nota_curador: '' };
  var gitHub = simulaGitHub(t, [vella], [502, 409, 503]);
  var crides = 0;

  var informe = await passada({ cridaClaude: function (fila) { crides++; return tradueix(fila); } });

  assert.equal(informe.escrit, true);
  assert.equal(informe.reintents, 3);
  assert.equal(gitHub.puts, 4);
  assert.ok(informe.noves.length > 0);
  assert.equal(gitHub.cua.length, informe.noves.length + 1);
  assert.deepEqual(gitHub.cua[gitHub.cua.length - 1], vella);
  assert.equal(crides, informe.traducio.crides);
  assert.match(gitHub.missatges[0], /^Sincronització ADT66: \d+ files noves/);
});

test('un token caducat no es reintenta: l’error surt de seguida', async function (t) {
  simulaFlux(t, FLUX);
  var gitHub = simulaGitHub(t, [], [401]);

  await assert.rejects(passada(), /pendents\.json \(codi 401\)/);
  assert.equal(gitHub.puts, 1);
});

test('quan s’acaba el temps, plega i escriu el que ja ha traduït', async function (t) {
  simulaFlux(t, FLUX);
  var gitHub = simulaGitHub(t, [], []);
  t.mock.timers.enable({ apis: ['Date'], now: new Date(AVUI + 'T08:00:00Z') });

  // Cada crida dura dos minuts, i el pas en té cinc: tres files i prou.
  var informe = await passada({
    tempsMs: 5 * 60000,
    cridaClaude: function (fila) { t.mock.timers.tick(2 * 60000); return tradueix(fila); }
  });

  assert.equal(informe.traducio.traduides, 3);
  assert.equal(informe.traducio.retalladesPerTemps, informe.traducio.aTraduir - 3);
  assert.ok(informe.traducio.retalladesPerTemps > 0);
  assert.equal(informe.escrit, true);
  assert.equal(gitHub.cua.length, informe.noves.length);
});

test('un flux escapçat o buit atura la passada sense escriure res', async function (t) {
  simulaFlux(t, FLUX);
  var gitHub = simulaGitHub(t, [], []);

  // Sense dir-hi cap mínim, val el de debò: les 45 ofertes de prova no hi arriben.
  await assert.rejects(passada({ minimOfertes: undefined }), /només porta 45 ofertes/);
  assert.equal(gitHub.puts, 0);
});

test('un flux amb els camps canviats de nom també l’atura', async function (t) {
  simulaFlux(t, FLUX.map(function (oferta) {
    var canviada = {};
    Object.keys(oferta).forEach(function (camp) { canviada['Nou' + camp] = oferta[camp]; });
    return canviada;
  }));
  var gitHub = simulaGitHub(t, [], []);

  await assert.rejects(passada(), /sense títol o sense data/);
  assert.equal(gitHub.puts, 0);
});


// --- El pas dels webs de les entitats ---------------------------------------

test('les files dels webs també sobreviuen a un 502, al davant de la cua d’ara', async function (t) {
  var gitHub = simulaGitHub(t, [{ titol: 'Ja hi era', estat: 'pendent', font_url: '' }], [502]);

  var informe = await llegeixFonts({
    token: 'fals', avui: '2026-12-10', pausaMs: 0,
    fonts: [{ associacio: 'Entitat', url: 'https://canal.exemple/rss' }],
    baixa: async function () {
      return '<rss><channel><item><title>Concert</title><link>https://canal.exemple/1</link>' +
        '<pubDate>Tue, 08 Dec 2026 10:00:00 +0100</pubDate><description>Text</description></item></channel></rss>';
    },
    cridaClaude: async function () { return { esdeveniments: [] }; }
  });

  assert.equal(informe.escrit, true);
  assert.equal(gitHub.puts, 2);
  assert.equal(gitHub.cua.length, 2);
  assert.equal(gitHub.cua[0].font_url, 'https://canal.exemple/1');
  assert.equal(gitHub.cua[1].titol, 'Ja hi era');
  assert.equal(gitHub.missatges[0], 'Fonts de les entitats: 1 files noves');
});
