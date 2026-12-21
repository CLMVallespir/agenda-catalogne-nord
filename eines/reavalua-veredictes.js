// =========================================================================
// REAVALUA ELS VEREDICTES — eina d'un sol ús (ENC-022, 21 de desembre de 2026)
//
// Torna a demanar el veredicte editorial (D-22) per a les files de l'ADT66
// que el curador JA HA DECIDIT, amb el prompt i el criteri d'avui, i el
// compara amb el veredicte antic i amb la decisió. Serveix per saber si un
// canvi de prompt o de criteri millora el veredicte sense esperar una passada.
//
// NO ESCRIU RES. Llegeix `pendents.json` del disc (el checkout del workflow).
// Estats que tracta: només `publicat` i `rebutjat`, filtrats amb `===`; la
// resta no es llegeix.
//
// Límit: les MAX_FILES més recents, amb una pausa entre crides. Cost: com una
// traducció, uns 0,005 $ per fila al pitjor cas.
//
// Ús (al workflow reavalua-veredictes.yml, que porta la clau):
//   node eines/reavalua-veredictes.js
// S'esborra, amb el seu workflow, quan el resultat és a NOTES.md (D-06).
// =========================================================================

var fs = require('fs');
var path = require('path');
var passada = require('./sincronitza-programada.js');

var MAX_FILES = 200;
var PAUSA_MS = 2000;
var PATRO_VEREDICTE = /Veredicte del model: (entra|dubte|fora)/;

// ------------------------------------------------------------
// Les files decidides que porten un veredicte, les més recents primer.
// ------------------------------------------------------------
function filesDecidides(dades) {
  var triades = [];
  for (var i = 0; i < dades.length; i++) {
    var fila = dades[i];
    var decidida = fila.estat === 'publicat' || fila.estat === 'rebutjat';
    var veredicte = String(fila.nota_curador || '').match(PATRO_VEREDICTE);
    if (decidida && veredicte) {
      triades.push({ fila: fila, antic: veredicte[1] });
    }
  }
  triades.sort(function (a, b) {
    return String(b.fila.data_entrada).localeCompare(String(a.fila.data_entrada));
  });
  return triades.slice(0, MAX_FILES);
}

// ------------------------------------------------------------
// Suma una fila a una taula veredicte × decisió.
// ------------------------------------------------------------
function compta(taula, veredicte, estat) {
  if (!taula[veredicte]) {
    taula[veredicte] = { publicat: 0, rebutjat: 0 };
  }
  taula[veredicte][estat]++;
}

// ------------------------------------------------------------
// Escriu una taula al registre.
// ------------------------------------------------------------
function escriuTaula(nom, taula) {
  console.log(nom);
  var noms = ['entra', 'dubte', 'fora', 'error'];
  for (var i = 0; i < noms.length; i++) {
    var t = taula[noms[i]];
    if (t) {
      console.log('  ' + noms[i] + ': publicades ' + t.publicat + ' · rebutjades ' + t.rebutjat);
    }
  }
}

// ------------------------------------------------------------
// Espera els mil·lisegons que se li diguin.
// ------------------------------------------------------------
function espera(ms) {
  return new Promise(function (resol) { setTimeout(resol, ms); });
}

// ------------------------------------------------------------
// El punt d'entrada: una crida per fila, i les dues taules al final.
// ------------------------------------------------------------
async function principal() {
  var clau = process.env.ANTHROPIC_API_KEY || '';
  if (clau === '') {
    console.error('ATENCIÓ: falta el secret ANTHROPIC_API_KEY.');
    process.exitCode = 1;
    return;
  }

  var criteri = passada.llegeixCriteriEditorial(passada.RUTA_CRITERI_EDITORIAL);
  var dades = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'pendents.json'), 'utf8'));
  var triades = filesDecidides(dades);
  var antiga = {};
  var nova = {};
  var canvis = [];

  console.log('files decidides amb veredicte: ' + triades.length);

  for (var i = 0; i < triades.length; i++) {
    var fila = triades[i].fila;
    var ara = 'error';
    try {
      var camps = await passada.demanaTraduccioClaude(fila, clau, criteri);
      if (passada.notaDeVeredicte(camps) !== '') {
        ara = camps.veredicte;
      }
    } catch (error) {
      console.log('  crida fallida: ' + String(error.message).slice(0, 200));
    }
    compta(antiga, triades[i].antic, fila.estat);
    compta(nova, ara, fila.estat);
    if (ara !== triades[i].antic) {
      canvis.push(triades[i].antic + ' -> ' + ara + ' (' + fila.estat + ') ' + fila.titol + ' · ' + fila.municipi);
    }
    if (i < triades.length - 1) {
      await espera(PAUSA_MS);
    }
  }

  console.log('');
  escriuTaula('VEREDICTE ANTIC × DECISIÓ', antiga);
  escriuTaula('VEREDICTE NOU × DECISIÓ', nova);
  console.log('');
  console.log('CANVIS (' + canvis.length + ')');
  for (var j = 0; j < canvis.length; j++) {
    console.log('  ' + canvis[j]);
  }
}

if (process.argv[1] && process.argv[1].indexOf('reavalua-veredictes') !== -1) {
  principal().catch(function (error) {
    console.error('Ha fallat: ' + error.message);
    process.exitCode = 1;
  });
}
