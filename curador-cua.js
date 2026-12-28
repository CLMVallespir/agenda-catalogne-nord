// ---------------------------------------------------------------------------
// CURADOR-CUA — com canvia l'estat de la cua
//
// Les peces que decideixen què passa amb una fila quan el curador la publica
// o la rebutja, i res més: cap DOM, cap xarxa, cap variable global de la
// pàgina. Cada peça rep dades i en torna de noves; les que canvien un fitxer
// tornen una TRANSFORMACIÓ (una funció que rep la llista llegida i en torna la
// llista nova), que és el que `desaAmbReintent()` de `curador.html` espera.
//
// PER QUÈ VIU AQUÍ I NO DINS DE `curador.html`. Perquè Node no pot obrir un
// HTML. Dins de l'HTML aquest codi només es podia provar carregant la pàgina
// sencera amb un document fals; aquí es prova per la seva interfície
// (`proves/curador-cua.test.js`). Els dos camins de càrrega són el mateix
// fitxer, sense còpies:
//
//   navegador   <script src="curador-cua.js"> abans del <script> de la pàgina;
//               les funcions i les constants queden com a globals
//   Node        require('./curador-cua.js'), per `module.exports` del final
//
// QUÈ NO HI ÉS, a posta: l'ordre de les dues escriptures de `publica()`
// (events.json primer, pendents.json després), els missatges a la pantalla i
// `recullFitxa()`, que llegeix els camps del DOM. Tot això és de la pàgina.
//
// Les regles del §4 de CLAUDE.md que aquest fitxer fa complir:
//   - Rebutjar no suprimeix la fila: li canvia l'estat i la deixa on és.
//   - Publicar tampoc: la fila de pendents.json es SUBSTITUEIX a la mateixa
//     posició per la publicada (estat «publicat», nota_curador intacta).
//   - La cua només pinta `estat === 'pendent'`, literalment això.
//   - Una fila de pendents.json en porta divuit camps; una d'events.json,
//     disset, més les marques opcionals `origen` i `destacat` (D-23).
//   - events.json només guarda actes que no han passat (D-08): cada
//     publicació en treu els passats.
//
// LA REGLA DE «JA HA PASSAT» VIU AQUÍ, i només aquí: esCaducada(). La fan
// servir la poda d'events.json del curador i la de pendents.json de l'Action
// (podaCaducades(), a eines/sincronitza-programada.js, que fa
// require('../curador-cua.js')). Si canvia, canvia per a tots dos.
// ---------------------------------------------------------------------------


// --- Constants --------------------------------------------------------------

// El text exacte de l'error quan una fila ja no és a la cua. Es compara
// literalment a publica(), que és l'únic cas on això no és greu.
var JA_NO_HI_ES = 'La fila ja no era a la cua.';

// El començament del text de l'error quan l'id que es vol publicar ja
// és a events.json. Porta l'id enganxat al final, i publica() el
// reconeix per aquest començament.
var JA_PUBLICAT = 'Aquest acte ja estava publicat, no s’ha duplicat.';


// --- La cua en pantalla -----------------------------------------------------

// ------------------------------------------------------------
// Tria de pendents.json les files que van a la cua. Explícitament només
// 'pendent', no «tot menys rebutjat»: les files rebutjades i les publicades
// continuen al fitxer (memòria de rebuig, tag [ADT66 id: …]) i no han de
// tornar a la cua, ni tampoc cap estat que no coneguem.
// ------------------------------------------------------------
function filesPendents(dades) {
  return dades.filter(function (fila) {
    return fila.estat === 'pendent';
  });
}

// ------------------------------------------------------------
// Torna la cua sense la fila donada, comparant-la sencera. Treu TOTES les
// coincidències exactes, no només la primera: és la cua en pantalla, no el
// fitxer, i una fila idèntica repetida surt de la pantalla amb la mateixa.
// ------------------------------------------------------------
function treuDeLaCua(cua, original) {
  var agulla = JSON.stringify(original);
  return cua.filter(function (fila) {
    return JSON.stringify(fila) !== agulla;
  });
}


// --- Retrobar una fila al fitxer fresc --------------------------------------

// ------------------------------------------------------------
// Retroba una fila dins d'una cua acabada de llegir, comparant-la
// sencera. Torna la posició, o -1 si ja no hi és (algú altre l'ha
// tocada mentrestant).
// ------------------------------------------------------------
function trobaIndex(cua, original) {
  var agulla = JSON.stringify(original);
  for (var i = 0; i < cua.length; i++) {
    if (JSON.stringify(cua[i]) === agulla) {
      return i;
    }
  }
  return -1;
}

