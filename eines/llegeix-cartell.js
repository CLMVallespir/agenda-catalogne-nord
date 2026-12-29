// ---------------------------------------------------------------------------
// EL QUE DIU EL CARTELL I LA FITXA NO (D-41)
//
// L'ADT66 porta sovint el cartell de l'acte, i el cartell diu el que la fitxa
// deixa buit: qui l'organitza i a quina sala. Aquí Claude llegeix el cartell de
// cada fila ja traduïda, i el sistema decideix què se n'escriu:
//
//   - NOMÉS S'OMPLE EL QUE FALTA: l'organitzador, el lloc (o el nom del local
//     davant d'una adreça sola) i l'hora, aquesta només si el cartell és d'un
//     sol dia i és el mateix dia de la fila.
//   - LA DATA NO ES TOCA MAI. Si el cartell en diu una altra, si és d'un altre
//     any o si s'acaben les inscripcions, ho diu un avís a `nota_curador`.
//   - EL CARTELL ES LLEGEIX, NO ES PUBLICA: qui decideix si s'ensenya és D-30.
//   - CAP TELÈFON, CAP CORREU, CAP NOM DE PERSONA. El prompt ho demana, i
//     nomDelCartell() llença el que en tingui la forma.
//   - UN CARTELL QUE NO ES POT LLEGIR NO ATURA RES: la fila entra igual.
//
// QUINS ESTATS TRACTA: cap fila de `pendents.json`; només les noves de la
// passada, que encara no s'han escrit.
//
// Les proves són a proves/cartells-llegits.test.js.
// ---------------------------------------------------------------------------

var claude = require('./crides-claude.js');
var completa = require('./completa-del-text.js');
var pobles = require('./pobles-alies.js');
var variantsDeCartell = require('../curador-cua.js').variantsDeCartell;


// --- Constants --------------------------------------------------------------

var CLAUDE_MODEL_CARTELLS = 'claude-haiku-5-5';

// Les crides, el ritme i el temps d'aquest pas, que té la seva tanda. Els 8
// minuts se sumen als 65 de la traducció i als 10 dels webs de les entitats:
// han de cabre en els 90 del workflow. El que no s'arriba a llegir s'encua igual.
var PRESSUPOST_CRIDES_CARTELLS = 200;
var PAUSA_ENTRE_CARTELLS_MS = 1500;
var TEMPS_MAXIM_PAS_CARTELLS_MS = 8 * 60 * 1000;

// La baixada de la imatge. L'original de l'ADT66 és `http:`, i per això el
// baixem nosaltres en comptes de donar-ne l'adreça a Claude.
var TEMPS_MAXIM_IMATGE_MS = 15000;
var BYTES_MAXIMS_IMATGE = 3500000;

var AVIS_ORGANITZADOR = 'Organitzador tret del cartell: comproveu-lo.';
var AVIS_LLOC = 'Nom del lloc tret del cartell: comproveu-lo.';
var AVIS_HORA = 'Hora treta del cartell: comproveu-la.';

// Un logotip que surt a molts cartells i no organitza res: la Villette posa el nom
// a totes les Micro-Folies.
var NO_ORGANITZEN = ['la villette'];

// Els dies de la setmana en l'ordre de Date.getUTCDay(), en català i francès. Una
// abreviatura («VEN.») no hi és a posta: no es compara.
var DIES = [
  ['diumenge', 'dimanche'], ['dilluns', 'lundi'], ['dimarts', 'mardi'],
  ['dimecres', 'mercredi'], ['dijous', 'jeudi'], ['divendres', 'vendredi'],
  ['dissabte', 'samedi']
];

// Les claus que torna el model, totes cadenes.
var CLAUS = ['es_cartell', 'titol', 'data_inici', 'data_fi', 'any_escrit',
  'dia_setmana', 'hora', 'lloc', 'organitzador', 'limit_inscripcio'];

