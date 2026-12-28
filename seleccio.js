// =========================================================================
// SELECCIO — «La tria de la setmana»: la tria automàtica (ENC-013), amb els
// actes que el curador destaca i els que envien les entitats al davant (D-23)
//
// Fins a sis actes dels set dies que venen, triats al navegador amb una
// preferència per les associacions i per la vida cultural del país. Cap
// fitxer d'estat propi: la tria surt d'events.json i de la data d'avui, i és
// determinista (mateixes dades i mateix dia, mateix resultat). No depèn
// dels filtres; només es mostra quan no n'hi ha cap d'actiu.
//
// Regles de triaSeleccio(), en aquest ordre:
//   1. candidats: actes de la llista per dies (ni llarga durada ni
//      `periodicitat`), que comencen entre avui i avui + 6, i amb cartell
//      (també si el web no el pot ensenyar: hi va la icona, D-30);
//   2. nivell 1: el curador l'ha destacat (`destacat: 'si'`);
//      nivell 2: l'associació conté un nom d'ORGANITZACIONS_PREFERIDES;
//      nivell 3: no ve de l'ADT66, l'ha fet arribar una persona o una
//      entitat (`origen: 'entitat'`);
//      nivell 4: la categoria és a CATEGORIES_PREFERIDES (per ordre de la
//      llista); la resta (nivell 5) no hi entra mai: una plaça que els
//      altres nivells no omplen queda buida (decisió del propietari, 6 de
//      desembre);
//   3. a igualtat, el més proper en data (i després l'hora i el títol);
//   4. es reparteix sense passar de MAX_PER_COMARCA per comarca, fins a
//      MAX_SELECCIO; els destacats no tenen sostre de comarca, però hi
//      compten. Si en queden menys de MIN_SELECCIO, no es mostra res.
// La fila es pinta en ordre de calendari (ordenaPerData), no de preferència.
//
// Els dos camins de càrrega són el mateix fitxer (el patró d'agenda-logica.js):
//   navegador   <script src="seleccio.js"> després d'agenda-logica.js i
//               abans d'app.js; app.js crida pintaSeleccio() a pintaTot().
//               curador.html també el carrega, per a la pestanya «Tria de la
//               setmana»: hi ensenya la mateixa tria que el web
//   Node        require('./seleccio.js'), per `module.exports` del final
//
// Depèn d'agenda-logica.js (analitzaData, esLlargaDurada, etiquetaDiaCa,
// etiquetaDiaFr, hiHaFiltres): al navegador són globals; a Node, require.
// Per pintar, també de cartell-petit.js (posaCartellPetit) i d'app.js
// (iconaCategoria), només al navegador.
//
// `destacat` i `origen` són marques opcionals que només escriu curador.html a
// events.json (CLAUDE.md §4). Un acte sense marques es tria com sempre.
//
// Proves: proves/tria-setmana.test.js.
// =========================================================================


// A Node, les funcions d'agenda-logica.js no són globals: les portem.
// Al navegador aquest bloc no s'executa, i aquests `var` no toquen les
// funcions globals d'agenda-logica.js (declarar de nou un global sense
// assignar-li res no el canvia).
if (typeof module !== 'undefined' && module.exports) {
  var logicaAgenda = require('./agenda-logica.js');
  var analitzaData = logicaAgenda.analitzaData;
  var esLlargaDurada = logicaAgenda.esLlargaDurada;
  var etiquetaDiaCa = logicaAgenda.etiquetaDiaCa;
  var etiquetaDiaFr = logicaAgenda.etiquetaDiaFr;
  var hiHaFiltres = logicaAgenda.hiHaFiltres;
  var MS_PER_DIA = logicaAgenda.MS_PER_DIA;
}


// ------------------------------------------------------------- constants

// Organitzacions que passen al davant (nivell 2). És codi, no estat: la
// llista la dona el propietari (6 de desembre de 2026). Es busca cada nom
// dins d'`associacio` com a paraules senceres, sense accents, majúscules
// ni signes de puntuació. El que va entre parèntesis és una segona forma
// del mateix nom, una sigla o una altra grafia (formesDeNom); una forma tota en majúscules (CCCV, APLEC)
// només es troba en majúscules, perquè «aplec» és també una paraula.
var ORGANITZACIONS_PREFERIDES = [
  'Angelets de la Terra',
  'Òmnium Cultural Catalunya Nord (Òmnium Catalunya Nord)',
  'Cireres de Ceret',
  'Casa Macià',
  'Casal del Conflent',
  'Aire Nou de Baó (Airenou de Bao)',
  'Centre Cultural Català del Vallespir (CCCV)',
  'Mariners Cebrianencs',
  'Xarxa Cebrianenca',
  'Cam Mainada',
  'La Bressola',
  'Amics de la Bressola',
  'Centre Cultural de Catalunya Nord',
  'Escola de Català de Ceret',
  'Casal del Voló',
  'APLEC'
];

