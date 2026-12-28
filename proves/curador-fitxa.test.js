// ---------------------------------------------------------------------------
// PROVES DE LA FITXA DEL CURADOR (curador-fitxa.js), AMB ELS BOTONS DE DEBÒ
//
// curador-cua.test.js crida publica() i rebutja() amb una fitxa feta a mà.
// Aquí la fitxa és la que pinta la pàgina: s'escriu als camps, es pitgen els
// botons i es mira què arriba al GitHub fals. També hi ha el que envolta la
// fitxa: el testimoni que es canvia a mitges i les càrregues que es trepitgen.
//
// Ús: node --test proves/curador-fitxa.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var pagina = require('./curador-pagina.js');

var AVUI = '2026-10-25';


// --- Ajudants ---------------------------------------------------------------

// Carrega la pàgina i, si no es diu el contrari, activa l'escriptura des del
// camp del testimoni, com ho faria el curador. Torna { diposit, pag }.
async function obre(pendents, events, senseTestimoni) {
  var diposit = pagina.creaDipositFals({ 'pendents.json': pendents, 'events.json': events || [] });
  var pag = await pagina.carregaCurador(diposit);
  pag.ctx.ESPERES_CONFLICTE_MS = [0, 0, 0];
  pag.ctx.avuiLocal = function () { return AVUI; };
  if (senseTestimoni !== true) {
    await enganxaTestimoni(pag, 'primer');
  }
  return { diposit: diposit, pag: pag };
}

async function enganxaTestimoni(pag, valor) {
  pag.element('camp-testimoni').value = valor;
  pag.element('boto-testimoni').clica();
  await espera();
}

// Deixa passar les promeses pendents.
async function espera() {
  for (var i = 0; i < 20; i++) {
    await new Promise(function (resol) { setImmediate(resol); });
  }
}

function fitxes(pag, llista) {
  return pag.element(llista || 'llista-pendents').querySelectorAll('.fitxa');
}

function camp(fitxa, nom) {
  return fitxa.querySelector('[data-camp="' + nom + '"]');
}

// Escriu en un camp i avisa la fitxa, com fa el navegador en teclejar.
function escriu(fitxa, nom, valor) {
  camp(fitxa, nom).value = valor;
  fitxa.escoltes.input();
}

function textDeLAvis(fitxa) {
  return fitxa.querySelector('[data-avis-fitxa]').textContent;
}


// --- La fitxa de la cua -----------------------------------------------------

test('la fitxa: escriure hi refà l’identificador, i «Publica» desa el que s’hi ha escrit', async function () {
  var p = await obre([pagina.filaPendent()]);
  var fitxa = fitxes(p.pag)[0];

  escriu(fitxa, 'titol', 'Concert a Prats');
  assert.equal(fitxa.querySelector('.identificador').textContent,
    'Identificador en publicar: 2026-11-07-concert-a-prats');

  fitxa.querySelector('.boto-publica').clica();
  assert.equal(camp(fitxa, 'titol').disabled, true);
  await espera();

  assert.equal(p.diposit.dades('events.json')[0].titol, 'Concert a Prats');
  assert.equal(p.diposit.dades('pendents.json')[0].estat, 'publicat');
  assert.equal(fitxes(p.pag).length, 0);
});

test('la fitxa: sense testimoni neix bloquejada, sencera', async function () {
  var p = await obre([pagina.filaPendent()], [], true);
  var fitxa = fitxes(p.pag)[0];

  var tocables = fitxa.querySelectorAll('[data-camp]')
    .concat(fitxa.querySelectorAll('.accions .boto'), fitxa.querySelectorAll('[data-destaca]'));
  assert.equal(tocables.length, 14 + 2 + 1);
  assert.ok(tocables.every(function (element) { return element.disabled; }));
});

