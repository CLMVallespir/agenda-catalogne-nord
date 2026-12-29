// ---------------------------------------------------------------------------
// SINCRONITZACIÓ PROGRAMADA — EL CABLEJAT DEL CAMÍ ADT66 -> pendents.json
//
// Una sola feina: encadenar les peces que ja existien soltes i escriure el que
// en surti a `pendents.json`. Res més.
//
//   sincronitzaADT66()  ->  mapejaOfertaADT66()  ->  aplicaCriteriAutomatic()
//                                                ->  dedupDinsDelLot()
//                                                ->  classificaContraFitxers()
//                                                ->  avisosDePublicats()  (D-17)
//                                                ->  filtraCandidats()
//                                                ->  aplicaLimit()
//                                                ->  tradueixLot()
//                                                ->  llegeixCartells()  (D-41)
//                                                ->  recuperaTextosCurts()  (D-42)
//
//   Les que vénen d'un altre fitxer són sincronitzaADT66(), mapejaOfertaADT66(),
//   classificaContraFitxers(), filtraCandidats() i el criteri editorial
//   automàtic, aplicaCriteriAutomatic() (eines/exclusions-editorials.js: R4 i la
//   llista d'exclusions, en un sol veredicte per lot).
//   tradueixLot() viu aquí perquè és la crida a un model que decideix què s'encua.
//   Vegeu-hi el perquè.
//
//   - CRIDA CLAUDE, i NOMÉS Claude. Una crida per fila, al pas 7 bis, per
//     escriure el títol i les dues descripcions en català abans d'encuar-les
//     (§7 de CLAUDE.md), i una altra per llegir el cartell de la fila que en
//     porta (eines/llegeix-cartell.js, D-41).
//     Vegeu el §«La traducció a la ingestió» d'aquí sota. RES DE CLOUDINARY:
//     el cartell definitiu el continua fent el curador.
//   - NOMÉS ESCRIU A `pendents.json`. `events.json` es llegeix per a la capa 2
//     de la deduplicació i prou; d'aquí no en surt mai cap escriptura.
//   - CAP `git commit`, CAP `git push`. L'escriptura va per l'API de continguts
//     de GitHub, igual que la del Worker: el curador pot estar publicant al
//     mateix moment i un push del runner li trepitjaria el fitxer sencer.
//
// QUINS ESTATS TRACTA (§4 de CLAUDE.md ho exigeix declarat):
//
//   - Les files que ESCRIU són sempre `pendent`: surten de mapejaOfertaADT66(),
//     o són els avisos de publicats de D-17 (eines/avisos-de-publicats.js, que
//     llegeix les files `estat === 'publicat'` per trobar l'acte).
//   - Les files que JA HI HA no es toquen mai, amb una excepció comptada: la
//     poda del §«La poda» d'aquí sota, que mira `estat === 'rebutjat'`,
//     `estat === 'pendent'` i `estat === 'publicat'` —tres comparacions
//     explícites, mai un `!==`— i mai cap estat inesperat. (`publicat` s'hi
//     va afegir l'1 d'octubre de 2026: curador.html ja no treu la fila en
//     publicar, la deixa a pendents.json marcada.)
//   - La deduplicació de la capa 1 mira els TRES estats sense filtrar-ne cap:
//     ho fa eines/dedup-contra-fitxers.js i aquí no s'hi afegeix res.
//
// L'ORDRE DE LES PECES NO ÉS INDIFERENT. La classificació contra fitxers va
// DESPRÉS del mapeig, sempre: la capa 1 llegeix el tag `[ADT66 id: …]` que hi
// escriu el mapeig, i la capa 2 compara títols, que abans del mapeig encara
// són el camp cru del flux. Abans del mapeig no hi hauria res a comparar.
//
// EL CRITERI EDITORIAL AUTOMÀTIC (R4 i la llista d'exclusions) va just darrere
// del mapeig i abans de la deduplicació i de tota classificació: és l'únic lloc
// del camí on encara es té l'oferta crua. Una oferta descartada o exclosa no
// entra a pendents.json ni gasta cap crida a Claude. El perquè i l'ordre
// intern són al bàner d'eines/exclusions-editorials.js.
//
// I la deduplicació DINS DEL LOT va entremig, pel mateix motiu i per un de
// seu: després del mapeig perquè abans no hi ha ni títol ni municipi a
// comparar, i abans de la classificació perquè el que es compara contra el
// que ja tenim ha de ser el lot ja net. Si anés després, dues ofertes bessones
// del mateix lot entrarien totes dues a la cua i el curador les hauria de
// resoldre a mà, una per una.
//
// LA PODA. Abans d'escriure, i dins de la mateixa escriptura, es treuen de la
// cua les files `rebutjat`, `pendent` i `publicat` que ja han passat: l'últim dia de l'acte
// —`data_fi`, o `data_inici` si `data_fi` és buida— anterior a avui. És la
// mateixa vora de sota que fa servir la finestra de filtraCandidats(), i
// d'aquí ve que sigui segur: una oferta que ja ha passat, el filtre la
// llença igualment, o sigui que no cal recordar-ne res. Una fila sense cap
// data utilitzable es queda: no es pot dir que hagi passat.
//
// FINS AL 30 DE SETEMBRE DE 2026 AQUÍ DEIA que les `pendent` no es podaven
// mai, «perquè la cua és del curador». Va canviar perquè la cua s'omplia
// d'actes acabats: el 29 de setembre, 129 de les 167 pendents ja havien
// passat. Una pendent passada ja no es pot publicar, i a més fa nosa: la capa
// 1 la troba pel tag i diu `ja_a_la_cua`, de manera que la propera data d'una
// oferta que es repeteix no entra. Qualsevol estat inesperat no es poda mai.
//
// L'1 D'OCTUBRE DE 2026 S'HI VA AFEGIR `publicat`. Abans curador.html treia la
// fila de pendents.json en publicar, i events.json no conserva `nota_curador`
// (on viu el tag `[ADT66 id: …]`): la passada següent no reconeixia l'oferta
// publicada i la tornava a encuar. Ara la fila es queda com a `publicat`, i
// la poda la treu quan l'acte ja ha passat, amb la mateixa vora que les altres
// (una `publicat` sense cap data utilitzable es queda).
//
// EL LÍMIT `--limit=N` és un interruptor de mà i prou: talla el nombre de
// files candidates després dels filtres i de tota la deduplicació. Ja no hi ha
// cap constant de límit —la de la primera execució s'ha esborrat— i per omissió
// no es retalla res: el sostre d'una passada de debò el posa el pressupost de
// crides a Claude, que és un altre concepte i una altra constant.
//
// LA TRADUCCIÓ A LA INGESTIÓ (pas 7 bis). El flux arriba en francès i encuar
// una agenda catalana en francès no té sentit, o sigui que abans d'escriure una
// fila se li reescriuen el títol i les dues descripcions en català. Una crida a
// Claude PER FILA, mai per lot: amb deu fitxes al mateix missatge la descripció
// d'una es contamina de la del costat, i el risc número u d'aquesta feina és
// justament la invenció.
//
// VA DESPRÉS DE TOTA LA DEDUPLICACIÓ, i no pot anar més amunt: la capa 2
// compara títols i FONT_ADT66 declara `llengua: 'fr'`. Traduir abans deixaria
// el lot en català amb una etiqueta que diu francès i la comparació de títols
// no voldria dir res. Conseqüència coneguda i ja escrita a
// NOTES.md, «El flux de l'ADT66»: la capa 2 continua inerta per a aquesta font.
// Traduir aquí NO l'activa, i no és cap descuit.
//
// QUATRE CASOS, I NO ES BARREGEN MAI:
//
//   TEMPS EXHAURIT (TEMPS_MAXIM_PAS_TRADUCCIO_MS) -> com el pressupost exhaurit,
//     d'aquí sota: les files que queden tornen la propera passada.
//   PRESSUPOST EXHAURIT -> la fila NO s'escriu. Torna sola la propera passada:
//     el flux la torna a oferir, la classificació la torna a dir `nova` i entra
//     a la cua de la vegada següent. Cap tercer fitxer d'estat, cap marca, res
//     a recordar (§3 de CLAUDE.md: l'estat viu en dos JSON i prou).
//   QUOTA EXHAURIDA (un 429, un 402, o el 400 del límit de despesa o del saldo
//     de crèdit: vegeu crides-claude.js) -> exactament igual que el
//     pressupost exhaurit. El primer que arriba atura les crides, sense
//     reintent: ni aquella fila ni cap de les que venen darrere no s'escriuen,
//     i totes tornen la propera passada.
//   CRIDA FALLIDA (qualsevol altra: xarxa, un altre codi, JSON il·legible,
//     model que torna buit) -> la fila NO s'escriu (D-10), i el flux la
//     tornarà a oferir la setmana següent. Un reintent per fila com a màxim;
//     després, se segueix. UNA FILA QUE PETA NO ATURA MAI EL RUN. El que sí
//     el posa en vermell és que no se n'hagi traduït CAP (traduccioEnVerd()):
//     llavors la fallada és nostra —la clau, el nom del model— i una cua que
//     no creix semblaria una cua al dia.
//
//   LA REGLA D'ENTRADA (D-10, 31 d'octubre de 2026): a la cua només hi arriba
//   el que Claude ha escrit en català, títol i dues descripcions. Cap fila en
//   francès: de les 110 que hi havien entrat, el curador no en va publicar
//   cap. I abans de gastar-hi cap crida, filtraCandidats() ja descarta les
//   ofertes sense títol o amb menys de 9 paraules de descripció.
//
//   PER QUÈ LA QUOTA NO ÉS UNA CRIDA FALLIDA MÉS. Una quota esgotada no depèn
//   de la fila, i les files que vénen darrere no han tingut cap oportunitat:
//   no compten ni com a fallades ni com a declinades. El crèdit del mes i el límit de
//   despesa, quan s'acaben, s'acaben per a totes les files que venen darrere,
//   i un 429 per minut també atura la passada. La pausa entre crides fa que no
//   hagi de passar; si mai passés, la passada s'aturaria d'hora i la resta
//   tornaria la setmana següent, que és la direcció bona de l'error.
//
// EL PRESSUPOST són 300 crides per passada, i des del pas a Claude és un sostre
// de despesa, no un repartiment de quota. Vegeu PRESSUPOST_CRIDES_CLAUDE.
//
// EL RITME és un temps mínim entre l'inici de dues crides
// (PAUSA_ENTRE_CRIDES_MS). Es tradueix per
// ordre d'IMMINÈNCIA, no per ordre del flux: el que es queda fora del
// pressupost ha de ser el que passa més tard, que encara serà dins la finestra
// de 30 dies la propera vegada.
//
// EN SEC NO ES GASTA CRÈDIT. `--en-sec` no crida Claude de debò; la crida es pot
// injectar (`cridaClaude` a les opcions) i és així com es prova el pas sencer
// sense clau i sense xarxa.
//
// Ús des del terminal (Node 18 o superior, cap dependència):
//
//   node eines/sincronitza-programada.js --proves   -> passa la bateria de proves
//                                                      (sense xarxa, no escriu)
//   node eines/sincronitza-programada.js --en-sec   -> ho fa tot MENYS escriure
//                                                      i sense cridar Claude
//   node eines/sincronitza-programada.js            -> tradueix i escriu
//   node eines/sincronitza-programada.js --limit=5  -> com a màxim 5 candidates
//   node eines/sincronitza-programada.js --pressupost=5  -> com a màxim 5 crides
//   node eines/sincronitza-programada.js --en-sec --amb-claude --pressupost=5
//                                                   -> tradueix de debò i no
//                                                      escriu res: és com es
//                                                      jutja el prompt
//
// PER JUTJAR EL PROMPT, doncs, `--en-sec --amb-claude` amb un pressupost petit.
// `--amb-claude` no fa res sense `--en-sec` (fora d'en sec ja es tradueix) i és
// l'única manera de veure què escriu el model sense tocar `pendents.json`. Amb
// `--fitxes` a més a més, escriu al terminal els tres camps de cada fila.
//
// Dos secrets a l'entorn, i cadascun fa una cosa:
//
//   GITHUB_TOKEN       sense ell els dos fitxers es llegeixen del disc i
//                      l'escriptura no es pot fer: en sec funciona, i sense
//                      `--en-sec` s'atura amb un error clar. Amb token, tots
//                      dos es llegeixen per l'API —mai de Pages, que serveix
//                      còpies de CDN endarrerides (§7 de CLAUDE.md).
//   ANTHROPIC_API_KEY  sense ella NO es tradueix i NO s'encua res (D-10): la
//                      poda es fa igualment, el registre ho diu amb un
//                      ATENCIÓ i el run surt en vermell.
//                      Va als Secrets d'Actions del repositori, que és un
//                      magatzem diferent del de Cloudflare (§7 bis de
//                      CLAUDE.md).
// ---------------------------------------------------------------------------


// --- El que ve de fora ------------------------------------------------------

// Les peces que aquest fitxer encadena. Cap no s'ha tocat: aquí només es
// criden, en l'ordre que toca.
var adt66 = require('./adt66-sincronitza.js');
var mapeig = require('./mapeja-adt66.js');
var dedup = require('./dedup-esdeveniments.js');
var contraFitxers = require('./dedup-contra-fitxers.js');
var filtre = require('./filtra-candidats.js');
var exclusions = require('./exclusions-editorials.js');
var avisos = require('./avisos-de-publicats.js');

// La regla de «l'acte ja ha passat» viu a curador-cua.js: la poda de la cua
// d'aquí i la d'events.json del curador (D-08) han de dir el mateix.
var caducitat = require('../curador-cua.js');
var esCaducada = caducitat.esCaducada;
var darrerDiaDeLActe = caducitat.darrerDiaDeLActe;
var esData = caducitat.esData;

// Els sostres i el títol d'una línia de la fila (eines/fila-segura.js): el que
// torna la traducció de Claude hi passa igual que el que arriba del flux.
var segura = require('./fila-segura.js');

// Llegeix el tag que lliga cada fila amb la seva oferta (afegeixContactes()).
var identificador = require('./adt66-identificador.js');

// Com es llegeixen i com es desen els dos fitxers, i què es reintenta (D-25).
var fitxersGitHub = require('../fitxers-github.js');
var llegeixFitxerGitHub = fitxersGitHub.llegeixFitxerGitHub;
var canviaFitxerGitHub = fitxersGitHub.canviaFitxerGitHub;

// La crida a Claude, el ritme de les crides i quan cal plegar (D-27).
var claude = require('./crides-claude.js');

// El que el text ja diu, al camp que li toca (D-40).
var completa = require('./completa-del-text.js');

// El que diu el cartell i la fitxa no (D-41).
var cartells = require('./llegeix-cartell.js');

// Els actes de text massa curt que han d'entrar igualment (D-42).
var textosCurts = require('./textos-curts.js');

var fs = require('fs');
var path = require('path');


// --- Coordenades ------------------------------------------------------------

// El repositori on viuen els dos fitxers. A GitHub Actions, `GITHUB_REPOSITORY`
// ve donat pel propi run («propietari/repositori»); fora d'allà valen els
// mateixos valors que el Worker.
var REPOSITORI_PER_OMISSIO = 'CLMVallespir/agenda-catalogne-nord';
var BRANCA = 'main';
var FITXER_PENDENTS = 'pendents.json';
var FITXER_EVENTS = 'events.json';

// Les pauses entre intents quan GitHub falla o algú altre ha escrit, i quant
// s'espera cada resposta. Són llargues a posta: l'escriptura és l'últim pas
// d'una passada de més d'una hora, i perdre-la per un 502 vol dir tornar-la a
// pagar sencera.
var ESPERES_GITHUB_MS = [2000, 5000, 15000, 30000, 60000];
var TEMPS_MAXIM_GITHUB_MS = 30000;

// Les ofertes que ha de portar el flux, com a mínim, per refiar-se'n. En porta
// entre 1 300 i 1 550. Un flux escapçat no és cap novetat de l'ADT66: és una
// avaria, i la passada s'atura sense escriure res i en vermell. Sense això, una
// resposta buida semblava una setmana tranquil·la.
var MINIM_OFERTES_FLUX = 500;

// El descriptor de font del flux. `tipus` és una clau de JERARQUIA_FONTS
// (eines/dedup-esdeveniments.js): l'ADT66 recull el que hi entren les oficines
// de turisme, no és mai l'organitzador. `llengua` és 'fr' perquè els títols del
// flux arriben en francès, i sense aquesta dada els títols no es comparen mai.
var FONT_ADT66 = { tipus: 'oficina-turisme', llengua: 'fr' };


// --- El límit de mà `--limit=N`: cap constant -------------------------------
// AQUÍ HI HAVIA `LIMIT_FILES_PRIMERA_EXECUCIO = 40`, temporal, per exercitar el
// camí d'escriptura amb poques files. S'ha esborrat: per omissió no es retalla
// cap candidata. El que queda és l'interruptor `--limit=N` de la línia
// d'ordres, per a proves acotades, i aplicaLimit() que el fa.
//
// EL SOSTRE D'UNA PASSADA DE DEBÒ ÉS UN ALTRE: el pressupost de crides a Claude
// d'aquí sota. Són dos conceptes diferents, amb dues constants diferents i a
// posta —un limita files candidates, l'altre limita crides a un servei extern
// que es paga amb crèdit— i mai no s'han de fondre en un sol nombre.
//
// EL LÍMIT S'APLICA AL FINAL, mai al principi. Va després del mapeig, del
// criteri editorial automàtic, de la deduplicació dins del lot, de la
// classificació contra els dos fitxers i del filtre previ: és l'últim pas abans
// de traduir. Si retallés abans, les files que quedessin no serien
// representatives del que el camí produeix de debò —serien les primeres del
// flux, filtres inclosos o no, i no se'n podria dir res.
//
// Es queda les de `data_inici` MÉS IMMINENT, no les primeres que arribin, i pel
// mateix criteri amb què tradueixLot() gasta el pressupost.

