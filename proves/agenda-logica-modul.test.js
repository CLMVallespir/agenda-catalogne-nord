// ---------------------------------------------------------------------------
// PROVES DIRECTES D'`agenda-logica.js`
//
// El fitxer es carrega aquí per `require()`, sense pàgina ni document fals:
// és el camí de Node. `proves/web-public.test.js` ja prova la mateixa lògica
// a través de la pàgina; aquest repeteix les asserts de les funcions pures
// pel camí de Node, i prova directament les dues que reben els filtres com a
// arguments (`esdevenimentsFiltrats`, `passaFiltreDates`).
//
// `preparaEsdeveniments` llegeix el rellotge: el de `node:test`
// (`mock.timers`) el fixa a l'1 de juny de 2026.
//
// Ús: node --test proves/agenda-logica-modul.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var logica = require('../agenda-logica.js');
var pagina = require('./web-public-pagina.js');


// --- Dades ------------------------------------------------------------------

// Un acte mínim amb el que la lògica llegeix; `canvis` en sobreescriu alguns.
function acte(canvis) {
  var fila = {
    titol: 'Acte',
    data_inici: '2026-06-10',
    data_fi: '2026-06-10',
    hora: '',
    comarca: 'Vallespir',
    categoria: 'Música',
    periodicitat: ''
  };
  Object.keys(canvis || {}).forEach(function (nom) {
    fila[nom] = canvis[nom];
  });
  return fila;
}

// Un Date local a partir de 'AAAA-MM-DD'.
function data(text) {
  var parts = text.split('-');
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

// Els títols d'una llista d'actes.
function titols(llista) {
  return llista.map(function (e) {
    return e.titol;
  });
}

// Sense cap filtre: els valors sentinella d'avui.
var SENSE_FILTRES = { comarca: 'Totes', categoria: 'Totes', des: '', fins: '' };


// --- El mòdul ---------------------------------------------------------------

test('el mòdul exporta exactament les funcions i constants que la pàgina veu com a globals', async function () {
  var p = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: [] });
  Object.keys(logica).forEach(function (nom) {
    assert.equal(typeof p.ctx[nom], typeof logica[nom], nom);
    if (typeof logica[nom] === 'function') {
      assert.equal(String(p.ctx[nom]), String(logica[nom]), nom);
    }
  });
  assert.equal(Object.keys(logica).length, 16);
});


// --- preparaEsdeveniments ---------------------------------------------------

test('preparaEsdeveniments treu els que no tenen data d’inici i els passats, i ordena', function (t) {
  t.mock.timers.enable({ apis: ['Date'], now: data('2026-06-01').getTime() + 10 * 3600 * 1000 });
  var entrada = [
    acte({ titol: 'sense data', data_inici: '' }),
    acte({ titol: 'ahir', data_inici: '2026-05-31', data_fi: '2026-05-31' }),
    acte({ titol: 'C', data_inici: '2026-06-12', hora: '10:00' }),
    acte({ titol: 'B', data_inici: '2026-06-11', hora: '21:00' }),
    acte({ titol: 'acaba avui', data_inici: '2026-05-20', data_fi: '2026-06-01' }),
    acte({ titol: 'A', data_inici: '2026-06-11', hora: '09:30' })
  ];
  assert.deepEqual(titols(logica.preparaEsdeveniments(entrada)), ['acaba avui', 'A', 'B', 'C']);
});


// --- Filtres ----------------------------------------------------------------

test('passaFiltreDates: les vores de l’interval, camps buits i interval impossible', function () {
  var tresDies = acte({ data_inici: '2026-06-10', data_fi: '2026-06-12' });
  var senseFi = acte({ data_inici: '2026-06-20', data_fi: '' });
  assert.equal(logica.passaFiltreDates(tresDies, '', ''), true);
  assert.equal(logica.passaFiltreDates(tresDies, '2026-06-12', ''), true);
  assert.equal(logica.passaFiltreDates(tresDies, '2026-06-13', ''), false);
  assert.equal(logica.passaFiltreDates(tresDies, '', '2026-06-10'), true);
  assert.equal(logica.passaFiltreDates(tresDies, '', '2026-06-09'), false);
  assert.equal(logica.passaFiltreDates(senseFi, '2026-06-20', '2026-06-20'), true);
  assert.equal(logica.passaFiltreDates(senseFi, '2026-06-21', ''), false);
  assert.equal(logica.passaFiltreDates(tresDies, '2026-06-20', '2026-06-10'), false);
  assert.equal(logica.passaFiltreDates(acte({ data_inici: '' }), '', ''), false);
});

