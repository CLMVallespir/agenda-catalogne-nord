// ---------------------------------------------------------------------------
// PROVES D'`eines/busca-credits.js` (D-30)
//
// D'on ve cada cartell, i quan una foto de DATAtourisme es pot ensenyar. Cap
// prova no toca la xarxa: el `fetch` és fals.
//
// Ús: node --test proves/foto-amb-autor.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var busca = require('../eines/busca-credits.js');

var AVUI = '2026-12-27';
var ADRECA = 'https://res.cloudinary.com/clm-agenda/image/upload/v1790767751/';


// Un acte de DATAtourisme amb una foto; `anotacio` en canvia el crèdit i els drets.
function acteAmbFoto(fitxer, anotacio) {
  return {
    identifier: 'FMALAR066V50000A',
    lastUpdate: '2026-09-17',
    hasMainRepresentation: [{
      hasAnnotation: [Object.assign({ credits: ['©Vila de Prova'] }, anotacio)],
      hasRelatedResource: [{ locator: ['https://cdt66.media.tourinsoft.eu/upload/' + fitxer] }]
    }]
  };
}

// El crèdit que surt per al cartell «musee-puig-3_knr6ha».
function creditAmb(fitxer, anotacio) {
  return busca.creditDeLaFoto('musee-puig-3_knr6ha', acteAmbFoto(fitxer, anotacio), AVUI);
}


test('reparteixCartells: entitat, ADT66, i el que no se sap o ja té permís no és enlloc', function () {
  var actes = [
    { id: 'marcat', origen: 'entitat', imatge_url: ADRECA + 'a.webp' },
    { id: 'sense-tag', imatge_url: ADRECA + 'b.webp' },
    { id: 'amb-tag', imatge_url: ADRECA + 'c.webp' },
    { id: 'amb-permis', origen: 'entitat', imatge_url: ADRECA + 'e.webp' },
    { id: 'sense-fila', imatge_url: ADRECA + 'd.webp' },
    { id: 'sense-cartell', imatge_url: '' }
  ];
  var pendents = [
    { id: 'sense-tag', nota_curador: 'Arriba per correu.' },
    { id: 'amb-tag', nota_curador: '[ADT66 id: FMALAR066V50000A] nota' },
    { id: 'amb-permis', nota_curador: '[ADT66 id: FMALAR066V50000B] nota' },
    { id: 'sense-cartell', nota_curador: '' }
  ];
  assert.deepEqual(busca.reparteixCartells(actes, pendents), {
    entitats: ['a', 'b'],
    adt66: [{ cartell: 'c', codis: ['FMALAR066V50000A'] }]
  });
});

test('reparteixCartells: dues files amb el mateix id, i una amb tag: és de l\'ADT66', function () {
  var repartit = busca.reparteixCartells([{ id: 'doble', imatge_url: ADRECA + 'a.webp' }], [
    { id: 'doble', nota_curador: '' },
    { id: 'doble', nota_curador: '[ADT66 id: FMALAR066V50000A]' }
  ]);
  assert.deepEqual(repartit.entitats, []);
  assert.equal(repartit.adt66.length, 1);
});

test('creditDeLaFoto: el mateix fitxer, amb autor, encara que canviïn majúscules i signes', function () {
  assert.deepEqual(creditAmb('Musee-Puig-3.jpg'), {
    cartell: 'musee-puig-3_knr6ha',
    origen: 'datatourisme',
    credit: 'Vila de Prova',
    actualitzat: '2026-09-17'
  });
});

test('actesPerMirar: els publicats i les files pendents, i cap de decidida', function () {
  var pendents = [
    { id: 'p', estat: 'pendent', nota_curador: '[ADT66 id: FMALAR066V50000A]',
      imatge_url: 'https://cdt66.media.tourinsoft.eu/upload/Musee-Puig-3.jpg?width=150&height=120' },
    { id: 'r', estat: 'rebutjat', imatge_url: ADRECA + 'r.webp' },
    { id: 'j', estat: 'publicat', imatge_url: ADRECA + 'j.webp' }
  ];
  var actes = busca.actesPerMirar([{ id: 'e', imatge_url: '' }], pendents);
  assert.deepEqual(actes.map(function (acte) { return acte.id; }), ['e', 'p']);
  assert.deepEqual(busca.reparteixCartells(actes, pendents).adt66,
    [{ cartell: 'Musee-Puig-3', codis: ['FMALAR066V50000A'] }]);
});

