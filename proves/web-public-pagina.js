// ---------------------------------------------------------------------------
// AJUDANT DE PROVA: EL WEB PÚBLIC, DINS DE NODE
//
// Carrega els <script src> locals d'`index.html`, en l'ordre del document
// (el de Cloudflare Web Analytics no: és de fora), dins d'un context de `vm`,
// amb un document fals, un rellotge fixat i un `fetch` fals. Així `app.js`
// arrenca i pinta de debò, sense navegador, i el que pinta es llegeix a
// l'arbre fals.
//
// Carrega la pàgina tal com és, no un fitxer concret: per això la mateixa
// xarxa de proves val abans i després de moure codi d'`app.js` a un altre
// fitxer (ENC-008).
//
// Cap prova no toca xarxa ni fitxers vius: el `fetch` fals serveix
// `proves/dades/events.json` per a `events.json` i `events-exemple.json`
// (el joc de mostra del repositori) per al mode `?prova=1`, o les dades que
// la prova li doni. Els crèdits dels cartells (D-30) són els `credits` de la
// prova; si no en dona, cap.
//
// Els elements que `getElementById` coneix són els que porten `id` a
// `index.html` i els que la pàgina ha creat amb un `id` (les seccions de dia);
// un id que no hi fos tornaria `null`, com al navegador.
//
// Compte: tot el que torna el context de `vm` és d'un altre món. Per
// comparar-ho amb `assert`, passa-ho per `pla()`.
// ---------------------------------------------------------------------------

var fs = require('fs');
var path = require('path');
var vm = require('vm');


// --- Constants --------------------------------------------------------------

var ARREL = path.join(__dirname, '..');
var PAGINA = path.join(ARREL, 'index.html');

// Els contenidors que la pàgina omple, en l'ordre en què se serialitzen.
var IDS_PINTATS = [
  'camp-cerca', 'filtre-comarques', 'filtre-icones-categoria', 'selector-categoria', 'dreceres-dates', 'boto-esborra-dates',
  'recompte-barra', 'boto-obre-filtres', 'filtres-actius', 'recompte', 'avis-adreca', 'missatge-estat', 'boto-esborra-filtres',
  'llista-esdeveniments', 'boto-mes-actes', 'franja-a-dalt', 'nota-franja', 'llista-llarga-durada', 'boto-mes-franja', 'franja-a-baix',
  'boto-mostra-actes', 'seleccio-setmana', 'llista-seleccio',
  'mapa', 'mapa-nombre-pobles', 'mapa-sense-lloc'
];


// --- Auxiliars --------------------------------------------------------------

// Passa un valor del món de `vm` al de Node, per poder-lo comparar.
function pla(valor) {
  return JSON.parse(JSON.stringify(valor));
}

// Llegeix un fitxer JSON del repositori per la ruta relativa a l'arrel.
function llegeixJson(ruta) {
  return JSON.parse(fs.readFileSync(path.join(ARREL, ruta), 'utf8'));
}


// --- El document fals -------------------------------------------------------

// Un node de text, com el que torna document.createTextNode().
function NodeDeText(text) {
  this.esText = true;
  this.text = text;
}

// Un element amb només el que la pàgina fa servir.
function ElementFals(etiqueta) {
  this.etiqueta = etiqueta;
  this.fills = [];
  this.atributs = {};
  this.classes = [];
  this.dataset = {};
  this.escoltes = {};
  this.subelements = {};
  this.text = '';
  this.innerHTML = '';
  this.value = '';
  this.hidden = false;
  this.id = '';
  this.lang = '';
  this.type = '';
  this.src = '';
  this.alt = '';
  this.href = '';
  this.target = '';
  this.loading = '';
  this.enfocat = 0;
  this.offsetHeight = 0;
  this.open = false;
  this.pare = null;
  this.propietatsCss = {};

  var element = this;
  this.style = {
    setProperty: function (nom, valor) {
      element.propietatsCss[nom] = String(valor);
    }
  };
  this.classList = {
    add: function (nom) {
      if (element.classes.indexOf(nom) === -1) {
        element.classes.push(nom);
      }
    },
    remove: function (nom) {
      var posicio = element.classes.indexOf(nom);
      if (posicio !== -1) {
        element.classes.splice(posicio, 1);
      }
    },
    toggle: function (nom, activa) {
      var hiEs = element.classes.indexOf(nom) !== -1;
      if (activa === undefined) {
        activa = !hiEs;
      }
      if (activa && !hiEs) {
        element.classes.push(nom);
      }
      if (!activa && hiEs) {
        element.classes.splice(element.classes.indexOf(nom), 1);
      }
      return activa;
    },
    contains: function (nom) {
      return element.classes.indexOf(nom) !== -1;
    }
  };
}