// La data amb què s'ordena una fila sense `data_inici` utilitzable. No és cap
// data: és un valor que compara més gran que qualsevol AAAA-MM-DD de debò, per
// deixar aquestes files al final quan el criteri d'ordre és la imminència.
var DATA_AL_FINAL = '9999-99-99';


// --- Constants: la traducció a la ingestió (pas 7 bis) ----------------------

// EL MODEL D'AQUEST CAMÍ ÉS SEU I NO ES MOU AMB EL DEL WORKER, i per això la
// constant porta sufix. Són dues feines diferents: el Worker treu disset camps
// d'un correu que ningú no tornarà a enviar, aquí es reescriuen tres camps
// d'una fila que, si surt malament, torna la setmana que ve. Provar un model
// nou aquí no ha de tocar el camí de correu, que funciona.
//
// És Claude Haiku 5.5, pagat amb el crèdit mensual de l'organització a
// Anthropic. El perquè i el compte del cost són a NOTES.md.
//
// Haiku, i no cap altre model de Claude: és el barat, i el següent costa vint
// vegades més i en el pitjor mes ja no cap en el crèdit (NOTES.md). Un 404 amb
// el nom del model a dins és cicle de vida normal d'Anthropic: mira quin Haiku
// hi ha vigent i canvia la constant (§7 de CLAUDE.md).
var CLAUDE_MODEL_TRADUCCIO = 'claude-haiku-5-5';

