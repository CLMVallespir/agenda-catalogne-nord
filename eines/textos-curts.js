// ---------------------------------------------------------------------------
// ELS ACTES AMB UN TEXT MASSA CURT, QUAN COMPTEN (D-42)
//
// El model declina una oferta quan el text de l'ADT66 no dona per a dues frases,
// i fins a D-42 l'acte es perdia sense que ningú ho veiés: una obra de teatre en
// català, per exemple. Ara n'entren a la cua els que compten més, i prou:
//
//   - els que són EN CATALÀ (o en parlen);
//   - els d'una TRADICIÓ del país;
//   - els que fa una ASSOCIACIÓ.
//
// Qui decideix quins són és motiuPerEntrar(), amb paraules i cap model. La
// descripció és d'una sola frase, i l'escriu Claude amb el que ja se sap de
// l'acte. La nota diu al curador que el text era curt i per què ha entrat.
//
// QUINS ESTATS TRACTA: cap fila de `pendents.json`; només les noves de la
// passada, que encara no s'han escrit.
//
// Les proves són a proves/actes-de-text-breu.test.js.
// ---------------------------------------------------------------------------

var claude = require('./crides-claude.js');
var completa = require('./completa-del-text.js');
var segura = require('./fila-segura.js');


// --- Constants --------------------------------------------------------------

var CLAUDE_MODEL_FRASES = 'claude-haiku-5-5';

// La tanda pròpia d'aquest pas. Els 2 minuts han de cabre en els 90 del
// workflow, darrere de la traducció i dels cartells.
var PRESSUPOST_CRIDES_FRASES = 60;
var PAUSA_ENTRE_FRASES_MS = 1500;
var TEMPS_MAXIM_PAS_FRASES_MS = 2 * 60 * 1000;

// Noms de lloc que porten «català» i no diuen res de la llengua de l'acte. Es
// treuen abans de buscar-hi la paraula.
var LLOCS_CATALANS = /\b(pyrenees|pays|cote|massif|region) catalane?s?\b/g;

// Sobre el text normalitzat (sense accents ni majúscules), el començament d'una
// paraula: «sardan» troba «sardana» i «sardanes». Amb un espai al final ha de ser
// la paraula sencera: «amis » no troba «amistós». Per afegir-n'hi una, poseu-la
// a la llista que li toca.
var PARAULES_DE_CATALA = ['catala', 'catalunya'];
var PARAULES_DE_TRADICIO = [
  'rifle', 'rifla', 'sardan', 'cobla', 'gegant', 'geants', 'correfoc',
  'diables', 'casteller', 'goigs', 'havaner', 'pessebre', 'creche', 'caga tio', 'aplec',
  'trobada', 'cargolade', 'cargolada', 'calcotada', 'castanyada', 'botifarra', 'fete de l ours',
  'festa de l os ', 'sant joan ', 'sant jordi ', 'la sanch ', 'truc '
];
var PARAULES_D_ASSOCIACIO = [
  'associa', 'asso ', 'comite', 'club ', 'clubs ', 'amicale', 'amis ', 'amics ', 'foyer',
  'casal ', 'cercle ', 'confrerie', 'penya ', 'pena ', 'colla ', 'omnium '
];

// La frase, sense afegir res al que ja diu la fitxa.
var PROMPT_FRASE = [
  'Escrius per a l\'agenda cultural «Què fas?» de la Catalunya Nord. Reps la fitxa d\'un acte del qual se sap molt poca cosa.',
  'Escriu UNA sola frase en català que digui què és l\'acte, i la mateixa frase en francès.',
  '- Fes servir NOMÉS el que hi ha a la fitxa. No expliquis què hi passarà, ni per a qui és, ni com serà, si la fitxa no ho diu. Una frase molt curta és una bona resposta.',
  '- To informatiu: cap exclamació, cap adjectiu de lloança, cap invitació a venir-hi.',
  '- No hi posis dates, hores, preus, adreces, telèfons, webs ni el nom del poble: ja tenen el seu camp. Cap nom de persona que no sigui un artista, un autor o un conferenciant.',
  '- Els noms propis (entitats, sales, companyies, obres) es copien lletra per lletra.',
  '- EXEMPLE: amb TÍTOL «Rifla del rugbi», ORGANITZADOR «Rugby JOP», LLOC «Salle des fêtes», escriu «Rifla organitzada pel Rugby JOP a la Salle des fêtes.» i «Rifle organisée par le Rugby JOP à la Salle des fêtes.»',
  'Si amb la fitxa no es pot dir què és l\'acte, torna les dues claus buides.',
  '',
  'FITXA:'
].join('\n');

var ESQUEMA_FRASE = {
  type: 'object',
  properties: { descripcio_ca: { type: 'string' }, descripcio_fr: { type: 'string' } },
  required: ['descripcio_ca', 'descripcio_fr'],
  additionalProperties: false
};


// --- Quins entren -----------------------------------------------------------

