// ---------------------------------------------------------------------------
// CURADOR — el codi de la cua de revisió
//
// Tot el que fa curador.html: carregar la cua, pintar les fitxes, i publicar
// o rebutjar amb el testimoni de GitHub. La fitxa d'un acte (el formulari) és
// a curador-fitxa.js, les peces que canvien l'estat de la cua a curador-cua.js,
// la manera de llegir i desar a GitHub a fitxers-github.js, i la regla de les
// adreces a url-segura.js; la pàgina els carrega tots abans que aquest.
//
// PER QUÈ VIU FORA DE L'HTML. Fins al 30 d'octubre de 2026 era un <script>
// en línia de curador.html. Fora, la pàgina pot tenir una CSP que només deixa
// executar fitxers del mateix lloc (script-src 'self'): cap codi injectat
// a la pàgina no s'hi executa, ni cap enllaç javascript:. És la pàgina que
// té el testimoni amb permís d'escriptura, i és al mateix origen que el web
// públic. Per la mateixa raó, NO s'hi pot tornar a posar codi en línia: la
// CSP de curador.html el bloquejaria.
//
// Node la prova sencera a través de proves/curador-pagina.js, que carrega els
// <script src> de la pàgina en l'ordre del document.
// ---------------------------------------------------------------------------

// ============================================================
// Coordenades fixes del repositori. Si el repositori es mou o es
// canvia de branca, es canvia aquí i enlloc més.
// ============================================================
var GITHUB_OWNER = 'CLMVallespir';
var GITHUB_REPO = 'agenda-catalogne-nord';
var GITHUB_BRANCH = 'main';
var FITXER_PENDENTS = 'pendents.json';
var FITXER_EVENTS = 'events.json';
var FITXER_CREDITS = 'credits-cartells.json';

// El testimoni viu només aquí, en memòria, mentre la pestanya és oberta.
var TESTIMONI = '';

// La cua tal com s'ha llegit l'últim cop. Serveix per retrobar una fila
// al fitxer fresc abans d'escriure-hi.
var CUA = [];

// Els actes publicats i els crèdits dels cartells, llegits amb la cua. Diuen a
// cada fitxa si l'acte ja hi és i si el seu cartell pot sortir. Buits si no s'han
// pogut llegir: aleshores cap cartell de l'ADT66 no es copia.
var PUBLICATS = [];
var CREDITS = [];

// Les decisions (publicar, rebutjar) que esperen torn per desar-se, i si
// la pàgina està escrivint ara mateix. Les escriptures van D'UNA EN UNA:
// cada una és un commit a main, i dues alhora topen entre elles (409).
// Vegeu encuaDecisio().
var DECISIONS_EN_ESPERA = [];
var DESANT = false;

// Quina càrrega de cada pestanya és l'última que s'ha demanat. Si se'n demanen
// dues de seguides (enganxar el testimoni abans que acabi la primera), només
// pinta l'última: si no, cada fitxa sortiria dues vegades.
var CARREGUES = { cua: 0, publicats: 0, tria: 0 };

// L'última versió que aquesta pàgina ha escrit de cada fitxer. L'omple i
// l'esborra fitxers-github.js (la seva `memoria`), que diu per què.
var DARRERA_ESCRIPTURA = {};

// Les pauses abans de cada reintent quan GitHub diu que el fitxer ha
// canviat o falla una estona: quatre intents en total, uns set segons com a
// màxim. Prou perquè acabi l'escriptura de l'Action o d'una altra
// pestanya que se'ns hagi avançat.
var ESPERES_CONFLICTE_MS = [1000, 2000, 4000];

// Quant s'espera cada resposta de GitHub. Un minut, perquè pendents.json fa
// prop d'1 MB i s'ha de poder pujar amb una connexió lenta.
var TEMPS_MAXIM_GITHUB_MS = 60000;

// La pujada de cartells a Cloudinary en publicar (D-07 de NOTES.md):
// unsigned, amb el mateix preset que el Worker. Res d'això no és secret:
// el nom del cloud surt a cada imatge del web públic.
var CLOUDINARY_CLOUD = 'clm-agenda';
var CLOUDINARY_PRESET = 'agenda-posters';

// Quant s'espera una pujada abans de donar-la per perduda. Cloudinary ha
// d'anar a buscar la imatge a casa d'un tercer, i no és instantani.
var TEMPS_MAXIM_PUJADA_MS = 30000;

// ------------------------------------------------------------
// La configuració de fitxers-github.js per a aquesta pàgina. Es fa a cada
// crida perquè el testimoni canvia mentre la pàgina és oberta. Sense
// testimoni s'hi va igualment: el repositori és públic i es pot llegir.
// ------------------------------------------------------------
function configuracioGitHub() {
  return {
    repositori: GITHUB_OWNER + '/' + GITHUB_REPO,
    branca: GITHUB_BRANCH,
    testimoni: TESTIMONI,
    agent: '',
    esperes: ESPERES_CONFLICTE_MS,
    tempsMaximMs: TEMPS_MAXIM_GITHUB_MS,
    memoria: DARRERA_ESCRIPTURA
  };
}

// ------------------------------------------------------------
// El text d'un error de GitHub. Un 401 vol dir sempre el mateix, i el text
// original («Bad credentials») no diu què s'ha de fer.
// ------------------------------------------------------------
function textDeLError(error) {
  if (error.codi === 401) {
    return 'El testimoni de GitHub ha caducat o no és bo: enganxa’n un de nou a dalt. Les edicions no es perden.';
  }
  return error.message;
}

// ------------------------------------------------------------
// Llegeix un dels dos fitxers. Torna { dades, sha }.
// ------------------------------------------------------------
async function llegeixFitxer(nomFitxer) {
  return await llegeixFitxerGitHub(nomFitxer, configuracioGitHub());
}

// ------------------------------------------------------------
// Aplica una transformació a un fitxer i el torna a escriure, en un sol
// commit. Els reintents són de canviaFitxerGitHub() (fitxers-github.js), que
// torna a fer la transformació cada cop sobre el fitxer fresc: per això no ha
// de tocar mai la llista que rep. `missatgeCommit` pot ser un text o una
// funció, que es crida DESPRÉS de la transformació perquè el missatge d'un
// lot només nomeni les decisions que s'escriuen de debò. Torna la llista
// escrita.
// ------------------------------------------------------------
async function desaAmbReintent(nomFitxer, transforma, missatgeCommit) {
  var escrit = await canviaFitxerGitHub(nomFitxer, transforma, missatgeCommit, configuracioGitHub());
  return escrit.dades;
}

// ------------------------------------------------------------
// Diu si la pàgina pot escriure. Sense testimoni és només de lectura.
// ------------------------------------------------------------
function potEscriure() {
  return TESTIMONI !== '';
}

// ------------------------------------------------------------
// Escriu el missatge de dalt de tot. La mena és '', 'error' o 'fet'.
// ------------------------------------------------------------
function mostraAvis(text, mena) {
  var avis = document.getElementById('avis-global');
  avis.textContent = text;
  avis.className = 'avis';
  if (mena) {
    avis.classList.add(mena);
  }
}