// className i classList són el mateix, com al navegador.
Object.defineProperty(ElementFals.prototype, 'className', {
  get: function () {
    return this.classes.join(' ');
  },
  set: function (text) {
    this.classes = text.split(' ').filter(function (nom) {
      return nom !== '';
    });
  }
});

// textContent: llegir-lo junta el text de tot l'arbre; escriure'l buida els fills.
Object.defineProperty(ElementFals.prototype, 'textContent', {
  get: function () {
    var text = this.text;
    this.fills.forEach(function (fill) {
      if (fill.esText) {
        text += fill.text;
      } else {
        text += fill.textContent;
      }
    });
    return text;
  },
  set: function (text) {
    this.fills = [];
    this.text = String(text);
  }
});

// options: les <option> d'un <select>, com al navegador.
Object.defineProperty(ElementFals.prototype, 'options', {
  get: function () {
    return this.fills.filter(function (fill) {
      return fill.etiqueta === 'option';
    });
  }
});

// childNodes és la mateixa llista de fills.
Object.defineProperty(ElementFals.prototype, 'childNodes', {
  get: function () {
    return this.fills;
  }
});

// Com al navegador, afegir un node que ja era en un altre lloc el mou.
ElementFals.prototype.appendChild = function (fill) {
  if (fill.pare) {
    var posicio = fill.pare.fills.indexOf(fill);
    if (posicio !== -1) {
      fill.pare.fills.splice(posicio, 1);
    }
  }
  fill.pare = this;
  this.fills.push(fill);
  return fill;
};
// Un <dialog>: showModal() l'obre, close() el tanca i avisa 'close'.
ElementFals.prototype.showModal = function () {
  this.open = true;
};
ElementFals.prototype.close = function () {
  this.open = false;
  this.dispara('close');
};
ElementFals.prototype.setAttribute = function (nom, valor) {
  this.atributs[nom] = String(valor);
};
ElementFals.prototype.getAttribute = function (nom) {
  if (nom in this.atributs) {
    return this.atributs[nom];
  }
  return null;
};
ElementFals.prototype.addEventListener = function (tipus, funcio) {
  if (!this.escoltes[tipus]) {
    this.escoltes[tipus] = [];
  }
  this.escoltes[tipus].push(funcio);
};
ElementFals.prototype.click = function () {
  this.dispara('click');
};
ElementFals.prototype.focus = function () {
  this.enfocat++;
};
// On és l'element a la pantalla: la prova ho pot dir a `rectangle`.
ElementFals.prototype.getBoundingClientRect = function () {
  return this.rectangle || { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0 };
};
ElementFals.prototype.scrollIntoView = function () {
  this.desplacat = (this.desplacat || 0) + 1;
};

// Crida les funcions que escolten un tipus d'esdeveniment, com si passés.
ElementFals.prototype.dispara = function (tipus, esdeveniment) {
  var element = this;
  var dades = esdeveniment || {};
  dades.preventDefault = dades.preventDefault || function () {};
  if (!dades.target) {
    dades.target = element;
  }
  (this.escoltes[tipus] || []).forEach(function (funcio) {
    funcio(dades);
  });
};

// Tots els descendents que porten una classe ('.nom'), en ordre del document.
ElementFals.prototype.querySelectorAll = function (selector) {
  return cercaPerClasse(this, nomDeClasse(selector));
};

