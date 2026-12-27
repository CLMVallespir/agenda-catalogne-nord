// =========================================================================
// CARTELLS-RETIRATS — els cartells que el web no ha d'ensenyar (D-29)
//
// Quan algú demana que en traiem la imatge, o quan no en sabem l'origen, el
// nom del fitxer va a la llista d'aquí sota: l'acte continua sortint, amb la
// icona de la seva categoria en lloc del cartell.
//
// COM S'HI AFEGEIX UN: a l'adreça del cartell, el tros de darrere de l'última
// barra, sense l'extensió («.webp»). El fitxer continua sent a Cloudinary fins
// que algú l'hi esborra: aquí només es deixa d'ensenyar.
//
// `events.json` no es toca: només l'escriu el curador. El portal viu.clm.cat
// té la seva llista, `sense_imatge` a lloc/retirats.json (repositori clm-web).
//
//   navegador   <script src="cartells-retirats.js"> abans d'app.js
//   Node        require('./cartells-retirats.js'), per `module.exports` del final
//
// Proves: proves/cartells-que-no-surten.test.js.
// =========================================================================


// ------------------------------------------------------------- constants

var CARTELLS_RETIRATS = [
  'pmr-0720bis11x17-c-mah-rigaud-p-marchesan_zfowsc',
  'ZEBU-PHOTO_cbewgg',
  'EXPO---Dali-au-Musee-d-Art-Hyacinthe-Rigaud_phchzz',
  'jeux-de-societe-adobestock_lzb2fn',
  '-1049008_xadsk2',
  'Niki-de-Saint-Phalle---Janvier-2027---Eus---A4_m5a5cu',
  'Chanteur_eexwaw'
];


// ------------------------------------------------------------- funcions

// El nom del fitxer d'un cartell: darrere de l'última barra, sense els
// paràmetres (la miniatura de l'ADT66 en porta) ni l'extensió.
function nomDeCartell(url) {
  var fitxer = String(url || '').split('?')[0].split('/').pop();
  return fitxer.replace(/\.[a-z0-9]+$/i, '');
}

// Buida `imatge_url` dels actes que tenen un cartell retirat. Torna una llista
// nova; els actes que no canvien hi són tal com eren.
function treuCartellsRetirats(actes, retirats) {
  return actes.map(function (acte) {
    if (retirats.indexOf(nomDeCartell(acte.imatge_url)) === -1) {
      return acte;
    }
    return Object.assign({}, acte, { imatge_url: '' });
  });
}


// ---------------------------------------------------------------- per a Node

// Al navegador `module` no existeix i tot el de dalt ja és global.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CARTELLS_RETIRATS: CARTELLS_RETIRATS,
    nomDeCartell: nomDeCartell,
    treuCartellsRetirats: treuCartellsRetirats
  };
}
