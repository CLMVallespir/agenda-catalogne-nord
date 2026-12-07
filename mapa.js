// =========================================================================
// MAPA — on passen els actes, poble per poble (D-18, ENC-017)
//
// Un cercle per poble, amb la mida segons el nombre d'actes que hi ha amb
// els filtres d'ara (tots menys el del poble mateix, perquè els altres
// pobles no desapareguin quan se'n tria un). Tocar un cercle, o un dels
// botons de poble de sota, filtra la llista per aquell poble
// (`?municipi=…` a l'adreça, com la resta de filtres).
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

// Botons de poble que es veuen sota el mapa abans de «Tots els pobles».
var MAX_POBLES_PLEGATS = 12;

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
    des: estat.des, fins: estat.fins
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

// L'SVG sencer, com a text: les comarques (la triada, marcada), els seus
// noms i un cercle per poble. Els cercles grans van primer perquè els
// petits quedin a sobre i es puguin tocar.
function svgDelMapa(recompte, estat, indexPobles) {
  var codiTriat = codiDePoble(estat.municipi, indexPobles);
  var parts = [];
  parts.push('<svg class="mapa-svg" viewBox="0 0 ' + MAPA_AMPLADA + ' ' + MAPA_ALCADA +
    '" role="img" aria-labelledby="mapa-titol-svg">');
  parts.push('<title id="mapa-titol-svg">Mapa dels actes per poble · Carte des événements par commune</title>');

  Object.keys(MAPA_COMARQUES).forEach(function (comarca) {
    var classe = 'mapa-comarca';
    if (comarca === estat.comarca) {
      classe = classe + ' triada';
    }
    parts.push('<path class="' + classe + '" d="' + MAPA_COMARQUES[comarca] + '"></path>');
  });
  Object.keys(MAPA_ETIQUETES).forEach(function (comarca) {
    var punt = MAPA_ETIQUETES[comarca];
    parts.push('<text class="mapa-nom-comarca" x="' + punt[0] + '" y="' + punt[1] + '">' +
      escapaPerSvg(comarca) + '</text>');
  });

  recompte.pobles.forEach(function (poble) {
    var radi = radiDeCercle(poble.nombre);
    var classe = 'mapa-poble';
    if (poble.codi === codiTriat) {
      classe = classe + ' triat';
    }
    var etiqueta = poble.nom + ' · ' + poble.nombre + ' ' + nomActes(poble.nombre, 'ca') +
      ' · ' + poble.nombre + ' ' + nomActes(poble.nombre, 'fr');
    parts.push('<g class="' + classe + '" data-municipi="' + escapaPerSvg(poble.nom) + '">');
    parts.push('<title>' + escapaPerSvg(etiqueta) + '</title>');
    parts.push('<circle cx="' + poble.x + '" cy="' + poble.y + '" r="' + radi + '"></circle>');
    if (radi >= RADI_AMB_XIFRA) {
      parts.push('<text class="mapa-xifra" x="' + poble.x + '" y="' + poble.y + '">' + poble.nombre + '</text>');
    }
    parts.push('</g>');
  });

  parts.push('</svg>');
  return parts.join('');
}


// ------------------------------------------------------------------ pintat

// Qui escolta quan es tria un poble (app.js, a configuraMapa).
var enTriarPoble = null;

// Si el visitant vol veure tots els botons de poble, no només els primers.
var poblesDesplegats = false;

// Prepara el mapa: recorda qui escolta les tries, decideix si el plec surt
// obert (mapaObertDEntrada) i escolta els tocs als cercles (un sol
// escoltador per a tot el dibuix).
function configuraMapa(escoltador, ambPoble) {
  enTriarPoble = escoltador;
  var plec = document.getElementById('mapa');
  plec.open = mapaObertDEntrada(ambPoble, mapaDesat(), esPantallaAmpla());
  plec.addEventListener('toggle', function () {
    desaMapaObert(plec.open);
  });
  document.getElementById('mapa-dibuix').addEventListener('click', function (esdeveniment) {
    var cercle = esdeveniment.target.closest('[data-municipi]');
    if (cercle) {
      enTriarPoble(cercle.getAttribute('data-municipi'));
    }
  });
  var botoTots = document.getElementById('boto-tots-pobles');
  botoTots.addEventListener('click', function () {
    poblesDesplegats = true;
    document.querySelectorAll('.boto-poble').forEach(function (boto) {
      boto.hidden = false;
    });
    botoTots.hidden = true;
  });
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

// Pinta el mapa, els botons de poble i la nota dels actes sense lloc.
// Sense cap acte publicat, el mapa s'amaga sencer.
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
  pintaBotonsPobles(recompte.pobles, estat, indexPobles);
  pintaNotaSenseLloc(recompte.senseLloc);
}

// «(24 pobles · 24 communes)» al costat del títol del plec.
function textNombrePobles(nombre) {
  if (nombre === 1) {
    return '(1 poble · 1 commune)';
  }
  return '(' + nombre + ' pobles · ' + nombre + ' communes)';
}

// Un botó per poble, de més a menys actes: el que es toca amb el teclat
// i el que es llegeix amb un lector de pantalla. Plegats a MAX_POBLES_PLEGATS
// (el triat es veu sempre).
function pintaBotonsPobles(pobles, estat, indexPobles) {
  var bloc = document.getElementById('mapa-pobles');
  bloc.textContent = '';
  var codiTriat = codiDePoble(estat.municipi, indexPobles);
  pobles.forEach(function (poble, posicio) {
    var boto = document.createElement('button');
    boto.type = 'button';
    boto.className = 'boto-poble';
    var triat = poble.codi === codiTriat;
    boto.classList.toggle('actiu', triat);
    boto.setAttribute('aria-pressed', triat ? 'true' : 'false');
    boto.textContent = poble.nom;
    var comptador = document.createElement('span');
    comptador.className = 'comptador-faceta';
    comptador.textContent = ' ' + poble.nombre;
    boto.appendChild(comptador);
    boto.hidden = !poblesDesplegats && posicio >= MAX_POBLES_PLEGATS && !triat;
    boto.addEventListener('click', function () {
      enTriarPoble(poble.nom);
    });
    bloc.appendChild(boto);
  });

  var botoTots = document.getElementById('boto-tots-pobles');
  var amagats = pobles.length - MAX_POBLES_PLEGATS;
  botoTots.hidden = poblesDesplegats || amagats <= 0;
  botoTots.textContent = 'Tots els pobles (' + pobles.length + ') · Toutes les communes';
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
    MAX_POBLES_PLEGATS: MAX_POBLES_PLEGATS,
    mapaObertDEntrada: mapaObertDEntrada,
    creaIndexPobles: creaIndexPobles,
    INDEX_POBLES: INDEX_POBLES,
    pobleDelCodi: pobleDelCodi,
    comptaPerPoble: comptaPerPoble,
    grafiaMesFrequent: grafiaMesFrequent,
    radiDeCercle: radiDeCercle,
    escapaPerSvg: escapaPerSvg,
    svgDelMapa: svgDelMapa,
    textNombrePobles: textNombrePobles
  };
}