// EN ANGLÈS A POSTA: és, paraula per paraula, el prompt provat amb 153 imatges
// el 28 de desembre de 2026 (les xifres són a D-41). Si es toca, s'ha de tornar a
// provar. {{TARDOR}} i {{HIVERN}} són els dos anys de la temporada de l'acte.
var PROMPT_CARTELL = [
  'Look at this picture from a cultural agenda in Northern Catalonia (France). Report only what is printed in it. Never guess: an empty string is a good answer.',
  '- es_cartell: "si" if it is a poster or flyer for a particular event or programme; "no" if it is a stock photo, a logo, a film poster or a generic drawing.',
  '- titol: the event title as printed.',
  '- data_inici, data_fi: YYYY-MM-DD if day and month are printed; if the year is not printed use {{TARDOR}} for August to December and {{HIVERN}} for January to July. Same value in both for a one-day event.',
  '- any_escrit: the year only if it is printed, otherwise empty.',
  '- dia_setmana: the weekday as printed for the first date, otherwise empty.',
  '- hora: start time HH:MM.',
  '- lloc: name of the venue as printed, without the town.',
  '- organitzador: the association, club, committee, town hall or venue that organises it, as printed or by its logo. Not performers, not sponsors, never a private person.',
  '- limit_inscripcio: last day to book, YYYY-MM-DD, if printed.',
  'Do not report phone numbers, e-mail addresses or names of private persons.'
].join('\n');


// --- Tot el lot -------------------------------------------------------------

// ------------------------------------------------------------
// Llegeix el cartell de cada fila que en porta i hi escriu el que toca. Les
// files es modifiquen. `config` és:
//
//   crida       (fila) -> promesa amb les claus de CLAUS, o null per no llegir res
//   pressupost, pausaMs, tempsMs   els límits de la tanda, si no són els d'aquí
//
// No llança mai. Torna l'informe del pas, només amb recomptes: els textos dels
// cartells no surten al registre, que és públic.
// ------------------------------------------------------------
async function llegeixCartells(files, config) {
  var informe = {
    feta: config.crida !== null, ambImatge: 0, llegits: 0, noSonCartell: 0,
    fallades: 0, senseLlegir: 0, motius: {},
    completats: { associacio: 0, lloc: 0, hora: 0 }, avisos: 0
  };
  if (config.crida === null) {
    return informe;
  }

  var tanda = claude.obreTanda({
    pressupost: limit(config.pressupost, PRESSUPOST_CRIDES_CARTELLS),
    pausaMs: limit(config.pausaMs, PAUSA_ENTRE_CARTELLS_MS),
    tempsMs: limit(config.tempsMs, TEMPS_MAXIM_PAS_CARTELLS_MS)
  });

  for (var i = 0; i < files.length; i++) {
    if (files[i].imatge_url === '') {
      continue;
    }
    informe.ambImatge++;
    if (tanda.prou() !== '') {
      informe.senseLlegir++;
      continue;
    }
    await llegeixUnCartell(files[i], config.crida, tanda, informe);
  }
  return informe;
}

// ------------------------------------------------------------
// Llegeix el cartell d'una fila, l'aplica i ho suma a l'informe. Un sol intent.
// ------------------------------------------------------------
async function llegeixUnCartell(fila, crida, tanda, informe) {
  var lectura;
  try {
    lectura = await tanda.crida(function () { return crida(fila); });
  } catch (error) {
    var motiu = String(error.message).slice(0, 200);
    informe.fallades++;
    informe.motius[motiu] = (informe.motius[motiu] || 0) + 1;
    return;
  }

  informe.llegits++;
  if (lectura.es_cartell !== 'si') {
    informe.noSonCartell++;
    return;
  }
  var fet = aplicaCartell(fila, lectura);
  fet.escrits.forEach(function (camp) { informe.completats[camp]++; });
  informe.avisos += fet.avisos;
}

// ------------------------------------------------------------
// El límit que han donat, o el d'aquest fitxer si no n'han donat cap.
// ------------------------------------------------------------
function limit(donat, perOmissio) {
  if (typeof donat === 'number') {
    return donat;
  }
  return perOmissio;
}