// ------------------------------------------------------------
// Diu si l'acte ja és a la llista d'actes publicats. L'id no és únic
// (data + tres paraules del títol, CLAUDE.md §4): un acte s'identifica
// per id + titol + municipi, i les classes d'un mateix curs en pobles
// diferents comparteixen id. Un id buit (un acte sense data d'inici) no
// compta: no identifica ningú, i tots els actes sense data el compartirien.
// ------------------------------------------------------------
function idJaPublicat(events, acte) {
  if (acte.id === '') {
    return false;
  }

  for (var i = 0; i < events.length; i++) {
    var publicat = events[i];
    if (publicat.id === acte.id && publicat.titol === acte.titol && publicat.municipi === acte.municipi) {
      return true;
    }
  }
  return false;
}


// --- Publicar ---------------------------------------------------------------

// ------------------------------------------------------------
// Torna una transformació que afegeix l'acte al final d'events.json amb
// estat «publicat». Si l'acte ja hi és (id + titol + municipi), peta amb
// JA_PUBLICAT + l'id: val més
// aturar-se que duplicar. La comprovació va DINS de la transformació, sobre
// la llista acabada de llegir, perquè el reintent de conflicte de sha la
// torna a fer sobre el fitxer fresc i no s'escriu res si algú altre ha
// publicat l'acte mentrestant.
//
// L'acte s'escriu com a còpia: l'objecte editat de la pàgina no es toca.
// ------------------------------------------------------------
function afegeixAPublicats(editat) {
  return function (events) {
    if (idJaPublicat(events, editat)) {
      throw new Error(JA_PUBLICAT + ' Identificador: ' + editat.id + '.');
    }

    var publicat = JSON.parse(JSON.stringify(editat));
    publicat.estat = 'publicat';
    return events.concat([publicat]);
  };
}

// ------------------------------------------------------------
// Construeix la fila de pendents.json d'un acte publicat: els 17 camps
// editats més la nota_curador de l'original, intacta (no és editable i
// no passa per recullFitxa). Divuit camps, tots cadenes, en l'ordre del §4.
// ------------------------------------------------------------
function creaFilaPublicada(editat, original) {
  var nota = '';
  if (typeof original.nota_curador === 'string') {
    nota = original.nota_curador;
  }

  return {
    id: editat.id,
    titol: editat.titol,
    data_inici: editat.data_inici,
    data_fi: editat.data_fi,
    hora: editat.hora,
    lloc: editat.lloc,
    municipi: editat.municipi,
    comarca: editat.comarca,
    categoria: editat.categoria,
    descripcio_ca: editat.descripcio_ca,
    descripcio_fr: editat.descripcio_fr,
    associacio: editat.associacio,
    imatge_url: editat.imatge_url,
    font_url: editat.font_url,
    estat: 'publicat',
    data_entrada: editat.data_entrada,
    periodicitat: editat.periodicitat,
    nota_curador: nota
  };
}

// ------------------------------------------------------------
// Torna una transformació que substitueix una fila de la cua, a la
// mateixa posició, per la fila publicada. Si la fila ja no hi és, peta:
// val més aturar-se que dir que s'ha fet una cosa que no s'ha fet.
// ------------------------------------------------------------
function substitueixPerPublicada(original, publicada) {
  return function (pendents) {
    var posicio = trobaIndex(pendents, original);
    if (posicio === -1) {
      throw new Error(JA_NO_HI_ES);
    }

    var nova = pendents.slice();
    nova[posicio] = publicada;
    return nova;
  };
}


// --- Rebutjar ---------------------------------------------------------------

// ------------------------------------------------------------
// Torna una transformació que marca una fila de la cua com a rebutjada.
// La fila NO se'n va del fitxer: només li canvia l'estat. Això és la
// memòria de rebuig del projecte —posició al fitxer, no un tercer
// magatzem—, i és el que evita que una sincronització automàtica torni
// a oferir un acte que el curador ja ha dit que no.
//
// Es copia la fila en comptes de tocar-la: l'objecte de la cua acabada
// de llegir no s'ha de modificar mai a mitja escriptura, perquè un
// reintent el torna a llegir de zero.
//
// Si la fila ja no hi és, peta, igual que substitueixPerPublicada().
// ------------------------------------------------------------
function marcaRebutjadaALaCua(original) {
  return function (pendents) {
    var posicio = trobaIndex(pendents, original);
    if (posicio === -1) {
      throw new Error(JA_NO_HI_ES);
    }

    var rebutjada = JSON.parse(JSON.stringify(pendents[posicio]));
    rebutjada.estat = 'rebutjat';

    var nova = pendents.slice();
    nova[posicio] = rebutjada;
    return nova;
  };
}


