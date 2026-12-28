// ---------------------------------------------------------------------------
// EL QUE EL TEXT DE L'ADT66 JA DIU, AL CAMP QUE LI TOCA (D-40)
//
// L'ADT66 deixa sovint buits l'organitzador, el lloc o la categoria, i ho diu
// dins de la descripció: «l'associació Val Llech organitza…». La crida que
// tradueix la fila ja llegeix aquest text, i en torna també els tres valors.
// Aquí es decideix què se n'escriu.
//
//   - NOMÉS S'OMPLE EL QUE FALTA. El que ha dit l'ADT66 no es canvia mai, amb
//     dues excepcions: a una adreça sola s'hi posa el nom del local al davant,
//     i un «Teatre» posat per defecte es pot corregir.
//   - L'ORGANITZADOR I EL LLOC HAN DE SER AL TEXT, lletra per lletra. Si el
//     model diu un nom que no hi és, no s'escriu: se l'ha inventat.
//   - EL CURADOR HO SAP: cada camp omplert deixa una frase a `nota_curador`.
//
// No crida cap model i no llegeix cap fitxer. Les proves són a
// proves/buits-que-el-text-omple.test.js.
// ---------------------------------------------------------------------------

var dedup = require('./dedup-esdeveniments.js');
var segura = require('./fila-segura.js');


// --- Constants --------------------------------------------------------------

// Un nom més curt que això surt a qualsevol text per casualitat. De tres n'hi ha
// de bons: «JOP», el club de rugbi de Prada.
var MINIM_LLETRES_NOM = 3;

// Un lloc que comença així és una adreça, i no diu com es diu el local.
var COMENCA_COM_UNA_ADRECA =
  /^(\d|(rue|avenue|av|ave|boulevard|bd|blv|place|impasse|imp|route|rte|allee|allees|chemin|quai|carrer|placa|avinguda)\b)/;

// El tros de l'avís de categoriaDeProduccio() (mapeja-adt66.js) quan posa
// «Teatre» sense saber-ho. La prova comprova que l'avís encara el porta.
var TEATRE_PER_DEFECTE = 'es posa Teatre per defecte';

var AVIS_ORGANITZADOR = 'Organitzador tret del text de l\'ADT66: comproveu-lo.';
var AVIS_LLOC = 'Nom del lloc tret del text de l\'ADT66: comproveu-lo.';
var AVIS_CATEGORIA = 'Categoria triada per un model: comproveu-la.';


// --- La peça ----------------------------------------------------------------

// ------------------------------------------------------------
// Omple els buits de la fila amb el que ha tornat el model. `text` és el títol
// i la descripció de l'ADT66 abans de traduir-los. Modifica la fila i torna la
// llista dels camps que ha escrit.
// ------------------------------------------------------------
function completaDelText(fila, camps, text) {
  var escrits = [];

  if (posaOrganitzador(fila, camps.organitzador, text)) {
    escrits.push('associacio');
  }
  if (posaLloc(fila, camps.lloc, text)) {
    escrits.push('lloc');
  }
  if (posaCategoria(fila, camps.categoria)) {
    escrits.push('categoria');
  }
  return escrits;
}

// ------------------------------------------------------------
// Escriu l'organitzador si no n'hi havia cap i el text el diu.
// ------------------------------------------------------------
function posaOrganitzador(fila, nom, text) {
  return esAlText(nom, text) && posaNomDOrganitzador(fila, nom, AVIS_ORGANITZADOR);
}

// ------------------------------------------------------------
// Escriu el nom del local si el text el diu.
// ------------------------------------------------------------
function posaLloc(fila, nom, text) {
  return esAlText(nom, text) && posaNomDeLloc(fila, nom, AVIS_LLOC);
}

// ------------------------------------------------------------
// Escriu un organitzador on no n'hi havia cap, amb l'avís al curador. La fa
// servir també la lectura del cartell (llegeix-cartell.js). Diu si l'ha escrit.
// ------------------------------------------------------------
function posaNomDOrganitzador(fila, nom, avis) {
  if (fila.associacio !== '') {
    return false;
  }
  fila.associacio = segura.campSegur('associacio', nom.trim());
  avisa(fila, avis);
  return true;
}

// ------------------------------------------------------------
// Escriu el nom del local si no hi havia cap lloc, o el posa davant de
// l'adreça si només hi havia l'adreça. El poble sol no és cap lloc. També la fa
// servir llegeix-cartell.js. Diu si l'ha escrit.
// ------------------------------------------------------------
function posaNomDeLloc(fila, nom, avis) {
  if (normalitza(nom) === normalitza(fila.municipi)) {
    return false;
  }

  var lloc = '';
  if (fila.lloc === '') {
    lloc = nom.trim();
  } else if (esNomesAdreca(fila.lloc) && !esNomesAdreca(nom) && !conte(fila.lloc, nom)) {
    lloc = nom.trim() + ', ' + fila.lloc;
  } else {
    return false;
  }

  fila.lloc = segura.campSegur('lloc', lloc);
  avisa(fila, avis);
  return true;
}

// ------------------------------------------------------------
// Escriu la categoria si no n'hi havia cap, o si era un «Teatre» per defecte.
// ------------------------------------------------------------
function posaCategoria(fila, categoria) {
  var bona = segura.valorPermes(categoria, segura.CATEGORIA_VALUES);
  var perDefecte = fila.categoria === 'Teatre' &&
    fila.nota_curador.indexOf(TEATRE_PER_DEFECTE) !== -1;

  if (bona === '' || bona === fila.categoria || (fila.categoria !== '' && !perDefecte)) {
    return false;
  }
  fila.categoria = bona;
  avisa(fila, AVIS_CATEGORIA);
  return true;
}


// --- Les peces petites ------------------------------------------------------

// ------------------------------------------------------------
// Afegeix una frase a la nota, darrere del que ja hi hagi.
// ------------------------------------------------------------
function avisa(fila, frase) {
  fila.nota_curador = dedup.ajuntaNotes(fila.nota_curador, frase);
}

// ------------------------------------------------------------
// Diu si el nom és al text. No compten les majúscules, els accents ni els signes.
// ------------------------------------------------------------
function esAlText(nom, text) {
  if (typeof nom !== 'string' || normalitza(nom).length < MINIM_LLETRES_NOM) {
    return false;
  }
  return conte(text, nom);
}

// ------------------------------------------------------------
// Diu si `text` conté `tros` com a paraules senceres.
// ------------------------------------------------------------
function conte(text, tros) {
  return (' ' + normalitza(text) + ' ').indexOf(' ' + normalitza(tros) + ' ') !== -1;
}

// ------------------------------------------------------------
// Diu si un lloc és només una adreça («4 Rue de l'Église»). «Musée Rigaud, 21
// rue Mailly» no ho és: comença pel nom.
// ------------------------------------------------------------
function esNomesAdreca(lloc) {
  return COMENCA_COM_UNA_ADRECA.test(normalitza(lloc));
}

// ------------------------------------------------------------
// Minúscules, sense accents, i tot el que no és lletra ni xifra, un espai.
// ------------------------------------------------------------
function normalitza(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}


module.exports = {
  completaDelText: completaDelText,
  posaNomDOrganitzador: posaNomDOrganitzador,
  posaNomDeLloc: posaNomDeLloc,
  avisa: avisa,
  conte: conte,
  normalitza: normalitza,
  esNomesAdreca: esNomesAdreca,
  AVIS_ORGANITZADOR: AVIS_ORGANITZADOR,
  TEATRE_PER_DEFECTE: TEATRE_PER_DEFECTE
};
