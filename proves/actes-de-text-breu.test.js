// ---------------------------------------------------------------------------
// ELS ACTES AMB UN TEXT MASSA CURT, QUAN COMPTEN (D-42)
//
// Prova quins entren a la cua, quins no, i amb quina descripció. Sense xarxa i
// sense clau.
//
// Ús: node --test proves/actes-de-text-breu.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var path = require('path');
var curts = require('../eines/textos-curts.js');
var passada = require('./passada-en-sec.js');

// El motiu d'un text, amb un organitzador o sense.
function motiu(text, organitzador) {
  return curts.motiuPerEntrar({ associacio: organitzador || '' }, text);
}

// Una fila declinada, com la deixa tradueixLot().
function curta(titol, text) {
  return {
    fila: { titol: 'FRANCÈS', associacio: '', lloc: '', categoria: '', descripcio_ca: '',
      descripcio_fr: text, nota_curador: '[ADT66 id: X1]' },
    titol: titol,
    text: text
  };
}


// --- Quins compten ----------------------------------------------------------

test('en català, una tradició o una associació', function () {
  assert.equal(motiu('PIÈCE DE THÉÂTRE EN CATALAN : COMPARTIM'), 'en català');
  assert.equal(motiu('RIFLE DU NOUVEL AN'), 'una tradició');
  assert.equal(motiu('EXPOSITION DES PESSEBRES'), 'una tradició');
  assert.equal(motiu('SARDANES SUR LA PLACE'), 'una tradició');
  assert.equal(motiu('CLUB DE SCRABBLE'), 'una associació');
  assert.equal(motiu('LOTO', 'Comité des fêtes'), 'una associació');
});

test('la resta, no', function () {
  ['MARCHÉ HEBDOMADAIRE DU VILLAGE', 'VOEUX DU MAIRE', 'SOIREE ELECTRO NEW YEAR IN L.A',
    'Randonnée dans les Pyrénées catalanes', 'Découverte du Pays catalan', 'En collaboration, avec Sanchez',
    'Un assortiment de clubbing'
  ].forEach(function (text) { assert.equal(motiu(text), '', text); });
});


// --- El pas -----------------------------------------------------------------

test('entra amb una frase, el títol català i un avís; la resta no gasta cap crida', async function () {
  var crides = 0;
  var llista = [curta('Compartim', 'Pièce de théâtre en catalan'), curta('Mercat', 'Marché'), curta('', 'Rifle')];
  var resultat = await curts.recuperaTextosCurts(llista, { pausaMs: 0, crida: async function () {
    crides++;
    return { descripcio_ca: 'Obra de teatre en català.', descripcio_fr: 'Pièce de théâtre en catalan.' };
  } });

  assert.equal(crides, 1);
  assert.equal(resultat.files.length, 1);
  assert.equal(resultat.files[0].titol, 'Compartim');
  assert.equal(resultat.files[0].descripcio_ca, 'Obra de teatre en català.');
  assert.match(resultat.files[0].nota_curador, /^\[ADT66 id: X1\] Text molt curt a l'ADT66/);
  assert.deepEqual(resultat.informe, { feta: true, declinades: 3, triades: 1, entrades: 1,
    senseFrase: 0, fallades: 0, titols: ['Compartim (en català)'] });
});

test('sense frase, o amb la crida trencada, la fila no entra i queda com era', async function () {
  var llista = [curta('Rifla', 'Rifle'), curta('Rifla', 'Rifle')];
  var crides = 0;
  var resultat = await curts.recuperaTextosCurts(llista, { pausaMs: 0, crida: async function () {
    crides++;
    if (crides === 1) {
      throw new Error('xarxa');
    }
    return { descripcio_ca: 'Rifla.', descripcio_fr: '' };
  } });
  assert.deepEqual(resultat.files, []);
  assert.equal(resultat.informe.fallades, 1);
  assert.equal(resultat.informe.senseFrase, 1);
  assert.equal(llista[1].fila.titol, 'FRANCÈS');
});

test('dins de la passada, l\'associació la pot dir el cartell', async function () {
  function dades(nom) {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'dades', nom), 'utf8'));
  }
  var resultat = await passada.passadaEnSec({
    ofertes: dades('flux-adt66.json'), pendents: dades('pendents.json'), events: dades('events.json'),
    avui: passada.ESCENARIS[0],
    opcions: {
      cridaClaude: async function () { return { titol: 'Títol', descripcio_ca: '', descripcio_fr: '' }; },
      cridaCartell: async function () { return { es_cartell: 'si', organitzador: 'Comitè de prova' }; },
      cridaFrase: async function () { return { descripcio_ca: 'Una frase.', descripcio_fr: 'Une phrase.' }; }
    }
  });
  assert.equal(resultat.traducio.traduides, 0);
  assert.ok(resultat.curtes.entrades > 0);
  assert.equal(resultat.noves.filter(function (una) {
    return una.descripcio_ca.indexOf('Una frase.') === 0;
  }).length, resultat.curtes.entrades);
});

test('la petició porta el que se sap de l\'acte i cap data', async function (t) {
  var cos;
  t.mock.method(globalThis, 'fetch', async function (url, opcions) {
    cos = JSON.parse(opcions.body);
    return Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"descripcio_ca":"a","descripcio_fr":"b"}' }] });
  });
  var una = curta('Rifla', 'RIFLE\nCarton 5 euros');
  una.fila.associacio = 'Rugby JOP';
  assert.deepEqual(await curts.demanaFraseClaude(una, 'k', { nous: 0, escrits: 0, rellegits: 0, sortida: 0 }),
    { descripcio_ca: 'a', descripcio_fr: 'b' });
  assert.match(cos.messages[0].content[0].text, /TÍTOL: Rifla\n[^]*ORGANITZADOR: Rugby JOP\nLLOC: $/);
});