// ------------------------------------------------------------
// Diu si el web ensenya el cartell d'un acte: la regla dels crèdits
// (credits-cartells.js) i la llista dels retirats (cartells-retirats.js).
// ------------------------------------------------------------
function surtElCartell(acte) {
  return potSortirElCartell(acte, CREDITS) &&
    CARTELLS_RETIRATS.indexOf(nomDeCartell(acte.imatge_url)) === -1;
}

// ------------------------------------------------------------
// El peu del cartell d'una fitxa (creaCartell()), o null si no en porta. Un
// cartell que no pot sortir només es carrega amb el testimoni posat: aquesta
// pàgina és pública, i la foto és d'algú que no ens ha dit res.
// ------------------------------------------------------------
function peuDelCartell(acte) {
  if (!acte.imatge_url) {
    return null;
  }
  if (!surtElCartell(acte)) {
    return { text: 'No surt al web: no se’n sap l’autor', surt: false, esVeu: potEscriure() };
  }
  var ambCredit = aplicaCredits([acte], CREDITS)[0];
  if (ambCredit.credit_cartell) {
    return { text: 'Surt al web: © ' + ambCredit.credit_cartell, surt: true, esVeu: true };
  }
  return { text: 'Surt al web: és de l’entitat', surt: true, esVeu: true };
}

// ------------------------------------------------------------
// La casella del permís d'una fitxa (D-34), o null si no canviaria res: l'acte
// no té cartell, o el cartell ja surt sense el permís, o és dels retirats.
// ------------------------------------------------------------
function permisDelCartell(acte, marcat) {
  function ambPermis(tenimElSi) {
    return ambMarquesDeTria(acte, tenimElSi, false);
  }
  if (surtElCartell(ambPermis(true)) === surtElCartell(ambPermis(false))) {
    return null;
  }
  return {
    marcat: marcat,
    peu: function (tenimElSi) { return peuDelCartell(ambPermis(tenimElSi)); }
  };
}

// ------------------------------------------------------------
// Un permís nou ha de dir de qui és. Torna l'error, o '' si no n'hi ha cap.
// ------------------------------------------------------------
function errorDePermis(acte, jaTeniemPermis) {
  if (acte.origen === 'entitat' && !jaTeniemPermis && acte.associacio === '') {
    return 'Escriu a «Associació» qui ens ha dit que sí.';
  }
  return '';
}

// ------------------------------------------------------------
// La fitxa d'una fila de la cua: «Publica», «Rebutja» i, en una recurrent sense
// dates, «+3 mesos». Si la fila ve d'una entitat i l'acte ja sembla publicat, un
// botó per a cada acte que s'hi assembla (D-32). Un acte que dura no surt mai a
// la tria: no se li ofereix la casella de destacar.
// ------------------------------------------------------------
function creaFitxa(esdeveniment) {
  var avisos = [];
  var botons = [
    { text: 'Publica', classe: 'boto-publica', enClicar: function (fitxa) { return publica(fitxa, esdeveniment); } },
    { text: 'Rebutja', classe: 'boto-rebutja', enClicar: function (fitxa) { return rebutja(fitxa, esdeveniment); } }
  ];
  if (esRecurrentSenseDates(esdeveniment)) {
    avisos.push('Activitat recurrent sense dates: si es publica així, no surt al web. ' +
      'Posa-hi una data d’inici i una de fi, o fes servir «+3 mesos».');
    botons.push(botoAllarga());
  }

  var esDUnaEntitat = veDUnaEntitat(esdeveniment);
  var semblants = [];
  if (esDUnaEntitat) {
    semblants = publicatsSemblants(PUBLICATS, esdeveniment);
  }
  if (semblants.length > 0) {
    avisos.push('Potser ja és publicat. Si ho és, no el publiquis: completa’l amb aquesta fitxa.');
  }
  repetitsProbables(PUBLICATS.concat(CUA), esdeveniment).forEach(function (altre) {
    if (semblants.indexOf(altre) === -1) {
      avisos.push('Potser és un duplicat de «' + altre.titol + '»: mateix dia, hora i poble.');
    }
  });
  semblants.forEach(function (publicat) {
    botons.push(botoCompleta(esdeveniment, publicat));
  });

  return creaFitxaDActe(esdeveniment, {
    editable: potEscriure(),
    avisos: avisos,
    botons: botons,
    ambId: true,
    ambDestaca: !esActeQueDura(esdeveniment),
    peuCartell: peuDelCartell(ambMarquesDeTria(esdeveniment, esDUnaEntitat, false)),
    permis: esDUnaEntitat ? null : permisDelCartell(esdeveniment, false)
  });
}

// ------------------------------------------------------------
// El botó que completa un acte ja publicat amb la fitxa d'una entitat.
// ------------------------------------------------------------
function botoCompleta(original, publicat) {
  return {
    text: 'Completa «' + publicat.titol + '»',
    classe: 'boto-completa',
    enClicar: function (fitxa) { return completaPublicat(fitxa, original, publicat); }
  };
}

// ------------------------------------------------------------
// El botó «+3 mesos» d'una activitat recurrent: omple les dates de la fitxa i
// no desa res; desar o publicar és cosa del curador.
// ------------------------------------------------------------
function botoAllarga() {
  return {
    text: '+' + MESOS_ALLARGADA + ' mesos',
    classe: 'boto-allarga',
    enClicar: function (fitxa) { allargaFitxa(fitxa, avuiLocal()); }
  };
}

// ------------------------------------------------------------
// Compta les fitxes amb edicions que encara no s'han desat.
// ------------------------------------------------------------
function comptaEdicionsPendents() {
  return document.querySelectorAll('[data-editada]').length;
}

// ------------------------------------------------------------
// Demana permís abans de repintar la cua, perquè repintar-la llença
// les edicions que no s'hagin publicat. Torna cert si es pot
// continuar; sense edicions pendents no pregunta res.
// ------------------------------------------------------------
function potLlencarEdicions() {
  // Repintar mentre es desa tornaria a ensenyar com a pendents les files
  // que la cua d'escriptura encara no ha acabat de desar.
  if (DESANT) {
    mostraAvis('Encara s’estan desant decisions. Espera que acabin i torna-ho a provar.', 'error');
    return false;
  }

  var quantes = comptaEdicionsPendents();
  if (quantes === 0) {
    return true;
  }

  var quines = quantes + ' fitxes tenen';
  if (quantes === 1) {
    quines = '1 fitxa té';
  }

  return window.confirm('Atenció: ' + quines + ' canvis sense desar.\n\n' +
    'La cua es tornarà a carregar i els perdrà. Les correccions només es ' +
    'desen en publicar l’acte.\n\nVols continuar igualment?');
}