test('esdevenimentsFiltrats combina comarca, categoria i dates, i no toca la llista', function () {
  var llista = [
    acte({ titol: 'Música V', comarca: 'Vallespir', categoria: 'Música', data_inici: '2026-06-10' }),
    acte({ titol: 'Teatre V', comarca: 'Vallespir', categoria: 'Teatre', data_inici: '2026-06-11' }),
    acte({ titol: 'Música R', comarca: 'Rosselló', categoria: 'Música', data_inici: '2026-06-12' }),
    acte({ titol: 'Música V juliol', comarca: 'Vallespir', categoria: 'Música', data_inici: '2026-07-10', data_fi: '2026-07-10' })
  ];
  var copia = JSON.stringify(llista);

  assert.equal(logica.esdevenimentsFiltrats(llista, SENSE_FILTRES).length, 4);
  assert.deepEqual(titols(logica.esdevenimentsFiltrats(llista,
    { comarca: 'Vallespir', categoria: 'Totes', des: '', fins: '' })),
  ['Música V', 'Teatre V', 'Música V juliol']);
  assert.deepEqual(titols(logica.esdevenimentsFiltrats(llista,
    { comarca: 'Vallespir', categoria: 'Música', des: '', fins: '' })),
  ['Música V', 'Música V juliol']);
  assert.deepEqual(titols(logica.esdevenimentsFiltrats(llista,
    { comarca: 'Totes', categoria: 'Música', des: '2026-06-01', fins: '2026-06-30' })),
  ['Música V', 'Música R']);
  assert.deepEqual(titols(logica.esdevenimentsFiltrats(llista,
    { comarca: 'Capcir', categoria: 'Totes', des: '', fins: '' })), []);
  assert.equal(JSON.stringify(llista), copia);
});


// --- esLlargaDurada ---------------------------------------------------------

test('esLlargaDurada: 5 dies no, 6 sí; sense data_fi o sense inici, no', function () {
  assert.equal(logica.esLlargaDurada(acte({ data_inici: '2026-06-10', data_fi: '2026-06-15' })), false);
  assert.equal(logica.esLlargaDurada(acte({ data_inici: '2026-06-10', data_fi: '2026-06-16' })), true);
  assert.equal(logica.esLlargaDurada(acte({ data_inici: '2026-06-10', data_fi: '' })), false);
  assert.equal(logica.esLlargaDurada(acte({ data_inici: '', data_fi: '2026-06-30' })), false);
});


// --- Dates i etiquetes ------------------------------------------------------

test('analitzaData: AAAA-MM-DD a Date local; la resta, null', function () {
  assert.equal(logica.analitzaData('2026-06-10').getTime(), data('2026-06-10').getTime());
  assert.equal(logica.analitzaData(''), null);
  assert.equal(logica.analitzaData('10/06/2026'), null);
  assert.equal(logica.analitzaData(undefined), null);
});

test('etiquetaDiaCa i etiquetaDiaFr, amb «1er» en francès', function () {
  assert.equal(logica.etiquetaDiaCa(data('2026-06-23')), '23 Juny, Dimarts');
  assert.equal(logica.etiquetaDiaFr(data('2026-06-23')), '23 Juin, Mardi');
  assert.equal(logica.etiquetaDiaCa(data('2026-08-01')), '1 Agost, Dissabte');
  assert.equal(logica.etiquetaDiaFr(data('2026-08-01')), '1er Août, Samedi');
});

test('finsAl: a l’1, a l’11, al 20; d’abril, de maig; Jusqu’au', function () {
  assert.equal(logica.finsAl('2026-04-01'), 'Fins a l’1 d’abril · Jusqu’au 1er avril');
  assert.equal(logica.finsAl('2026-05-11'), 'Fins a l’11 de maig · Jusqu’au 11 mai');
  assert.equal(logica.finsAl('2026-09-20'), 'Fins al 20 de setembre · Jusqu’au 20 septembre');
  assert.equal(logica.finsAl('2026-10-02'), 'Fins al 2 d’octubre · Jusqu’au 2 octobre');
  assert.equal(logica.finsAl(''), '');
});

test('comencaAmbVocal i majuscula', function () {
  assert.equal(logica.comencaAmbVocal('abril'), true);
  assert.equal(logica.comencaAmbVocal('octubre'), true);
  assert.equal(logica.comencaAmbVocal('maig'), false);
  assert.equal(logica.majuscula('juny'), 'Juny');
});
