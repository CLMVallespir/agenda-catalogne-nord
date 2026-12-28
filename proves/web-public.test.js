// ---------------------------------------------------------------------------
// XARXA DEL WEB PÚBLIC (index.html + els seus scripts)
//
// Fixa el comportament d'ara de la pàgina pública, carregada sencera dins de
// `vm` (`proves/web-public-pagina.js`) amb un avui fixat. Les funcions que no
// han canviat mai de forma es criden directament com a globals de la pàgina;
// els filtres es proven com els fa servir la gent, pitjant botons i triant
// dates, perquè la prova no depengui d'on viu el codi.
//
// L'última prova compara el DOM pintat amb `proves/dades/web-public-dom.txt`.
// Si falla en una refactorització, la refactorització ha canviat alguna cosa.
// Només es regenera (`node proves/regenera-dom-web-public.js`) en un
// encàrrec que canvia el que es veu a posta.
//
// Ús: node --test proves/web-public.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var pagina = require('./web-public-pagina.js');
var CARTELLS_RETIRATS = require('../cartells-retirats.js').CARTELLS_RETIRATS;

var pla = pagina.pla;


// --- Dades ------------------------------------------------------------------

// Un acte d'events.json amb els disset camps; `canvis` en sobreescriu alguns.
function acte(canvis) {
  var fila = {
    id: '2026-06-10-acte',
    titol: 'Acte',
    data_inici: '2026-06-10',
    data_fi: '2026-06-10',
    hora: '',
    lloc: '',
    municipi: '',
    comarca: 'Vallespir',
    categoria: 'Música',
    descripcio_ca: '',
    descripcio_fr: '',
    associacio: '',
    imatge_url: '',
    font_url: '',
    estat: 'publicat',
    data_entrada: '2026-05-01T10:00:00.000Z',
    periodicitat: ''
  };
  Object.keys(canvis || {}).forEach(function (nom) {
    fila[nom] = canvis[nom];
  });
  return fila;
}

// Una pàgina amb aquestes dades i avui 2026-06-01.
function paginaAmb(dades) {
  return pagina.carregaWebPublic({ avui: '2026-06-01', dades: dades });
}

// Un Date local a partir de 'AAAA-MM-DD'.
function data(text) {
  var parts = text.split('-');
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}


// Els títols de tota la llista per dies, després de desplegar-la sencera
// (D-15). El tall té les seves pròpies proves, al final.
function titolsDeTotaLaLlista(p) {
  pagina.mostraTotaLaLlista(p);
  return pagina.titolsPintats(p, 'llista-esdeveniments');
}


// --- preparaEsdeveniments ---------------------------------------------------

test('preparaEsdeveniments treu els que no tenen data d’inici i els passats', async function () {
  var p = await paginaAmb([]);
  var entrada = [
    acte({ titol: 'sense data', data_inici: '' }),
    acte({ titol: 'data malformada', data_inici: '10/06/2026' }),
    acte({ titol: 'ahir', data_inici: '2026-05-31', data_fi: '2026-05-31' }),
    acte({ titol: 'acaba avui', data_inici: '2026-05-20', data_fi: '2026-06-01' }),
    acte({ titol: 'passat sense data_fi', data_inici: '2026-05-31', data_fi: '' }),
    acte({ titol: 'avui sense data_fi', data_inici: '2026-06-01', data_fi: '' }),
    acte({ titol: 'futur', data_inici: '2026-07-01', data_fi: '2026-07-01' })
  ];
  var titols = pla(p.ctx.preparaEsdeveniments(entrada)).map(function (e) {
    return e.titol;
  });
  assert.deepEqual(titols, ['acaba avui', 'avui sense data_fi', 'futur']);
});

test('preparaEsdeveniments ordena per data i, a igualtat, per hora', async function () {
  var p = await paginaAmb([]);
  var entrada = [
    acte({ titol: 'C', data_inici: '2026-06-12', hora: '10:00' }),
    acte({ titol: 'B', data_inici: '2026-06-11', hora: '21:00' }),
    acte({ titol: 'A2', data_inici: '2026-06-11', hora: '09:30' }),
    acte({ titol: 'A1', data_inici: '2026-06-11', hora: '' })
  ];
  var titols = pla(p.ctx.preparaEsdeveniments(entrada)).map(function (e) {
    return e.titol;
  });
  assert.deepEqual(titols, ['A1', 'A2', 'B', 'C']);
});


// --- El filtre de dates (passaFiltreDates, a través de la pàgina) -----------

// Un acte del 10 al 12 de juny i un altre d'un sol dia sense data_fi, el 20.
var ACTES_DATES = [
  acte({ titol: 'Del 10 al 12', data_inici: '2026-06-10', data_fi: '2026-06-12' }),
  acte({ titol: 'El 20, sense fi', data_inici: '2026-06-20', data_fi: '' })
];

test('filtre de dates: les vores de l’interval toquen l’acte', async function () {
  var p = await paginaAmb(ACTES_DATES);
  var casos = [
    { des: '2026-06-12', fins: '', esperat: ['Del 10 al 12', 'El 20, sense fi'] },
    { des: '2026-06-13', fins: '', esperat: ['El 20, sense fi'] },
    { des: '', fins: '2026-06-10', esperat: ['Del 10 al 12'] },
    { des: '', fins: '2026-06-09', esperat: [] },
    { des: '2026-06-11', fins: '2026-06-11', esperat: ['Del 10 al 12'] },
    { des: '2026-06-20', fins: '2026-06-20', esperat: ['El 20, sense fi'] },
    { des: '2026-06-21', fins: '', esperat: [] }
  ];
  casos.forEach(function (cas) {
    pagina.triaDates(p, cas.des, cas.fins);
    assert.deepEqual(titolsDeTotaLaLlista(p), cas.esperat,
      'del «' + cas.des + '» al «' + cas.fins + '»');
  });
});

test('filtre de dates: camps buits no limiten, i el botó d’esborrar només surt amb una data', async function () {
  var p = await paginaAmb(ACTES_DATES);
  assert.equal(p.element('boto-esborra-dates').hidden, true);

  pagina.triaDates(p, '2026-06-13', '');
  assert.equal(p.element('boto-esborra-dates').hidden, false);

  pagina.triaDates(p, '', '');
  assert.equal(p.element('boto-esborra-dates').hidden, true);
  assert.deepEqual(titolsDeTotaLaLlista(p), ['Del 10 al 12', 'El 20, sense fi']);
});

test('filtre de dates: el botó Esborra buida els dos camps i torna la llista sencera', async function () {
  var p = await paginaAmb(ACTES_DATES);
  pagina.triaDates(p, '2026-06-13', '2026-06-14');
  assert.deepEqual(titolsDeTotaLaLlista(p), []);

  p.element('boto-esborra-dates').dispara('click');
  assert.equal(p.element('data-des').value, '');
  assert.equal(p.element('data-fins').value, '');
  assert.equal(p.element('boto-esborra-dates').hidden, true);
  assert.deepEqual(titolsDeTotaLaLlista(p), ['Del 10 al 12', 'El 20, sense fi']);
});

test('filtre de dates: un interval impossible (Del > al) no deixa passar res', async function () {
  var p = await paginaAmb(ACTES_DATES);
  pagina.triaDates(p, '2026-06-20', '2026-06-10');
  assert.deepEqual(titolsDeTotaLaLlista(p), []);
  assert.equal(p.element('missatge-estat').hidden, false);
  assert.equal(p.element('missatge-estat').textContent,
    'La segona data és anterior a la primera · La seconde date précède la première');
});


// --- esLlargaDurada ---------------------------------------------------------

test('esLlargaDurada: 5 dies no, 6 sí; sense data_fi o sense inici, no', async function () {
  var p = await paginaAmb([]);
  assert.equal(p.ctx.esLlargaDurada(acte({ data_inici: '2026-06-10', data_fi: '2026-06-15' })), false);
  assert.equal(p.ctx.esLlargaDurada(acte({ data_inici: '2026-06-10', data_fi: '2026-06-16' })), true);
  assert.equal(p.ctx.esLlargaDurada(acte({ data_inici: '2026-06-10', data_fi: '' })), false);
  assert.equal(p.ctx.esLlargaDurada(acte({ data_inici: '2026-06-10', data_fi: 'aviat' })), false);
  assert.equal(p.ctx.esLlargaDurada(acte({ data_inici: '', data_fi: '2026-06-30' })), false);
});

test('un acte de 5 dies va a la llista; un de 6, o recurrent, a la franja', async function () {
  var p = await paginaAmb([
    acte({ titol: 'Cinc dies', data_inici: '2026-06-10', data_fi: '2026-06-15' }),
    acte({ titol: 'Sis dies', data_inici: '2026-06-10', data_fi: '2026-06-16' }),
    acte({ titol: 'Cada dissabte', data_inici: '2026-06-20', data_fi: '2026-06-20', periodicitat: 'cada dissabte' })
  ]);
  assert.deepEqual(titolsDeTotaLaLlista(p), ['Cinc dies']);
  assert.deepEqual(pagina.titolsPintats(p, 'llista-llarga-durada'), ['Sis dies', 'Cada dissabte']);
  assert.equal(p.element('franja-llarga-durada').hidden, false);
});