// ------------------------------------------------------------
// Publica un acte: l'afegeix a events.json amb estat "publicat" i
// després marca la fila de pendents.json com a publicada (la substitueix
// a la mateixa posició, amb la nota_curador intacta; no la treu).
//
// No escriu res tot sola: posa la decisió a la cua d'escriptura
// (encuaDecisio) i torna quan s'ha desat o ha fallat. Mentrestant el
// curador pot seguir amb la fitxa següent.
//
// Abans passa per la mateixa porta que en corregir un acte publicat
// (errorPerPublicar): dates bones, l'hora HH:MM i que no hagi passat.
// ------------------------------------------------------------
async function publica(fitxa, original) {
  if (!potEscriure()) {
    return;
  }

  // Els camps de la fitxa, més les dues marques de la tria (D-23).
  var esDUnaEntitat = veDUnaEntitat(original);
  var editat = ambMarquesDeTria(recullFitxa(fitxa, original),
    tePermis(fitxa, esDUnaEntitat), estaDestacada(fitxa));

  var problema = errorPerPublicar(editat, avuiLocal()) || errorDePermis(editat, esDUnaEntitat);
  if (problema !== '') {
    avisaFitxa(fitxa, 'No s’ha publicat. ' + problema, 'error', false);
    return;
  }

  await encuaDecisio({
    mena: 'publica',
    fitxa: fitxa,
    original: original,
    editat: editat,
    errorEvents: null,
    errorPendents: null
  }, 'Publicant…', 'En cua per publicar…');
}

// ------------------------------------------------------------
// Rebutja un acte amb UNA sola escriptura: li posa estat = 'rebutjat' i
// el deixa a pendents.json. La fila no se suprimeix mai; desapareix de
// la pantalla perquè la cua només pinta les files pendents.
//
// Publicar tampoc no treu la fila: la marca com a publicada (dues
// escriptures, events.json primer). Cap de les dues no suprimeix res.
// ------------------------------------------------------------
async function rebutja(fitxa, original) {
  if (!potEscriure()) {
    return;
  }

  var confirmat = window.confirm('Rebutjar «' + original.titol + '»?\n\n' +
    'Se’n va de la cua però es queda a pendents.json amb estat «rebutjat», ' +
    'perquè no torni a entrar mai més.');
  if (!confirmat) {
    return;
  }

  await encuaDecisio({
    mena: 'rebutja',
    fitxa: fitxa,
    original: original,
    errorPendents: null
  }, 'Rebutjant…', 'En cua per rebutjar…');
}

// ------------------------------------------------------------
// Completa un acte publicat amb el que ha enviat l'entitat (D-32): el cartell,
// i cada camp que la fitxa porti ple. Primer events.json, amb el cartell ja
// copiat; després la fila es marca «rebutjat», perquè l'acte és un altre i ja hi
// és. Si falla la segona, la fila es queda a la cua i es pot rebutjar a mà.
// ------------------------------------------------------------
async function completaPublicat(fitxa, original, publicat) {
  if (!potEscriure()) {
    return;
  }

  var editat = recullFitxa(fitxa, original);
  var problema = errorPerPublicar(completaAmbLEntitat(publicat, editat), avuiLocal());
  if (problema !== '') {
    avisaFitxa(fitxa, 'No s’ha completat. ' + problema, 'error', false);
    return;
  }

  var confirmat = window.confirm('Completar «' + publicat.titol + '»?\n\n' +
    'L’acte publicat agafa el cartell i les dades d’aquesta fitxa, i la fitxa se’n va de la cua.');
  if (!confirmat) {
    return;
  }

  avisaFitxa(fitxa, 'Completant…', '', true);
  var error = await copiaElCartellDe(editat);
  if (error === null) {
    try {
      var complet = completaAmbLEntitat(publicat, editat);
      PUBLICATS = await escriuEventsSol(function (events) {
        return substitueixPublicat(events, publicat, complet);
      }, 'Completa ' + complet.titol);
    } catch (errorEvents) {
      error = errorEvents;
    }
  }
  if (error !== null) {
    avisaFitxa(fitxa, 'No s’ha completat: ' + textDeLError(error), 'error', false);
    return;
  }

  var decisio = { mena: 'rebutja', fitxa: fitxa, original: original, errorPendents: null };
  await encuaDecisio(decisio, 'Traient-la de la cua…', 'En cua per treure-la…');
  if (!decisio.errorPendents) {
    mostraAvis('Completat: ' + publicat.titol, 'fet');
  }
}

// ------------------------------------------------------------
// Acaba una publicació que s'ha quedat a mitges: l'acte ja és a
// events.json i la fila encara surt com a pendent. Només escriu la marca a
// pendents.json, amb la fila publicada `editat`. Rebutjar-la no seria el
// mateix: els avisos de l'ADT66 (D-17) busquen la fila «publicat».
// ------------------------------------------------------------
async function marcaPublicada(fitxa, original, editat) {
  if (!potEscriure()) {
    return;
  }

  await encuaDecisio({
    mena: 'marca',
    fitxa: fitxa,
    original: original,
    editat: editat,
    errorPendents: null
  }, 'Marcant com a publicada…', 'En cua per marcar…');
}

// ------------------------------------------------------------
// Posa a la fitxa el botó «Marca com a publicada», un sol cop. Si
// `jaEsPublica` és cert, l'acte s'acaba de publicar des d'aquesta mateixa
// fitxa i el botó de publicar s'amaga: tornar-lo a prémer amb el títol
// corregit publicaria l'acte dues vegades.
// ------------------------------------------------------------
function ofereixMarcar(decisio, jaEsPublica) {
  var fitxa = decisio.fitxa;
  var accions = fitxa.querySelector('.accions');

  if (jaEsPublica) {
    fitxa.querySelector('.boto-publica').hidden = true;
  }

  // Un botó d'un intent anterior portaria els camps d'aquell intent.
  var vell = fitxa.querySelector('[data-marca]');
  if (vell !== null) {
    vell.remove();
  }

  var boto = document.createElement('button');
  boto.type = 'button';
  boto.className = 'boto';
  boto.textContent = 'Marca com a publicada';
  boto.setAttribute('data-marca', '');
  boto.addEventListener('click', function () {
    marcaPublicada(fitxa, decisio.original, decisio.editat);
  });
  accions.appendChild(boto);
}


// --- La cua d'escriptura ------------------------------------------------------
// Cada decisió és un commit a main, i GitHub rebutja (409) un commit fet
// sobre una branca que s'ha mogut mentrestant. Per això les escriptures no
// van mai alhora: una decisió que arriba mentre la pàgina escriu s'espera,
// i quan li toca surt amb TOTES les que s'han acumulat, en un sol commit
// per fitxer (un lot). Amb una sola decisió, les escriptures i els
// missatges de commit són els de sempre.

// ------------------------------------------------------------
// Posa una decisió a la cua d'escriptura i bloqueja la seva fitxa. Si no
// s'està escrivint res, la cua s'engega de seguida. Torna una promesa
// que es resol quan la decisió s'ha desat o ha fallat; no falla mai.
// ------------------------------------------------------------
function encuaDecisio(decisio, textAra, textEnCua) {
  if (DESANT) {
    avisaFitxa(decisio.fitxa, textEnCua, '', true);
  } else {
    avisaFitxa(decisio.fitxa, textAra, '', true);
  }

  var feta = new Promise(function (resol) {
    decisio.acaba = resol;
  });
  DECISIONS_EN_ESPERA.push(decisio);

  if (!DESANT) {
    buidaDecisions();
  }
  return feta;
}

