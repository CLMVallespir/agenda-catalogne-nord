// ---------------------------------------------------------------------------
// PROVES DE `credits-cartells.js` (D-30)
//
// La regla: només surt el cartell d'una entitat o la foto que té crèdit. Que la
// pàgina hi passi ho prova proves/web-public.test.js.
//
// També mira el fitxer viu `credits-cartells.json`: que cada entrada tingui la
// forma que el web i el portal esperen.
//
// Ús: node --test proves/cartells-amb-credit.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var path = require('path');
var credits = require('../credits-cartells.js');

var ADRECA = 'https://res.cloudinary.com/clm-agenda/image/upload/v1790767751/';
var FITXER = path.join(__dirname, '..', 'credits-cartells.json');

var ENTRADES = [
  { cartell: 'associacio_abc123', origen: 'entitat', credit: '', actualitzat: '' },
  { cartell: 'museu_abc123', origen: 'datatourisme', credit: 'Vila de Prova', actualitzat: '2026-09-17' }
];


test('potSortirElCartell: la mateixa regla, també amb l\'adreça de la miniatura de l\'ADT66', function () {
  var miniatura = 'https://cdt66.media.tourinsoft.eu/upload/museu_abc123.jpg?width=150&height=120';
  assert.equal(credits.potSortirElCartell({ imatge_url: miniatura }, ENTRADES), true);
  assert.equal(credits.potSortirElCartell({ imatge_url: miniatura }, []), false);
  assert.equal(credits.potSortirElCartell({ imatge_url: ADRECA + 'x.webp', origen: 'entitat' }, []), true);
  assert.equal(credits.potSortirElCartell({ imatge_url: '', origen: 'entitat' }, []), false);
});

test('aplicaCredits: amb crèdit, l\'acte el porta; d\'una entitat, surt tal com és', function () {
  var actes = [
    { titol: 'A', imatge_url: ADRECA + 'museu_abc123.webp' },
    { titol: 'B', imatge_url: ADRECA + 'associacio_abc123.webp' }
  ];
  assert.deepEqual(credits.aplicaCredits(actes, ENTRADES), [
    {
      titol: 'A', imatge_url: ADRECA + 'museu_abc123.webp',
      credit_cartell: 'Vila de Prova', credit_actualitzat: '2026-09-17'
    },
    actes[1]
  ]);
});

test('aplicaCredits: un cartell que no és al fitxer s\'amaga, i la llista d\'entrada no canvia', function () {
  var actes = [{ titol: 'A', imatge_url: ADRECA + 'desconegut_abc123.webp' }];
  assert.deepEqual(credits.aplicaCredits(actes, ENTRADES), [{ titol: 'A', imatge_url: '', cartell_amagat: 'si' }]);
  assert.equal(actes[0].imatge_url, ADRECA + 'desconegut_abc123.webp');
});

test('aplicaCredits: sense fitxer, només surt el que porta origen «entitat»', function () {
  var actes = [
    { titol: 'A', origen: 'entitat', imatge_url: ADRECA + 'nou_abc123.webp' },
    { titol: 'B', imatge_url: ADRECA + 'associacio_abc123.webp' },
    { titol: 'C', imatge_url: '' }
  ];
  var nets = credits.aplicaCredits(actes, []);
  assert.deepEqual(nets, [actes[0], { titol: 'B', imatge_url: '', cartell_amagat: 'si' }, actes[2]]);
});

test('els textos: autor, font, llicència i data; res si no hi ha crèdit', function () {
  var acte = { credit_cartell: 'Vila de Prova', credit_actualitzat: '2026-09-17' };
  assert.equal(credits.textDelCredit(acte), 'Foto · Photo © Vila de Prova');
  assert.equal(credits.textDeLaFont(acte),
    'Font · Source : Pyrénées-Orientales Tourisme, DATAtourisme (Licence Ouverte 2.0), 17/09/2026');
  assert.equal(credits.textDelCredit({}), '');
  assert.equal(credits.textDeLaFont({}), '');
});

test('credits-cartells.json: un cartell per entrada, i cada foto de DATAtourisme amb autor i data', function () {
  var entrades = JSON.parse(fs.readFileSync(FITXER, 'utf8'));
  var noms = entrades.map(function (entrada) {
    return entrada.cartell;
  });
  assert.equal(new Set(noms).size, noms.length);
  entrades.forEach(function (entrada) {
    assert.deepEqual(Object.keys(entrada), ['cartell', 'origen', 'credit', 'actualitzat']);
    if (entrada.origen === 'entitat') {
      assert.equal(entrada.credit, '');
      return;
    }
    assert.equal(entrada.origen, 'datatourisme');
    assert.notEqual(entrada.credit, '');
    assert.match(entrada.actualitzat, /^\d{4}-\d{2}-\d{2}$/);
  });
});