test('la franja s’ordena pel que s’acaba abans', async function () {
  var p = await paginaAmb([
    acte({ titol: 'Fins a l’agost', data_inici: '2026-06-02', data_fi: '2026-08-31' }),
    acte({ titol: 'Fins al juliol', data_inici: '2026-06-05', data_fi: '2026-07-31' }),
    acte({ titol: 'Fins al juliol, comença abans', data_inici: '2026-06-03', data_fi: '2026-07-31' })
  ]);
  assert.deepEqual(pagina.titolsPintats(p, 'llista-llarga-durada'),
    ['Fins al juliol, comença abans', 'Fins al juliol', 'Fins a l’agost']);
});


// --- Etiquetes de dia i «Fins al» -------------------------------------------

test('etiquetaDiaCa i etiquetaDiaFr, amb «1er» en francès', async function () {
  var p = await paginaAmb([]);
  assert.equal(p.ctx.etiquetaDiaCa(data('2026-06-23')), '23 Juny, Dimarts');
  assert.equal(p.ctx.etiquetaDiaFr(data('2026-06-23')), '23 Juin, Mardi');
  assert.equal(p.ctx.etiquetaDiaCa(data('2026-08-01')), '1 Agost, Dissabte');
  assert.equal(p.ctx.etiquetaDiaFr(data('2026-08-01')), '1er Août, Samedi');
  assert.equal(p.ctx.etiquetaDiaCa(data('2026-12-06')), '6 Desembre, Diumenge');
  assert.equal(p.ctx.etiquetaDiaFr(data('2026-12-06')), '6 Décembre, Dimanche');
});

test('finsAl: a l’1, a l’11, al 20; d’abril, de maig; Jusqu’au', async function () {
  var p = await paginaAmb([]);
  assert.equal(p.ctx.finsAl('2026-04-01'), 'Fins a l’1 d’abril · Jusqu’au 1er avril');
  assert.equal(p.ctx.finsAl('2026-05-11'), 'Fins a l’11 de maig · Jusqu’au 11 mai');
  assert.equal(p.ctx.finsAl('2026-09-20'), 'Fins al 20 de setembre · Jusqu’au 20 septembre');
  assert.equal(p.ctx.finsAl('2026-10-02'), 'Fins al 2 d’octubre · Jusqu’au 2 octobre');
  assert.equal(p.ctx.finsAl('2026-08-31'), 'Fins al 31 d’agost · Jusqu’au 31 août');
  assert.equal(p.ctx.finsAl(''), '');
  assert.equal(p.ctx.finsAl('31/08/2026'), '');
});


// --- Els filtres combinats (esdevenimentsFiltrats, a través de la pàgina) ---

var ACTES_FILTRES = [
  acte({ titol: 'Música al Vallespir', comarca: 'Vallespir', categoria: 'Música', data_inici: '2026-06-10' }),
  acte({ titol: 'Teatre al Vallespir', comarca: 'Vallespir', categoria: 'Teatre', data_inici: '2026-06-11' }),
  acte({ titol: 'Música al Rosselló', comarca: 'Rosselló', categoria: 'Música', data_inici: '2026-06-12' }),
  acte({ titol: 'Música al Vallespir, juliol', comarca: 'Vallespir', categoria: 'Música', data_inici: '2026-07-10' }),
  acte({ titol: 'Sense comarca', comarca: '', categoria: '', data_inici: '2026-06-13' })
];

test('filtres: comarca, categoria i dates es combinen', async function () {
  var p = await paginaAmb(ACTES_FILTRES);
  assert.equal(titolsDeTotaLaLlista(p).length, 5);

  pagina.triaComarca(p, 'Vallespir');
  assert.deepEqual(titolsDeTotaLaLlista(p),
    ['Música al Vallespir', 'Teatre al Vallespir', 'Música al Vallespir, juliol']);

  pagina.triaCategoria(p, 'Música');
  assert.deepEqual(titolsDeTotaLaLlista(p),
    ['Música al Vallespir', 'Música al Vallespir, juliol']);

  pagina.triaDates(p, '2026-06-01', '2026-06-30');
  assert.deepEqual(titolsDeTotaLaLlista(p), ['Música al Vallespir']);

  pagina.triaComarca(p, '');
  assert.deepEqual(titolsDeTotaLaLlista(p),
    ['Música al Vallespir', 'Música al Rosselló']);

  pagina.triaCategoria(p, '');
  pagina.triaDates(p, '', '');
  assert.equal(titolsDeTotaLaLlista(p).length, 5);
});

test('filtres: el botó de comarca actiu és l’únic marcat', async function () {
  var p = await paginaAmb(ACTES_FILTRES);
  pagina.triaComarca(p, 'Capcir');
  var actius = p.document.querySelectorAll('.boto-comarca').filter(function (boto) {
    return boto.classList.contains('actiu');
  }).map(function (boto) {
    return boto.dataset.comarca;
  });
  assert.deepEqual(actius, ['Capcir']);
  assert.equal(p.element('missatge-estat').textContent,
    'Cap acte no coincideix amb els filtres · Aucun événement ne correspond aux filtres');
});


// --- pintaTot ---------------------------------------------------------------

test('pintaTot: un h2 per dia, les targetes a la llista i a la franja', async function () {
  var p = await pagina.carregaWebPublic({ avui: '2026-09-25' });
  pagina.mostraTotaLaLlista(p);
  pagina.mostraTotaLaFranja(p);
  assert.deepEqual(p.peticions, ['events.json']);
  assert.equal(pagina.cerca(p, 'llista-esdeveniments', 'h2', 'titol-dia').length, 23);
  assert.equal(pagina.cerca(p, 'llista-esdeveniments', 'article', 'esdeveniment').length, 194);
  assert.equal(pagina.cerca(p, 'llista-llarga-durada', 'article', 'fila-recurrent').length, 42);
  assert.equal(p.element('franja-llarga-durada').hidden, false);
  assert.equal(p.element('missatge-estat').hidden, true);
});

test('pintaTot: mode de prova, events-exemple.json', async function () {
  var p = await pagina.carregaWebPublic({ avui: '2026-06-01', cerca: '?prova=1' });
  pagina.mostraTotaLaLlista(p);
  assert.deepEqual(p.peticions, ['events-exemple.json']);
  assert.equal(pagina.cerca(p, 'llista-esdeveniments', 'h2', 'titol-dia').length, 8);
  assert.equal(pagina.cerca(p, 'llista-esdeveniments', 'article', 'esdeveniment').length, 8);
  assert.equal(pagina.cerca(p, 'llista-llarga-durada', 'article', 'fila-recurrent').length, 3);
});

test('pintaTot: sense dades, el missatge ho diu i la franja queda amagada', async function () {
  var p = await paginaAmb([]);
  assert.equal(p.element('missatge-estat').hidden, false);
  assert.equal(p.element('missatge-estat').textContent,
    'Encara no hi ha esdeveniments publicats. · Aucun événement publié pour le moment.');
  assert.equal(pagina.cerca(p, 'llista-esdeveniments', 'article', 'esdeveniment').length, 0);
  assert.equal(p.element('franja-llarga-durada').hidden, true);
});

test('pintaTot: si la càrrega falla, el missatge d’error bilingüe', async function () {
  var p = await pagina.carregaWebPublic({ avui: '2026-06-01', fallaCarrega: true });
  assert.equal(p.element('missatge-estat').hidden, false);
  assert.equal(p.element('missatge-estat').textContent,
    'No s’ha pogut carregar l’agenda. · Impossible de charger l’agenda.');
  assert.equal(p.errors.length, 1);
  assert.match(p.errors[0], /HTTP 500/);

  // Tocar un filtre no converteix la fallada en una agenda buida.
  pagina.triaComarca(p, 'Vallespir');
  assert.equal(p.element('missatge-estat').textContent,
    'No s’ha pogut carregar l’agenda. · Impossible de charger l’agenda.');
  assert.equal(p.element('recompte').hidden, true);
});

test('càrrega fallida: en tornar a la pestanya es torna a provar', async function () {
  var opcions = { avui: '2026-06-01', fallaCarrega: true, dades: ACTES_FILTRES };
  var p = await pagina.carregaWebPublic(opcions);

  opcions.fallaCarrega = false;
  await p.tornaALaPestanya('2026-06-01');
  assert.equal(p.peticions.length, 2);
  assert.equal(p.element('missatge-estat').hidden, true);
  assert.equal(p.element('recompte').hidden, false);
});