// Categories que passen al davant (nivell 4), per aquest ordre. Han de ser
// valors de CATEGORIES (app.js): la prova de seleccio ho comprova.
var CATEGORIES_PREFERIDES = [
  'Patrimoni i tradicions',
  'Vida associativa',
  'Dansa i ball',
  'Música',
  'Teatre',
  'Conferència'
];

var MAX_SELECCIO = 6;      // actes com a màxim
var MAX_PER_COMARCA = 2;   // actes com a màxim d'una mateixa comarca
var DIES_SELECCIO = 7;     // d'avui a avui + 6
var MIN_SELECCIO = 3;      // amb menys, la selecció no es mostra
var DIES_PER_DESTACAR = 14; // el que el curador veu per destacar: dues setmanes

// Els nivells de la tria, de més fort a més fluix. Vegeu nivellDe().
var NIVELL_DESTACAT = 1;
var NIVELL_ORGANITZACIO = 2;
var NIVELL_ENTITAT = 3;
var NIVELL_CATEGORIA = 4;
var NIVELL_FORA = 5;


// ------------------------------------------------------------------ tria

// Treu accents i signes: "L'Òmnium, Catalunya-Nord" → " L Omnium Catalunya Nord ".
// Els espais dels extrems fan que una cerca ' x ' trobi només paraules senceres.
function treuAccentsISignes(text) {
  var senseAccents = String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return ' ' + senseAccents.replace(/[^A-Za-z0-9]+/g, ' ').trim() + ' ';
}

// Normalitza un nom per comparar-lo: sense accents, signes ni majúscules.
function normalitzaNom(text) {
  return treuAccentsISignes(text).toLowerCase();
}

// Les formes d'un nom de la llista: el nom sense el parèntesi i, si n'hi
// ha, la segona forma de dins. "Centre … Vallespir (CCCV)" → ["Centre … Vallespir", "CCCV"].
function formesDeNom(preferida) {
  var parentesi = /\(([^)]*)\)/.exec(preferida);
  var formes = [preferida.replace(/\([^)]*\)/g, '').trim()];
  if (parentesi !== null && parentesi[1].trim() !== '') {
    formes.push(parentesi[1].trim());
  }
  return formes;
}

// Diu si una forma és una sigla: tota en majúscules (CCCV, APLEC).
function esSigla(forma) {
  return forma === forma.toUpperCase() && forma !== forma.toLowerCase();
}

// Diu si el text d'una associació conté una forma, com a paraules senceres.
// Una sigla es busca en majúscules, tal qual; la resta, sense majúscules.
function conteForma(associacio, forma) {
  if (esSigla(forma)) {
    return treuAccentsISignes(associacio).indexOf(treuAccentsISignes(forma)) !== -1;
  }
  return normalitzaNom(associacio).indexOf(normalitzaNom(forma)) !== -1;
}

// Diu si l'associació d'un acte conté algun nom d'ORGANITZACIONS_PREFERIDES.
function esOrganitzacioPreferida(associacio) {
  if (normalitzaNom(associacio).trim() === '') {
    return false;
  }
  return ORGANITZACIONS_PREFERIDES.some(function (preferida) {
    return formesDeNom(preferida).some(function (forma) {
      return normalitzaNom(forma).trim() !== '' && conteForma(associacio, forma);
    });
  });
}

// El nivell d'un acte: destacat pel curador, organització preferida, enviat
// per una entitat, categoria preferida, o la resta (que no entra a la selecció).
function nivellDe(e) {
  if (e.destacat === 'si') {
    return NIVELL_DESTACAT;
  }
  if (esOrganitzacioPreferida(e.associacio)) {
    return NIVELL_ORGANITZACIO;
  }
  if (e.origen === 'entitat') {
    return NIVELL_ENTITAT;
  }
  if (CATEGORIES_PREFERIDES.indexOf(e.categoria) !== -1) {
    return NIVELL_CATEGORIA;
  }
  return NIVELL_FORA;
}

