// =========================================================================
// Agenda cultural — Catalunya Nord
// Carrega events.json, filtra per comarca, categoria i interval de dates,
// i pinta la llista cronològica agrupada per dia. Vanilla JS, sense dependències.
//
// Els filtres viuen a l'adreça (ENC-009): ?comarca=Vallespir&categoria=Música
// &des=2026-12-12&fins=2026-12-13&cerca=sardanes. Es llegeixen un sol cop en carregar i
// s'hi escriuen a cada canvi, perquè una vista filtrada es pugui compartir.
//
// La lògica que no toca el DOM (dates, durades, ordre, filtres, etiquetes de
// dia) és a agenda-logica.js, que index.html carrega abans d'aquest fitxer.
//
// Mode de prova: afegiu ?prova=1 a l'URL per carregar events-exemple.json
// en lloc de events.json (útil per veure l'aspecte abans de publicar res).
//
// El tema (clar/fosc) s'aplica abans de pintar amb un petit script a l'<head>
// de l'index.html; aquí només es gestiona el botó que el canvia.
// =========================================================================

var COMARQUES = ['Rosselló', 'Conflent', 'Vallespir', 'Capcir', 'Cerdanya'];

// Categoria en català (la llista canònica del §4 de CLAUDE.md) i traducció
// francesa per al selector. curtCa i curtFr són l'etiqueta d'una paraula de
// la fila d'icones de pantalla ampla (ENC-018); el nom sencer va al rètol.
var CATEGORIES = [
  { ca: 'Música', fr: 'Musique', curtCa: 'Música', curtFr: 'Musique' },
  { ca: 'Teatre', fr: 'Théâtre', curtCa: 'Teatre', curtFr: 'Théâtre' },
  { ca: 'Dansa i ball', fr: 'Danse et bal', curtCa: 'Dansa', curtFr: 'Danse' },
  { ca: 'Conferència', fr: 'Conférence', curtCa: 'Xerrada', curtFr: 'Conférence' },
  { ca: 'Exposició', fr: 'Exposition', curtCa: 'Expo', curtFr: 'Expo' },
  { ca: 'Mercat', fr: 'Marché', curtCa: 'Mercat', curtFr: 'Marché' },
  { ca: 'Cinema', fr: 'Cinéma', curtCa: 'Cinema', curtFr: 'Cinéma' },
  { ca: 'Taller', fr: 'Atelier', curtCa: 'Taller', curtFr: 'Atelier' },
  { ca: 'Activitat infantil', fr: 'Jeune public', curtCa: 'Infantil', curtFr: 'Enfants' },
  { ca: 'Patrimoni i tradicions', fr: 'Patrimoine et traditions', curtCa: 'Patrimoni', curtFr: 'Patrimoine' },
  { ca: 'Concentració', fr: 'Rassemblement', curtCa: 'Trobada', curtFr: 'Rencontre' },
  { ca: 'Esports', fr: 'Sports', curtCa: 'Esports', curtFr: 'Sports' },
  { ca: 'Vida associativa', fr: 'Vie associative', curtCa: 'Entitats', curtFr: 'Associations' }
];

// Les dreceres de dates (els noms són DRECERES, a agenda-logica.js).
var ETIQUETES_DRECERES = {
  'avui': { ca: 'Avui', fr: 'Aujourd’hui' },
  'dema': { ca: 'Demà', fr: 'Demain' },
  'cap-de-setmana': { ca: 'Cap de setmana', fr: 'Week-end' },
  'setmana': { ca: 'Aquesta setmana', fr: 'Cette semaine' }
};

// Icones SVG d'interfície (constants).
var ICONA_PIN = '<svg viewBox="0 0 24 24" width="13" height="13" focusable="false"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" fill="currentColor"/></svg>';
var ICONA_LLUNA = '<svg viewBox="0 0 24 24" width="14" height="14" focusable="false"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" fill="currentColor"/></svg>';
var ICONA_SOL = '<svg viewBox="0 0 24 24" width="14" height="14" focusable="false"><circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 2v2m0 16v2M4.22 4.22l1.42 1.42m12.72 12.72 1.42 1.42M2 12h2m16 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg>';
// Icones de categoria (substitueixen el cartell quan no n'hi ha).
var CATEGORIA_ICONES = {
  'Música': '<svg viewBox="0 0 24 24" focusable="false"><path d="M9 18V6l10-2v12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="6.5" cy="18" r="2.5" fill="currentColor"/><circle cx="16.5" cy="16" r="2.5" fill="currentColor"/></svg>',
  'Teatre': '<svg viewBox="0 0 24 24" focusable="false"><path d="M5 4h14v6a7 7 0 0 1-14 0z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="9.5" cy="9" r="1" fill="currentColor"/><circle cx="14.5" cy="9" r="1" fill="currentColor"/><path d="M9 13c1.2 1.2 4.8 1.2 6 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  'Dansa i ball': '<svg viewBox="0 0 24 24" focusable="false"><circle cx="14" cy="4.5" r="2" fill="currentColor"/><path d="M14 6.5l-2.5 5.5 3.5 2.5-2 5.5M11.5 12L6 9.5M14 8.5l5 1.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  'Conferència': '<svg viewBox="0 0 24 24" focusable="false"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  'Exposició': '<svg viewBox="0 0 24 24" focusable="false"><rect x="3" y="4" width="18" height="16" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8.5" cy="9.5" r="1.5" fill="currentColor"/><path d="M4 17l5-5 4 4 3-3 4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  'Mercat': '<svg viewBox="0 0 24 24" focusable="false"><path d="M4 8h16l-1.5 11.5H5.5L4 8z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 8l3-4.5M15.5 8l-3-4.5M9 12v4M15 12v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  'Cinema': '<svg viewBox="0 0 24 24" focusable="false"><rect x="3" y="8" width="18" height="12" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 8l3.5-3.5 3 3M10 4.2l3 3M16 4l3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  'Taller': '<svg viewBox="0 0 24 24" focusable="false"><path d="M14 6l4 4M16 4l4 4-2 2-4-4zM14 8l-9 9 1.5 1.5 9-9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  'Activitat infantil': '<svg viewBox="0 0 24 24" focusable="false"><path d="M12 3c3 0 5 2.5 5 6s-2 6-5 6-5-2.5-5-6 2-6 5-6z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 15v3M10.5 21c0-1.5 3-1.5 3-3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  'Patrimoni i tradicions': '<svg viewBox="0 0 24 24" focusable="false"><path d="M4 9l8-5 8 5zM6 9v8M10 9v8M14 9v8M18 9v8M4 20h16M5 17h14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  'Concentració': '<svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="6" r="2.4" fill="currentColor"/><circle cx="5.5" cy="8.5" r="2" fill="currentColor"/><circle cx="18.5" cy="8.5" r="2" fill="currentColor"/><path d="M7.5 19v-2.5a4.5 4.5 0 0 1 9 0V19M2 19v-1.6a3.6 3.6 0 0 1 3.5-3.6M22 19v-1.6a3.6 3.6 0 0 0-3.5-3.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  'Esports': '<svg viewBox="0 0 24 24" focusable="false"><path d="M8 3l3 5.5M16 3l-3 5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="14.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="14.5" r="1.9" fill="currentColor"/></svg>',
  'Vida associativa': '<svg viewBox="0 0 24 24" focusable="false"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="3.8" r="1.8" fill="currentColor"/><circle cx="20.2" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="20.2" r="1.8" fill="currentColor"/><circle cx="3.8" cy="12" r="1.8" fill="currentColor"/></svg>'
};
var ICONA_DEFECTE = '<svg viewBox="0 0 24 24" focusable="false"><rect x="4" y="5" width="16" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 9h16M8.5 3v4M15.5 3v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

// Estat dels filtres: '' vol dir «sense filtre». Les dates són 'AAAA-MM-DD'.
// Es llegeix de l'adreça en carregar (llegeixFiltresDeLURL, agenda-logica.js)
// i s'hi torna a escriure a cada canvi (desaFiltresALURL).
var estatFiltres = filtresBuits();

// Tots els esdeveniments carregats (ja ordenats).
var esdeveniments = [];

// Els crèdits dels cartells de l'última càrrega bona (credits-cartells.js).
var creditsCartells = [];

// Com ha anat la càrrega: 'carregant', 'fallada' o 'feta'. Sense això, una
// càrrega fallida i una agenda buida es pintarien igual.
var estatCarrega = 'carregant';

// El dia (AAAA-MM-DD) de l'última càrrega bona. Quan la pestanya torna a la
// vista un altre dia, «Avui» ja no és avui (enTornarALaPestanya).
var diaDeLaCarrega = '';

// La llista per dies d'ara (els actes puntuals filtrats) i el darrer dia que
// en surt. Els dies de després hi són amagats darrere de «Mostra més actes»
// (D-15). Es tornen a calcular a cada pintTot.
var actesDeLaLlista = [];
var diaDelTall = '';