// --- Una fila ---------------------------------------------------------------

// ------------------------------------------------------------
// Escriu a la fila el que diu el seu cartell. Torna { escrits, avisos }: els
// camps omplerts, i quants avisos de desacord s'han posat.
// ------------------------------------------------------------
function aplicaCartell(fila, lectura) {
  var escrits = [];
  var dates = datesDelCartell(fila, lectura);

  // L'avís d'un organitzador diferent, abans d'omplir res.
  var avisos = avisosDelCartell(fila, lectura, dates);

  var organitzador = organitzadorDelCartell(fila, lectura);
  if (organitzador !== '' &&
      completa.posaNomDOrganitzador(fila, organitzador, AVIS_ORGANITZADOR)) {
    escrits.push('associacio');
  }
  var lloc = nomDelCartell(lectura.lloc);
  if (lloc !== '' && completa.posaNomDeLloc(fila, lloc, AVIS_LLOC)) {
    escrits.push('lloc');
  }
  if (posaHora(fila, lectura.hora, dates)) {
    escrits.push('hora');
  }

  avisos.forEach(function (avis) { completa.avisa(fila, avis); });
  return { escrits: escrits, avisos: avisos.length };
}

// ------------------------------------------------------------
// Escriu l'hora si no n'hi havia cap i el cartell és d'aquest sol dia. La d'un
// programa de tot el mes és la del primer acte, i no serveix.
// ------------------------------------------------------------
function posaHora(fila, hora, dates) {
  if (fila.hora !== '' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(hora || '')) ||
      dates === null || dates.inici !== dates.fi || dates.inici !== fila.data_inici) {
    return false;
  }
  fila.hora = hora;
  completa.avisa(fila, AVIS_HORA);
  return true;
}

// ------------------------------------------------------------
// Les frases per al curador quan el cartell i la fila no diuen el mateix.
// ------------------------------------------------------------
function avisosDelCartell(fila, lectura, dates) {
  var avisos = [];
  var organitzador = organitzadorDelCartell(fila, lectura);

  // Només contra l'organitzador tret del text: el text també s'equivoca (D-40).
  if (fila.nota_curador.indexOf(completa.AVIS_ORGANITZADOR) !== -1 && organitzador !== '' &&
      !completa.conte(organitzador, fila.associacio) &&
      !completa.conte(fila.associacio, organitzador)) {
    avisos.push('El cartell diu un altre organitzador: «' + organitzador + '».');
  }

  if (dates !== null && !coincideixen(fila, dates)) {
    avisos.push('El cartell diu una altra data: ' + escriuDates(dates) + '.');
  }
  if (dates !== null && !esElDiaQueDiu(dates.inici, lectura.dia_setmana)) {
    avisos.push('El dia de la setmana del cartell no lliga amb la data: pot ser un cartell d\'un altre any.');
  }
  if (esDia(lectura.limit_inscripcio)) {
    avisos.push('Segons el cartell, les inscripcions s\'acaben el ' +
      escriuDia(lectura.limit_inscripcio) + '.');
  }
  return avisos;
}


// --- Els noms ---------------------------------------------------------------

// ------------------------------------------------------------
// L'organitzador del cartell, o '' si no serveix. El nom d'un poble sol és el
// logotip de l'ajuntament, i no diu qui ho organitza.
// ------------------------------------------------------------
function organitzadorDelCartell(fila, lectura) {
  var nom = nomDelCartell(lectura.organitzador);
  if (completa.normalitza(nom) === completa.normalitza(fila.municipi) || esUnPoble(nom) ||
      NO_ORGANITZEN.indexOf(completa.normalitza(nom)) !== -1) {
    return '';
  }
  return nom;
}