// ------------------------------------------------------------
// Desa lot rere lot fins que no queda cap decisió en espera. Cada lot
// són totes les decisions que s'han acumulat mentre es desava l'anterior.
// ------------------------------------------------------------
async function buidaDecisions() {
  DESANT = true;

  while (DECISIONS_EN_ESPERA.length > 0) {
    var lot = DECISIONS_EN_ESPERA.splice(0, DECISIONS_EN_ESPERA.length);

    try {
      await desaLot(lot);
    } catch (error) {
      // desaLot() ja recull els errors de cada decisió; això només pot ser
      // un error de programa, i no ha de deixar la cua encallada.
      mostraAvis('Error inesperat en desar: ' + error.message, 'error');
    }

    for (var i = 0; i < lot.length; i++) {
      lot[i].acaba();
    }
  }

  DESANT = false;
}

// ------------------------------------------------------------
// Desa un lot de decisions i diu a cada fitxa com ha anat.
//
// L'ordre de les dues escriptures importa i no és casual: primer
// events.json amb totes les publicacions del lot, després pendents.json
// amb totes les marques i tots els rebuigs. Si es marqués la fila abans
// i després fallés events.json, l'acte no seria enlloc; fent-ho al
// revés, una fallada deixa la fila encara pendent a la cua, que és
// recuperable.
// ------------------------------------------------------------
async function desaLot(lot) {
  var publicacions = lot.filter(function (decisio) {
    return decisio.mena === 'publica';
  });

  // Els cartells, abans de cap escriptura: una publicació el cartell de la
  // qual no s'ha pogut copiar surt del lot amb el seu error i no s'escriu.
  await copiaCartells(publicacions);
  var publicables = publicacions.filter(function (decisio) {
    return decisio.errorEvents === null;
  });

  if (publicables.length > 0) {
    await desaPublicacions(publicables);
  }

  // A pendents.json hi van els rebuigs, les marques soles i les publicacions
  // que ja són a events.json; una publicació que hi ha fallat no s'hi marca.
  var aLaCua = lot.filter(function (decisio) {
    return decisio.mena !== 'publica' || decisio.errorEvents === null;
  });

  if (aLaCua.length > 0) {
    await desaALaCua(aLaCua);
  }

  for (var i = 0; i < lot.length; i++) {
    if (lot[i].mena === 'publica') {
      acabaPublicacio(lot[i]);
    } else if (lot[i].mena === 'marca') {
      acabaMarca(lot[i]);
    } else {
      acabaRebuig(lot[i]);
    }
  }
}

// ------------------------------------------------------------
// Copia a Cloudinary el cartell de cada publicació del lot que encara no
// hi és. Si va bé, l'acte es publica amb la còpia; si no, la decisió es
// queda amb `errorEvents` i no s'escriu: el curador ho torna a provar o
// buida el camp i publica sense cartell. Mai no es publica un cartell
// d'un tercer (la miniatura de 150 px de l'ADT66, per exemple).
//
// Un cartell que el web no ensenyaria no es copia: l'acte es publica sense
// (D-31). Una còpia amagada continuaria sent una còpia, i a internet.
// ------------------------------------------------------------
async function copiaCartells(publicacions) {
  for (var i = 0; i < publicacions.length; i++) {
    var decisio = publicacions[i];
    if (decisio.editat.imatge_url !== '' && !surtElCartell(decisio.editat)) {
      decisio.editat.imatge_url = '';
    }
    avisaFitxa(decisio.fitxa, 'Publicant…', '', true);
    decisio.errorEvents = await copiaElCartellDe(decisio.editat);
  }
}

// ------------------------------------------------------------
// Copia a Cloudinary el cartell d'un acte, si no hi és, i en canvia l'adreça per
// la de la còpia. Torna null, o l'error si no s'ha pogut copiar.
// ------------------------------------------------------------
async function copiaElCartellDe(acte) {
  if (acte.imatge_url === '' || esDelNostreCloudinary(acte.imatge_url, CLOUDINARY_CLOUD)) {
    return null;
  }
  var resultat = await copiaCartell(acte.imatge_url);
  if (resultat.url === '') {
    return new Error('No s’ha pogut copiar el cartell a Cloudinary (' +
      resultat.motiu + '). Torna-ho a provar, o buida «URL del cartell» per publicar sense cartell.');
  }
  acte.imatge_url = resultat.url;
  return null;
}

// ------------------------------------------------------------
// Prova les adreces del cartell en ordre (variantsDeCartell, a
// curador-cua.js) i torna { url, motiu } de la primera que va bé, o el
// motiu de l'última que ha fallat.
// ------------------------------------------------------------
async function copiaCartell(urlOrigen) {
  var variants = variantsDeCartell(urlOrigen);
  var resultat = { url: '', motiu: 'no hi ha cap adreça per provar' };

  for (var i = 0; i < variants.length; i++) {
    resultat = await pujaACloudinary(variants[i]);
    if (resultat.url !== '') {
      return resultat;
    }
  }
  return resultat;
}

// ------------------------------------------------------------
// Una pujada unsigned: Cloudinary va a buscar la imatge a l'adreça i en
// torna la còpia. Es demana `secure_url` (https), no `url` (http). No
// llança mai: torna { url, motiu }.
// ------------------------------------------------------------
async function pujaACloudinary(urlOrigen) {
  var formulari = new FormData();
  formulari.append('file', urlOrigen);
  formulari.append('upload_preset', CLOUDINARY_PRESET);

  var resposta = null;
  try {
    resposta = await fetch('https://api.cloudinary.com/v1_1/' + CLOUDINARY_CLOUD + '/image/upload', {
      method: 'POST',
      body: formulari,
      signal: AbortSignal.timeout(TEMPS_MAXIM_PUJADA_MS)
    });
  } catch (error) {
    return { url: '', motiu: 'Cloudinary no respon: ' + error.message };
  }

  var dades = null;
  try {
    dades = await resposta.json();
  } catch (error) {
    return { url: '', motiu: 'Cloudinary ha respost ' + resposta.status + ' sense JSON' };
  }

  if (!resposta.ok) {
    var detall = '';
    if (dades && dades.error && typeof dades.error.message === 'string') {
      detall = ': ' + dades.error.message;
    }
    return { url: '', motiu: 'Cloudinary ha respost ' + resposta.status + detall };
  }

  if (!dades || typeof dades.secure_url !== 'string' || dades.secure_url === '') {
    return { url: '', motiu: 'Cloudinary no ha tornat cap adreça' };
  }
  return { url: dades.secure_url, motiu: '' };
}

// ------------------------------------------------------------
// La data d'avui al rellotge del navegador, AAAA-MM-DD: la mateixa
// vora amb què app.js amaga els actes passats al web.
// ------------------------------------------------------------
function avuiLocal() {
  var ara = new Date();
  var mes = String(ara.getMonth() + 1).padStart(2, '0');
  var dia = String(ara.getDate()).padStart(2, '0');
  return ara.getFullYear() + '-' + mes + '-' + dia;
}