test('la fitxa: una recurrent sense dates avisa, i «+3 mesos» les omple', async function () {
  var p = await obre([pagina.filaPendent({ data_inici: '', data_fi: '', periodicitat: 'cada dilluns' })]);
  var fitxa = fitxes(p.pag)[0];

  assert.match(fitxa.querySelector('.nota-curador').textContent, /recurrent sense dates/);
  assert.equal(fitxa.querySelector('[data-destaca]'), null);
  fitxa.querySelector('.boto-allarga').clica();
  assert.equal(camp(fitxa, 'data_inici').value, AVUI);
  assert.equal(camp(fitxa, 'data_fi').value, '2027-01-25');
});


// --- La mateixa porta per publicar i per corregir ---------------------------

test('publicar i corregir refusen el mateix: un dia que no existeix, una hora dolenta, un acte passat', async function () {
  var expo = pagina.filaPendent({ titol: 'Expo', data_fi: '2026-12-31', estat: 'publicat' });
  delete expo.nota_curador;
  var dolents = [
    ['data_fi', '2026-11-31', /no existeix/],
    ['hora', '17:300', /HH:MM/],
    ['data_fi', '2026-10-24', /anterior|passat/]
  ];

  for (var i = 0; i < dolents.length; i++) {
    var p = await obre([pagina.filaPendent()], [expo]);
    p.pag.element('pestanya-publicats').clica();
    await espera();
    var parelles = [[fitxes(p.pag)[0], '.boto-publica'], [fitxes(p.pag, 'llista-publicats')[0], '.boto-publica']];
    for (var j = 0; j < parelles.length; j++) {
      var fitxa = parelles[j][0];
      escriu(fitxa, dolents[i][0], dolents[i][1]);
      fitxa.querySelector(parelles[j][1]).clica();
      await espera();
      assert.match(textDeLAvis(fitxa), dolents[i][2]);
    }
    assert.deepEqual(p.diposit.commits, []);
  }
});

test('un acte que ja ha passat no es publica', async function () {
  var p = await obre([pagina.filaPendent({ data_inici: '2026-10-20', data_fi: '2026-10-24' })]);
  var fitxa = fitxes(p.pag)[0];
  fitxa.querySelector('.boto-publica').clica();
  await espera();
  assert.match(textDeLAvis(fitxa), /ja ha passat/);
  assert.deepEqual(p.diposit.commits, []);
});


// --- El testimoni i les càrregues -------------------------------------------

test('canviar un testimoni caducat no repinta res ni perd les edicions', async function () {
  var p = await obre([pagina.filaPendent()]);
  var fitxa = fitxes(p.pag)[0];
  escriu(fitxa, 'titol', 'A mitges');

  p.diposit.fallaPut = function () { return 401; };
  fitxa.querySelector('.boto-publica').clica();
  await espera();
  assert.match(textDeLAvis(fitxa), /caducat.*enganxa’n un de nou/);

  p.diposit.fallaPut = null;
  await enganxaTestimoni(p.pag, 'segon');
  assert.deepEqual(p.pag.confirmacions, []);
  assert.equal(fitxes(p.pag)[0], fitxa);
  assert.equal(camp(fitxa, 'titol').value, 'A mitges');

  fitxa.querySelector('.boto-publica').clica();
  await espera();
  assert.equal(p.diposit.dades('events.json')[0].titol, 'A mitges');
});

test('dues càrregues de la cua alhora: cada fitxa surt un sol cop', async function () {
  var p = await obre([pagina.filaPendent()]);
  p.pag.ctx.carregaCua();
  p.pag.ctx.carregaCua();
  await espera();
  assert.equal(fitxes(p.pag).length, 1);
});

test('la tria: si un destacat no es desa, es diu a dalt encara que la fila ja no hi sigui', async function () {
  var acte = pagina.filaPendent({ data_inici: '2026-10-28', data_fi: '2026-10-28', estat: 'publicat',
    imatge_url: 'https://res.cloudinary.com/clm-agenda/image/upload/v1/a.webp' });
  delete acte.nota_curador;
  acte.origen = 'entitat';
  var p = await obre([], [acte]);
  p.pag.element('pestanya-tria').clica();
  await espera();
  var fila = fitxes(p.pag, 'llista-tria')[0];

  p.diposit.fallaPut = function () { return 403; };
  fila.querySelector('[data-destaca]').checked = true;
  fila.querySelector('.casella-destaca').escoltes.change();
  await espera();
  assert.match(p.pag.element('avis-global').textContent, /NO s’ha desat/);
});


