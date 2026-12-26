// =========================================================================
// CARTELL-PETIT — la còpia petita del cartell, per a les miniatures (D-28)
//
// El web ensenya els cartells en requadres d'entre 44 i 136 px, i el fitxer
// desat a Cloudinary en fa fins a 800 d'ample. Aquí es demana a Cloudinary una
// còpia quadrada de 300 px, escrivint la mida dins l'adreça. Cloudinary la fa
// el primer cop que algú la demana i la guarda: compta una transformació per
// cartell, i prou. El visor continua obrint el cartell sencer.
//
// PER QUÈ UNA SOLA MIDA. Cada mida diferent és una altra transformació, i el
// pla gratuït les compta. Si canvies MIDA_CARTELL_PETIT, Cloudinary torna a
// fer totes les còpies: no la canviïs sovint.
//
// `events.json` no en sap res: hi ha sempre l'adreça del cartell sencer.
//
//   navegador   <script src="cartell-petit.js"> abans de seleccio.js i app.js
//   Node        require('./cartell-petit.js'), per `module.exports` del final
//
// Proves: proves/miniatures.test.js.
// =========================================================================


// ------------------------------------------------------------- constants

// El requadre més gran fa 136 px; en una pantalla de mòbil de densitat 2 en
// són 272.
var MIDA_CARTELL_PETIT = 300;

// El començament de les adreces que Cloudinary sap redimensionar.
var INICI_CLOUDINARY = 'https://res.cloudinary.com/';

// El tros d'adreça darrere del qual es posa la mida.
var TROS_PUJADA = '/image/upload/';


// ------------------------------------------------------------- funcions

// Torna l'adreça de la còpia petita: quadrada, retallada pel centre (com fa
// `object-fit: cover`) i mai engrandida (`c_lfill`). Una adreça que no és de
// Cloudinary torna tal com és.
function urlCartellPetit(url) {
  if (url.indexOf(INICI_CLOUDINARY) !== 0) {
    return url;
  }
  var posicio = url.indexOf(TROS_PUJADA);
  if (posicio === -1) {
    return url;
  }
  var tall = posicio + TROS_PUJADA.length;
  var mida = 'c_lfill,h_' + MIDA_CARTELL_PETIT + ',w_' + MIDA_CARTELL_PETIT + '/';
  return url.slice(0, tall) + mida + url.slice(tall);
}

// Posa la còpia petita a un <img>. Si no arriba (per exemple, perquè s'ha
// esgotat la quota de transformacions), hi posa el cartell sencer, un sol cop.
function posaCartellPetit(imatge, url) {
  var petit = urlCartellPetit(url);
  var jaProvat = false;
  imatge.addEventListener('error', function () {
    if (jaProvat || petit === url) {
      return;
    }
    jaProvat = true;
    imatge.src = url;
  });
  imatge.src = petit;
}


// ---------------------------------------------------------------- per a Node

// Al navegador `module` no existeix i tot el de dalt ja és global.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    urlCartellPetit: urlCartellPetit,
    posaCartellPetit: posaCartellPetit
  };
}
