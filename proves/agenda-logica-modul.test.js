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

// Sense cap filtre: '' a tot arreu (el sentinella des de l'ENC-009).
var SENSE_FILTRES = { comarca: '', municipi: '', categoria: '', des: '', fins: '', cerca: '' };


// --- El mòdul ---------------------------------------------------------------

test('el mòdul exporta exactament les funcions i constants que la pàgina veu com a globals', async function () {
  var p = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: [] });
  Object.keys(logica).forEach(function (nom) {
    assert.equal(typeof p.ctx[nom], typeof logica[nom], nom);
    if (typeof logica[nom] === 'function') {
      assert.equal(String(p.ctx[nom]), String(logica[nom]), nom);
    }
  });
  assert.equal(Object.keys(logica).length, 61);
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
    { comarca: 'Vallespir', municipi: '', categoria: '', des: '', fins: '', cerca: '' })),
  ['Música V', 'Teatre V', 'Música V juliol']);
  assert.deepEqual(titols(logica.esdevenimentsFiltrats(llista,
    { comarca: 'Vallespir', municipi: '', categoria: 'Música', des: '', fins: '', cerca: '' })),
  ['Música V', 'Música V juliol']);
  assert.deepEqual(titols(logica.esdevenimentsFiltrats(llista,
    { comarca: '', municipi: '', categoria: 'Música', des: '2026-06-01', fins: '2026-06-30', cerca: '' })),
  ['Música V', 'Música R']);
  assert.deepEqual(titols(logica.esdevenimentsFiltrats(llista,
    { comarca: 'Capcir', municipi: '', categoria: '', des: '', fins: '', cerca: '' })), []);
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


// --- Filtres a l'adreça (ENC-009) ---------------------------------------------

var COMARQUES_PROVA = ['Rosselló', 'Conflent', 'Vallespir', 'Capcir', 'Cerdanya'];
var CATEGORIES_PROVA = ['Música', 'Dansa i ball', 'Patrimoni i tradicions'];

// Llegeix una cadena amb les llistes de prova.
function llegeix(cadena) {
  return logica.llegeixFiltresDeLURL(cadena, COMARQUES_PROVA, CATEGORIES_PROVA);
}

test('filtres a l’adreça: ida i tornada de tots quatre', function () {
  var estat = { comarca: 'Vallespir', municipi: '', categoria: 'Dansa i ball', des: '2026-12-12', fins: '2026-12-13', cerca: '' };
  var cadena = logica.escriuFiltresALURL(estat, '');
  assert.equal(cadena, '?comarca=Vallespir&categoria=Dansa+i+ball&des=2026-12-12&fins=2026-12-13');
  assert.deepEqual(llegeix(cadena), estat);
});

test('filtres a l’adreça: accents i espais (Rosselló, Patrimoni i tradicions)', function () {
  var estat = { comarca: 'Rosselló', municipi: '', categoria: 'Patrimoni i tradicions', des: '', fins: '', cerca: '' };
  var cadena = logica.escriuFiltresALURL(estat, '');
  assert.equal(cadena, '?comarca=Rossell%C3%B3&categoria=Patrimoni+i+tradicions');
  assert.deepEqual(llegeix(cadena), estat);
  assert.deepEqual(llegeix('?comarca=Rossell%C3%B3&categoria=Patrimoni%20i%20tradicions'), estat);
});

test('filtres a l’adreça: només surt el paràmetre que té valor; sense cap, cadena buida', function () {
  assert.equal(logica.escriuFiltresALURL({ comarca: '', municipi: '', categoria: 'Música', des: '', fins: '', cerca: '' }, ''),
    '?categoria=M%C3%BAsica');
  assert.equal(logica.escriuFiltresALURL({ comarca: '', municipi: '', categoria: '', des: '', fins: '', cerca: '' }, ''), '');
  assert.equal(logica.escriuFiltresALURL({ comarca: '', municipi: '', categoria: '', des: '', fins: '', cerca: '' },
    '?comarca=Vallespir&des=2026-12-12'), '');
});