// Els valors que pot dir el model al veredicte editorial (D-22), i les regles
// de docs/CRITERI-EDITORIAL.md que hi pot citar. `exclusio` vol dir una de les
// exclusions amb nom del document (tast, guia de pagament, escape game…).
var VEREDICTES = ['entra', 'dubte', 'fora'];
var REGLES_DEL_VEREDICTE = ['R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'exclusio', 'cap'];

// L'objecte que ha de tornar el model: les tres claus de la traducció, les
// dues del veredicte (D-22) i les tres que omplen buits (D-40), totes cadenes,
// cap més. L'API el fa complir
// (`output_config.format`). Si el prompt canvia de claus, aquest esquema
// canvia amb ell.
var ESQUEMA_TRADUCCIO = {
  type: 'object',
  properties: {
    titol: { type: 'string' },
    descripcio_ca: { type: 'string' },
    descripcio_fr: { type: 'string' },
    veredicte: { type: 'string', enum: VEREDICTES },
    regla: { type: 'string', enum: REGLES_DEL_VEREDICTE },
    organitzador: { type: 'string' },
    lloc: { type: 'string' },
    categoria: { type: 'string', enum: segura.CATEGORIA_VALUES.concat(['']) }
  },
  required: ['titol', 'descripcio_ca', 'descripcio_fr', 'veredicte', 'regla',
    'organitzador', 'lloc', 'categoria'],
  additionalProperties: false
};

// El criteri editorial que el model llegeix sencer a cada passada (D-22). Una
// sola font: el document del curador, mai una còpia dins del prompt.
var RUTA_CRITERI_EDITORIAL = path.join(__dirname, '..', 'docs', 'CRITERI-EDITORIAL.md');

// El començament de la frase que el sistema posa a `nota_curador` amb el
// veredicte del model. La compon el sistema: el model no hi escriu mai res.
var PREFIX_VEREDICTE = 'Veredicte del model: ';

// EL PRESSUPOST DE CRIDES D'UNA PASSADA: 300, i ara és un sostre de despesa.
//
// Claude no té cap límit diari; el que s'acaba és el crèdit del mes.
// Les 300 crides d'una passada, totes en el pitjor cas —el text més llarg i la
// resposta tallada a CLAUDE_MAX_TOKENS—, són uns 1,42 $, i un mes de cinc
// dimarts uns 7,12 $ (l'estimació és a NOTES.md, refeta amb el pensament).
//
// NO ÉS EL LÍMIT DE FILES. Vegeu el §«El límit de mà» de dalt: són dos
// conceptes. Si es puja, cal tornar a fer el compte del cost contra el crèdit.
var PRESSUPOST_CRIDES_CLAUDE = 300;

// Els intents que té una fila: un, i un reintent. Prou per a un tall de xarxa i
// per a una resposta mal formada; el que peti dues vegades no s'escriu (D-10) i
// la passada continua.
var INTENTS_PER_FILA = 2;

// El temps mínim entre l'INICI d'una crida i l'inici de la següent: 4,5 s, tot i
// que Claude en dona molts més: una organització nova a Anthropic pot començar
// en un nivell amb límits per sota dels publicats, i un 429 atura la passada.
// Amb 4,5 s no se'n fan mai més de tretze per minut.
//
// La crida mateixa ja triga entre 7 i 10 s, o sigui que gairebé mai no s'espera
// res. Fins al 26 de desembre de 2026 la pausa s'hi sumava, i una passada plena
// durava entre 59 i 74 minuts; sense, el compte en dona entre 37 i 52.
var PAUSA_ENTRE_CRIDES_MS = 4500;

// El temps que té la traducció, en mil·lisegons: 65 minuts. El workflow mata el
// run als 90 (`timeout-minutes`), i l'escriptura és l'últim pas: un run mort a
// mig traduir no escriu RES i s'ha de tornar a pagar. Passat aquest temps no es
// comença cap fila més, s'escriu el que hi ha i la resta torna la setmana
// següent, igual que amb el pressupost exhaurit. Els 25 minuts que queden són
// per a l'última fila, la lectura dels cartells (8 minuts com a molt), les
// frases dels textos curts (2), els reintents de GitHub i el pas dels webs de les
// entitats (10). Si es canvia, s'ha de mirar el `timeout-minutes` del `.yml`.
var TEMPS_MAXIM_PAS_TRADUCCIO_MS = 65 * 60 * 1000;

// Fins on s'ensenya el motiu d'una crida fallida al registre del run. Els
// missatges d'error de l'API porten el cos sencer de la resposta a dins; el
// que cal per saber què passa són les primeres línies. Es retalla per caràcters, no per paraules: aquí no hi ha res a
// llegir bonic, hi ha un codi d'error a trobar.
var MAX_MOTIU_FALLADA = 300;

// L'avís que la traducció enganxa darrere del tag [ADT66 id: …]. N'hi ha un
// de sol des de D-10: a la cua només hi arriben files traduïdes.
var AVIS_TRADUIT =
  'Títol i descripcions escrits per un model a partir del text francès de l\'ADT66. Comprova\'ls abans de publicar.';


// --- Constants: el prompt de traducció --------------------------------------
// Aquest text NO és el prompt d'extracció de prompts/extract-event.txt i no
// n'ha de ser cap còpia: aquell treu disset camps d'un correu, aquest reescriu
// tres camps d'una fila que ja té tota la resta decidida. Són dues feines i dos
// prompts.
//
// L'ORDRE DELS BLOCS ÉS UNA DECISIÓ, no l'ordre en què es van escriure. Els
// que hi són, i per què són on són:
//
//   - LA TRADUCCIÓ SÓN TRES CLAUS. Dates i hores ja les ha decidit el mapeig.
//     El lloc, la categoria i l'organitzador tenen bloc propi, al final (D-40):
//     el model diu què n'hi ha al text, i completa-del-text.js decideix si
//     s'escriu.
//   - EL TO VA CURT I VA AVIAT, just després del bloc de llengua. El model
//     anterior no en necessitava cap; el 3.1 hi torna sol («Vine a conèixer…»,
//     «descobreix…»), i és un vici que es corregeix amb dues línies i dos
//     exemples, no amb un paràgraf.
//   - EL MUNICIPI TÉ BLOC PROPI des del 5 de setembre de 2026, i abans era un
//     pic dins del bloc dels noms propis. El canvi de model el va convertir de
//     dada en instrucció: la fila de Tuïr va sortir amb el títol «Fòrum de les
//     associacions de Tuïr» i la de Sureda amb «les entitats locals de Sureda»
//     dins d'una descripció que sortia d'un text de font on Sureda no surt
//     enlloc. El bloc diu ara les DUES cares —quina forma s'escriu si el poble
//     surt al text, i que no s'hi posa si no hi surt— i porta els dos casos com
//     a exemples negatius literals. La comarca hi va al costat, i la categoria
//     continua sense passar-hi.
//   - ELS NOMS PROPIS TENEN BLOC PROPI, i va penúltim. El forat original és
//     mesurat: en una fila real del camí de correu, «punt de trobada a La
//     Menera» va sortir en francès com a «rendez-vous à Le Tech» —un altre
//     poble. La FRONTERA del que és nom propi hi és des del 5 de setembre de
//     2026, quan el model va copiar «Forum des Associations Thuir» sencer dins
//     d'una frase catalana: una descripció genèrica en francès amb majúscules
//     no és cap nom batejat, i es tradueix.
//   - LA REGLA DE NO INVENTAR VA L'ÚLTIMA, que és la posició que els models
//     retenen millor, i porta títol propi. Els forats són dos i són diferents:
//     8 de les 712 ofertes d'una passada sencera no porten cap
//     `DETAILDESCRIPTIF` —cap matèria—, i les que en porten poca conviden a
//     parafrasejar el títol, que és el que va passar amb la fila de Sureda. Per
//     això la regla diu ara, en primer lloc, que el títol NO és matèria.
//
// La fitxa s'enganxa darrere de la línia `FITXA:`, com el prompt d'extracció
// fa amb `CORREU:`. El criteri editorial (D-22) va AL DAVANT de tot, entre
// `CRITERI:` i `FI DEL CRITERI`: és un document llarg, i les instruccions que
// el fan servir van després. Vegeu construeixMissatge().
var PROMPT_TRADUCCIO = [
  'Ets el redactor en català de l\'agenda cultural «Què fas?» de la Catalunya Nord.',
  'Reps la fitxa d\'un acte tal com arriba del flux de l\'agència de turisme dels Pirineus Orientals: el títol en francès i sovint tot en majúscules, i un text descriptiu en francès, cru, que pot portar preus, horaris, adreces i línies enganxades. La teva feina és escriure el títol i la descripció en català, i després la versió francesa d\'aquesta descripció catalana. Res més.',
  '',
  'FORMAT DE RESPOSTA — REGLES ABSOLUTES',
  '1. Respon NOMÉS amb un objecte JSON vàlid. Cap text abans ni després. Cap explicació. Cap bloc de codi markdown.',
  '2. L\'objecte conté exactament aquestes 8 claus, totes presents sempre, en aquest ordre: titol, descripcio_ca, descripcio_fr, veredicte, regla, organitzador, lloc, categoria.',
  '3. Tots els valors són cadenes de text. Cap altra clau, mai.',
  '4. No et demano cap altre camp. La data i l\'hora ja són decidides: no les toquis ni les esmentis. El MUNICIPI i la COMARCA te\'ls dono només com a context, i el bloc «EL MUNICIPI ÉS CONTEXT, NO MATÈRIA» diu exactament per a què serveixen i per a què no. La CATEGORIA, el LLOC, l\'ORGANITZADOR i IMATGE (si la fitxa porta imatge) són context per al veredicte i per a les tres últimes claus: no els posis a la traducció.',
  '',
  'ELS TRES CAMPS',
  '- titol: el títol de l\'acte en català, en caixa normal —majúscula inicial i prou, mai tot en majúscules. Sense preus, sense hores, sense dates i sense el nom del poble. Amb els noms propis, fes el que digui la regla de sota: n\'hi ha molts, als títols d\'aquest flux.',
  '- descripcio_ca: de 2 a 4 frases en català natural i correcte. Digues de què va l\'acte, per a qui és i què s\'hi farà, amb la informació del text original: ni res més, ni res menys. Traduir no és resumir. Redacta-la directament en català; no facis una traducció literal del francès. No hi posis preus, ni horaris, ni dates, ni adreces, ni telèfons, ni webs: o tenen el seu camp o no van enlloc.',
  '- descripcio_fr: traducció francesa fidel de la descripcio_ca que acabes d\'escriure —de la teva, no del text original—, també de 2 a 4 frases. La mateixa informació, ni més ni menys, i els mateixos noms propis lletra per lletra: passar del català al francès no és cap ocasió de canviar-ne cap.',
  '',
  'EL CATALÀ HA DE SER CATALÀ',
  '- Cap paraula ni cap expressió francesa sense traduir dins d\'una frase catalana. Que soni bé no la fa bona: «saveurs del terroir» és un error, i s\'escriu «sabors de la terra».',
  '- Els gentilicis i els adjectius han de ser formes catalanes de debò, no calcs del francès: «banyulencques» no existeix, la forma és «banyulenques».',
  '',
  'EL TO ÉS INFORMATIU, MAI PUBLICITARI',
  'Escrius per a una agenda, no per a un cartell: explica què passa, no convidis ningú a venir-hi. Cap exclamació, i cap imperatiu dirigit al lector.',
  '- EXEMPLES DEL QUE NO HAS DE FER: «Vine a conèixer les associacions banyulenques» i «descobreix les activitats que proposen per al nou curs». S\'escriuen «L\'acte permet conèixer les associacions banyulenques» i «s\'hi presenten les activitats que proposen per al nou curs».',
  '',
  'EL MUNICIPI ÉS CONTEXT, NO MATÈRIA',
  'La fitxa comença amb un camp MUNICIPI que porta la forma bona del nom del poble, ja resolta. Te\'l dono per una sola cosa: perquè escriguis bé el topònim SI el text original ja el diu. No és informació que hagis d\'afegir enlloc —ja té el seu camp a la fitxa, i qui la llegeixi el veurà igualment.',
  '- SI EL TEXT ORIGINAL ESMENTA EL POBLE, ES MANTÉ, i EL CAMP MUNICIPI MANA SOBRE LA FORMA —no sobre si hi surt o no. Escriu-lo EXACTAMENT com te\'l dono a MUNICIPI i mai com surt al text: si MUNICIPI diu «Tuïr» i el text diu «Thuir», tu escrius «Tuïr». El camp serveix per triar-ne la forma, mai per justificar que te\'l saltis: treure de la descripció un poble que la font diu és perdre informació. EXEMPLE DEL QUE SÍ QUE HAS DE FER: amb MUNICIPI «Santa Maria la Mar» i el text «le marché du front de mer de Sainte Marie la Mer vous accueille chaque samedi matin», s\'escriu «el mercat del front de mar de Santa Maria la Mar obre cada dissabte al matí», i NO «el mercat del front marítim», que perd el poble. Si MUNICIPI arriba buit, copia la forma del text i no te\'n inventis cap.',
  '- SI EL TEXT ORIGINAL NO ESMENTA EL POBLE, LA DESCRIPCIÓ CATALANA TAMPOC NO L\'HA D\'ESMENTAR. Afegir-l\'hi és inventar. EXEMPLE DEL QUE NO HAS DE FER: amb MUNICIPI «Sureda» i un text que no diu Sureda enlloc, escriure «permet descobrir les entitats locals de Sureda».',
  '- AL TÍTOL EL MUNICIPI NO HI SURT MAI, ni en forma catalana ni en cap altra, i tant se val si el títol francès que reps el porta: se\'n treu. EXEMPLE DEL QUE NO HAS DE FER: amb MUNICIPI «Tuïr», el títol «Fòrum de les associacions de Tuïr». El títol bo és «Fòrum de les associacions».',
  '',
  'ELS NOMS PROPIS NO ES TRADUEIXEN MAI — REGLA DURA',
  'Un nom propi es COPIA. No es tradueix, no s\'adapta i no se\'n busca cap equivalència en l\'altra llengua. Val per als tres camps alhora, i molt especialment DINS de les frases de la descripció, que és on és fàcil que se t\'escapi.',
  '- ELS TOPÒNIMS que no siguin el de MUNICIPI —masos, serres, rius, barris, i qualsevol altre poble—: copia\'ls tal com surten al text que reps. Si el text els porta en català, en català es queden; si els porta en francès, en francès. Mai no canviïs un nom de lloc per un altre.',
  '- EXEMPLE DEL QUE NO HAS DE FER, MAI: «La Menera» NO és «Le Tech». Són dos pobles diferents, i canviar-ne un per l\'altre trasllada l\'acte a un altre poble. Que un topònim s\'assembli a una paraula corrent no el fa traduïble.',
  '- ÉS NOM PROPI, I ES COPIA, el que identifica una entitat concreta i té nom batejat: els noms d\'esdeveniment i de festival, els noms de grup, de companyia i d\'artista, els noms de sala i d\'equipament, els noms d\'associació i d\'entitat, i els títols d\'obra —llibres, pel·lícules, espectacles, exposicions. Encara que semblin descriptius: «Ripailles Sonores» es queda «Ripailles Sonores», i «Festival Lyrique des Pays Catalans» també.',
  '- NO ÉS NOM PROPI una descripció genèrica en francès, encara que porti majúscules: «Forum des Associations», «Marché Hebdomadaire», «Exposition». Aquestes diuen QUÈ és l\'acte, no COM es diu l\'acte, i per tant es TRADUEIXEN.',
  '- EXEMPLE DEL QUE NO HAS DE FER: escriure «El Fòrum des Associations Thuir és una oportunitat per descobrir el teixit associatiu» dins d\'una frase catalana. Allà «Forum des Associations» és genèric i el poble ja és el de MUNICIPI: s\'escriu «El fòrum de les associacions permet conèixer el teixit associatiu de la localitat».',
  '- EN CAS DE DUBTE ENTRE LES DUES, TRADUEIX. Un títol genèric traduït per error encara es recupera; un nom propi traduït, menys; però un tros de francès sense traduir dins d\'una frase catalana és el pitjor dels tres.',
  '- AL TÍTOL, la tria és aquesta i només aquesta. Si el títol de l\'acte és un nom propi, deixa\'l com és i normalitza\'n només la caixa. Si el títol és una frase descriptiva —diu què s\'hi farà, no com es diu l\'acte—, aleshores sí que el tradueixes al català.',
  '- Un nom propi copiat dins d\'una frase catalana no s\'ha de marcar de cap manera: ni cursiva, ni cometes, ni cap aclariment al costat.',
  '',
  'QUAN NO HI HA PROU MATÈRIA — LA REGLA MÉS IMPORTANT',
  'LA DESCRIPCIÓ CATALANA S\'ESCRIU NOMÉS A PARTIR DEL CAMP TEXT. EL TÍTOL NO ÉS MATÈRIA: parafrasejar-lo, allargar-lo o explicar-lo no és descriure l\'acte, és inventar-se\'l amb altres paraules.',
  'No inventis mai res. No completis amb el que sol passar als actes d\'aquesta mena, ni amb el que sàpigues del poble, de l\'entitat o del festival. Si el TEXT no dona prou matèria per escriure dues frases honestes, torna descripcio_ca i descripcio_fr com a cadenes buides. Val més una fitxa sense descripció que una descripció deduïda: la fitxa la revisarà una persona, i un camp buit es veu de seguida mentre que una invenció ben escrita no.',
  '- EXEMPLE DEL QUE NO HAS DE FER: TÍTOL «FORUM DES ASSOCIATIONS ET ACCUEIL DES NOUVEAUX ARRIVANTS», TEXT «Repli au gymnase en cas de mauvais temps». Aquest text diu una sola cosa —que si fa mal temps es fa al gimnàs— i res més: no diu qui hi ha, ni què s\'hi fa, ni per a qui és. Escriure-hi «Aquest esdeveniment permet descobrir les entitats locals i dona la benvinguda a les persones nouvingudes» és parafrasejar el títol, i està PROHIBIT. La resposta bona té descripcio_ca i descripcio_fr totes dues buides.',
  'SI EL CAMP TEXT ARRIBA BUIT, no hi ha matèria de cap mena: torna descripcio_ca i descripcio_fr totes dues com a cadenes buides i limita\'t a escriure el titol. Un títol sol no és informació sobre l\'acte, i escriure-hi dues frases al damunt seria inventar-les.',
  'Si el títol tampoc no es pot escriure —no n\'hi ha cap, o és il·legible—, torna també titol com a cadena buida.',
  '',
  'EL VEREDICTE EDITORIAL',
  'Després de la traducció, digues si l\'acte entra a l\'agenda segons el criteri editorial que trobaràs entre les línies CRITERI: i FI DEL CRITERI. Llegeix-lo sencer: les regles, els casos i les exclusions amb nom.',
  '- veredicte: «entra» si el criteri el fa entrar; «fora» si el criteri l\'exclou; «dubte» NOMÉS quan el mateix criteri diu que decideix el curador (un acte de discurs en francès sense lligam amb el país, R2; un mercat en un domini vinícola). La manca de dades no és un dubte: decideix amb el que diu la fitxa.',
  '- regla: la regla del criteri que més pesa en la decisió (R2, R3, R4, R5, R6 o R7); «exclusio» si és una de les exclusions amb nom del document; «cap» si no n\'hi ha cap de concreta.',
  '- TRIA «entra» O «fora» SEMPRE QUE PUGUIS. Un «dubte» no ajuda el curador. El veredicte no aparta cap fila: un «fora» equivocat el veurà igualment una persona.',
  '- El veredicte no canvia res de la traducció: titol, descripcio_ca i descripcio_fr s\'escriuen igual sigui quin sigui.',
  '',
  'ORGANITZADOR, LLOC I CATEGORIA',
  'Aquestes tres claus surten del que diuen TÍTOL i TEXT, encara que la fitxa ja porti un valor. Una cadena buida és una bona resposta: no dedueixis res.',
  '- organitzador: l\'entitat que el text diu que organitza o proposa l\'acte: una associació, un club, un comitè, un ajuntament, un museu, una mediateca. Copia\'n només el nom, lletra per lletra com surt al text, sense traduir-lo. No és l\'organitzador qui hi actua, qui hi col·labora, qui el patrocina ni l\'ajuntament que hi convida a un aperitiu. MAI el nom d\'una persona. Si el text no ho diu, cadena buida.',
  '- lloc: el nom del local o de l\'espai on es fa («salle des fêtes», «boulodrome», «médiathèque»), copiat lletra per lletra del text. Mai el poble sol, ni una adreça, ni el lloc de repli si plou. Si el text no ho diu, cadena buida.',
  '- categoria: la que diu QUÈ s\'hi fa, una d\'aquestes, escrita exactament així: ' + segura.CATEGORIA_VALUES.join(' · ') + '. Un concert és Música encara que sigui en un teatre o de Cap d\'Any; les sardanes i els balls són Dansa i ball; una rifla, una donació de sang o un sopar d\'una entitat, Vida associativa. Si no n\'hi ha cap que hi vagi bé, cadena buida.',
  '',
  'EXEMPLE DE RESPOSTA (només per il·lustrar el format; no copiïs aquestes dades)',
  '{"titol":"Festa de la carbassa","descripcio_ca":"El comitè de festes organitza una diada al voltant de la carbassa a la plaça del poble. Hi haurà parades de productors, tallers de cuina i jocs per a la mainada. L\'activitat s\'adreça a tothom.","descripcio_fr":"Le comité des fêtes organise une journée autour de la courge sur la place du village. Il y aura des stands de producteurs, des ateliers de cuisine et des jeux pour les enfants. L\'activité s\'adresse à tous.","veredicte":"entra","regla":"R6","organitzador":"Comité des fêtes","lloc":"","categoria":"Patrimoni i tradicions"}',
  '',
  'FITXA:',
].join('\n');


// --- La funció --------------------------------------------------------------

// ------------------------------------------------------------
// Fa una passada sencera. `opcions` és { enSec, token, clauClaude, repositori,
// avui, limit, pressupost, pausaMs, tempsMs, minimOfertes, cridaClaude }:
//
//   enSec        a cert ho fa tot menys escriure, i tampoc no crida Claude
//   token        el GITHUB_TOKEN; sense ell els fitxers es llegeixen del disc
//   clauClaude   la ANTHROPIC_API_KEY; sense ella no es tradueix
//   avui         AAAA-MM-DD, per fixar la data a les proves
//   limit        talla les candidates (0, per omissió, no en talla cap)
//   pressupost   les crides a Claude de la passada (per omissió,
//                PRESSUPOST_CRIDES_CLAUDE)
//   pausaMs      la pausa entre crides (per omissió, PAUSA_ENTRE_CRIDES_MS; 0
//                la treu, i és com les proves corren de seguida)
//   tempsMs      el temps que té la traducció (per omissió,
//                TEMPS_MAXIM_PAS_TRADUCCIO_MS)
//   minimOfertes les ofertes que ha de portar el flux, com a mínim (per
//                omissió, MINIM_OFERTES_FLUX)
//   ambClaude    a cert, en sec TAMBÉ tradueix de debò. És per jutjar el
//                prompt: crides reals, cap escriptura
//   cridaClaude  la crida injectada, per provar el pas 7 bis sencer sense clau
//                i sense xarxa. Se la crida amb (fila) i ha de tornar una
//                promesa de { titol, descripcio_ca, descripcio_fr }
//   cridaCartell la lectura d'un cartell injectada, igual que l'anterior. Amb
//                `cridaClaude` injectada i aquesta no, no es llegeix cap cartell
//   cridaFrase   la frase d'un acte de text curt, injectada igual (D-42)
//
// Torna l'informe sencer, que és el que s'ensenya al registre del run:
//
//   ofertes      quantes n'ha donat el flux
//   visitesDescartades  les visites comentades tretes per R4, amb el títol
//   visitesRescatades   [{ titol, motiu }, ...] les que s'han quedat, i per què
//   fusionades   quantes ofertes del lot eren duplicats d'una altra del lot
//   recompte     { ja_publicat, ja_a_la_cua, ja_rebutjat, nova, total }
//   descartats   [{ motiu, quantes }, ...]  el que ha tret el filtre previ
//   exclosesPerCriteri  [{ nom, id, titol }, ...] les ofertes del flux que una
//                exclusió editorial ha deixat fora, abans de tota classificació
//   candidates   quantes files han passat TOTS els filtres i tota la
//                deduplicació, abans del límit i del pressupost
//   limit        el límit que s'ha aplicat (0 vol dir cap)
//   retalladesPerLimit  quantes candidates s'han quedat fora només pel límit.
//                Es compta a part de `descartats` a posta: són dos motius que
//                no s'han de barrejar mai —el filtre diu «aquest acte no hi
//                entra», el límit diu «aquest acte hi entrarà a la propera
//                passada»
//   traducio     l'informe del pas 7 bis (vegeu tradueixLot())
//   cartells     l'informe de la lectura dels cartells (llegeixCartells())
//   curtes       l'informe dels textos curts (recuperaTextosCurts())
//   avisos       { possibles, frenat }: els avisos de publicats trobats (D-17)
//                i si el fre ha saltat. Si no ha saltat, són també a `noves`
//   noves        les files que s'escriuen (o s'escriurien, en sec). No és el
//                mateix que `candidates`: el pressupost de crides n'hi pot
//                haver deixat fora
//   podadesRebutjades  les files `rebutjat` caducades que s'han tret de la cua
//   podadesPendents    les files `pendent` caducades que s'han tret de la cua
//   podadesPublicades  les files `publicat` caducades que s'han tret de la cua
//   escrit       cert si s'ha escrit de debò a pendents.json
//   reintents    quants cops ha calgut reintentar l'escriptura
//                (0 = ha entrat de primera)
//
// Llança, sense haver escrit res, si el flux porta menys ofertes que
// `minimOfertes`, o si la majoria arriben sense títol o sense data.
// ------------------------------------------------------------
async function sincronitzaProgramada(opcions) {
  var config = configuracio(opcions);

  // 1. El flux sencer. Sense marca de temps: no hi ha on desar-la (§3 de
  //    CLAUDE.md: cap base de dades) i no cal, perquè la capa 1 de la
  //    deduplicació ja reconeix per identificador tot el que ja tenim.
  var resposta = await adt66.sincronitzaADT66('');
  if (resposta.ofertes.length < config.minimOfertes) {
    throw new Error('el flux de l\'ADT66 només porta ' + resposta.ofertes.length +
      ' ofertes, i n\'hi ha d\'haver ' + config.minimOfertes +
      ' com a mínim. No s\'ha escrit res: torna-ho a provar demà, i si continua igual, el flux ha canviat.');
  }

  // 2. El mapeig. Ha d'anar davant de la classificació: és qui escriu el tag.
  var mapejades = mapejaOfertes(resposta.ofertes);
  if (quantesLlegibles(mapejades) * 2 < mapejades.length) {
    throw new Error('més de la meitat de les ofertes de l\'ADT66 arriben sense títol o sense data: ' +
      'el flux ha canviat el nom d\'algun camp. No s\'ha escrit res.');
  }

  // 3. El criteri editorial automàtic: la visita comentada (R4) i la llista
  //    d'exclusions, en un sol veredicte (eines/exclusions-editorials.js). Va
  //    aquí, just darrere del mapeig, perquè és l'ÚNIC lloc del camí on encara
  //    es té l'oferta crua: la fusió del pas següent construeix una fila nova i
  //    deixa caure l'oferta. I va abans de tota classificació: una oferta
  //    descartada o exclosa no és ni «nova» ni «ja rebutjada», no es compta
  //    enlloc més i no entra mai a la cua ni gasta cap crida a Claude.
  var criteri = exclusions.aplicaCriteriAutomatic(mapejades);

  // 4. La deduplicació dins del mateix lot, abans de comparar-lo amb res.
  var intern = dedupDinsDelLot(criteri.passen);
  var entrants = intern.lot;

  // 5. La classificació contra els dos fitxers.
  var cua = await llegeixFitxer(FITXER_PENDENTS, config);
  var publicats = await llegeixFitxer(FITXER_EVENTS, config);
  var classificat = contraFitxers.classificaContraFitxers(
    entrants, cua.dades, publicats.dades, FONT_ADT66
  );
  var novesDelFlux = nomesLesNoves(entrants, classificat.classificacions);

  // 5 bis. Els avisos de publicats (D-17): l'ADT66 diu una altra cosa d'un
  //        acte que dura i ja és al web, o l'ha retirat. Mira TOTES les
  //        ofertes mapejades, abans de cap criteri: una oferta exclosa no ha
  //        estat retirada. No crida Claude i no escriu events.json; si en surten
  //        massa, el fre no n'encua cap (eines/avisos-de-publicats.js).
  var avisat = avisos.avisosDePublicats(filesDeCandidats(mapejades), cua.dades,
    publicats.dades, config.avui);

  // 6. El filtre previ: finestra de dates i llista negra.
  var filtrat = filtre.filtraCandidats(novesDelFlux, config.avui);
  var candidates = filesDeCandidats(filtrat.passen);

  // 7. El límit temporal de la primera execució, i és l'ÚLTIM pas abans
  //    d'escriure: tot el que arriba aquí ja ha passat tots els filtres i
  //    tota la deduplicació, o sigui que el que es retalla són files bones
  //    que tornaran a entrar a la propera passada.
  var limitat = aplicaLimit(candidates, config.limit);

  // 7 bis. La traducció, la primera crida a un model de tot el camí. Va aquí
  //        i no més amunt: la capa 2 de la deduplicació compara títols i el lot
  //        hi ha d'arribar en francès, que és el que declara FONT_ADT66. El
  //        §«La traducció a la ingestió» de dalt del fitxer hi té el perquè i
  //        els tres casos —pressupost exhaurit, quota exhaurida i crida
  //        fallida— separats.
  var traduit = await tradueixLot(limitat.files, config);
  // 7 bis 2. El cartell de cada fila traduïda, que omple buits i avisa de
  //        desacords (D-41). Si falla, la fila entra igual.
  //        Les de text curt hi van al darrere: el cartell pot dir que són d'una
  //        associació.
  var filesCurtes = traduit.curtes.map(function (curta) { return curta.fila; });
  var llegit = await cartells.llegeixCartells(traduit.files.concat(filesCurtes), {
    crida: config.cridaCartell,
    pausaMs: config.pausaMsDonada
  });
  // 7 bis 3. Les de text massa curt que són en català, d'una tradició o d'una
  //        associació entren amb una frase. Les altres es perden, com sempre.
  var recuperat = await textosCurts.recuperaTextosCurts(traduit.curtes, {
    crida: config.cridaFrase,
    pausaMs: config.pausaMsDonada
  });
  var encuades = traduit.files.concat(recuperat.files);
  // 7 ter. El telèfon o el correu de qui ho organitza, quan es pot publicar.
  //        Darrere de la traducció a posta: el model no l'ha de tocar.
  afegeixEntradaGratuita(encuades, mapejades);
  afegeixContactes(encuades, mapejades);
  var noves = encuades.concat(avisat.files);

  // 8. La poda i l'escriptura, que són una sola operació sobre el fitxer.
  var podat = podaCaducades(cua.dades, config.avui);
  var quantesPodades = podat.rebutjades.length + podat.pendents.length +
    podat.publicades.length;
  var escrit = false;
  var reintents = 0;

  if (!config.enSec && (noves.length > 0 || quantesPodades > 0)) {
    reintents = await escriuCua(noves, podat.rebutjades.length, podat.pendents.length,
      podat.publicades.length, config);
    escrit = true;
  }

  return {
    ofertes: resposta.ofertes.length,
    visitesDescartades: criteri.visitesDescartades,
    visitesRescatades: criteri.visitesRescatades,
    fusionades: intern.fusionades,
    recompte: classificat.recompte,
    descartats: motiusDeDescart(filtrat.descartats),
    exclosesPerCriteri: criteri.excloses,
    candidates: candidates.length,
    limit: config.limit,
    retalladesPerLimit: limitat.retallades,
    traducio: traduit.informe,
    cartells: llegit,
    curtes: recuperat.informe,
    avisos: { possibles: avisat.possibles, frenat: avisat.frenat },
    noves: noves,
    podadesRebutjades: podat.rebutjades,
    podadesPendents: podat.pendents,
    podadesPublicades: podat.publicades,
    escrit: escrit,
    reintents: reintents
  };
}


// --- Les peces: el mapeig ---------------------------------------------------

// ------------------------------------------------------------
// Passa cada oferta del flux per mapejaOfertaADT66() i en torna els candidats
// en la forma que volen les peces següents: { fila, font, oferta }. Les
// metadadades del mapeig es deixen caure a posta —no tenen encara cap lloc al
// sistema (vegeu el bàner de eines/mapeja-adt66.js) i cap camp d'aquestes no
// va mai a la cua.
// ------------------------------------------------------------
function mapejaOfertes(ofertes) {
  var llista = Array.isArray(ofertes) ? ofertes : [];
  var entrants = [];

  for (var i = 0; i < llista.length; i++) {
    var mapejada = mapeig.mapejaOfertaADT66(llista[i]);
    // `oferta` viatja només fins a aplicaCriteriAutomatic(), que és l'única peça
    // que ha de mirar camps del flux. De la fusió endavant ja no hi és.
    entrants.push({ fila: mapejada.fila, font: FONT_ADT66, oferta: llista[i] });
  }

  return entrants;
}

// ------------------------------------------------------------
// Quantes ofertes porten títol i alguna data escrita. En un flux bo són totes;
// si n'hi ha poques, els camps ja no es diuen com abans. Es miren les dates del
// flux i no la `data_inici` de la fila, que és buida quan una sèrie ja ha
// passat: a l'hivern això pot ser mig flux, i no és cap avaria.
// ------------------------------------------------------------
function quantesLlegibles(mapejades) {
  var quantes = 0;
  for (var i = 0; i < mapejades.length; i++) {
    if (mapejades[i].fila.titol !== '' && adt66.datesDeLoferta(mapejades[i].oferta).length > 0) {
      quantes++;
    }
  }
  return quantes;
}


// --- Les peces: la deduplicació dins del lot --------------------------------

// ------------------------------------------------------------
// Fusiona entre elles les ofertes del lot que són el mateix acte. Cada oferta
// es compara amb les que ja s'han conservat; la primera que doni
// 'mateix-esdeveniment' se l'absorbeix i la fusionada la substitueix al lloc
// que ja ocupava, de manera que l'ordre d'arribada del lot no canvia.
//
// NOMÉS fusiona amb 'mateix-esdeveniment'. Un veredicte 'dubtos' NO fusiona i
// les dues files es queden: és el mateix biaix del §4 ter de CLAUDE.md —un
// duplicat que arriba a la cua es veu al costat del seu bessó i el curador el
// resol en un clic; un acte que desapareix no el veu mai ningú.
//
// La fusió la fa comparaEsdeveniments() sencera, amb la seva jerarquia de
// fonts i la seva precedència d'estats; aquí no s'hi decideix res. Com que les
// dues files vénen del mateix flux tenen el mateix rang de font, i el que
// mana és el que ja diu aquella peça.
//
// Torna { lot, fusionades }: el lot ja net i quantes ofertes s'han absorbit.
// ------------------------------------------------------------
function dedupDinsDelLot(entrants) {
  var llista = Array.isArray(entrants) ? entrants : [];
  var conservats = [];
  var fusionades = 0;

  for (var i = 0; i < llista.length; i++) {
    var nou = llista[i];
    var absorbit = false;

    for (var j = 0; j < conservats.length; j++) {
      var veredicte = dedup.comparaEsdeveniments(conservats[j], nou);

      if (veredicte.decisio === 'mateix-esdeveniment') {
        conservats[j] = { fila: veredicte.fila, font: FONT_ADT66 };
        fusionades++;
        absorbit = true;
        break;
      }
    }

    if (!absorbit) {
      conservats.push(nou);
    }
  }

  return { lot: conservats, fusionades: fusionades };
}


// --- Les peces: la tria de les noves ----------------------------------------

// ------------------------------------------------------------
// Es queda només els candidats que la classificació ha dit 'nova', i hi
// enganxa el registre que vol el filtre previ. Els dos recorreguts van a la
// una: classificaContraFitxers() torna una classificació per oferta entrant i
// EN EL MATEIX ORDRE, i és d'això que depèn aquesta funció.
// ------------------------------------------------------------
function nomesLesNoves(entrants, classificacions) {
  var noves = [];

  for (var i = 0; i < entrants.length; i++) {
    if (classificacions[i].classificacio === 'nova') {
      noves.push({
        fila: entrants[i].fila,
        font: entrants[i].font,
        registre: registreDeFila(entrants[i].fila)
      });
    }
  }

  return noves;
}

// ------------------------------------------------------------
// La fila de producció vista com un registre de l'esquema de recerca, que és
// l'únic que sap llegir filtraCandidats(). No és cap conversió de dades: són
// els camps que aquell filtre mira, i prou —les dates per a la finestra, el
// títol i l'organitzador per a la llista negra, i el títol i la descripció
// francesa per a la matèria mínima (D-10).
//
// `nom_altra_llengua` es queda buit perquè la fila del flux només porta el
// títol en francès; la banda catalana l'omple el curador.
// ------------------------------------------------------------
function registreDeFila(fila) {
  return {
    nom_original: fila.titol,
    nom_altra_llengua: '',
    organitzador: fila.associacio,
    data_inici: fila.data_inici,
    data_fi: fila.data_fi,
    descripcio: fila.descripcio_fr
  };
}

// ------------------------------------------------------------
// Les files nues dels candidats que han passat el filtre. filtraCandidats()
// torna els candidats tal com els hi hem donat, embolcall inclòs; a la cua
// només hi va la fila.
// ------------------------------------------------------------
function filesDeCandidats(candidats) {
  var files = [];

  for (var i = 0; i < candidats.length; i++) {
    files.push(candidats[i].fila);
  }

  return files;
}

// ------------------------------------------------------------
// El recompte de motius de descart, per ensenyar-lo al registre sense abocar-hi
// mil línies. Torna [{ motiu, quantes }, ...], de més a menys.
// ------------------------------------------------------------
function motiusDeDescart(descartats) {
  var comptes = {};

  for (var i = 0; i < descartats.length; i++) {
    var motiu = descartats[i].motiu;
    comptes[motiu] = (comptes[motiu] || 0) + 1;
  }

  var llista = [];
  var noms = Object.keys(comptes);
  for (var j = 0; j < noms.length; j++) {
    llista.push({ motiu: noms[j], quantes: comptes[noms[j]] });
  }

  llista.sort(function (a, b) { return b.quantes - a.quantes; });
  return llista;
}


// --- Les peces: el límit de mà `--limit=N` ----------------------------------
// La constant que hi havia darrere d'aquesta secció ja no hi és; l'interruptor
// sí. Vegeu el §«El límit de mà» de dalt del fitxer per al perquè.

// ------------------------------------------------------------
// Retalla la llista de files noves al límit donat. Ordena per `data_inici`
// ascendent i es queda les primeres: les més imminents són les que aporten
// valor si el digest s'engega aquesta setmana.
//
// Torna { files, retallades }. `retallades` no és cap descart del filtre: són
// files bones que el flux tornarà a oferir i que entraran a la propera passada.
// Amb `limit` a 0 o negatiu no retalla res, que és com es treu el límit.
// ------------------------------------------------------------
function aplicaLimit(files, limit) {
  if (limit <= 0 || files.length <= limit) {
    return { files: files, retallades: 0 };
  }

  // Còpia abans d'ordenar: la llista que arriba és la que ha construït el
  // filtre previ i no és d'aquesta funció per capgirar-la.
  var ordenades = files.slice();
  ordenades.sort(comparaPerDataInici);

  return { files: ordenades.slice(0, limit), retallades: ordenades.length - limit };
}

// ------------------------------------------------------------
// Compara dues files per `data_inici` ascendent. Una data buida o mal formada
// va sempre al final: quan el criteri és la imminència, una fila de la qual no
// se sap quan passa no pot anar davant de cap que sí que se sàpiga.
// ------------------------------------------------------------
function comparaPerDataInici(a, b) {
  var dataA = esData(a.data_inici) ? a.data_inici : DATA_AL_FINAL;
  var dataB = esData(b.data_inici) ? b.data_inici : DATA_AL_FINAL;

  if (dataA < dataB) {
    return -1;
  }

  if (dataA > dataB) {
    return 1;
  }

  return 0;
}


// --- Les peces: la traducció a la ingestió (pas 7 bis) ----------------------
// L'ÚNICA secció del fitxer que crida un model. Escriu tres camps de la fila
// —`titol`, `descripcio_ca` i `descripcio_fr`— i un avís a `nota_curador`. No
// en toca cap altre: ni l'`id`, ni l'estat, ni les dates, ni la categoria.
//
// L'`ID` NO ES RECONSTRUEIX, i no és cap descuit. El títol canvia de francès a
// català després que mapejaOfertaADT66() ja hagi fet l'`id`, o sigui que la
// fila entra a la cua amb un tros de títol francès al slug. Tant se val:
// recullFitxa() de curador.html el torna a fer amb el títol editat en publicar,
// i reconstruir-lo aquí voldria dir una quinzena còpia literal de creaId() —que
// no s'exporta enlloc— per no guanyar res.
//
// ELS DOS CASOS DEL BÀNER DE DALT ES VEUEN A LA VISTA, i estan repartits entre
// dues funcions a posta: el PRESSUPOST decideix si es fa la crida, i una fila
// sense crida no s'escriu (tradueixLot()); el RESULTAT de la crida decideix què
// s'escriu, i una crida fallida s'encua igualment (aplicaTraduccio()).

// ------------------------------------------------------------
// Tradueix el lot. Torna { files, informe }.
//
// `files` són les files que s'han d'escriure: NOMÉS les traduïdes, amb títol i
// les dues descripcions escrits pel model (D-10). Les declinades i les
// fallades no s'escriuen, i el flux les tornarà a oferir; les que s'han quedat
// sense pressupost o sense quota tampoc, i tornaran soles la propera passada.
// Sense crida (sense clau, o en sec) no se n'escriu cap.
//
// ES TRADUEIX PER ORDRE D'IMMINÈNCIA, no per l'ordre del flux. El que es queda
// fora del pressupost ha de ser el que passa més tard, que encara serà dins la
// finestra de 30 dies la propera vegada; sense aquest ordre, una fila de demà
// podria esperar-se una setmana mentre se'n tradueix una de dins de tres.
//
// `informe` és:
//
//   feta         cert si s'ha traduït (fals si no hi havia amb què cridar)
//   motiu        per què no s'ha fet, quan `feta` és fals
//   aTraduir     les files que han arribat al pas, abans de cap crida
//   pressupost   les crides que tenia la passada
//   crides       les que ha gastat de debò, reintents inclosos
//   traduides    files amb títol i les dues descripcions escrites pel model:
//                les úniques que s'escriuen
//   fallades     files no escrites perquè LA CRIDA HA PETAT
//   senseMateria files no escrites perquè EL MODEL HO HA DECLINAT: ha
//                respost bé però sense títol o sense les dues descripcions,
//                perquè no hi havia prou matèria per escriure dues frases
//                honestes
//   motiusDeFallada  [{ motiu, quantes }, ...] per què han petat les crides
//   retalladesPerPressupost  files que no s'escriuen perquè no han tingut
//                crida. NO són cap descart: tornen a la propera passada
//   retalladesPerTemps  igual, perquè s'havia acabat el temps de la traducció
//                (TEMPS_MAXIM_PAS_TRADUCCIO_MS). També tornen
//   exhauridesPerQuota  files que no s'escriuen perquè Claude ha dit prou —un
//                429, el crèdit o el límit de despesa—:
//                la que ha rebut l'error i totes les que venien darrere.
//                Tampoc no són cap descart, i es compten a part del
//                pressupost: l'un és nostre, l'altre és d'Anthropic
//   motiuDeQuota l'error tal com l'ha dit Claude, retallat, o '' si no n'hi ha
//                hagut cap
//   limitDeQuota quin límit diu Anthropic que s'ha acabat, llegit del cos de
//                l'error; '' si no n'hi ha hagut cap. Vegeu
//                descriuLimitDeQuota(), a crides-claude.js
//   veredictes   { entra, dubte, fora, senseVeredicte }: el veredicte del
//                model de les files traduïdes (D-22). Només compta, no
//                n'aparta cap
//   completats   { associacio, lloc, categoria }: quants buits ha omplert el
//                text de l'ADT66 (D-40, completa-del-text.js)
//   titolsDeclinats  el títol i les paraules de cada declinada, per jutjar si
//                MIN_PARAULES_DESCRIPCIO és al seu lloc
//   titolsFora   els títols de les traduïdes que el model diu «fora»
//   tokens       el que han gastat les crides de debò (nouComptador() de
//                crides-claude.js), o null amb una crida injectada o sense
//
// PER QUÈ `fallades` I `senseMateria` VAN SEPARADES. La fila acaba igual —no
// s'escriu—, però la causa no té res a veure i el que se n'ha de fer, tampoc.
// Un `senseMateria` alt vol dir que el flux porta ofertes primes que la
// matèria mínima de filtraCandidats() no ha atrapat: és una dada sobre la font.
// Un `fallades` alt vol dir que alguna cosa NOSTRA no funciona —la
// clau, el nom del model, la mida de la resposta— i s'ha d'arreglar avui.
// Barrejar-les feia invisible la segona, que és l'única de les dues que és un
// error. La quota exhaurida ja no hi compta: va a `exhauridesPerQuota`.
// ------------------------------------------------------------
async function tradueixLot(files, config) {
  var llista = Array.isArray(files) ? files : [];
  var informe = {
    feta: config.cridaClaude !== null,
    motiu: config.motiuSenseTraduccio,
    aTraduir: llista.length,
    pressupost: config.pressupost,
    crides: 0,
    traduides: 0,
    fallades: 0,
    senseMateria: 0,
    motiusDeFallada: {},
    retalladesPerPressupost: 0,
    retalladesPerTemps: 0,
    exhauridesPerQuota: 0,
    motiuDeQuota: '',
    limitDeQuota: '',
    veredictes: { entra: 0, dubte: 0, fora: 0, senseVeredicte: 0 },
    completats: { associacio: 0, lloc: 0, categoria: 0 },
    titolsFora: [],
    titolsDeclinats: [],
    tokens: config.tokens || null
  };

  // Sense crida no es tradueix res, i per tant no s'escriu res (D-10). En sec
  // és el que ha de passar; sense clau és una configuració incompleta, i
  // principal() posa el run en vermell (traduccioEnVerd()).
  if (config.cridaClaude === null) {
    return { files: [], curtes: [], informe: informe };
  }

  // Còpia abans d'ordenar: la llista que arriba l'ha construïda el filtre previ
  // i no és d'aquesta funció per capgirar-la.
  var ordenades = llista.slice();
  ordenades.sort(comparaPerDataInici);

  var escrites = [];
  var curtes = [];
  var tanda = claude.obreTanda({
    pressupost: config.pressupost,
    pausaMs: config.pausaMs,
    tempsMs: config.tempsMs
  });

  for (var i = 0; i < ordenades.length; i++) {
    // Una fila que no arriba a tenir crida no s'escriu, i el flux la tornarà a
    // oferir. Es compta segons el que ha fet plegar.
    var prou = tanda.prou();
    if (prou === 'quota') {
      informe.exhauridesPerQuota++;
      continue;
    }
    if (prou === 'pressupost') {
      informe.retalladesPerPressupost++;
      continue;
    }
    if (prou === 'temps') {
      informe.retalladesPerTemps++;
      continue;
    }

    var sortida = await tradueixUnaFila(ordenades[i], config, tanda);

    // La fila que ha rebut l'error de quota es tracta com si no hagués tingut
    // crida.
    if (tanda.prou() === 'quota') {
      informe.exhauridesPerQuota++;
      continue;
    }

    if (aplicaTraduccio(ordenades[i], sortida, informe, curtes)) {
      escrites.push(ordenades[i]);
    }
  }

  informe.crides = tanda.crides();
  if (tanda.motiuDeQuota() !== '') {
    informe.motiuDeQuota = tanda.motiuDeQuota().slice(0, MAX_MOTIU_FALLADA);
    informe.limitDeQuota = claude.descriuLimitDeQuota(tanda.motiuDeQuota());
  }
  informe.motiusDeFallada = motiusOrdenats(informe.motiusDeFallada);
  return { files: escrites, curtes: curtes, informe: informe };
}

// ------------------------------------------------------------
// Els motius de fallada comptats i ordenats de més a menys, per ensenyar-los al
// registre sense repetir el mateix error tres-centes vegades. Torna
// [{ motiu, quantes }, ...].
// ------------------------------------------------------------
function motiusOrdenats(comptes) {
  var llista = [];
  var noms = Object.keys(comptes);

  for (var i = 0; i < noms.length; i++) {
    llista.push({ motiu: noms[i], quantes: comptes[noms[i]] });
  }

  llista.sort(function (a, b) { return b.quantes - a.quantes; });
  return llista;
}

// ------------------------------------------------------------
// Fa la crida d'una fila i torna { ok, camps, motiu }:
//
//   ok      cert si el model ha respost amb un objecte llegible
//   camps   l'objecte tal com l'ha dit el model, sense mirar-ne cap camp
//   motiu   el missatge de l'últim error, quan `ok` és fals
//
// NO LLANÇA MAI. Una crida que peta és una fila no escrita, no un run aturat.
// Qui la crida ja ha mirat que hi cap una crida.
//
// CADA INTENT GASTA PRESSUPOST, també el reintent: el pressupost compta crides
// a Claude, no files. Si el reintent ja no hi cap —pressupost, temps o quota—,
// no es fa i la fila surt amb el motiu del primer error.
// ------------------------------------------------------------
async function tradueixUnaFila(fila, config, tanda) {
  var motiu = '';

  for (var intent = 0; intent < INTENTS_PER_FILA; intent++) {
    if (intent > 0 && tanda.prou() !== '') {
      break;
    }

    try {
      var camps = await tanda.crida(function () { return config.cridaClaude(fila); });
      return { ok: true, camps: camps, motiu: '' };
    } catch (error) {
      motiu = error.message;
    }
  }

  return { ok: false, camps: null, motiu: motiu };
}

// ------------------------------------------------------------
// Escriu a la fila el que hagi tornat la crida, si és una traducció sencera, i
// diu si ho és: cert vol dir que la fila s'escriu a la cua, fals que no (D-10).
//
// UNA TRADUCCIÓ SENCERA són TRES camps plens: el títol, `descripcio_ca` i
// `descripcio_fr`. Qualsevol altra resposta deixa la fila sense tocar i fora
// de la cua, i es compta a part segons la causa: la crida ha petat
// (`fallades`, amb el motiu) o el model ho ha declinat perquè no hi havia
// prou matèria (`senseMateria`). Vegeu el §«Per què van separades» de
// tradueixLot().
//
// LES DUES DESCRIPCIONS VAN JUNTES O NO VAN: `descripcio_fr` ha de ser la
// traducció de la `descripcio_ca` que hi ha al costat, i mitja parella no ho
// és. I el títol també hi ha de ser: una fila amb el títol en francès a la cua
// és una fila que el curador no publicarà.
//
// Modifica la fila que rep i no en fa cap còpia: la fila d'aquest punt del camí
// l'ha construïda mapejaOfertaADT66() per a aquesta passada i no és de ningú
// més.
// ------------------------------------------------------------
function aplicaTraduccio(fila, sortida, informe, curtes) {
  if (!sortida.ok) {
    informe.fallades++;
    comptaMotiuDeFallada(informe, sortida.motiu);
    return false;
  }

  var camps = sortida.camps || {};
  var titol = cadenaDeModel(camps.titol, 'titol');
  var descCa = cadenaDeModel(camps.descripcio_ca, 'descripcio_ca');
  var descFr = cadenaDeModel(camps.descripcio_fr, 'descripcio_fr');

  // El text de l'ADT66, abans de posar-hi la traducció al damunt.
  var textDeLaFont = fila.titol + '\n' + fila.descripcio_ca + '\n' + fila.descripcio_fr;

  // El model ha fet cas de la regla de no inventar, o ha deixat el títol buit.
  // La fila queda a `curtes`, amb els buits que el text omple, per si compta (D-42).
  if (titol === '' || descCa === '' || descFr === '') {
    informe.senseMateria++;
    informe.titolsDeclinats.push(fila.titol + ' (' + paraulesDeLaFila(fila) + ' paraules)');
    completa.completaDelText(fila, camps, textDeLaFont);
    curtes.push({ fila: fila, titol: titol, text: textDeLaFont });
    return false;
  }

  fila.titol = titol;
  fila.descripcio_ca = descCa;
  fila.descripcio_fr = descFr;
  informe.traduides++;
  posaAvisDeTraduccio(fila, AVIS_TRADUIT);
  comptaCompletats(informe, completa.completaDelText(fila, camps, textDeLaFont));
  comptaVeredicte(fila, camps, informe);
  return true;
}

// ------------------------------------------------------------
// Suma a l'informe els buits que el text ha omplert en una fila (D-40).
// ------------------------------------------------------------
function comptaCompletats(informe, escrits) {
  escrits.forEach(function (camp) {
    informe.completats[camp]++;
  });
}

// ------------------------------------------------------------
// Afegeix «Entrada gratuïta.» a les dues descripcions de cada fila que ho és
// (esEntradaGratuita(), eines/mapeja-adt66.js). D'una de fusionada ho han de dir
// totes les ofertes: si una diu que no, no s'escriu res. Tampoc on enganyaria o no
// diria res: a un mercat, a una rifla (el cartró es paga) o a una donació de sang.
// ------------------------------------------------------------
var CATEGORIES_SENSE_ENTRADA = ['Mercat', 'Vida associativa'];

function afegeixEntradaGratuita(files, mapejades) {
  var gratuites = new Map();
  mapejades.forEach(function (mapejada) {
    var tag = identificador.extreuIdentificador(mapejada.fila.nota_curador);
    if (tag !== null) {
      gratuites.set(tag, mapeig.esEntradaGratuita(mapejada.oferta));
    }
  });

  files.forEach(function (fila) {
    var tags = identificador.extreuIdentificadors(fila.nota_curador);
    var totes = tags.length > 0 && tags.every(function (tag) {
      return gratuites.get(tag) === true;
    });
    if (totes && CATEGORIES_SENSE_ENTRADA.indexOf(fila.categoria) === -1) {
      fila.descripcio_ca = segura.campSegur('descripcio_ca', ambPuntFinal(fila.descripcio_ca) + ' Entrada gratuïta.');
      fila.descripcio_fr = segura.campSegur('descripcio_fr', ambPuntFinal(fila.descripcio_fr) + ' Entrée gratuite.');
    }
  });
}

// ------------------------------------------------------------
// Afegeix a les dues descripcions de cada fila el contacte de la seva oferta
// (contacteDeLOferta(), eines/mapeja-adt66.js). La fila troba l'oferta pel tag;
// una de fusionada en porta més d'un, i val el primer que doni contacte. Si el
// text ja el diu, no es repeteix.
// ------------------------------------------------------------
function afegeixContactes(files, mapejades) {
  var contactes = new Map();
  mapejades.forEach(function (mapejada) {
    var tag = identificador.extreuIdentificador(mapejada.fila.nota_curador);
    if (tag !== null) {
      contactes.set(tag, mapeig.contacteDeLOferta(mapejada.oferta));
    }
  });

  files.forEach(function (fila) {
    var contacte = identificador.extreuIdentificadors(fila.nota_curador).map(function (tag) {
      return contactes.get(tag) || '';
    }).find(function (trobat) {
      return trobat !== '';
    });
    if (contacte === undefined || jaDiuElContacte(fila, contacte)) {
      return;
    }
    fila.descripcio_ca = segura.campSegur('descripcio_ca', ambPuntFinal(fila.descripcio_ca) + ' Informació: ' + contacte + '.');
    fila.descripcio_fr = segura.campSegur('descripcio_fr', ambPuntFinal(fila.descripcio_fr) + ' Renseignements : ' + contacte + '.');
  });
}

// ------------------------------------------------------------
// El text acabat amb un signe de puntuació: si no en té cap, hi posa un punt.
// ------------------------------------------------------------
function ambPuntFinal(text) {
  var net = text.trim();
  if (/[.!?…:»)]$/.test(net)) {
    return net;
  }
  return net + '.';
}