// El primer dia que pot sortir a la llista d'ara: els actes que ja havien
// començat hi van (diaALaLlista, agenda-logica.js).
var primerDia = '';

// El que l'adreça deia i no s'ha pogut fer servir (avisaDeLAdreca).
var valorsNoEntesos = [];

// L'adreça de contacte, a trossos perquè no la llegeixin els robots de brossa.
var CONTACTE = ['info', 'clm.cat'];

// ------------------------------------------------------------------ dades

// Tria el fitxer de dades segons l'URL (mode de prova o producció).
function fitxerDeDades() {
  var params = new URLSearchParams(window.location.search);
  if (params.get('prova') === '1') {
    return 'events-exemple.json';
  }
  return 'events.json';
}

// Carrega el fitxer de dades i pinta la llista; mostra error si falla. Si ja
// hi ha una llista pintada, es queda a la vista mentre arriba la nova.
// `no-cache` no vol dir «sense memòria»: el navegador en guarda una còpia, però
// sempre pregunta si encara val, i només la torna a baixar si ha canviat.
function carregaEsdeveniments() {
  var esLaPrimera = estatCarrega !== 'feta';
  if (esLaPrimera) {
    estatCarrega = 'carregant';
    mostraMissatgeDeCarrega();
  }
  Promise.all([demanaJson(fitxerDeDades()), carregaCredits()])
    .then(function (respostes) {
      var actes = treuCartellsRetirats(respostes[0], CARTELLS_RETIRATS);
      esdeveniments = preparaEsdeveniments(aplicaCredits(actes, creditsCartells));
      estatCarrega = 'feta';
      diaDeLaCarrega = textDeData(avuiAMitjanit());
      pintaTot();
      if (esLaPrimera) {
        saltaAlDia(diaDeLaMarca(window.location.hash));
        obreActeDeLAdreca();
      }
    })
    .catch(function (error) {
      console.error('Error carregant les dades:', error);
      if (!esLaPrimera) {
        // La llista d'abans encara val: només en surt el que ja ha passat.
        esdeveniments = preparaEsdeveniments(esdeveniments);
        pintaTot();
        return;
      }
      estatCarrega = 'fallada';
      amagaRecompte();
      mostraMissatgeDeCarrega();
    });
}

// Demana un fitxer JSON d'aquest mateix lloc. Una resposta d'error és un error.
function demanaJson(fitxer) {
  return fetch(fitxer, { cache: 'no-cache' }).then(function (resposta) {
    if (!resposta.ok) {
      throw new Error('HTTP ' + resposta.status);
    }
    return resposta.json();
  });
}

// Posa els crèdits dels cartells al dia. Si no arriben, l'agenda surt igualment,
// amb els crèdits de la càrrega d'abans (cap, si és la primera).
function carregaCredits() {
  return demanaJson('credits-cartells.json').then(function (credits) {
    creditsCartells = credits;
  }).catch(function (error) {
    console.error('Error carregant els crèdits dels cartells:', error);
  });
}

// El missatge de mentre no hi ha dades: carregant, o la càrrega ha fallat.
function mostraMissatgeDeCarrega() {
  if (estatCarrega === 'fallada') {
    mostraMissatge('No s’ha pogut carregar l’agenda. · Impossible de charger l’agenda.');
    return;
  }
  mostraMissatge('S’està carregant l’agenda… · Chargement de l’agenda…');
}

// La pestanya torna a la vista. Si ha canviat el dia, o si la càrrega havia
// fallat, torna a demanar les dades; si no, no fa res.
function enTornarALaPestanya() {
  if (document.visibilityState !== 'visible') {
    return;
  }
  if (estatCarrega === 'fallada' ||
      (estatCarrega === 'feta' && diaDeLaCarrega !== textDeData(avuiAMitjanit()))) {
    carregaEsdeveniments();
  }
}

// ----------------------------------------------------------------- filtres

// Omple estatFiltres amb els filtres de l'adreça (els dolents s'ignoren).
function carregaFiltresDeLURL() {
  var nomsCategories = CATEGORIES.map(function (cat) {
    return cat.ca;
  });
  estatFiltres = llegeixFiltresDeLURL(window.location.search, COMARQUES, nomsCategories, INDEX_POBLES);
  valorsNoEntesos = filtresNoEntesos(window.location.search, estatFiltres);
}

// Diu quins valors de l'adreça no s'han entès. Sense cap, amaga l'avís.
function avisaDeLAdreca() {
  if (valorsNoEntesos.length === 0) {
    document.getElementById('avis-adreca').hidden = true;
    return;
  }
  var valors = valorsNoEntesos.map(function (valor) {
    return '«' + valor + '»';
  }).join(', ');
  mostraAvisDeLAdreca('No hem entès ' + valors + ' i no ho hem filtrat.',
    'Nous n’avons pas compris ' + valors + ' : ce filtre n’est pas appliqué.');
}

// Escriu l'avís de l'adreça, en les dues llengües.
function mostraAvisDeLAdreca(textCa, textFr) {
  var avis = document.getElementById('avis-adreca');
  avis.textContent = '';
  afegeixTextBilingue(avis, textCa, textFr);
  avis.hidden = false;
}

// Escriu els filtres a l'adreça sense afegir cap pas a l'historial del
// navegador (replaceState, mai pushState: el botó enrere surt de la pàgina).
// Una marca de dia (#d-…) i un acte (?acte=…) hi cauen: eren un salt dins de
// la llista d'abans.
function desaFiltresALURL() {
  var params = new URLSearchParams(window.location.search);
  params.delete('acte');
  var cerca = escriuFiltresALURL(estatFiltres, params.toString());
  var marca = window.location.hash;
  if (diaDeLaMarca(marca) !== '') {
    marca = '';
  }
  window.history.replaceState(null, '', window.location.pathname + cerca + marca);
}

// El botó enrere ha tornat a una adreça d'abans d'un salt de dia: si porta
// altres filtres que els d'ara, la pàgina els torna a agafar de l'adreça.
function enTornarEnrere() {
  var abans = JSON.stringify(estatFiltres);
  carregaFiltresDeLURL();
  if (JSON.stringify(estatFiltres) === abans) {
    return;
  }
  sincronitzaControls();
  pintaTot();
}

// L'única porta per canviar un filtre. `canvis` porta només els camps que
// canvien ({ comarca: 'Conflent' }). Posa els controls d'acord amb l'estat, el
// desa a l'adreça, torna a pintar i, si calia, torna als resultats.
function canviaFiltres(canvis) {
  Object.assign(estatFiltres, canvis);
  valorsNoEntesos = [];
  sincronitzaControls();
  desaFiltresALURL();
  pintaTot();
  tornaAlsResultats();
}

// La barra de filtres és enganxada a dalt i es pot tocar des del mig de la
// llista. Els resultats nous són més curts i començarien per sobre de la
// pantalla: si el primer ha quedat tapat, hi torna. Si no, no mou res.
function tornaAlsResultats() {
  var inici = document.getElementById('missatge-estat');
  if (actesDeLaLlista.length > 0) {
    inici = document.getElementById('llista-esdeveniments');
  } else if (!document.getElementById('franja-llarga-durada').hidden) {
    inici = document.getElementById('franja-llarga-durada');
  }
  var barra = document.getElementById('barra-filtres');
  if (inici.getBoundingClientRect().top < barra.getBoundingClientRect().bottom) {
    mesuraBarraFiltres(); // el filtre nou li ha pogut canviar l'alçada
    inici.scrollIntoView();
  }
}

// El valor que ha de tenir un filtre quan se'n toca un: el tocat, o cap si ja
// era el triat (tornar-hi el treu).
function alterna(actual, tocat) {
  if (actual === tocat) {
    return '';
  }
  return tocat;
}

// Posa tots els controls de la barra d'acord amb estatFiltres.
function sincronitzaControls() {
  marcaBotoActiu();
  document.getElementById('selector-categoria').value = estatFiltres.categoria;
  escriuCamp('camp-cerca', estatFiltres.cerca);
  escriuCamp('data-des', estatFiltres.des);
  escriuCamp('data-fins', estatFiltres.fins);
  actualitzaBotoEsborraDates();
}

// Escriu un camp de text o de data només si diu una altra cosa: una data a mig
// teclejar val '', i tornar-hi a escriure '' n'esborraria el que ja s'hi ha posat.
function escriuCamp(id, valor) {
  var camp = document.getElementById(id);
  if (camp.value !== valor) {
    camp.value = valor;
  }
}

// S'ha tocat un poble al mapa: el filtra, o treu el filtre si ja era el triat.
function triaPoble(nom) {
  if (mateixPoble(nom, estatFiltres.municipi, INDEX_POBLES)) {
    canviaFiltres({ municipi: '' });
  } else {
    canviaFiltres({ municipi: nom });
  }
}

// S'ha tocat una comarca al mapa: la filtra (i treu el poble, perquè la
// tria es fa més ampla), o treu el filtre si ja era la triada.
function triaComarcaDelMapa(nom) {
  canviaFiltres({ comarca: alterna(estatFiltres.comarca, nom), municipi: '' });
}

