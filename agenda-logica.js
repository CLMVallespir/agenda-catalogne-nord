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
// ({ comarca, municipi, categoria, des, fins, cerca }; '' vol dir «sense filtre»).
// `indexPobles` (de mapa.js) diu quins noms són el mateix poble; sense
// índex, el municipi es compara pel nom normalitzat.
function esdevenimentsFiltrats(llista, filtres, indexPobles) {
  return llista.filter(function (e) {
    if (filtres.comarca !== '' && e.comarca !== filtres.comarca) {
      return false;
    }
    if (filtres.municipi !== '' && !mateixPoble(e.municipi, filtres.municipi, indexPobles)) {
      return false;
    }
    if (filtres.categoria !== '' && e.categoria !== filtres.categoria) {
      return false;
    }
    if (!passaFiltreDates(e, filtres.des, filtres.fins)) {
      return false;
    }
    if (filtres.cerca && !passaCerca(e, filtres.cerca, indexPobles)) {
      return false;
    }
    return true;
  });
}

// Diu si un acte conté tot el que s'ha escrit a la cerca: cada paraula ha de
// sortir, sencera o començada, al títol, al poble, al lloc, a l'organitzador o
// a les descripcions, sense mirar accents ni majúscules. El nom d'un poble val en
// qualsevol llengua («Perpignan», «concert Perpignan»). Si només s'ha escrit un
// poble, surten els seus actes i els que el porten al títol o a l'organitzador,
// però no els que només l'anomenen a la descripció (D-37).
function passaCerca(e, cerca, indexPobles) {
  var paraules = paraulesDe(cerca);
  if (paraules.length === 0) {
    return true; // només espais o signes: no hi ha res a buscar
  }
  var camps = [e.titol, e.municipi, e.lloc, e.associacio, e.descripcio_ca, e.descripcio_fr];
  if (codiDePoble(cerca, indexPobles) !== '') {
    if (mateixPoble(e.municipi, cerca, indexPobles)) {
      return true;
    }
    camps = [e.titol, e.associacio];
  }
  var text = ' ' + paraulesDe(camps.join(' ')).join(' ');
  return paraules.every(function (paraula) {
    return text.indexOf(' ' + paraula) !== -1 || esDelPoble(e, paraula, indexPobles);
  });
}

// Diu si una paraula de la cerca és el nom del poble de l'acte, en qualsevol llengua.
function esDelPoble(e, paraula, indexPobles) {
  return codiDePoble(paraula, indexPobles) !== '' && mateixPoble(e.municipi, paraula, indexPobles);
}

// Les paraules d'un text en minúscules i sense accents: «L’Òmnium» → ['l', 'omnium'].
function paraulesDe(text) {
  var net = String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return net.split(/[^a-z0-9]+/).filter(function (paraula) {
    return paraula !== '';
  });
}

// Diu si un esdeveniment cau dins de l'interval de dates triat.
// Es mostra si el seu període [data_inici, data_fi] TOCA l'interval
// [des, fins]: així una exposició llarga surt també
// quan l'interval només n'agafa un tros. Un camp buit no limita.
// Si l'interval és impossible (Del > al), no hi passa res, tampoc el que dura
// mesos, i la pàgina diu per què (pintaTot).
function passaFiltreDates(e, des, fins) {
  if (esIntervalInvertit(des, fins)) {
    return false;
  }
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

  return teSessioEntre(e, dataMesTardana(inici, dataDes), dataMesPrimerenca(fi, dataFins));
}

// Els dies de la setmana com surten a `periodicitat`, en l'ordre de getDay().
var DIES_DE_PERIODICITAT = ['diumenge', 'dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres', 'dissabte'];

// Les vacances escolars de Perpinyà (zona C), del primer dia sense classe al
// darrer. Calendari oficial 2026-2027. CAL AFEGIR-HI EL CURS SEGÜENT CADA ESTIU:
// sense, les classes tornen a sortir els dies de vacances, i res més.
var VACANCES_ESCOLARS = [
  ['2026-10-17', '2026-11-01'],
  ['2026-12-19', '2027-01-03'],
  ['2027-02-06', '2027-02-21'],
  ['2027-04-03', '2027-04-18'],
  ['2027-05-06', '2027-05-09'],
  ['2027-07-03', '2027-08-31']
];