// El primer descendent amb la classe; si l'HTML no en té cap (les peces
// internes d'un botó d'index.html), en crea un a part, fora de l'arbre pintat.
ElementFals.prototype.querySelector = function (selector) {
  var trobats = this.querySelectorAll(selector);
  if (trobats.length > 0) {
    return trobats[0];
  }
  if (!this.subelements[selector]) {
    var nou = new ElementFals('span');
    nou.className = nomDeClasse(selector);
    this.subelements[selector] = nou;
  }
  return this.subelements[selector];
};

// '.nom' → 'nom'; qualsevol altre selector és un error de la prova.
function nomDeClasse(selector) {
  if (!/^\.[\w-]+$/.test(selector)) {
    throw new Error('Selector no previst al document fals: ' + selector);
  }
  return selector.slice(1);
}

// Recorre l'arbre d'un element i torna els descendents que porten la classe.
function cercaPerClasse(element, classe) {
  var trobats = [];
  element.fills.forEach(function (fill) {
    if (fill.esText) {
      return;
    }
    if (fill.classes.indexOf(classe) !== -1) {
      trobats.push(fill);
    }
    trobats = trobats.concat(cercaPerClasse(fill, classe));
  });
  return trobats;
}

// Un element creat per la pàgina (no és a l'HTML) que porta aquest id, o null.
function cercaPerId(elements, id) {
  for (var i = 0; i < elements.length; i++) {
    var element = elements[i];
    if (element.esText) {
      continue;
    }
    if (element.id === id) {
      return element;
    }
    var trobat = cercaPerId(element.fills, id);
    if (trobat !== null) {
      return trobat;
    }
  }
  return null;
}

// Els elements amb `id` d'index.html, amb la classe i el `hidden` de l'HTML.
function elementsDeLHtml() {
  var html = fs.readFileSync(PAGINA, 'utf8');
  var cerca = /<(\w+)\b([^>]*)\bid="([^"]+)"([^>]*)>/g;
  var elements = {};
  var trobat;

  while ((trobat = cerca.exec(html)) !== null) {
    var atributs = trobat[2] + ' ' + trobat[4];
    var element = new ElementFals(trobat[1]);
    element.id = trobat[3];
    var classe = /\bclass="([^"]*)"/.exec(atributs);
    if (classe) {
      element.className = classe[1];
    }
    element.hidden = /\shidden\b/.test(' ' + atributs);
    elements[trobat[3]] = element;
  }
  return elements;
}

// El document fals: els elements d'index.html, l'arrel <html> i el <body>.
function creaDocumentFals() {
  var elements = elementsDeLHtml();
  var arrels = Object.keys(elements).map(function (id) {
    return elements[id];
  });

  var document = {
    documentElement: new ElementFals('html'),
    body: new ElementFals('body'),
    escoltes: {},
    getElementById: function (id) {
      if (elements[id]) {
        return elements[id];
      }
      return cercaPerId(arrels, id);
    },
    createElement: function (etiqueta) {
      return new ElementFals(etiqueta);
    },
    createTextNode: function (text) {
      return new NodeDeText(String(text));
    },
    querySelectorAll: function (selector) {
      var classe = nomDeClasse(selector);
      var trobats = [];
      arrels.forEach(function (arrel) {
        trobats = trobats.concat(cercaPerClasse(arrel, classe));
      });
      return trobats;
    },
    addEventListener: ElementFals.prototype.addEventListener,
    dispara: ElementFals.prototype.dispara
  };
  return document;
}


// --- El rellotge fixat ------------------------------------------------------

// Les 10 h locals d'un dia 'AAAA-MM-DD', en mil·lisegons.
function instantDelDia(dia) {
  var parts = dia.split('-');
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 10, 0, 0).getTime();
}

// Un Date que, sense arguments, és sempre `avui` (text 'AAAA-MM-DD', a les 10 h
// locals); amb arguments, és el Date de sempre.
// `canvia(dia)` hi avança el rellotge.
function creaDateFixat(avui) {
  var instant = instantDelDia(avui);

  function DataFixa() {
    if (arguments.length === 0) {
      return new Date(instant);
    }
    var args = [null].concat(Array.prototype.slice.call(arguments));
    return new (Function.prototype.bind.apply(Date, args))();
  }
  DataFixa.prototype = Date.prototype;
  DataFixa.canvia = function (dia) {
    instant = instantDelDia(dia);
  };
  DataFixa.now = function () {
    return instant;
  };
  DataFixa.UTC = Date.UTC;
  DataFixa.parse = Date.parse;
  return DataFixa;
}