// ------------------------------------------------------------
// Afegeix a events.json, en un sol commit, tots els actes publicats del
// lot. Deixa a cada decisió el seu `errorEvents` (null si s'ha escrit).
//
// afegeixAPublicats() (curador-cua.js) no escriu un acte que ja hi sigui
// (id + titol + municipi), i
// ho comprova dins la transformació perquè el reintent la torni a fer.
//
// Al mateix commit treu d'events.json els actes que ja han passat (D-08,
// podaEventsPassats() a curador-cua.js), i el missatge diu quants. Si
// no es pot publicar cap acte del lot, no s'escriu res, ni la poda.
// ------------------------------------------------------------
async function desaPublicacions(publicacions) {
  var combinada = combinaTransformacions(publicacions.map(function (decisio) {
    return afegeixAPublicats(decisio.editat);
  }));

  var avui = avuiLocal();
  var passats = [];
  var transforma = function (events) {
    var poda = podaEventsPassats(events, avui);
    passats = poda.passats;
    return combinada.transforma(poda.vius);
  };

  var missatge = function () {
    var text = missatgeDeLot('Publica ' + publicacions.length + ' actes',
      liniesBones(publicacions, combinada.errors, function (decisio) {
        return 'Publica ' + decisio.editat.titol;
      }));
    if (passats.length === 1) {
      text = text + '\n\nTreu d’events.json 1 acte que ja ha passat (D-08).';
    } else if (passats.length > 1) {
      text = text + '\n\nTreu d’events.json ' + passats.length + ' actes que ja han passat (D-08).';
    }
    return text;
  };

  var errorDelFitxer = null;
  try {
    await desaAmbReintent(FITXER_EVENTS, transforma, missatge);
  } catch (error) {
    errorDelFitxer = error;
  }

  for (var i = 0; i < publicacions.length; i++) {
    publicacions[i].errorEvents = errorDeLaDecisio(combinada.errors[i], errorDelFitxer);
  }
}

// ------------------------------------------------------------
// Escriu a pendents.json, en un sol commit, les marques de publicada (les
// d'una publicació i les soles) i els rebuigs del lot. Deixa a cada decisió el seu `errorPendents`.
// ------------------------------------------------------------
async function desaALaCua(decisions) {
  var combinada = combinaTransformacions(decisions.map(function (decisio) {
    if (decisio.mena !== 'rebutja') {
      return substitueixPerPublicada(decisio.original,
        creaFilaPublicada(decisio.editat, decisio.original));
    }
    return marcaRebutjadaALaCua(decisio.original);
  }));

  var missatge = function () {
    return missatgeDeLot('Cua del curador: ' + decisions.length + ' decisions',
      liniesBones(decisions, combinada.errors, function (decisio) {
        if (decisio.mena !== 'rebutja') {
          return 'Marca com a publicada ' + decisio.editat.titol;
        }
        return 'Rebutja ' + decisio.original.titol;
      }));
  };

  var errorDelFitxer = null;
  try {
    await desaAmbReintent(FITXER_PENDENTS, combinada.transforma, missatge);
  } catch (error) {
    errorDelFitxer = error;
  }

  for (var i = 0; i < decisions.length; i++) {
    decisions[i].errorPendents = errorDeLaDecisio(combinada.errors[i], errorDelFitxer);
  }
}

// ------------------------------------------------------------
// Les línies del missatge de commit, només de les decisions que la
// transformació ha pogut aplicar.
// ------------------------------------------------------------
function liniesBones(decisions, errors, linia) {
  var linies = [];
  for (var i = 0; i < decisions.length; i++) {
    if (errors[i] === null) {
      linies.push(linia(decisions[i]));
    }
  }
  return linies;
}

// ------------------------------------------------------------
// L'error que toca a una decisió del lot: el seu propi, si la seva peça
// ha petat; si no, el del fitxer, si l'escriptura ha fallat; si no, null.
// Si el fitxer no s'ha arribat a llegir, la peça no té error propi
// (undefined) i val el del fitxer.
// ------------------------------------------------------------
function errorDeLaDecisio(errorPropi, errorDelFitxer) {
  if (errorPropi) {
    return errorPropi;
  }
  return errorDelFitxer;
}

// ------------------------------------------------------------
// Diu a la fitxa i a dalt de tot com ha anat una publicació, i la treu
// de la pantalla si l'acte ja és a events.json.
// ------------------------------------------------------------
function acabaPublicacio(decisio) {
  var fitxa = decisio.fitxa;
  var editat = decisio.editat;
  var error = decisio.errorEvents;

  if (error) {
    // No s'ha escrit res i la fila segueix a la cua, tant si l'id ja hi
    // era com si l'escriptura ha fallat. El que canvia és què cal fer-hi.
    if (error.message.indexOf(JA_PUBLICAT) === 0) {
      // La fila es queda a la cua perquè el curador decideixi: marcar-la, si
      // és el mateix acte i una publicació s'havia quedat a mitges; rebutjar-la,
      // si és un duplicat; o canviar-li la data o el títol, si és un acte
      // diferent que ha topat amb el mateix id.
      avisaFitxa(fitxa, error.message + ' Si és aquest mateix acte, marca’l com a publicat; ' +
        'si és un duplicat, rebutja’l.', '', false);
      ofereixMarcar(decisio, false);
      mostraAvis(error.message, '');
      return;
    }
    if (error.codi === 0 || error.codi >= 500) {
      // Sense resposta, o amb un 502, no se sap si l'acte ha arribat a
      // events.json. Tornar a publicar sense tocar res ho aclareix: si ja hi
      // era, ho diu.
      avisaFitxa(fitxa, 'No sé si s’ha publicat. ' + error.message +
        ' Torna a clicar «Publica» sense canviar res: si ja hi era, t’ho dirà.', 'error', false);
      mostraAvis('GitHub no respon. Mira el missatge de la fitxa.', 'error');
      return;
    }
    avisaFitxa(fitxa, 'No s’ha publicat. ' + textDeLError(error), 'error', false);
    mostraAvis('La publicació ha fallat. L’acte segueix a la cua.', 'error');
    return;
  }

  // A partir d'aquí l'acte JA és a events.json. Si la marca ha fallat, el
  // que queda és un duplicat a la cua, i cal dir-ho tal com és.
  var errorCua = decisio.errorPendents;
  if (errorCua && errorCua.message !== JA_NO_HI_ES) {
    avisaFitxa(fitxa, 'Publicat a events.json, però no l’he pogut marcar com a publicada a la cua: ' +
      textDeLError(errorCua) + ' Clica «Marca com a publicada» per acabar.', 'error', false);
    ofereixMarcar(decisio, true);
    mostraAvis('Publicat a mitges: mira el missatge de la fitxa.', 'error');
    return;
  }

  fitxa.remove();
  CUA = treuDeLaCua(CUA, decisio.original);
  actualitzaRecompte();

  // Algú altre l'ha tocat a la cua mentre es publicava. L'acte s'ha
  // publicat igualment, però això no es pot dir en silenci: la cua ha
  // canviat sota els peus i val més que el curador ho sàpiga.
  if (errorCua) {
    mostraAvis('Publicat: ' + editat.titol + ' (' + editat.id + '). La fila ja no era ' +
      'a la cua: algú altre l’ha tocada mentre es publicava. Torna a carregar la cua.', '');
    return;
  }

  mostraAvis('Publicat: ' + editat.titol, 'fet');
}