test('creditDeLaFoto: també amb el nom de l\'ADT66, encara que acabi com un sufix de Cloudinary', function () {
  assert.notEqual(busca.creditDeLaFoto('Musee-Puig-3', acteAmbFoto('Musee-Puig-3.jpg'), AVUI), null);
  assert.notEqual(busca.creditDeLaFoto('fira_noel26', acteAmbFoto('fira_noel26.jpg'), AVUI), null);
});

test('creditDeLaFoto: res si és una altra foto, si no té autor o si els drets no ho deixen', function () {
  assert.equal(creditAmb('Una-altra.jpg'), null);
  assert.equal(creditAmb('Musee-Puig-3.jpg', { credits: [] }), null);
  assert.equal(creditAmb('Musee-Puig-3.jpg', { credits: ['©'] }), null);
  assert.equal(creditAmb('Musee-Puig-3.jpg', { credits: ['Adobe Stock'] }), null);
  assert.equal(creditAmb('Musee-Puig-3.jpg', { isCoveredBy: 'By-NC-ND 4.0' }), null);
  assert.equal(creditAmb('Musee-Puig-3.jpg', { rightsEndDate: '2026-12-26' }), null);
  assert.notEqual(creditAmb('Musee-Puig-3.jpg', { rightsEndDate: '2026-12-27' }), null);
  assert.equal(busca.creditDeLaFoto('musee-puig-3_knr6ha', { lastUpdate: '2026-09-17' }, AVUI), null);
});

test('autorNet: treu el «©» i el «Photo :» del davant, i res més', function () {
  assert.equal(busca.autorNet('©Ville de Perpignan'), 'Ville de Perpignan');
  assert.equal(busca.autorNet('Crédit photo : Jean'), 'Jean');
  assert.equal(busca.autorNet('Photographe du Conflent'), 'Photographe du Conflent');
  assert.equal(busca.autorNet('  OT   de  Prada '), 'OT de Prada');
  assert.equal(busca.autorNet(undefined), '');
});

test('construeixCredits: per ordre de nom, i els que no es poden ensenyar no hi són', function () {
  var credits = busca.construeixCredits({
    entitats: ['z_entitat'],
    adt66: [
      { cartell: 'musee-puig-3_knr6ha', codis: ['FMALAR066V50000A'] },
      { cartell: 'desconegut_abc123', codis: ['FMALAR066V50000B'] }
    ]
  }, { FMALAR066V50000A: acteAmbFoto('Musee-Puig-3.jpg') }, AVUI);
  assert.deepEqual(credits.map(function (entrada) {
    return entrada.cartell + ' ' + entrada.origen;
  }), ['musee-puig-3_knr6ha datatourisme', 'z_entitat entitat']);
});

test('demanaActes: tandes de cinquanta codis, la clau a la capçalera, i un error si una crida falla', async function (t) {
  var crides = [];
  var codi = 200;
  t.mock.method(globalThis, 'fetch', async function (adreca, opcions) {
    crides.push({ filtre: adreca.searchParams.get('filters'), clau: opcions.headers['X-API-Key'] });
    return {
      ok: codi === 200,
      status: codi,
      json: async function () { return { objects: [{ identifier: 'C' + crides.length }] }; }
    };
  });
  var codis = [];
  for (var i = 0; i < 60; i++) {
    codis.push('X' + i);
  }
  var trobats = await busca.demanaActes(codis, 'clau-de-prova');
  assert.deepEqual(Object.keys(trobats), ['C1', 'C2']);
  assert.equal(crides[0].filtre.split(',').length, 50);
  assert.equal(crides[1].filtre, 'identifier[in]=' + codis.slice(50).join(','));
  assert.equal(crides[0].clau, 'clau-de-prova');

  codi = 503;
  await assert.rejects(busca.demanaActes(['X1'], 'clau-de-prova'), /503/);
});