test('una pestanya oberta d’un dia per l’altre es torna a carregar; el mateix dia, no', async function () {
  var opcions = { avui: '2026-06-01', dades: [
    acte({ titol: 'El de l’1', data_inici: '2026-06-01', data_fi: '2026-06-01' }),
    acte({ titol: 'El del 2', data_inici: '2026-06-02', data_fi: '2026-06-02' })
  ] };
  var p = await pagina.carregaWebPublic(opcions);
  assert.deepEqual(diesPintats(p), ['d-2026-06-01', 'd-2026-06-02']);

  await p.tornaALaPestanya('2026-06-01');
  assert.equal(p.peticions.length, 1);

  // Sense connexió l'endemà: la llista d'abans es queda, sense el que ha passat.
  opcions.fallaCarrega = true;
  await p.tornaALaPestanya('2026-06-02');
  assert.equal(p.peticions.length, 2);
  assert.deepEqual(diesPintats(p), ['d-2026-06-02']);
  assert.equal(p.element('missatge-estat').hidden, true);

  // I quan torna, hi entra el que s'ha publicat mentrestant.
  opcions.fallaCarrega = false;
  opcions.dades = opcions.dades.concat([acte({ titol: 'El del 3', data_inici: '2026-06-03', data_fi: '2026-06-03' })]);
  await p.tornaALaPestanya('2026-06-02');
  assert.equal(p.peticions.length, 3);
  assert.deepEqual(diesPintats(p), ['d-2026-06-02', 'd-2026-06-03']);
});

test('filtrar des del mig de la llista torna als resultats; des de dalt no mou res', async function () {
  var p = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: ACTES_FILTRES });
  var llista = p.element('llista-esdeveniments');
  p.element('barra-filtres').rectangle = { top: 0, bottom: 90 };

  llista.rectangle = { top: 600, bottom: 2000 };
  pagina.triaComarca(p, 'Vallespir');
  assert.equal(llista.desplacat, undefined);

  llista.rectangle = { top: -1811, bottom: 40 };
  pagina.triaComarca(p, '');
  assert.equal(llista.desplacat, 1);

  // Sense cap coincidència, el que s'ha de veure és el missatge.
  p.element('missatge-estat').rectangle = { top: -300, bottom: -280 };
  pagina.triaDates(p, '2030-01-01', '2030-01-02');
  assert.equal(p.element('missatge-estat').desplacat, 2);
  assert.equal(llista.desplacat, 1);
});


// --- Filtres a l'adreça (ENC-009) ---------------------------------------------

// Carrega la pàgina amb ACTES_FILTRES i una cadena de cerca.
function paginaAmbCerca(cerca) {
  return pagina.carregaWebPublic({ avui: '2026-06-01', dades: ACTES_FILTRES, cerca: cerca });
}

// Les comarques dels botons marcats com a actius.
function comarquesActives(p) {
  return p.document.querySelectorAll('.boto-comarca').filter(function (boto) {
    return boto.classList.contains('actiu');
  }).map(function (boto) {
    return boto.dataset.comarca;
  });
}

test('adreça: /?comarca=Vallespir pinta el xip de Vallespir actiu i la llista filtrada', async function () {
  var p = await paginaAmbCerca('?comarca=Vallespir');
  assert.deepEqual(comarquesActives(p), ['Vallespir']);
  assert.deepEqual(titolsDeTotaLaLlista(p),
    ['Música al Vallespir', 'Teatre al Vallespir', 'Música al Vallespir, juliol']);
  assert.deepEqual(p.adreces, [], 'llegir l’adreça no la reescriu');
});

test('adreça: els quatre filtres arriben als controls i a la llista', async function () {
  var p = await paginaAmbCerca('?comarca=Vallespir&categoria=M%C3%BAsica&des=2026-06-01&fins=2026-06-30');
  assert.deepEqual(comarquesActives(p), ['Vallespir']);
  assert.equal(p.element('selector-categoria').value, 'Música');
  assert.equal(p.element('data-des').value, '2026-06-01');
  assert.equal(p.element('data-fins').value, '2026-06-30');
  assert.equal(p.element('boto-esborra-dates').hidden, false);
  assert.deepEqual(titolsDeTotaLaLlista(p), ['Música al Vallespir']);
});

test('adreça: un paràmetre dolent no buida la llista ni dona error', async function () {
  var p = await paginaAmbCerca('?comarca=Andorra&categoria=Opera&des=2026-13-99');
  assert.deepEqual(comarquesActives(p), ['']);
  assert.equal(p.element('selector-categoria').value, '');
  assert.equal(p.element('data-des').value, '');
  assert.equal(titolsDeTotaLaLlista(p).length, 5);
  assert.deepEqual(p.errors, []);
});

test('adreça: cada canvi de filtre s’hi escriu amb replaceState, i prova=1 es queda', async function () {
  var p = await paginaAmbCerca('?prova=1');
  pagina.triaComarca(p, 'Vallespir');
  assert.equal(p.cercaActual(), '?prova=1&comarca=Vallespir');
  pagina.triaCategoria(p, 'Música');
  assert.equal(p.cercaActual(), '?prova=1&comarca=Vallespir&categoria=M%C3%BAsica');
  pagina.triaDates(p, '2026-06-01', '2026-06-30');
  assert.equal(p.cercaActual(), '?prova=1&comarca=Vallespir&categoria=M%C3%BAsica&des=2026-06-01&fins=2026-06-30');
  p.element('boto-esborra-dates').dispara('click');
  pagina.triaComarca(p, '');
  pagina.triaCategoria(p, '');
  assert.equal(p.cercaActual(), '?prova=1');
  assert.equal(p.adreces[p.adreces.length - 1], '/?prova=1');
  assert.equal(p.adreces.length, 7);
});

test('adreça: sense cap filtre l’adreça queda neta', async function () {
  var p = await paginaAmbCerca('?comarca=Capcir');
  pagina.triaComarca(p, '');
  assert.equal(p.cercaActual(), '');
  assert.deepEqual(p.adreces, ['/']);
});

test('adreça: un canvi de filtre en treu el salt de dia, i cap altra marca', async function () {
  var p = await paginaAmbCerca('');
  p.ctx.window.location.hash = '#d-2026-06-10';
  pagina.triaComarca(p, 'Vallespir');
  assert.equal(p.adreces[0], '/?comarca=Vallespir');
  p.ctx.window.location.hash = '#mapa';
  pagina.triaComarca(p, '');
  assert.equal(p.adreces[1], '/#mapa');
});

test('adreça: el botó enrere torna a posar els filtres de l’adreça; amb els mateixos, no repinta', async function () {
  var p = await paginaAmbCerca('?comarca=Vallespir');
  var sencera = titolsDeTotaLaLlista(p);
  function enrere(cerca) {
    p.ctx.window.location.search = cerca;
    p.ctx.window.escoltes.popstate.forEach(function (funcio) { funcio(); });
  }
  var targeta = p.element('llista-esdeveniments').fills[0];
  enrere('?comarca=Vallespir');
  assert.equal(p.element('llista-esdeveniments').fills[0], targeta);

  enrere('?categoria=M%C3%BAsica');
  assert.deepEqual(comarquesActives(p), ['']);
  assert.equal(p.element('selector-categoria').value, 'Música');
  assert.notDeepEqual(titolsDeTotaLaLlista(p), sencera);
  assert.deepEqual(p.adreces, []);
});

test('dates: tocar un altre filtre no reescriu un camp de data que ja diu el mateix', async function () {
  var p = await paginaAmbCerca('');
  var camp = p.element('data-des');
  var escriptures = 0;
  Object.defineProperty(camp, 'value', {
    get: function () { return ''; }, // una data a mig teclejar val ''
    set: function () { escriptures++; }
  });
  pagina.triaComarca(p, 'Vallespir');
  assert.equal(escriptures, 0);
  p.element('boto-esborra-filtres').dispara('click');
  assert.equal(escriptures, 1);
});


// --- La llista per dies, el recompte i «Esborra els filtres» (ENC-010) -------

test('llista: una section per dia amb id d-AAAA-MM-DD, i les targetes a dins', async function () {
  var p = await paginaAmb(ACTES_FILTRES);
  pagina.mostraTotaLaLlista(p);
  var seccions = pagina.cerca(p, 'llista-esdeveniments', 'section', 'dia');
  assert.deepEqual(seccions.map(function (s) { return s.id; }),
    ['d-2026-06-10', 'd-2026-06-11', 'd-2026-06-12', 'd-2026-06-13', 'd-2026-07-10']);
  seccions.forEach(function (seccio) {
    assert.equal(seccio.fills[0].etiqueta, 'h2');
    assert.equal(seccio.fills.length, 2);
    assert.equal(seccio.fills[1].etiqueta, 'article');
  });
});

