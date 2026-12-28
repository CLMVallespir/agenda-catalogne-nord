// ---------------------------------------------------------------------------
// PROVES DIRECTES DE `curador-cua.js`
//
// El fitxer es carrega aquí per `require()`, sense pàgina ni document fals:
// és el camí de Node. `proves/curador-cua.test.js` ja prova la mateixa lògica
// a través de la pàgina; aquest només afegeix el que per la pàgina no es veu:
// que el `module.exports` exporta el que toca, i les peces que `publica()` i
// `rebutja()` fan servir sense que es vegi la seva entrada ni la seva sortida.
//
// Ús: node --test proves/curador-cua-modul.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var cua = require('../curador-cua.js');
var pagina = require('./curador-pagina.js');

var filaPendent = pagina.filaPendent;


// --- Auxiliars --------------------------------------------------------------

// Els disset camps d'una fila d'events.json: els de la cua menys nota_curador.
function filaEvent(canvis) {
  var fila = filaPendent(canvis);
  var publica = {};
  pagina.CAMPS_DE_CUA.slice(0, 17).forEach(function (nom) {
    publica[nom] = fila[nom];
  });
  return publica;
}


// --- Les proves -------------------------------------------------------------

test('el mòdul exporta exactament el que la pàgina veu com a globals', async function () {
  var diposit = pagina.creaDipositFals({ 'pendents.json': [], 'events.json': [] });
  var pag = await pagina.carregaCurador(diposit);

  Object.keys(cua).forEach(function (nom) {
    assert.equal(typeof pag.ctx[nom], typeof cua[nom], nom);
  });
  assert.equal(pag.ctx.JA_NO_HI_ES, cua.JA_NO_HI_ES);
  assert.equal(pag.ctx.JA_PUBLICAT, cua.JA_PUBLICAT);
  assert.deepEqual(Object.keys(cua).sort(), [
    'DIES_AVIS_FI', 'DIES_QUE_DUREN', 'JA_NO_ES_PUBLICAT', 'JA_NO_HI_ES', 'JA_PUBLICAT',
    'MESOS_ALLARGADA', 'TAG_ADT66', 'actesQueDuren', 'afegeixAPublicats', 'ambMarquesDeTria', 'avisDeFinal', 'combinaTransformacions',
    'completaAmbLEntitat', 'creaFilaPublicada', 'darrerDiaDeLActe', 'datesAllargades', 'diesFinsAlFinal', 'errorDeDates',
    'errorPerPublicar', 'esActeQueDura', 'esCaducada', 'esData', 'esDelNostreCloudinary', 'esRecurrentSenseDates',
    'filesPendents', 'idJaPublicat', 'marcaRebutjadaALaCua', 'missatgeDeLot',
    'podaEventsPassats', 'publicatsPerCorregir', 'publicatsSemblants', 'repetitsProbables', 'substitueixPerPublicada', 'substitueixPublicat', 'sumaMesos', 'treuDeLaCua',
    'treuPublicat', 'trobaIndex', 'variantsDeCartell', 'veDUnaEntitat'
  ]);
});

test('repetitsProbables: mateix dia, hora i poble, i una paraula del títol', function () {
  function acte(canvis) {
    return filaEvent(Object.assign({ titol: 'Sardanes de Cap d\'Any', municipi: 'Ceret', data_inici: '2027-01-01',
      data_fi: '2027-01-01', hora: '11:00', periodicitat: '' }, canvis));
  }
  function quants(canvis) {
    return cua.repetitsProbables([acte(canvis)], acte({ titol: 'Sardanes amb la Cobla Principal' })).length;
  }
  assert.equal(quants({}), 1);
  assert.equal(quants({ municipi: 'CERET' }), 1);
  assert.equal(quants({ hora: '12:00' }), 0);
  assert.equal(quants({ municipi: 'Prada' }), 0);
  assert.equal(quants({ data_inici: '2027-01-02' }), 0);
  assert.equal(quants({ titol: 'Mercat' }), 0);
  assert.equal(quants({ periodicitat: 'dilluns' }), 0);
  var fila = acte({});
  assert.deepEqual(cua.repetitsProbables([fila], fila), [], 'no és un duplicat d’ella mateixa');
  assert.deepEqual(cua.repetitsProbables([acte({ hora: '' })], acte({ hora: '' })), [], 'sense hora no se sap');
});

