// =========================================================================
// MAPA — on passen els actes, poble per poble (D-18, ENC-017)
//
// Un cercle per poble, amb la mida segons el nombre d'actes que hi ha amb
// els filtres d'ara (tots menys el del poble mateix, perquè els altres
// pobles no desapareguin quan se'n tria un). Tocar un cercle filtra la
// llista per aquell poble (`?municipi=…` a l'adreça, com la resta de
// filtres); tocar una comarca, per la comarca (i treu el poble). En passar
// per sobre, la comarca s'inverteix i el poble mostra un globus.
//
// Sense coordenades a l'acte: el poble es busca pel camp `municipi` a la
// taula fixa de mapa-dades.js (226 comunes, català i francès). L'esquema no
// creix. Un acte amb un municipi que no hi és surt a la llista però no al
// mapa, i la nota del peu del mapa ho diu.
//
// Sense teseles ni biblioteques: un SVG fet aquí amb els contorns de les
// cinc comarques. Els colors són els del web (variables CSS de style.css).
//
// Els dos camins de càrrega són el mateix fitxer (el patró de seleccio.js):
//   navegador   <script src="mapa-dades.js"> i <script src="mapa.js">
//               després d'agenda-logica.js i abans d'app.js; app.js crida
//               configuraMapa() en arrencar i pintaMapa() a pintaTot()
//   Node        require('./mapa.js'), per `module.exports` del final
//
// Depèn d'agenda-logica.js (esdevenimentsFiltrats, normalitzaPoble,
// codiDePoble, nomActes) i de mapa-dades.js: al navegador són globals; a
// Node, require.
//
// Proves: proves/mapa-pobles.test.js (la lògica) i proves/web-public.test.js
// (la pàgina sencera).
// =========================================================================


// A Node, les funcions i les dades d'aquests dos fitxers no són globals: les
// portem. Al navegador aquest bloc no s'executa.
if (typeof module !== 'undefined' && module.exports) {
  var logicaAgenda = require('./agenda-logica.js');
  var esdevenimentsFiltrats = logicaAgenda.esdevenimentsFiltrats;
  var normalitzaPoble = logicaAgenda.normalitzaPoble;
  var codiDePoble = logicaAgenda.codiDePoble;
  var nomActes = logicaAgenda.nomActes;
  var dadesMapa = require('./mapa-dades.js');
  var MAPA_AMPLADA = dadesMapa.MAPA_AMPLADA;
  var MAPA_ALCADA = dadesMapa.MAPA_ALCADA;
  var MAPA_POBLES = dadesMapa.MAPA_POBLES;
  var ALIES_MANUALS = dadesMapa.ALIES_MANUALS;
  var MAPA_ETIQUETES = dadesMapa.MAPA_ETIQUETES;
  var MAPA_COMARQUES = dadesMapa.MAPA_COMARQUES;
}


// ------------------------------------------------------------- constants

// Radi d'un cercle, en unitats de l'SVG: RADI_MINIM per a un acte, i creix
// amb l'arrel quadrada del nombre (l'àrea és proporcional als actes).
var RADI_MINIM = 6;
var RADI_PER_ARREL = 2.6;

// Un cercle més petit que això no porta la xifra a dins (no hi cap).
var RADI_AMB_XIFRA = 9;

// On es recorda si el visitant ha obert o plegat el mapa (com el tema, a tema.js).
var CLAU_MAPA_OBERT = 'mapa-obert';

// A partir d'aquesta amplada (la de la barra de filtres sencera, ENC-012) el
// mapa surt obert d'entrada; per sota, plegat, perquè no empenyi la llista.
var AMPLADA_ESCRIPTORI = '(min-width: 48rem)';


// ----------------------------------------------------------------- índex

// L'índex «nom normalitzat → codi del poble», amb tots els noms coneguts de
// cada poble i les formes d'ALIES_MANUALS. Es fa un sol cop, en carregar.
function creaIndexPobles(pobles, alies) {
  var index = {};
  pobles.forEach(function (poble) {
    var codi = poble[0];
    poble[4].forEach(function (nom) {
      index[normalitzaPoble(nom)] = codi;
    });
  });
  Object.keys(alies).forEach(function (nom) {
    index[normalitzaPoble(nom)] = alies[nom];
  });
  return index;
}

