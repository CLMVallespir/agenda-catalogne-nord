// ---------------------------------------------------------------------------
// AVISOS DE PUBLICATS — l'ADT66 ha canviat o retirat un acte que dura (D-17)
//
// Una sola feina: mirar si el flux de l'ADT66 diu una altra cosa que un acte
// ja publicat, i preparar-ne un AVÍS per a la cua. No aplica res: qui aplica
// el canvi és el curador, a la pestanya «Activitats recurrents» (D-16).
//
//   - Codi pur. No llegeix ni escriu cap fitxer i no crida cap API: les
//     llistes les passa la passada de l'Action (sincronitza-programada.js),
//     que és qui escriu els avisos a pendents.json amb la resta de files.
//   - **events.json NO S'ESCRIU MAI DES D'AQUÍ.** Es llegeix i prou.
//
// QUINS ACTES MIRA. Només els que el curador pot corregir a la pestanya de
// D-16: els que duren (esActeQueDura() de curador-cua.js) i que encara no
// han passat (esCaducada()). Un acte puntual publicat no té on corregir-se, i
// avisar-ne seria posar feina que no es pot fer.
//
// COM TROBA L'ACTE. Cada fila `publicat` de pendents.json porta el tag
// [ADT66 id: …]; l'acte d'events.json és el que té el mateix `id` + `titol` +
// `municipi` (CLAUDE.md §4). Si el curador hi ha canviat el títol, la data
// d'inici o el municipi a la pestanya de D-16, la parella es perd i aquell
// acte ja no rep avisos: el propietari ho va acceptar el 7 de desembre de 2026.
//
// DOS AVISOS:
//   - ACTUALITZACIÓ: un camp que ve de la font (CAMPS_COMPARATS) diu una
//     altra cosa al flux. Un valor buit al flux no és cap canvi, és una
//     absència. En una recurrent (`periodicitat` plena) les dates no es
//     comparen: el flux en dona la propera ocurrència i el curador hi ha posat
//     l'interval amb «+3 mesos», i serien un fals avís cada setmana.
//   - RETIRADA: el tag ja no és al flux. Pot ser una anul·lació o que la font
//     l'ha acabat abans que nosaltres; ho decideix el curador. Amb el flux buit
//     no se'n fa cap: seria una baixada fallida, no cent retirades.
//
// UN AVÍS NO ES REPETEIX. Si a la cua ja hi ha una fila —en qualsevol estat—
// amb el mateix tag, la mateixa marca i els mateixos valors nous, ja s'ha
// avisat: si el curador l'ha rebutjada, aquella fila és la memòria del «no»,
// com la de tota fila rebutjada (CLAUDE.md §4).
//
// EL FRE (en lloc d'una passada en sec a mà, decisió del propietari del 7 de
// desembre). Més de MAX_AVISOS_PER_PASSADA avisos en una passada no és un
// canvi de la font, és soroll (un format que ha canviat, una baixada a mitges):
// no se n'escriu cap, el registre diu quins haurien sortit i el run surt en
// vermell. Els actes que duren publicats són una desena.
//
// L'AVÍS ÉS UNA FILA. Una còpia dels disset camps públics de l'acte publicat,
// amb els valors nous del flux, i una nota que diu què ha canviat. Passa per
// filaSegura() com tota fila d'una porta. Els textos en català són els de
// l'acte publicat: cap crida a Claude.
//
// ESTATS. Llegeix pendents.json: tracta les files `estat === 'publicat'` (per
// trobar l'acte) i, per no repetir un avís, les files de qualsevol estat que
// portin la marca d'un avís. Totes les files que torna són `pendent`.
//
// Proves: node eines/avisos-de-publicats.js
// ---------------------------------------------------------------------------

var identificador = require('./adt66-identificador.js');
var segura = require('./fila-segura.js');
var cuaDelCurador = require('../curador-cua.js');


// --- Constants --------------------------------------------------------------

// Més avisos que aquests en una passada és soroll: no se n'escriu cap.
var MAX_AVISOS_PER_PASSADA = 5;

// Els camps que venen de la font i que el curador no sol tocar.
var CAMPS_COMPARATS = ['data_inici', 'data_fi', 'hora', 'lloc', 'municipi'];