// --- El cartell: d'on ve i si surt al web (D-31) -----------------------------

var FOTO_ADT66 = 'https://cdt66.media.tourinsoft.eu/upload/ball.jpg?width=150&height=120';

function filaADT66(canvis) {
  return pagina.filaPendent(Object.assign({ imatge_url: FOTO_ADT66, nota_curador: '[ADT66 id: 42]' }, canvis));
}

function peu(fitxa) {
  return fitxa.querySelector('.peu-cartell').textContent;
}

test('el cartell de la fitxa diu si sortirà al web, i per què', async function () {
  var p = await obre([
    filaADT66(),
    filaADT66({ titol: 'Amb crèdit', imatge_url: 'https://cdt66.media.tourinsoft.eu/upload/museu.jpg' }),
    pagina.filaPendent({ titol: 'D’una entitat', imatge_url: 'https://www.exemple.cat/a.jpg' }),
    pagina.filaPendent({ titol: 'Sense cartell' })
  ]);
  p.diposit.canvia('credits-cartells.json',
    [{ cartell: 'museu', origen: 'datatourisme', credit: 'Vila de Prova', actualitzat: '2026-09-17' }]);
  p.pag.element('seccio-publicats').hidden = true;
  p.pag.element('seccio-tria').hidden = true;
  p.pag.element('boto-recarrega').clica();
  await espera();

  var totes = fitxes(p.pag);
  assert.equal(peu(totes[0]), 'No surt al web: no se’n sap l’autor');
  assert.equal(peu(totes[1]), 'Surt al web: © Vila de Prova');
  assert.equal(peu(totes[2]), 'Surt al web: és de l’entitat');
  assert.equal(totes[3].querySelector('.peu-cartell'), null);
  assert.equal(totes[0].querySelectorAll('.no-surt').length, 1);
  assert.equal(totes[1].querySelectorAll('.no-surt').length, 0);
});

test('sense testimoni, la pàgina no carrega cap foto que no pugui sortir al web', async function () {
  function imatges(fitxa) {
    var trobades = [];
    fitxa.recorre(function (fill) {
      if (fill.etiqueta === 'img') {
        trobades.push(fill);
      }
    });
    return trobades.length;
  }
  var files = [filaADT66(), pagina.filaPendent({ imatge_url: 'https://www.exemple.cat/a.jpg' })];

  var visitant = await obre(files, [], true);
  assert.deepEqual(fitxes(visitant.pag).map(imatges), [0, 1]);

  var curador = await obre(files);
  assert.deepEqual(fitxes(curador.pag).map(imatges), [1, 1]);
});


// --- Completar un acte publicat amb el que envia l'entitat (D-32) -------------

var CARTELL_ENTITAT = 'https://res.cloudinary.com/clm-agenda/image/upload/v1/foment.webp';

// Un acte publicat des de l'ADT66, sense cartell, i la fila de l'entitat.
function publicatDeLADT66() {
  var acte = pagina.filaPendent({ titol: 'Ball de l’orquestra', associacio: '', estat: 'publicat' });
  delete acte.nota_curador;
  return acte;
}

test('cua: una fila de l’ADT66 que repeteix un acte publicat ho avisa, i no té cap botó «Completa»', async function () {
  var fila = pagina.filaPendent({ titol: 'Ball amb l’orquestra del Foment', hora: '21:00', nota_curador: '[ADT66 id: FMAPROVA9]' });
  var p = await obre([fila], [Object.assign(publicatDeLADT66(), { hora: '21:00' })]);
  var fitxa = fitxes(p.pag)[0];
  assert.match(fitxa.querySelectorAll('.nota-curador')[1].textContent, /Potser és un duplicat de «Ball de l’orquestra»/);
  assert.equal(fitxa.querySelector('.boto-completa'), null);
});