test('filtres a l’adreça: valors desconeguts o mal formats s’ignoren, mai un error', function () {
  var buit = { comarca: '', municipi: '', categoria: '', des: '', fins: '', cerca: '' };
  assert.deepEqual(llegeix(''), buit);
  assert.deepEqual(llegeix('?comarca=Andorra&categoria=Opera'), buit);
  assert.deepEqual(llegeix('?comarca=vallespir&categoria=m%C3%BAsica'), buit);
  assert.deepEqual(llegeix('?comarca=Totes&categoria=Totes'), buit);
  assert.deepEqual(llegeix('?des=12/12/2026&fins=2026-12'), buit);
  assert.deepEqual(llegeix('?des=2026-13-99&fins=2026-02-30'), buit);
  assert.deepEqual(llegeix('?comarca=&categoria=&des=&fins='), buit);
  assert.deepEqual(llegeix('?comarca=Capcir&des=dema'),
    { comarca: 'Capcir', municipi: '', categoria: '', des: '', fins: '', cerca: '' });
  assert.equal(logica.esDataDeFiltre('2028-02-29'), true);
  assert.equal(logica.esDataDeFiltre('2027-02-29'), false);
  assert.equal(logica.esDataDeFiltre(null), false);
});

test('filtres a l’adreça: prova=1 i els altres paràmetres es conserven', function () {
  var estat = { comarca: 'Vallespir', municipi: '', categoria: '', des: '', fins: '', cerca: '' };
  assert.equal(logica.escriuFiltresALURL(estat, '?prova=1'), '?prova=1&comarca=Vallespir');
  assert.equal(logica.escriuFiltresALURL(estat, '?prova=1&comarca=Capcir'), '?prova=1&comarca=Vallespir');
  assert.equal(logica.escriuFiltresALURL({ comarca: '', municipi: '', categoria: '', des: '', fins: '', cerca: '' }, '?prova=1&des=2026-12-12'),
    '?prova=1');
  assert.equal(logica.escriuFiltresALURL(estat, '?utm_source=correu'), '?utm_source=correu&comarca=Vallespir');
});

test('filtres a l’adreça: l’ordre dels paràmetres és sempre el mateix', function () {
  var estat = { comarca: 'Cerdanya', municipi: '', categoria: 'Música', des: '2026-12-01', fins: '2026-12-31', cerca: '' };
  var esperat = '?comarca=Cerdanya&categoria=M%C3%BAsica&des=2026-12-01&fins=2026-12-31';
  assert.equal(logica.escriuFiltresALURL(estat, '?fins=2026-01-01&des=2026-01-01&categoria=Dansa+i+ball&comarca=Capcir'),
    esperat);
  assert.equal(logica.escriuFiltresALURL(llegeix(esperat), ''), esperat);
  assert.deepEqual(logica.PARAMETRES_FILTRE, ['comarca', 'municipi', 'categoria', 'des', 'fins', 'cerca']);
});


// --- La llista: Avui/Demà, data completa, recompte (ENC-010) ------------------

test('etiquetaRelativa: avui, demà, demà passat, ahir; canvi de mes i d’any', function () {
  assert.deepEqual(logica.etiquetaRelativa(data('2026-12-05'), data('2026-12-05')), { ca: 'Avui', fr: 'Aujourd’hui' });
  assert.deepEqual(logica.etiquetaRelativa(data('2026-12-06'), data('2026-12-05')), { ca: 'Demà', fr: 'Demain' });
  assert.equal(logica.etiquetaRelativa(data('2026-12-07'), data('2026-12-05')), null);
  assert.equal(logica.etiquetaRelativa(data('2026-12-04'), data('2026-12-05')), null);
  assert.deepEqual(logica.etiquetaRelativa(data('2026-12-01'), data('2026-11-30')), { ca: 'Demà', fr: 'Demain' });
  assert.deepEqual(logica.etiquetaRelativa(data('2027-01-01'), data('2026-12-31')), { ca: 'Demà', fr: 'Demain' });
  assert.equal(logica.etiquetaRelativa(data('2027-01-01'), data('2026-12-30')), null);
  // el canvi d'hora de primavera (29 de març de 2026) no fa de demà un altre dia
  assert.deepEqual(logica.etiquetaRelativa(data('2026-03-29'), data('2026-03-28')), { ca: 'Demà', fr: 'Demain' });
});