// Buida els dos camps de data, també una data a mig teclejar.
function buidaCampsDeData() {
  document.getElementById('data-des').value = '';
  document.getElementById('data-fins').value = '';
}

// Treu el filtre de dates.
function treuLesDates() {
  buidaCampsDeData();
  canviaFiltres({ des: '', fins: '' });
}

// Treu tots els filtres d'un cop.
function esborraTotsElsFiltres() {
  buidaCampsDeData();
  canviaFiltres(filtresBuits());
}

// Prepara el botó «Esborra els filtres» del missatge de cap coincidència.
function configuraBotoEsborraFiltres() {
  var boto = document.getElementById('boto-esborra-filtres');
  boto.addEventListener('click', esborraTotsElsFiltres);
}

// ------------------------------------------------------- barra enganxada

// Mesura l'alçada de la barra de filtres i la desa a --sticky-top: les
// capçaleres de dia s'hi enganxen just a sota, i el scroll-padding-top del
// CSS fa que un salt a #d-AAAA-MM-DD no quedi tapat.
function mesuraBarraFiltres() {
  var barra = document.getElementById('barra-filtres');
  document.documentElement.style.setProperty('--sticky-top', barra.offsetHeight + 'px');
}

// Torna a mesurar la barra quan canvia de mida (ResizeObserver si n'hi ha,
// si no, en redimensionar la finestra).
function vigilaBarraFiltres() {
  mesuraBarraFiltres();
  if (typeof ResizeObserver === 'function') {
    var observador = new ResizeObserver(mesuraBarraFiltres);
    observador.observe(document.getElementById('barra-filtres'));
    return;
  }
  window.addEventListener('resize', mesuraBarraFiltres);
}

// Construeix els botons de comarca i el selector de categoria.
function construeixFiltres() {
  var grup = document.getElementById('filtre-comarques');
  var noms = [''].concat(COMARQUES);
  noms.forEach(function (nom) {
    var boto = document.createElement('button');
    boto.type = 'button';
    boto.className = 'boto-comarca';
    boto.textContent = nom === '' ? 'Totes · Toutes' : nom;
    boto.dataset.comarca = nom;
    var comptador = document.createElement('span');
    comptador.className = 'comptador-faceta';
    boto.appendChild(comptador);
    boto.setAttribute('aria-pressed', nom === estatFiltres.comarca ? 'true' : 'false');
    if (nom === estatFiltres.comarca) {
      boto.classList.add('actiu');
    }
    boto.addEventListener('click', function () {
      canviaFiltres({ comarca: nom });
    });
    grup.appendChild(boto);
  });

  var selector = document.getElementById('selector-categoria');
  var opcioTotes = document.createElement('option');
  opcioTotes.value = '';
  opcioTotes.textContent = 'Totes les categories · Toutes les catégories';
  selector.appendChild(opcioTotes);
  CATEGORIES.forEach(function (cat) {
    var opcio = document.createElement('option');
    opcio.value = cat.ca;
    opcio.textContent = textOpcioCategoria(cat, null);
    selector.appendChild(opcio);
  });
  selector.value = estatFiltres.categoria;
  selector.addEventListener('change', function () {
    canviaFiltres({ categoria: selector.value });
  });
}

// Prepara els dos camps de data (Del · Du / al · au) i el botó d'esborrar-los.
function construeixFiltreDates() {
  var campDes = document.getElementById('data-des');
  var campFins = document.getElementById('data-fins');

  campDes.value = estatFiltres.des;
  campFins.value = estatFiltres.fins;
  actualitzaBotoEsborraDates();

  campDes.addEventListener('change', function () {
    canviaFiltres({ des: campDes.value });
  });

  campFins.addEventListener('change', function () {
    canviaFiltres({ fins: campFins.value });
  });

  document.getElementById('boto-esborra-dates').addEventListener('click', treuLesDates);
}

// El temps sense teclejar, en mil·lisegons, abans de buscar.
var PAUSA_CERCA_MS = 250;

// Prepara el camp de cerca. Espera que es deixi d'escriure: cada canvi de
// filtre torna a pintar la pàgina i escriu l'adreça, i el navegador limita
// quantes vegades seguides es pot fer.
function configuraCerca() {
  var camp = document.getElementById('camp-cerca');
  var espera = null;
  camp.value = estatFiltres.cerca;
  camp.addEventListener('input', function () {
    clearTimeout(espera);
    espera = setTimeout(function () {
      canviaFiltres({ cerca: camp.value });
    }, PAUSA_CERCA_MS);
  });
}

// Construeix la fila d'icones de categoria de pantalla ampla (ENC-018): un
// botó per categoria, amb la icona i l'etiqueta curta en les dues llengües.
// Fa la mateixa feina que el selector, que és el que es veu en mòbil.
// Tornar a pitjar la categoria triada la treu.
function construeixIconesCategoria() {
  var grup = document.getElementById('filtre-icones-categoria');
  CATEGORIES.forEach(function (cat) {
    var boto = document.createElement('button');
    boto.type = 'button';
    boto.className = 'boto-icona-categoria';
    boto.dataset.categoria = cat.ca;
    boto.setAttribute('title', cat.ca + ' · ' + cat.fr);
    boto.setAttribute('aria-pressed', 'false');
    var icona = document.createElement('span');
    icona.className = 'icona-filtre';
    icona.setAttribute('aria-hidden', 'true');
    icona.innerHTML = iconaCategoria(cat.ca);
    boto.appendChild(icona);
    var ca = document.createElement('span');
    ca.className = 'etiqueta-curta-ca';
    ca.textContent = cat.curtCa;
    boto.appendChild(ca);
    var fr = document.createElement('span');
    fr.className = 'etiqueta-curta-fr';
    fr.lang = 'fr';
    fr.textContent = cat.curtFr;
    boto.appendChild(fr);
    boto.addEventListener('click', function () {
      canviaFiltres({ categoria: alterna(estatFiltres.categoria, cat.ca) });
    });
    grup.appendChild(boto);
  });
}

// Marca la icona de la categoria triada i posa a cada botó el seu recompte
// (al rètol per a lectors de pantalla; un botó sense actes queda apagat).
function pintaIconesCategoria(perCategoria) {
  document.querySelectorAll('.boto-icona-categoria').forEach(function (boto) {
    var nom = boto.dataset.categoria;
    var cat = categoriaPerNom(nom);
    var nombre = perCategoria[nom] || 0;
    var triada = estatFiltres.categoria === nom;
    boto.setAttribute('aria-pressed', triada ? 'true' : 'false');
    boto.setAttribute('aria-label', textOpcioCategoria(cat, nombre));
    boto.classList.toggle('sense-actes', nombre === 0);
  });
}

// Text d'una opció de categoria, amb el recompte entre parèntesis si n'hi ha.
function textOpcioCategoria(cat, nombre) {
  var text = cat.ca + ' · ' + cat.fr;
  if (nombre === null) {
    return text;
  }
  return text + ' (' + nombre + ')';
}

// Construeix les quatre dreceres de dates (Avui, Demà, Cap de setmana,
// Aquesta setmana). Omplen des i fins; tornar-hi a pitjar les buida.
function construeixDreceres() {
  var grup = document.getElementById('dreceres-dates');
  DRECERES.forEach(function (nom) {
    var etiqueta = ETIQUETES_DRECERES[nom];
    var boto = document.createElement('button');
    boto.type = 'button';
    boto.className = 'boto-drecera';
    boto.dataset.drecera = nom;
    boto.setAttribute('aria-pressed', 'false');
    afegeixTextBilingue(boto, etiqueta.ca, etiqueta.fr);
    boto.addEventListener('click', function () {
      triaDrecera(nom);
    });
    grup.appendChild(boto);
  });
}

// Aplica una drecera; si ja era activa, treu les dates.
function triaDrecera(nom) {
  var avui = avuiAMitjanit();
  if (esDreceraActiva(nom, estatFiltres, avui)) {
    treuLesDates();
    return;
  }
  canviaFiltres(intervalDeDrecera(nom, avui));
}

// Avui, a les 00:00 locals.
function avuiAMitjanit() {
  var avui = new Date();
  avui.setHours(0, 0, 0, 0);
  return avui;
}

// Afegeix a un element el català i, al costat, el francès en el seu estil.
function afegeixTextBilingue(element, textCa, textFr) {
  var ca = document.createElement('span');
  ca.className = 'text-ca';
  ca.textContent = textCa;
  element.appendChild(ca);
  var fr = document.createElement('span');
  fr.className = 'text-fr';
  fr.lang = 'fr';
  fr.textContent = ' · ' + textFr;
  element.appendChild(fr);
}

// Posa al dia el que la barra diu de l'estat: el botó del mòbil, comptadors,
// dreceres actives i xips de filtres actius. Es crida a cada pintat.
function actualitzaBarra() {
  pintaBotoObreFiltres();
  pintaComptadors();
  marcaDreceresActives();
  pintaFiltresActius();
}