// --- Diverses decisions en una sola escriptura ------------------------------

// ------------------------------------------------------------
// Ajunta diverses transformacions en una de sola, que és el que permet
// desar en un sol commit totes les decisions que s'han acumulat mentre
// la pàgina escrivia. Torna { transforma, errors }:
//
//   transforma  la transformació que `desaAmbReintent()` espera: aplica
//               les peces en ordre, cadascuna sobre el resultat de
//               l'anterior
//   errors      l'error de cada peça, a la mateixa posició, o null si
//               ha anat bé. Es torna a omplir a cada passada, perquè el
//               reintent de conflicte de sha torna a fer-ho tot sobre el
//               fitxer fresc i val el que ha passat l'últim cop
//
// Una peça que peta no atura les altres: la seva decisió no s'escriu i
// les de les altres sí. Si PETEN TOTES, la transformació llança el
// primer error, i així no s'escriu cap commit buit; amb una sola peça és
// exactament el que feia la peça tota sola.
// ------------------------------------------------------------
function combinaTransformacions(transformacions) {
  var errors = [];

  function transforma(llista) {
    var resultat = llista;
    var bones = 0;
    errors.length = 0;

    for (var i = 0; i < transformacions.length; i++) {
      try {
        resultat = transformacions[i](resultat);
        errors.push(null);
        bones++;
      } catch (error) {
        errors.push(error);
      }
    }

    if (bones === 0 && errors.length > 0) {
      throw errors[0];
    }
    return resultat;
  }

  return { transforma: transforma, errors: errors };
}

// ------------------------------------------------------------
// El missatge de commit d'un lot. Amb una sola línia és aquella línia
// tal qual («Publica Ball a Prats»), com quan cada decisió feia el seu
// commit. Amb més d'una, el títol del lot a dalt i una línia per
// decisió a sota, perquè l'historial de git continuï dient què s'ha fet
// a cada acte.
// ------------------------------------------------------------
function missatgeDeLot(titolDelLot, linies) {
  if (linies.length === 1) {
    return linies[0];
  }
  return titolDelLot + '\n\n' + linies.join('\n');
}


// --- El cartell -------------------------------------------------------------
// Un acte es publica amb el cartell al Cloudinary de l'agenda, mai al d'un
// tercer (D-07 de NOTES.md). La pujada és de la pàgina; aquí només hi ha les
// dues decisions que no surten a la xarxa: si ja és nostre, i quines adreces
// s'han de provar.

// El domini on l'ADT66 serveix els cartells. El flux hi enganxa sempre un
// `?width=150&height=120`, una miniatura; sense paràmetres hi ha l'original.
var DOMINI_MEDIA_ADT66 = 'media.tourinsoft.eu';

// ------------------------------------------------------------
// Còpia literal d'esDelNostreCloudinary (worker/worker.js): diu si l'URL
// és del Cloudinary de l'agenda (el nom del cloud).
// ------------------------------------------------------------
function esDelNostreCloudinary(url, nomCloud) {
  if (typeof nomCloud !== 'string' || nomCloud === '') {
    return false;
  }
  if (typeof url !== 'string') {
    return false;
  }
  return url.indexOf('https://res.cloudinary.com/' + nomCloud + '/') === 0;
}

// ------------------------------------------------------------
// Les adreces que val la pena provar per a un cartell, en ordre:
// per a l'ADT66, l'original primer i la miniatura després (hi ha cartells
// que només existeixen retallats); per a tothom més, l'adreça tal com és.
// ------------------------------------------------------------
function variantsDeCartell(url) {
  var domini = '';
  try {
    domini = new URL(url).hostname.toLowerCase();
  } catch (error) {
    return [url];
  }

  var esDeLADT66 = domini === DOMINI_MEDIA_ADT66 ||
    domini.slice(-(DOMINI_MEDIA_ADT66.length + 1)) === '.' + DOMINI_MEDIA_ADT66;
  var senseParametres = url.split('?')[0];

  if (!esDeLADT66 || senseParametres === url) {
    return [url];
  }
  return [senseParametres, url];
}