test('dataCompleta: dia de la setmana, d’abril / de maig, 1er, any', function () {
  assert.equal(logica.dataCompleta(data('2026-12-05')), 'Dissabte 5 de desembre de 2026 · Samedi 5 décembre 2026');
  assert.equal(logica.dataCompleta(data('2027-04-01')), 'Dijous 1 d’abril de 2027 · Jeudi 1er avril 2027');
});

test('textRecompte: 0, 1, n i amb filtres', function () {
  assert.deepEqual(logica.textRecompte(0, 0, false), { ca: '0 actes', fr: '0 événement' });
  assert.deepEqual(logica.textRecompte(1, 1, false), { ca: '1 acte', fr: '1 événement' });
  assert.deepEqual(logica.textRecompte(213, 213, false), { ca: '213 actes', fr: '213 événements' });
  assert.deepEqual(logica.textRecompte(24, 213, true), { ca: '24 de 213 actes', fr: '24 sur 213 événements' });
  assert.deepEqual(logica.textRecompte(0, 213, true), { ca: '0 de 213 actes', fr: '0 sur 213 événements' });
  assert.deepEqual(logica.textRecompte(1, 1, true), { ca: '1 de 1 acte', fr: '1 sur 1 événement' });
});

test('hiHaFiltres: qualsevol dels quatre', function () {
  assert.equal(logica.hiHaFiltres(SENSE_FILTRES), false);
  assert.equal(logica.hiHaFiltres({ comarca: '', municipi: '', categoria: '', des: '', fins: '2026-06-01', cerca: '' }), true);
  assert.equal(logica.hiHaFiltres({ comarca: 'Capcir', municipi: '', categoria: '', des: '', fins: '', cerca: '' }), true);
});


// --- Dreceres de dates i comptadors (ENC-011) ---------------------------------

test('intervalDeDrecera: cada dia de la setmana com a «avui»', function () {
  // del dilluns 7 al diumenge 13 de desembre de 2026
  var esperat = {
    '2026-12-07': { cap: ['2026-12-12', '2026-12-13'], setmana: ['2026-12-07', '2026-12-13'] },
    '2026-12-08': { cap: ['2026-12-12', '2026-12-13'], setmana: ['2026-12-08', '2026-12-13'] },
    '2026-12-09': { cap: ['2026-12-12', '2026-12-13'], setmana: ['2026-12-09', '2026-12-13'] },
    '2026-12-10': { cap: ['2026-12-12', '2026-12-13'], setmana: ['2026-12-10', '2026-12-13'] },
    '2026-12-11': { cap: ['2026-12-12', '2026-12-13'], setmana: ['2026-12-11', '2026-12-13'] },
    '2026-12-12': { cap: ['2026-12-12', '2026-12-13'], setmana: ['2026-12-12', '2026-12-13'] },
    '2026-12-13': { cap: ['2026-12-13', '2026-12-13'], setmana: ['2026-12-13', '2026-12-13'] }
  };
  Object.keys(esperat).forEach(function (dia) {
    var avui = data(dia);
    var cap = logica.intervalDeDrecera('cap-de-setmana', avui);
    var setmana = logica.intervalDeDrecera('setmana', avui);
    assert.deepEqual([cap.des, cap.fins], esperat[dia].cap, 'cap de setmana, ' + dia);
    assert.deepEqual([setmana.des, setmana.fins], esperat[dia].setmana, 'setmana, ' + dia);
    assert.deepEqual(logica.intervalDeDrecera('avui', avui), { des: dia, fins: dia });
  });
  assert.deepEqual(logica.intervalDeDrecera('dema', data('2026-12-31')), { des: '2027-01-01', fins: '2027-01-01' });
  assert.deepEqual(logica.intervalDeDrecera('cap-de-setmana', data('2026-12-30')), { des: '2027-01-02', fins: '2027-01-03' });
  assert.deepEqual(logica.intervalDeDrecera('desconeguda', data('2026-12-30')), { des: '', fins: '' });
});