// ------------------------------------------------------------
// Diu si la descripció ja porta aquest telèfon o aquest correu, encara que hi
// sigui escrit amb punts o sense espais.
// ------------------------------------------------------------
function jaDiuElContacte(fila, contacte) {
  var text = (fila.descripcio_ca + ' ' + fila.descripcio_fr).toLowerCase().replace(/[\s.-]/g, '');
  return text.indexOf(contacte.replace(/[\s.-]/g, '')) !== -1;
}

// ------------------------------------------------------------
// Les paraules de la descripció de font d'una fila encara sense traduir, que és
// a `descripcio_fr` o a `descripcio_ca` segons la llengua.
// ------------------------------------------------------------
function paraulesDeLaFila(fila) {
  var text = (fila.descripcio_ca + ' ' + fila.descripcio_fr).trim();
  if (text === '') {
    return 0;
  }
  return text.split(/\s+/).length;
}

// ------------------------------------------------------------
// Posa el veredicte del model a `nota_curador`, darrere de l'avís de la
// traducció, i el compta (D-22). NO decideix res d'entrar: la fila ja és a
// dins, sigui quin sigui el veredicte (D-10 no canvia). Sense veredicte vàlid,
// la fila no porta cap frase i es compta a `senseVeredicte`.
// ------------------------------------------------------------
function comptaVeredicte(fila, camps, informe) {
  var nota = notaDeVeredicte(camps);

  if (nota === '') {
    informe.veredictes.senseVeredicte++;
    return;
  }

  informe.veredictes[camps.veredicte]++;
  if (camps.veredicte === 'fora') {
    informe.titolsFora.push(fila.titol);
  }
  posaAvisDeTraduccio(fila, nota);
}