// L'índex que fan servir els filtres (app.js el passa a agenda-logica.js).
var INDEX_POBLES = creaIndexPobles(MAPA_POBLES, ALIES_MANUALS);

// El poble de MAPA_POBLES que porta aquest codi, o null.
function pobleDelCodi(codi) {
  for (var i = 0; i < MAPA_POBLES.length; i++) {
    if (MAPA_POBLES[i][0] === codi) {
      return MAPA_POBLES[i];
    }
  }
  return null;
}


// -------------------------------------------------------------- recompte

// Compta els actes de cada poble amb tots els filtres menys el del poble.
// Torna { pobles: [{ codi, nom, x, y, nombre }], senseLloc: N }, els pobles
// de més a menys actes (i, a igualtat, per nom). El nom és la grafia que més
// fan servir els actes d'aquell poble, que és la que surt al web.
function comptaPerPoble(esdeveniments, estat, indexPobles) {
  var altres = {
    comarca: estat.comarca, municipi: '', categoria: estat.categoria,
    des: estat.des, fins: estat.fins, cerca: estat.cerca
  };
  var perCodi = {};
  var senseLloc = 0;
  esdevenimentsFiltrats(esdeveniments, altres, indexPobles).forEach(function (e) {
    var codi = codiDePoble(e.municipi, indexPobles);
    if (codi === '') {
      senseLloc = senseLloc + 1;
      return;
    }
    if (!(codi in perCodi)) {
      perCodi[codi] = { nombre: 0, grafies: {} };
    }
    perCodi[codi].nombre = perCodi[codi].nombre + 1;
    var grafia = e.municipi.trim();
    perCodi[codi].grafies[grafia] = (perCodi[codi].grafies[grafia] || 0) + 1;
  });

  var pobles = Object.keys(perCodi).map(function (codi) {
    var poble = pobleDelCodi(codi);
    return {
      codi: codi,
      nom: grafiaMesFrequent(perCodi[codi].grafies, poble[4][0]),
      x: poble[2],
      y: poble[3],
      nombre: perCodi[codi].nombre
    };
  });
  pobles.sort(function (a, b) {
    if (a.nombre !== b.nombre) {
      return b.nombre - a.nombre;
    }
    return a.nom.localeCompare(b.nom, 'ca');
  });
  return { pobles: pobles, senseLloc: senseLloc };
}

// La grafia amb més actes; a igualtat, `nomPreferit` (el primer nom de la
// taula, en català quan se'n sap) si és una de les empatades, i si no la
// primera per ordre alfabètic.
function grafiaMesFrequent(grafies, nomPreferit) {
  var noms = Object.keys(grafies).sort(function (a, b) {
    return a.localeCompare(b, 'ca');
  });
  if (nomPreferit in grafies) {
    noms.splice(noms.indexOf(nomPreferit), 1);
    noms.unshift(nomPreferit);
  }
  var millor = noms[0];
  noms.forEach(function (nom) {
    if (grafies[nom] > grafies[millor]) {
      millor = nom;
    }
  });
  return millor;
}

// El radi del cercle d'un poble amb `nombre` actes.
function radiDeCercle(nombre) {
  return Math.round((RADI_MINIM + RADI_PER_ARREL * Math.sqrt(nombre)) * 10) / 10;
}


// ------------------------------------------------------------------- SVG