test('completar: l’acte publicat agafa el cartell i les dades, i la fila se’n va de la cua', async function () {
  var fila = pagina.filaPendent({ id: '', titol: 'Gran ball del Foment', hora: '22:00', imatge_url: CARTELL_ENTITAT });
  var p = await obre([fila], [publicatDeLADT66()]);
  var fitxa = fitxes(p.pag)[0];
  assert.match(fitxa.querySelector('.nota-curador').textContent, /Potser ja és publicat/);
  assert.equal(fitxa.querySelector('.boto-completa').textContent, 'Completa «Ball de l’orquestra»');

  fitxa.querySelector('.boto-completa').clica();
  await espera();

  var events = p.diposit.dades('events.json');
  assert.equal(events.length, 1);
  assert.equal(events[0].id, '2026-11-07-ball-a-prats');
  assert.equal(events[0].titol, 'Gran ball del Foment');
  assert.equal(events[0].hora, '22:00');
  assert.equal(events[0].imatge_url, CARTELL_ENTITAT);
  assert.equal(events[0].origen, 'entitat');
  assert.equal(p.diposit.dades('pendents.json')[0].estat, 'rebutjat');
  assert.equal(fitxes(p.pag).length, 0);
  assert.equal(p.pag.element('avis-global').textContent, 'Completat: Ball de l’orquestra');
});

test('completar: si el cartell no es pot copiar, no s’escriu res i la fila es queda', async function () {
  var fila = pagina.filaPendent({ imatge_url: 'https://www.exemple.cat/a.jpg' });
  var p = await obre([fila], [publicatDeLADT66()]);
  var fitxa = fitxes(p.pag)[0];
  fitxa.querySelector('.boto-completa').clica();
  await espera();
  assert.deepEqual(p.diposit.commits, []);
  assert.match(textDeLAvis(fitxa), /No s’ha completat: No s’ha pogut copiar el cartell/);
  assert.equal(fitxa.querySelector('.boto-completa').disabled, false);
});

test('completar: sense confirmació, o si l’acte publicat ha canviat, no s’escriu res', async function () {
  var fila = pagina.filaPendent({ imatge_url: CARTELL_ENTITAT });
  var p = await obre([fila], [publicatDeLADT66()]);
  var fitxa = fitxes(p.pag)[0];
  p.pag.respostaConfirm = false;
  fitxa.querySelector('.boto-completa').clica();
  await espera();
  assert.deepEqual(p.diposit.commits, []);

  p.pag.respostaConfirm = true;
  p.diposit.canvia('events.json', [Object.assign(publicatDeLADT66(), { hora: '18:00' })]);
  fitxa.querySelector('.boto-completa').clica();
  await espera();
  assert.deepEqual(p.diposit.commits, []);
  assert.match(textDeLAvis(fitxa), /No s’ha completat/);
});

test('completar: una fila de l’ADT66 no ho ofereix mai', async function () {
  var p = await obre([filaADT66()], [publicatDeLADT66()]);
  assert.equal(fitxes(p.pag)[0].querySelector('.boto-completa'), null);
});


// --- El sí de qui organitza (D-34) --------------------------------------------

var CARTELL_AMAGAT = 'https://res.cloudinary.com/clm-agenda/image/upload/v1/sardanes_abc123.webp';

// Marca o desmarca la casella del permís, com fa el navegador.
function marcaPermis(fitxa, marcada) {
  var casella = fitxa.querySelector('[data-permis]');
  casella.checked = marcada;
  casella.escoltes.change();
  fitxa.escoltes.change();
}

// La pestanya dels publicats amb un acte, trobat per la cerca.
async function obrePublicat(acte) {
  var p = await obre([], [acte]);
  p.pag.element('seccio-publicats').hidden = false;
  p.pag.element('camp-cerca').value = acte.titol;
  p.pag.element('camp-cerca').escoltes.change();
  await espera();
  p.fitxa = fitxes(p.pag, 'llista-publicats')[0];
  return p;
}