// --- Actes passats ----------------------------------------------------------

// ------------------------------------------------------------
// Diu si l'acte d'una fila ja ha passat: el seu últim dia és anterior a
// `avui` (AAAA-MM-DD). Una fila sense cap data utilitzable no ha passat:
// no es pot dir, i es queda.
// ------------------------------------------------------------
function esCaducada(fila, avui) {
  var darrerDia = darrerDiaDeLActe(fila);

  if (darrerDia === '') {
    return false;
  }

  return darrerDia < avui;
}

// ------------------------------------------------------------
// L'últim dia de l'acte: `data_fi`, o `data_inici` si `data_fi` és buida. És
// la mateixa vora que mira la finestra de filtraCandidats() de l'Action, i la
// mateixa amb què app.js amaga els actes passats. Torna '' si la data que
// toca no té la forma AAAA-MM-DD.
// ------------------------------------------------------------
function darrerDiaDeLActe(fila) {
  var dataFi = fila.data_fi;

  if (dataFi === undefined || dataFi === null || String(dataFi).trim() === '') {
    dataFi = fila.data_inici;
  }

  if (!esData(dataFi)) {
    return '';
  }

  return dataFi;
}

// ------------------------------------------------------------
// Diu si un valor té la forma AAAA-MM-DD. No comprova que el dia existeixi:
// aquí només cal saber si es pot comparar com a data.
// ------------------------------------------------------------
function esData(valor) {
  return typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor);
}

// ------------------------------------------------------------
// Separa els actes d'events.json que ja han passat dels que no. Torna
// { vius, passats }, totes dues llistes noves; la d'entrada no es toca.
//
// PER QUÈ (D-08). El web ja amaga els actes passats, i events.json no pot
// créixer sense sostre: l'API de continguts de GitHub, l'única via per on
// el llegeixen el curador, l'Action i el digest del Worker, deixa de tornar
// el contingut d'un fitxer de més d'1 MB. Una fila treta queda a
// l'historial de git.
// ------------------------------------------------------------
function podaEventsPassats(events, avui) {
  var vius = [];
  var passats = [];

  for (var i = 0; i < events.length; i++) {
    if (esCaducada(events[i], avui)) {
      passats.push(events[i]);
    } else {
      vius.push(events[i]);
    }
  }

  return { vius: vius, passats: passats };
}


// --- Els publicats que duren (pestanya «Activitats recurrents») ---------------
// Les exposicions i activitats que duren són a events.json setmanes o mesos,
// i un error de dades s'hi veu cada dia. Aquesta pestanya les deixa corregir
// o despublicar sense passar per la cua. Treballa NOMÉS amb events.json:
// la fila «publicat» de pendents.json no es toca (fa de memòria perquè
// l'ADT66 no la torni a oferir, també si l'acte es despublica).

// Bessó de DIES_LLARGA_DURADA a agenda-logica.js: un acte de més d'aquests
// dies surt a la caixa «Expos i activitats recurrents» del web.
var DIES_QUE_DUREN = 5;

// El text exacte de l'error quan l'acte ja no és a events.json tal com
// s'havia llegit (algú l'ha canviat o tret mentrestant).
var JA_NO_ES_PUBLICAT = 'L’acte ja no era a events.json tal com l’havies obert: torna a carregar la pestanya.';

// ------------------------------------------------------------
// Diu si un acte publicat va a la caixa dels que duren: té periodicitat,
// o dura més de DIES_QUE_DUREN dies. Un acte amb periodicitat i sense
// dates també hi compta: és a events.json però no surt enlloc, i és
// justament el que s'ha d'arreglar.
// ------------------------------------------------------------
function esActeQueDura(fila) {
  if (typeof fila.periodicitat === 'string' && fila.periodicitat.trim() !== '') {
    return true;
  }
  if (!esData(fila.data_inici) || !esData(fila.data_fi)) {
    return false;
  }
  var dies = (Date.parse(fila.data_fi) - Date.parse(fila.data_inici)) / 86400000;
  return dies > DIES_QUE_DUREN;
}