// ------------------------------------------------------------
// Diu a la fitxa i a dalt de tot com ha anat una marca sola, i la treu de
// la pantalla si s'ha desat.
// ------------------------------------------------------------
function acabaMarca(decisio) {
  if (decisio.errorPendents) {
    avisaFitxa(decisio.fitxa, 'No s’ha marcat. ' + textDeLError(decisio.errorPendents), 'error', false);
    mostraAvis('La marca ha fallat. Mira el missatge de la fitxa.', 'error');
    return;
  }

  decisio.fitxa.remove();
  CUA = treuDeLaCua(CUA, decisio.original);
  actualitzaRecompte();
  mostraAvis('Marcat com a publicat: ' + decisio.editat.titol, 'fet');
}

// ------------------------------------------------------------
// Diu a la fitxa i a dalt de tot com ha anat un rebuig, i la treu de la
// pantalla si s'ha desat.
// ------------------------------------------------------------
function acabaRebuig(decisio) {
  var fitxa = decisio.fitxa;
  var error = decisio.errorPendents;

  if (error) {
    avisaFitxa(fitxa, textDeLError(error), 'error', false);
    mostraAvis('El rebuig ha fallat. Mira el missatge de la fitxa.', 'error');
    return;
  }

  fitxa.remove();
  CUA = treuDeLaCua(CUA, decisio.original);
  actualitzaRecompte();
  mostraAvis('Rebutjat: ' + decisio.original.titol, 'fet');
}

// ------------------------------------------------------------
// Refà la línia del recompte a partir de la cua que hi ha en pantalla.
// ------------------------------------------------------------
function actualitzaRecompte() {
  var recompte = document.getElementById('recompte');
  var missatge = document.getElementById('missatge-estat');

  if (CUA.length === 0) {
    recompte.hidden = true;
    missatge.hidden = false;
    missatge.textContent = 'La cua és buida.';
    return;
  }

  recompte.hidden = false;
  missatge.hidden = true;
  if (CUA.length === 1) {
    recompte.textContent = '1 acte pendent';
  } else {
    recompte.textContent = CUA.length + ' actes pendents';
  }
}

// ------------------------------------------------------------
// Llegeix pendents.json i el pinta sencer. És també el que es crida
// per tornar a carregar i quan s'activa el testimoni (perquè els
// camps deixin d'estar bloquejats).
// ------------------------------------------------------------
async function carregaCua() {
  var llista = document.getElementById('llista-pendents');
  var missatge = document.getElementById('missatge-estat');

  llista.innerHTML = '';
  document.getElementById('recompte').hidden = true;
  missatge.hidden = false;
  missatge.textContent = 'Carregant la cua…';
  var torn = ++CARREGUES.cua;

  try {
    // Els crèdits i els publicats, abans de pintar: cada fitxa en depèn.
    var llegits = await Promise.all([
      llegeixFitxer(FITXER_PENDENTS), llegeixDeSuport(FITXER_CREDITS), llegeixDeSuport(FITXER_EVENTS)
    ]);
    if (torn !== CARREGUES.cua) {
      return;
    }
    var fitxer = llegits[0];
    CREDITS = llegits[1];
    PUBLICATS = llegits[2];

    // filesPendents() (curador-cua.js): només 'pendent', mai «tot menys
    // rebutjat». Les altres files continuen al fitxer i no tornen a la cua.
    CUA = filesPendents(fitxer.dades);

    for (var i = 0; i < CUA.length; i++) {
      llista.appendChild(creaFitxa(CUA[i]));
    }

    actualitzaRecompte();
  } catch (error) {
    if (torn !== CARREGUES.cua) {
      return;
    }
    missatge.hidden = false;
    missatge.textContent = 'No he pogut carregar la cua.';
    mostraAvis(textDeLError(error), 'error');
  }
}

// ------------------------------------------------------------
// Llegeix un fitxer que ajuda a pintar la cua i sense el qual es pot treballar.
// Si falla, ho diu a dalt i torna una llista buida.
// ------------------------------------------------------------
async function llegeixDeSuport(nomFitxer) {
  try {
    return (await llegeixFitxer(nomFitxer)).dades;
  } catch (error) {
    mostraAvis('No he pogut llegir ' + nomFitxer + ': torna a carregar la cua abans de publicar. ' +
      textDeLError(error), 'error');
    return [];
  }
}

// ------------------------------------------------------------
// Torna a carregar la cua a petició del curador, però pregunta abans
// si hi ha edicions sense desar: el repintat se les emporta.
// ------------------------------------------------------------
function recarregaLaCua() {
  if (!potLlencarEdicions()) {
    return;
  }

  if (!document.getElementById('seccio-publicats').hidden) {
    carregaPublicats();
    return;
  }
  if (!document.getElementById('seccio-tria').hidden) {
    carregaTria();
    return;
  }
  carregaCua();
}

// ------------------------------------------------------------
// Canvia un testimoni per un altre sense repintar res: les fitxes ja es poden
// tocar, i les edicions a mitges s'han de quedar. És el que cal fer quan el
// testimoni caduca enmig de la feina. Llegeix events.json per saber si el nou
// és bo, llevat que s'estigui desant: aleshores ja ho dirà l'escriptura.
// ------------------------------------------------------------
async function substitueixTestimoni(valor) {
  TESTIMONI = valor;
  mostraAvis('Testimoni canviat. Les edicions continuen com eren.', 'fet');
  if (DESANT) {
    return;
  }
  try {
    await llegeixFitxer(FITXER_EVENTS);
  } catch (error) {
    mostraAvis(textDeLError(error), 'error');
  }
}

// ------------------------------------------------------------
// Guarda el testimoni en memòria i repinta la cua perquè els camps
// i els botons quedin actius. No el desa enlloc: en tancar la
// pestanya, desapareix.
// ------------------------------------------------------------
function activaTestimoni() {
  var camp = document.getElementById('camp-testimoni');
  var valor = camp.value.trim();

  if (valor !== '' && potEscriure()) {
    camp.value = '';
    substitueixTestimoni(valor);
    return;
  }

  // Activar o treure el testimoni repinta la cua, i repintar llença les
  // edicions: es demana permís abans de tocar res, també el testimoni.
  if (!potLlencarEdicions()) {
    return;
  }

  if (valor === '') {
    TESTIMONI = '';
    mostraAvis('Només lectura: sense testimoni no es pot publicar ni rebutjar res.', '');
    carregaCua();
    return;
  }

  TESTIMONI = valor;
  camp.value = '';
  camp.placeholder = 'Testimoni actiu en aquesta sessió';
  mostraAvis('Escriptura activada. El testimoni viu només en aquesta pestanya.', 'fet');
  carregaCua();
  if (PUBLICATS_CARREGATS) {
    carregaPublicats();
  }
}

// --- Pestanya «Activitats recurrents» -----------------------------------------
// Corregeix o despublica un acte d'events.json. Sense cercar res, hi surten les
// exposicions i activitats que duren; amb la cerca, qualsevol acte, que és el que
// cal quan un organitzador demana un canvi (publicatsPerCorregir(), a
// curador-cua.js). Escriu NOMÉS events.json, d'una en una i mai alhora que la cua
// d'escriptura (DESANT).

