// =========================================================================
// AGENDA-LOGICA — la lògica del web públic que no toca el DOM
//
// Dates, durades, ordre, filtres (i la seva adreça) i etiquetes de dia: les
// peces d'app.js que reben dades i en tornen de noves, sense document, sense
// xarxa i sense llegir cap variable global de la pàgina. Moure-les aquí
// (ENC-008, desembre de 2026) és el que les deixa provar a Node.
//
// Els dos camins de càrrega són el mateix fitxer, sense còpies (el mateix
// patró que curador-cua.js):
//
//   navegador   <script src="agenda-logica.js"> abans d'app.js a index.html;
//               les funcions i les constants queden com a globals
//   Node        require('./agenda-logica.js'), per `module.exports` del final
//
// QUÈ NO HI ÉS, a posta: COMARQUES, CATEGORIES i CATEGORIA_ICONES es queden
// a app.js, on eines/verifica-enum.js les va a buscar; i tot el que pinta.
//
// Proves: proves/web-public.test.js (la pàgina sencera, dins de vm) i
// proves/agenda-logica-modul.test.js (aquest fitxer, per require).
// =========================================================================


// ------------------------------------------------------------- constants

// Un acte que dura MÉS d'aquests dies no surt a la llista del dia:
// passa a la franja de llarga durada, al peu de la pàgina. Així un cap
// de setmana llarg o una fira de quatre dies es queden al seu lloc
// cronològic, i una exposició de dos mesos no encalla la llista.
var DIES_LLARGA_DURADA = 5;

// Mil·lisegons en un dia, per mesurar la durada d'un acte.
var MS_PER_DIA = 24 * 60 * 60 * 1000;

var MESOS_CA = ['gener', 'febrer', 'març', 'abril', 'maig', 'juny',
  'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'];
var MESOS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
var DIES_CA = ['Diumenge', 'Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte'];
var DIES_FR = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

// ------------------------------------------------------------------ dates

