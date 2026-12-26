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