// Escriu el recompte de cada comarca i de cada categoria, calculat amb els
// altres filtres actius. Un valor amb 0 es mostra apagat, no s'amaga.
function pintaComptadors() {
  var perComarca = comptaPerFaceta(esdeveniments, estatFiltres, 'comarca', INDEX_POBLES);
  document.querySelectorAll('.boto-comarca').forEach(function (boto) {
    var nombre = perComarca[boto.dataset.comarca] || 0;
    boto.querySelector('.comptador-faceta').textContent = ' ' + nombre;
    boto.classList.toggle('sense-actes', nombre === 0);
  });

  var perCategoria = comptaPerFaceta(esdeveniments, estatFiltres, 'categoria', INDEX_POBLES);
  var opcions = document.getElementById('selector-categoria').options;
  for (var i = 0; i < opcions.length; i++) {
    var opcio = opcions[i];
    var nombre = perCategoria[opcio.value] || 0;
    if (opcio.value === '') {
      opcio.textContent = 'Totes les categories · Toutes les catégories (' + nombre + ')';
    } else {
      opcio.textContent = textOpcioCategoria(categoriaPerNom(opcio.value), nombre);
    }
    opcio.classList.toggle('sense-actes', nombre === 0);
  }
  pintaIconesCategoria(perCategoria);
}

// La categoria { ca, fr } de CATEGORIES que porta aquest nom català.
function categoriaPerNom(nom) {
  return CATEGORIES.filter(function (cat) {
    return cat.ca === nom;
  })[0];
}

// Marca amb aria-pressed les dreceres l'interval de les quals és el de l'estat.
function marcaDreceresActives() {
  var avui = avuiAMitjanit();
  document.querySelectorAll('.boto-drecera').forEach(function (boto) {
    var activa = esDreceraActiva(boto.dataset.drecera, estatFiltres, avui);
    boto.setAttribute('aria-pressed', activa ? 'true' : 'false');
  });
}

// Pinta, sota la barra, un xip per filtre actiu (es treu d'un toc) i
// «Esborra-ho tot». Sense cap filtre actiu, el bloc s'amaga.
function pintaFiltresActius() {
  var bloc = document.getElementById('filtres-actius');
  bloc.textContent = '';
  if (!hiHaFiltres(estatFiltres)) {
    bloc.hidden = true;
    return;
  }
  if (estatFiltres.comarca !== '') {
    bloc.appendChild(creaXipActiu(estatFiltres.comarca, '', function () {
      canviaFiltres({ comarca: '' });
    }));
  }
  if (estatFiltres.municipi !== '') {
    bloc.appendChild(creaXipActiu(estatFiltres.municipi, '', function () {
      canviaFiltres({ municipi: '' });
    }));
  }
  if (estatFiltres.categoria !== '') {
    var cat = categoriaPerNom(estatFiltres.categoria);
    bloc.appendChild(creaXipActiu(cat.ca, cat.fr, function () {
      canviaFiltres({ categoria: '' });
    }));
  }
  if (estatFiltres.cerca !== '') {
    bloc.appendChild(creaXipActiu('«' + estatFiltres.cerca + '»', '', function () {
      canviaFiltres({ cerca: '' });
    }));
  }
  if (estatFiltres.des !== '' || estatFiltres.fins !== '') {
    var interval = textIntervalDeLEstat();
    bloc.appendChild(creaXipActiu(interval.ca, interval.fr, treuLesDates));
  }
  var esborra = document.createElement('button');
  esborra.type = 'button';
  esborra.className = 'boto-esborra-tot';
  afegeixTextBilingue(esborra, 'Esborra-ho tot', 'Tout effacer');
  esborra.addEventListener('click', esborraTotsElsFiltres);
  bloc.appendChild(esborra);
  bloc.hidden = false;
}

// El text del xip de dates: el nom de la drecera si n'hi ha una d'activa,
// si no l'interval («12 de desembre – 13 de desembre»).
function textIntervalDeLEstat() {
  var avui = avuiAMitjanit();
  var activa = DRECERES.filter(function (nom) {
    return esDreceraActiva(nom, estatFiltres, avui);
  })[0];
  if (activa) {
    return ETIQUETES_DRECERES[activa];
  }
  return textIntervalDates(estatFiltres.des, estatFiltres.fins);
}

// Crea un xip de filtre actiu; en pitjar-lo es crida `treu`.
// textFr pot ser '' (una comarca es diu igual en les dues llengües).
function creaXipActiu(textCa, textFr, treu) {
  var xip = document.createElement('button');
  xip.type = 'button';
  xip.className = 'xip-actiu';
  var nom = textCa;
  if (textFr !== '') {
    afegeixTextBilingue(xip, textCa, textFr);
    nom = textCa + ' · ' + textFr;
  } else {
    xip.textContent = textCa;
  }
  xip.setAttribute('aria-label', 'Treu el filtre ' + nom + ' · Retirer le filtre ' + nom);
  var creu = document.createElement('span');
  creu.className = 'creu-xip';
  creu.setAttribute('aria-hidden', 'true');
  creu.textContent = '×';
  xip.appendChild(creu);
  xip.addEventListener('click', treu);
  return xip;
}

// Mostra el botó d'esborrar només quan hi ha alguna data triada.
function actualitzaBotoEsborraDates() {
  var botoEsborra = document.getElementById('boto-esborra-dates');
  botoEsborra.hidden = (estatFiltres.des === '' && estatFiltres.fins === '');
}

// Marca visualment el botó de comarca actiu.
function marcaBotoActiu() {
  var botons = document.querySelectorAll('.boto-comarca');
  botons.forEach(function (boto) {
    var actiu = boto.dataset.comarca === estatFiltres.comarca;
    boto.classList.toggle('actiu', actiu);
    boto.setAttribute('aria-pressed', actiu ? 'true' : 'false');
  });
}

// ------------------------------------------------------------------ pintat

// Pinta la pàgina sencera: la llista per dies i la franja de llarga durada
// (que també acull les activitats recurrents).
function pintaTot() {
  var llista = document.getElementById('llista-esdeveniments');
  llista.textContent = '';
  actesDeLaLlista = [];
  diaDelTall = '';
  document.getElementById('boto-mes-actes').hidden = true;
  buidaFranjaLlarga();
  document.getElementById('boto-esborra-filtres').hidden = true;
  actualitzaBarra();
  avisaDeLAdreca();
  situaFranja();
  pintaSeleccio(esdeveniments, estatFiltres); // seleccio.js (ENC-013)
  pintaMapa(esdeveniments, estatFiltres, INDEX_POBLES); // mapa.js (D-18)

  if (estatCarrega !== 'feta') {
    amagaRecompte();
    mostraMissatgeDeCarrega();
    return;
  }

  if (esdeveniments.length === 0) {
    amagaRecompte();
    mostraMissatge('Encara no hi ha esdeveniments publicats. · Aucun événement publié pour le moment.');
    return;
  }

  // Reparteix en dues bandes: llarga durada o recurrent va a la franja, la
  // resta a la llista per dies.
  var filtrats = esdevenimentsFiltrats(esdeveniments, estatFiltres, INDEX_POBLES);
  if (sonDatesPassades()) {
    filtrats = [];
  }
  var curts = [];
  var llargs = [];
  filtrats.forEach(function (e) {
    if (vaALaFranja(e)) {
      llargs.push(e);
    } else {
      curts.push(e);
    }
  });
  pintaRecompte(curts.length, llargs.length);

  if (filtrats.length === 0) {
    mostraMissatge(textSenseResultats());
    document.getElementById('boto-esborra-filtres').hidden = false;
    return;
  }

  amagaMissatge();

  actesDeLaLlista = curts;
  primerDia = primerDiaDeLaLlista(estatFiltres, textDeData(avuiAMitjanit()));
  diaDelTall = diaDelPrimerTall(curts);
  pintaLlistaPerDies(actesFinsAlTall(curts, '', diaDelTall), llista, 0);
  pintaBotoMesActes();
  pintaFranjaLlarga(llargs);
}

// Diu si un acte va a la franja (dura més de cinc dies, o es repeteix) i no a
// la llista per dies.
function vaALaFranja(e) {
  return esLlargaDurada(e) || Boolean(e.periodicitat);
}

// Per què no surt res: les dates són al revés, o cap acte no coincideix.
function textSenseResultats() {
  if (esIntervalInvertit(estatFiltres.des, estatFiltres.fins)) {
    return 'La segona data és anterior a la primera · La seconde date précède la première';
  }
  if (sonDatesPassades()) {
    return 'Aquestes dates ja han passat · Ces dates sont déjà passées';
  }
  return 'Cap acte no coincideix amb els filtres · Aucun événement ne correspond aux filtres';
}

