// ---------------------------------------------------------------------------
// EL QUE DIU EL CARTELL I LA FITXA NO (D-41)
//
// Prova què s'escriu del cartell d'una fila, què només s'avisa i què es llença.
// Sense xarxa i sense clau: les lectures són com les que torna el model.
//
// Ús: node --test proves/cartells-llegits.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var path = require('path');
var cartell = require('../eines/llegeix-cartell.js');
var completa = require('../eines/completa-del-text.js');
var passada = require('./passada-en-sec.js');

// Una fila del 31 de desembre de 2026, que és dijous, amb els canvis que es vulguin.
function fila(canvis) {
  return Object.assign({
    titol: 'Festa', data_inici: '2026-12-31', data_fi: '2026-12-31', hora: '18:00',
    municipi: 'Finestret', lloc: '', associacio: '', nota_curador: '[ADT66 id: X1]',
    imatge_url: 'http://cdt66.media.tourinsoft.eu/upload/a.jpg?width=150&height=120'
  }, canvis);
}

// Una lectura del mateix dia, amb els canvis que es vulguin.
function lectura(canvis) {
  return Object.assign({
    es_cartell: 'si', titol: '', data_inici: '2026-12-31', data_fi: '2026-12-31', any_escrit: '',
    dia_setmana: '', hora: '', lloc: '', organitzador: '', limit_inscripcio: ''
  }, canvis);
}

// Aplica una lectura a una fila i torna la fila.
function aplica(canvisFila, canvisLectura) {
  var resultat = fila(canvisFila);
  cartell.aplicaCartell(resultat, lectura(canvisLectura));
  return resultat;
}


// --- El que s'omple ---------------------------------------------------------

test('l\'organitzador i el lloc buits s\'omplen, i la nota ho diu', function () {
  var resultat = aplica({}, { organitzador: 'AFAL', lloc: 'Maison des Associations' });
  assert.equal(resultat.associacio, 'AFAL');
  assert.equal(resultat.lloc, 'Maison des Associations');
  assert.match(resultat.nota_curador, /^\[ADT66 id: X1\] Organitzador tret del cartell/);
});

test('el que ja hi era no es toca', function () {
  var resultat = aplica({ associacio: 'Comú', lloc: 'Salle Avenir' }, { organitzador: 'AFAL', lloc: 'Mairie' });
  assert.equal(resultat.associacio, 'Comú');
  assert.equal(resultat.lloc, 'Salle Avenir');
  assert.equal(resultat.nota_curador, '[ADT66 id: X1]');
});

test('davant d\'una adreça hi va el nom, però no una altra adreça', function () {
  assert.equal(aplica({ lloc: '19 Rue des Angles' }, { lloc: 'Salle Bartissol' }).lloc,
    'Salle Bartissol, 19 Rue des Angles');
  assert.equal(aplica({ lloc: '19 Rue des Angles' }, { lloc: '8 rue Arago' }).lloc, '19 Rue des Angles');
});

test('el nom d\'un poble sol, o la Villette, no és cap organitzador', function () {
  ['Canet en Roussillon', 'Finestret', 'Collioure', 'la Villette'].forEach(function (nom) {
    assert.equal(aplica({}, { organitzador: nom }).associacio, '', nom);
  });
});

test('un telèfon o un correu no entren mai', function () {
  ['Bruno 06 00 00 00 00', 'algu@example.org'].forEach(function (nom) {
    var resultat = aplica({}, { organitzador: nom, lloc: nom });
    assert.equal(resultat.associacio, '');
    assert.equal(resultat.lloc, '');
    assert.equal(resultat.nota_curador, '[ADT66 id: X1]');
  });
});

test('l\'hora només s\'omple amb un cartell d\'aquell sol dia', function () {
  assert.equal(aplica({ hora: '' }, { hora: '17:00' }).hora, '17:00');
  assert.equal(aplica({}, { hora: '17:00' }).hora, '18:00');
  assert.equal(aplica({ hora: '' }, { hora: '17:00', data_inici: '2026-12-02' }).hora, '');
  assert.equal(aplica({ hora: '' }, { hora: '17 h' }).hora, '');
});


// --- El que només s'avisa ---------------------------------------------------

test('una altra data s\'avisa i no es toca', function () {
  var resultat = aplica({}, { data_inici: '2027-01-02', data_fi: '2027-01-02', any_escrit: '2027' });
  assert.equal(resultat.data_inici, '2026-12-31');
  assert.match(resultat.nota_curador, /una altra data: 2\/1\/2027\./);
});

test('una sèrie que inclou el dia no és cap desacord', function () {
  assert.equal(aplica({}, { data_inici: '2026-09-06', data_fi: '2027-05-09' }).nota_curador, '[ADT66 id: X1]');
});

test('un any que el cartell no porta no és cap desacord', function () {
  assert.equal(aplica({}, { data_inici: '2027-12-31', data_fi: '2027-12-31' }).nota_curador, '[ADT66 id: X1]');
  assert.match(aplica({}, { data_inici: '2025-12-31', data_fi: '2025-12-31', any_escrit: '2025' }).nota_curador,
    /31\/12\/2025/);
});