test('llista: «Avui» i «Demà» davant de la data a la capçalera', async function () {
  var p = await paginaAmb([
    acte({ titol: 'avui', data_inici: '2026-06-01', data_fi: '2026-06-01' }),
    acte({ titol: 'demà', data_inici: '2026-06-02', data_fi: '2026-06-02' }),
    acte({ titol: 'després', data_inici: '2026-06-03', data_fi: '2026-06-03' })
  ]);
  var titols = pagina.cerca(p, 'llista-esdeveniments', 'h2', 'titol-dia').map(function (h2) {
    return h2.textContent;
  });
  assert.deepEqual(titols, [
    'Avui, 1 Juny, Dilluns· Aujourd’hui, 1er Juin, Lundi',
    'Demà, 2 Juny, Dimarts· Demain, 2 Juin, Mardi',
    '3 Juny, Dimecres· 3 Juin, Mercredi'
  ]);
});

test('llista: cada targeta de la llista porta la data completa per a lectors de pantalla', async function () {
  var p = await paginaAmb(ACTES_FILTRES);
  pagina.mostraTotaLaLlista(p);
  var amagades = pagina.cerca(p, 'llista-esdeveniments', 'p', 'visualment-amagat');
  assert.equal(amagades.length, 5);
  assert.equal(amagades[0].textContent, 'Dimecres 10 de juny de 2026 · Mercredi 10 juin 2026');
});

test('recompte: llista + franja, i «de N» amb filtres', async function () {
  var p = await paginaAmb(ACTES_FILTRES.concat([
    acte({ titol: 'Exposició llarga', comarca: 'Vallespir', data_inici: '2026-06-01', data_fi: '2026-08-01' })
  ]));
  var recompte = p.element('recompte');
  assert.equal(recompte.hidden, false);
  assert.equal(recompte.atributs['aria-live'], undefined, 'aria-live ve de l’HTML');
  assert.equal(recompte.textContent, '6 actes · 6 événements');
  pagina.triaComarca(p, 'Vallespir');
  assert.equal(recompte.textContent, '4 de 6 actes · 4 sur 6 événements');
  pagina.triaComarca(p, 'Capcir');
  assert.equal(recompte.textContent, '0 de 6 actes · 0 sur 6 événements');
});

test('recompte: amagat sense dades i quan la càrrega falla', async function () {
  var buida = await paginaAmb([]);
  assert.equal(buida.element('recompte').hidden, true);
  var fallada = await pagina.carregaWebPublic({ avui: '2026-06-01', fallaCarrega: true });
  assert.equal(fallada.element('recompte').hidden, true);
});

test('cap coincidència: el botó «Esborra els filtres» surt i ho treu tot', async function () {
  var p = await paginaAmbCerca('?comarca=Capcir&categoria=M%C3%BAsica&des=2026-06-01&fins=2026-06-30');
  var boto = p.element('boto-esborra-filtres');
  assert.equal(boto.hidden, false);
  boto.dispara('click');
  assert.equal(boto.hidden, true);
  assert.equal(p.cercaActual(), '');
  assert.deepEqual(comarquesActives(p), ['']);
  assert.equal(p.element('selector-categoria').value, '');
  assert.equal(p.element('data-des').value, '');
  assert.equal(p.element('boto-esborra-dates').hidden, true);
  assert.equal(titolsDeTotaLaLlista(p).length, 5);
});

test('barra enganxada: l’alçada de la barra va a --sticky-top', async function () {
  var p = await paginaAmb([]);
  assert.equal(p.document.documentElement.propietatsCss['--sticky-top'], '0px');
  p.element('barra-filtres').offsetHeight = 97;
  p.ctx.window.escoltes.resize.forEach(function (funcio) { funcio(); });
  assert.equal(p.document.documentElement.propietatsCss['--sticky-top'], '97px');
});


// --- Dreceres, comptadors i xips de filtres actius (ENC-011) ----------------

// El botó de drecera que porta aquest nom.
function botoDrecera(p, nom) {
  return p.document.querySelectorAll('.boto-drecera').filter(function (b) {
    return b.dataset.drecera === nom;
  })[0];
}

test('dreceres: «Avui» omple les dues dates, l’adreça les porta i es marca premuda', async function () {
  var p = await paginaAmb([
    acte({ titol: 'avui', data_inici: '2026-06-01', data_fi: '2026-06-01' }),
    acte({ titol: 'demà', data_inici: '2026-06-02', data_fi: '2026-06-02' })
  ]);
  botoDrecera(p, 'avui').dispara('click');
  assert.equal(p.element('data-des').value, '2026-06-01');
  assert.equal(p.element('data-fins').value, '2026-06-01');
  assert.equal(p.cercaActual(), '?des=2026-06-01&fins=2026-06-01');
  assert.equal(botoDrecera(p, 'avui').getAttribute('aria-pressed'), 'true');
  assert.equal(botoDrecera(p, 'dema').getAttribute('aria-pressed'), 'false');
  assert.deepEqual(titolsDeTotaLaLlista(p), ['avui']);
  botoDrecera(p, 'avui').dispara('click');
  assert.equal(p.cercaActual(), '', 'tornar-hi a pitjar treu les dates');
  assert.equal(botoDrecera(p, 'avui').getAttribute('aria-pressed'), 'false');
});

test('dreceres: una adreça amb l’interval del cap de setmana la marca activa', async function () {
  // l'1 de juny de 2026 és dilluns: el cap de setmana és el 6 i el 7
  var p = await paginaAmbCerca('?des=2026-06-06&fins=2026-06-07');
  assert.equal(botoDrecera(p, 'cap-de-setmana').getAttribute('aria-pressed'), 'true');
  assert.equal(botoDrecera(p, 'setmana').getAttribute('aria-pressed'), 'false');
});

test('comptadors: cada xip i cada opció compten amb els altres filtres; 0 es mostra apagat', async function () {
  var p = await paginaAmb(ACTES_FILTRES);
  function comptadorDe(nom) {
    var boto = p.document.querySelectorAll('.boto-comarca').filter(function (b) {
      return b.dataset.comarca === nom;
    })[0];
    return { text: boto.querySelector('.comptador-faceta').textContent, apagat: boto.classList.contains('sense-actes') };
  }
  assert.deepEqual(comptadorDe(''), { text: ' 5', apagat: false });
  assert.deepEqual(comptadorDe('Vallespir'), { text: ' 3', apagat: false });
  assert.deepEqual(comptadorDe('Capcir'), { text: ' 0', apagat: true });

  pagina.triaCategoria(p, 'Música');
  assert.deepEqual(comptadorDe('Vallespir'), { text: ' 2', apagat: false });
  assert.deepEqual(comptadorDe('Rosselló'), { text: ' 1', apagat: false });

  pagina.triaComarca(p, 'Rosselló');
  var opcions = p.element('selector-categoria').options;
  var musica = opcions.filter(function (o) { return o.value === 'Música'; })[0];
  var teatre = opcions.filter(function (o) { return o.value === 'Teatre'; })[0];
  assert.equal(opcions[0].textContent, 'Totes les categories · Toutes les catégories (1)');
  assert.equal(musica.textContent, 'Música · Musique (1)');
  assert.equal(teatre.textContent, 'Teatre · Théâtre (0)');
  assert.equal(teatre.classList.contains('sense-actes'), true);
  assert.equal(opcions.length, 14, 'cap opció no s’amaga');
});

test('aria-pressed als xips de comarca', async function () {
  var p = await paginaAmbCerca('?comarca=Conflent');
  var premuts = p.document.querySelectorAll('.boto-comarca').filter(function (b) {
    return b.getAttribute('aria-pressed') === 'true';
  }).map(function (b) { return b.dataset.comarca; });
  assert.deepEqual(premuts, ['Conflent']);
  pagina.triaComarca(p, '');
  assert.equal(p.document.querySelectorAll('.boto-comarca')[0].getAttribute('aria-pressed'), 'true');
});

test('filtres actius: un xip per filtre, cadascun es treu d’un toc, i «Esborra-ho tot»', async function () {
  var p = await paginaAmbCerca('?comarca=Vallespir&categoria=M%C3%BAsica&des=2026-06-06&fins=2026-06-07');
  var bloc = p.element('filtres-actius');
  assert.equal(bloc.hidden, false);
  var xips = pagina.cerca(p, 'filtres-actius', 'button', 'xip-actiu');
  assert.deepEqual(xips.map(function (x) { return x.textContent; }),
    ['Vallespir×', 'Música · Musique×', 'Cap de setmana · Week-end×']);

  xips[1].dispara('click');
  assert.equal(p.cercaActual(), '?comarca=Vallespir&des=2026-06-06&fins=2026-06-07');
  assert.equal(p.element('selector-categoria').value, '');
  assert.equal(pagina.cerca(p, 'filtres-actius', 'button', 'xip-actiu').length, 2);

  pagina.cerca(p, 'filtres-actius', 'button', 'xip-actiu')[1].dispara('click');
  assert.equal(p.cercaActual(), '?comarca=Vallespir');
  assert.equal(p.element('data-des').value, '');

  pagina.cerca(p, 'filtres-actius', 'button', 'boto-esborra-tot')[0].dispara('click');
  assert.equal(p.cercaActual(), '');
  assert.equal(bloc.hidden, true);
});