// Diu si un acte pot entrar a la selecció: de la llista per dies, amb
// cartell (encara que sigui amagat, credits-cartells.js), i que comença entre
// avui i avui + nombreDies - 1.
function esCandidat(e, avui, nombreDies) {
  if (!e.imatge_url && e.cartell_amagat !== 'si') {
    return false;
  }
  if (e.periodicitat || esLlargaDurada(e)) {
    return false;
  }
  var inici = analitzaData(e.data_inici);
  if (inici === null) {
    return false;
  }
  var dies = Math.round((inici.getTime() - avui.getTime()) / MS_PER_DIA);
  return dies >= 0 && dies < nombreDies;
}

// Els actes que el curador pot destacar: els candidats de les dues setmanes
// que venen, de qualsevol nivell, en ordre de calendari.
function actesPerDestacar(esdeveniments, avui) {
  return ordenaPerData(esdeveniments.filter(function (e) {
    return esCandidat(e, avui, DIES_PER_DESTACAR);
  }));
}

// Ordre de la selecció: nivell, posició de la categoria (al seu nivell),
// data, hora i títol. Explícit amb if, com la resta de comparacions.
function comparaPerPreferencia(a, b) {
  var nivellA = nivellDe(a);
  var nivellB = nivellDe(b);
  if (nivellA !== nivellB) {
    return nivellA - nivellB;
  }
  if (nivellA === NIVELL_CATEGORIA) {
    var posicioA = CATEGORIES_PREFERIDES.indexOf(a.categoria);
    var posicioB = CATEGORIES_PREFERIDES.indexOf(b.categoria);
    if (posicioA !== posicioB) {
      return posicioA - posicioB;
    }
  }
  var claus = ['data_inici', 'hora', 'titol'];
  for (var i = 0; i < claus.length; i++) {
    if (a[claus[i]] < b[claus[i]]) {
      return -1;
    }
    if (a[claus[i]] > b[claus[i]]) {
      return 1;
    }
  }
  return 0;
}

// Tria fins a MAX_SELECCIO actes per a la setmana d'avui (Date local a
// mitjanit). Torna [] si en surten menys de MIN_SELECCIO.
function triaSeleccio(esdeveniments, avui) {
  var candidats = esdeveniments.filter(function (e) {
    return esCandidat(e, avui, DIES_SELECCIO) && nivellDe(e) !== NIVELL_FORA;
  });
  candidats.sort(comparaPerPreferencia);

  var triats = [];
  var perComarca = {};
  candidats.forEach(function (e) {
    if (triats.length >= MAX_SELECCIO) {
      return;
    }
    var jaNhiHa = perComarca[e.comarca] || 0;
    if (jaNhiHa >= MAX_PER_COMARCA && nivellDe(e) !== NIVELL_DESTACAT) {
      return;
    }
    perComarca[e.comarca] = jaNhiHa + 1;
    triats.push(e);
  });

  if (triats.length < MIN_SELECCIO) {
    return [];
  }
  return triats;
}


// ---------------------------------------------------------------- pintat

// Pinta «La tria de la setmana» entre el hero i la barra de filtres. Només
// es mostra si no hi ha cap filtre actiu i la tria té prou actes.
function pintaSeleccio(esdeveniments, estatFiltres) {
  var seccio = document.getElementById('seleccio-setmana');
  var llista = document.getElementById('llista-seleccio');
  if (seccio === null || llista === null) {
    return;
  }
  llista.textContent = '';
  seccio.hidden = true;
  if (hiHaFiltres(estatFiltres)) {
    return;
  }
  var avui = new Date();
  avui.setHours(0, 0, 0, 0);
  var triats = triaSeleccio(esdeveniments, avui);
  if (triats.length === 0) {
    return;
  }
  ordenaPerData(triats).forEach(function (e) {
    llista.appendChild(creaTargetaSeleccio(e));
  });
  seccio.hidden = false;
}

// Còpia de la tria en ordre de calendari (data i hora), per pintar-la: la
// tria surt per preferència, però la fila es llegeix com una setmana.
function ordenaPerData(triats) {
  var copia = triats.slice();
  copia.sort(function (a, b) {
    if (a.data_inici < b.data_inici) {
      return -1;
    }
    if (a.data_inici > b.data_inici) {
      return 1;
    }
    if (a.hora < b.hora) {
      return -1;
    }
    if (a.hora > b.hora) {
      return 1;
    }
    return 0;
  });
  return copia;
}