// ------------------------------------------------------------
// Mostra una de les tres pestanyes ('cua', 'publicats' o 'tria') i amaga
// les altres. La dels publicats es carrega el primer cop que s'obre; la de
// la tria, cada cop, perquè hi surti el que s'acaba de publicar.
// ------------------------------------------------------------
function mostraPestanya(nom) {
  ['cua', 'publicats', 'tria'].forEach(function (pestanya) {
    document.getElementById('seccio-' + pestanya).hidden = (pestanya !== nom);
    document.getElementById('pestanya-' + pestanya).setAttribute('aria-pressed', String(pestanya === nom));
  });
  if (nom === 'publicats' && !PUBLICATS_CARREGATS) {
    carregaPublicats();
  }
  if (nom === 'tria') {
    carregaTria();
  }
}

// Si la pestanya dels publicats ja s'ha carregat un cop.
var PUBLICATS_CARREGATS = false;

// ------------------------------------------------------------
// Llegeix events.json i pinta els actes que toca, cadascun amb els camps
// editables i els botons «Desa els canvis» i «Despublica».
// ------------------------------------------------------------
async function carregaPublicats() {
  var llista = document.getElementById('llista-publicats');
  var missatge = document.getElementById('missatge-publicats');
  llista.innerHTML = '';
  missatge.hidden = false;
  missatge.textContent = 'Carregant els publicats…';
  var torn = ++CARREGUES.publicats;

  try {
    var fitxer = await llegeixFitxer(FITXER_EVENTS);
    if (torn !== CARREGUES.publicats) {
      return;
    }
    var cerca = document.getElementById('camp-cerca').value.trim();
    var actes = publicatsPerCorregir(fitxer.dades, cerca);
    for (var i = 0; i < actes.length; i++) {
      llista.appendChild(creaFitxaPublicat(actes[i]));
    }
    PUBLICATS_CARREGATS = true;
    if (cerca !== '') {
      missatge.textContent = 'Publicats amb «' + cerca + '»: ' + actes.length + '.';
    } else if (actes.length === 0) {
      missatge.textContent = 'No hi ha cap exposició ni activitat que duri.';
    } else {
      missatge.textContent = actes.length + ' expos i activitats recurrents, publicades.';
    }
  } catch (error) {
    if (torn !== CARREGUES.publicats) {
      return;
    }
    missatge.textContent = 'No he pogut carregar els publicats.';
    mostraAvis(textDeLError(error), 'error');
  }
}

// ------------------------------------------------------------
// La fitxa d'un acte publicat: un avís si no surt al web o si
// s'acaba aviat, «Desa els canvis», «Despublica» i, si és recurrent,
// «+3 mesos». `actual` és l'acte tal com és ara a events.json; es posa al dia
// després de cada desada.
// ------------------------------------------------------------
function creaFitxaPublicat(esdeveniment) {
  var actual = esdeveniment;
  var avisos = [];
  var problema = errorDeDates(esdeveniment);
  if (problema !== '') {
    avisos.push('Ara mateix: ' + problema);
  }
  var final = avisDeFinal(esdeveniment, avuiLocal());
  if (final !== '') {
    avisos.push(final);
  }

  async function enDesar(fitxa) {
    var desat = await desaPublicat(fitxa, actual);
    if (desat !== null) {
      actual = desat;
    }
  }
  var botons = [
    { text: 'Desa els canvis', classe: 'boto-publica', enClicar: enDesar },
    { text: 'Despublica', classe: 'boto-rebutja', enClicar: function (fitxa) { return despublica(fitxa, actual); } }
  ];
  if (textDelValor(esdeveniment.periodicitat).trim() !== '') {
    botons.push(botoAllarga());
  }

  return creaFitxaDActe(esdeveniment, {
    editable: potEscriure(),
    avisos: avisos,
    botons: botons,
    ambId: false,
    ambDestaca: false,
    peuCartell: peuDelCartell(esdeveniment),
    permis: permisDelCartell(esdeveniment, esdeveniment.origen === 'entitat')
  });
}

// ------------------------------------------------------------
// Desa a events.json la versió corregida d'un acte publicat, al mateix
// lloc. Abans passa per errorPerPublicar(), i mira que el cartell, si ha
// canviat, sigui del Cloudinary de l'agenda: aquí no es copia res, i mai no
// es publica el cartell d'un tercer (D-07). Torna l'acte desat, o null.
// ------------------------------------------------------------
async function desaPublicat(fitxa, original) {
  if (!potEscriure()) {
    return null;
  }

  // Corregir un acte no li ha de fer perdre les marques de la tria (D-23).
  var jaTeniemPermis = original.origen === 'entitat';
  var corregit = ambMarquesDeTria(recullFitxa(fitxa, original),
    tePermis(fitxa, jaTeniemPermis), original.destacat === 'si');
  var problema = errorPerPublicar(corregit, avuiLocal()) || errorDePermis(corregit, jaTeniemPermis);
  if (problema !== '') {
    avisaFitxa(fitxa, problema, 'error', false);
    return null;
  }
  if (corregit.imatge_url !== original.imatge_url && corregit.imatge_url !== '' &&
      !esDelNostreCloudinary(corregit.imatge_url, CLOUDINARY_CLOUD)) {
    avisaFitxa(fitxa, 'El cartell nou ha de ser del Cloudinary de l’agenda. Per a un cartell de fora, torna a passar l’acte per la cua.', 'error', false);
    return null;
  }

  avisaFitxa(fitxa, 'Desant…', '', true);
  try {
    await escriuEventsSol(function (events) {
      return substitueixPublicat(events, original, corregit);
    }, 'Corregeix ' + corregit.titol);
  } catch (error) {
    avisaFitxa(fitxa, 'No s’ha desat: ' + textDeLError(error), 'error', false);
    return null;
  }

  fitxa.removeAttribute('data-editada');
  avisaFitxa(fitxa, 'Desat.', 'fet', false);
  return corregit;
}

// ------------------------------------------------------------
// Treu un acte d'events.json, amb confirmació. La fila «publicat» de
// pendents.json es queda: és el que evita que l'ADT66 el torni a oferir.
// ------------------------------------------------------------
async function despublica(fitxa, original) {
  if (!potEscriure()) {
    return;
  }

  var confirmat = window.confirm('Despublicar «' + original.titol + '»?\n\n' +
    'Surt del web. A la cua no hi torna: l’ADT66 no el tornarà a oferir.');
  if (!confirmat) {
    return;
  }

  avisaFitxa(fitxa, 'Despublicant…', '', true);
  try {
    await escriuEventsSol(function (events) {
      return treuPublicat(events, original);
    }, 'Despublica ' + original.titol);
  } catch (error) {
    avisaFitxa(fitxa, 'No s’ha despublicat: ' + textDeLError(error), 'error', false);
    return;
  }

  fitxa.remove();
  mostraAvis('Despublicat: ' + original.titol, 'fet');
}


// --- Pestanya «Tria de la setmana» (D-23) --------------------------------------
// Els actes ja publicats que poden sortir a la tria, amb una casella per
// destacar-los. Quins hi surten ho decideix seleccio.js, el mateix fitxer que
// fa servir el web: aquí no hi ha cap regla de la tria.

