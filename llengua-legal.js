// ---------------------------------------------------------------------------
// LLENGUA DE LA PÀGINA LEGAL — mostra només el català o només el francès
//
// Només el carrega mencions-legals.html, al <head> i sense `defer`, com
// tema.js: la llengua s'ha d'aplicar abans que el navegador pinti res. Els dos
// botons encara no existeixen en aquell moment, i s'hi posen quan la pàgina ha
// acabat de llegir-se.
//
// Català per defecte, com a tot el lloc; francès si el visitant l'ha triat
// abans. La versió francesa fa fe igualment (vegeu la nota de la pàgina). Sense
// JavaScript no s'aplica res i la pàgina surt en les dues llengües alhora.
// ---------------------------------------------------------------------------

// La clau de localStorage on viu la tria.
var CLAU_LLENGUA_LEGAL = 'llengua-legal';

// La llengua que el visitant va triar la darrera vegada, o 'ca'.
function llenguaDesada() {
  try {
    if (localStorage.getItem(CLAU_LLENGUA_LEGAL) === 'fr') {
      return 'fr';
    }
  } catch (e) { /* sense localStorage: es queda en català */ }
  return 'ca';
}

// Aplica una llengua a la pàgina sencera: el CSS amaga l'altra.
function aplicaLlengua(llengua) {
  document.documentElement.setAttribute('data-llengua', llengua);
  document.documentElement.lang = llengua;
}

// Marca quin dels dos botons és l'actiu.
function marcaBotons(llengua) {
  ['ca', 'fr'].forEach(function (una) {
    var boto = document.getElementById('boto-llengua-' + una);
    boto.classList.toggle('actiu', una === llengua);
    boto.setAttribute('aria-pressed', una === llengua ? 'true' : 'false');
  });
}

// El visitant ha tocat un botó: aplica la llengua i la recorda.
function triaLlengua(llengua) {
  aplicaLlengua(llengua);
  marcaBotons(llengua);
  try {
    localStorage.setItem(CLAU_LLENGUA_LEGAL, llengua);
  } catch (e) { /* sense localStorage: la tria no es desa */ }
}

aplicaLlengua(llenguaDesada());

document.addEventListener('DOMContentLoaded', function () {
  marcaBotons(llenguaDesada());
  document.getElementById('boto-llengua-ca').addEventListener('click', function () { triaLlengua('ca'); });
  document.getElementById('boto-llengua-fr').addEventListener('click', function () { triaLlengua('fr'); });
});