// Les dues maneres com una descripció diu que per vacances no es fa.
var NO_PER_VACANCES = /fora de les vacances escolars|no hi ha \S+ durant les vacances escolars/i;

// Diu si un acte es fa algun dia entre dues dates (les dues hi compten). Només
// ho nega quan `periodicitat` diu quins dies es fa, i cap no hi cau o tots són
// de vacances. Si no ho sap, diu que sí: val més un curs de més que un de menys.
function teSessioEntre(e, primer, darrer) {
  var dies = diesDePeriodicitat(e.periodicitat);
  if (dies.length === 0) {
    return true;
  }
  var tancaPerVacances = NO_PER_VACANCES.test(e.descripcio_ca || '');
  for (var dia = primer; dia <= darrer; dia = sumaDies(dia, 1)) {
    if (dies.indexOf(dia.getDay()) !== -1 && !(tancaPerVacances && esVacancesEscolars(textDeData(dia)))) {
      return true;
    }
  }
  return false;
}

// Els dies de la setmana (0 = diumenge) que diu una periodicitat, o cap si no
// se'n pot estar segur: «cada setmana», «de dilluns a divendres», «cada dia
// tret del dimarts».
function diesDePeriodicitat(text) {
  var net = String(text || '').toLowerCase();
  if (/(\bde|\bdel) \S+ (a|al|fins) |\b(fins|excepte|tret|menys|llevat|cap de setmana|cada dia|tots els dies)\b/.test(net)) {
    return [];
  }
  return [0, 1, 2, 3, 4, 5, 6].filter(function (dia) {
    return net.indexOf(DIES_DE_PERIODICITAT[dia]) !== -1;
  });
}

// Diu si un dia (AAAA-MM-DD) és de vacances escolars.
function esVacancesEscolars(dia) {
  return VACANCES_ESCOLARS.some(function (vacances) {
    return dia >= vacances[0] && dia <= vacances[1];
  });
}

// La més tardana de dues dates; la segona pot ser null (sense límit).
function dataMesTardana(data, altra) {
  if (altra !== null && altra > data) {
    return altra;
  }
  return data;
}

// La més primerenca de dues dates; la segona pot ser null (sense límit).
function dataMesPrimerenca(data, altra) {
  if (altra !== null && altra < data) {
    return altra;
  }
  return data;
}

// Diu si l'interval acaba abans de començar.
function esIntervalInvertit(des, fins) {
  var dataDes = analitzaData(des);
  var dataFins = analitzaData(fins);
  return dataDes !== null && dataFins !== null && dataFins < dataDes;
}

// ------------------------------------------------------------------ pobles

// Un nom de poble reduït a lletres i xifres, per COMPARAR-lo (mai per
// mostrar-lo): minúscules, sense accents, apòstrofs, guions ni espais. És la
// mateixa regla que normalitzaNom() d'eines/pobles-alies.js.
function normalitzaPoble(text) {
  if (typeof text !== 'string') {
    return '';
  }
  var net = text.trim().toLowerCase();
  net = net.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return net.replace(/[^a-z0-9]+/g, '');
}

// El codi del poble que porta aquest nom a l'índex de mapa.js, o '' si
// no s'hi troba (o no hi ha índex).
function codiDePoble(nom, indexPobles) {
  if (!indexPobles) {
    return '';
  }
  var clau = normalitzaPoble(nom);
  if (clau === '' || !Object.prototype.hasOwnProperty.call(indexPobles, clau)) {
    return '';
  }
  return indexPobles[clau];
}

// Diu si dos noms de municipi són el mateix poble: pel codi si l'índex
// coneix tots dos noms («VILLENEUVE-LA-RIVIERE» és Vilanova de la Ribera),
// si no pel nom normalitzat. Un nom buit no és mai cap poble.
function mateixPoble(nomA, nomB, indexPobles) {
  var codiA = codiDePoble(nomA, indexPobles);
  var codiB = codiDePoble(nomB, indexPobles);
  if (codiA !== '' && codiB !== '') {
    return codiA === codiB;
  }
  var clauA = normalitzaPoble(nomA);
  return clauA !== '' && clauA === normalitzaPoble(nomB);
}

// ------------------------------------------------------ filtres a l'adreça

// Els sis paràmetres de filtre de l'adreça, en l'ordre en què s'escriuen.
var PARAMETRES_FILTRE = ['comarca', 'municipi', 'categoria', 'des', 'fins', 'cerca'];