// Diu si les dates triades s'acaben abans d'avui. L'agenda no guarda els actes
// passats: el que dura encara hi sortiria, i semblaria tot el que hi havia (D-37).
function sonDatesPassades() {
  return estatFiltres.fins !== '' && estatFiltres.fins < textDeData(avuiAMitjanit());
}

// Diu si el visitant ha triat alguna data.
function hiHaDates() {
  return estatFiltres.des !== '' || estatFiltres.fins !== '';
}

// Posa la franja davant de la llista o, amb dates triades, a sota (D-35): un
// curs o una exposició toquen l'interval, però el que es fa aquell dia va primer.
function situaFranja() {
  var lloc = 'franja-a-dalt';
  if (hiHaDates()) {
    lloc = 'franja-a-baix';
  }
  document.getElementById(lloc).appendChild(document.getElementById('franja-llarga-durada'));
  document.getElementById('nota-franja').hidden = !hiHaDates();
}

// ------------------------------------------------- tall de la llista (D-15)

// El darrer dia que surt d'entrada: el del primer bloc, o el de l'últim acte
// si hi ha un interval de dates triat (aleshores no es talla res). Si
// l'adreça porta un dia (#d-AAAA-MM-DD) més enllà, s'hi arriba.
function diaDelPrimerTall(curts) {
  if (curts.length === 0) {
    return '';
  }
  var darrer = diaALaLlista(curts[curts.length - 1], primerDia);
  if (!esPotTallarLaLlista(estatFiltres)) {
    return darrer;
  }
  var tall = darrerDiaDelBloc(curts, '', primerDia);
  var diaDeLAdreca = diaDeLaMarca(window.location.hash);
  if (diaDeLAdreca > tall) {
    tall = diaDeLAdreca;
  }
  if (tall > darrer) {
    tall = darrer;
  }
  return tall;
}

// El dia d'una marca d'adreça '#d-AAAA-MM-DD', o '' si no n'és cap.
function diaDeLaMarca(marca) {
  var trobat = /^#d-(\d{4}-\d{2}-\d{2})$/.exec(marca || '');
  if (trobat === null) {
    return '';
  }
  return trobat[1];
}

// Els actes de la llista que van a un dia després de `desDe` i fins a `finsA`.
function actesFinsAlTall(curts, desDe, finsA) {
  return curts.filter(function (e) {
    var dia = diaALaLlista(e, primerDia);
    return dia > desDe && dia <= finsA;
  });
}

// Mostra el botó «Mostra més actes (N)» sota la llista si queden actes
// amagats, i l'amaga si no.
function pintaBotoMesActes() {
  var boto = document.getElementById('boto-mes-actes');
  var amagats = nombreDespresDelTall(actesDeLaLlista, diaDelTall, primerDia);
  boto.textContent = '';
  if (amagats === 0) {
    boto.hidden = true;
    return;
  }
  var text = textBotoMesActes(amagats);
  var ca = document.createElement('span');
  ca.className = 'boto-ca';
  ca.textContent = text.ca;
  boto.appendChild(ca);
  var fr = document.createElement('span');
  fr.className = 'boto-fr';
  fr.lang = 'fr';
  fr.textContent = text.fr;
  boto.appendChild(fr);
  boto.hidden = false;
}

// Afegeix a la llista els dies fins a `nouTall` (sense tornar a pintar els
// que ja hi són) i posa al dia el botó. Torna la primera secció nova, o null.
function mostraFinsAlDia(nouTall) {
  if (nouTall <= diaDelTall) {
    return null;
  }
  var llista = document.getElementById('llista-esdeveniments');
  var jaPintats = actesFinsAlTall(actesDeLaLlista, '', diaDelTall).length;
  var nous = actesFinsAlTall(actesDeLaLlista, diaDelTall, nouTall);
  diaDelTall = nouTall;
  pintaLlistaPerDies(nous, llista, jaPintats);
  pintaBotoMesActes();
  if (nous.length === 0) {
    return null;
  }
  return document.getElementById('d-' + diaALaLlista(nous[0], primerDia));
}

// «Mostra més actes»: afegeix el bloc següent i hi porta el focus, a la
// capçalera del primer dia nou, perquè el teclat i el lector de pantalla
// continuïn on comença el que és nou.
function mostraBlocSeguent() {
  var nouTall = darrerDiaDelBloc(actesDeLaLlista, diaDelTall, primerDia);
  var seccio = mostraFinsAlDia(nouTall);
  if (seccio === null) {
    return;
  }
  var titol = seccio.querySelector('.titol-dia');
  titol.setAttribute('tabindex', '-1');
  titol.focus();
}

// Prepara els botons «Mostra més actes» i «Veure-les totes»,
// i l'escolta dels salts a un dia.
function configuraBotoMesActes() {
  document.getElementById('boto-mes-actes').addEventListener('click', mostraBlocSeguent);
  document.getElementById('boto-mes-franja').addEventListener('click', alternaFranja);
  window.addEventListener('hashchange', enCanviarLaMarca);
}

// Desplega la llista fins al dia donat, si és més enllà del tall (un enllaç
// de la tria de la setmana o d'una adreça compartida no pot caure al buit).
function revelaFinsAlDia(dia) {
  if (dia === '' || dia <= diaDelTall || actesDeLaLlista.length === 0) {
    return;
  }
  var tall = dia;
  var darrer = diaALaLlista(actesDeLaLlista[actesDeLaLlista.length - 1], primerDia);
  if (tall > darrer) {
    tall = darrer;
  }
  mostraFinsAlDia(tall);
}

// L'adreça ha canviat de marca (#d-AAAA-MM-DD): si el dia era amagat, el
// desplega i hi salta (el navegador no hi ha pogut saltar, no existia).
function enCanviarLaMarca() {
  var dia = diaDeLaMarca(window.location.hash);
  if (dia === '' || dia <= diaDelTall) {
    return;
  }
  saltaAlDia(dia);
}

// Porta la pàgina al dia donat, desplegant la llista si cal. En carregar, el
// navegador ja ha provat de saltar a la marca de l'adreça, però la llista
// encara no hi era. Un dia sense cap acte no mou res.
function saltaAlDia(dia) {
  if (dia === '') {
    return;
  }
  revelaFinsAlDia(dia);
  var seccio = document.getElementById('d-' + dia);
  if (seccio !== null) {
    seccio.scrollIntoView();
  }
}

// L'enllaç d'un acte (?acte=…, clauDActe): porta la pàgina a l'acte i
// l'obre. Si ja no hi és, ho diu.
function obreActeDeLAdreca() {
  var clau = new URLSearchParams(window.location.search).get('acte');
  if (clau === null) {
    return;
  }
  var e = acteDeLaClau(esdeveniments, clau);
  if (e === null) {
    mostraAvisDeLAdreca('L’acte d’aquest enllaç ja no és a l’agenda, o ha canviat.',
      'L’événement de ce lien n’est plus dans l’agenda, ou il a changé.');
    return;
  }
  if (vaALaFranja(e)) {
    obreFilaDeLaFranja(e);
    return;
  }
  desplegaActeDeLaLlista(e); // seleccio.js
}

// Obre la fila de la franja d'aquest acte i hi porta la pàgina.
function obreFilaDeLaFranja(e) {
  if (franjaOrdenada.indexOf(e) >= MAX_FRANJA_PLEGADA) {
    desplegaFranja();
  }
  document.querySelectorAll('.fila-recurrent').forEach(function (fila) {
    if (fila.acte === e) {
      fila.plec.open = true;
      fila.scrollIntoView();
    }
  });
}

// Pinta el recompte viu: quants actes surten i de quants; amb dates triades,
// els que duren es compten a part (textRecompteAmbDates).
// N'hi ha dos, el de sobre la llista i el de la fila del mòbil: el CSS en
// mostra un de sol segons l'amplada. També posa al dia «Mostra N actes».
function pintaRecompte(puntuals, llargs) {
  var nombre = puntuals + llargs;
  var text = textRecompte(nombre, esdeveniments.length, hiHaFiltres(estatFiltres));
  var mostra = textBotoMostra(nombre);
  if (hiHaDates()) {
    text = textRecompteAmbDates(puntuals, llargs);
    mostra = { ca: 'Mostra ' + text.ca, fr: 'Voir ' + text.fr };
  }
  ['recompte', 'recompte-barra'].forEach(function (id) {
    var recompte = document.getElementById(id);
    recompte.textContent = '';

    var ca = document.createElement('span');
    ca.className = 'recompte-ca';
    ca.textContent = text.ca;
    recompte.appendChild(ca);

    var fr = document.createElement('span');
    fr.className = 'recompte-fr';
    fr.lang = 'fr';
    fr.textContent = ' · ' + text.fr;
    recompte.appendChild(fr);

    recompte.hidden = false;
  });

  var boto = document.getElementById('boto-mostra-actes');
  boto.textContent = '';
  afegeixTextBilingue(boto, mostra.ca, mostra.fr);
}

// Amaga el recompte (sense dades o amb error de càrrega no hi ha res a comptar).
function amagaRecompte() {
  document.getElementById('recompte').hidden = true;
  document.getElementById('recompte-barra').hidden = true;
}