// --- El fetch fals ----------------------------------------------------------

// Serveix les dades de la prova. `opcions.dades` mana sobre els fitxers, i
// `opcions.credits` són els crèdits; `opcions.fallaCarrega` i `opcions.fallaCredits` fan que la
// càrrega dels actes, o la dels crèdits, falli amb un HTTP 500. Al registre hi
// van només les peticions d'actes: la dels crèdits les acompanya sempre.
function creaFetchFals(opcions, registre) {
  return async function (url) {
    if (url === 'credits-cartells.json') {
      return respostaDeCredits(opcions);
    }
    registre.push(url);
    if (opcions.fallaCarrega === true) {
      return { ok: false, status: 500, json: async function () { return {}; } };
    }
    var dades;
    if (opcions.dades) {
      dades = opcions.dades;
    } else if (url === 'events-exemple.json') {
      dades = llegeixJson('events-exemple.json');
    } else if (url === 'events.json') {
      dades = llegeixJson('proves/dades/events.json');
    } else {
      return { ok: false, status: 404, json: async function () { return {}; } };
    }
    var copia = JSON.parse(JSON.stringify(dades));
    return { ok: true, status: 200, json: async function () { return copia; } };
  };
}

// La resposta del fetch fals per als crèdits dels cartells.
function respostaDeCredits(opcions) {
  if (opcions.fallaCredits === true) {
    return { ok: false, status: 500, json: async function () { return {}; } };
  }
  var credits = opcions.credits || [];
  return { ok: true, status: 200, json: async function () { return credits; } };
}


// --- La pàgina --------------------------------------------------------------

// Els <script src> locals d'index.html en l'ordre del document, amb el seu codi.
function llegeixScripts() {
  var html = fs.readFileSync(PAGINA, 'utf8');
  var cerca = /<script([^>]*)>([\s\S]*?)<\/script>/g;
  var scripts = [];
  var trobat;

  while ((trobat = cerca.exec(html)) !== null) {
    var src = /src="([^"]+)"/.exec(trobat[1]);
    if (src && !/^https?:/.test(src[1])) {
      scripts.push({ nom: src[1], codi: fs.readFileSync(path.join(ARREL, src[1]), 'utf8') });
    }
  }
  return scripts;
}

// Espera que s'acabin les promeses pendents (el fetch és fals: uns quants
// torns del bucle d'esdeveniments les buiden totes).
async function esperaPromeses() {
  for (var i = 0; i < 5; i++) {
    await new Promise(function (resolt) { setImmediate(resolt); });
  }
}