// En una recurrent, les dates del flux són la propera ocurrència: no es comparen.
var CAMPS_COMPARATS_RECURRENT = ['hora', 'lloc', 'municipi'];

// Les marques de la nota. Sense claudàtors: filaSegura() els treu (CLAUDE.md §4).
var MARCA_ACTUALITZACIO = 'ACTUALITZACIÓ ADT66';
var MARCA_RETIRADA = 'RETIRADA ADT66';

// El que el curador ha de fer amb l'avís, al final de cada nota.
var INSTRUCCIO = 'Aplica-ho a «Activitats recurrents» i rebutja aquest avís; ' +
  'si no vols el canvi, rebutja\'l i no tornarà. No el publiquis: seria un duplicat.';

// Els disset camps públics, en l'ordre del §4.
var CAMPS_PUBLICS = segura.CAMPS.slice(0, 17);


// --- La peça ----------------------------------------------------------------

// ------------------------------------------------------------
// Els avisos d'una passada. `filesDelFlux` són les files mapejades de TOTES
// les ofertes del flux (abans de cap criteri: una oferta exclosa no ha estat
// retirada). Torna { files, possibles, frenat }: `files` és el que s'ha
// d'encuar (buit si el fre ha saltat) i `possibles`, tots els avisos trobats,
// per al registre.
// ------------------------------------------------------------
function avisosDePublicats(filesDelFlux, cua, events, avui) {
  var flux = filesPerTag(filesDelFlux);
  var llistaCua = llistaSegura(cua);
  var llistaEvents = llistaSegura(events);
  var possibles = [];

  for (var i = 0; i < llistaCua.length; i++) {
    var avis = avisDUnaFila(llistaCua[i], flux, llistaCua, llistaEvents, avui);
    if (avis !== null) {
      possibles.push(avis);
    }
  }

  if (possibles.length > MAX_AVISOS_PER_PASSADA) {
    return { files: [], possibles: possibles, frenat: true };
  }
  return { files: possibles, possibles: possibles, frenat: false };
}

// ------------------------------------------------------------
// L'avís d'una fila de la cua, o null si no n'hi toca cap.
// ------------------------------------------------------------
function avisDUnaFila(fila, flux, cua, events, avui) {
  if (fila.estat !== 'publicat') {
    return null;
  }

  var tags = identificador.extreuIdentificadors(fila.nota_curador);
  if (tags.length === 0) {
    return null;
  }
  var tag = tags[0];

  var acte = acteDeLaFila(fila, events);
  if (acte === null) {
    return null;
  }
  if (!cuaDelCurador.esActeQueDura(acte) || cuaDelCurador.esCaducada(acte, avui)) {
    return null;
  }

  if (flux.buit) {
    return null;
  }

  if (!flux.perTag.has(tag)) {
    return avisDeRetirada(acte, tag, cua);
  }
  return avisDActualitzacio(acte, flux.perTag.get(tag), tag, cua);
}

// ------------------------------------------------------------
// L'avís de retirada, o null si ja se n'havia avisat.
// ------------------------------------------------------------
function avisDeRetirada(acte, tag, cua) {
  if (jaAvisat(cua, tag, MARCA_RETIRADA, {})) {
    return null;
  }
  var nota = MARCA_RETIRADA + ' · l\'oferta ja no és al flux: pot ser una ' +
    'anul·lació, o que la font l\'ha acabat abans. ' + INSTRUCCIO;
  return construeixAvis(acte, {}, tag, nota);
}

// ------------------------------------------------------------
// L'avís d'actualització, o null si no ha canviat res o ja se n'havia avisat.
// ------------------------------------------------------------
function avisDActualitzacio(acte, delFlux, tag, cua) {
  var canvis = campsCanviats(acte, delFlux);
  if (Object.keys(canvis).length === 0) {
    return null;
  }
  if (jaAvisat(cua, tag, MARCA_ACTUALITZACIO, canvis)) {
    return null;
  }

  var parts = [];
  var noms = Object.keys(canvis);
  for (var i = 0; i < noms.length; i++) {
    parts.push(noms[i] + ': «' + textNet(acte[noms[i]]) + '» → «' + canvis[noms[i]] + '»');
  }
  var nota = MARCA_ACTUALITZACIO + ' · ' + parts.join('; ') + '. ' + INSTRUCCIO;
  return construeixAvis(acte, canvis, tag, nota);
}

