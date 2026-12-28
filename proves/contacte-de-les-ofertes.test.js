// ---------------------------------------------------------------------------
// PROVES: EL CONTACTE I L'ENTRADA GRATUÏTA DE LES OFERTES DE L'ADT66 (D-36, D-39)
//
// Quin telèfon o correu es pot publicar, i com arriba a les descripcions. El
// que més importa és el que NO surt: el número d'un particular.
//
// Els noms i els números són inventats.
//
// Ús: node --test proves/contacte-de-les-ofertes.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var mapeig = require('../eines/mapeja-adt66.js');
var passada = require('../eines/sincronitza-programada.js');
var avisos = require('../eines/avisos-de-publicats.js');

var FIX = '04 68 00 00 01';
var MOBIL = '06 00 00 00 02';

// El contacte que surt d'aquests tres camps.
function contacte(qui, telefon, correu) {
  return mapeig.contacteDeLOferta({
    DETAILCONTACT: qui === null ? null : '<br /><strong>Contacter</strong> ' + qui,
    DETAILTELEPHONE: telefon === '' ? null : '<strong>T&eacute;l&eacute;phone :</strong> ' + telefon,
    DETAILCOURRIEL: correu === '' ? null : '<strong>Courriel :</strong> <a href="mailto:' + correu + '">' + correu + '</a>'
  });
}

test('una entitat: el telèfon que hi hagi i, si no, el correu', function () {
  assert.equal(contacte('ASSOCIATION DEL VENT', MOBIL, 'a@exemple.cat'), MOBIL);
  assert.equal(contacte('ASSOCIATION DEL VENT', '', 'Info@Exemple.cat'), 'info@exemple.cat');
  assert.equal(contacte('Madame, Monsieur SERVICE CULTURE', MOBIL, ''), MOBIL);
});

test('una persona: res, ni amb un fix', function () {
  assert.equal(contacte('Madame PROVA Maria', FIX, 'maria@exemple.cat'), '');
  assert.equal(contacte('MARIA PROVA', FIX, 'maria@exemple.cat'), '');
});

test('entitat amb una persona, taquilla o ningú: només un fix, i mai el correu', function () {
  ['ASSOCIATION DEL VENT - MARIA PROVA', 'BILLETTERIE', null].forEach(function (qui) {
    assert.equal(contacte(qui, FIX, 'maria@exemple.cat'), FIX, String(qui));
    assert.equal(contacte(qui, MOBIL, 'maria@exemple.cat'), '', String(qui));
  });
});

test('el telèfon es llegeix escrit de les maneres habituals', function () {
  ['0468000001', '04.68.00.00.01', '+33 4 68 00 00 01', '+33 (0)4 68 00 00 01', FIX + ' / ' + MOBIL].forEach(function (text) {
    assert.equal(contacte('CLUB DEL VENT', text, ''), FIX, text);
  });
  assert.equal(contacte('CLUB DEL VENT', '04 68', ''), '');
});

// Una fila ja traduïda i la seva oferta.
function parella(ca, telefon) {
  var fila = { descripcio_ca: ca, descripcio_fr: 'Un concert.', nota_curador: '[ADT66 id: FMAPROVA1]' };
  var oferta = { DETAILCONTACT: 'Contacter ASSOCIATION DEL VENT', DETAILTELEPHONE: telefon };
  return { fila: fila, mapejades: [{ fila: { nota_curador: '[ADT66 id: FMAPROVA1]' }, oferta: oferta }] };
}

test('el contacte va al final de les dues descripcions, i no es repeteix', function () {
  var p = parella('Un concert.', FIX);
  passada.afegeixContactes([p.fila], p.mapejades);
  assert.equal(p.fila.descripcio_ca, 'Un concert. Informació: ' + FIX + '.');
  assert.equal(p.fila.descripcio_fr, 'Un concert. Renseignements : ' + FIX + '.');

  var q = parella('Truqueu al 04.68.00.00.01.', FIX);
  passada.afegeixContactes([q.fila], q.mapejades);
  assert.equal(q.fila.descripcio_ca, 'Truqueu al 04.68.00.00.01.');

  var s = parella('Un concert', FIX);
  passada.afegeixContactes([s.fila], s.mapejades);
  assert.equal(s.fila.descripcio_ca, 'Un concert. Informació: ' + FIX + '.');

  var r = parella('Un concert.', '');
  passada.afegeixContactes([r.fila], r.mapejades);
  assert.equal(r.fila.descripcio_ca, 'Un concert.');
});