test('publicatsPerCorregir: sense cerca, els que duren; amb cerca, qualsevol acte, sense mirar accents', function () {
  var events = [
    filaEvent({ titol: 'Pessebre vivent', municipi: 'Illa', data_inici: '2026-12-20', data_fi: '2026-12-20' }),
    filaEvent({ titol: 'Exposició', municipi: 'Ceret', data_inici: '2026-11-01', data_fi: '2026-12-31' }),
    filaEvent({ titol: 'Aplec', municipi: 'Ceret', data_inici: '2026-10-30', data_fi: '2026-10-30' })
  ];
  function titols(cerca) {
    return cua.publicatsPerCorregir(events, cerca).map(function (acte) { return acte.titol; });
  }
  assert.deepEqual(titols(''), ['Exposició']);
  assert.deepEqual(titols('CERET'), ['Aplec', 'Exposició']);
  assert.deepEqual(titols('exposicio'), ['Exposició']);
  assert.deepEqual(titols('no hi és'), []);
});

test('publicatsSemblants: el mateix dia i el mateix poble, o dues paraules del títol', function () {
  var fila = filaPendent({ titol: 'Rifla del Comitè de festes', municipi: 'Prada',
    data_inici: '2026-12-29', data_fi: '2026-12-29' });
  function troba(canvis) {
    return cua.publicatsSemblants([filaEvent(Object.assign({ titol: 'Gran quina', municipi: 'Prada',
      data_inici: '2026-12-29', data_fi: '2026-12-29' }, canvis))], fila).length;
  }
  assert.equal(troba({}), 1);
  assert.equal(troba({ data_inici: '2026-12-30', data_fi: '2026-12-30' }), 0);
  assert.equal(troba({ municipi: 'Ceret' }), 0);
  assert.equal(troba({ municipi: 'Prades', titol: 'Rifla de festes' }), 1);
  // Una exposició d'un any al mateix poble no hi surt, si el títol no s'assembla.
  assert.equal(troba({ data_inici: '2026-02-01', data_fi: '2027-01-31' }), 0);
  assert.equal(troba({ data_inici: '' }), 0);
});

test('publicatsSemblants: com a màxim quatre, i primer el que s’assembla més', function () {
  var events = ['Mercat', 'Concert', 'Ball', 'Taller', 'Rifla solidària'].map(function (titol) {
    return filaEvent({ titol: titol });
  });
  var trobats = cua.publicatsSemblants(events, filaPendent({ titol: 'La rifla solidària' }));
  assert.equal(trobats.length, 4);
  assert.equal(trobats[0].titol, 'Rifla solidària');
});

test('completaAmbLEntitat: agafa el que hi ha ple, i no toca l’id ni el que ve buit', function () {
  var publicat = filaEvent({ imatge_url: '', associacio: '', estat: 'publicat' });
  publicat.destacat = 'si';
  var complet = cua.completaAmbLEntitat(publicat, filaPendent({
    id: 'un-altre-id', titol: 'Ball del Foment', associacio: 'Foment', lloc: '', imatge_url: 'https://exemple.cat/a.jpg'
  }));
  assert.equal(complet.id, publicat.id);
  assert.equal(complet.titol, 'Ball del Foment');
  assert.equal(complet.associacio, 'Foment');
  assert.equal(complet.lloc, publicat.lloc);
  assert.equal(complet.estat, 'publicat');
  assert.equal(complet.origen, 'entitat');
  assert.equal(complet.destacat, 'si');
  assert.equal('nota_curador' in complet, false);
  assert.equal(publicat.associacio, '');
});

