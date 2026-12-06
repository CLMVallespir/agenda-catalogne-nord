// ---------------------------------------------------------------------------
// REGENERA LA FOTOGRAFIA DEL DOM DEL WEB PÚBLIC
//
// Pinta els escenaris d'`ESCENARIS_DOM` (`proves/web-public-pagina.js`) amb el
// codi d'ara i els desa a `proves/dades/web-public-dom.txt`, que
// `proves/web-public.test.js` compara amb el que la pàgina pinta.
//
// Només s'executa en un encàrrec que canvia el que es veu a posta, i el
// commit ho diu. Mai en una refactorització.
//
// Ús: node proves/regenera-dom-web-public.js
// ---------------------------------------------------------------------------

var fs = require('fs');
var pagina = require('./web-public-pagina.js');

// Escriu la fotografia i diu quantes línies té.
async function regenera() {
  var text = await pagina.fotografiaDom();
  fs.writeFileSync(pagina.FITXER_DOM, text);
  console.log('Desat ' + pagina.FITXER_DOM + ': ' + text.split('\n').length + ' línies.');
}

regenera();