// ------------------------------------------------------------
// Un nom llegit al cartell, net. Torna '' si és massa curt o si porta un correu
// o un telèfon. Sense claudàtors, que a la nota són del tag de l'ADT66.
// ------------------------------------------------------------
function nomDelCartell(valor) {
  var nom = String(valor || '').replace(/[\[\]\s]+/g, ' ').trim();
  var xifres = nom.replace(/\D/g, '').length;
  if (completa.normalitza(nom).length < 3 || nom.indexOf('@') !== -1 || xifres >= 8) {
    return '';
  }
  return nom.slice(0, 120);
}

// ------------------------------------------------------------
// Diu si un nom és, sencer, el d'un poble de la taula, en català o en francès.
// ------------------------------------------------------------
function esUnPoble(nom) {
  var clau = completa.normalitza(nom);
  return pobles.POBLES_ALIES.some(function (formes) {
    return formes.some(function (forma) { return completa.normalitza(forma) === clau; });
  });
}


// --- Les dates --------------------------------------------------------------

// ------------------------------------------------------------
// Les dates del cartell, { inici, fi }, o null si no en diu cap de llegible. Si
// el cartell no porta l'any, no se'n sap: es prova l'any d'abans i el de després
// i es queda el que coincideix amb la fila, si n'hi ha cap.
// ------------------------------------------------------------
function datesDelCartell(fila, lectura) {
  if (!esDia(lectura.data_inici)) {
    return null;
  }
  var dates = { inici: lectura.data_inici, fi: lectura.data_inici };
  if (esDia(lectura.data_fi) && lectura.data_fi > lectura.data_inici) {
    dates.fi = lectura.data_fi;
  }
  if (/\d{4}/.test(String(lectura.any_escrit || ''))) {
    return dates;
  }

  var candidates = [dates, mouAnys(dates, -1), mouAnys(dates, 1)];
  for (var i = 0; i < candidates.length; i++) {
    if (coincideixen(fila, candidates[i])) {
      return candidates[i];
    }
  }
  return dates;
}

// ------------------------------------------------------------
// Les mateixes dates, uns anys més tard o més d'hora.
// ------------------------------------------------------------
function mouAnys(dates, anys) {
  function mou(dia) {
    return (Number(dia.slice(0, 4)) + anys) + dia.slice(4);
  }
  return { inici: mou(dates.inici), fi: mou(dates.fi) };
}

// ------------------------------------------------------------
// Diu si les dates de la fila i les del cartell tenen algun dia en comú. Una
// sèrie en porta moltes al cartell i una a la fila: això no és cap desacord.
// ------------------------------------------------------------
function coincideixen(fila, dates) {
  var fi = fila.data_fi || fila.data_inici;
  return fila.data_inici === '' || (fila.data_inici <= dates.fi && fi >= dates.inici);
}

// ------------------------------------------------------------
// Fals només si el cartell escriu un dia de la setmana sencer («mardi») i la
// data cau en un altre.
// ------------------------------------------------------------
function esElDiaQueDiu(dia, text) {
  var paraules = completa.normalitza(text).split(' ').map(function (paraula) {
    return paraula.replace(/^(.*di|dimanche)s$/, '$1');
  });
  var escrits = DIES.filter(function (noms) {
    return noms.some(function (nom) { return paraules.indexOf(nom) !== -1; });
  });
  if (escrits.length === 0) {
    return true;
  }
  return escrits.indexOf(DIES[new Date(dia + 'T12:00:00Z').getUTCDay()]) !== -1;
}

// ------------------------------------------------------------
// Diu si un text és un dia de debò amb la forma AAAA-MM-DD.
// ------------------------------------------------------------
function esDia(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(text || ''))) {
    return false;
  }
  var data = new Date(text + 'T12:00:00Z');
  return !isNaN(data.getTime()) && data.toISOString().slice(0, 10) === text;
}

// ------------------------------------------------------------
// «31/12/2026», i «8/10/2026 - 5/1/2027» si en són dues.
// ------------------------------------------------------------
function escriuDates(dates) {
  if (dates.inici === dates.fi) {
    return escriuDia(dates.inici);
  }
  return escriuDia(dates.inici) + ' - ' + escriuDia(dates.fi);
}