test('completaAmbLEntitat: sense cartell de l’entitat, el de l’ADT66 no passa a ser seu', function () {
  var publicat = filaEvent({ imatge_url: 'https://res.cloudinary.com/clm-agenda/image/upload/v1/adt66.webp' });
  var complet = cua.completaAmbLEntitat(publicat, filaPendent({ hora: '18:00', imatge_url: '' }));
  assert.equal(complet.hora, '18:00');
  assert.equal(complet.imatge_url, publicat.imatge_url);
  assert.equal('origen' in complet, false);
});

test('errorPerPublicar: dates que existeixen, hora HH:MM o buida, i cap acte passat', function () {
  var avui = '2026-10-29';
  var bo = { data_inici: '2026-10-29', data_fi: '2026-10-29', hora: '' };
  function amb(canvis) { return cua.errorPerPublicar(Object.assign({}, bo, canvis), avui); }
  assert.equal(amb({}), '');
  assert.equal(amb({ hora: '09:05' }), '');
  assert.match(amb({ hora: '9h' }), /HH:MM/);
  assert.match(amb({ hora: '24:10' }), /HH:MM/);
  assert.match(amb({ data_fi: '2027-02-29' }), /no existeix/);
  assert.equal(amb({ data_fi: '2028-02-29' }), '');
  assert.match(amb({ data_inici: '2026-10-28', data_fi: '2026-10-28' }), /ja ha passat/);
});

test('esCaducada: l’últim dia és data_fi, o data_inici si és buida; avui encara no ha passat', function () {
  var avui = '2026-10-29';
  assert.equal(cua.esCaducada(filaEvent({ data_inici: '2026-10-28', data_fi: '2026-10-28' }), avui), true);
  assert.equal(cua.esCaducada(filaEvent({ data_inici: '2026-10-29', data_fi: '2026-10-29' }), avui), false);
  assert.equal(cua.esCaducada(filaEvent({ data_inici: '2026-10-01', data_fi: '2026-11-15' }), avui), false);
  assert.equal(cua.esCaducada(filaEvent({ data_inici: '2026-10-28', data_fi: '' }), avui), true);
});

test('esCaducada: una fila sense cap data utilitzable no ha passat', function () {
  var avui = '2026-10-29';
  assert.equal(cua.esCaducada(filaEvent({ data_inici: '', data_fi: '' }), avui), false);
  assert.equal(cua.esCaducada(filaEvent({ data_inici: '28/10/2026', data_fi: '' }), avui), false);
});

test('podaEventsPassats: separa els passats dels vius, en ordre i sense tocar la llista', function () {
  var passat = filaEvent({ id: 'a', data_inici: '2026-10-01', data_fi: '2026-10-01' });
  var viu = filaEvent({ id: 'b', data_inici: '2026-11-07', data_fi: '2026-11-07' });
  var senseData = filaEvent({ id: 'c', data_inici: '', data_fi: '' });
  var llarg = filaEvent({ id: 'd', data_inici: '2026-09-01', data_fi: '2026-12-31' });
  var events = [passat, viu, senseData, llarg];

  var poda = cua.podaEventsPassats(events, '2026-10-29');

  assert.deepEqual(poda.vius, [viu, senseData, llarg]);
  assert.deepEqual(poda.passats, [passat]);
  assert.equal(events.length, 4);
});

test('esDelNostreCloudinary: només el cloud de l’agenda, i sense nom de cloud mai', function () {
  var nostra = 'https://res.cloudinary.com/clm-agenda/image/upload/v1/ball.webp';
  assert.equal(cua.esDelNostreCloudinary(nostra, 'clm-agenda'), true);
  assert.equal(cua.esDelNostreCloudinary('https://res.cloudinary.com/un-altre/image/upload/ball.webp', 'clm-agenda'), false);
  assert.equal(cua.esDelNostreCloudinary('http://res.cloudinary.com/clm-agenda/image/upload/ball.webp', 'clm-agenda'), false);
  assert.equal(cua.esDelNostreCloudinary(nostra, ''), false);
  assert.equal(cua.esDelNostreCloudinary('', 'clm-agenda'), false);
});

