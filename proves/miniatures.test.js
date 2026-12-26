// ---------------------------------------------------------------------------
// PROVES DE `cartell-petit.js` (D-28)
//
// L'adreça de la còpia petita, i el pas al cartell sencer quan la petita
// falla. Que la pàgina demani la petita a la miniatura i la sencera al visor
// ho prova proves/web-public.test.js.
//
// Ús: node --test proves/miniatures.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var cartell = require('../cartell-petit.js');

var SENCER = 'https://res.cloudinary.com/clm-agenda/image/upload/v1790767751/expo_blxve8.webp';
var PETIT = 'https://res.cloudinary.com/clm-agenda/image/upload/c_lfill,h_300,w_300/v1790767751/expo_blxve8.webp';


// Un <img> fals que recorda qui escolta l'error de càrrega.
function imatgeFalsa() {
  var escoltes = [];
  return {
    src: '',
    addEventListener: function (tipus, funcio) {
      assert.equal(tipus, 'error');
      escoltes.push(funcio);
    },
    falla: function () {
      escoltes.forEach(function (funcio) {
        funcio();
      });
    }
  };
}


test('urlCartellPetit: la mida va just darrere de /image/upload/', function () {
  assert.equal(cartell.urlCartellPetit(SENCER), PETIT);
});

test('urlCartellPetit: una adreça que no és de Cloudinary, o buida, no canvia', function () {
  ['', 'https://exemple.cat/image/upload/a.jpg', 'https://res.cloudinary.com/clm-agenda/raw/a.pdf'].forEach(function (url) {
    assert.equal(cartell.urlCartellPetit(url), url);
  });
});

test('posaCartellPetit: si la petita falla hi posa la sencera, i no insisteix', function () {
  var imatge = imatgeFalsa();
  cartell.posaCartellPetit(imatge, SENCER);
  assert.equal(imatge.src, PETIT);
  imatge.falla();
  assert.equal(imatge.src, SENCER);
  imatge.src = 'marca';
  imatge.falla();
  assert.equal(imatge.src, 'marca');
});