// ------------------------------------------------- full de filtres (mòbil)

// Posa el botó «Filtres · Filtres (N)» de la fila del mòbil.
function pintaBotoObreFiltres() {
  var boto = document.getElementById('boto-obre-filtres');
  var nombre = nombreFiltresActius(estatFiltres);
  var sufix = '';
  if (nombre > 0) {
    sufix = ' (' + nombre + ')';
  }
  boto.textContent = '';
  afegeixTextBilingue(boto, 'Filtres', 'Filtres' + sufix);
}

// Obre el full: hi mou els controls de la barra (el mateix node) i el mostra
// amb showModal(), que deixa el fons inert.
function obreFullFiltres() {
  var full = document.getElementById('full-filtres');
  document.getElementById('cos-full-filtres').appendChild(document.getElementById('controls-filtres'));
  full.showModal();
}

// En tancar el full (creu, «Mostra N actes» o Esc), els controls tornen a la
// barra i el focus, al botó que l'ha obert.
function enTancarFullFiltres() {
  document.getElementById('barra-filtres').appendChild(document.getElementById('controls-filtres'));
  document.getElementById('boto-obre-filtres').focus();
}

// Tanca el full si és obert.
function tancaFullFiltres() {
  var full = document.getElementById('full-filtres');
  if (full.open) {
    full.close();
  }
}

// Prepara el botó que obre el full i els tres que el tanquen o el buiden.
function configuraFullFiltres() {
  pintaBotoObreFiltres();
  document.getElementById('boto-obre-filtres').addEventListener('click', obreFullFiltres);
  document.getElementById('boto-tanca-filtres').addEventListener('click', tancaFullFiltres);
  document.getElementById('boto-mostra-actes').addEventListener('click', tancaFullFiltres);
  document.getElementById('boto-esborra-full').addEventListener('click', esborraTotsElsFiltres);
  document.getElementById('full-filtres').addEventListener('close', enTancarFullFiltres);
}

// Pinta la llista cronològica agrupada per dia dins del contenidor donat:
// una <section id="d-AAAA-MM-DD"> per dia, amb la capçalera i les targetes.
// `primerIndex` continua l'alternança d'inclinació quan s'afegeix un bloc.
function pintaLlistaPerDies(llistaEsdeveniments, contenidor, primerIndex) {
  var avui = avuiAMitjanit();
  var diaAnterior = '';
  var seccio = null;
  var comptador = primerIndex;
  llistaEsdeveniments.forEach(function (e) {
    var dia = diaALaLlista(e, primerDia);
    if (dia !== diaAnterior) {
      seccio = creaSeccioDia(dia, avui);
      contenidor.appendChild(seccio);
      diaAnterior = dia;
    }
    seccio.appendChild(creaTargeta(e, comptador, true));
    comptador++;
  });
}

// Crea la secció d'un dia, amb el seu id (d-AAAA-MM-DD) i la capçalera.
function creaSeccioDia(textData, avui) {
  var seccio = document.createElement('section');
  seccio.className = 'dia';
  seccio.id = 'd-' + textData;
  seccio.appendChild(creaTitolDia(textData, avui));
  return seccio;
}

// La franja va al davant de la llista, en files compactes (sense cartell):
// d'entrada, només les primeres (les que s'acaben abans); el botó de sota
// hi posa la resta. Ha d'ocupar menys que la tria de la setmana: un acte
// recurrent es pot trobar qualsevol altre dia, un de puntual no.
var MAX_FRANJA_PLEGADA = 3;

// Les targetes de la franja d'ara, ja ordenades (per al botó de desplegar).
var franjaOrdenada = [];

// Buida la franja de llarga durada i l'amaga. Es crida al principi de
// cada pintat, perquè un canvi de filtre no hi deixi targetes velles.
function buidaFranjaLlarga() {
  var franja = document.getElementById('franja-llarga-durada');
  var llista = document.getElementById('llista-llarga-durada');
  if (franja === null || llista === null) {
    return; // pàgines sense franja (p. ex. una versió reduïda)
  }
  llista.textContent = '';
  franja.hidden = true;
  document.getElementById('boto-mes-franja').hidden = true;
}

// Pinta la franja de llarga durada, ordenada pel que s'acaba abans:
// el que està a punt de tancar surt primer. Si no hi ha res, no es mostra.
function pintaFranjaLlarga(llargs) {
  var franja = document.getElementById('franja-llarga-durada');
  var llista = document.getElementById('llista-llarga-durada');
  if (franja === null || llista === null) {
    return;
  }
  if (llargs.length === 0) {
    return; // buidaFranjaLlarga ja l'ha amagada
  }

  // Còpia abans d'ordenar: no toquem l'ordre de la llista filtrada.
  var ordenats = llargs.slice();
  ordenats.sort(function (a, b) {
    if (a.data_fi < b.data_fi) {
      return -1;
    }
    if (a.data_fi > b.data_fi) {
      return 1;
    }
    if (a.data_inici < b.data_inici) {
      return -1;
    }
    if (a.data_inici > b.data_inici) {
      return 1;
    }
    return 0;
  });

  ordenats.slice(0, MAX_FRANJA_PLEGADA).forEach(function (e) {
    llista.appendChild(creaFilaRecurrent(e));
  });
  franjaOrdenada = ordenats;
  pintaBotoMesFranja(ordenats);

  franja.hidden = false;
}

// Una fila compacta de la franja: una miniatura petita del cartell i un
// <details> natiu. Tancat, el títol i una línia (municipi i «cada dissabte»
// o «Fins al …»); obert, les descripcions, l'organitzador i la font.
function creaFilaRecurrent(e) {
  var article = document.createElement('article');
  article.className = 'fila-recurrent';
  article.appendChild(creaMiniCartell(e));
  var plec = document.createElement('details');
  var resum = document.createElement('summary');

  var titol = document.createElement('h3');
  titol.className = 'titol-esdeveniment';
  titol.textContent = e.titol;
  resum.appendChild(titol);
  resum.appendChild(creaMetaCompacta(e));
  if (e.credit_cartell) {
    resum.appendChild(creaCredit(e));
  }
  plec.appendChild(resum);

  plec.appendChild(creaDetalls(e));
  article.appendChild(plec);
  article.acte = e; // per trobar-la des de l'adreça (obreFilaDeLaFranja)
  article.plec = plec;
  return article;
}

// La miniatura d'una fila compacta: el mateix botó que obre el visor que a
// les targetes, en petit; sense cartell, la icona de la categoria.
function creaMiniCartell(e) {
  var marc = document.createElement('div');
  marc.className = 'mini-cartell';
  if (e.imatge_url) {
    marc.appendChild(creaBotoCartell(e));
    return marc;
  }
  marc.classList.add('sense-imatge');
  var icona = document.createElement('span');
  icona.className = 'icona-categoria';
  icona.setAttribute('aria-hidden', 'true');
  icona.innerHTML = iconaCategoria(e.categoria);
  marc.appendChild(icona);
  return marc;
}

// La línia de sota del títol d'una fila compacta: municipi · quan.
function creaMetaCompacta(e) {
  var meta = document.createElement('p');
  meta.className = 'meta meta-compacta';
  if (e.municipi) {
    meta.appendChild(document.createTextNode(e.municipi));
  }
  var quan = '';
  if (e.periodicitat) {
    quan = e.periodicitat;
  } else if (e.data_fi && e.data_fi !== e.data_inici) {
    quan = finsAl(e.data_fi);
  }
  if (quan) {
    if (meta.childNodes.length > 0) {
      meta.appendChild(document.createTextNode(' · '));
    }
    var span = document.createElement('span');
    span.className = 'quan';
    span.textContent = quan;
    meta.appendChild(span);
  }
  return meta;
}

// Si la franja té més targetes de les que surten plegada, el botó
// «Veure-les totes (N)» les afegeix; desplegada, el mateix botó la plega.
function pintaBotoMesFranja(ordenats) {
  var boto = document.getElementById('boto-mes-franja');
  boto.textContent = '';
  if (ordenats.length <= MAX_FRANJA_PLEGADA) {
    boto.hidden = true;
    return;
  }
  afegeixTextBilingue(boto, 'Veure-les totes (' + ordenats.length + ')',
    'Les voir toutes (' + ordenats.length + ')');
  boto.setAttribute('aria-expanded', 'false');
  boto.hidden = false;
}

// El botó de la franja: la desplega o la torna a plegar.
function alternaFranja() {
  var boto = document.getElementById('boto-mes-franja');
  if (boto.getAttribute('aria-expanded') === 'true') {
    plegaFranja();
    return;
  }
  desplegaFranja().focus();
}