// ------------------------------------------------------------
// Els actes d'events.json que duren, en una llista nova: primer els que
// no tenen data d'inici (no surten al web), després pel que s'acaba abans.
// ------------------------------------------------------------
function actesQueDuren(events) {
  var triats = events.filter(esActeQueDura);
  triats.sort(function (a, b) {
    var aSenseData = !esData(a.data_inici);
    var bSenseData = !esData(b.data_inici);
    if (aSenseData !== bSenseData) {
      if (aSenseData) {
        return -1;
      }
      return 1;
    }
    var fiA = darrerDiaDeLActe(a);
    var fiB = darrerDiaDeLActe(b);
    if (fiA < fiB) {
      return -1;
    }
    if (fiA > fiB) {
      return 1;
    }
    return 0;
  });
  return triats;
}

// ------------------------------------------------------------
// Els actes d'events.json que la pestanya dels publicats ensenya: sense res
// escrit a la cerca, els que duren; amb text, tots els que el porten al títol,
// al municipi, al lloc o a l'associació, per ordre de data.
// ------------------------------------------------------------
function publicatsPerCorregir(events, cerca) {
  var agulla = textPla(cerca);
  if (agulla === '') {
    return actesQueDuren(events);
  }
  return events.filter(function (acte) {
    return textPla([acte.titol, acte.municipi, acte.lloc, acte.associacio].join(' ')).indexOf(agulla) !== -1;
  }).sort(function (a, b) {
    return a.data_inici.localeCompare(b.data_inici);
  });
}