// Escapa un text per posar-lo dins d'un SVG fet amb innerHTML.
function escapaPerSvg(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// L'SVG sencer, com a text: una zona per comarca, amb el contorn (un botó
// amb el nom; la triada, invertida) i a sobre un cercle per cada poble seu
// (també un botó). La zona sencera fa el zoom (style.css). Dins de cada
// zona els cercles grans van primer perquè els petits quedin a sobre i es
// puguin tocar. Els botons es poden fer servir amb el teclat (tabindex,
// Enter). Un poble sense comarca coneguda va al final, fora de les zones.
function svgDelMapa(recompte, estat, indexPobles) {
  var parts = [];
  parts.push('<svg class="mapa-svg" viewBox="0 0 ' + MAPA_AMPLADA + ' ' + MAPA_ALCADA +
    '" role="group" aria-label="Mapa dels actes: toqueu una comarca o un poble · ' +
    'Carte des événements : touchez une région ou une commune">');
  var codiTriat = codiDePoble(estat.municipi, indexPobles);
  Object.keys(MAPA_COMARQUES).forEach(function (comarca) {
    parts.push('<g class="mapa-zona" data-zona="' + escapaPerSvg(comarca) + '">');
    parts.push(svgDeComarca(comarca, comarca === estat.comarca));
    recompte.pobles.forEach(function (poble) {
      if (comarcaDelPoble(poble.codi) === comarca) {
        parts.push(svgDePoble(poble, poble.codi === codiTriat));
      }
    });
    parts.push(svgDelNom(comarca)); // l'últim, perquè cap cercle no el tapi
    parts.push('</g>');
  });
  recompte.pobles.forEach(function (poble) {
    if (!MAPA_COMARQUES.hasOwnProperty(comarcaDelPoble(poble.codi))) {
      parts.push(svgDePoble(poble, poble.codi === codiTriat));
    }
  });
  parts.push('</svg>');
  return parts.join('');
}

// La comarca d'un poble de la taula, pel codi; "" si no hi és.
function comarcaDelPoble(codi) {
  var poble = pobleDelCodi(codi);
  if (poble === null) {
    return '';
  }
  return poble[1];
}

// Una comarca: el contorn, dins d'un grup que fa de botó.
function svgDeComarca(comarca, triada) {
  var classe = 'mapa-comarca';
  if (triada) {
    classe = classe + ' triada';
  }
  var nom = escapaPerSvg(comarca);
  return '<g class="' + classe + '" data-comarca="' + nom + '" role="button" tabindex="0"' +
    ' aria-pressed="' + triada + '" aria-label="' + nom + '">' +
    '<path d="' + MAPA_COMARQUES[comarca] + '"></path>' +
    '</g>';
}

// El nom d'una comarca, damunt dels cercles. No es toca (style.css) i els
// lectors de pantalla ja el tenen al botó de la comarca.
function svgDelNom(comarca) {
  var punt = MAPA_ETIQUETES[comarca];
  return '<text class="mapa-nom-comarca" aria-hidden="true" x="' + punt[0] + '" y="' + punt[1] + '">' +
    escapaPerSvg(comarca) + '</text>';
}

// Un poble: el cercle (i la xifra, si hi cap) dins d'un grup que fa de botó.
// `data-nombre` és el que el globus diu en passar-hi per sobre.
function svgDePoble(poble, triat) {
  var radi = radiDeCercle(poble.nombre);
  var classe = 'mapa-poble';
  if (triat) {
    classe = classe + ' triat';
  }
  var etiqueta = poble.nom + ' · ' + textActes(poble.nombre);
  var parts = [];
  parts.push('<g class="' + classe + '" data-municipi="' + escapaPerSvg(poble.nom) + '"' +
    ' data-nombre="' + poble.nombre + '" role="button" tabindex="0"' +
    ' aria-pressed="' + triat + '" aria-label="' + escapaPerSvg(etiqueta) + '">');
  parts.push('<circle cx="' + poble.x + '" cy="' + poble.y + '" r="' + radi + '"></circle>');
  if (radi >= RADI_AMB_XIFRA) {
    parts.push('<text class="mapa-xifra" x="' + poble.x + '" y="' + poble.y + '">' + poble.nombre + '</text>');
  }
  parts.push('</g>');
  return parts.join('');
}

// «5 actes · 5 événements».
function textActes(nombre) {
  return nombre + ' ' + nomActes(nombre, 'ca') + ' · ' + nombre + ' ' + nomActes(nombre, 'fr');
}


// ------------------------------------------------------------------ pintat

// Qui escolta quan es tria un poble o una comarca (app.js, a configuraMapa).
var enTriarPoble = null;
var enTriarComarca = null;

// Prepara el mapa: recorda qui escolta les tries, decideix si el plec surt
// obert (mapaObertDEntrada) i escolta el dibuix sencer amb un sol
// escoltador per a cada cosa: tocs, tecles i el globus dels pobles.
function configuraMapa(escoltaPoble, escoltaComarca, ambPoble) {
  enTriarPoble = escoltaPoble;
  enTriarComarca = escoltaComarca;
  var plec = document.getElementById('mapa');
  plec.open = mapaObertDEntrada(ambPoble, mapaDesat(), esPantallaAmpla());
  // Es desa el que tria el visitant, i per això s'escolta el toc (o la tecla)
  // al resum i no l'esdeveniment `toggle`, que també salta quan el mapa s'obre
  // sol d'entrada. En aquest moment el plec encara no ha canviat.
  document.getElementById('mapa-resum').addEventListener('click', function () {
    desaMapaObert(!plec.open);
  });
  var dibuix = document.getElementById('mapa-dibuix');
  dibuix.addEventListener('click', function (esdeveniment) {
    triaDelDibuix(esdeveniment.target);
  });
  dibuix.addEventListener('keydown', function (esdeveniment) {
    if (esdeveniment.key === 'Enter' || esdeveniment.key === ' ') {
      esdeveniment.preventDefault();
      triaDelDibuix(esdeveniment.target);
    }
  });
  dibuix.addEventListener('mouseover', function (esdeveniment) {
    portaZonaAlDavant(esdeveniment.target);
    mostraGlobus(esdeveniment.target);
  });
  dibuix.addEventListener('focusin', function (esdeveniment) {
    mostraGlobus(esdeveniment.target);
  });
  dibuix.addEventListener('mouseout', amagaGlobus);
  dibuix.addEventListener('focusout', amagaGlobus);
}

// Un toc (o Enter) dins del dibuix: un poble mana sobre la comarca de sota.
function triaDelDibuix(element) {
  var poble = element.closest('[data-municipi]');
  if (poble) {
    enTriarPoble(poble.getAttribute('data-municipi'));
    return;
  }
  var comarca = element.closest('[data-comarca]');
  if (comarca) {
    enTriarComarca(comarca.getAttribute('data-comarca'));
  }
}

// La comarca que té el ratolí a sobre es dibuixa l'última, perquè el zoom
// (style.css) la posi damunt de les veïnes sense amagar-les: només en tapa
// la vora. No es mou si dins hi ha el focus del teclat, que es perdria.
function portaZonaAlDavant(element) {
  var zona = element.closest('.mapa-zona');
  if (!zona) {
    return;
  }
  var svg = zona.parentNode;
  if (svg.lastElementChild === zona) {
    return;
  }
  if (zona.contains(document.activeElement)) {
    return;
  }
  svg.appendChild(zona);
}

// El globus sobre el poble que té el ratolí o el focus: nom i actes.
function mostraGlobus(element) {
  var poble = element.closest('[data-municipi]');
  if (!poble) {
    amagaGlobus();
    return;
  }
  var globus = document.getElementById('mapa-globus');
  var nombre = Number(poble.getAttribute('data-nombre'));
  globus.textContent = '';
  var nom = document.createElement('strong');
  nom.textContent = poble.getAttribute('data-municipi');
  globus.appendChild(nom);
  var actes = document.createElement('span');
  actes.textContent = nombre + ' ' + nomActes(nombre, 'ca');
  globus.appendChild(actes);
  var actesFr = document.createElement('span');
  actesFr.className = 'text-fr';
  actesFr.lang = 'fr';
  actesFr.textContent = ' · ' + nombre + ' ' + nomActes(nombre, 'fr');
  globus.appendChild(actesFr);
  var marc = document.getElementById('mapa-marc').getBoundingClientRect();
  var cercle = poble.getBoundingClientRect();
  globus.style.left = (cercle.left + cercle.width / 2 - marc.left) + 'px';
  globus.style.top = (cercle.top - marc.top) + 'px';
  globus.hidden = false;
}

// Amaga el globus del poble.
function amagaGlobus() {
  document.getElementById('mapa-globus').hidden = true;
}

// Diu si el mapa surt obert: sempre si l'adreça porta un poble; si no, el
// que el visitant va deixar la darrera vegada ('si' o 'no'); i si no n'hi
// ha res desat, obert en pantalla ampla i plegat en mòbil.
function mapaObertDEntrada(ambPoble, desat, pantallaAmpla) {
  if (ambPoble) {
    return true;
  }
  if (desat === 'si') {
    return true;
  }
  if (desat === 'no') {
    return false;
  }
  return pantallaAmpla;
}

// El que el visitant va deixar la darrera vegada: 'si', 'no' o '' (res).
function mapaDesat() {
  try {
    var valor = localStorage.getItem(CLAU_MAPA_OBERT);
    if (valor === 'si' || valor === 'no') {
      return valor;
    }
    return '';
  } catch (e) {
    return ''; // sense localStorage, mana l'amplada
  }
}

// Diu si la pantalla és prou ampla per obrir el mapa d'entrada.
function esPantallaAmpla() {
  if (typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(AMPLADA_ESCRIPTORI).matches;
}

// Recorda si el mapa és obert o plegat, per a la visita següent.
function desaMapaObert(obert) {
  try {
    localStorage.setItem(CLAU_MAPA_OBERT, obert ? 'si' : 'no');
  } catch (e) { /* sense localStorage: no es desa, però funciona igual */ }
}

// Pinta el mapa i la nota dels actes sense lloc. Sense cap acte publicat,
// el mapa s'amaga sencer.
function pintaMapa(esdeveniments, estat, indexPobles) {
  var plec = document.getElementById('mapa');
  if (esdeveniments.length === 0) {
    plec.hidden = true;
    return;
  }
  plec.hidden = false;
  var recompte = comptaPerPoble(esdeveniments, estat, indexPobles);
  document.getElementById('mapa-nombre-pobles').textContent = textNombrePobles(recompte.pobles.length);
  document.getElementById('mapa-dibuix').innerHTML = svgDelMapa(recompte, estat, indexPobles);
  amagaGlobus();
  pintaNotaSenseLloc(recompte.senseLloc);
}

// «(24 pobles · 24 communes)» al costat del títol del plec.
function textNombrePobles(nombre) {
  if (nombre === 1) {
    return '(1 poble · 1 commune)';
  }
  return '(' + nombre + ' pobles · ' + nombre + ' communes)';
}

// La nota del peu del mapa quan hi ha actes que no s'hi poden situar.
function pintaNotaSenseLloc(nombre) {
  var nota = document.getElementById('mapa-sense-lloc');
  if (nombre === 0) {
    nota.hidden = true;
    return;
  }
  nota.textContent = nombre + ' ' + nomActes(nombre, 'ca') + ' sense poble al mapa · ' +
    nombre + ' ' + nomActes(nombre, 'fr') + ' sans commune sur la carte';
  nota.hidden = false;
}


// ---------------------------------------------------------------- per a Node

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    RADI_MINIM: RADI_MINIM,
    RADI_AMB_XIFRA: RADI_AMB_XIFRA,
    mapaObertDEntrada: mapaObertDEntrada,
    creaIndexPobles: creaIndexPobles,
    INDEX_POBLES: INDEX_POBLES,
    pobleDelCodi: pobleDelCodi,
    comptaPerPoble: comptaPerPoble,
    grafiaMesFrequent: grafiaMesFrequent,
    radiDeCercle: radiDeCercle,
    escapaPerSvg: escapaPerSvg,
    svgDelMapa: svgDelMapa,
    textActes: textActes,
    textNombrePobles: textNombrePobles
  };
}