test('filtres actius: un interval que no és cap drecera es diu amb les dates', async function () {
  var p = await paginaAmbCerca('?des=2026-06-10');
  var xips = pagina.cerca(p, 'filtres-actius', 'button', 'xip-actiu');
  assert.deepEqual(xips.map(function (x) { return x.textContent; }), ['A partir del 10 de juny · À partir du 10 juin×']);
});


// --- El full de filtres del mòbil (ENC-012) ---------------------------------

test('full: el botó diu quants filtres hi ha actius', async function () {
  var p = await paginaAmbCerca('?comarca=Vallespir&des=2026-06-06&fins=2026-06-07');
  assert.equal(p.element('boto-obre-filtres').textContent, 'Filtres · Filtres (2)');
  pagina.triaComarca(p, '');
  assert.equal(p.element('boto-obre-filtres').textContent, 'Filtres · Filtres (1)');
  p.element('boto-esborra-dates').dispara('click');
  assert.equal(p.element('boto-obre-filtres').textContent, 'Filtres · Filtres');
});

test('full: obrir-lo hi mou els controls (el mateix node) i tancar-lo els torna i retorna el focus', async function () {
  var p = await paginaAmb(ACTES_FILTRES);
  var controls = p.element('controls-filtres');
  var full = p.element('full-filtres');
  assert.equal(controls.pare, null, 'abans d’obrir, els controls són a la barra de l’HTML');

  p.element('boto-obre-filtres').dispara('click');
  assert.equal(full.open, true);
  assert.equal(controls.pare, p.element('cos-full-filtres'));

  // dins del full, els controls funcionen com sempre
  pagina.triaComarca(p, 'Vallespir');
  assert.equal(p.element('boto-mostra-actes').textContent, 'Mostra 3 actes · Voir 3 événements');
  assert.equal(p.element('recompte-barra').textContent, '3 de 5 actes · 3 sur 5 événements');

  var focusAbans = p.element('boto-obre-filtres').enfocat;
  p.element('boto-mostra-actes').dispara('click');
  assert.equal(full.open, false);
  assert.equal(controls.pare, p.element('barra-filtres'));
  assert.equal(p.element('boto-obre-filtres').enfocat, focusAbans + 1);
});

test('full: la creu i Esc (close) el tanquen; «Esborra-ho tot» ho treu tot', async function () {
  var p = await paginaAmbCerca('?comarca=Vallespir&categoria=M%C3%BAsica');
  var full = p.element('full-filtres');
  p.element('boto-obre-filtres').dispara('click');
  p.element('boto-esborra-full').dispara('click');
  assert.equal(p.cercaActual(), '');
  assert.equal(p.element('boto-mostra-actes').textContent, 'Mostra 5 actes · Voir 5 événements');
  p.element('boto-tanca-filtres').dispara('click');
  assert.equal(full.open, false);

  p.element('boto-obre-filtres').dispara('click');
  full.close(); // el que fa el navegador amb Esc
  assert.equal(p.element('controls-filtres').pare, p.element('barra-filtres'));
});


// --- El tall de la llista: una setmana i «Mostra més actes» (D-15) -----------

// Un acte puntual cada dia, de l'1 al 20 de juny (avui és l'1), més una
// exposició llarga que va a la franja.
function actesDeTresSetmanes() {
  var llista = [];
  for (var d = 1; d <= 20; d++) {
    var dia = '2026-06-' + String(d).padStart(2, '0');
    llista.push(acte({ titol: 'Dia ' + d, data_inici: dia, data_fi: dia, comarca: d % 2 === 0 ? 'Capcir' : 'Vallespir' }));
  }
  llista.push(acte({ titol: 'Exposició llarga', data_inici: '2026-05-01', data_fi: '2026-08-01' }));
  return llista;
}

// Els id de les seccions de dia pintades.
function diesPintats(p) {
  return pagina.cerca(p, 'llista-esdeveniments', 'section', 'dia').map(function (s) {
    return s.id;
  });
}

test('tall: d’entrada surt una setmana, i el botó diu quants actes queden', async function () {
  var p = await paginaAmb(actesDeTresSetmanes());
  assert.equal(diesPintats(p).length, 7);
  assert.equal(diesPintats(p)[6], 'd-2026-06-07');
  var boto = p.element('boto-mes-actes');
  assert.equal(boto.hidden, false);
  assert.equal(boto.textContent, 'Mostra més actes (13)Voir plus d’événements (13)');
  assert.equal(p.element('recompte').textContent, '21 actes · 21 événements', 'el recompte no canvia');
  assert.equal(pagina.cerca(p, 'llista-llarga-durada', 'article', 'fila-recurrent').length, 1, 'la franja no es talla');
});

test('tall: «Mostra més actes» afegeix la setmana següent i hi porta el focus', async function () {
  var p = await paginaAmb(actesDeTresSetmanes());
  var boto = p.element('boto-mes-actes');
  boto.dispara('click');
  assert.equal(diesPintats(p).length, 14);
  var seccio = p.element('d-2026-06-08');
  var titol = seccio.fills[0];
  assert.equal(titol.enfocat, 1);
  assert.equal(titol.atributs.tabindex, '-1');
  var targetes = pagina.cerca(p, 'llista-esdeveniments', 'article', 'esdeveniment');
  assert.equal(targetes[7].classList.contains('gir-dreta'), true, 'la inclinació continua alternant');
  assert.equal(boto.textContent, 'Mostra més actes (6)Voir plus d’événements (6)');
  boto.dispara('click');
  assert.equal(diesPintats(p).length, 20);
  assert.equal(boto.hidden, true);
});

test('tall: amb un interval de dates no es talla res', async function () {
  var p = await paginaAmbCerca('?des=2026-06-01');
  assert.equal(p.element('boto-mes-actes').hidden, true);
  var q = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: actesDeTresSetmanes(), cerca: '?des=2026-06-01' });
  assert.equal(diesPintats(q).length, 20);
  assert.equal(q.element('boto-mes-actes').hidden, true);
});

test('tall: un canvi de filtre torna a començar per la primera setmana', async function () {
  var p = await paginaAmb(actesDeTresSetmanes());
  p.element('boto-mes-actes').dispara('click');
  pagina.triaComarca(p, 'Capcir');
  // El primer acte de Capcir és el 2: la setmana va del 2 al 8.
  assert.deepEqual(diesPintats(p), ['d-2026-06-02', 'd-2026-06-04', 'd-2026-06-06', 'd-2026-06-08']);
  assert.equal(p.element('boto-mes-actes').textContent, 'Mostra més actes (6)Voir plus d’événements (6)');
  pagina.triaDates(p, '2026-06-01', '2026-06-30');
  assert.equal(diesPintats(p).length, 10);
  assert.equal(p.element('boto-mes-actes').hidden, true);
  pagina.triaDates(p, '', '');
  assert.equal(diesPintats(p).length, 4);
});

test('tall: una adreça amb un dia amagat (#d-…) obre la llista fins a aquell dia', async function () {
  var p = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: actesDeTresSetmanes(), marca: '#d-2026-06-16' });
  assert.equal(diesPintats(p)[diesPintats(p).length - 1], 'd-2026-06-16');
  assert.equal(p.element('boto-mes-actes').textContent, 'Mostra més actes (4)Voir plus d’événements (4)');
  assert.equal(p.element('d-2026-06-16').desplacat, 1);
});

test('adreça amb un dia: hi porta la pàgina, també si ja sortia d’entrada; un dia sense actes no mou res', async function () {
  var p = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: actesDeTresSetmanes(), marca: '#d-2026-06-02' });
  assert.equal(p.element('d-2026-06-02').desplacat, 1);

  // Un canvi de filtre ja no hi torna.
  pagina.triaComarca(p, '');
  assert.equal(p.element('d-2026-06-02').desplacat, undefined);

  await pagina.carregaWebPublic({ avui: '2026-06-01', dades: actesDeTresSetmanes(), marca: '#d-2026-08-30' });
});

test('tall: saltar a un dia amagat (hashchange, tria de la setmana) el desplega', async function () {
  var p = await paginaAmb(actesDeTresSetmanes());
  p.ctx.window.location.hash = '#d-2026-06-10';
  p.ctx.window.escoltes.hashchange.forEach(function (funcio) { funcio(); });
  assert.equal(diesPintats(p).length, 10);
  assert.equal(p.element('d-2026-06-10').desplacat, 1);

  p.ctx.desplegaActeDeLaLlista(actesDeTresSetmanes()[14]); // el 15 de juny
  assert.equal(diesPintats(p).length, 15);
});


// --- La franja, al davant de la llista i plegada a tres targetes -------------