test('variantsDeCartell: a l’ADT66, l’original abans que la miniatura; la resta, tal com és', function () {
  var miniatura = 'http://cdt66.media.tourinsoft.eu/upload/ball.jpg?width=150&height=120';
  assert.deepEqual(cua.variantsDeCartell(miniatura),
    ['http://cdt66.media.tourinsoft.eu/upload/ball.jpg', miniatura]);
  assert.deepEqual(cua.variantsDeCartell('http://cdt66.media.tourinsoft.eu/upload/ball.jpg'),
    ['http://cdt66.media.tourinsoft.eu/upload/ball.jpg']);

  // Un paràmetre d'un altre domini pot ser el que fa existir la imatge.
  var drupal = 'https://www.mairie-perpignan.fr/sites/default/files/musee.jpg?itok=hUbp1msg';
  assert.deepEqual(cua.variantsDeCartell(drupal), [drupal]);
  assert.deepEqual(cua.variantsDeCartell('https://media.tourinsoft.eu.exemple.net/a.jpg?x=1'),
    ['https://media.tourinsoft.eu.exemple.net/a.jpg?x=1']);
  assert.deepEqual(cua.variantsDeCartell('no és cap adreça'), ['no és cap adreça']);
});

test('combinaTransformacions: aplica en ordre, recull l’error de cada peça i només llança si peten totes', function () {
  var suma = function (n) {
    return function (llista) { return llista.concat([n]); };
  };
  var peta = function () { throw new Error('no'); };

  var combinada = cua.combinaTransformacions([suma(1), peta, suma(2)]);
  var original = [0];
  assert.deepEqual(combinada.transforma(original), [0, 1, 2]);
  assert.deepEqual(original, [0]);
  assert.equal(combinada.errors[0], null);
  assert.equal(combinada.errors[1].message, 'no');
  assert.equal(combinada.errors[2], null);

  var totes = cua.combinaTransformacions([peta, peta]);
  assert.throws(function () { totes.transforma([]); }, /no/);
  assert.equal(totes.errors.length, 2);
});

test('missatgeDeLot: una línia és la línia; més, el títol del lot i una línia per decisió', function () {
  assert.equal(cua.missatgeDeLot('Publica 2 actes', ['Publica A']), 'Publica A');
  assert.equal(cua.missatgeDeLot('Publica 2 actes', ['Publica A', 'Publica B']),
    'Publica 2 actes\n\nPublica A\nPublica B');
});

test('filesPendents: només «pendent», i una llista nova', function () {
  var dades = [
    filaPendent({ titol: 'A' }),
    filaPendent({ titol: 'B', estat: 'rebutjat' }),
    filaPendent({ titol: 'C', estat: 'publicat' }),
    filaPendent({ titol: 'D', estat: '' }),
    filaPendent({ titol: 'E' })
  ];

  var queda = cua.filesPendents(dades);

  assert.deepEqual(queda.map(function (fila) { return fila.titol; }), ['A', 'E']);
  assert.equal(dades.length, 5);
});

test('treuDeLaCua: treu totes les coincidències exactes i cap altra, sense tocar la llista', function () {
  var a = filaPendent({ titol: 'A' });
  var b = filaPendent({ titol: 'B' });
  var parcial = filaPendent({ titol: 'A', hora: '22:00' });
  var llista = [a, b, filaPendent({ titol: 'A' }), parcial];

  var queda = cua.treuDeLaCua(llista, a);

  assert.deepEqual(queda, [b, parcial]);
  assert.equal(llista.length, 4);
});