// ------------------------------------------------------------
// «31/12/2026» a partir de «2026-12-31».
// ------------------------------------------------------------
function escriuDia(dia) {
  var parts = dia.split('-');
  return Number(parts[2]) + '/' + Number(parts[1]) + '/' + parts[0];
}


// --- La crida ---------------------------------------------------------------

// ------------------------------------------------------------
// Baixa el cartell d'una fila i demana a Claude què hi diu. Llança si la imatge
// no es pot baixar o si la crida falla: ho recull llegeixUnCartell().
// ------------------------------------------------------------
async function demanaCartellClaude(fila, clau, tokens) {
  var imatge = await baixaImatge(variantsDeCartell(fila.imatge_url)[0]);
  var propietats = {};
  CLAUS.forEach(function (nom) { propietats[nom] = { type: 'string' }; });

  return claude.demanaAClaude({
    clau: clau,
    model: CLAUDE_MODEL_CARTELLS,
    contingut: [
      { type: 'image', source: { type: 'base64', media_type: imatge.tipus, data: imatge.base64 } },
      { type: 'text', text: construeixPrompt(fila.data_inici) }
    ],
    esquema: { type: 'object', properties: propietats, required: CLAUS, additionalProperties: false },
    tokens: tokens
  });
}

// ------------------------------------------------------------
// El prompt amb els dos anys de la temporada (d'agost a juliol) de l'acte.
// ------------------------------------------------------------
function construeixPrompt(dataInici) {
  var dia = dataInici || new Date().toISOString().slice(0, 10);
  var tardor = Number(dia.slice(0, 4));
  if (Number(dia.slice(5, 7)) < 8) {
    tardor = tardor - 1;
  }
  return PROMPT_CARTELL
    .replace('{{TARDOR}}', String(tardor))
    .replace('{{HIVERN}}', String(tardor + 1));
}

// ------------------------------------------------------------
// Baixa una imatge i la torna com { tipus, base64 }. Llança si no respon, si és
// massa grossa o si no és cap dels quatre formats que Claude llegeix.
// ------------------------------------------------------------
async function baixaImatge(url) {
  var resposta = await fetch(url, { signal: AbortSignal.timeout(TEMPS_MAXIM_IMATGE_MS) });
  if (!resposta.ok) {
    throw new Error('la imatge respon amb codi ' + resposta.status + '.');
  }
  if (Number(resposta.headers.get('content-length')) > BYTES_MAXIMS_IMATGE) {
    throw new Error('la imatge és massa grossa.');
  }
  var bytes = Buffer.from(await resposta.arrayBuffer());
  if (bytes.length > BYTES_MAXIMS_IMATGE) {
    throw new Error('la imatge és massa grossa.');
  }
  var tipus = tipusDImatge(bytes);
  if (tipus === '') {
    throw new Error('el fitxer no és cap imatge JPEG, PNG, GIF o WebP.');
  }
  return { tipus: tipus, base64: bytes.toString('base64') };
}

// ------------------------------------------------------------
// El tipus d'una imatge pels seus primers bytes, o ''. El que declara el servidor
// no és de fiar, i Claude rebutja la imatge si no hi lliga.
// ------------------------------------------------------------
function tipusDImatge(bytes) {
  var cap = bytes.subarray(0, 12).toString('latin1');
  if (cap.indexOf('\xff\xd8\xff') === 0) {
    return 'image/jpeg';
  }
  if (cap.indexOf('\x89PNG') === 0) {
    return 'image/png';
  }
  if (cap.indexOf('GIF8') === 0) {
    return 'image/gif';
  }
  if (cap.indexOf('RIFF') === 0 && cap.slice(8) === 'WEBP') {
    return 'image/webp';
  }
  return '';
}


module.exports = {
  llegeixCartells: llegeixCartells,
  aplicaCartell: aplicaCartell,
  demanaCartellClaude: demanaCartellClaude,
  construeixPrompt: construeixPrompt,
  tipusDImatge: tipusDImatge
};