// Cinc exposicions llargues, que s'acaben un dia diferent de juliol.
function cincExposicions() {
  var llista = [];
  for (var d = 5; d >= 1; d--) {
    llista.push(acte({ titol: 'Fins al ' + d, data_inici: '2026-05-01', data_fi: '2026-07-0' + d }));
  }
  return llista;
}

test('franja: d’entrada, en files compactes, les tres que s’acaben abans, i el botó amb el total', async function () {
  var p = await paginaAmb(cincExposicions());
  assert.deepEqual(pagina.titolsPintats(p, 'llista-llarga-durada'), ['Fins al 1', 'Fins al 2', 'Fins al 3']);
  var boto = p.element('boto-mes-franja');
  assert.equal(boto.hidden, false);
  assert.equal(boto.textContent, 'Veure-les totes (5) · Les voir toutes (5)');
  var files = pagina.cerca(p, 'llista-llarga-durada', 'article', 'fila-recurrent');
  assert.equal(files.length, 3);
  assert.equal(pagina.cerca(p, 'llista-llarga-durada', 'div', 'imatge-esdeveniment').length, 0, 'cap cartell gran');
  assert.equal(files[0].fills[1].etiqueta, 'details', 'es desplega sense JS');
  var meta = pagina.cerca(p, 'llista-llarga-durada', 'p', 'meta-compacta');
  assert.equal(meta[0].textContent, 'Fins a l’1 de juliol · Jusqu’au 1er juillet');
});

test('franja: el botó hi posa la resta, hi porta el focus, i la torna a plegar', async function () {
  var p = await paginaAmb(cincExposicions());
  p.element('boto-mes-franja').dispara('click');
  assert.deepEqual(pagina.titolsPintats(p, 'llista-llarga-durada'),
    ['Fins al 1', 'Fins al 2', 'Fins al 3', 'Fins al 4', 'Fins al 5']);
  assert.equal(p.element('boto-mes-franja').textContent, 'Mostra’n menys · En voir moins');
  var targetes = pagina.cerca(p, 'llista-llarga-durada', 'article', 'fila-recurrent');
  assert.equal(targetes[3].enfocat, 1);
  p.element('boto-mes-franja').dispara('click');
  assert.equal(pagina.titolsPintats(p, 'llista-llarga-durada').length, 3);
  assert.equal(p.element('boto-mes-franja').textContent, 'Veure-les totes (5) · Les voir toutes (5)');
});

test('franja: amb tres o menys no hi ha botó, i un filtre la torna a plegar', async function () {
  var p = await paginaAmb(cincExposicions().slice(0, 3));
  assert.equal(p.element('boto-mes-franja').hidden, true);
  var q = await paginaAmb(cincExposicions());
  q.element('boto-mes-franja').dispara('click');
  pagina.triaComarca(q, 'Vallespir');
  assert.equal(pagina.titolsPintats(q, 'llista-llarga-durada').length, 3);
  assert.equal(q.element('boto-mes-franja').hidden, false);
});


test('franja: cada fila porta una miniatura que obre el cartell; sense cartell, la icona', async function () {
  var p = await paginaAmb([
    acte({ titol: 'Amb cartell', data_inici: '2026-05-01', data_fi: '2026-07-01', origen: 'entitat', imatge_url: 'https://res.cloudinary.com/clm-agenda/image/upload/a.webp' }),
    acte({ titol: 'Sense cartell', data_inici: '2026-05-01', data_fi: '2026-07-02', categoria: 'Exposició' })
  ]);
  var minis = pagina.cerca(p, 'llista-llarga-durada', 'div', 'mini-cartell');
  assert.equal(minis.length, 2);
  var boto = minis[0].fills[0];
  assert.equal(boto.fills[0].src, 'https://res.cloudinary.com/clm-agenda/image/upload/c_lfill,h_300,w_300/a.webp');
  assert.equal(boto.classList.contains('obre-cartell'), true);
  boto.dispara('click');
  assert.equal(p.element('visor-cartell').hidden, false);
  assert.equal(p.element('visor-imatge').src, 'https://res.cloudinary.com/clm-agenda/image/upload/a.webp');
  assert.equal(p.element('visor-credit').textContent, '');
  assert.equal(minis[1].classList.contains('sense-imatge'), true);
});


// --- Els crèdits dels cartells (D-30) ---------------------------------------

var ADRECA_CARTELL = 'https://res.cloudinary.com/clm-agenda/image/upload/v1/';

// Tres actes de llista i un de franja: amb crèdit, sense, d'una entitat, i el
// de la franja amb crèdit.
var ACTES_CREDITS = [
  acte({ titol: 'Amb crèdit', data_inici: '2026-06-02', data_fi: '2026-06-02', imatge_url: ADRECA_CARTELL + 'musee_abc123.webp' }),
  acte({ titol: 'Sense crèdit', data_inici: '2026-06-03', data_fi: '2026-06-03', comarca: 'Conflent', imatge_url: ADRECA_CARTELL + 'desconegut_abc123.webp' }),
  acte({ titol: 'D’una entitat', data_inici: '2026-06-04', data_fi: '2026-06-04', comarca: 'Capcir', imatge_url: ADRECA_CARTELL + 'entitat_abc123.webp' }),
  acte({ titol: 'Exposició amb crèdit', data_inici: '2026-05-01', data_fi: '2026-07-01', imatge_url: ADRECA_CARTELL + 'musee_abc123.webp' })
];
var CREDITS = [
  { cartell: 'entitat_abc123', origen: 'entitat', credit: '', actualitzat: '' },
  { cartell: 'musee_abc123', origen: 'datatourisme', credit: 'Vila de Prova', actualitzat: '2026-09-17' }
];

// El text de cada línia de crèdit pintada en un contenidor.
function creditsPintats(p, id, etiqueta) {
  return pagina.cerca(p, id, etiqueta, 'credit-cartell').map(function (element) {
    return element.textContent;
  });
}

test('crèdits: la foto amb autor surt amb el crèdit; la que no en té, amb la icona (D-30)', async function () {
  var p = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: ACTES_CREDITS, credits: CREDITS });
  assert.deepEqual(pagina.titolsPintats(p, 'llista-esdeveniments'), ['Amb crèdit', 'Sense crèdit', 'D’una entitat']);
  var marcs = pagina.cerca(p, 'llista-esdeveniments', 'div', 'imatge-esdeveniment');
  assert.deepEqual(pla(marcs.map(function (marc) {
    return marc.classList.contains('sense-imatge');
  })), [false, true, false]);
  assert.deepEqual(pla(creditsPintats(p, 'llista-esdeveniments', 'p')), ['Foto · Photo © Vila de Prova']);
  assert.deepEqual(pla(creditsPintats(p, 'llista-llarga-durada', 'p')), ['Foto · Photo © Vila de Prova']);
});

test('crèdits: el visor diu l\'autor, la font, la llicència i la data (D-30)', async function () {
  var p = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: ACTES_CREDITS, credits: CREDITS });
  var botons = pagina.cerca(p, 'llista-esdeveniments', 'button', 'obre-cartell');
  botons[0].dispara('click');
  assert.equal(p.element('visor-credit').textContent, 'Foto · Photo © Vila de Prova');
  assert.equal(p.element('visor-font').textContent,
    'Font · Source : Pyrénées-Orientales Tourisme, DATAtourisme (Licence Ouverte 2.0), 17/09/2026');
  botons[1].dispara('click');
  assert.equal(p.element('visor-credit').textContent, '');
  assert.equal(p.element('visor-font').textContent, '');
});

test('crèdits: la tria té els mateixos actes, amb la icona al que no en té (D-30)', async function () {
  var p = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: ACTES_CREDITS, credits: CREDITS });
  assert.equal(pagina.cerca(p, 'llista-seleccio', 'a', 'targeta-seleccio').length, 3);
  assert.equal(pagina.cerca(p, 'llista-seleccio', 'img', 'cartell-seleccio').length, 2);
  assert.equal(pagina.cerca(p, 'llista-seleccio', 'span', 'icona-categoria').length, 1);
  assert.deepEqual(pla(creditsPintats(p, 'llista-seleccio', 'span')), ['© Vila de Prova']);
});

test('crèdits: si el fitxer no arriba, l\'agenda surt sense cap foto que en depengui (D-30)', async function () {
  var p = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: ACTES_CREDITS, fallaCredits: true });
  assert.equal(pagina.titolsPintats(p, 'llista-esdeveniments').length, 3);
  assert.equal(pagina.cerca(p, 'llista-esdeveniments', 'button', 'obre-cartell').length, 0);
  assert.match(p.errors[0], /crèdits/);
});