test('entrada gratuïta: només si l’ADT66 ho diu i la descripció no parla de preus', function () {
  function gratuita(marca, descripcio) {
    return mapeig.esEntradaGratuita({
      DETAILFETEPAYANTE: marca === null ? null :
        '<strong><br />Entr&eacute;e gratuite :</strong> ' + marca + '<span id="x"></span>',
      DETAILDESCRIPTIF: descripcio
    });
  }
  assert.equal(gratuita('oui', 'Un concert à la chapelle.'), true);
  assert.equal(gratuita('non', 'Un concert à la chapelle.'), false);
  assert.equal(gratuita(null, 'Un concert à la chapelle.'), false);
  assert.equal(gratuita('oui', 'Tarif : 4€, gratuit pour les résidents.'), false);
  assert.equal(gratuita('oui', 'Entrée libre.'), false);
  assert.equal(mapeig.esEntradaGratuita(null), false);
});

test('entrada gratuïta: a les dues descripcions, i d’una fusionada només si ho diuen totes', function () {
  function mapejada(tag, marca) {
    return { fila: { nota_curador: '[ADT66 id: ' + tag + ']' },
      oferta: { DETAILFETEPAYANTE: 'Entrée gratuite : ' + marca, DETAILDESCRIPTIF: 'Un concert' } };
  }
  function fila(nota, categoria) {
    return { nota_curador: nota, categoria: categoria || 'Música', descripcio_ca: 'Un concert', descripcio_fr: 'Un concert' };
  }
  var mapejades = [mapejada('FMAPROVA1', 'oui'), mapejada('FMAPROVA2', 'non'), mapejada('FMAPROVA3', 'oui')];
  var files = [fila('[ADT66 id: FMAPROVA1] [ADT66 id: FMAPROVA3]'), fila('[ADT66 id: FMAPROVA1] [ADT66 id: FMAPROVA2]'), fila(''),
    fila('[ADT66 id: FMAPROVA1]', 'Mercat')];
  passada.afegeixEntradaGratuita(files, mapejades);
  assert.equal(files[0].descripcio_ca, 'Un concert. Entrada gratuïta.');
  assert.equal(files[0].descripcio_fr, 'Un concert. Entrée gratuite.');
  assert.equal(files[1].descripcio_ca, 'Un concert');
  assert.equal(files[2].descripcio_ca, 'Un concert');
  assert.equal(files[3].descripcio_ca, 'Un concert');
});

test('un lloc que només canvia de comes no és cap actualització de l’ADT66', function () {
  // Els avisos que surten si el flux diu `llocNou` d'un acte publicat a `llocVell`.
  function quants(llocVell, llocNou) {
    var publicat = {
      id: '2026-06-01-expo', titol: 'Expo', municipi: 'Ceret', lloc: llocVell, hora: '', periodicitat: '',
      data_inici: '2026-06-01', data_fi: '2026-08-01', estat: 'publicat', nota_curador: '[ADT66 id: FMAPROVA1]'
    };
    var delFlux = Object.assign({}, publicat, { lloc: llocNou, estat: 'pendent' });
    return avisos.avisosDePublicats([delFlux], [publicat], [publicat], '2026-06-10').possibles.length;
  }
  assert.equal(quants('Palau\nPlaça Major', 'Palau, Plaça Major'), 0);
  assert.equal(quants('PalauPlaça Major', 'Palau, Plaça Major'), 0);
  assert.equal(quants('Palau', 'Sala nova'), 1);
});
