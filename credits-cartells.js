// =========================================================================
// CREDITS-CARTELLS — quins cartells es poden ensenyar, i amb quin crèdit (D-30)
//
// Un cartell surt al web si se sap d'on ve:
//   - el va enviar o publicar l'entitat de l'acte: surt sense crèdit;
//   - és de l'ADT66 i DATAtourisme en dona l'autor: surt amb el crèdit, la font
//     i la data d'actualització, que són la condició de la Licence Ouverte 2.0.
// Qualsevol altre cartell no surt: l'acte hi és igualment, amb la icona de la
// seva categoria. El dia que DATAtourisme en dona el crèdit, torna sol.
//
// QUI HO DECIDEIX. `credits-cartells.json`, que `eines/busca-credits.js` refà
// cada dia i després de cada publicació. No és cap estat: surt sencer
// d'`events.json`, de `pendents.json` i de DATAtourisme, i si s'esborra es torna
// a fer. Una entrada per cartell:
//   { cartell, origen, credit, actualitzat }
//   cartell      el nom del fitxer (nomDeCartell(), cartells-retirats.js)
//   origen       'entitat' o 'datatourisme'
//   credit       l'autor de la foto, sense el «©»; '' si és d'una entitat
//   actualitzat  'AAAA-MM-DD', la data que en dona DATAtourisme; '' si no
//
// Un acte publicat amb `origen: 'entitat'` a events.json no espera el fitxer:
// el seu cartell surt de seguida.
//
// Si el fitxer de crèdits no es pot llegir, només surten aquests últims: davant
// del dubte, la icona.
//
// El curador fa servir la mateixa regla (potSortirElCartell()) per no copiar a
// Cloudinary un cartell que el web no ensenyaria (D-31).
//
//   navegador   <script src="credits-cartells.js"> després de
//               cartells-retirats.js i abans de seleccio.js, app.js i curador.js
//   Node        require('./credits-cartells.js'), per `module.exports` del final
//
// Proves: proves/cartells-amb-credit.test.js.
// =========================================================================


// A Node, nomDeCartell() no és global: el portem de cartells-retirats.js.
if (typeof module !== 'undefined' && module.exports) {
  var nomDeCartell = require('./cartells-retirats.js').nomDeCartell;
}


// ------------------------------------------------------------- constants

// La font i la llicència, tal com la Licence Ouverte 2.0 demana de citar-les.
var FONT_DELS_CREDITS = 'Pyrénées-Orientales Tourisme, DATAtourisme (Licence Ouverte 2.0)';


// ------------------------------------------------------------- funcions

// Torna una llista nova d'actes amb la regla aplicada. A l'acte d'un cartell amb
// crèdit hi afegeix `credit_cartell` i `credit_actualitzat`; a l'acte d'un
// cartell que no pot sortir li buida `imatge_url` i hi posa
// `cartell_amagat: 'si'`. Cap d'aquests tres camps no es desa enlloc.
function aplicaCredits(actes, credits) {
  var perCartell = {};
  credits.forEach(function (entrada) {
    perCartell[entrada.cartell] = entrada;
  });
  return actes.map(function (acte) {
    if (!acte.imatge_url || acte.origen === 'entitat') {
      return acte;
    }
    return acteAmbCredit(acte, perCartell[nomDeCartell(acte.imatge_url)]);
  });
}

// Un acte segons l'entrada del seu cartell (undefined si no en té).
function acteAmbCredit(acte, entrada) {
  if (entrada === undefined) {
    return Object.assign({}, acte, { imatge_url: '', cartell_amagat: 'si' });
  }
  if (entrada.origen === 'entitat') {
    return acte;
  }
  return Object.assign({}, acte, {
    credit_cartell: entrada.credit,
    credit_actualitzat: entrada.actualitzat
  });
}

// Diu si el web ensenyaria el cartell d'aquest acte. Sense cartell, no.
function potSortirElCartell(acte, credits) {
  if (!acte.imatge_url) {
    return false;
  }
  return aplicaCredits([acte], credits)[0].imatge_url !== '';
}

// L'autor de la foto, per posar al costat de la miniatura; '' si no cal.
function textDelCredit(acte) {
  if (!acte.credit_cartell) {
    return '';
  }
  return 'Foto · Photo © ' + acte.credit_cartell;
}

// La font i la data, per al visor, sota el crèdit; '' si no cal.
function textDeLaFont(acte) {
  if (!acte.credit_cartell) {
    return '';
  }
  var text = 'Font · Source : ' + FONT_DELS_CREDITS;
  if (acte.credit_actualitzat) {
    text += ', ' + acte.credit_actualitzat.split('-').reverse().join('/');
  }
  return text;
}


// ---------------------------------------------------------------- per a Node

// Al navegador `module` no existeix i tot el de dalt ja és global.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    aplicaCredits: aplicaCredits,
    potSortirElCartell: potSortirElCartell,
    textDelCredit: textDelCredit,
    textDeLaFont: textDeLaFont
  };
}