// Crea la targeta compacta d'un acte triat: cartell, data, títol, municipi.
// És l'enllaç de l'acte (?acte=…, D-37); en tocar-lo, sense tornar a carregar la
// pàgina, desplega l'acte a la llista i hi porta.
function creaTargetaSeleccio(e) {
  var enllac = document.createElement('a');
  enllac.className = 'targeta-seleccio';
  enllac.href = '?acte=' + encodeURIComponent(clauDActe(e)); // agenda-logica.js

  enllac.appendChild(creaCartellSeleccio(e));
  if (e.credit_cartell) {
    var credit = document.createElement('span');
    credit.className = 'credit-cartell';
    credit.textContent = '© ' + e.credit_cartell;
    enllac.appendChild(credit);
  }

  var data = analitzaData(e.data_inici);
  var quan = document.createElement('span');
  quan.className = 'data-seleccio';
  quan.textContent = etiquetaDiaCa(data);
  enllac.appendChild(quan);

  var quanFr = document.createElement('span');
  quanFr.className = 'data-seleccio-fr';
  quanFr.lang = 'fr';
  quanFr.textContent = etiquetaDiaFr(data);
  enllac.appendChild(quanFr);

  var titol = document.createElement('span');
  titol.className = 'nom-seleccio';
  titol.textContent = e.titol;
  enllac.appendChild(titol);

  if (e.municipi) {
    var municipi = document.createElement('span');
    municipi.className = 'municipi-seleccio';
    municipi.textContent = e.municipi;
    enllac.appendChild(municipi);
  }

  enllac.addEventListener('click', function (clic) {
    if (clic.ctrlKey || clic.metaKey || clic.shiftKey) {
      return; // vol una pestanya nova: l'enllaç ja hi porta
    }
    clic.preventDefault();
    desplegaActeDeLaLlista(e);
  });
  return enllac;
}

// El cartell d'una targeta de la tria, o la icona de la categoria si el cartell
// no es pot ensenyar.
function creaCartellSeleccio(e) {
  if (e.imatge_url) {
    var imatge = document.createElement('img');
    imatge.className = 'cartell-seleccio';
    posaCartellPetit(imatge, e.imatge_url);
    imatge.alt = '';
    imatge.loading = 'lazy';
    return imatge;
  }
  var icona = document.createElement('span');
  icona.className = 'cartell-seleccio icona-categoria';
  icona.setAttribute('aria-hidden', 'true');
  icona.innerHTML = iconaCategoria(e.categoria);
  return icona;
}

// Busca la targeta de l'acte dins la secció del seu dia i, si és plegada,
// en desplega els detalls (el mateix botó «Veure més» que l'usuari pitjaria) i hi
// porta la pàgina.
// Es busca l'acte mateix i no el seu títol: el 25 de desembre hi havia dues
// «Rifa de Nadal» el mateix dia, i s'obrien totes dues.
function desplegaActeDeLaLlista(e) {
  var dia = diaALaLlista(e, primerDia); // un acte ja començat és a la secció d'avui
  revelaFinsAlDia(dia); // app.js: el dia pot ser darrere del tall (D-15)
  var seccio = document.getElementById('d-' + dia);
  if (seccio === null) {
    return;
  }
  var cossos = seccio.querySelectorAll('.cos-esdeveniment');
  cossos.forEach(function (cos) {
    if (cos.acte !== e) {
      return;
    }
    var boto = cos.querySelector('.boto-mes');
    if (boto !== null && !cos.classList.contains('obert')) {
      boto.click();
    }
    cos.scrollIntoView();
  });
}


// ---------------------------------------------------------------- per a Node

// Al navegador `module` no existeix i tot el de dalt ja és global.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    ORGANITZACIONS_PREFERIDES: ORGANITZACIONS_PREFERIDES,
    CATEGORIES_PREFERIDES: CATEGORIES_PREFERIDES,
    MAX_SELECCIO: MAX_SELECCIO,
    MAX_PER_COMARCA: MAX_PER_COMARCA,
    DIES_SELECCIO: DIES_SELECCIO,
    MIN_SELECCIO: MIN_SELECCIO,
    DIES_PER_DESTACAR: DIES_PER_DESTACAR,
    treuAccentsISignes: treuAccentsISignes,
    normalitzaNom: normalitzaNom,
    formesDeNom: formesDeNom,
    esSigla: esSigla,
    conteForma: conteForma,
    esOrganitzacioPreferida: esOrganitzacioPreferida,
    nivellDe: nivellDe,
    esCandidat: esCandidat,
    actesPerDestacar: actesPerDestacar,
    comparaPerPreferencia: comparaPerPreferencia,
    triaSeleccio: triaSeleccio,
    ordenaPerData: ordenaPerData
  };
}