// Carrega index.html a un context nou i espera la primera càrrega de dades.
// Opcions: avui ('AAAA-MM-DD', obligatori), cerca ('?prova=1&comarca=…'), marca ('#d-…'), dades (llista),
// credits (llista), fallaCarrega i fallaCredits (cert per fer fallar la càrrega). Torna:
//   ctx          el món de la pàgina (funcions i variables globals)
//   element(id)  l'element fals d'aquell id
//   document     el document fals
//   peticions    els URL demanats al fetch, sense els dels crèdits
//   adreces      les adreces escrites amb history.replaceState
//   cercaActual() la cadena de cerca de l'adreça ara mateix
//   errors       el que la pàgina ha escrit amb console.error
//   tornaALaPestanya(dia)  el visitant hi torna aquell dia
// `opcions` es torna a llegir a cada petició: la prova hi pot canviar
// `dades` o `fallaCarrega` per a la càrrega següent.
async function carregaWebPublic(opcions) {
  var document = creaDocumentFals();
  var peticions = [];
  var errors = [];
  var desat = {};

  var adreces = [];
  var window = {
    location: { origin: 'https://agenda.exemple', pathname: '/', search: opcions.cerca || '', hash: opcions.marca || '' },
    history: {
      replaceState: function (estat, titol, adreca) {
        adreces.push(adreca);
        var cerca = /\?[^#]*/.exec(adreca);
        if (cerca) {
          window.location.search = cerca[0];
        } else {
          window.location.search = '';
        }
        var marca = /#.*$/.exec(adreca);
        if (marca) {
          window.location.hash = marca[0];
        } else {
          window.location.hash = '';
        }
      }
    },
    matchMedia: function () {
      return { matches: opcions.pantallaAmpla === true };
    },
    escoltes: {},
    addEventListener: ElementFals.prototype.addEventListener
  };
  var localStorage = {
    getItem: function (clau) {
      if (clau in desat) {
        return desat[clau];
      }
      return null;
    },
    setItem: function (clau, valor) {
      desat[clau] = String(valor);
    }
  };

  var rellotge = creaDateFixat(opcions.avui);
  var ctx = vm.createContext({
    document: document,
    window: window,
    localStorage: localStorage,
    fetch: creaFetchFals(opcions, peticions),
    Date: rellotge,
    URL: URL,
    URLSearchParams: URLSearchParams,
    // La pausa de la cerca, sense esperar-la.
    setTimeout: function (funcio) { funcio(); },
    clearTimeout: function () {},
    navigator: opcions.navegador || {},
    console: {
      log: function () {},
      error: function () {
        errors.push(Array.prototype.slice.call(arguments).map(String).join(' '));
      }
    }
  });

  llegeixScripts().forEach(function (script) {
    vm.runInContext(script.codi, ctx, { filename: script.nom });
  });

  await esperaPromeses();

  return {
    ctx: ctx,
    document: document,
    element: document.getElementById,
    peticions: peticions,
    adreces: adreces,
    cercaActual: function () {
      return window.location.search;
    },
    errors: errors,
    // El visitant torna a la pestanya el dia donat, i espera que es repinti.
    tornaALaPestanya: async function (dia) {
      rellotge.canvia(dia);
      document.visibilityState = 'visible';
      document.dispara('visibilitychange');
      await esperaPromeses();
    }
  };
}


// --- Accions de l'usuari ----------------------------------------------------

// Pitja el botó de comarca que porta aquest nom ('' per a «Totes»).
function triaComarca(pagina, nom) {
  var botons = pagina.document.querySelectorAll('.boto-comarca');
  var boto = botons.filter(function (b) {
    return b.dataset.comarca === nom;
  })[0];
  if (!boto) {
    throw new Error('No hi ha cap botó de comarca «' + nom + '»');
  }
  boto.dispara('click');
}

// Tria una categoria al selector ('' per a «Totes les categories»).
function triaCategoria(pagina, valor) {
  var selector = pagina.element('selector-categoria');
  selector.value = valor;
  selector.dispara('change');
}

// Escriu les dues dates de l'interval ('' per deixar-ne un buit).
function triaDates(pagina, des, fins) {
  var campDes = pagina.element('data-des');
  var campFins = pagina.element('data-fins');
  campDes.value = des;
  campDes.dispara('change');
  campFins.value = fins;
  campFins.dispara('change');
}


// Pitja «Mostra més actes» fins que no queda res amagat (D-15): per a les
// proves que miren la llista sencera, no el tall.
function mostraTotaLaLlista(pagina) {
  var boto = pagina.element('boto-mes-actes');
  for (var i = 0; i < 100 && boto.hidden === false; i++) {
    boto.dispara('click');
  }
}

// Pitja «Veure-les totes» si hi és: la franja sencera.
function mostraTotaLaFranja(pagina) {
  var boto = pagina.element('boto-mes-franja');
  if (boto.hidden === false) {
    boto.dispara('click');
  }
}


// --- Lectura del que s'ha pintat --------------------------------------------

// Els elements amb aquesta etiqueta i classe dins del contenidor d'aquell id.
function cerca(pagina, id, etiqueta, classe) {
  return cercaPerClasse(pagina.element(id), classe).filter(function (element) {
    return element.etiqueta === etiqueta;
  });
}

// Els títols de les targetes d'un contenidor, en l'ordre pintat.
function titolsPintats(pagina, id) {
  return cerca(pagina, id, 'h3', 'titol-esdeveniment').map(function (h3) {
    return h3.textContent;
  });
}

// Un element (i tots els seus fills) en text, una línia per node, amb sagnat.
function serialitzaElement(element, sagnat) {
  if (element.esText) {
    return [sagnat + '#text ' + JSON.stringify(element.text)];
  }
  var cap = element.etiqueta;
  if (element.classes.length > 0) {
    cap += '.' + element.classes.join('.');
  }
  var propietats = [];
  ['id', 'type', 'lang', 'src', 'alt', 'href', 'target', 'loading', 'value'].forEach(function (nom) {
    if (element[nom] !== '') {
      propietats.push(nom + '=' + JSON.stringify(element[nom]));
    }
  });
  if (element.hidden === true) {
    propietats.push('hidden');
  }
  Object.keys(element.atributs).sort().forEach(function (nom) {
    propietats.push(nom + '=' + JSON.stringify(element.atributs[nom]));
  });
  Object.keys(element.dataset).sort().forEach(function (nom) {
    propietats.push('data-' + nom + '=' + JSON.stringify(element.dataset[nom]));
  });
  if (element.text !== '') {
    propietats.push('text=' + JSON.stringify(element.text));
  }
  if (element.innerHTML !== '') {
    propietats.push('html=' + JSON.stringify(element.innerHTML));
  }

  if (propietats.length > 0) {
    cap += ' ' + propietats.join(' ');
  }
  var linies = [sagnat + cap];
  element.fills.forEach(function (fill) {
    linies = linies.concat(serialitzaElement(fill, sagnat + '  '));
  });
  return linies;
}

// Tot el que la pàgina ha pintat, en text: un bloc per contenidor d'IDS_PINTATS.
function serialitzaPagina(pagina) {
  var linies = [];
  IDS_PINTATS.forEach(function (id) {
    linies = linies.concat(serialitzaElement(pagina.element(id), ''));
  });
  return linies.join('\n') + '\n';
}


// --- La fotografia del DOM --------------------------------------------------

// Els escenaris de la fotografia: el mode de prova (`events-exemple.json`)
// amb un avui fixat, sense filtres i amb cada filtre.
var ESCENARIS_DOM = [
  { nom: 'sense filtres', accio: function () {} },
  { nom: 'comarca Vallespir', accio: function (p) { triaComarca(p, 'Vallespir'); } },
  {
    nom: 'Rosselló i Música', accio: function (p) {
      triaComarca(p, 'Rosselló');
      triaCategoria(p, 'Música');
    }
  },
  { nom: 'del 2026-08-01 al 2026-09-30', accio: function (p) { triaDates(p, '2026-08-01', '2026-09-30'); } }
];
var AVUI_DOM = '2026-06-01';
var FITXER_DOM = path.join(__dirname, 'dades', 'web-public-dom.txt');

// Pinta cada escenari en una pàgina nova i ho torna tot en un sol text.
async function fotografiaDom() {
  var text = '';
  for (var i = 0; i < ESCENARIS_DOM.length; i++) {
    var pagina = await carregaWebPublic({ avui: AVUI_DOM, cerca: '?prova=1' });
    ESCENARIS_DOM[i].accio(pagina);
    text += '=== ' + ESCENARIS_DOM[i].nom + '\n' + serialitzaPagina(pagina);
  }
  return text;
}


module.exports = {
  FITXER_DOM: FITXER_DOM,
  fotografiaDom: fotografiaDom,
  pla: pla,
  carregaWebPublic: carregaWebPublic,
  triaComarca: triaComarca,
  triaCategoria: triaCategoria,
  triaDates: triaDates,
  mostraTotaLaLlista: mostraTotaLaLlista,
  mostraTotaLaFranja: mostraTotaLaFranja,
  cerca: cerca,
  titolsPintats: titolsPintats,
  serialitzaPagina: serialitzaPagina
};
