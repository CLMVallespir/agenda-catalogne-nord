// ---------------------------------------------------------------------------
// EL VEREDICTE EDITORIAL DEL MODEL A LA TRADUCCIÓ DE L'ADT66 (D-22)
//
// La crida de traducció de l'Action torna també un veredicte (entra, dubte,
// fora) i la regla del criteri que el decideix. El sistema en compon una frase
// fixa a `nota_curador` i no aparta cap fila: aquestes proves ho fixen, sense
// xarxa i sense clau (la crida a Claude és una funció feta a mà).
//
// Ús: node --test proves/veredicte-del-model.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var path = require('path');
var passada = require('../eines/sincronitza-programada.js');
var segura = require('../eines/fila-segura.js');


// --- Les peces de prova -----------------------------------------------------

// Una fila de l'ADT66 tal com arriba a la traducció: en francès, amb el tag.
function filaFrancesa(titol) {
  return {
    id: '2027-01-10-concert',
    titol: titol,
    data_inici: '2027-01-10',
    data_fi: '2027-01-10',
    hora: '18:00',
    lloc: 'Salle des fêtes',
    municipi: 'Ceret',
    comarca: 'Vallespir',
    categoria: 'Música',
    descripcio_ca: '',
    descripcio_fr: 'Concert de la chorale du village, entrée libre.',
    associacio: 'Comité des fêtes',
    imatge_url: '',
    font_url: '',
    estat: 'pendent',
    data_entrada: '2026-12-21T10:00:00.000Z',
    periodicitat: '',
    nota_curador: '[ADT66 id: X2027-01-10]'
  };
}

// Una crida falsa que respon sempre la traducció i el veredicte que se li diu.
function cridaQueDiu(veredicte, regla) {
  return async function () {
    return {
      titol: 'Concert de la coral',
      descripcio_ca: 'La coral del poble fa un concert. L\'entrada és lliure.',
      descripcio_fr: 'La chorale du village donne un concert. L\'entrée est libre.',
      veredicte: veredicte,
      regla: regla
    };
  };
}

// La configuració mínima de tradueixLot(), sense pausa.
function configAmb(crida) {
  return { cridaClaude: crida, pressupost: 10, pausaMs: 0, motiuSenseTraduccio: '' };
}


// --- La frase ---------------------------------------------------------------

test('la frase porta el veredicte i la regla entre parèntesis', function () {
  assert.equal(passada.notaDeVeredicte({ veredicte: 'entra', regla: 'R6' }),
    'Veredicte del model: entra (R6).');
  assert.equal(passada.notaDeVeredicte({ veredicte: 'dubte', regla: 'R2' }),
    'Veredicte del model: dubte (R2).');
  assert.equal(passada.notaDeVeredicte({ veredicte: 'fora', regla: 'R3' }),
    'Veredicte del model: fora (R3).');
});

test('regla «cap» sense parèntesi, «exclusio» amb la frase llarga', function () {
  assert.equal(passada.notaDeVeredicte({ veredicte: 'entra', regla: 'cap' }),
    'Veredicte del model: entra.');
  assert.equal(passada.notaDeVeredicte({ veredicte: 'fora', regla: 'exclusio' }),
    'Veredicte del model: fora (exclusió del criteri).');
});

test('un valor fora de la llista no dona cap frase', function () {
  assert.equal(passada.notaDeVeredicte({ veredicte: 'potser', regla: 'R3' }), '');
  assert.equal(passada.notaDeVeredicte({ veredicte: 'fora', regla: 'R9' }), '');
  assert.equal(passada.notaDeVeredicte({ veredicte: 'fora' }), '');
  assert.equal(passada.notaDeVeredicte({}), '');
  assert.equal(passada.notaDeVeredicte(null), '');
});


// --- La traducció amb veredicte ---------------------------------------------

test('una fila «fora» s\'encua igualment, amb la frase darrere de l\'avís', async function () {
  var resultat = await passada.tradueixLot([filaFrancesa('CONCERT')], configAmb(cridaQueDiu('fora', 'R3')));

  assert.equal(resultat.files.length, 1);
  var nota = resultat.files[0].nota_curador;
  assert.ok(nota.indexOf('[ADT66 id: X2027-01-10]') === 0, nota);
  assert.ok(nota.slice(-'Veredicte del model: fora (R3).'.length) === 'Veredicte del model: fora (R3).', nota);
  assert.deepEqual(resultat.informe.veredictes, { entra: 0, dubte: 0, fora: 1, senseVeredicte: 0 });
  assert.deepEqual(resultat.informe.titolsFora, ['Concert de la coral']);
});