// ------------------------------------------------------------
// Un text per comparar-lo: minúscules, sense accents ni signes.
// ------------------------------------------------------------
function textPla(text) {
  return String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

// ------------------------------------------------------------
// Diu què falla a les dates d'un acte corregit, o '' si són bones: totes
// dues AAAA-MM-DD i la fi no abans de l'inici. Sense data d'inici, l'acte
// no surt al web; sense data de fi, no caduca mai.
// ------------------------------------------------------------
function errorDeDates(fila) {
  if (!esData(fila.data_inici)) {
    return 'Falta la data d’inici (AAAA-MM-DD): sense, l’acte no surt al web.';
  }
  if (!esData(fila.data_fi)) {
    return 'Falta la data de fi (AAAA-MM-DD): sense, l’acte no s’acaba mai.';
  }
  if (!existeixElDia(fila.data_inici) || !existeixElDia(fila.data_fi)) {
    return 'Una de les dates no existeix al calendari.';
  }
  if (fila.data_fi < fila.data_inici) {
    return 'La data de fi és anterior a la d’inici.';
  }
  return '';
}

// ------------------------------------------------------------
// Diu si una data AAAA-MM-DD és un dia de debò: el 31 de febrer no ho és.
// ------------------------------------------------------------
function existeixElDia(data) {
  var dia = new Date(data + 'T00:00:00Z');
  return !isNaN(dia.getTime()) && dia.toISOString().slice(0, 10) === data;
}

// ------------------------------------------------------------
// Diu per què un acte no pot anar a events.json tal com és, o '' si hi pot
// anar. És la mateixa porta per publicar i per corregir un publicat: les
// dates (errorDeDates), l'hora (HH:MM o buida), i que no hagi passat, perquè
// el web no l'ensenyaria i la publicació següent el trauria (D-08).
// ------------------------------------------------------------
function errorPerPublicar(acte, avui) {
  var problema = errorDeDates(acte);
  if (problema !== '') {
    return problema;
  }
  if (acte.hora !== '' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(acte.hora)) {
    return 'L’hora ha de ser HH:MM, com 21:00, o buida.';
  }
  if (esCaducada(acte, avui)) {
    return 'L’acte ja ha passat: al web no hi sortiria.';
  }
  return '';
}

// ------------------------------------------------------------
// Torna events.json amb l'acte `original` substituït per `corregit`, a la
// mateixa posició. Llista nova; la d'entrada no es toca. Si l'acte ja no
// hi és tal com era, peta amb JA_NO_ES_PUBLICAT.
// ------------------------------------------------------------
function substitueixPublicat(events, original, corregit) {
  var index = trobaIndex(events, original);
  if (index === -1) {
    throw new Error(JA_NO_ES_PUBLICAT);
  }
  var copia = events.slice();
  copia[index] = corregit;
  return copia;
}

// ------------------------------------------------------------
// Torna events.json sense l'acte `original`. Llista nova; si l'acte ja no
// hi és tal com era, peta amb JA_NO_ES_PUBLICAT.
// ------------------------------------------------------------
function treuPublicat(events, original) {
  var index = trobaIndex(events, original);
  if (index === -1) {
    throw new Error(JA_NO_ES_PUBLICAT);
  }
  var copia = events.slice();
  copia.splice(index, 1);
  return copia;
}

// ------------------------------------------------------------
// COMPLETAR UN ACTE PUBLICAT AMB EL QUE ENVIA L'ENTITAT (D-32)
//
// L'ADT66 ens dona l'acte sense el cartell; l'entitat l'envia després per
// correu, i a la cua n'entra una altra fila. Publicar-la faria un duplicat:
// aquestes dues peces troben l'acte que ja hi és i hi posen el que ha enviat.
// ------------------------------------------------------------

// Quants actes publicats es proposen, com a màxim, a la fitxa d'una entitat.
var MAX_SEMBLANTS = 4;

// ------------------------------------------------------------
// Els actes d'events.json que poden ser el mateix que el d'aquesta fila: els
// dies es toquen i, a més, és al mateix municipi o comparteixen dues paraules
// llargues del títol. D'un acte que dura, sempre cal alguna paraula: si no, una
// exposició d'un any sortiria a cada fitxa del seu poble. Els que s'assemblen
// més, primer.
// ------------------------------------------------------------
function publicatsSemblants(events, fila) {
  var trobats = [];
  events.forEach(function (acte) {
    if (!esToquen(acte, fila)) {
      return;
    }
    var paraules = paraulesEnComu(acte.titol, fila.titol);
    var mateixPoble = textPla(acte.municipi) !== '' && textPla(acte.municipi) === textPla(fila.municipi);
    if (paraules >= 2 || (mateixPoble && (paraules === 1 || !esActeQueDura(acte)))) {
      trobats.push({ acte: acte, punts: paraules + (mateixPoble ? 1 : 0) });
    }
  });
  trobats.sort(function (a, b) {
    return b.punts - a.punts;
  });
  return trobats.slice(0, MAX_SEMBLANTS).map(function (trobat) {
    return trobat.acte;
  });
}

// ------------------------------------------------------------
// Els actes, publicats o a la cua, que segurament són el mateix que el d'aquesta
// fila: el mateix dia, poble i hora, i una paraula llarga del títol en comú
// (D-37). L'ADT66 porta a vegades el mateix acte dues vegades amb dos codis i dos
// títols, i cap identificador no ho veu. Només és per avisar.
// ------------------------------------------------------------
function repetitsProbables(altres, fila) {
  if (textPla(fila.municipi) === '' || !fila.hora || !esData(fila.data_inici)) {
    return [];
  }
  return altres.filter(function (altre) {
    return altre !== fila &&
      altre.data_inici === fila.data_inici &&
      altre.hora === fila.hora &&
      !altre.periodicitat &&
      textPla(altre.municipi) === textPla(fila.municipi) &&
      paraulesEnComu(altre.titol, fila.titol) >= 1;
  });
}

// ------------------------------------------------------------
// Diu si dos actes tenen algun dia en comú. Sense data d'inici, no.
// ------------------------------------------------------------
function esToquen(a, b) {
  if (!esData(a.data_inici) || !esData(b.data_inici)) {
    return false;
  }
  return a.data_inici <= darrerDiaDeLActe(b) && b.data_inici <= darrerDiaDeLActe(a);
}

// ------------------------------------------------------------
// Quantes paraules de quatre lletres o més comparteixen dos títols.
// ------------------------------------------------------------
function paraulesEnComu(titolA, titolB) {
  var deB = textPla(titolB).split(' ');
  return textPla(titolA).split(' ').filter(function (paraula, posicio, totes) {
    return paraula.length >= 4 && totes.indexOf(paraula) === posicio && deB.indexOf(paraula) !== -1;
  }).length;
}

// Els camps que l'entitat pot canviar d'un acte publicat. L'`id` no: és l'adreça
// de l'acte i la clau amb què se sap d'on ve.
var CAMPS_DE_L_ENTITAT = [
  'titol', 'data_inici', 'data_fi', 'hora', 'lloc', 'municipi', 'comarca', 'categoria',
  'descripcio_ca', 'descripcio_fr', 'associacio', 'imatge_url', 'font_url', 'periodicitat'
];

// ------------------------------------------------------------
// L'acte publicat amb el que porta la fitxa de l'entitat; un camp buit no
// esborra res. La marca «entitat» només s'hi posa si la fitxa porta cartell:
// sense, el cartell continua sent el de l'ADT66 i ha de seguir la seva regla.
// ------------------------------------------------------------
function completaAmbLEntitat(publicat, editat) {
  var complet = JSON.parse(JSON.stringify(publicat));
  CAMPS_DE_L_ENTITAT.forEach(function (camp) {
    if (editat[camp] !== '') {
      complet[camp] = editat[camp];
    }
  });
  var esDeLEntitat = editat.imatge_url !== '' || publicat.origen === 'entitat';
  return ambMarquesDeTria(complet, esDeLEntitat, publicat.destacat === 'si');
}

// ------------------------------------------------------------
// AVÍS DE FINAL I «+3 MESOS» (D-16, punt 2)
//
// Cap motor genera dates (NOTES.md §3): el curador allarga a mà la vigència
// d'una activitat recurrent, amb un botó que li proposa les dates i que ell
// desa o no. L'avís de final li diu quines caduquen aviat.
// ------------------------------------------------------------

// Quants dies abans del final una fitxa avisa que s'acaba.
var DIES_AVIS_FI = 14;

// Quants mesos allarga el botó «+3 mesos».
var MESOS_ALLARGADA = 3;

// ------------------------------------------------------------
// Dies que falten d'`avui` a l'últim dia de l'acte (0 = s'acaba avui), o
// null si l'acte no té cap data utilitzable.
// ------------------------------------------------------------
function diesFinsAlFinal(fila, avui) {
  var darrer = darrerDiaDeLActe(fila);
  if (darrer === '' || !esData(avui)) {
    return null;
  }
  return Math.round((Date.parse(darrer) - Date.parse(avui)) / 86400000);
}

// ------------------------------------------------------------
// El text de l'avís d'una fitxa que s'acaba d'aquí a DIES_AVIS_FI dies o
// menys, o '' si no toca avisar.
// ------------------------------------------------------------
function avisDeFinal(fila, avui) {
  var dies = diesFinsAlFinal(fila, avui);
  if (dies === null || dies < 0 || dies > DIES_AVIS_FI) {
    return '';
  }
  if (dies === 0) {
    return 'S’acaba avui. Si continua, allarga’n la data de fi.';
  }
  if (dies === 1) {
    return 'S’acaba demà. Si continua, allarga’n la data de fi.';
  }
  return 'S’acaba d’aquí a ' + dies + ' dies (' + darrerDiaDeLActe(fila) + '). Si continua, allarga’n la data de fi.';
}

// ------------------------------------------------------------
// Suma `mesos` a una data AAAA-MM-DD. Si el dia no existeix al mes d'arribada
// (31 de gener + 1 mes), es queda a l'últim dia d'aquell mes.
// ------------------------------------------------------------
function sumaMesos(data, mesos) {
  var any = Number(data.slice(0, 4));
  var mes = Number(data.slice(5, 7)) - 1 + mesos;
  var dia = Number(data.slice(8, 10));
  any = any + Math.floor(mes / 12);
  mes = mes % 12;
  var diesDelMes = new Date(Date.UTC(any, mes + 1, 0)).getUTCDate();
  if (dia > diesDelMes) {
    dia = diesDelMes;
  }
  return any + '-' + String(mes + 1).padStart(2, '0') + '-' + String(dia).padStart(2, '0');
}

// ------------------------------------------------------------
// Les dates que proposa el botó «+3 mesos», com a { data_inici, data_fi }.
// L'inici es queda com era, o és avui si no n'hi ha. La fi és la fi actual
// més MESOS_ALLARGADA mesos; si ja ha passat o no n'hi ha, avui més.
// ------------------------------------------------------------
function datesAllargades(fila, avui) {
  var inici = fila.data_inici;
  if (!esData(inici)) {
    inici = avui;
  }
  var base = fila.data_fi;
  if (!esData(base) || base < avui) {
    base = avui;
  }
  return { data_inici: inici, data_fi: sumaMesos(base, MESOS_ALLARGADA) };
}

// ------------------------------------------------------------
// Diu si una fila és una activitat recurrent (periodicitat plena) sense
// les dues dates: a la cua, si es publica així, no surt al web.
// ------------------------------------------------------------
function esRecurrentSenseDates(fila) {
  if (typeof fila.periodicitat !== 'string' || fila.periodicitat.trim() === '') {
    return false;
  }
  return !esData(fila.data_inici) || !esData(fila.data_fi);
}

// ------------------------------------------------------------
// LES MARQUES DE LA TRIA DE LA SETMANA (D-23)
//
// Dues marques opcionals d'events.json. Les llegeix seleccio.js; `origen`, també
// credits-cartells.js:
//   origen: 'entitat'   l'acte l'ha fet arribar algú, o ve de l'ADT66 i qui
//                       l'organitza ens ha dit que el cartell pot sortir (D-34)
//   destacat: 'si'      el curador el vol a la tria de la setmana
// Quan no toca, la marca no hi és. No van mai a pendents.json
// (creaFilaPublicada() no les copia) ni les omple cap model.
// ------------------------------------------------------------

// El començament del tag que porten a nota_curador les files de l'ADT66.
var TAG_ADT66 = '[ADT66 id: ';

// ------------------------------------------------------------
// Diu si una fila de la cua la va fer arribar una persona o una entitat:
// correu, formulari, web de l'entitat o càrrega a mà. Són les que no porten
// el tag de l'ADT66 a nota_curador.
// ------------------------------------------------------------
function veDUnaEntitat(fila) {
  if (typeof fila.nota_curador !== 'string') {
    return true;
  }
  return fila.nota_curador.indexOf(TAG_ADT66) === -1;
}

// ------------------------------------------------------------
// Torna una còpia de l'acte amb les dues marques posades al dia. Una marca
// que no toca es treu, no es deixa buida.
// ------------------------------------------------------------
function ambMarquesDeTria(acte, esDUnaEntitat, esDestacat) {
  var copia = JSON.parse(JSON.stringify(acte));
  delete copia.origen;
  delete copia.destacat;
  if (esDUnaEntitat) {
    copia.origen = 'entitat';
  }
  if (esDestacat) {
    copia.destacat = 'si';
  }
  return copia;
}


// --- Per a Node -------------------------------------------------------------

// Al navegador `module` no existeix i les funcions de dalt ja són globals;
// a Node, `require()` rep aquesta llista. Només hi ha el que la pàgina, les
// proves i l'Action (la regla d'«actes passats») fan servir.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    JA_NO_HI_ES: JA_NO_HI_ES,
    JA_PUBLICAT: JA_PUBLICAT,
    filesPendents: filesPendents,
    treuDeLaCua: treuDeLaCua,
    trobaIndex: trobaIndex,
    idJaPublicat: idJaPublicat,
    repetitsProbables: repetitsProbables,
    afegeixAPublicats: afegeixAPublicats,
    creaFilaPublicada: creaFilaPublicada,
    substitueixPerPublicada: substitueixPerPublicada,
    marcaRebutjadaALaCua: marcaRebutjadaALaCua,
    combinaTransformacions: combinaTransformacions,
    missatgeDeLot: missatgeDeLot,
    esDelNostreCloudinary: esDelNostreCloudinary,
    variantsDeCartell: variantsDeCartell,
    esCaducada: esCaducada,
    darrerDiaDeLActe: darrerDiaDeLActe,
    esData: esData,
    podaEventsPassats: podaEventsPassats,
    DIES_QUE_DUREN: DIES_QUE_DUREN,
    DIES_AVIS_FI: DIES_AVIS_FI,
    MESOS_ALLARGADA: MESOS_ALLARGADA,
    diesFinsAlFinal: diesFinsAlFinal,
    avisDeFinal: avisDeFinal,
    sumaMesos: sumaMesos,
    datesAllargades: datesAllargades,
    esRecurrentSenseDates: esRecurrentSenseDates,
    JA_NO_ES_PUBLICAT: JA_NO_ES_PUBLICAT,
    esActeQueDura: esActeQueDura,
    actesQueDuren: actesQueDuren,
    publicatsPerCorregir: publicatsPerCorregir,
    publicatsSemblants: publicatsSemblants,
    completaAmbLEntitat: completaAmbLEntitat,
    errorDeDates: errorDeDates,
    errorPerPublicar: errorPerPublicar,
    substitueixPublicat: substitueixPublicat,
    treuPublicat: treuPublicat,
    TAG_ADT66: TAG_ADT66,
    veDUnaEntitat: veDUnaEntitat,
    ambMarquesDeTria: ambMarquesDeTria
  };
}