test('esDreceraActiva: només quan l’interval coincideix exactament', function () {
  var avui = data('2026-12-09');
  var cap = { comarca: '', municipi: '', categoria: '', des: '2026-12-12', fins: '2026-12-13', cerca: '' };
  assert.equal(logica.esDreceraActiva('cap-de-setmana', cap, avui), true);
  assert.equal(logica.esDreceraActiva('setmana', cap, avui), false);
  assert.equal(logica.esDreceraActiva('cap-de-setmana', { comarca: '', municipi: '', categoria: '', des: '2026-12-12', fins: '', cerca: '' }, avui), false);
  // diumenge: avui, cap de setmana i aquesta setmana són el mateix dia
  var diumenge = data('2026-12-13');
  var nomesAvui = { comarca: '', municipi: '', categoria: '', des: '2026-12-13', fins: '2026-12-13', cerca: '' };
  assert.deepEqual(logica.DRECERES.filter(function (nom) {
    return logica.esDreceraActiva(nom, nomesAvui, diumenge);
  }), ['avui', 'cap-de-setmana', 'setmana']);
});

test('comptaPerFaceta: cada faceta compta amb els altres filtres, no amb el seu', function () {
  var llista = [
    acte({ titol: 'a', comarca: 'Vallespir', categoria: 'Música', data_inici: '2026-06-10', data_fi: '2026-06-10' }),
    acte({ titol: 'b', comarca: 'Vallespir', categoria: 'Teatre', data_inici: '2026-06-11', data_fi: '2026-06-11' }),
    acte({ titol: 'c', comarca: 'Rosselló', categoria: 'Música', data_inici: '2026-06-12', data_fi: '2026-06-12' }),
    acte({ titol: 'd', comarca: 'Rosselló', categoria: 'Música', data_inici: '2026-07-12', data_fi: '2026-07-12' })
  ];
  var estat = { comarca: 'Vallespir', municipi: '', categoria: 'Música', des: '2026-06-01', fins: '2026-06-30', cerca: '' };
  assert.deepEqual(logica.comptaPerFaceta(llista, estat, 'comarca'), { '': 2, 'Vallespir': 1, 'Rosselló': 1 });
  assert.deepEqual(logica.comptaPerFaceta(llista, estat, 'categoria'), { '': 2, 'Música': 1, 'Teatre': 1 });
  assert.deepEqual(logica.comptaPerFaceta(llista, SENSE_FILTRES, 'comarca'), { '': 4, 'Vallespir': 2, 'Rosselló': 2 });
  assert.deepEqual(logica.comptaPerFaceta([], estat, 'comarca'), { '': 0 });
  var senseComarca = llista.concat([acte({ titol: 'e', comarca: '', data_inici: '2026-06-13', data_fi: '2026-06-13' })]);
  assert.deepEqual(logica.comptaPerFaceta(senseComarca, SENSE_FILTRES, 'comarca'), { '': 5, 'Vallespir': 2, 'Rosselló': 2 });
});

test('textIntervalDates: interval, només des, només fins', function () {
  assert.deepEqual(logica.textIntervalDates('2026-12-12', '2026-12-13'),
    { ca: '12 de desembre – 13 de desembre', fr: '12 décembre – 13 décembre' });
  assert.deepEqual(logica.textIntervalDates('2027-04-01', ''), { ca: 'A partir de l’1 d’abril', fr: 'À partir du 1er avril' });
  assert.deepEqual(logica.textIntervalDates('2026-12-12', ''), { ca: 'A partir del 12 de desembre', fr: 'À partir du 12 décembre' });
  assert.deepEqual(logica.textIntervalDates('', '2026-12-20'), { ca: 'Fins al 20 de desembre', fr: 'Jusqu’au 20 décembre' });
  assert.deepEqual(logica.textIntervalDates('', ''), { ca: '', fr: '' });
});


// --- El full de filtres del mòbil (ENC-012) -----------------------------------

test('nombreFiltresActius: l’interval de dates compta per un', function () {
  assert.equal(logica.nombreFiltresActius(SENSE_FILTRES), 0);
  assert.equal(logica.nombreFiltresActius({ comarca: 'Capcir', municipi: '', categoria: '', des: '', fins: '', cerca: '' }), 1);
  assert.equal(logica.nombreFiltresActius({ comarca: '', municipi: '', categoria: '', des: '2026-06-01', fins: '2026-06-02', cerca: '' }), 1);
  assert.equal(logica.nombreFiltresActius({ comarca: 'Capcir', municipi: '', categoria: 'Música', des: '', fins: '2026-06-02', cerca: '' }), 3);
});