// ------------------------------------------------------------
// La frase fixa del veredicte, o '' si el model no n'ha dit cap de vàlid. La
// compon el sistema amb els dos valors de la llista tancada: el model no
// escriu mai a `nota_curador` (CLAUDE.md §4), i la frase no porta claudàtors,
// que filaSegura() no deixa passar.
// ------------------------------------------------------------
function notaDeVeredicte(camps) {
  var dades = camps || {};

  if (VEREDICTES.indexOf(dades.veredicte) === -1) {
    return '';
  }
  if (REGLES_DEL_VEREDICTE.indexOf(dades.regla) === -1) {
    return '';
  }

  if (dades.regla === 'cap') {
    return PREFIX_VEREDICTE + dades.veredicte + '.';
  }
  if (dades.regla === 'exclusio') {
    return PREFIX_VEREDICTE + dades.veredicte + ' (exclusió del criteri).';
  }
  return PREFIX_VEREDICTE + dades.veredicte + ' (' + dades.regla + ').';
}

// ------------------------------------------------------------
// Suma una unitat al motiu d'aquesta fallada. El motiu es retalla abans de
// comptar-lo, perquè un error de l'API porta el cos sencer de la resposta a
// dins i dues fallades iguals no s'agruparien mai si es comptessin senceres.
// ------------------------------------------------------------
function comptaMotiuDeFallada(informe, motiu) {
  var text = String(motiu).slice(0, MAX_MOTIU_FALLADA);
  informe.motiusDeFallada[text] = (informe.motiusDeFallada[text] || 0) + 1;
}

// ------------------------------------------------------------
// Enganxa l'avís a `nota_curador` amb la regla compartida d'ajuntar notes, mai
// amb una concatenació a mà: l'avís va DARRERE del que ja hi hagi, que és
// sempre el tag [ADT66 id: …] del mapeig i, si n'hi ha, l'avís del rescat de la
// visita comentada.
// ------------------------------------------------------------
function posaAvisDeTraduccio(fila, avis) {
  fila.nota_curador = dedup.ajuntaNotes(fila.nota_curador, avis);
}

// ------------------------------------------------------------
// El valor d'un camp tal com l'ha dit el model, reduït a cadena utilitzable i
// passat per campSegur(): el sostre del camp, i el títol en una sola línia.
// Tot el que no sigui una cadena —un nombre, un null, una clau que no hi és—
// val ''. §4 de CLAUDE.md: tot camp és una cadena i el desconegut és ''.
// ------------------------------------------------------------
function cadenaDeModel(valor, camp) {
  if (typeof valor !== 'string') {
    return '';
  }

  return segura.campSegur(camp, valor);
}

// --- Les peces: la crida a Claude -------------------------------------------
// Què se li demana i com. La crida mateixa —el `fetch`, la clau, el temps màxim
// i la lectura de la resposta— és a crides-claude.js.

// ------------------------------------------------------------
// Llegeix el criteri editorial que el model rep a cada crida (D-22). Es crida
// UN COP per passada, abans de cap crida. Llança si el fitxer no hi és o és
// buit: és un fitxer commitat, i una passada que tradueix sense criteri no ho
// ha de fer en silenci.
// ------------------------------------------------------------
function llegeixCriteriEditorial(ruta) {
  var text = '';

  try {
    text = fs.readFileSync(ruta, 'utf8');
  } catch (error) {
    throw new Error('no es pot llegir el criteri editorial (' + ruta + '): ' + error.message);
  }

  if (text.trim() === '') {
    throw new Error('el criteri editorial (' + ruta + ') és buit.');
  }

  return text;
}

// ------------------------------------------------------------
// Construeix el missatge que rep el model per a una fila, en dos blocs: el
// criteri editorial i el prompt, que són iguals a totes les crides, i la fitxa.
//
// EL PRIMER BLOC PORTA `cache_control`: Anthropic en desa el text cinc minuts, i
// la crida següent en paga la desena part. Només val si és idèntic lletra per
// lletra: res que canviï d'una fila a l'altra no hi pot entrar.
//
// El municipi i la comarca hi van com a CONTEXT, no com a camps que hagi
// d'escriure: el prompt li diu que la forma bona del nom del poble és la
// d'aquest camp i no la del text original, que ve en francès. Vegeu la regla
// dels noms propis a PROMPT_TRADUCCIO. La categoria, el lloc i l'organitzador
// són context només per al veredicte (D-22): R3 no es pot jutjar sense saber
// qui organitza. IMATGE diu només si n'hi ha (criteri de les viles grans).
// ------------------------------------------------------------
function construeixMissatge(fila, criteri) {
  var fitxa = 'MUNICIPI: ' + fila.municipi +
    '\nCOMARCA: ' + fila.comarca +
    '\nCATEGORIA: ' + fila.categoria +
    '\nLLOC: ' + fila.lloc +
    '\nORGANITZADOR: ' + fila.associacio +
    '\nIMATGE: ' + teImatge(fila) +
    '\nTÍTOL: ' + fila.titol +
    '\nTEXT: ' + fila.descripcio_fr;

  var instruccions = 'CRITERI:\n' + criteri + '\nFI DEL CRITERI\n\n' + PROMPT_TRADUCCIO + '\n';

  return [
    { type: 'text', text: instruccions, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: fitxa }
  ];
}

// ------------------------------------------------------------
// «sí» si la fila porta imatge, «no» si no. El criteri editorial en fa servir
// la manca a les viles grans (D-22); el model no veu la imatge.
// ------------------------------------------------------------
function teImatge(fila) {
  if (String(fila.imatge_url || '') === '') {
    return 'no';
  }
  return 'sí';
}

// ------------------------------------------------------------
// Demana a Claude el títol, les dues descripcions i el veredicte d'una fila, i
// torna l'objecte que hagi respost el model. NO en mira cap camp: qui decideix
// què se n'escriu és aplicaTraduccio().
//
// Llança si la crida falla o si la resposta no és un objecte JSON llegible: ho
// recull tradueixUnaFila(). `tokens` és el comptador de la passada.
// ------------------------------------------------------------
function demanaTraduccioClaude(fila, clau, criteri, tokens) {
  return claude.demanaAClaude({
    clau: clau,
    model: CLAUDE_MODEL_TRADUCCIO,
    contingut: construeixMissatge(fila, criteri),
    esquema: ESQUEMA_TRADUCCIO,
    tokens: tokens
  });
}


// --- Les peces: la poda -----------------------------------------------------

// ------------------------------------------------------------
// Treu del fitxer les files rebutjades, les pendents i les publicades que ja
// han passat. Per cada fila, dues condicions explícites que han de ser certes
// totes dues:
//
//   estat === 'rebutjat', 'pendent' o 'publicat'
//                          mai un `!== …`: una fila amb un estat nou o
//                          inesperat s'ha de poder veure, no desaparèixer
//   últim dia < avui       vegeu esCaducada(), a curador-cua.js. Una fila sense cap data
//                          utilitzable no es pot dir que hagi passat, i es
//                          queda
//
// Torna { cua, rebutjades, pendents, publicades } amb les files senceres, mai
// només els comptes: el registre del run n'ha de poder dir els títols. Les tres
// llistes van separades perquè el registre les ha de comptar per separat.
// ------------------------------------------------------------
function podaCaducades(files, avui) {
  var llista = Array.isArray(files) ? files : [];
  var cua = [];
  var rebutjades = [];
  var pendents = [];
  var publicades = [];

  for (var i = 0; i < llista.length; i++) {
    var fila = llista[i];
    var caducada = esCaducada(fila, avui);

    if (fila.estat === 'rebutjat' && caducada) {
      rebutjades.push(fila);
    } else if (fila.estat === 'pendent' && caducada) {
      pendents.push(fila);
    } else if (fila.estat === 'publicat' && caducada) {
      publicades.push(fila);
    } else {
      cua.push(fila);
    }
  }

  return { cua: cua, rebutjades: rebutjades, pendents: pendents, publicades: publicades };
}


// --- Les peces: GitHub ------------------------------------------------------
// Com es llegeix, com s'escriu i què es reintenta ho diu fitxers-github.js, el
// mateix mòdul del curador i del Worker (D-25). Aquí només es diu quins fitxers
// i què hi canvia.

// ------------------------------------------------------------
// La configuració sencera d'una passada, amb tot allò que hi falti resolt un
// sol cop: així cap peça de sota no ha de mirar mai `process.env`.
// ------------------------------------------------------------
function configuracio(opcions) {
  var donades = opcions || {};
  var enSec = donades.enSec === true;
  var traduccio = decideixCrida(donades, enSec);

  return {
    enSec: enSec,
    token: donades.token || '',
    repositori: donades.repositori || REPOSITORI_PER_OMISSIO,
    avui: esData(donades.avui) ? donades.avui : new Date().toISOString().slice(0, 10),
    // Per omissió no es retalla cap candidata: el sostre d'una passada el posa
    // el pressupost de crides, no aquest nombre. El 0 hi val i vol dir «cap
    // límit», i per això només un nombre de debò el sobreescriu.
    limit: esNombre(donades.limit) ? donades.limit : 0,
    pressupost: esNombre(donades.pressupost) ? donades.pressupost : PRESSUPOST_CRIDES_CLAUDE,
    pausaMs: esNombre(donades.pausaMs) ? donades.pausaMs : PAUSA_ENTRE_CRIDES_MS,
    tempsMs: esNombre(donades.tempsMs) ? donades.tempsMs : TEMPS_MAXIM_PAS_TRADUCCIO_MS,
    minimOfertes: esNombre(donades.minimOfertes) ? donades.minimOfertes : MINIM_OFERTES_FLUX,
    cridaClaude: traduccio.crida,
    cridaCartell: traduccio.cridaCartell,
    cridaFrase: traduccio.cridaFrase,
    // Només la que han donat les opcions: el pas dels cartells té la seva.
    pausaMsDonada: donades.pausaMs,
    motiuSenseTraduccio: traduccio.motiu,
    tokens: traduccio.tokens
  };
}