test('sense veredicte vàlid la fila s\'encua igual, sense frase', async function () {
  var resultat = await passada.tradueixLot([filaFrancesa('CONCERT')], configAmb(cridaQueDiu('', '')));

  assert.equal(resultat.files.length, 1);
  assert.equal(resultat.files[0].nota_curador.indexOf('Veredicte del model'), -1);
  assert.deepEqual(resultat.informe.veredictes, { entra: 0, dubte: 0, fora: 0, senseVeredicte: 1 });
});

test('una fila declinada pel model no es compta al veredicte', async function () {
  var crida = async function () {
    return { titol: 'Concert', descripcio_ca: '', descripcio_fr: '', veredicte: 'entra', regla: 'R6' };
  };
  var resultat = await passada.tradueixLot([filaFrancesa('CONCERT')], configAmb(crida));

  assert.equal(resultat.files.length, 0);
  assert.deepEqual(resultat.informe.veredictes, { entra: 0, dubte: 0, fora: 0, senseVeredicte: 0 });
});

test('la nota amb veredicte passa per filaSegura() sense cap canvi', async function () {
  var resultat = await passada.tradueixLot([filaFrancesa('CONCERT')], configAmb(cridaQueDiu('dubte', 'R2')));
  var fila = resultat.files[0];

  assert.equal(segura.filaSegura(fila, 'adt66').nota_curador, fila.nota_curador);
});


// --- El missatge i el criteri -----------------------------------------------

// El missatge sencer d'una fila, tal com el llegeix el model: un bloc darrere
// l'altre.
function textDelMissatge(fila, criteri) {
  return passada.construeixMissatge(fila, criteri)
    .map(function (bloc) { return bloc.text; })
    .join('');
}

test('el bloc que Anthropic desa és idèntic per a dues files diferents', function () {
  var altra = filaFrancesa('EXPOSITION');
  altra.municipi = 'Prada';
  altra.imatge_url = 'https://res.cloudinary.com/x/image/upload/cartell.webp';
  altra.descripcio_fr = 'Une autre description.';

  var primer = passada.construeixMissatge(filaFrancesa('CONCERT'), 'criteri');
  var segon = passada.construeixMissatge(altra, 'criteri');

  assert.equal(primer.length, 2);
  assert.deepEqual(primer[0], segon[0]);
  assert.deepEqual(primer[0].cache_control, { type: 'ephemeral' });
  assert.equal(primer[1].cache_control, undefined);
  assert.notEqual(primer[1].text, segon[1].text);
});

test('el missatge porta el criteri sencer al davant i la fitxa amb el context', function () {
  var criteri = passada.llegeixCriteriEditorial(passada.RUTA_CRITERI_EDITORIAL);
  var missatge = textDelMissatge(filaFrancesa('CONCERT'), criteri);

  assert.equal(missatge.indexOf('CRITERI:\n'), 0);
  assert.ok(missatge.indexOf(criteri) > 0);
  assert.ok(missatge.indexOf('## El principi') > 0);
  assert.ok(missatge.indexOf('FI DEL CRITERI') > missatge.indexOf('## El principi'));
  assert.ok(missatge.indexOf('FITXA:') > missatge.indexOf('FI DEL CRITERI'));
  assert.ok(missatge.indexOf('ORGANITZADOR: Comité des fêtes') > missatge.indexOf('FITXA:'));
  assert.ok(missatge.indexOf('LLOC: Salle des fêtes') > missatge.indexOf('FITXA:'));
  assert.ok(missatge.indexOf('CATEGORIA: Música') > missatge.indexOf('FITXA:'));
  assert.ok(missatge.indexOf('IMATGE: no') > missatge.indexOf('FITXA:'));
});

test('IMATGE diu «sí» quan la fila porta imatge', function () {
  var fila = filaFrancesa('CONCERT');
  fila.imatge_url = 'https://res.cloudinary.com/x/image/upload/cartell.webp';
  var missatge = textDelMissatge(fila, 'criteri');
  assert.ok(missatge.indexOf('IMATGE: sí') > missatge.indexOf('FITXA:'));
});

test('el criteri és el document del repositori', function () {
  var esperat = fs.readFileSync(path.join(__dirname, '..', 'docs', 'CRITERI-EDITORIAL.md'), 'utf8');
  assert.equal(passada.llegeixCriteriEditorial(passada.RUTA_CRITERI_EDITORIAL), esperat);
});

test('sense el document, la lectura llança', function () {
  assert.throws(function () {
    passada.llegeixCriteriEditorial(path.join(__dirname, 'no-hi-es', 'CRITERI.md'));
  }, /no es pot llegir el criteri editorial/);
});