// ------------------------------------------------------------
// Els camps que el flux diu diferent, com { camp: valorNou }. Un valor buit
// al flux no compta.
// ------------------------------------------------------------
function campsCanviats(acte, delFlux) {
  var camps = CAMPS_COMPARATS;
  if (textNet(acte.periodicitat) !== '') {
    camps = CAMPS_COMPARATS_RECURRENT;
  }

  var canvis = {};
  for (var i = 0; i < camps.length; i++) {
    var nou = textNet(delFlux[camps[i]]);
    if (nou !== '' && !diuElMateix(camps[i], nou, acte[camps[i]])) {
      canvis[camps[i]] = nou;
    }
  }
  return canvis;
}

// ------------------------------------------------------------
// Diu si dos valors d'un camp són el mateix. Al lloc no hi compten els espais
// ni la puntuació: «Palau\nPlaça», «PalauPlaça» i «Palau, Plaça» són el mateix
// local, escrit abans i després que llocDeProduccio() hi posés comes (D-36).
// ------------------------------------------------------------
function diuElMateix(camp, a, b) {
  if (camp === 'lloc') {
    return nomesLletres(a) === nomesLletres(b);
  }
  return textNet(a) === textNet(b);
}

// ------------------------------------------------------------
// El text sense espais ni puntuació, i en minúscules.
// ------------------------------------------------------------
function nomesLletres(valor) {
  return textNet(valor).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

// ------------------------------------------------------------
// Diu si a la cua ja hi ha un avís amb aquest tag, aquesta marca i aquests
// valors nous, en qualsevol estat.
// ------------------------------------------------------------
function jaAvisat(cua, tag, marca, canvis) {
  var noms = Object.keys(canvis);

  for (var i = 0; i < cua.length; i++) {
    var nota = textNet(cua[i].nota_curador);
    if (nota.indexOf(marca) === -1) {
      continue;
    }
    if (identificador.extreuIdentificadors(nota).indexOf(tag) === -1) {
      continue;
    }

    var igual = true;
    for (var j = 0; j < noms.length; j++) {
      if (!diuElMateix(noms[j], canvis[noms[j]], cua[i][noms[j]])) {
        igual = false;
      }
    }
    if (igual) {
      return true;
    }
  }
  return false;
}

// ------------------------------------------------------------
// La fila d'avís: els camps públics de l'acte, els valors nous al damunt, i
// el tag i la nota, passada per filaSegura().
// ------------------------------------------------------------
function construeixAvis(acte, canvis, tag, nota) {
  var bruts = {};
  for (var i = 0; i < CAMPS_PUBLICS.length; i++) {
    bruts[CAMPS_PUBLICS[i]] = acte[CAMPS_PUBLICS[i]];
  }

  var noms = Object.keys(canvis);
  for (var j = 0; j < noms.length; j++) {
    bruts[noms[j]] = canvis[noms[j]];
  }

  bruts.nota_curador = identificador.creaTagIdentificador(tag) + ' ' + nota;
  return segura.filaSegura(bruts, 'adt66');
}

// ------------------------------------------------------------
// L'acte d'events.json que fa parella amb una fila publicada (id + titol +
// municipi), o null.
// ------------------------------------------------------------
function acteDeLaFila(fila, events) {
  for (var i = 0; i < events.length; i++) {
    var acte = events[i] || {};
    if (acte.id === fila.id && acte.titol === fila.titol && acte.municipi === fila.municipi) {
      return acte;
    }
  }
  return null;
}

// ------------------------------------------------------------
// Les files del flux per tag, i si el flux era buit.
// ------------------------------------------------------------
function filesPerTag(filesDelFlux) {
  var llista = llistaSegura(filesDelFlux);
  var perTag = new Map();

  for (var i = 0; i < llista.length; i++) {
    var tag = identificador.extreuIdentificador(llista[i].nota_curador);
    if (tag !== null && tag !== '' && !perTag.has(tag)) {
      perTag.set(tag, llista[i]);
    }
  }
  return { perTag: perTag, buit: llista.length === 0 };
}

// Un valor com a text sense espais als extrems; el que no és text, ''.
function textNet(valor) {
  if (typeof valor !== 'string') {
    return '';
  }
  return valor.trim();
}

// Una llista, o una de buida si no ho és.
function llistaSegura(valor) {
  if (Array.isArray(valor)) {
    return valor;
  }
  return [];
}


// --- El que surt d'aquest fitxer --------------------------------------------

module.exports = {
  avisosDePublicats: avisosDePublicats,
  MAX_AVISOS_PER_PASSADA: MAX_AVISOS_PER_PASSADA,
  MARCA_ACTUALITZACIO: MARCA_ACTUALITZACIO,
  MARCA_RETIRADA: MARCA_RETIRADA
};


// --- Proves -----------------------------------------------------------------

// Una fila de prova amb els divuit camps; `extres` en canvia els que calgui.
function filaDeProva(extres) {
  var fila = {};
  for (var i = 0; i < segura.CAMPS.length; i++) {
    fila[segura.CAMPS[i]] = '';
  }
  fila.titol = 'Exposició de prova';
  fila.municipi = 'Ceret';
  fila.lloc = 'Museu';
  fila.data_inici = '2026-12-01';
  fila.data_fi = '2027-02-28';
  fila.hora = '10:00';
  fila.estat = 'publicat';
  var noms = Object.keys(extres || {});
  for (var j = 0; j < noms.length; j++) {
    fila[noms[j]] = extres[noms[j]];
  }
  fila.id = segura.creaId(fila.data_inici, fila.titol);
  return fila;
}

// El joc de prova: la fila publicada de la cua, l'acte d'events.json i la del flux.
function jocDeProva(acteExtres, fluxExtres) {
  var acte = filaDeProva(acteExtres);
  var publicada = JSON.parse(JSON.stringify(acte));
  publicada.nota_curador = '[ADT66 id: FMA000001]';
  var delFlux = filaDeProva(Object.assign({}, acteExtres, fluxExtres));
  delFlux.estat = 'pendent';
  delFlux.nota_curador = '[ADT66 id: FMA000001]';
  return { cua: [publicada], events: [acte], flux: [delFlux, filaDeProva({ nota_curador: '[ADT66 id: ALTRA]' })] };
}

// La bateria: torna el nombre de proves que fallen.
function bateria() {
  var avui = '2026-12-07';
  var fallades = 0;

  function comprova(nom, condicio) {
    console.log((condicio ? '  ok    ' : '  FALLA ') + nom);
    if (!condicio) {
      fallades++;
    }
  }

  var igual = jocDeProva({}, {});
  comprova('res de canviat, cap avís',
    avisosDePublicats(igual.flux, igual.cua, igual.events, avui).files.length === 0);

  var hora = jocDeProva({}, { hora: '18:00' });
  var r = avisosDePublicats(hora.flux, hora.cua, hora.events, avui);
  comprova('canvi d\'hora, un avís', r.files.length === 1);
  comprova('l\'avís porta l\'hora nova', r.files[0].hora === '18:00');
  comprova('l\'avís és pendent', r.files[0].estat === 'pendent');
  comprova('l\'avís porta el tag al davant',
    r.files[0].nota_curador.indexOf('[ADT66 id: FMA000001] ' + MARCA_ACTUALITZACIO) === 0);
  comprova('la nota diu el valor vell i el nou',
    r.files[0].nota_curador.indexOf('hora: «10:00» → «18:00»') !== -1);

  var repetit = jocDeProva({}, { hora: '18:00' });
  var avisVell = JSON.parse(JSON.stringify(r.files[0]));
  avisVell.estat = 'rebutjat';
  repetit.cua.push(avisVell);
  comprova('un avís rebutjat no torna',
    avisosDePublicats(repetit.flux, repetit.cua, repetit.events, avui).files.length === 0);

  var altreValor = jocDeProva({}, { hora: '20:00' });
  altreValor.cua.push(avisVell);
  comprova('un canvi nou després d\'un de rebutjat sí que avisa',
    avisosDePublicats(altreValor.flux, altreValor.cua, altreValor.events, avui).files.length === 1);

  var buit = jocDeProva({}, { hora: '' });
  comprova('un valor buit al flux no és cap canvi',
    avisosDePublicats(buit.flux, buit.cua, buit.events, avui).files.length === 0);

  var recurrent = jocDeProva({ periodicitat: 'cada dissabte' }, { data_inici: '2026-12-12', data_fi: '2026-12-12' });
  comprova('en una recurrent les dates no es comparen',
    avisosDePublicats(recurrent.flux, recurrent.cua, recurrent.events, avui).files.length === 0);

  var recurrentLloc = jocDeProva({ periodicitat: 'cada dissabte' }, { lloc: 'Plaça nova' });
  comprova('en una recurrent el lloc sí',
    avisosDePublicats(recurrentLloc.flux, recurrentLloc.cua, recurrentLloc.events, avui).files.length === 1);

  var allargada = jocDeProva({}, { data_fi: '2027-03-31' });
  comprova('una exposició allargada avisa',
    avisosDePublicats(allargada.flux, allargada.cua, allargada.events, avui).files.length === 1);

  var puntual = jocDeProva({ data_fi: '2026-12-01' }, { hora: '18:00' });
  comprova('un acte puntual no avisa',
    avisosDePublicats(puntual.flux, puntual.cua, puntual.events, avui).files.length === 0);

  var passat = jocDeProva({ data_inici: '2026-10-01', data_fi: '2026-11-30' }, { hora: '18:00' });
  comprova('un acte que ja ha passat no avisa',
    avisosDePublicats(passat.flux, passat.cua, passat.events, avui).files.length === 0);

  var retirat = jocDeProva({}, {});
  retirat.flux = [retirat.flux[1]];
  var rr = avisosDePublicats(retirat.flux, retirat.cua, retirat.events, avui);
  comprova('una oferta que ja no és al flux, avís de retirada',
    rr.files.length === 1 && rr.files[0].nota_curador.indexOf(MARCA_RETIRADA) !== -1);

  var retiratAvisat = jocDeProva({}, {});
  retiratAvisat.flux = [retiratAvisat.flux[1]];
  retiratAvisat.cua.push(rr.files[0]);
  comprova('una retirada ja avisada no torna',
    avisosDePublicats(retiratAvisat.flux, retiratAvisat.cua, retiratAvisat.events, avui).files.length === 0);

  var fluxBuit = jocDeProva({}, {});
  comprova('amb el flux buit, cap retirada',
    avisosDePublicats([], fluxBuit.cua, fluxBuit.events, avui).files.length === 0);

  var titolCanviat = jocDeProva({}, { hora: '18:00' });
  titolCanviat.events[0].titol = 'Títol corregit';
  comprova('sense parella a events.json (títol canviat), cap avís',
    avisosDePublicats(titolCanviat.flux, titolCanviat.cua, titolCanviat.events, avui).files.length === 0);

  var pendent = jocDeProva({}, { hora: '18:00' });
  pendent.cua[0].estat = 'pendent';
  comprova('una fila que no és publicat no avisa',
    avisosDePublicats(pendent.flux, pendent.cua, pendent.events, avui).files.length === 0);

  var molts = { cua: [], events: [], flux: [] };
  for (var k = 0; k <= MAX_AVISOS_PER_PASSADA; k++) {
    var joc = jocDeProva({ titol: 'Exposició número ' + k }, { hora: '18:00' });
    joc.cua[0].nota_curador = '[ADT66 id: FMA00' + k + ']';
    joc.flux[0].nota_curador = '[ADT66 id: FMA00' + k + ']';
    molts.cua.push(joc.cua[0]);
    molts.events.push(joc.events[0]);
    molts.flux.push(joc.flux[0]);
  }
  var frenat = avisosDePublicats(molts.flux, molts.cua, molts.events, avui);
  comprova('més de ' + MAX_AVISOS_PER_PASSADA + ' avisos: el fre salta i no n\'encua cap',
    frenat.frenat === true && frenat.files.length === 0 &&
    frenat.possibles.length === MAX_AVISOS_PER_PASSADA + 1);

  var events = [igual.events[0]];
  var copia = JSON.stringify(events);
  avisosDePublicats(hora.flux, hora.cua, events, avui);
  comprova('events.json no es toca', JSON.stringify(events) === copia);

  return fallades;
}

if (typeof process !== 'undefined' && process.argv && process.argv[1] &&
    process.argv[1].indexOf('avisos-de-publicats') !== -1) {
  console.log('Avisos de publicats — bateria');
  var fallades = bateria();
  console.log(fallades === 0 ? 'Tot en verd.' : fallades + ' proves fallen.');
  process.exitCode = fallades === 0 ? 0 : 1;
}