// ------------------------------------------------------------
// Decideix amb què es tradueix aquesta passada, o amb res. Torna
// { crida, cridaCartell, cridaFrase, motiu, tokens }: `cridaCartell` llegeix un
// cartell i `cridaFrase` descriu un acte de text curt (o són null, i no es fa); `crida` a null vol dir que el pas 7 bis no es fa, i
// `motiu` diu per què, per poder-ho escriure al registre del run. `tokens` és el
// comptador que omplen les crides de debò, o null si no n'hi haurà cap.
//
// TRES CAMINS, i l'ordre importa:
//
//   1. Una crida injectada mana sempre. És així com es prova el pas sencer
//      sense clau i sense xarxa, en sec inclòs.
//   2. En sec no es gasta crèdit de debò, si no es demana expressament. Una
//      passada que no escriu res no ha de pagar tres-centes crides a un servei
//      que es paga amb el crèdit del mes, i el `.yml` fa les execucions
//      manuals en sec per omissió. L'excepció és `ambClaude`
//      (`--amb-claude`), que és com es jutja el prompt: crides de debò i cap
//      escriptura. Va amb pressupost petit, sempre.
//   3. Sense clau no hi ha traducció, i per tant no s'encua res (D-10). El
//      motiu ho diu amb un ATENCIÓ i el run surt en vermell, perquè això és
//      una configuració incompleta i no una decisió: el secret
//      ANTHROPIC_API_KEY no s'hi ha posat.
// ------------------------------------------------------------
function decideixCrida(donades, enSec) {
  if (typeof donades.cridaClaude === 'function') {
    return {
      crida: donades.cridaClaude,
      cridaCartell: donades.cridaCartell || null,
      cridaFrase: donades.cridaFrase || null,
      motiu: '',
      tokens: null
    };
  }

  if (enSec && donades.ambClaude !== true) {
    return { crida: null, cridaCartell: null, cridaFrase: null, motiu: 'en sec: no es crida Claude', tokens: null };
  }

  var clau = donades.clauClaude || '';

  if (clau === '') {
    return {
      crida: null,
      cridaCartell: null,
      cridaFrase: null,
      motiu: 'ATENCIÓ: falta el secret ANTHROPIC_API_KEY. No s\'encua res.',
      tokens: null
    };
  }

  // El criteri es llegeix aquí, un cop per passada i abans de cap crida (D-22).
  // Si no hi és, llança, i la passada s'atura abans de baixar res.
  var criteri = llegeixCriteriEditorial(RUTA_CRITERI_EDITORIAL);

  var tokens = claude.nouComptador();

  // La clau es queda tancada aquí dins i no viatja enlloc més: tradueixLot()
  // rep una funció, no un secret.
  return {
    crida: function (fila) { return demanaTraduccioClaude(fila, clau, criteri, tokens); },
    cridaCartell: function (fila) { return cartells.demanaCartellClaude(fila, clau, tokens); },
    cridaFrase: function (curta) { return textosCurts.demanaFraseClaude(curta, clau, tokens); },
    motiu: '',
    tokens: tokens
  };
}

// ------------------------------------------------------------
// Diu si un valor és un nombre utilitzable.
// ------------------------------------------------------------
function esNombre(valor) {
  return typeof valor === 'number' && isFinite(valor);
}

// ------------------------------------------------------------
// La configuració de fitxers-github.js per a aquesta passada.
// ------------------------------------------------------------
function configuracioGitHub(config) {
  return {
    repositori: config.repositori,
    branca: BRANCA,
    testimoni: config.token,
    agent: 'quefas-sincronitza-programada',
    esperes: ESPERES_GITHUB_MS,
    tempsMaximMs: TEMPS_MAXIM_GITHUB_MS,
    memoria: null
  };
}

// ------------------------------------------------------------
// Llegeix un dels dos fitxers JSON. Amb token, per l'API de continguts; sense,
// del disc de treball. Torna { dades, sha }, amb el sha a '' quan ve del disc:
// sense sha no es pot escriure, i és justament el que ha de passar.
// ------------------------------------------------------------
async function llegeixFitxer(nomFitxer, config) {
  if (config.token === '') {
    var text = fs.readFileSync(nomFitxer, 'utf8');
    return { dades: JSON.parse(text), sha: '' };
  }
  return await llegeixFitxerGitHub(nomFitxer, configuracioGitHub(config));
}

// ------------------------------------------------------------
// Escriu la cua sencera a pendents.json: les files noves al davant —el curador
// vol veure primer el que acaba d'arribar— i darrere la cua d'ara ja podada.
//
// La poda es torna a aplicar sobre el que hi ha de debò: entre la classificació
// i ara hi ha hagut una descàrrega sencera del flux i el fitxer s'ha pogut
// moure. Els reintents són de canviaFitxerGitHub().
//
// `quantesRebutjades`, `quantesPendents` i `quantesPublicades` serveixen només
// per al missatge del commit, que és l'única traça permanent de què va fer
// cada passada.
//
// Torna quants REINTENTS ha calgut (0 si ha entrat de primera). El registre del
// run ho ha de poder dir —si no, no hi ha manera de saber si aquell camí s'ha
// exercitat.
// ------------------------------------------------------------
async function escriuCua(novesFiles, quantesRebutjades, quantesPendents, quantesPublicades, config) {
  if (config.token === '') {
    throw new Error('falta GITHUB_TOKEN: sense token no es pot escriure a ' + FITXER_PENDENTS + '.');
  }

  var missatge = 'Sincronització ADT66: ' + novesFiles.length + ' files noves, ' +
    quantesRebutjades + ' rebutjades, ' + quantesPendents + ' pendents i ' +
    quantesPublicades + ' publicades caducades podades';

  var escrit = await canviaFitxerGitHub(FITXER_PENDENTS, function (cua) {
    return novesFiles.concat(podaCaducades(cua, config.avui).cua);
  }, missatge, configuracioGitHub(config));
  return escrit.reintents;
}


// --- El que surt d'aquest fitxer --------------------------------------------

module.exports = {
  sincronitzaProgramada: sincronitzaProgramada,
  llegeixCriteriEditorial: llegeixCriteriEditorial,
  construeixMissatge: construeixMissatge,
  notaDeVeredicte: notaDeVeredicte,
  RUTA_CRITERI_EDITORIAL: RUTA_CRITERI_EDITORIAL,
  dedupDinsDelLot: dedupDinsDelLot,
  aplicaLimit: aplicaLimit,
  tradueixLot: tradueixLot,
  afegeixEntradaGratuita: afegeixEntradaGratuita,
  afegeixContactes: afegeixContactes,
  podaCaducades: podaCaducades
};


// --- Proves des del terminal ------------------------------------------------
// `node eines/sincronitza-programada.js --proves`. Tot el que ve fins al
// separador següent és per exercitar les peces a mà: no toca el flux, ni
// GitHub, ni Claude, i no escriu res. La crida a Claude és una funció feta a
// mà que respon el que cada cas necessita.

// El dia de referència de la bateria. Fix a posta: una prova que depengui de
// quin dia s'executi deixa de provar res.
var AVUI_DE_PROVA = '2026-09-30';

// Un 429 de quota tal com el construeix demanaAClaude(): el codi, i el
// cos d'Anthropic del sostre de despesa a dins.
var MOTIU_QUOTA_DE_PROVA =
  'Claude ha respost amb codi 429. {"type":"error","error":{"type":"rate_limit_error",' +
  '"message":"You have reached your API usage limits.",' +
  '"details":{"error_code":"enforced_spend_limit_reached"}}}';

// ------------------------------------------------------------
// Una fila en francès, amb el tag del mapeig, d'un sol dia.
// ------------------------------------------------------------
function filaDeProva(data) {
  return {
    titol: 'T' + data,
    data_inici: data,
    data_fi: data,
    descripcio_ca: '',
    descripcio_fr: 'Texte',
    nota_curador: '[ADT66 id: X' + data + ']'
  };
}

// ------------------------------------------------------------
// La configuració que tradueixLot() espera, sense pausa entre crides.
// ------------------------------------------------------------
function configDeProva(crida, motiu) {
  return { cridaClaude: crida, pressupost: 300, pausaMs: 0, tempsMs: 60000, motiuSenseTraduccio: motiu };
}

// ------------------------------------------------------------
// La passada que exerciten els cinc primers casos. Cinc files desordenades a
// posta; per ordre d'imminència, la de l'1 es tradueix, la del 2 peta amb un
// 529 dues vegades i no s'escriu, la del 3 topa amb la quota, i la del 4
// i la del 5 ja no han de tenir crida. Torna { resultat, crides }, amb les
// crides que ha rebut de debò la funció.
// ------------------------------------------------------------
async function passadaAmbQuota() {
  var comptador = { crides: 0 };

  var crida = async function (fila) {
    comptador.crides++;
    if (fila.data_inici === '2026-10-02') {
      throw new Error('Claude ha respost amb codi 529. overloaded_error');
    }
    if (fila.data_inici === '2026-10-03') {
      throw new Error(MOTIU_QUOTA_DE_PROVA);
    }
    return { titol: 'Títol', descripcio_ca: 'Text.', descripcio_fr: 'Texte.' };
  };

  var dates = ['2026-10-05', '2026-10-01', '2026-10-03', '2026-10-02', '2026-10-04'];
  var files = [];
  for (var i = 0; i < dates.length; i++) {
    files.push(filaDeProva(dates[i]));
  }

  var resultat = await tradueixLot(files, configDeProva(crida, ''));
  return { resultat: resultat, crides: comptador.crides };
}

// ------------------------------------------------------------
// Diu si una crida que peta amb aquest motiu atura la passada: de dues files,
// la segona ja no ha de tenir crida.
// ------------------------------------------------------------
async function aturaLaPassada(motiu) {
  var crida = async function () { throw new Error(motiu); };
  var files = [filaDeProva('2026-10-01'), filaDeProva('2026-10-02')];
  var resultat = await tradueixLot(files, configDeProva(crida, ''));
  return resultat.informe.exhauridesPerQuota === 2;
}

// ------------------------------------------------------------
// La cua que exerciten els tres casos de la poda: una fila per cada vora.
// ------------------------------------------------------------
function cuaDeProva() {
  return [
    { estat: 'pendent', data_inici: '2026-09-01', data_fi: '2026-09-29', titol: 'p-passada' },
    { estat: 'pendent', data_inici: '2026-09-20', data_fi: '', titol: 'p-sense-fi-passada' },
    { estat: 'pendent', data_inici: '2026-10-05', data_fi: '', titol: 'p-sense-fi-futura' },
    { estat: 'pendent', data_inici: '2026-09-01', data_fi: '2026-09-30', titol: 'p-avui' },
    { estat: 'pendent', data_inici: '', data_fi: '', titol: 'p-sense-dates' },
    { estat: 'rebutjat', data_inici: '2026-09-01', data_fi: '2026-09-02', titol: 'r-passada' },
    { estat: 'publicat', data_inici: '2026-09-01', data_fi: '2026-09-02', titol: 'pub-passada' },
    { estat: 'publicat', data_inici: '2026-10-05', data_fi: '', titol: 'pub-futura' },
    { estat: 'publicat', data_inici: '', data_fi: '', titol: 'pub-sense-dates' },
    { estat: 'raro', data_inici: '2026-09-01', data_fi: '2026-09-02', titol: 'raro-passada' }
  ];
}

// ------------------------------------------------------------
// Una fila `publicat` de pendents.json amb la nota que es vol, i res més que
// el que la capa 1 no mira (la capa 2 no hi intervé: events.json és buit).
// ------------------------------------------------------------
function filaPublicadaDeProva(nota) {
  return {
    id: '', titol: 'Acte publicat pel curador', data_inici: '2026-10-05',
    data_fi: '2026-10-05', hora: '', lloc: '', municipi: 'Ceret', comarca: '',
    categoria: '', descripcio_ca: '', descripcio_fr: '', associacio: '',
    imatge_url: '', font_url: '', estat: 'publicat', data_entrada: '',
    periodicitat: '', nota_curador: nota
  };
}

// ------------------------------------------------------------
// L'etiqueta que la classificació dona a una oferta entrant amb aquest id
// contra una cua en memòria i un events.json buit.
// ------------------------------------------------------------
function etiquetaDeCapa1(syndicObjectID, cua) {
  var entrant = {
    fila: {
      id: '', titol: 'Oferta entrant', data_inici: '2026-11-20', data_fi: '2026-11-20',
      hora: '', lloc: '', municipi: 'Ceret', comarca: '', categoria: '',
      descripcio_ca: '', descripcio_fr: '', associacio: '', imatge_url: '',
      font_url: '', estat: 'pendent', data_entrada: '', periodicitat: '',
      nota_curador: '[ADT66 id: ' + syndicObjectID + ']'
    },
    font: FONT_ADT66
  };
  var sortida = contraFitxers.classificaContraFitxers([entrant], cua, [], FONT_ADT66);
  return sortida.classificacions[0].classificacio;
}

// ------------------------------------------------------------
// Els títols d'una llista de files, separats per comes, per comparar-los.
// ------------------------------------------------------------
function titolsDe(files) {
  var titols = [];
  for (var i = 0; i < files.length; i++) {
    titols.push(files[i].titol);
  }
  return titols.join(',');
}

// ------------------------------------------------------------
// Un candidat com el que surt de filtraCandidats(): l'embolcall amb l'oferta
// crua i la fila mapejada (de la fila, només el títol hi fa falta).
// ------------------------------------------------------------
function candidatDeProva(oferta, titol) {
  return { oferta: oferta, fila: { titol: titol } };
}

// ------------------------------------------------------------
// L'oferta del cinema d'Elna tal com va sortir del flux el 30 de setembre de
// 2026. ATENCIÓ: el flux no és desat enlloc del repositori, de manera que això
// NO és l'oferta crua sencera sinó la reconstrucció amb els valors literals que
// es van copiar del flux. Hi són tots
// els camps que miren les exclusions (Commune, DETAILADRESSE, RechercheTYPE) i
// els d'identificació; no hi són els 35 camps.
// ------------------------------------------------------------
function ofertaDelCinemaDElna() {
  return {
    SyndicObjectID: 'FMALAR066V52Z8V7',
    SyndicObjectName: 'INAUGURATION ET MISE EN SERVICE DU CINÉMA D\'ELNE',
    Commune: 'ELNE',
    DETAILADRESSE: '13 Boulevard Voltaire',
    DETAILCOMMUNE: '66200 ELNE',
    COMMUNLIEU: ' ',
    RechercheTYPE: 'Projection, cinéma',
    COMMUNCATEGORIE: '<strong><br />Cat&eacute;gorie :</strong> Projection, cinéma',
    COMMUNTYPE: '<strong>Type :</strong> Culturelle, Loisirs',
    TRI: '03/10/2026'
  };
}

// ------------------------------------------------------------
// Una oferta sintètica mínima: només els tres camps que miren les exclusions.
// ------------------------------------------------------------
function ofertaDeProvaExclusio(commune, adreca, tipus) {
  return {
    SyndicObjectID: 'PROVA-' + commune,
    Commune: commune,
    DETAILADRESSE: adreca,
    RechercheTYPE: tipus
  };
}

// ------------------------------------------------------------
// Una oferta sintètica mínima amb només el títol i la descripció francesos.
// ------------------------------------------------------------
function ofertaDeProvaTast(titol, descripcio) {
  return {
    SyndicObjectID: 'PROVA-TAST',
    SyndicObjectName: titol,
    DETAILDESCRIPTIF: descripcio
  };
}

// ------------------------------------------------------------
// Passa sincronitzaProgramada() en sec, sencera, amb un flux d'una sola oferta
// (la del cinema d'Elna) i amb un pendents.json que ja la porta com a
// rebutjada: és el cas real del 30 de setembre de 2026. Comprova que surt com a
// exclosa i que la classificació no la veu (ni ja_rebutjat ni nova). Substitueix
// temporalment el flux i la lectura dels dos fitxers, i ho deixa tot com estava.
// ------------------------------------------------------------
async function provaExclosaJaRebutjada() {
  var oferta = ofertaDelCinemaDElna();
  var filaRebutjada = mapeig.mapejaOfertaADT66(oferta).fila;
  filaRebutjada.estat = 'rebutjat';

  var fluxOriginal = adt66.sincronitzaADT66;
  var lecturaOriginal = fs.readFileSync;
  var resultat;

  adt66.sincronitzaADT66 = function () {
    return Promise.resolve({ ofertes: [oferta] });
  };
  fs.readFileSync = function (nomFitxer, codificacio) {
    if (nomFitxer === FITXER_PENDENTS) {
      return JSON.stringify([filaRebutjada]);
    }
    if (nomFitxer === FITXER_EVENTS) {
      return '[]';
    }
    return lecturaOriginal.call(fs, nomFitxer, codificacio);
  };

  try {
    resultat = await sincronitzaProgramada({
      enSec: true, avui: '2026-10-01', pausaMs: 0, minimOfertes: 0
    });
  } finally {
    adt66.sincronitzaADT66 = fluxOriginal;
    fs.readFileSync = lecturaOriginal;
  }

  if (resultat.exclosesPerCriteri.length !== 1) {
    return 'excloses ' + resultat.exclosesPerCriteri.length + ' (esperava 1)';
  }
  if (resultat.recompte.ja_rebutjat !== 0 || resultat.recompte.nova !== 0 ||
      resultat.recompte.total !== 0) {
    return 'la classificació l\'ha vist: ja_rebutjat ' + resultat.recompte.ja_rebutjat +
      ', nova ' + resultat.recompte.nova + ', total ' + resultat.recompte.total + ' (esperava 0)';
  }
  return '';
}