test('afegeixAPublicats: afegeix una còpia amb estat «publicat» al final, sense tocar l’original ni la llista', function () {
  var editat = filaEvent({ estat: 'pendent' });
  var events = [filaEvent({ id: '2026-10-30-altre-acte', titol: 'Altre acte', estat: 'publicat' })];

  var nova = cua.afegeixAPublicats(editat)(events);

  assert.equal(nova.length, 2);
  assert.equal(nova[1].estat, 'publicat');
  assert.deepEqual(Object.keys(nova[1]), Object.keys(editat));
  assert.equal(editat.estat, 'pendent');
  assert.equal(events.length, 1);
});

test('afegeixAPublicats: un acte que ja hi és peta amb el text i l’id; el mateix id en un altre poble i un id buit, no', function () {
  var editat = filaEvent({});
  var jaHiEra = [filaEvent({ estat: 'publicat' })];

  assert.throws(function () {
    cua.afegeixAPublicats(editat)(jaHiEra);
  }, { message: cua.JA_PUBLICAT + ' Identificador: 2026-11-07-ball-a-prats.' });

  var altrePoble = filaEvent({ municipi: 'Ceret' });
  assert.equal(cua.afegeixAPublicats(altrePoble)(jaHiEra).length, 2);

  var sensePata = filaEvent({ id: '', data_inici: '', data_fi: '' });
  var altreSensePata = [filaEvent({ id: '', titol: 'Un altre', data_inici: '', data_fi: '' })];
  assert.equal(cua.afegeixAPublicats(sensePata)(altreSensePata).length, 2);
});


// --- Els publicats que duren ----------------------------------------------------

test('esActeQueDura: periodicitat, o més de cinc dies; amb periodicitat i sense dates, també', function () {
  assert.equal(cua.DIES_QUE_DUREN, 5);
  assert.equal(cua.esActeQueDura(filaEvent({ data_inici: '2026-11-01', data_fi: '2026-11-06' })), false, 'cinc dies');
  assert.equal(cua.esActeQueDura(filaEvent({ data_inici: '2026-11-01', data_fi: '2026-11-07' })), true, 'sis dies');
  assert.equal(cua.esActeQueDura(filaEvent({ periodicitat: 'cada setmana' })), true);
  assert.equal(cua.esActeQueDura(filaEvent({ data_inici: '', data_fi: '', periodicitat: 'cada setmana' })), true);
  assert.equal(cua.esActeQueDura(filaEvent({ data_inici: '', data_fi: '' })), false);
});

test('actesQueDuren: primer els que no tenen data, després pel que s’acaba abans', function () {
  var events = [
    filaEvent({ titol: 'Fins al març', data_inici: '2026-11-01', data_fi: '2027-03-01' }),
    filaEvent({ titol: 'Puntual' }),
    filaEvent({ titol: 'Sense dates', data_inici: '', data_fi: '', periodicitat: 'cada setmana' }),
    filaEvent({ titol: 'Fins al gener', data_inici: '2026-11-01', data_fi: '2027-01-10' })
  ];
  assert.deepEqual(cua.actesQueDuren(events).map(function (e) { return e.titol; }),
    ['Sense dates', 'Fins al gener', 'Fins al març']);
  assert.equal(events[0].titol, 'Fins al març', 'la llista d’entrada no es toca');
});

test('errorDeDates: inici, fi i ordre', function () {
  assert.equal(cua.errorDeDates(filaEvent({ data_inici: '2026-12-07', data_fi: '2027-06-30' })), '');
  assert.match(cua.errorDeDates(filaEvent({ data_inici: '', data_fi: '2027-06-30' })), /data d’inici/);
  assert.match(cua.errorDeDates(filaEvent({ data_inici: '2026-12-07', data_fi: '' })), /data de fi/);
  assert.match(cua.errorDeDates(filaEvent({ data_inici: '2026-12-07', data_fi: '2026-12-01' })), /anterior/);
});