// Un nom de municipi més llarg que això a l'adreça no és cap poble.
var MAX_LLARGADA_MUNICIPI = 80;

// El que es pot escriure a la cerca, com a molt (també és el maxlength del camp).
var MAX_LLARGADA_CERCA = 80;

// L'estat sense cap filtre: '' a cadascun dels sis.
function filtresBuits() {
  return { comarca: '', municipi: '', categoria: '', des: '', fins: '', cerca: '' };
}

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
// { comarca, municipi, categoria, des, fins, cerca }. Un valor que no és a la
// llista permesa, un poble que l'índex de mapa.js no coneix, o una data que no
// és real, s'ignora i queda '': mai un error. filtresNoEntesos() diu quins són.
// Les llistes arriben com a argument perquè viuen a app.js (verifica-enum.js).
function llegeixFiltresDeLURL(cadena, comarques, categories, indexPobles) {
  var params = new URLSearchParams(cadena);
  var filtres = filtresBuits();

  var comarca = params.get('comarca');
  if (comarques.indexOf(comarca) !== -1) {
    filtres.comarca = comarca;
  }
  var municipi = params.get('municipi');
  if (municipi !== null && municipi.length <= MAX_LLARGADA_MUNICIPI && codiDePoble(municipi, indexPobles) !== '') {
    filtres.municipi = municipi;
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
  var cerca = params.get('cerca');
  if (cerca !== null) {
    filtres.cerca = cerca.slice(0, MAX_LLARGADA_CERCA);
  }
  return filtres;
}

// Els valors de l'adreça que no s'han pogut fer servir, tal com hi venien:
// '?municipi=Perpinyaa' → ['Perpinyaa']. `filtres` és el que n'ha llegit
// llegeixFiltresDeLURL(). La pàgina ho avisa: callar-ho faria creure que la
// llista sencera és el resultat.
function filtresNoEntesos(cadena, filtres) {
  var params = new URLSearchParams(cadena);
  var dolents = [];
  PARAMETRES_FILTRE.forEach(function (nom) {
    var valor = params.get(nom);
    if (valor !== null && valor.trim() !== '' && filtres[nom] === '') {
      dolents.push(valor.trim().slice(0, MAX_LLARGADA_MUNICIPI));
    }
  });
  return dolents;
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

// ------------------------------------------------------ l'adreça d'un acte

// La clau d'un acte a l'adreça (?acte=…): l'`id` i una marca curta feta del
// títol i el poble, perquè l'`id` sol no és únic (33 classes de català el
// comparteixen). Si el curador canvia el títol, el poble o la data, l'enllaç
// vell ja no hi porta.
function clauDActe(e) {
  var text = e.titol + '|' + e.municipi;
  var suma = 5381;
  for (var i = 0; i < text.length; i++) {
    suma = (suma * 33 + text.charCodeAt(i)) % 4294967296;
  }
  return e.id + '-' + suma.toString(36);
}

// L'acte de la llista que porta aquesta clau, o null.
function acteDeLaClau(llista, clau) {
  for (var i = 0; i < llista.length; i++) {
    if (clauDActe(llista[i]) === clau) {
      return llista[i];
    }
  }
  return null;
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
  var any = data.getFullYear();
  var ca = DIES_CA[data.getDay()] + ' ' + diaIMesCa(data) + ' de ' + any;
  var fr = DIES_FR[data.getDay()] + ' ' + diaIMesFr(data) + ' ' + any;
  return ca + ' · ' + fr;
}

// "5 de desembre", "1 d’abril".
function diaIMesCa(data) {
  var mesCa = MESOS_CA[data.getMonth()];
  if (comencaAmbVocal(mesCa)) {
    return data.getDate() + ' d’' + mesCa;
  }
  return data.getDate() + ' de ' + mesCa;
}

// "5 décembre", "1er avril".
function diaIMesFr(data) {
  var dia = data.getDate();
  var mesFr = MESOS_FR[data.getMonth()];
  if (dia === 1) {
    return '1er ' + mesFr;
  }
  return dia + ' ' + mesFr;
}

// Text de l'interval de dates d'un xip de filtre actiu, { ca, fr }:
// "12 de desembre – 13 de desembre", "A partir del 12 de desembre",
// "Fins al 13 de desembre". '' a les dues si no hi ha cap data.
function textIntervalDates(des, fins) {
  var dataDes = analitzaData(des);
  var dataFins = analitzaData(fins);
  if (dataDes !== null && des === fins) {
    return { ca: diaIMesCa(dataDes), fr: diaIMesFr(dataDes) };
  }
  if (dataDes !== null && dataFins !== null) {
    return {
      ca: diaIMesCa(dataDes) + ' – ' + diaIMesCa(dataFins),
      fr: diaIMesFr(dataDes) + ' – ' + diaIMesFr(dataFins)
    };
  }
  if (dataDes !== null) {
    var articleCa;
    if (dataDes.getDate() === 1 || dataDes.getDate() === 11) {
      articleCa = 'de l’';
    } else {
      articleCa = 'del ';
    }
    return { ca: 'A partir ' + articleCa + diaIMesCa(dataDes), fr: 'À partir du ' + diaIMesFr(dataDes) };
  }
  if (dataFins !== null) {
    var parts = finsAl(fins).split(' · ');
    return { ca: parts[0], fr: parts[1] };
  }
  return { ca: '', fr: '' };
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

// Text del recompte quan hi ha dates triades, { ca, fr }: «12 actes + 42 que
// duren». Es compten a part perquè un curs o una exposició que dura mesos toca
// l'interval, però pot ser que aquell dia no es faci.
function textRecompteAmbDates(puntuals, llargs) {
  var text = {
    ca: puntuals + ' ' + nomActes(puntuals, 'ca'),
    fr: puntuals + ' ' + nomActes(puntuals, 'fr')
  };
  if (llargs === 0) {
    return text;
  }
  var verb = ' que duren';
  if (llargs === 1) {
    verb = ' que dura';
  }
  return { ca: text.ca + ' + ' + llargs + verb, fr: text.fr + ' + ' + llargs + ' de longue durée' };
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

// Diu si hi ha algun filtre actiu a l'estat ({ comarca, municipi, categoria, des, fins, cerca }).
function hiHaFiltres(estat) {
  return nombreFiltresActius(estat) > 0;
}

// Quants filtres hi ha actius, per al botó del mòbil «Filtres (N)»: comarca,
// poble, categoria, cerca i l'interval de dates (que compta per un).
function nombreFiltresActius(estat) {
  var nombre = 0;
  if (estat.comarca !== '') {
    nombre = nombre + 1;
  }
  if (estat.municipi !== '') {
    nombre = nombre + 1;
  }
  if (estat.categoria !== '') {
    nombre = nombre + 1;
  }
  if (estat.des !== '' || estat.fins !== '') {
    nombre = nombre + 1;
  }
  if (estat.cerca) {
    nombre = nombre + 1;
  }
  return nombre;
}

// Text del botó del peu del full de filtres, { ca, fr }:
// «Mostra 24 actes» / «Voir 24 événements».
function textBotoMostra(nombre) {
  return { ca: 'Mostra ' + nombre + ' ' + nomActes(nombre, 'ca'), fr: 'Voir ' + nombre + ' ' + nomActes(nombre, 'fr') };
}

// --------------------------------------------------- dreceres i comptadors

// Les dreceres de dates, en l'ordre de la barra. Omplen des i fins: cap estat nou.
var DRECERES = ['avui', 'dema', 'cap-de-setmana', 'setmana'];

// Date local → 'AAAA-MM-DD'.
function textDeData(data) {
  var mes = String(data.getMonth() + 1);
  var dia = String(data.getDate());
  if (mes.length === 1) {
    mes = '0' + mes;
  }
  if (dia.length === 1) {
    dia = '0' + dia;
  }
  return data.getFullYear() + '-' + mes + '-' + dia;
}

// La data de `dies` dies després de `data` (Date local a mitjanit).
function sumaDies(data, dies) {
  return new Date(data.getFullYear(), data.getMonth(), data.getDate() + dies);
}

// L'interval { des, fins } d'una drecera, a partir d'avui (Date local).
// Cap de setmana: el dissabte i el diumenge que venen; si avui és dissabte,
// avui i demà; si és diumenge, només avui. Aquesta setmana: d'avui a diumenge.
function intervalDeDrecera(nom, avui) {
  var diaSetmana = avui.getDay(); // 0 = diumenge, 6 = dissabte
  var finsDiumenge = (7 - diaSetmana) % 7;
  if (nom === 'avui') {
    return { des: textDeData(avui), fins: textDeData(avui) };
  }
  if (nom === 'dema') {
    return { des: textDeData(sumaDies(avui, 1)), fins: textDeData(sumaDies(avui, 1)) };
  }
  if (nom === 'cap-de-setmana') {
    if (diaSetmana === 0) {
      return { des: textDeData(avui), fins: textDeData(avui) };
    }
    return { des: textDeData(sumaDies(avui, finsDiumenge - 1)), fins: textDeData(sumaDies(avui, finsDiumenge)) };
  }
  if (nom === 'setmana') {
    return { des: textDeData(avui), fins: textDeData(sumaDies(avui, finsDiumenge)) };
  }
  return { des: '', fins: '' };
}

// Diu si una drecera és activa: l'interval de l'estat és exactament el seu.
function esDreceraActiva(nom, estat, avui) {
  var interval = intervalDeDrecera(nom, avui);
  return estat.des === interval.des && estat.fins === interval.fins;
}

// Compta quants actes hi ha per a cada valor d'una faceta ('comarca' o
// 'categoria') amb els ALTRES filtres actius (el poble inclòs, amb el seu
// índex). Torna { valor: nombre }, amb la clau '' per al total («Totes»).
function comptaPerFaceta(esdeveniments, estat, faceta, indexPobles) {
  var altres = {
    comarca: estat.comarca, municipi: estat.municipi, categoria: estat.categoria,
    des: estat.des, fins: estat.fins, cerca: estat.cerca
  };
  altres[faceta] = '';
  var recomptes = { '': 0 };
  esdevenimentsFiltrats(esdeveniments, altres, indexPobles).forEach(function (e) {
    var valor = e[faceta];
    recomptes[''] = recomptes[''] + 1;
    if (valor === '') {
      return; // un acte sense comarca (o categoria) només compta al total
    }
    if (!(valor in recomptes)) {
      recomptes[valor] = 0;
    }
    recomptes[valor] = recomptes[valor] + 1;
  });
  return recomptes;
}

// -------------------------------------------------- tall de la llista (D-15)

// La llista per dies mostra d'entrada una setmana d'actes puntuals com a
// màxim, i menys si n'hi ha més de MAX_ACTES_PER_BLOC: el bloc s'acaba al
// darrer dia que hi cap sencer.
// El botó «Mostra més actes» n'afegeix un altre amb la mateixa regla.
// Els dies no es tallen mai pel mig.
var DIES_PER_BLOC = 7;

// Trenta actes, com les ~28 files que All City ensenya d'entrada: ho va triar
// el propietari el 7 de desembre de 2026. La mitjana setmanal de l'historial
// és de 87 actes puntuals, de manera que un bloc sol ser de dos o tres dies.
var MAX_ACTES_PER_BLOC = 30;

// Diu si la llista es pot tallar: amb un interval de dates triat, no. Qui
// tria unes dates, o obre un enllaç que les porta, ho ha de veure tot.
function esPotTallarLaLlista(estat) {
  return estat.des === '' && estat.fins === '';
}

// El dia de la llista on va un acte puntual: el dia que comença o, si ja havia
// començat, `primerDia` (avui, o el primer dia de l'interval triat). Sense
// això, la llista d'un diumenge s'obria amb la capçalera del dissabte.
function diaALaLlista(e, primerDia) {
  if (e.data_inici < primerDia) {
    return primerDia;
  }
  return e.data_inici;
}

// El primer dia que pot sortir a la llista: avui, o l'inici de l'interval si és
// més tard.
function primerDiaDeLaLlista(estat, avuiText) {
  if (estat.des > avuiText) {
    return estat.des;
  }
  return avuiText;
}

// Diu si un acte d'avui ja ha començat, segons la seva hora. No diu si s'ha
// acabat: aquesta dada no la tenim, i per això l'acte no s'amaga.
function jaHaComencat(e, ara) {
  if (e.data_inici !== textDeData(ara) || !/^\d{2}:\d{2}$/.test(e.hora)) {
    return false;
  }
  var parts = e.hora.split(':');
  return Number(parts[0]) * 60 + Number(parts[1]) <= ara.getHours() * 60 + ara.getMinutes();
}

// Torna el darrer dia ('AAAA-MM-DD') del bloc següent de la llista: els dies
// després de `desDe` ('' = des del principi) que caben en DIES_PER_BLOC dies
// comptats des del primer (vegeu diaALaLlista) i en
// MAX_ACTES_PER_BLOC actes. El primer dia hi va sempre, encara que en porti
// més. Si no queda cap dia, torna `desDe`. `llista` ve ordenada per data.
function darrerDiaDelBloc(llista, desDe, primerDia) {
  var restants = llista.filter(function (e) {
    return diaALaLlista(e, primerDia) > desDe;
  });
  if (restants.length === 0) {
    return desDe;
  }

  var darrer = diaALaLlista(restants[0], primerDia);
  var finsA = textDeData(sumaDies(analitzaData(darrer), DIES_PER_BLOC - 1));

  var total = 0;
  for (var i = 0; i < restants.length; i++) {
    var dia = diaALaLlista(restants[i], primerDia);
    if (dia !== darrer && dia > finsA) {
      break;
    }
    if (dia !== darrer && total + actesDelDia(restants, dia, primerDia) > MAX_ACTES_PER_BLOC) {
      break;
    }
    darrer = dia;
    total = total + 1;
  }
  return darrer;
}

// Quants actes de la llista van a aquest dia.
function actesDelDia(llista, dia, primerDia) {
  return llista.filter(function (e) {
    return diaALaLlista(e, primerDia) === dia;
  }).length;
}

// Quants actes de la llista queden amagats després del dia del tall.
function nombreDespresDelTall(llista, diaTall, primerDia) {
  return llista.filter(function (e) {
    return diaALaLlista(e, primerDia) > diaTall;
  }).length;
}

// Text del botó del peu de la llista, { ca, fr }:
// «Mostra més actes (67)» / «Voir plus d’événements (67)».
function textBotoMesActes(nombre) {
  return { ca: 'Mostra més actes (' + nombre + ')', fr: 'Voir plus d’événements (' + nombre + ')' };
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
    diesDePeriodicitat: diesDePeriodicitat,
    esVacancesEscolars: esVacancesEscolars,
    normalitzaPoble: normalitzaPoble,
    codiDePoble: codiDePoble,
    mateixPoble: mateixPoble,
    PARAMETRES_FILTRE: PARAMETRES_FILTRE,
    MAX_LLARGADA_MUNICIPI: MAX_LLARGADA_MUNICIPI,
    filtresBuits: filtresBuits,
    esDataDeFiltre: esDataDeFiltre,
    llegeixFiltresDeLURL: llegeixFiltresDeLURL,
    escriuFiltresALURL: escriuFiltresALURL,
    etiquetaDiaCa: etiquetaDiaCa,
    etiquetaDiaFr: etiquetaDiaFr,
    finsAl: finsAl,
    etiquetaRelativa: etiquetaRelativa,
    dataCompleta: dataCompleta,
    diaIMesCa: diaIMesCa,
    diaIMesFr: diaIMesFr,
    textIntervalDates: textIntervalDates,
    DRECERES: DRECERES,
    textDeData: textDeData,
    sumaDies: sumaDies,
    intervalDeDrecera: intervalDeDrecera,
    esDreceraActiva: esDreceraActiva,
    comptaPerFaceta: comptaPerFaceta,
    textRecompte: textRecompte,
    nomActes: nomActes,
    hiHaFiltres: hiHaFiltres,
    nombreFiltresActius: nombreFiltresActius,
    textBotoMostra: textBotoMostra,
    comencaAmbVocal: comencaAmbVocal,
    majuscula: majuscula,
    DIES_PER_BLOC: DIES_PER_BLOC,
    MAX_ACTES_PER_BLOC: MAX_ACTES_PER_BLOC,
    esPotTallarLaLlista: esPotTallarLaLlista,
    darrerDiaDelBloc: darrerDiaDelBloc,
    actesDelDia: actesDelDia,
    nombreDespresDelTall: nombreDespresDelTall,
    diaALaLlista: diaALaLlista,
    primerDiaDeLaLlista: primerDiaDeLaLlista,
    jaHaComencat: jaHaComencat,
    passaCerca: passaCerca,
    paraulesDe: paraulesDe,
    esIntervalInvertit: esIntervalInvertit,
    MAX_LLARGADA_CERCA: MAX_LLARGADA_CERCA,
    filtresNoEntesos: filtresNoEntesos,
    textRecompteAmbDates: textRecompteAmbDates,
    clauDActe: clauDActe,
    acteDeLaClau: acteDeLaClau,
    textBotoMesActes: textBotoMesActes
  };
}