test('el dia de la setmana que no lliga delata un cartell vell', function () {
  assert.match(aplica({}, { dia_setmana: 'Mardi' }).nota_curador, /cartell d'un altre any/);
  ['JEUDI', 'jeudis', 'dijous', 'VEN.', '', 'Mercredi et jeudi'].forEach(function (dia) {
    assert.equal(aplica({}, { dia_setmana: dia }).nota_curador, '[ADT66 id: X1]', dia);
  });
  assert.match(aplica({}, { dia_setmana: 'Dimanche' }).nota_curador, /altre any/);
});

test('el final de les inscripcions s\'avisa', function () {
  assert.match(aplica({}, { limit_inscripcio: '2026-12-15' }).nota_curador, /s'acaben el 15\/12\/2026/);
});

test('si el text deia un altre organitzador, el cartell avisa', function () {
  var delText = { associacio: 'commune de Mosset', nota_curador: completa.AVIS_ORGANITZADOR };
  var resultat = aplica(delText, { organitzador: 'Mosset [Amic] Sempre' });
  assert.equal(resultat.associacio, 'commune de Mosset');
  assert.match(resultat.nota_curador, /altre organitzador: «Mosset Amic Sempre»/);
  assert.equal(aplica({ associacio: 'Val Llech', nota_curador: completa.AVIS_ORGANITZADOR },
    { organitzador: 'Association VAL LLECH' }).nota_curador, completa.AVIS_ORGANITZADOR);
});

test('una lectura buida o trencada no trenca res', function () {
  var resultat = fila({});
  assert.deepEqual(cartell.aplicaCartell(resultat, { es_cartell: 'si', data_inici: '2026-02-31' }),
    { escrits: [], avisos: 0 });
  assert.deepEqual(resultat, fila({}));
});


// --- El lot -----------------------------------------------------------------

test('el que no és cartell, el que peta i el que no porta imatge entren igual', async function () {
  var files = [fila({}), fila({ titol: 'foto' }), fila({ titol: 'peta' }), fila({ imatge_url: '' }), fila({})];
  var crida = async function (una) {
    if (una.titol === 'peta') {
      throw new Error('la imatge respon amb codi 404.');
    }
    return lectura({ es_cartell: una.titol === 'foto' ? 'no' : 'si', organitzador: 'AFAL' });
  };
  var informe = await cartell.llegeixCartells(files, { crida: crida, pressupost: 3, pausaMs: 0 });

  assert.deepEqual(files.map(function (una) { return una.associacio; }), ['AFAL', '', '', '', '']);
  assert.deepEqual(informe, {
    feta: true, ambImatge: 4, llegits: 2, noSonCartell: 1, fallades: 1, senseLlegir: 1,
    motius: { 'la imatge respon amb codi 404.': 1 },
    completats: { associacio: 1, lloc: 0, hora: 0 }, avisos: 0
  });
});

test('la passada llegeix el cartell de les files traduïdes, abans d\'encuar-les', async function () {
  function dades(nom) {
    return JSON.parse(fs.readFileSync(path.join(__dirname, 'dades', nom), 'utf8'));
  }
  var resultat = await passada.passadaEnSec({
    ofertes: dades('flux-adt66.json'), pendents: dades('pendents.json'), events: dades('events.json'),
    avui: passada.ESCENARIS[0],
    opcions: { cridaCartell: async function () { return lectura({ data_inici: '', organitzador: 'Entitat del cartell' }); } }
  });
  assert.ok(resultat.cartells.llegits > 0);
  assert.equal(resultat.cartells.completats.associacio, resultat.noves.filter(function (una) {
    return una.associacio === 'Entitat del cartell';
  }).length);
  assert.ok(resultat.cartells.completats.associacio > 0);
});


// --- La petició -------------------------------------------------------------

test('els anys del prompt són els de la temporada de l\'acte', function () {
  assert.match(cartell.construeixPrompt('2026-12-31'), /use 2026 for August to December and 2027 for/);
  assert.match(cartell.construeixPrompt('2027-01-10'), /use 2026 for August to December and 2027 for/);
  assert.match(cartell.construeixPrompt('2027-08-01'), /use 2027 for August to December and 2028 for/);
});

test('es baixa l\'original de l\'ADT66 i viatja dins de la petició', async function (t) {
  var png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 0]);
  var peticions = [];
  t.mock.method(globalThis, 'fetch', async function (url, opcions) {
    peticions.push({ url: url, opcions: opcions });
    if (peticions.length === 1) {
      return new Response(png);
    }
    return Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"es_cartell":"no"}' }] });
  });
  var resposta = await cartell.demanaCartellClaude(fila({}), 'clau-de-prova', { nous: 0, escrits: 0, rellegits: 0, sortida: 0 });

  assert.deepEqual(resposta, { es_cartell: 'no' });
  assert.equal(peticions[0].url, 'http://cdt66.media.tourinsoft.eu/upload/a.jpg');
  var imatge = JSON.parse(peticions[1].opcions.body).messages[0].content[0];
  assert.deepEqual(imatge.source, { type: 'base64', media_type: 'image/png', data: png.toString('base64') });
});

test('un fitxer que no és imatge, o massa gros, no arriba a Claude', async function (t) {
  var respostes = [new Response('<html>'), new Response(Buffer.alloc(3500001))];
  var fetch = t.mock.method(globalThis, 'fetch', async function () { return respostes.shift(); });
  await assert.rejects(cartell.demanaCartellClaude(fila({}), 'k', {}), /no és cap imatge/);
  await assert.rejects(cartell.demanaCartellClaude(fila({}), 'k', {}), /massa grossa/);
  assert.equal(fetch.mock.callCount(), 2);
});