// Afegeix a la franja les targetes que hi faltaven. Torna la primera de nova.
function desplegaFranja() {
  var llista = document.getElementById('llista-llarga-durada');
  var primera = null;
  franjaOrdenada.slice(MAX_FRANJA_PLEGADA).forEach(function (e) {
    var targeta = creaFilaRecurrent(e);
    llista.appendChild(targeta);
    if (primera === null) {
      primera = targeta;
    }
  });
  primera.setAttribute('tabindex', '-1');
  var boto = document.getElementById('boto-mes-franja');
  boto.textContent = '';
  afegeixTextBilingue(boto, 'Mostra’n menys', 'En voir moins');
  boto.setAttribute('aria-expanded', 'true');
  return primera;
}

// Deixa la franja amb les primeres targetes, i torna al seu començament.
function plegaFranja() {
  document.getElementById('llista-llarga-durada').textContent = '';
  pintaFranjaLlarga(franjaOrdenada);
  document.getElementById('franja-llarga-durada').scrollIntoView();
}

// Crea la capçalera d'un dia: "23 Juny, Dimarts · 23 Juin, Mardi", amb
// «Avui, …» o «Demà, …» al davant quan toca (etiquetaRelativa).
function creaTitolDia(textData, avui) {
  var data = analitzaData(textData);
  var relativa = etiquetaRelativa(data, avui);
  var prefixCa = '';
  var prefixFr = '';
  if (relativa !== null) {
    prefixCa = relativa.ca + ', ';
    prefixFr = relativa.fr + ', ';
  }
  var titol = document.createElement('h2');
  titol.className = 'titol-dia';

  var ca = document.createElement('span');
  ca.className = 'dia-ca';
  ca.textContent = prefixCa + etiquetaDiaCa(data);
  titol.appendChild(ca);

  var fr = document.createElement('span');
  fr.className = 'dia-fr';
  fr.lang = 'fr';
  fr.textContent = '· ' + prefixFr + etiquetaDiaFr(data);
  titol.appendChild(fr);

  return titol;
}

// Crea la targeta d'un esdeveniment (cartell + cos); l'índex alterna la
// inclinació. Les de la llista per dies porten la data completa amagada
// per als lectors de pantalla (ambDataCompleta).
function creaTargeta(e, index, ambDataCompleta) {
  var article = document.createElement('article');
  article.className = 'esdeveniment ' + (index % 2 === 0 ? 'gir-esquerra' : 'gir-dreta');
  article.appendChild(creaCartell(e));
  article.appendChild(creaCos(e, ambDataCompleta));
  return article;
}

// Crea la columna del cartell amb la banderola de categoria a dalt.
// Si no hi ha imatge, mostra la icona de la categoria com a substitut.
// Quan hi ha imatge, la miniatura és un botó que obre el visor (obreVisor):
// els cartells sovint porten informació que no cap a la miniatura.
function creaCartell(e) {
  var marc = document.createElement('div');
  marc.className = 'imatge-esdeveniment';

  if (e.imatge_url) {
    marc.appendChild(creaBotoCartell(e));
  } else {
    marc.classList.add('sense-imatge');
    var icona = document.createElement('span');
    icona.className = 'icona-categoria';
    icona.setAttribute('aria-hidden', 'true');
    icona.innerHTML = iconaCategoria(e.categoria);
    marc.appendChild(icona);
  }

  if (e.categoria) {
    marc.appendChild(creaBanderola(e.categoria));
  }

  return marc;
}

// La línia amb l'autor de la foto, al costat de la miniatura (D-30).
function creaCredit(e) {
  var credit = document.createElement('p');
  credit.className = 'credit-cartell';
  credit.textContent = textDelCredit(e);
  return credit;
}

// Crea el botó-miniatura del cartell; en pitjar-lo obre el visor a mida grossa.
function creaBotoCartell(e) {
  var boto = document.createElement('button');
  boto.type = 'button';
  boto.className = 'obre-cartell';
  boto.setAttribute('aria-label', 'Veure el cartell sencer · Voir l’affiche en grand');

  var imatge = document.createElement('img');
  posaCartellPetit(imatge, e.imatge_url);
  imatge.alt = 'Cartell: ' + e.titol;
  imatge.loading = 'lazy';
  boto.appendChild(imatge);

  boto.addEventListener('click', function () {
    obreVisor(e, boto);
  });

  return boto;
}

// Crea la banderola amb el nom de la categoria (a dalt del cartell).
function creaBanderola(categoria) {
  var banderola = document.createElement('span');
  banderola.className = 'banderola-categoria';
  banderola.textContent = categoria;
  return banderola;
}

// Torna l'SVG de la icona d'una categoria (o una icona per defecte).
function iconaCategoria(categoria) {
  return CATEGORIA_ICONES[categoria] || ICONA_DEFECTE;
}

// Crea el cos visible: títol, (data per a lectors de pantalla), comarca,
// meta i el botó "Veure més".
// El títol no és mai un enllaç: el de la font és dins dels detalls, amb el nom
// del web on porta (creaEnllacFont).
function creaCos(e, ambDataCompleta) {
  var cos = document.createElement('div');
  cos.className = 'cos-esdeveniment';
  cos.acte = e; // per trobar-lo des de la tria (desplegaActeDeLaLlista())

  var titol = document.createElement('h3');
  titol.className = 'titol-esdeveniment';
  titol.textContent = e.titol;
  cos.appendChild(titol);

  if (ambDataCompleta === true) {
    var dataAmagada = document.createElement('p');
    dataAmagada.className = 'visualment-amagat';
    dataAmagada.textContent = dataCompleta(analitzaData(e.data_inici));
    cos.appendChild(dataAmagada);
  }

  if (e.comarca) {
    var comarca = document.createElement('p');
    comarca.className = 'comarca';
    comarca.textContent = e.comarca;
    cos.appendChild(comarca);
  }

  cos.appendChild(creaMeta(e));
  if (e.credit_cartell) {
    cos.appendChild(creaCredit(e));
  }

  cos.appendChild(creaDetalls(e));
  cos.appendChild(creaBotoMes(cos));

  return cos;
}

// Crea el bloc amagat amb les descripcions, l'associació, l'enllaç de la font
// i les dues accions (compartir l'acte, avisar d'un error).
function creaDetalls(e) {
  var detalls = document.createElement('div');
  detalls.className = 'detalls';

  if (e.descripcio_ca) {
    var ca = document.createElement('p');
    ca.className = 'descripcio-ca';
    ca.textContent = e.descripcio_ca;
    detalls.appendChild(ca);
  }
  if (e.descripcio_fr) {
    var fr = document.createElement('p');
    fr.className = 'descripcio-fr';
    fr.lang = 'fr';
    fr.textContent = e.descripcio_fr;
    detalls.appendChild(fr);
  }
  if (e.associacio) {
    var assoc = document.createElement('p');
    assoc.className = 'associacio';
    assoc.textContent = 'Organitza · Organise : ' + e.associacio;
    detalls.appendChild(assoc);
  }
  if (esUrlSegura(e.font_url)) {
    detalls.appendChild(creaEnllacFont(e));
  }
  detalls.appendChild(creaAccions(e));

  return detalls;
}

// L'enllaç al web de qui organitza: s'obre en una pestanya nova, perquè en
// tornar l'acte continuï obert, i diu a quin web porta.
function creaEnllacFont(e) {
  var font = document.createElement('a');
  font.className = 'enllac-font';
  font.href = e.font_url;
  font.target = '_blank';
  font.rel = 'noopener';
  afegeixTextBilingue(font, 'Més informació', 'Plus d’informations');
  var web = document.createElement('span');
  web.className = 'web-font';
  web.textContent = ' (' + new URL(e.font_url).hostname.replace(/^www\./, '') + ' ↗)';
  font.appendChild(web);
  return font;
}

// Els dos botons del peu dels detalls: compartir l'acte i avisar d'un error.
function creaAccions(e) {
  var accions = document.createElement('p');
  accions.className = 'accions-acte';

  var comparteix = creaBotoAccio('Comparteix', 'Partager');
  comparteix.addEventListener('click', function () {
    comparteixActe(e, comparteix);
  });
  accions.appendChild(comparteix);

  var error = creaBotoAccio('Hi ha un error?', 'Une erreur ?');
  error.addEventListener('click', function () {
    avisaDUnError(e, error);
  });
  accions.appendChild(error);
  return accions;
}

// Un botó petit amb el text en les dues llengües.
function creaBotoAccio(textCa, textFr) {
  var boto = document.createElement('button');
  boto.type = 'button';
  boto.className = 'boto-accio';
  afegeixTextBilingue(boto, textCa, textFr);
  return boto;
}

// Canvia el text d'un botó d'acció.
function posaTextAlBoto(boto, textCa, textFr) {
  boto.textContent = '';
  afegeixTextBilingue(boto, textCa, textFr);
}

// L'adreça que porta directament a un acte.
function adrecaDActe(e) {
  return window.location.origin + window.location.pathname + '?acte=' + encodeURIComponent(clauDActe(e));
}