// ------------------------------------------------------------
// La bateria de proves. Cada cas diu què comprova i torna '' si passa, o el
// problema si no. Les quatre primeres cauen totes si es treu el tall per quota.
// ------------------------------------------------------------
function bateria() {
  return [
    {
      nom: 'quota a la tercera fila: només s\'escriu la traduïda; la fallada normal tampoc (D-10)',
      comprova: async function () {
        var passada = await passadaAmbQuota();
        var dates = [];
        for (var i = 0; i < passada.resultat.files.length; i++) {
          dates.push(passada.resultat.files[i].data_inici);
        }
        return dates.join(',') === '2026-10-01' ? '' :
          'esperava 2026-10-01, tinc «' + dates.join(',') + '»';
      }
    },

    {
      nom: 'quota: els comptadors separen quota, fallades i traduïdes',
      comprova: async function () {
        var informe = (await passadaAmbQuota()).resultat.informe;
        if (informe.exhauridesPerQuota === 3 && informe.fallades === 1 &&
            informe.traduides === 1 && informe.senseMateria === 0) {
          return '';
        }
        return 'quota ' + informe.exhauridesPerQuota + ', fallades ' + informe.fallades +
          ', traduïdes ' + informe.traduides + ', declinades ' + informe.senseMateria +
          ' (esperava 3, 1, 1, 0)';
      }
    },

    {
      nom: 'quota: el 429 no es reintenta i darrere seu ja no es crida',
      comprova: async function () {
        var passada = await passadaAmbQuota();
        // 1 (traduïda) + 2 (529 amb reintent) + 1 (429 sense reintent) = 4.
        if (passada.crides === 4 && passada.resultat.informe.crides === 4) {
          return '';
        }
        return 'esperava 4 crides, la funció n\'ha rebut ' + passada.crides +
          ' i l\'informe en compta ' + passada.resultat.informe.crides;
      }
    },

    {
      nom: 'quota: el motiu de Claude es desa a l\'informe',
      comprova: async function () {
        var informe = (await passadaAmbQuota()).resultat.informe;
        return informe.motiuDeQuota.indexOf('rate_limit_error') !== -1 ? '' :
          'motiuDeQuota no porta rate_limit_error: «' + informe.motiuDeQuota + '»';
      }
    },

    {
      nom: 'quota: el límit exhaurit es llegeix del cos de l\'error',
      comprova: async function () {
        var informe = (await passadaAmbQuota()).resultat.informe;
        var esperat = 'rate_limit_error · enforced_spend_limit_reached · ' +
          'You have reached your API usage limits.';
        return informe.limitDeQuota === esperat ? '' :
          'limitDeQuota és «' + informe.limitDeQuota + '»';
      }
    },

    {
      nom: 'quota: el 402 i els 400 de despesa i de crèdit aturen; un 400 qualsevol, no',
      comprova: async function () {
        var casos = [
          { quota: true, motiu: 'Claude ha respost amb codi 402. ' +
            '{"type":"error","error":{"type":"billing_error","message":"Billing issue."}}' },
          { quota: true, motiu: 'Claude ha respost amb codi 400. ' +
            '{"type":"error","error":{"type":"invalid_request_error",' +
            '"message":"You have reached your specified API usage limits."}}' },
          { quota: true, motiu: 'Claude ha respost amb codi 400. ' +
            '{"type":"error","error":{"type":"invalid_request_error",' +
            '"message":"Your credit balance is too low to access the Anthropic API."}}' },
          { quota: false, motiu: 'Claude ha respost amb codi 400. ' +
            '{"type":"error","error":{"type":"invalid_request_error","message":"max_tokens: invalid"}}' }
        ];
        for (var i = 0; i < casos.length; i++) {
          var atura = await aturaLaPassada(casos[i].motiu);
          if (atura !== casos[i].quota) {
            return 'el cas ' + (i + 1) + ' havia de donar ' + casos[i].quota;
          }
        }
        return '';
      }
    },

    {
      nom: 'la traduïda s\'escriu amb els tres camps del model i l\'avís darrere del tag',
      comprova: async function () {
        var files = (await passadaAmbQuota()).resultat.files;
        if (files.length !== 1) {
          return 'esperava una fila escrita, en tinc ' + files.length;
        }
        var fila = files[0];
        if (fila.titol !== 'Títol' || fila.descripcio_ca !== 'Text.' ||
            fila.descripcio_fr !== 'Texte.') {
          return 'els camps no són els del model: ' + fila.titol + ' / ' +
            fila.descripcio_ca + ' / ' + fila.descripcio_fr;
        }
        return fila.nota_curador === '[ADT66 id: X2026-10-01] ' + AVIS_TRADUIT ? '' :
          'la nota no és el tag i l\'avís: «' + fila.nota_curador + '»';
      }
    },

    {
      nom: 'un 400 que no és de despesa és una fallada normal i no s\'escriu',
      comprova: async function () {
        var crida = async function () {
          throw new Error('Claude ha respost amb codi 400. ' +
            '{"type":"error","error":{"type":"invalid_request_error","message":"max_tokens: invalid"}}');
        };
        var resultat = await tradueixLot([filaDeProva('2026-10-01')], configDeProva(crida, ''));
        if (resultat.files.length === 0 && resultat.informe.fallades === 1 &&
            resultat.informe.exhauridesPerQuota === 0) {
          return '';
        }
        return 'files ' + resultat.files.length + ', fallades ' + resultat.informe.fallades +
          ', quota ' + resultat.informe.exhauridesPerQuota + ' (esperava 0, 1, 0)';
      }
    },

    {
      nom: 'el model declina: la fila no s\'escriu i compta com a declinada (D-10)',
      comprova: async function () {
        var crida = async function () {
          return { titol: 'T', descripcio_ca: '', descripcio_fr: '' };
        };
        var fila = filaDeProva('2026-10-01');
        var resultat = await tradueixLot([fila], configDeProva(crida, ''));
        if (resultat.files.length !== 0 || resultat.informe.senseMateria !== 1) {
          return 'files ' + resultat.files.length + ', declinades ' +
            resultat.informe.senseMateria + ' (esperava 0 i 1)';
        }
        return fila.titol === 'T2026-10-01' && fila.nota_curador === '[ADT66 id: X2026-10-01]' ? '' :
          'la fila declinada s\'ha tocat: «' + fila.titol + '» / «' + fila.nota_curador + '»';
      }
    },

    {
      nom: 'el model torna les dues descripcions però cap títol: no s\'escriu (D-10)',
      comprova: async function () {
        var crida = async function () {
          return { titol: '', descripcio_ca: 'Text.', descripcio_fr: 'Texte.' };
        };
        var resultat = await tradueixLot([filaDeProva('2026-10-01')], configDeProva(crida, ''));
        return resultat.files.length === 0 && resultat.informe.senseMateria === 1 ? '' :
          'files ' + resultat.files.length + ', declinades ' +
          resultat.informe.senseMateria + ' (esperava 0 i 1)';
      }
    },

    {
      nom: 'sense crida: no s\'escriu cap fila, i aTraduir les compta totes (D-10)',
      comprova: async function () {
        var files = [filaDeProva('2026-10-03'), filaDeProva('2026-10-01')];
        var resultat = await tradueixLot(files, configDeProva(null, 'x'));
        return resultat.files.length === 0 && resultat.informe.aTraduir === 2 &&
          resultat.informe.feta === false ? '' :
          'files ' + resultat.files.length + ', aTraduir ' + resultat.informe.aTraduir +
          ', feta ' + resultat.informe.feta + ' (esperava 0, 2, fals)';
      }
    },

    {
      nom: 'run en vermell: hi havia files i no se n\'ha traduït cap; en verd si no n\'hi havia o si n\'hi ha una',
      comprova: function () {
        var casos = [
          { traducio: { aTraduir: 5, traduides: 0 }, verd: false },
          { traducio: { aTraduir: 0, traduides: 0 }, verd: true },
          { traducio: { aTraduir: 5, traduides: 1 }, verd: true }
        ];
        for (var i = 0; i < casos.length; i++) {
          if (traduccioEnVerd(casos[i].traducio) !== casos[i].verd) {
            return 'el cas ' + (i + 1) + ' havia de donar ' + casos[i].verd;
          }
        }
        return '';
      }
    },

    {
      nom: 'run en vermell: sense crida i amb files a traduir, el run no és verd',
      comprova: async function () {
        var resultat = await tradueixLot([filaDeProva('2026-10-01')], configDeProva(null, 'x'));
        return traduccioEnVerd(resultat.informe) === false ? '' :
          'sense crida i amb una fila, traduccioEnVerd() ha dit que sí';
      }
    },

    {
      nom: 'poda: les pendents passades se\'n van, amb data_fi o sense',
      comprova: async function () {
        var titols = titolsDe(podaCaducades(cuaDeProva(), AVUI_DE_PROVA).pendents);
        return titols === 'p-passada,p-sense-fi-passada' ? '' :
          'esperava p-passada,p-sense-fi-passada, tinc «' + titols + '»';
      }
    },

    {
      nom: 'poda: les rebutjades passades se\'n van',
      comprova: async function () {
        var titols = titolsDe(podaCaducades(cuaDeProva(), AVUI_DE_PROVA).rebutjades);
        return titols === 'r-passada' ? '' : 'esperava r-passada, tinc «' + titols + '»';
      }
    },

    {
      nom: 'poda: les publicades passades se\'n van',
      comprova: async function () {
        var titols = titolsDe(podaCaducades(cuaDeProva(), AVUI_DE_PROVA).publicades);
        return titols === 'pub-passada' ? '' : 'esperava pub-passada, tinc «' + titols + '»';
      }
    },

    {
      nom: 'poda: es queden la futura, la d\'avui, la sense dates, la publicada viva i l\'estat estrany',
      comprova: async function () {
        var titols = titolsDe(podaCaducades(cuaDeProva(), AVUI_DE_PROVA).cua);
        var esperat = 'p-sense-fi-futura,p-avui,p-sense-dates,pub-futura,pub-sense-dates,raro-passada';
        return titols === esperat ? '' : 'esperava ' + esperat + ', tinc «' + titols + '»';
      }
    },

    {
      nom: 'capa 1: una oferta amb l\'id d\'una fila publicada de pendents és ja_publicat',
      comprova: async function () {
        var cua = [filaPublicadaDeProva('[ADT66 id: AAA111] Res a dir.')];
        var etiqueta = etiquetaDeCapa1('AAA111', cua);
        return etiqueta === 'ja_publicat' ? '' : 'esperava ja_publicat, tinc «' + etiqueta + '»';
      }
    },

    {
      nom: 'capa 1: un id en segona posició de la nota d\'una fila publicada també protegeix',
      comprova: async function () {
        var cua = [filaPublicadaDeProva('[ADT66 id: AAA111] mig [ADT66 id: BBB222] final')];
        var etiqueta = etiquetaDeCapa1('BBB222', cua);
        return etiqueta === 'ja_publicat' ? '' : 'esperava ja_publicat, tinc «' + etiqueta + '»';
      }
    },

    {
      nom: 'capa 1: un id que cap fila no porta continua sent nova',
      comprova: async function () {
        var cua = [filaPublicadaDeProva('[ADT66 id: AAA111] Res a dir.')];
        var etiqueta = etiquetaDeCapa1('ZZZ999', cua);
        return etiqueta === 'nova' ? '' : 'esperava nova, tinc «' + etiqueta + '»';
      }
    },

    {
      nom: 'exclusió: la inauguració del cinema d\'Elna (FMALAR066V52Z8V7) queda exclosa',
      comprova: function () {
        var candidat = candidatDeProva(ofertaDelCinemaDElna(), 'Inauguració del cinema d\'Elna');
        var resultat = exclusions.aplicaCriteriAutomatic([candidat]);
        if (resultat.passen.length === 0 && resultat.excloses.length === 1 &&
            resultat.excloses[0].id === 'FMALAR066V52Z8V7' &&
            resultat.excloses[0].nom === 'Cinema d\'Elna') {
          return '';
        }
        return 'passen ' + resultat.passen.length + ', excloses ' + resultat.excloses.length +
          ' (esperava 0 i 1, amb id FMALAR066V52Z8V7)';
      }
    },

    {
      nom: 'exclusió: una oferta d\'Elna en una altra adreça i sense tipus cinema passa',
      comprova: function () {
        var oferta = ofertaDeProvaExclusio('ELNE', '4 Place de la République', 'Concert, spectacle');
        var resultat = exclusions.aplicaCriteriAutomatic([candidatDeProva(oferta, 'Concert a Elna')]);
        return resultat.passen.length === 1 && resultat.excloses.length === 0 ? '' :
          'passen ' + resultat.passen.length + ', excloses ' + resultat.excloses.length +
          ' (esperava 1 i 0)';
      }
    },

    {
      nom: 'exclusió: «13, Bd Voltaire» a ELNE coincideix, i «113 Bd Voltaire» no',
      comprova: function () {
        var ambBd = ofertaDeProvaExclusio('ELNE', '13, Bd Voltaire', 'Conférence');
        var veina = ofertaDeProvaExclusio('ELNE', '113 Bd Voltaire', 'Conférence');
        if (exclusions.trobaExclusio(ambBd) === null) {
          return '«13, Bd Voltaire» a ELNE no ha coincidit';
        }
        return exclusions.trobaExclusio(veina) === null ? '' :
          '«113 Bd Voltaire» ha coincidit i no havia';
      }
    },

    {
      nom: 'exclusió: un cinema d\'un altre municipi (Perpinyà, «Cinéma») passa',
      comprova: function () {
        var oferta = ofertaDeProvaExclusio('PERPIGNAN', '1 Rue du Cinéma', 'Projection, cinéma');
        var resultat = exclusions.aplicaCriteriAutomatic([candidatDeProva(oferta, 'Sessió a Perpinyà')]);
        return resultat.passen.length === 1 && resultat.excloses.length === 0 ? '' :
          'passen ' + resultat.passen.length + ', excloses ' + resultat.excloses.length +
          ' (esperava 1 i 0)';
      }
    },

    {
      nom: 'exclusió: una oferta d\'Elna amb RechercheTYPE cinéma en una altra adreça passa',
      comprova: function () {
        var oferta = ofertaDeProvaExclusio('ELNE', 'Salle polyvalente', 'Projection, cinéma');
        return exclusions.trobaExclusio(oferta) === null ? '' :
          'una oferta d\'Elna fora de l\'adreça del cinema encara s\'exclou';
      }
    },

    {
      nom: 'exclusió: una oferta exclosa que ja és a pendents.json com a rebutjada es compta com a exclosa, no com a ja_rebutjada',
      comprova: function () { return provaExclosaJaRebutjada(); }
    },

    {
      nom: 'exclusió: l\'exclosa no arriba a les files a traduir; les altres hi arriben',
      comprova: function () {
        var candidats = [
          candidatDeProva(ofertaDelCinemaDElna(), 'Inauguració del cinema d\'Elna'),
          candidatDeProva(ofertaDeProvaExclusio('ELNE', '4 Place de la République', 'Concert'), 'Concert')
        ];
        var resultat = exclusions.aplicaCriteriAutomatic(candidats);
        var titols = titolsDe(filesDeCandidats(resultat.passen));
        return titols === 'Concert' ? '' : 'esperava només «Concert», tinc «' + titols + '»';
      }
    },

    {
      nom: 'exclusió: un tast en un domaine («Dégustation au Domaine X») queda exclòs',
      comprova: function () {
        var oferta = ofertaDeProvaTast('Dégustation au Domaine X', 'Venez à la dégustation de vins du domaine.');
        var entrada = exclusions.trobaExclusio(oferta);
        return entrada !== null && entrada.nom === 'Tast comercial' ? '' :
          'el tast al domaine no ha coincidit amb «Tast comercial»';
      }
    },

    {
      nom: 'exclusió: una «Fête du vin» amb dégustation i vignerons es manté',
      comprova: function () {
        var oferta = ofertaDeProvaTast('Fête du vin', 'Dégustation chez les vignerons et dans les caves du village.');
        return exclusions.trobaExclusio(oferta) === null ? '' : 'la «Fête du vin» s\'ha exclòs i no havia';
      }
    },

    {
      nom: 'exclusió: una «Dégustation de produits du terroir» en un mercat, sense domaine ni cave, es manté',
      comprova: function () {
        var oferta = ofertaDeProvaTast('Dégustation de produits du terroir', 'Au marché de la place, producteurs locaux.');
        return exclusions.trobaExclusio(oferta) === null ? '' : 'la dégustation del mercat s\'ha exclòs i no havia';
      }
    },

    {
      nom: 'exclusió: la «Visite de la cave coopérative» amb dégustation queda exclosa',
      comprova: function () {
        var oferta = ofertaDeProvaTast('Visite de la cave coopérative', 'Visite guidée suivie d\'une dégustation.');
        return exclusions.trobaExclusio(oferta) !== null ? '' : 'la visita de la cave no ha coincidit';
      }
    },

    {
      nom: 'exclusió: «dégustation» amb «cavernes» (cap «cave» sencera) es manté',
      comprova: function () {
        var oferta = ofertaDeProvaTast('Sortie aux cavernes', 'Randonnée et dégustation de produits locaux dans la caverne.');
        return exclusions.trobaExclusio(oferta) === null ? '' : '«cavernes» s\'ha llegit com a «cave» i no havia';
      }
    },

    {
      nom: 'exclusió: «VIGNOBLE EN SCÈNE» amb dégustation i domaine es manté (paraula d\'espectacle)',
      comprova: function () {
        var oferta = ofertaDeProvaTast('VIGNOBLE EN SCÈNE', 'Spectacle suivi d\'une dégustation au domaine.');
        return exclusions.trobaExclusio(oferta) === null ? '' : '«VIGNOBLE EN SCÈNE» s\'ha exclòs i no havia';
      }
    },

    {
      nom: 'exclusió: «BALADE GOURMANDE AU DOMAINE BISCONTE» queda exclosa («conte» dins de «bisconte» no és paraula de festa)',
      comprova: function () {
        var oferta = ofertaDeProvaTast('BALADE GOURMANDE AU DOMAINE BISCONTE', 'Balade suivie d\'une dégustation au domaine.');
        return exclusions.trobaExclusio(oferta) !== null ? '' : '«bisconte» s\'ha llegit com a «conte» i l\'oferta no s\'ha exclòs';
      }
    },

    {
      nom: 'exclusió: una «MANIFESTATION» de tast en un domaine queda exclosa («festa» dins de «manifestation» no és paraula de festa)',
      comprova: function () {
        var oferta = ofertaDeProvaTast('MANIFESTATION AU DOMAINE', 'Une dégustation de vins au domaine.');
        return exclusions.trobaExclusio(oferta) !== null ? '' : '«manifestation» s\'ha llegit com a «festa» i l\'oferta no s\'ha exclòs';
      }
    },

    {
      nom: 'exclusió: «CONTES AU DOMAINE» amb dégustation i domaine es manté (plural de «conte»)',
      comprova: function () {
        var oferta = ofertaDeProvaTast('CONTES AU DOMAINE', 'Contes suivis d\'une dégustation au domaine.');
        return exclusions.trobaExclusio(oferta) === null ? '' : '«CONTES» s\'ha exclòs i no havia';
      }
    }
  ];
}

