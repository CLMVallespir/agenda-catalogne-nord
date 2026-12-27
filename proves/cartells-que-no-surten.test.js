// ---------------------------------------------------------------------------
// PROVES DE `cartells-retirats.js` (D-29)
//
// Un cartell de la llista no surt, i l'acte sí. Que la pàgina hi passi ho
// prova proves/web-public.test.js.
//
// Ús: node --test proves/cartells-que-no-surten.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var cartells = require('../cartells-retirats.js');

var ADRECA = 'https://res.cloudinary.com/clm-agenda/image/upload/v1790767751/';


test('nomDeCartell: el nom del fitxer, sense carpeta ni extensió', function () {
  assert.equal(cartells.nomDeCartell(ADRECA + 'expo_blxve8.webp'), 'expo_blxve8');
  assert.equal(cartells.nomDeCartell(''), '');
  assert.equal(cartells.nomDeCartell(undefined), '');
});

test('treuCartellsRetirats: treu el cartell i res més, sense tocar la llista d\'entrada', function () {
  var actes = [
    { titol: 'A', imatge_url: ADRECA + 'retirat_a1.webp' },
    { titol: 'B', imatge_url: ADRECA + 'bo_b2.webp' },
    { titol: 'C', imatge_url: '' }
  ];
  var nets = cartells.treuCartellsRetirats(actes, ['retirat_a1']);
  assert.deepEqual(nets, [{ titol: 'A', imatge_url: '' }, actes[1], actes[2]]);
  assert.equal(actes[0].imatge_url, ADRECA + 'retirat_a1.webp');
});

test('la llista: noms de fitxer sols, sense adreça, extensió ni repetits', function () {
  var llista = cartells.CARTELLS_RETIRATS;
  llista.forEach(function (nom) {
    assert.equal(cartells.nomDeCartell(nom), nom);
    assert.notEqual(nom, '');
  });
  assert.equal(new Set(llista).size, llista.length);
});