test('substitueixPublicat i treuPublicat: al seu lloc, llista nova, i peten si l’acte ha canviat', function () {
  var a = filaEvent({ titol: 'A' });
  var b = filaEvent({ titol: 'B' });
  var c = filaEvent({ titol: 'C' });
  var events = [a, b, c];
  var bCorregit = filaEvent({ titol: 'B corregit' });

  assert.deepEqual(cua.substitueixPublicat(events, b, bCorregit), [a, bCorregit, c]);
  assert.deepEqual(cua.treuPublicat(events, b), [a, c]);
  assert.deepEqual(events, [a, b, c]);

  var bCanviat = filaEvent({ titol: 'B', hora: '23:00' });
  assert.throws(function () { cua.substitueixPublicat(events, bCanviat, bCorregit); }, { message: cua.JA_NO_ES_PUBLICAT });
  assert.throws(function () { cua.treuPublicat(events, bCanviat); }, { message: cua.JA_NO_ES_PUBLICAT });
});

test('sumaMesos: suma mesos i, si el dia no existeix, es queda a l’últim del mes', function () {
  assert.equal(cua.sumaMesos('2026-12-07', 3), '2027-03-07');
  assert.equal(cua.sumaMesos('2026-11-30', 3), '2027-02-28');
  assert.equal(cua.sumaMesos('2027-11-30', 3), '2028-02-29');
  assert.equal(cua.sumaMesos('2026-10-31', 2), '2026-12-31');
});

test('avisDeFinal: avisa de 0 a 14 dies abans del final, i res fora d’aquí', function () {
  var avui = '2026-12-07';
  assert.equal(cua.avisDeFinal(filaEvent({ data_inici: '2026-11-01', data_fi: '2026-12-07' }), avui),
    'S’acaba avui. Si continua, allarga’n la data de fi.');
  assert.equal(cua.avisDeFinal(filaEvent({ data_inici: '2026-11-01', data_fi: '2026-12-08' }), avui),
    'S’acaba demà. Si continua, allarga’n la data de fi.');
  assert.match(cua.avisDeFinal(filaEvent({ data_inici: '2026-11-01', data_fi: '2026-12-21' }), avui),
    /^S’acaba d’aquí a 14 dies \(2026-12-21\)/);
  assert.equal(cua.avisDeFinal(filaEvent({ data_inici: '2026-11-01', data_fi: '2026-12-22' }), avui), '');
  assert.equal(cua.avisDeFinal(filaEvent({ data_inici: '', data_fi: '' }), avui), '');
  assert.equal(cua.diesFinsAlFinal(filaEvent({ data_inici: '', data_fi: '' }), avui), null);
});

test('datesAllargades: la fi més 3 mesos; si ha passat o no n’hi ha, avui més 3 mesos', function () {
  var avui = '2026-12-07';
  assert.deepEqual(cua.datesAllargades({ data_inici: '2026-10-01', data_fi: '2027-01-15' }, avui),
    { data_inici: '2026-10-01', data_fi: '2027-04-15' });
  assert.deepEqual(cua.datesAllargades({ data_inici: '2026-10-01', data_fi: '2026-11-30' }, avui),
    { data_inici: '2026-10-01', data_fi: '2027-03-07' });
  assert.deepEqual(cua.datesAllargades({ data_inici: '', data_fi: '' }, avui),
    { data_inici: '2026-12-07', data_fi: '2027-03-07' });
});

test('esRecurrentSenseDates: només amb periodicitat i alguna data que falta', function () {
  assert.equal(cua.esRecurrentSenseDates(filaEvent({ periodicitat: 'cada dissabte', data_inici: '', data_fi: '' })), true);
  assert.equal(cua.esRecurrentSenseDates(filaEvent({ periodicitat: 'cada dissabte', data_inici: '2026-12-01', data_fi: '' })), true);
  assert.equal(cua.esRecurrentSenseDates(filaEvent({ periodicitat: 'cada dissabte', data_inici: '2026-12-01', data_fi: '2027-03-01' })), false);
  assert.equal(cua.esRecurrentSenseDates(filaEvent({ periodicitat: '', data_inici: '', data_fi: '' })), false);
  assert.equal(cua.esRecurrentSenseDates({ data_inici: '', data_fi: '' }), false);
});