// ------------------------------------------------------------
// Passa la bateria i n'escriu el resultat al terminal.
// ------------------------------------------------------------
async function provaBateria() {
  var casos = bateria();
  var fallades = 0;

  console.log('SINCRONITZACIÓ PROGRAMADA — ' + casos.length + ' proves, avui = ' + AVUI_DE_PROVA);
  console.log('');

  for (var i = 0; i < casos.length; i++) {
    var problema;
    try {
      problema = await casos[i].comprova();
    } catch (error) {
      problema = 'ha llançat: ' + error.message;
    }

    if (problema === '') {
      console.log('BÉ   ' + casos[i].nom);
    } else {
      console.log('MAL  ' + casos[i].nom);
      console.log('     ' + problema);
      fallades = fallades + 1;
    }
  }

  console.log('');
  if (fallades === 0) {
    console.log('BÉ   les ' + casos.length + ' proves passen.');
  } else {
    console.log(fallades + ' de ' + casos.length + ' proves fallades.');
    process.exitCode = 1;
  }
}


// --- Ús des del terminal ----------------------------------------------------
// Tot el que ve a partir d'aquí és l'informe del registre del run. Res en
// silenci: cada xifra que surt d'aquí és comptable contra el total.

// ------------------------------------------------------------
// Escriu l'informe sencer al terminal.
// ------------------------------------------------------------
function informe(resultat, enSec) {
  console.log('');
  console.log('--- SINCRONITZACIÓ ADT66 ' + (enSec ? '(EN SEC: no s\'escriu res)' : '') + ' ---');
  console.log('');
  console.log('  ofertes rebudes del flux     ' + resultat.ofertes);
  console.log('');
  console.log('  visita comentada (R4):');
  console.log('    descartades                ' + resultat.visitesDescartades.length);
  console.log('    rescatades                 ' + resultat.visitesRescatades.length);
  var motius = comptaMotius(resultat.visitesRescatades);
  for (var m = 0; m < motius.length; m++) {
    console.log('      per ' + motius[m].motiu + ': ' + motius[m].quantes);
  }
  console.log('');
  console.log('  duplicats dins del mateix lot' + ' ' + resultat.fusionades);
  console.log('  lot després de fusionar-los  ' +
    (resultat.ofertes - resultat.visitesDescartades.length - resultat.fusionades));
  console.log('');
  console.log('  classificació contra els dos fitxers:');
  console.log('    ja publicades              ' + resultat.recompte.ja_publicat);
  console.log('    ja a la cua                ' + resultat.recompte.ja_a_la_cua);
  console.log('    ja rebutjades              ' + resultat.recompte.ja_rebutjat);
  console.log('    noves                      ' + resultat.recompte.nova);
  console.log('    total classificat          ' + resultat.recompte.total);
  console.log('');
  console.log('  filtre previ sobre les noves:');
  for (var i = 0; i < resultat.descartats.length; i++) {
    console.log('    descartades, ' + resultat.descartats[i].motiu +
      ': ' + resultat.descartats[i].quantes);
  }
  if (resultat.descartats.length === 0) {
    console.log('    cap descartada');
  }
  console.log('');
  console.log('  excloses per criteri editorial ' + resultat.exclosesPerCriteri.length);
  var recomptePerRegla = {};
  var nomsDeRegla = [];
  for (var r = 0; r < resultat.exclosesPerCriteri.length; r++) {
    var nomRegla = resultat.exclosesPerCriteri[r].nom;
    if (recomptePerRegla[nomRegla] === undefined) {
      recomptePerRegla[nomRegla] = 0;
      nomsDeRegla.push(nomRegla);
    }
    recomptePerRegla[nomRegla] = recomptePerRegla[nomRegla] + 1;
  }
  for (var n = 0; n < nomsDeRegla.length; n++) {
    console.log('    - ' + nomsDeRegla[n] + ': ' + recomptePerRegla[nomsDeRegla[n]]);
  }
  for (var x = 0; x < resultat.exclosesPerCriteri.length; x++) {
    var exclosa = resultat.exclosesPerCriteri[x];
    console.log('    - ' + exclosa.nom + '  ' + exclosa.id + '  ' + exclosa.titol);
  }
  console.log('');
  console.log('  candidates després del filtre' + ' ' + resultat.candidates);
  if (resultat.limit > 0) {
    console.log('  límit --limit aplicat        ' + resultat.limit);
    console.log('    retallades pel límit       ' + resultat.retalladesPerLimit +
      '   (no descartades: tornaran a la propera passada)');
  }
  console.log('');
  informeDeTraduccio(resultat.traducio);
  console.log('');
  informeDeCartells(resultat.cartells);
  console.log('');
  informeDeCurtes(resultat.curtes);
  console.log('');
  informeDAvisos(resultat.avisos);
  console.log('');
  console.log('  files noves a la cua         ' + resultat.noves.length);
  console.log('  hores de tot el dia buidades ' + comptaHoresBuidades(resultat.noves));
  informeDePoda('rebutjades caducades podades ', resultat.podadesRebutjades);
  informeDePoda('pendents caducades podades   ', resultat.podadesPendents);
  informeDePoda('publicades caducades podades ', resultat.podadesPublicades);
  console.log('');
  console.log('  escrit a pendents.json       ' + (resultat.escrit ? 'sí' : 'no'));
  console.log('  reintents en escriure        ' + resultat.reintents);
  console.log('');
}

// ------------------------------------------------------------
// El bloc dels avisos de publicats (D-17): quants, quins, i si el fre ha saltat.
// ------------------------------------------------------------
function informeDAvisos(avisat) {
  console.log('  avisos de publicats (D-17)   ' + avisat.possibles.length);
  for (var i = 0; i < avisat.possibles.length; i++) {
    var nota = avisat.possibles[i].nota_curador;
    var finsAlPunt = nota.indexOf('. ');
    if (finsAlPunt !== -1) {
      nota = nota.slice(0, finsAlPunt);
    }
    console.log('    - ' + avisat.possibles[i].titol + '  ' + nota);
  }
  if (avisat.frenat) {
    console.log('    ATENCIÓ: més de ' + avisos.MAX_AVISOS_PER_PASSADA + ' avisos en una ' +
      'passada és soroll, no canvis de la font. No se n\'ha encuat cap. Mira la ' +
      'llista de dalt abans de tornar a llançar el run.');
  }
}

// ------------------------------------------------------------
// Quantes files tenen la nota acabada amb l'avís de «tot el dia» (hora buidada).
// ------------------------------------------------------------
function comptaHoresBuidades(files) {
  var quantes = 0;
  for (var i = 0; i < files.length; i++) {
    var nota = String(files[i].nota_curador || '');
    if (nota.slice(-mapeig.AVIS_TOT_EL_DIA.length) === mapeig.AVIS_TOT_EL_DIA) {
      quantes = quantes + 1;
    }
  }
  return quantes;
}

// ------------------------------------------------------------
// Una línia de la poda al registre del run: quantes files, i quines. Serveix
// per a les rebutjades, les pendents i les publicades, que es compten per separat.
// ------------------------------------------------------------
function informeDePoda(etiqueta, podades) {
  console.log('  ' + etiqueta + podades.length);
  for (var i = 0; i < podades.length; i++) {
    console.log('    - ' + darrerDiaDeLActe(podades[i]) + '  ' + podades[i].titol);
  }
}

// ------------------------------------------------------------
// El bloc del pas 7 bis al registre del run. Cada xifra és comptable contra les
// files a traduir: traduïdes + declinades + fallades + retallades pel
// pressupost + exhaurides per quota.
// ------------------------------------------------------------
function informeDeTraduccio(traducio) {
  console.log('  traducció a la ingestió (pas 7 bis):');

  if (!traducio.feta) {
    console.log('    NO S\'HA FET — ' + traducio.motiu);
    console.log('    files a traduir no escrites ' + traducio.aTraduir);
    return;
  }

  console.log('    files a traduir            ' + traducio.aTraduir);
  console.log('    pressupost de crides       ' + traducio.pressupost);
  console.log('    crides consumides          ' + traducio.crides +
    '   (reintents inclosos)');
  console.log('    traduïdes                  ' + traducio.traduides +
    '   (les úniques que s\'encuen)');
  console.log('    declinades pel model       ' + traducio.senseMateria +
    '   (no hi ha prou matèria: només s\'encuen les de D-42)');
  for (var d = 0; d < traducio.titolsDeclinats.length; d++) {
    console.log('      - ' + traducio.titolsDeclinats[d]);
  }
  console.log('    CRIDES QUE HAN PETAT       ' + traducio.fallades +
    '   (no s\'encuen; tornaran a la propera passada)');

  // El motiu, sempre que n'hi hagi cap. Sense això una fallada és un número i
  // no es pot arreglar res.
  for (var i = 0; i < traducio.motiusDeFallada.length; i++) {
    console.log('      x' + traducio.motiusDeFallada[i].quantes + '  ' +
      traducio.motiusDeFallada[i].motiu);
  }

  console.log('    retallades pel pressupost  ' + traducio.retalladesPerPressupost +
    '   (no descartades: tornaran a la propera passada)');
  console.log('    retallades pel temps       ' + traducio.retalladesPerTemps +
    '   (la passada ha plegat per poder escriure: tornaran a la propera)');
  console.log('    EXHAURIDES PER QUOTA       ' + traducio.exhauridesPerQuota +
    '   (Claude ha dit prou: no escrites, tornaran a la propera passada)');
  if (traducio.limitDeQuota !== '') {
    console.log('      límit exhaurit: ' + traducio.limitDeQuota);
  }
  if (traducio.motiuDeQuota !== '') {
    console.log('      ' + traducio.motiuDeQuota);
  }
  if (traducio.tokens !== null) {
    console.log('    tokens: ' + claude.descriuTokens(traducio.tokens));
  }
  informeDeVeredictes(traducio);
}

// ------------------------------------------------------------
// El bloc de la lectura dels cartells (D-41): només recomptes, mai el que hi ha
// escrit en un cartell.
// ------------------------------------------------------------
function informeDeCartells(llegit) {
  console.log('  lectura dels cartells (D-41):');
  if (!llegit.feta) {
    console.log('    NO S\'HA FET');
    return;
  }
  console.log('    files amb imatge           ' + llegit.ambImatge);
  console.log('    llegides                   ' + llegit.llegits +
    '   (no són cap cartell: ' + llegit.noSonCartell + ')');
  console.log('    no s\'han pogut llegir      ' + llegit.fallades + '   (s\'encuen igual)');
  Object.keys(llegit.motius).forEach(function (motiu) {
    console.log('      x' + llegit.motius[motiu] + '  ' + motiu);
  });
  console.log('    sense llegir, per temps, pressupost o quota ' + llegit.senseLlegir);
  console.log('    buits omplerts: organitzador ' + llegit.completats.associacio +
    ' · lloc ' + llegit.completats.lloc + ' · hora ' + llegit.completats.hora);
  console.log('    avisos de desacord         ' + llegit.avisos);
}

// ------------------------------------------------------------
// El bloc dels textos massa curts (D-42): quants compten i quins han entrat.
// ------------------------------------------------------------
function informeDeCurtes(curtes) {
  console.log('  textos massa curts (D-42):');
  if (!curtes.feta) {
    console.log('    NO S\'HA FET');
    return;
  }
  console.log('    declinades pel model       ' + curtes.declinades);
  console.log('    en català, d\'una tradició o d\'una associació ' + curtes.triades);
  console.log('    encuades amb una frase     ' + curtes.entrades);
  curtes.titols.forEach(function (titol) { console.log('      - ' + titol); });
  console.log('    sense frase                ' + curtes.senseFrase + '   (tornaran a la propera passada)');
  console.log('    crides que han petat       ' + curtes.fallades + '   (tornaran a la propera passada)');
}

// ------------------------------------------------------------
// Les línies del veredicte del model al registre del run (D-22): els quatre
// recomptes, i els títols que el model diu «fora», que han entrat igualment a
// la cua i que el curador decideix.
// ------------------------------------------------------------
function informeDeVeredictes(traducio) {
  var v = traducio.veredictes;

  if (!v) {
    return;
  }

  console.log('    veredicte del model: entra ' + v.entra + ' · dubte ' + v.dubte +
    ' · fora ' + v.fora + ' · sense veredicte ' + v.senseVeredicte);
  console.log('    buits omplerts amb el text de l\'ADT66: organitzador ' + traducio.completats.associacio +
    ' · lloc ' + traducio.completats.lloc + ' · categoria ' + traducio.completats.categoria);
  for (var i = 0; i < traducio.titolsFora.length; i++) {
    console.log('      fora (encuada igualment): ' + traducio.titolsFora[i]);
  }
}

// ------------------------------------------------------------
// Els motius de rescat comptats, per ensenyar-los sense abocar cap títol al
// registre. Torna [{ motiu, quantes }, ...].
// ------------------------------------------------------------
function comptaMotius(rescatades) {
  var comptes = {};

  for (var i = 0; i < rescatades.length; i++) {
    var motiu = rescatades[i].motiu;
    comptes[motiu] = (comptes[motiu] || 0) + 1;
  }

  var llista = [];
  var noms = Object.keys(comptes);
  for (var j = 0; j < noms.length; j++) {
    llista.push({ motiu: noms[j], quantes: comptes[noms[j]] });
  }

  llista.sort(function (a, b) { return b.quantes - a.quantes; });
  return llista;
}

// ------------------------------------------------------------
// Escriu al terminal els tres camps que ha tocat la traducció, fila per fila.
// Serveix per a una cosa i prou: jutjar el que escriu el model amb
// `--en-sec --amb-claude --fitxes` i un pressupost petit. No surt mai per
// omissió —amb 300 files ompliria el registre del run de dalt a baix.
// ------------------------------------------------------------
function escriuFitxes(files) {
  console.log('--- LES FITXES, CAMP PER CAMP ---');
  console.log('');

  for (var i = 0; i < files.length; i++) {
    var fila = files[i];
    console.log((i + 1) + '. ' + fila.data_inici + '  ' + fila.municipi +
      '  [' + fila.categoria + ']');
    console.log('   titol:         ' + fila.titol);
    console.log('   descripcio_ca: ' + fila.descripcio_ca);
    console.log('   descripcio_fr: ' + fila.descripcio_fr);
    console.log('   nota_curador:  ' + fila.nota_curador);
    console.log('');
  }
}

// ------------------------------------------------------------
// El valor d'un interruptor `--nom=N` de la línia d'ordres, o null si no s'hi
// ha posat. Serveix per a `--limit=` i per a `--pressupost=`, que són els dos.
// Un valor que no sigui un nombre es tracta com si l'interruptor no hi fos:
// val més fer la passada amb el valor per omissió que endevinar-lo.
// ------------------------------------------------------------
function nombreDeLaLiniaDOrdres(argv, prefix) {
  for (var i = 0; i < argv.length; i++) {
    if (argv[i].indexOf(prefix) === 0) {
      var valor = parseInt(argv[i].slice(prefix.length), 10);
      if (isNaN(valor)) {
        return null;
      }
      return valor;
    }
  }

  return null;
}

// ------------------------------------------------------------
// El punt d'entrada del terminal i del workflow.
// ------------------------------------------------------------
async function principal() {
  // La bateria va sola: ni flux, ni GitHub, ni Claude, ni cap escriptura.
  if (process.argv.indexOf('--proves') !== -1) {
    await provaBateria();
    return;
  }

  var enSec = process.argv.indexOf('--en-sec') !== -1;

  var opcions = {
    enSec: enSec,
    ambClaude: process.argv.indexOf('--amb-claude') !== -1,
    token: process.env.GITHUB_TOKEN || '',
    clauClaude: process.env.ANTHROPIC_API_KEY || '',
    repositori: process.env.GITHUB_REPOSITORY || ''
  };

  // Els dos interruptors: només s'hi posa la clau si l'interruptor hi és, i
  // així configuracio() pot distingir «no s'ha dit res» de «--limit=0».
  var limit = nombreDeLaLiniaDOrdres(process.argv, '--limit=');
  if (limit !== null) {
    opcions.limit = limit;
  }

  var pressupost = nombreDeLaLiniaDOrdres(process.argv, '--pressupost=');
  if (pressupost !== null) {
    opcions.pressupost = pressupost;
  }

  try {
    var resultat = await sincronitzaProgramada(opcions);
    informe(resultat, enSec);
    if (process.argv.indexOf('--fitxes') !== -1) {
      escriuFitxes(resultat.noves);
    }
    if (!enSec && !traduccioEnVerd(resultat.traducio)) {
      console.error('ERROR: hi havia ' + resultat.traducio.aTraduir +
        ' files a traduir i no se n\'ha traduït cap. Mira el bloc de la ' +
        'traducció de dalt: la clau, el model o la quota.');
      process.exitCode = 1;
    }
    if (!enSec && resultat.avisos.frenat) {
      console.error('ERROR: el fre dels avisos de publicats ha saltat (D-17). ' +
        'Mira el bloc dels avisos de dalt.');
      process.exitCode = 1;
    }
  } catch (error) {
    console.error('Ha fallat: ' + error.message);
    process.exitCode = 1;
  }
}

// ------------------------------------------------------------
// Diu si la traducció ha anat prou bé per deixar el run en verd: cert si no hi
// havia res a traduir o si se n'ha traduït almenys una. Fals vol dir que hi
// havia files i cap no ha arribat a la cua (D-10): la clau no hi és, el model
// ha canviat de nom, la quota s'ha acabat a la primera, o cap resposta no és
// bona. principal() posa llavors el run en vermell a GitHub.
// ------------------------------------------------------------
function traduccioEnVerd(traducio) {
  return traducio.aTraduir === 0 || traducio.traduides > 0;
}

if (require.main === module) {
  principal();
}
