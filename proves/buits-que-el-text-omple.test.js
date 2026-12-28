// ---------------------------------------------------------------------------
// EL QUE EL TEXT DE L'ADT66 JA DIU, AL CAMP QUE LI TOCA (D-40)
//
// Prova què s'escriu, i sobretot què no, de l'organitzador, el lloc i la
// categoria que torna el model. Sense xarxa i sense clau.
//
// Ús: node --test proves/buits-que-el-text-omple.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var completa = require('../eines/completa-del-text.js');
var mapeig = require('../eines/mapeja-adt66.js');
var passada = require('../eines/sincronitza-programada.js');

var TEXT = 'MARCHÉ DE PRODUCTEURS\nLes marchés, organisés par l’association VAL LLECH, ' +
  'ont lieu au boulodrome d\'Estoher.';

// Una fila sense organitzador, lloc ni categoria, amb els camps que es vulguin.
function fila(canvis) {
  return Object.assign({
    titol: 'MARCHÉ DE PRODUCTEURS', municipi: 'Estoer', associacio: '', lloc: '',
    categoria: '', nota_curador: '[ADT66 id: X1]'
  }, canvis);
}

// Omple una fila i la torna.
function omple(canvis, camps, text) {
  var resultat = fila(canvis);
  completa.completaDelText(resultat, camps, text || TEXT);
  return resultat;
}


// --- L'organitzador ---------------------------------------------------------

test('l\'organitzador que diu el text s\'escriu, i la nota ho diu', function () {
  var resultat = omple({}, { organitzador: 'Val Llech' });
  assert.equal(resultat.associacio, 'Val Llech');
  assert.match(resultat.nota_curador, /^\[ADT66 id: X1\] Organitzador tret del text/);
});

test('un organitzador que no és al text no s\'escriu', function () {
  var resultat = omple({}, { organitzador: 'Mairie d\'Estoher' });
  assert.equal(resultat.associacio, '');
  assert.equal(resultat.nota_curador, '[ADT66 id: X1]');
});

test('un tros de paraula no és el nom', function () {
  assert.equal(omple({}, { organitzador: 'Asso' }).associacio, '');
});

test('un nom de tres lletres hi val, si és una paraula sencera', function () {
  assert.equal(omple({}, { organitzador: 'JOP' }, 'Rifle du JOP rugby').associacio, 'JOP');
  assert.equal(omple({}, { organitzador: 'JOP' }, 'Rifle des JOPS').associacio, '');
});

test('l\'organitzador que ja hi era no es toca', function () {
  assert.equal(omple({ associacio: 'Comú' }, { organitzador: 'Val Llech' }).associacio, 'Comú');
});


// --- El lloc ----------------------------------------------------------------

test('un lloc buit s\'omple', function () {
  assert.equal(omple({}, { lloc: 'boulodrome' }).lloc, 'boulodrome');
});

test('el nom es posa davant d\'una adreça sola', function () {
  assert.equal(omple({ lloc: '4 Rue de l\'Église' }, { lloc: 'boulodrome' }).lloc,
    'boulodrome, 4 Rue de l\'Église');
});

test('un lloc que ja té nom no es toca', function () {
  assert.equal(omple({ lloc: 'Salle des fêtes' }, { lloc: 'boulodrome' }).lloc, 'Salle des fêtes');
});

test('el poble sol no és cap lloc', function () {
  assert.equal(omple({ municipi: 'Estoher' }, { lloc: 'Estoher' }).lloc, '');
});

test('què és una adreça i què no', function () {
  ['4 Rue de l\'Église', 'Avenue Gén de Gaulle', 'PLACE MAILLOL', 'Allée des Arts', '12 D114']
    .forEach(function (lloc) { assert.equal(completa.esNomesAdreca(lloc), true, lloc); });
  ['Musée Rigaud, 21 rue Mailly', 'Salle Avenir', 'Refuge des Farneils', '']
    .forEach(function (lloc) { assert.equal(completa.esNomesAdreca(lloc), false, lloc); });
});


// --- La categoria -----------------------------------------------------------

test('una categoria buida s\'omple, si és de la llista', function () {
  assert.equal(omple({}, { categoria: 'Mercat' }).categoria, 'Mercat');
  assert.equal(omple({}, { categoria: 'Fira' }).categoria, '');
});

test('la categoria de l\'ADT66 no es toca, tret del Teatre per defecte', function () {
  assert.equal(omple({ categoria: 'Teatre' }, { categoria: 'Música' }).categoria, 'Teatre');

  var espectacle = mapeig.mapejaOfertaADT66({
    SyndicObjectID: 'X2', SyndicObjectName: 'CONCERT DU NOUVEL AN', TRI: '09/01/2099',
    Commune: 'PERPIGNAN', RechercheTYPE: 'Spectacle'
  }).fila;
  assert.equal(espectacle.categoria, 'Teatre');
  completa.completaDelText(espectacle, { categoria: 'Música' }, 'CONCERT DU NOUVEL AN');
  assert.equal(espectacle.categoria, 'Música');
});


// --- Dins de la passada -----------------------------------------------------

test('la passada compara amb el text francès, no amb la traducció', async function () {
  var entrada = fila({ data_inici: '2027-01-10', data_fi: '2027-01-10', descripcio_ca: '', descripcio_fr: TEXT });
  var crida = async function () {
    return {
      titol: 'Mercat de productors', descripcio_ca: 'Mercat al boulodrom.', descripcio_fr: 'Marché.',
      veredicte: 'entra', regla: 'R6', organitzador: 'VAL LLECH', lloc: 'boulodrome', categoria: 'Mercat'
    };
  };
  var resultat = await passada.tradueixLot([entrada],
    { cridaClaude: crida, pressupost: 10, pausaMs: 0, tempsMs: 60000, motiuSenseTraduccio: '' });

  assert.equal(resultat.files[0].associacio, 'VAL LLECH');
  assert.equal(resultat.files[0].lloc, 'boulodrome');
  assert.deepEqual(resultat.informe.completats, { associacio: 1, lloc: 1, categoria: 1 });
  assert.match(resultat.files[0].nota_curador, /Veredicte del model: entra \(R6\)\.$/);
});

test('un model que no torna les claus noves no trenca res', function () {
  assert.deepEqual(completa.completaDelText(fila({}), {}, TEXT), []);
});