// ------------------------------------------------------------
// Llegeix events.json i pinta la pestanya de la tria.
// ------------------------------------------------------------
async function carregaTria() {
  var missatge = document.getElementById('missatge-tria');
  document.getElementById('llista-tria').innerHTML = '';
  missatge.textContent = 'Carregant els actes…';
  var torn = ++CARREGUES.tria;

  try {
    var fitxer = await llegeixFitxer(FITXER_EVENTS);
    if (torn !== CARREGUES.tria) {
      return;
    }
    pintaTria(fitxer.dades);
  } catch (error) {
    if (torn !== CARREGUES.tria) {
      return;
    }
    missatge.textContent = 'No he pogut carregar els actes.';
    mostraAvis(textDeLError(error), 'error');
  }
}

// ------------------------------------------------------------
// Pinta els actes que es poden destacar i diu quins surten avui al web. La tria
// només porta actes amb cartell: un cartell que el web amaga no hi compta.
// ------------------------------------------------------------
function pintaTria(events) {
  var llista = document.getElementById('llista-tria');
  var avui = analitzaData(avuiLocal());
  var ambCartell = events.filter(surtElCartell);
  var actes = actesPerDestacar(ambCartell, avui);
  var triats = triaSeleccio(ambCartell, avui);

  llista.innerHTML = '';
  for (var i = 0; i < actes.length; i++) {
    llista.appendChild(creaFilaTria(actes[i], triats.indexOf(actes[i]) !== -1));
  }
  document.getElementById('missatge-tria').textContent =
    actes.length + ' actes amb cartell en ' + DIES_PER_DESTACAR + ' dies. ' +
    triats.length + ' surten avui a la tria del web.';
}

// ------------------------------------------------------------
// Una fila de la pestanya de la tria: cartell, títol, quan i on, si surt
// avui al web, i la casella. Marcar-la o desmarcar-la es desa de seguida.
// ------------------------------------------------------------
function creaFilaTria(acte, surtAvui) {
  var fila = document.createElement('article');
  fila.className = 'fitxa fila-tria';
  fila.appendChild(creaCartell(acte, null));

  var cos = document.createElement('div');
  cos.className = 'cos';

  var titol = document.createElement('p');
  titol.className = 'titol-tria';
  titol.textContent = acte.titol;
  cos.appendChild(titol);

  var detalls = [acte.data_inici, acte.hora, acte.municipi, acte.categoria, acte.associacio];
  var quan = document.createElement('p');
  quan.className = 'detall-tria';
  quan.textContent = detalls.filter(function (text) {
    return text !== '';
  }).join(' · ');
  cos.appendChild(quan);

  if (surtAvui) {
    var surt = document.createElement('p');
    surt.className = 'surt-tria';
    surt.textContent = 'Avui surt a la tria del web';
    cos.appendChild(surt);
  }

  var etiqueta = creaCasellaDestaca(acte.destacat === 'si');
  cos.appendChild(etiqueta);

  cos.appendChild(creaLlocDelMissatge());

  etiqueta.addEventListener('change', function () {
    desaDestacat(fila, acte, estaDestacada(fila));
  });

  fila.appendChild(cos);
  bloquejaAccions(fila, !potEscriure());
  return fila;
}

// ------------------------------------------------------------
// Posa o treu la marca `destacat` d'un acte publicat, en un commit que només
// toca events.json, i repinta la llista amb el que s'ha escrit. Si falla, la
// casella torna a dir el que hi ha al web.
// ------------------------------------------------------------
async function desaDestacat(fila, acte, destacat) {
  if (!potEscriure()) {
    return;
  }

  var casella = fila.querySelector('[data-destaca]');
  casella.disabled = true;
  avisaFitxa(fila, 'Desant…', '', true);

  var marcat = ambMarquesDeTria(acte, acte.origen === 'entitat', destacat);
  var missatge = 'Treu de destacats ' + acte.titol;
  if (destacat) {
    missatge = 'Destaca ' + acte.titol;
  }

  try {
    var events = await escriuEventsSol(function (llegits) {
      return substitueixPublicat(llegits, acte, marcat);
    }, missatge);
    pintaTria(events);
    mostraAvis(missatge + ': desat.', 'fet');
  } catch (error) {
    casella.checked = !destacat;
    casella.disabled = false;
    avisaFitxa(fila, 'No s’ha desat: ' + textDeLError(error), 'error', false);
    // També a dalt: si la pestanya s'ha tornat a pintar, la fila ja no es veu.
    mostraAvis(missatge + ': NO s’ha desat. ' + textDeLError(error), 'error');
  }
}

// ------------------------------------------------------------
// Escriu events.json amb una transformació, quan la cua d'escriptura no
// escriu res, i reté la cua mentrestant (DESANT): dues escriptures alhora
// toparien (409). En acabar, si s'hi han acumulat decisions, les engega.
// Torna la llista que ha escrit.
// ------------------------------------------------------------
async function escriuEventsSol(transforma, missatgeCommit) {
  while (DESANT) {
    await pausa(500);
  }
  DESANT = true;
  try {
    return await desaAmbReintent(FITXER_EVENTS, transforma, missatgeCommit);
  } finally {
    DESANT = false;
    if (DECISIONS_EN_ESPERA.length > 0) {
      buidaDecisions();
    }
  }
}

// ------------------------------------------------------------
// Diu si la pàgina s'ha obert dins d'un marc (<iframe>) d'una altra.
// ------------------------------------------------------------
function estaDinsDUnMarc() {
  return window.top !== window.self;
}

// ------------------------------------------------------------
// Engega la pàgina: lliga els dos botons de dalt i carrega la cua.
// ------------------------------------------------------------
function inicia() {
  // DINS D'UN MARC, LA PÀGINA NO ARRENCA. Una altra web la podria posar dins
  // un <iframe> invisible i fer-hi clicar «Publica» a cegues (clickjacking).
  // GitHub Pages no pot enviar X-Frame-Options, i la CSP en <meta> no admet
  // frame-ancestors: la defensa és no lligar cap botó ni carregar res.
  if (estaDinsDUnMarc()) {
    mostraAvis('Aquesta pàgina no funciona dins d’un marc: obre-la directament.', 'error');
    document.getElementById('missatge-estat').textContent = '';
    return;
  }

  // L'avís el posa sempre el codi, mai només el marcatge: així no pot dir
  // una cosa mentre la pàgina en fa una altra.
  mostraAvis('Només lectura: sense testimoni no es pot publicar ni rebutjar res.', '');

  document.getElementById('boto-testimoni').addEventListener('click', activaTestimoni);
  document.getElementById('boto-recarrega').addEventListener('click', recarregaLaCua);
  document.getElementById('pestanya-cua').addEventListener('click', function () {
    mostraPestanya('cua');
  });
  document.getElementById('pestanya-publicats').addEventListener('click', function () {
    mostraPestanya('publicats');
  });
  document.getElementById('pestanya-tria').addEventListener('click', function () {
    mostraPestanya('tria');
  });
  // «change» i no «input»: cercar repinta, i repintar llença les edicions.
  document.getElementById('camp-cerca').addEventListener('change', recarregaLaCua);
  document.getElementById('camp-testimoni').addEventListener('keydown', function (event) {
    if (event.key === 'Enter') {
      activaTestimoni();
    }
  });
  carregaCua();
}

inicia();