test('textBotoMostra: 0, 1 i n', function () {
  assert.deepEqual(logica.textBotoMostra(0), { ca: 'Mostra 0 actes', fr: 'Voir 0 événement' });
  assert.deepEqual(logica.textBotoMostra(1), { ca: 'Mostra 1 acte', fr: 'Voir 1 événement' });
  assert.deepEqual(logica.textBotoMostra(24), { ca: 'Mostra 24 actes', fr: 'Voir 24 événements' });
});


// --- El tall de la llista (D-15) ----------------------------------------------

// `n` actes puntuals que comencen el dia donat.
function actesDelDiaDonat(dia, n) {
  var llista = [];
  for (var i = 0; i < n; i++) {
    llista.push(acte({ titol: dia + ' ' + i, data_inici: dia, data_fi: dia }));
  }
  return llista;
}

// Un acte cada dia, de l'1 al 20 de juny.
function unActeCadaDia() {
  var llista = [];
  for (var d = 1; d <= 20; d++) {
    var dia = '2026-06-' + String(d).padStart(2, '0');
    llista = llista.concat(actesDelDiaDonat(dia, 1));
  }
  return llista;
}

test('darrerDiaDelBloc: una setmana, d’avui a avui + 6', function () {
  assert.equal(logica.DIES_PER_BLOC, 7);
  assert.equal(logica.darrerDiaDelBloc(unActeCadaDia(), '', '2026-06-01'), '2026-06-07');
});

test('darrerDiaDelBloc: el bloc següent compta la setmana des del seu primer dia', function () {
  var llista = unActeCadaDia();
  assert.equal(logica.darrerDiaDelBloc(llista, '2026-06-07', '2026-06-01'), '2026-06-14');
  assert.equal(logica.darrerDiaDelBloc(llista, '2026-06-14', '2026-06-01'), '2026-06-20');
  assert.equal(logica.darrerDiaDelBloc(llista, '2026-06-20', '2026-06-01'), '2026-06-20', 'no queda res');
  assert.equal(logica.darrerDiaDelBloc([], '', '2026-06-01'), '');
});

test('darrerDiaDelBloc: una setmana plena es talla abans, sense partir cap dia', function () {
  assert.equal(logica.MAX_ACTES_PER_BLOC, 30);
  var llista = actesDelDiaDonat('2026-06-01', 18)
    .concat(actesDelDiaDonat('2026-06-02', 12))
    .concat(actesDelDiaDonat('2026-06-03', 1));
  assert.equal(logica.darrerDiaDelBloc(llista, '', '2026-06-01'), '2026-06-02', '30 hi caben, 31 no');
});

test('darrerDiaDelBloc: el primer dia hi va sempre, encara que en porti més del sostre', function () {
  var llista = actesDelDiaDonat('2026-06-01', 45).concat(actesDelDiaDonat('2026-06-02', 1));
  assert.equal(logica.darrerDiaDelBloc(llista, '', '2026-06-01'), '2026-06-01');
});

test('darrerDiaDelBloc: un acte començat abans d’avui no avança la finestra', function () {
  var llista = actesDelDiaDonat('2026-05-29', 1).concat(unActeCadaDia());
  assert.equal(logica.darrerDiaDelBloc(llista, '', '2026-06-01'), '2026-06-07');
});

test('darrerDiaDelBloc: si la primera setmana és buida, el bloc comença al primer acte', function () {
  var llista = actesDelDiaDonat('2026-06-20', 1).concat(actesDelDiaDonat('2026-06-26', 1))
    .concat(actesDelDiaDonat('2026-06-27', 1));
  assert.equal(logica.darrerDiaDelBloc(llista, '', '2026-06-01'), '2026-06-26');
});

test('esPotTallarLaLlista: només sense interval de dates', function () {
  assert.equal(logica.esPotTallarLaLlista(SENSE_FILTRES), true);
  assert.equal(logica.esPotTallarLaLlista({ comarca: 'Capcir', municipi: '', categoria: 'Música', des: '', fins: '', cerca: '' }), true);
  assert.equal(logica.esPotTallarLaLlista({ comarca: '', municipi: '', categoria: '', des: '2026-06-01', fins: '', cerca: '' }), false);
  assert.equal(logica.esPotTallarLaLlista({ comarca: '', municipi: '', categoria: '', des: '', fins: '2026-06-01', cerca: '' }), false);
});