// Si un dia la llista és buida, no hi ha res per provar.
test('un cartell retirat no surt: hi ha la icona, i l\'acte continua a la llista (D-29)', { skip: CARTELLS_RETIRATS.length === 0 }, async function () {
  var p = await paginaAmb([
    acte({ titol: 'Cartell retirat', data_inici: '2026-05-01', data_fi: '2026-07-01', categoria: 'Exposició', imatge_url: 'https://res.cloudinary.com/clm-agenda/image/upload/v1/' + CARTELLS_RETIRATS[0] + '.webp' })
  ]);
  var minis = pagina.cerca(p, 'llista-llarga-durada', 'div', 'mini-cartell');
  assert.equal(minis.length, 1);
  assert.equal(minis[0].classList.contains('sense-imatge'), true);
});


// --- El mapa (D-18, ENC-017) ------------------------------------------------

// Actes en quatre pobles (un amb la grafia francesa) i un sense poble conegut.
var ACTES_MAPA = [
  acte({ titol: 'Ceret 1', municipi: 'Ceret', data_inici: '2026-06-10', data_fi: '2026-06-10' }),
  acte({ titol: 'Ceret 2', municipi: 'Céret', data_inici: '2026-06-11', data_fi: '2026-06-11' }),
  acte({ titol: 'Ceret 3', municipi: 'Ceret', data_inici: '2026-06-12', data_fi: '2026-06-12', categoria: 'Teatre' }),
  acte({ titol: 'Perpinyà 1', municipi: 'Perpinyà', comarca: 'Rosselló', data_inici: '2026-06-10', data_fi: '2026-06-10' }),
  acte({ titol: 'Perpinyà 2', municipi: 'Perpignan', comarca: 'Rosselló', data_inici: '2026-06-13', data_fi: '2026-06-13' }),
  acte({ titol: 'Prada 1', municipi: 'Prada', comarca: 'Conflent', data_inici: '2026-06-14', data_fi: '2026-06-14' }),
  acte({ titol: 'Enlloc', municipi: 'Poble inventat', data_inici: '2026-06-15', data_fi: '2026-06-15' })
];

// Els pobles del dibuix, com a «nom nombre» (i [triat]), de més a menys
// actes (i per nom si empaten). El dibuix els pinta dins la zona de la seva comarca (D-18, zoom),
// i dins de cada zona, de més a menys.
function poblesDelMapa(p) {
  var svg = p.element('mapa-dibuix').innerHTML;
  var cerca = /<g class="mapa-poble[^"]*" data-municipi="([^"]*)" data-nombre="(\d+)"[^>]*aria-pressed="(true|false)"/g;
  var pobles = [];
  var trobat;
  while ((trobat = cerca.exec(svg)) !== null) {
    var text = trobat[1] + ' ' + trobat[2];
    if (trobat[3] === 'true') {
      text = text + ' [triat]';
    }
    pobles.push({ text: text, nombre: Number(trobat[2]) });
  }
  pobles.sort(function (a, b) {
    if (b.nombre !== a.nombre) {
      return b.nombre - a.nombre;
    }
    return a.text.localeCompare(b.text, 'ca');
  });
  return pobles.map(function (poble) {
    return poble.text;
  });
}

// Les comarques del dibuix que surten triades (invertides).
function comarquesTriadesDelMapa(p) {
  var svg = p.element('mapa-dibuix').innerHTML;
  var cerca = /<g class="mapa-comarca triada" data-comarca="([^"]*)"/g;
  var noms = [];
  var trobat;
  while ((trobat = cerca.exec(svg)) !== null) {
    noms.push(trobat[1]);
  }
  return noms;
}

test('mapa: plegat d’entrada en mòbil, un cercle per poble de més a menys actes, i la nota dels sense poble', async function () {
  var p = await paginaAmb(ACTES_MAPA);
  assert.equal(p.element('mapa').hidden, false);
  assert.equal(p.element('mapa').open, false);
  assert.deepEqual(poblesDelMapa(p), ['Ceret 3', 'Perpinyà 2', 'Prada 1']);
  assert.equal((p.element('mapa-dibuix').innerHTML.match(/class="mapa-comarca/g) || []).length, 5);
  assert.equal(p.element('mapa-nombre-pobles').textContent, '(3 pobles · 3 communes)');
  assert.equal(p.element('mapa-sense-lloc').hidden, false);
  assert.equal(p.element('mapa-sense-lloc').textContent,
    '1 acte sense poble al mapa · 1 événement sans commune sur la carte');
  assert.deepEqual(p.errors, []);
});

test('mapa: tocar un poble filtra la llista, ho escriu a l’adreça, i tornar-lo a tocar ho treu', async function () {
  var p = await paginaAmb(ACTES_MAPA);
  p.ctx.triaPoble('Perpinyà');
  assert.equal(p.cercaActual(), '?municipi=Perpiny%C3%A0');
  assert.deepEqual(titolsDeTotaLaLlista(p), ['Perpinyà 1', 'Perpinyà 2']);
  assert.deepEqual(poblesDelMapa(p), ['Ceret 3', 'Perpinyà 2 [triat]', 'Prada 1'],
    'els altres pobles no desapareixen');
  assert.equal(pagina.cerca(p, 'filtres-actius', 'button', 'xip-actiu').length, 1);
  assert.equal(p.element('boto-obre-filtres').textContent.indexOf('(1)') !== -1, true);

  p.ctx.triaPoble('Perpignan');
  assert.equal(p.cercaActual(), '', 'l’altra grafia del mateix poble també el treu');
  assert.equal(titolsDeTotaLaLlista(p).length, 7);
});

test('mapa: tocar una comarca la filtra, la inverteix, treu el poble, i tornar-la a tocar ho treu', async function () {
  var p = await paginaAmb(ACTES_MAPA);
  p.ctx.triaPoble('Ceret');
  p.ctx.triaComarcaDelMapa('Rosselló');
  assert.equal(p.cercaActual(), '?comarca=Rossell%C3%B3');
  assert.deepEqual(comarquesTriadesDelMapa(p), ['Rosselló']);
  assert.deepEqual(poblesDelMapa(p), ['Perpinyà 2']);
  assert.deepEqual(titolsDeTotaLaLlista(p), ['Perpinyà 1', 'Perpinyà 2']);
  var actiu = p.document.querySelectorAll('.boto-comarca').filter(function (boto) {
    return boto.classList.contains('actiu');
  });
  assert.equal(actiu[0].dataset.comarca, 'Rosselló', 'el botó de la barra (mòbil) la marca també');
  assert.equal(p.element('mapa-sense-lloc').hidden, true);

  p.ctx.triaComarcaDelMapa('Rosselló');
  assert.equal(p.cercaActual(), '');
  assert.deepEqual(comarquesTriadesDelMapa(p), []);
});

test('mapa: el poble de l’adreça obre el mapa i filtra; el xip el treu', async function () {
  var p = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: ACTES_MAPA, cerca: '?municipi=Ceret&categoria=M%C3%BAsica' });
  assert.equal(p.element('mapa').open, true);
  assert.deepEqual(titolsDeTotaLaLlista(p), ['Ceret 1', 'Ceret 2']);
  assert.deepEqual(poblesDelMapa(p), ['Ceret 2 [triat]', 'Perpinyà 2', 'Prada 1']);
  var xips = pagina.cerca(p, 'filtres-actius', 'button', 'xip-actiu');
  assert.match(xips[0].textContent, /^Ceret/);
  xips[0].dispara('click');
  assert.equal(p.cercaActual(), '?categoria=M%C3%BAsica');
  assert.deepEqual(titolsDeTotaLaLlista(p), ['Ceret 1', 'Perpinyà 1', 'Ceret 2', 'Perpinyà 2', 'Prada 1', 'Enlloc']);
});

test('mapa: en pantalla ampla surt obert d’entrada', async function () {
  var p = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: ACTES_MAPA, pantallaAmpla: true });
  assert.equal(p.element('mapa').open, true);
});

test('mapa: obrir-se sol no es recorda com una tria; tocar el resum, sí', async function () {
  var p = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: ACTES_MAPA, pantallaAmpla: true });
  p.element('mapa').dispara('toggle'); // el que fa el navegador quan s'obre sol
  assert.equal(p.ctx.localStorage.getItem('mapa-obert'), null);

  p.element('mapa-resum').dispara('click'); // era obert: el visitant el plega
  assert.equal(p.ctx.localStorage.getItem('mapa-obert'), 'no');
});

test('mapa: sense cap acte publicat, el mapa no surt', async function () {
  var p = await paginaAmb([]);
  assert.equal(p.element('mapa').hidden, true);
});


// --- La fila d'icones de categoria (ENC-018) ----------------------------------

// El botó de la fila d'icones d'aquesta categoria.
function botoIcona(p, nom) {
  return p.document.querySelectorAll('.boto-icona-categoria').filter(function (b) {
    return b.dataset.categoria === nom;
  })[0];
}