// Filtra els esdeveniments vàlids i futurs, i els ordena cronològicament.
function preparaEsdeveniments(dades) {
  var avui = new Date();
  avui.setHours(0, 0, 0, 0);

  var valids = dades.filter(function (e) {
    var inici = analitzaData(e.data_inici);
    if (inici === null) {
      return false; // sense data no es pot situar a la llista
    }
    var fi = analitzaData(e.data_fi) || inici;
    return fi >= avui; // amaga els esdeveniments ja passats
  });

  // Ordena per data i, a igualtat de data, per hora. Explícit amb if
  // (regla de casa: gens de ternaris encadenats). Bessó de
  // comparaPerDataIHora a worker/worker.js — si toques un, toca l'altre.
  valids.sort(function (a, b) {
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

  return valids;
}

// 'AAAA-MM-DD' → Date (hora local), o null si no és vàlida.
function analitzaData(text) {
  if (!text || !/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return null;
  }
  var parts = text.split('-');
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

// Diu si un acte dura més de DIES_LLARGA_DURADA dies. Un acte sense
// dates vàlides no és mai de llarga durada: es queda a la llista del dia.
function esLlargaDurada(e) {
  var inici = analitzaData(e.data_inici);
  if (inici === null) {
    return false;
  }
  var fi = analitzaData(e.data_fi);
  if (fi === null) {
    return false; // data_fi buida o malformada: es tracta com un sol dia
  }
  var dies = Math.round((fi.getTime() - inici.getTime()) / MS_PER_DIA);
  return dies > DIES_LLARGA_DURADA;
}

// ----------------------------------------------------------------- filtres

// Torna els esdeveniments de la llista que passen els filtres donats
// ({ comarca, categoria, des, fins }; '' vol dir «sense filtre»).
function esdevenimentsFiltrats(llista, filtres) {
  return llista.filter(function (e) {
    if (filtres.comarca !== '' && e.comarca !== filtres.comarca) {
      return false;
    }
    if (filtres.categoria !== '' && e.categoria !== filtres.categoria) {
      return false;
    }
    if (!passaFiltreDates(e, filtres.des, filtres.fins)) {
      return false;
    }
    return true;
  });
}

// Diu si un esdeveniment cau dins de l'interval de dates triat.
// Es mostra si el seu període [data_inici, data_fi] TOCA l'interval
// [des, fins]: així una exposició llarga surt també
// quan l'interval només n'agafa un tros. Un camp buit no limita.
// Si l'interval és impossible (Del > al), no hi passa res: llista buida
// i el missatge «Cap esdeveniment no coincideix…» ja ho explica.
function passaFiltreDates(e, des, fins) {
  var inici = analitzaData(e.data_inici);
  if (inici === null) {
    return false; // sense data d'inici no es pot situar (mai no arriba aquí: preparaEsdeveniments ja els treu)
  }
  var fi = analitzaData(e.data_fi);
  if (fi === null) {
    fi = inici; // data_fi buida o malformada: es tracta com un sol dia
  }

  var dataDes = analitzaData(des);
  if (dataDes !== null && fi < dataDes) {
    return false; // s'acaba abans de l'inici de l'interval
  }

  var dataFins = analitzaData(fins);
  if (dataFins !== null && inici > dataFins) {
    return false; // comença després del final de l'interval
  }

  return true;
}

// ------------------------------------------------------ filtres a l'adreça

// Els quatre paràmetres de filtre de l'adreça, en l'ordre en què s'escriuen.
var PARAMETRES_FILTRE = ['comarca', 'categoria', 'des', 'fins'];

// Diu si un text és una data real 'AAAA-MM-DD' (rebutja 2026-13-99, que
// analitzaData() deixaria desbordar i que un camp de data no acceptaria).
function esDataDeFiltre(text) {
  var data = analitzaData(text);
  if (data === null) {
    return false;
  }
  var parts = text.split('-');
  if (data.getFullYear() !== Number(parts[0])) {
    return false;
  }
  if (data.getMonth() !== Number(parts[1]) - 1) {
    return false;
  }
  return data.getDate() === Number(parts[2]);
}

// Llegeix els filtres de la cadena de cerca ('?comarca=Vallespir&…') i torna
// { comarca, categoria, des, fins }. Un valor que no és a la llista permesa,
// o una data que no és real, s'ignora i queda '': mai un error.
// Les llistes arriben com a argument perquè viuen a app.js (verifica-enum.js).
function llegeixFiltresDeLURL(cadena, comarques, categories) {
  var params = new URLSearchParams(cadena);
  var filtres = { comarca: '', categoria: '', des: '', fins: '' };

  var comarca = params.get('comarca');
  if (comarques.indexOf(comarca) !== -1) {
    filtres.comarca = comarca;
  }
  var categoria = params.get('categoria');
  if (categories.indexOf(categoria) !== -1) {
    filtres.categoria = categoria;
  }
  var des = params.get('des');
  if (esDataDeFiltre(des)) {
    filtres.des = des;
  }
  var fins = params.get('fins');
  if (esDataDeFiltre(fins)) {
    filtres.fins = fins;
  }
  return filtres;
}

// Torna la cadena de cerca nova per a uns filtres: conserva els altres
// paràmetres (prova=1) i hi afegeix, en ordre fix, només els filtres que
// tenen valor. '' si no en queda cap.
function escriuFiltresALURL(estat, cadenaActual) {
  var params = new URLSearchParams(cadenaActual);
  PARAMETRES_FILTRE.forEach(function (nom) {
    params.delete(nom);
  });
  PARAMETRES_FILTRE.forEach(function (nom) {
    if (estat[nom] !== '') {
      params.append(nom, estat[nom]);
    }
  });
  var text = params.toString();
  if (text === '') {
    return '';
  }
  return '?' + text;
}

// --------------------------------------------------------------- etiquetes

// Torna l'etiqueta catalana del dia: "23 Juny, Dimarts".
function etiquetaDiaCa(data) {
  return data.getDate() + ' ' + majuscula(MESOS_CA[data.getMonth()]) + ', ' + DIES_CA[data.getDay()];
}

// Torna l'etiqueta francesa del dia: "23 Juin, Mardi" (1er per al dia 1).
// Bessó d'etiquetaDiaFrances a worker/worker.js.
function etiquetaDiaFr(data) {
  var dia = data.getDate();
  var diaFr;
  if (dia === 1) {
    diaFr = '1er';
  } else {
    diaFr = String(dia);
  }
  return diaFr + ' ' + majuscula(MESOS_FR[data.getMonth()]) + ', ' + DIES_FR[data.getDay()];
}

// 'Fins al 20 de setembre · Jusqu’au 20 septembre' (amb apòstrofs catalans correctes).
// Bessó de finsAl a worker/worker.js — mateixa lògica,
// mateix estil if/else; si toques un, toca l'altre.
function finsAl(textData) {
  var data = analitzaData(textData);
  if (data === null) {
    return '';
  }
  var dia = data.getDate();
  var mesCa = MESOS_CA[data.getMonth()];
  var mesFr = MESOS_FR[data.getMonth()];

  var diaCa;
  if (dia === 1 || dia === 11) {
    diaCa = 'a l’' + dia;
  } else {
    diaCa = 'al ' + dia;
  }

  var prepMes;
  if (comencaAmbVocal(mesCa)) {
    prepMes = 'd’';
  } else {
    prepMes = 'de ';
  }
  var ca = 'Fins ' + diaCa + ' ' + prepMes + mesCa;

  var diaFr;
  if (dia === 1) {
    diaFr = '1er';
  } else {
    diaFr = String(dia);
  }
  return ca + ' · Jusqu’au ' + diaFr + ' ' + mesFr;
}

// Torna «Avui» o «Demà» si la data és avui o demà (Date local a mitjanit),
// { ca, fr }; null per a qualsevol altre dia.
function etiquetaRelativa(data, avui) {
  var dies = Math.round((data.getTime() - avui.getTime()) / MS_PER_DIA);
  if (dies === 0) {
    return { ca: 'Avui', fr: 'Aujourd’hui' };
  }
  if (dies === 1) {
    return { ca: 'Demà', fr: 'Demain' };
  }
  return null;
}

// Data completa, per als lectors de pantalla:
// "Dissabte 5 de desembre de 2026 · Samedi 5 décembre 2026".
function dataCompleta(data) {
  var dia = data.getDate();
  var mesCa = MESOS_CA[data.getMonth()];
  var prepMes;
  if (comencaAmbVocal(mesCa)) {
    prepMes = 'd’';
  } else {
    prepMes = 'de ';
  }
  var diaFr;
  if (dia === 1) {
    diaFr = '1er';
  } else {
    diaFr = String(dia);
  }
  var any = data.getFullYear();
  var ca = DIES_CA[data.getDay()] + ' ' + dia + ' ' + prepMes + mesCa + ' de ' + any;
  var fr = DIES_FR[data.getDay()] + ' ' + diaFr + ' ' + MESOS_FR[data.getMonth()] + ' ' + any;
  return ca + ' · ' + fr;
}

// Diu si una paraula comença amb vocal (per a la contracció de/d').
function comencaAmbVocal(paraula) {
  return 'aeiouàéèíòóú'.indexOf(paraula.charAt(0)) !== -1;
}

// Posa la primera lletra en majúscula.
function majuscula(paraula) {
  return paraula.charAt(0).toUpperCase() + paraula.slice(1);
}


// --------------------------------------------------------------- recompte

// Text del recompte, { ca, fr }: «213 actes» / «213 événements» sense
// filtres, «24 de 213 actes» / «24 sur 213 événements» amb filtres. El plural
// el diu Intl.PluralRules (amb filtres, el del total, que va davant del nom).
function textRecompte(nombre, total, ambFiltres) {
  if (ambFiltres) {
    return {
      ca: nombre + ' de ' + total + ' ' + nomActes(total, 'ca'),
      fr: nombre + ' sur ' + total + ' ' + nomActes(total, 'fr')
    };
  }
  return {
    ca: nombre + ' ' + nomActes(nombre, 'ca'),
    fr: nombre + ' ' + nomActes(nombre, 'fr')
  };
}

// «acte»/«actes» en català, «événement»/«événements» en francès.
function nomActes(nombre, llengua) {
  var forma = new Intl.PluralRules(llengua).select(nombre);
  if (llengua === 'fr') {
    if (forma === 'one') {
      return 'événement';
    }
    return 'événements';
  }
  if (forma === 'one') {
    return 'acte';
  }
  return 'actes';
}

// Diu si hi ha algun filtre actiu a l'estat ({ comarca, categoria, des, fins }).
function hiHaFiltres(estat) {
  return estat.comarca !== '' || estat.categoria !== '' || estat.des !== '' || estat.fins !== '';
}

// ---------------------------------------------------------------- per a Node

// Al navegador `module` no existeix i tot el de dalt ja és global; a Node,
// `require()` rep aquesta llista.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    DIES_LLARGA_DURADA: DIES_LLARGA_DURADA,
    MS_PER_DIA: MS_PER_DIA,
    MESOS_CA: MESOS_CA,
    MESOS_FR: MESOS_FR,
    DIES_CA: DIES_CA,
    DIES_FR: DIES_FR,
    preparaEsdeveniments: preparaEsdeveniments,
    analitzaData: analitzaData,
    esLlargaDurada: esLlargaDurada,
    esdevenimentsFiltrats: esdevenimentsFiltrats,
    passaFiltreDates: passaFiltreDates,
    PARAMETRES_FILTRE: PARAMETRES_FILTRE,
    esDataDeFiltre: esDataDeFiltre,
    llegeixFiltresDeLURL: llegeixFiltresDeLURL,
    escriuFiltresALURL: escriuFiltresALURL,
    etiquetaDiaCa: etiquetaDiaCa,
    etiquetaDiaFr: etiquetaDiaFr,
    finsAl: finsAl,
    etiquetaRelativa: etiquetaRelativa,
    dataCompleta: dataCompleta,
    textRecompte: textRecompte,
    nomActes: nomActes,
    hiHaFiltres: hiHaFiltres,
    comencaAmbVocal: comencaAmbVocal,
    majuscula: majuscula
  };
}