test('nombreDespresDelTall i textBotoMesActes', function () {
  assert.equal(logica.nombreDespresDelTall(unActeCadaDia(), '2026-06-07'), 13);
  assert.deepEqual(logica.textBotoMesActes(13), { ca: 'Mostra més actes (13)', fr: 'Voir plus d’événements (13)' });
});


// --- Les dates que no enganyen, i la cerca (D-35) ---------------------------

test('interval invertit: tampoc no hi passa el que dura mesos', function () {
  var llarg = acte({ data_inici: '2026-01-01', data_fi: '2026-12-31' });
  assert.equal(logica.passaFiltreDates(llarg, '2026-06-20', '2026-06-10'), false);
  assert.equal(logica.passaFiltreDates(llarg, '2026-06-10', '2026-06-20'), true);
  assert.equal(logica.esIntervalInvertit('2026-06-20', '2026-06-10'), true);
  assert.equal(logica.esIntervalInvertit('2026-06-10', '2026-06-10'), false);
  assert.equal(logica.esIntervalInvertit('2026-06-20', ''), false);
});

test('dates: una classe que diu els seus dies només surt si n’hi ha un dins de l’interval', function () {
  var classe = acte({ data_inici: '2026-09-21', data_fi: '2027-06-30', periodicitat: 'dilluns, 18-19.30 h; dimecres, 9 h',
    descripcio_ca: 'De setembre a juny fora de les vacances escolars.' });
  function surt(des, fins) {
    return logica.passaFiltreDates(classe, des, fins);
  }
  assert.equal(surt('2027-01-10', '2027-01-10'), false, 'diumenge');
  assert.equal(surt('2027-01-11', '2027-01-11'), true, 'dilluns');
  assert.equal(surt('2027-01-09', '2027-01-11'), true, 'cap de setmana llarg');
  assert.equal(surt('2026-12-28', '2026-12-30'), false, 'dilluns i dimecres, però per vacances');
  assert.equal(surt('2027-01-04', '2027-01-04'), true, 'el dilluns de tornada');
  assert.equal(surt('2027-06-30', ''), true, 'el darrer dia');
  assert.equal(surt('', ''), true);
  classe.descripcio_ca = 'Tot l’any.';
  assert.equal(surt('2026-12-28', '2026-12-28'), true, 'sense dir res de vacances, surt');
});

test('diesDePeriodicitat: si no n’està segur, no diu cap dia', function () {
  assert.deepEqual(logica.diesDePeriodicitat('dilluns (nivell 2) i dimecres (nivell 1), 18-19.30 h'), [1, 3]);
  assert.deepEqual(logica.diesDePeriodicitat('cada dissabte al matí'), [6]);
  assert.deepEqual(logica.diesDePeriodicitat('els diumenges'), [0]);
  ['', 'cada setmana', 'setmanal', 'de dilluns a divendres', 'cada dia tret del dimarts'].forEach(function (text) {
    assert.deepEqual(logica.diesDePeriodicitat(text), [], text);
  });
});

test('diaALaLlista: un acte ja començat va al primer dia, i no en compta un de passat', function () {
  var comencat = acte({ data_inici: '2026-06-09', data_fi: '2026-06-11' });
  assert.equal(logica.diaALaLlista(comencat, '2026-06-10'), '2026-06-10');
  assert.equal(logica.diaALaLlista(acte(), '2026-06-01'), '2026-06-10');
  assert.equal(logica.primerDiaDeLaLlista({ des: '2026-06-20' }, '2026-06-10'), '2026-06-20');
  assert.equal(logica.primerDiaDeLaLlista({ des: '2026-06-01' }, '2026-06-10'), '2026-06-10');
  assert.equal(logica.primerDiaDeLaLlista({ des: '' }, '2026-06-10'), '2026-06-10');
});