// ------------------------------------------------------------
// Per què un acte de text curt ha d'entrar: 'en català', 'una tradició', 'una
// associació', o '' si no hi ha cap motiu. Mira el text francès (títol i
// descripció) i l'organitzador, vingui de l'ADT66, del text o del cartell.
// ------------------------------------------------------------
function motiuPerEntrar(fila, text) {
  var tot = completa.normalitza(text + ' ' + fila.associacio);

  if (teParaula(tot.replace(LLOCS_CATALANS, ' '), PARAULES_DE_CATALA)) {
    return 'en català';
  }
  if (teParaula(tot, PARAULES_DE_TRADICIO)) {
    return 'una tradició';
  }
  if (teParaula(tot, PARAULES_D_ASSOCIACIO)) {
    return 'una associació';
  }
  return '';
}

// ------------------------------------------------------------
// Diu si alguna paraula del text comença com una de la llista.
// ------------------------------------------------------------
function teParaula(text, llista) {
  return llista.some(function (paraula) {
    return (' ' + text + ' ').indexOf(' ' + paraula) !== -1;
  });
}


// --- El pas -----------------------------------------------------------------

// ------------------------------------------------------------
// De les files que el model ha declinat, torna les que han d'entrar a la cua amb
// una descripció d'una frase: { files, informe }. `curtes` és
// [{ fila, titol, text }]: la fila amb el títol francès encara, el títol català
// del model i el text francès. `config` és { crida, pausaMs }.
//
// No llança mai. La que no rep frase no entra, i el flux la tornarà a oferir.
// ------------------------------------------------------------
async function recuperaTextosCurts(curtes, config) {
  var informe = { feta: config.crida !== null, declinades: curtes.length, triades: 0,
    entrades: 0, senseFrase: 0, fallades: 0, titols: [] };
  var files = [];
  if (config.crida === null) {
    return { files: files, informe: informe };
  }

  var tanda = claude.obreTanda({
    pressupost: PRESSUPOST_CRIDES_FRASES,
    pausaMs: typeof config.pausaMs === 'number' ? config.pausaMs : PAUSA_ENTRE_FRASES_MS,
    tempsMs: TEMPS_MAXIM_PAS_FRASES_MS
  });

  for (var i = 0; i < curtes.length; i++) {
    var motiu = motiuPerEntrar(curtes[i].fila, curtes[i].text);
    if (motiu === '' || curtes[i].titol === '') {
      continue;
    }
    informe.triades++;
    if (tanda.prou() !== '') {
      informe.senseFrase++;
      continue;
    }
    if (await posaFrase(curtes[i], motiu, config.crida, tanda, informe)) {
      files.push(curtes[i].fila);
      informe.entrades++;
      informe.titols.push(curtes[i].fila.titol + ' (' + motiu + ')');
    }
  }
  return { files: files, informe: informe };
}

// ------------------------------------------------------------
// Demana la frase i l'escriu a la fila, amb el títol català i l'avís. Diu si ho
// ha fet; si no, la fila queda com estava.
// ------------------------------------------------------------
async function posaFrase(curta, motiu, crida, tanda, informe) {
  var frase;
  try {
    frase = await tanda.crida(function () { return crida(curta); });
  } catch (error) {
    informe.fallades++;
    return false;
  }

  var ca = segura.campSegur('descripcio_ca', String(frase.descripcio_ca || '').trim());
  var fr = segura.campSegur('descripcio_fr', String(frase.descripcio_fr || '').trim());
  if (ca === '' || fr === '') {
    informe.senseFrase++;
    return false;
  }

  curta.fila.titol = curta.titol;
  curta.fila.descripcio_ca = ca;
  curta.fila.descripcio_fr = fr;
  completa.avisa(curta.fila, 'Text molt curt a l\'ADT66: hi entra per ser ' + motiuEscrit(motiu) +
    ', amb una descripció mínima escrita per un model. Completeu-la si en sabeu més.');
  return true;
}

// ------------------------------------------------------------
// El motiu tal com va dins de la frase de l'avís.
// ------------------------------------------------------------
function motiuEscrit(motiu) {
  if (motiu === 'una associació') {
    return 'd\'una associació';
  }
  if (motiu === 'una tradició') {
    return 'd\'una tradició del país';
  }
  return 'en català (o parlar-ne)';
}

// ------------------------------------------------------------
// Demana a Claude la frase d'una fila, en català i en francès. Llança si falla.
// ------------------------------------------------------------
function demanaFraseClaude(curta, clau, tokens) {
  var fitxa = '\nTÍTOL: ' + curta.titol +
    '\nTÍTOL ORIGINAL I TEXT: ' + curta.text.trim() +
    '\nCATEGORIA: ' + curta.fila.categoria +
    '\nORGANITZADOR: ' + curta.fila.associacio +
    '\nLLOC: ' + curta.fila.lloc;

  return claude.demanaAClaude({
    clau: clau,
    model: CLAUDE_MODEL_FRASES,
    contingut: [{ type: 'text', text: PROMPT_FRASE + fitxa }],
    esquema: ESQUEMA_FRASE,
    tokens: tokens
  });
}


module.exports = {
  motiuPerEntrar: motiuPerEntrar,
  recuperaTextosCurts: recuperaTextosCurts,
  demanaFraseClaude: demanaFraseClaude
};