test('permís: només s’ofereix si canvia que el cartell surti o no', async function () {
  var p = await obre([
    filaADT66(),
    filaADT66({ titol: 'Sense cartell', imatge_url: '' }),
    pagina.filaPendent({ titol: 'D’una entitat', imatge_url: CARTELL_ENTITAT })
  ]);
  var caselles = fitxes(p.pag).map(function (fitxa) {
    return fitxa.querySelectorAll('[data-permis]').length;
  });
  assert.deepEqual(caselles, [1, 0, 0]);
});

test('permís: en marcar-la a la cua, la fitxa diu que el cartell surt, i es publica copiat', async function () {
  var p = await obre([filaADT66({ associacio: 'Foment de Prova' })]);
  p.diposit.cartells = {};
  p.diposit.cartells[FOTO_ADT66.split('?')[0]] = CARTELL_AMAGAT;
  var fitxa = fitxes(p.pag)[0];
  marcaPermis(fitxa, true);
  assert.equal(peu(fitxa), 'Surt al web: és de l’entitat');
  assert.equal(fitxa.querySelectorAll('.cartell').length, 1);

  fitxa.querySelector('.boto-publica').clica();
  await espera();
  var publicat = p.diposit.dades('events.json')[0];
  assert.equal(publicat.origen, 'entitat');
  assert.equal(publicat.imatge_url, CARTELL_AMAGAT);
});

test('permís: un acte ja publicat ensenya el cartell, i el deixa d’ensenyar si es retira', async function () {
  var acte = Object.assign(publicatDeLADT66(), { imatge_url: CARTELL_AMAGAT, associacio: 'Foment de Prova' });
  var p = await obrePublicat(acte);
  assert.equal(peu(p.fitxa), 'No surt al web: no se’n sap l’autor');
  assert.equal(p.fitxa.querySelector('[data-permis]').checked, false);

  marcaPermis(p.fitxa, true);
  p.fitxa.querySelector('.boto-publica').clica();
  await espera();
  assert.equal(p.diposit.dades('events.json')[0].origen, 'entitat');
  assert.equal(p.diposit.dades('events.json')[0].imatge_url, CARTELL_AMAGAT);

  marcaPermis(p.fitxa, false);
  p.fitxa.querySelector('.boto-publica').clica();
  await espera();
  assert.equal('origen' in p.diposit.dades('events.json')[0], false);
  assert.equal(peu(p.fitxa), 'No surt al web: no se’n sap l’autor');
});

test('permís: sense dir de qui és, no es publica ni es desa', async function () {
  var p = await obrePublicat(Object.assign(publicatDeLADT66(), { imatge_url: CARTELL_AMAGAT }));
  marcaPermis(p.fitxa, true);
  p.fitxa.querySelector('.boto-publica').clica();
  await espera();
  assert.deepEqual(p.diposit.commits, []);
  assert.equal(textDeLAvis(p.fitxa), 'Escriu a «Associació» qui ens ha dit que sí.');

  var cua = await obre([filaADT66({ associacio: '' })]);
  var fitxa = fitxes(cua.pag)[0];
  marcaPermis(fitxa, true);
  fitxa.querySelector('.boto-publica').clica();
  await espera();
  assert.deepEqual(cua.diposit.commits, []);
  assert.match(textDeLAvis(fitxa), /qui ens ha dit que sí/);
});

test('permís: sense testimoni, la casella també neix bloquejada', async function () {
  var p = await obre([filaADT66()], [], true);
  assert.equal(fitxes(p.pag)[0].querySelector('[data-permis]').disabled, true);
});


// --- La cerca dels publicats --------------------------------------------------

test('publicats: la cerca troba un acte d’un sol dia, i es pot despublicar', async function () {
  var p = await obre([], [publicatDeLADT66()]);
  p.pag.element('seccio-publicats').hidden = false;
  p.pag.element('camp-cerca').value = 'orquestra';
  p.pag.element('camp-cerca').escoltes.change();
  await espera();

  var fitxa = fitxes(p.pag, 'llista-publicats')[0];
  assert.equal(p.pag.element('missatge-publicats').textContent, 'Publicats amb «orquestra»: 1.');
  fitxa.querySelector('.boto-rebutja').clica();
  await espera();
  assert.deepEqual(p.diposit.dades('events.json'), []);
});