test('icones: hi ha un botó per categoria, amb l’etiqueta curta i el nom sencer al rètol', async function () {
  var p = await paginaAmbCerca('');
  var botons = p.document.querySelectorAll('.boto-icona-categoria');
  assert.equal(botons.length, 13);
  var dansa = botoIcona(p, 'Dansa i ball');
  assert.equal(dansa.atributs.title, 'Dansa i ball · Danse et bal');
  assert.equal(dansa.querySelector('.etiqueta-curta-ca').textContent, 'Dansa');
  assert.equal(dansa.querySelector('.etiqueta-curta-fr').textContent, 'Danse');
  assert.equal(botoIcona(p, 'Música').atributs['aria-label'], 'Música · Musique (3)');
  assert.equal(dansa.classList.contains('sense-actes'), true);
});

test('icones: pitjar-ne una filtra i ho escriu a l’adreça; tornar-hi la treu', async function () {
  var p = await paginaAmbCerca('');
  botoIcona(p, 'Teatre').dispara('click');
  assert.equal(p.cercaActual(), '?categoria=Teatre');
  assert.equal(botoIcona(p, 'Teatre').atributs['aria-pressed'], 'true');
  assert.equal(p.element('selector-categoria').value, 'Teatre');
  assert.deepEqual(titolsDeTotaLaLlista(p), ['Teatre al Vallespir']);
  botoIcona(p, 'Teatre').dispara('click');
  assert.equal(p.cercaActual(), '');
  assert.equal(botoIcona(p, 'Teatre').atributs['aria-pressed'], 'false');
  assert.equal(p.element('selector-categoria').value, '');
});

test('icones: la categoria de l’adreça o del selector queda marcada a la fila', async function () {
  var p = await paginaAmbCerca('?categoria=M%C3%BAsica');
  assert.equal(botoIcona(p, 'Música').atributs['aria-pressed'], 'true');
  pagina.triaCategoria(p, 'Teatre');
  assert.equal(botoIcona(p, 'Música').atributs['aria-pressed'], 'false');
  assert.equal(botoIcona(p, 'Teatre').atributs['aria-pressed'], 'true');
});


// --- Dates, adreça i accions d'un acte (D-35) --------------------------------

test('dates: els que duren es compten a part, i la franja va a sota amb la nota', async function () {
  var dades = [acte({ titol: 'Puntual' }), acte({ titol: 'Curs', data_inici: '2026-05-01', data_fi: '2026-07-01', periodicitat: 'cada dimecres' })];
  var p = await paginaAmb(dades);
  assert.equal(p.element('franja-llarga-durada').pare, p.element('franja-a-dalt'));
  assert.equal(p.element('nota-franja').hidden, true);
  pagina.triaDates(p, '2026-06-10', '2026-06-10');
  assert.equal(p.element('recompte').textContent, '1 acte + 1 que dura · 1 événement + 1 de longue durée');
  assert.equal(p.element('boto-mostra-actes').textContent, 'Mostra 1 acte + 1 que dura · Voir 1 événement + 1 de longue durée');
  assert.equal(p.element('franja-llarga-durada').pare, p.element('franja-a-baix'));
  assert.equal(p.element('nota-franja').hidden, false);
  pagina.triaDates(p, '', '');
  assert.equal(p.element('franja-llarga-durada').pare, p.element('franja-a-dalt'));
});

test('dates: un interval que ja ha passat ho diu, i no ensenya el que dura', async function () {
  var p = await paginaAmbCerca('?des=2026-05-20&fins=2026-05-31');
  assert.equal(p.element('missatge-estat').textContent, 'Aquestes dates ja han passat · Ces dates sont déjà passées');
  assert.deepEqual(titolsDeTotaLaLlista(p), []);
  assert.equal(p.element('recompte').textContent, '0 actes · 0 événement');
});

test('llista: un acte de dos dies començat ahir surt a «Avui», no sota la data d’ahir', async function () {
  var p = await paginaAmb([acte({ titol: 'Dos dies', data_inici: '2026-05-31', data_fi: '2026-06-01' })]);
  assert.equal(p.element('d-2026-05-31'), null);
  assert.deepEqual(pagina.titolsPintats(p, 'd-2026-06-01'), ['Dos dies']);
});

test('llista: un acte d’avui que ja ha començat ho diu (la pàgina és a les 10 h)', async function () {
  var p = await paginaAmb([
    acte({ titol: 'Matí', data_inici: '2026-06-01', data_fi: '2026-06-01', hora: '09:00' }),
    acte({ titol: 'Tarda', data_inici: '2026-06-01', data_fi: '2026-06-01', hora: '18:00' })
  ]);
  var metes = pagina.cerca(p, 'llista-esdeveniments', 'p', 'meta').map(function (m) { return m.textContent; });
  assert.deepEqual(metes, ['09:00 h (ja ha començat · déjà commencé)', '18:00 h']);
});

test('adreça: un poble mal escrit s’avisa, i l’avís marxa en tocar un filtre', async function () {
  var p = await paginaAmbCerca('?municipi=Perpinyaa');
  var avis = p.element('avis-adreca');
  assert.equal(avis.hidden, false);
  assert.match(avis.textContent, /«Perpinyaa»/);
  pagina.triaComarca(p, 'Vallespir');
  assert.equal(avis.hidden, true);
});

test('cerca: filtra, va a l’adreça i el xip la treu', async function () {
  var p = await paginaAmb([acte({ titol: 'Sardanes' }), acte({ titol: 'Teatre' })]);
  p.element('camp-cerca').value = 'sardana';
  p.element('camp-cerca').dispara('input');
  assert.deepEqual(titolsDeTotaLaLlista(p), []);
  p.element('camp-cerca').value = 'sardan';
  p.element('camp-cerca').dispara('input');
  assert.deepEqual(titolsDeTotaLaLlista(p), ['Sardanes']);
  assert.equal(p.cercaActual(), '?cerca=sardan');
  pagina.cerca(p, 'filtres-actius', 'button', 'xip-actiu')[0].dispara('click');
  assert.equal(p.element('camp-cerca').value, '');
  assert.equal(p.cercaActual(), '');
});

test('adreça d’un acte: l’obre encara que sigui darrere del tall; si no hi és, ho diu', async function () {
  var lluny = acte({ titol: 'Lluny', data_inici: '2026-08-10', data_fi: '2026-08-10' });
  var dades = [acte(), lluny].concat(cincExposicions());
  var clau = (await paginaAmb([])).ctx.clauDActe(lluny);
  var p = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: dades, cerca: '?acte=' + clau });
  var cos = pagina.cerca(p, 'd-2026-08-10', 'div', 'cos-esdeveniment')[0];
  assert.equal(cos.classList.contains('obert'), true);
  assert.equal(cos.desplacat, 1);
  assert.equal(p.element('avis-adreca').hidden, true);

  var clauExpo = p.ctx.clauDActe(cincExposicions()[0]);
  var q = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: dades, cerca: '?acte=' + clauExpo });
  var oberta = pagina.cerca(q, 'llista-llarga-durada', 'article', 'fila-recurrent').filter(function (fila) {
    return fila.plec.open;
  });
  assert.equal(oberta.length, 1);
  assert.equal(oberta[0].acte.titol, cincExposicions()[0].titol);

  var r = await pagina.carregaWebPublic({ avui: '2026-06-01', dades: dades, cerca: '?acte=no-hi-es' });
  assert.equal(r.element('avis-adreca').hidden, false);
  pagina.triaComarca(r, 'Vallespir');
  assert.equal(r.cercaActual(), '?comarca=Vallespir', 'filtrar treu l’acte de l’adreça');
});

test('accions: compartir copia l’enllaç de l’acte, i «Hi ha un error?» obre un correu', async function () {
  var copiat = [];
  var p = await pagina.carregaWebPublic({
    avui: '2026-06-01', dades: [acte({ titol: 'Aplec & ball', font_url: 'https://www.exemple.cat/a' })],
    navegador: { clipboard: { writeText: async function (text) { copiat.push(text); } } }
  });
  var botons = pagina.cerca(p, 'llista-esdeveniments', 'button', 'boto-accio');
  botons[0].dispara('click');
  await new Promise(function (resolt) { setImmediate(resolt); });
  assert.match(copiat[0], /^https:\/\/agenda\.exemple\/\?acte=2026-06-10-acte-/);
  assert.equal(botons[0].textContent, 'Enllaç copiat · Lien copié');
  botons[1].dispara('click');
  assert.match(p.ctx.window.location.href, /^mailto:info@clm\.cat\?subject=Error.*Aplec%20%26%20ball/);

  var font = pagina.cerca(p, 'llista-esdeveniments', 'a', 'enllac-font')[0];
  assert.equal(font.target, '_blank');
  assert.equal(font.textContent, 'Més informació · Plus d’informations (exemple.cat ↗)');
});


// --- La fotografia del DOM --------------------------------------------------

test('el DOM pintat és idèntic a la fotografia (proves/dades/web-public-dom.txt)', async function () {
  var esperat = fs.readFileSync(pagina.FITXER_DOM, 'utf8');
  var pintat = await pagina.fotografiaDom();
  assert.equal(pintat, esperat);
});