// Obre el menú de compartir del telèfon o, si no n'hi ha, copia l'enllaç.
async function comparteixActe(e, boto) {
  var adreca = adrecaDActe(e);
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: e.titol, url: adreca });
    } catch (error) { /* el visitant ha tancat el menú: no ha passat res */ }
    return;
  }
  try {
    await navigator.clipboard.writeText(adreca);
    posaTextAlBoto(boto, 'Enllaç copiat', 'Lien copié');
  } catch (error) {
    boto.textContent = adreca; // sense permís per copiar: l'enllaç, a la vista
  }
}

// Obre un correu a punt per avisar d'un error, amb l'acte ja escrit. L'adreça
// es munta ara, i també es posa a la vista: potser no hi ha programa de correu.
function avisaDUnError(e, boto) {
  var adreca = CONTACTE.join('@');
  var assumpte = 'Error a l’agenda: ' + e.titol + ' (' + e.data_inici + ')';
  var cos = adrecaDActe(e) + '\n\nQuè cal corregir? · Que faut-il corriger ?\n';
  boto.textContent = adreca;
  window.location.href = 'mailto:' + adreca + '?subject=' + encodeURIComponent(assumpte) +
    '&body=' + encodeURIComponent(cos);
}

// Crea el botó que desplega o plega els detalls del cos indicat.
function creaBotoMes(cos) {
  var boto = document.createElement('button');
  boto.type = 'button';
  boto.className = 'boto-mes';
  boto.setAttribute('aria-expanded', 'false');
  boto.textContent = 'Veure més · Voir plus';
  boto.addEventListener('click', function () {
    var obert = cos.classList.toggle('obert');
    boto.setAttribute('aria-expanded', obert ? 'true' : 'false');
    boto.textContent = obert ? 'Veure menys · Voir moins' : 'Veure més · Voir plus';
  });
  return boto;
}

// Crea la línia meta: hora · (pin) lloc, municipi · fins al ...
// La data i l'hora porten l'accent de color (classe "quan").
function creaMeta(e) {
  var meta = document.createElement('p');
  meta.className = 'meta';

  if (e.hora) {
    var hora = document.createElement('span');
    hora.className = 'quan';
    hora.textContent = e.hora + ' h';
    meta.appendChild(hora);
  }
  if (jaHaComencat(e, new Date())) {
    var comencat = document.createElement('span');
    comencat.className = 'ja-comencat';
    comencat.textContent = ' (ja ha començat · déjà commencé)';
    meta.appendChild(comencat);
  }

  var lloc = textLloc(e);
  if (lloc) {
    if (meta.childNodes.length > 0) {
      meta.appendChild(document.createTextNode(' · '));
    }
    var pin = document.createElement('span');
    pin.className = 'icona-pin';
    pin.setAttribute('aria-hidden', 'true');
    pin.innerHTML = ICONA_PIN;
    meta.appendChild(pin);
    var nomLloc = document.createElement('span');
    nomLloc.textContent = lloc;
    meta.appendChild(nomLloc);
  }

  if (e.periodicitat) {
    if (meta.childNodes.length > 0) {
      meta.appendChild(document.createTextNode(' · '));
    }
    var periodicitat = document.createElement('span');
    periodicitat.className = 'quan';
    periodicitat.textContent = e.periodicitat;
    meta.appendChild(periodicitat);
  }

  // Calcula "Fins al ..." ABANS d'afegir el separador: si finsAl torna ''
  // (data_fi malformada en un JSON editat a mà), no volem un separador orfe
  // al final de la meta. Bessó de construeixMeta a worker/worker.js.
  if (e.data_fi && e.data_fi !== e.data_inici) {
    var textFins = finsAl(e.data_fi);
    if (textFins) {
      if (meta.childNodes.length > 0) {
        meta.appendChild(document.createTextNode(' · '));
      }
      var fins = document.createElement('span');
      fins.className = 'quan';
      fins.textContent = textFins;
      meta.appendChild(fins);
    }
  }

  return meta;
}

// Torna el text del lloc combinant lloc i municipi.
function textLloc(e) {
  if (e.lloc && e.municipi) {
    return e.lloc + ', ' + e.municipi;
  }
  if (e.lloc) {
    return e.lloc;
  }
  if (e.municipi) {
    return e.municipi;
  }
  return '';
}

// --------------------------------------------------------------- utilitats

// Mostra el missatge d'estat (càrrega, buit, error, sense resultats).
function mostraMissatge(text) {
  var missatge = document.getElementById('missatge-estat');
  missatge.textContent = text;
  missatge.hidden = false;
}

// Amaga el missatge d'estat.
function amagaMissatge() {
  document.getElementById('missatge-estat').hidden = true;
}

// ------------------------------------------------------------------- tema

// Torna el tema actiu ('fosc' o 'clar').
function temaActual() {
  return document.documentElement.getAttribute('data-tema') === 'fosc' ? 'fosc' : 'clar';
}

// Aplica un tema, el desa i actualitza el botó.
function aplicaTema(tema) {
  document.documentElement.setAttribute('data-tema', tema);
  try {
    localStorage.setItem('tema', tema);
  } catch (e) { /* sense localStorage: no es desa, però funciona igual */ }
  sincronitzaBotoTema();
}

// Posa la icona i les dues etiquetes del botó segons el tema actiu.
// El català va a dalt i el francès a sota (dos elements separats), perquè
// en pantalla estreta el text no es parteixi pel separador «·».
function sincronitzaBotoTema() {
  var boto = document.getElementById('boto-tema');
  if (!boto) {
    return;
  }
  var icona = boto.querySelector('.icona-tema');
  var textCa = boto.querySelector('.tema-ca');
  var textFr = boto.querySelector('.tema-fr');
  if (temaActual() === 'fosc') {
    icona.innerHTML = ICONA_SOL;
    textCa.textContent = 'Clar';
    textFr.textContent = 'Clair';
  } else {
    icona.innerHTML = ICONA_LLUNA;
    textCa.textContent = 'Fosc';
    textFr.textContent = 'Sombre';
  }
}

// Canvia de tema (clar <-> fosc).
function alternaTema() {
  aplicaTema(temaActual() === 'fosc' ? 'clar' : 'fosc');
}

// Prepara el botó de tema i el seu clic.
function configuraTema() {
  var boto = document.getElementById('boto-tema');
  if (!boto) {
    return;
  }
  sincronitzaBotoTema();
  boto.addEventListener('click', alternaTema);
}

// ------------------------------------------------------ visor de cartells

// El botó-cartell que ha obert el visor, per tornar-li el focus al tancar.
var cartellObridor = null;

// Obre el visor amb el cartell sencer d'un esdeveniment, i el crèdit si en té.
function obreVisor(e, obridor) {
  var visor = document.getElementById('visor-cartell');
  if (!visor) {
    return;
  }
  cartellObridor = obridor;

  var imatge = document.getElementById('visor-imatge');
  imatge.src = e.imatge_url;
  imatge.alt = 'Cartell: ' + e.titol;

  document.getElementById('visor-titol').textContent = e.titol;
  document.getElementById('visor-credit').textContent = textDelCredit(e);
  document.getElementById('visor-font').textContent = textDeLaFont(e);

  visor.hidden = false;
  document.body.classList.add('visor-obert');
  document.getElementById('visor-tanca').focus();
}

// Tanca el visor i torna el focus al cartell que l'ha obert.
function tancaVisor() {
  var visor = document.getElementById('visor-cartell');
  if (!visor || visor.hidden) {
    return;
  }
  visor.hidden = true;
  document.body.classList.remove('visor-obert');

  // Buidem el src per no deixar la imatge grossa carregada a la memòria.
  document.getElementById('visor-imatge').src = '';

  if (cartellObridor) {
    cartellObridor.focus();
    cartellObridor = null;
  }
}

// Diu si el visor és obert ara mateix.
function visorObert() {
  var visor = document.getElementById('visor-cartell');
  return visor !== null && visor.hidden === false;
}

// Prepara el visor: botó de tancar, clic al fons negre i tecla Escape.
function configuraVisor() {
  var visor = document.getElementById('visor-cartell');
  if (!visor) {
    return;
  }

  document.getElementById('visor-tanca').addEventListener('click', tancaVisor);

  // Clic al fons (no sobre la imatge ni el títol): tanca.
  visor.addEventListener('click', function (event) {
    if (event.target === visor) {
      tancaVisor();
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && visorObert()) {
      tancaVisor();
    }
  });
}

// -------------------------------------------------------------------- inici

configuraTema();
configuraVisor();
carregaFiltresDeLURL();
configuraMapa(triaPoble, triaComarcaDelMapa, estatFiltres.municipi !== '');
construeixFiltres();
configuraCerca();
construeixIconesCategoria();
construeixDreceres();
construeixFiltreDates();
configuraBotoEsborraFiltres();
configuraFullFiltres();
configuraBotoMesActes();
vigilaBarraFiltres();
document.addEventListener('visibilitychange', enTornarALaPestanya);
window.addEventListener('popstate', enTornarEnrere);
carregaEsdeveniments();