test('jaHaComencat: només avui, amb hora, i passada', function () {
  var ara = new Date(2026, 5, 10, 21, 32);
  assert.equal(logica.jaHaComencat(acte({ hora: '19:30' }), ara), true);
  assert.equal(logica.jaHaComencat(acte({ hora: '21:32' }), ara), true);
  assert.equal(logica.jaHaComencat(acte({ hora: '21:33' }), ara), false);
  assert.equal(logica.jaHaComencat(acte({ hora: '' }), ara), false);
  assert.equal(logica.jaHaComencat(acte({ hora: '19:30', data_inici: '2026-06-11' }), ara), false);
});

test('textRecompteAmbDates: els que duren, a part', function () {
  assert.deepEqual(logica.textRecompteAmbDates(12, 42),
    { ca: '12 actes + 42 que duren', fr: '12 événements + 42 de longue durée' });
  assert.deepEqual(logica.textRecompteAmbDates(1, 1),
    { ca: '1 acte + 1 que dura', fr: '1 événement + 1 de longue durée' });
  assert.deepEqual(logica.textRecompteAmbDates(3, 0), { ca: '3 actes', fr: '3 événements' });
});

test('textIntervalDates: un sol dia no es diu dos cops', function () {
  assert.deepEqual(logica.textIntervalDates('2026-12-30', '2026-12-30'), { ca: '30 de desembre', fr: '30 décembre' });
});

test('filtresNoEntesos: diu els valors que no s’han pogut fer servir', function () {
  function noEntesos(cadena) {
    return logica.filtresNoEntesos(cadena, llegeix(cadena));
  }
  assert.deepEqual(noEntesos('?comarca=vallespir&des=2026-13-99'), ['vallespir', '2026-13-99']);
  assert.deepEqual(noEntesos('?comarca=Vallespir&cerca=cobla'), []);
  assert.deepEqual(noEntesos('?comarca=&prova=1'), []);
});

test('passaCerca: sense accents, per començament de paraula, totes les paraules, i el poble en francès', function () {
  var e = acte({ titol: 'Aplec de sardanes', municipi: 'Perpinyà', lloc: 'Plaça de la Llotja',
    associacio: 'L’Òmnium', descripcio_ca: 'Amb cobla.', descripcio_fr: 'Avec un orchestre.' });
  ['sardanes', 'SARD', 'perpinya', 'omnium', 'orchestre', 'aplec perpinyà', '  ', '«'].forEach(function (text) {
    assert.equal(logica.passaCerca(e, text), true, text);
  });
  assert.equal(logica.passaCerca(e, 'danes'), false, 'no al mig d’una paraula');
  assert.equal(logica.passaCerca(e, 'sardanes Ceret'), false);
});

test('passaCerca: el nom d’un poble tot sol és aquell poble, en qualsevol llengua', function () {
  var index = require('../mapa.js').INDEX_POBLES;
  function troba(canvis, cerca) {
    return logica.passaCerca(acte(canvis), cerca, index);
  }
  ['Perpignan', 'perpinya'].forEach(function (cerca) {
    assert.equal(troba({ municipi: 'Perpinyà' }, cerca), true);
    assert.equal(troba({ municipi: 'Cotlliure', descripcio_fr: 'Près de Perpignan', descripcio_ca: 'Prop de Perpinyà' }, cerca), false);
  });
  assert.equal(troba({ municipi: 'Cotlliure', titol: 'De Perpinyà al mar' }, 'perpinya'), true, 'al títol es veu');
  assert.equal(troba({ municipi: 'Perpinyà', titol: 'Concert de jazz' }, 'concert Perpignan'), true);
  assert.equal(troba({ municipi: 'Ceret', titol: 'Concert de jazz' }, 'concert Perpignan'), false);
});

test('clauDActe: dos actes amb el mateix id tenen claus diferents, i cadascuna torna el seu', function () {
  var a = acte({ id: '2026-09-21-classes-de-catala', titol: 'Classes de català a Illa', municipi: 'Illa' });
  var b = acte({ id: '2026-09-21-classes-de-catala', titol: 'Classes de català a Elna', municipi: 'Elna' });
  assert.notEqual(logica.clauDActe(a), logica.clauDActe(b));
  assert.equal(logica.acteDeLaClau([a, b], logica.clauDActe(b)), b);
  assert.equal(logica.acteDeLaClau([a, b], 'res'), null);
});
