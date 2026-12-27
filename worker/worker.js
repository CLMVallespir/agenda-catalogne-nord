// ============================================================
// WORKER — «Què fas?» · l'únic servidor del projecte
//
// Té dues portes d'entrada, i totes dues acaben al mateix lloc: una
// fila pendent a `pendents.json`, que el curador revisa.
//   `email()`  (Fase 2)  — un correu a agenda@clm.cat. L'original
//                          SEMPRE acaba arxivat al Gmail.
//   `fetch()`  (Fase 3a) — el POST del webhook del formulari
//                          Typebot, amb secret compartit.
//   `scheduled()` (Fase 3b) — el digest setmanal de Brevo. És
//                          l'única porta que no escriu res enlloc:
//                          llegeix `events.json` i envia correu.
//
// EL CAMÍ D'UN CORREU, en ordre:
//   1. reenviament a l'arxiu  ← el primer de tot, i passi el que passi
//   2. postal-mime            → assumpte + cos de text + adjunts
//   3. Cloudinary             → fins a quatre cartells adjunts, ABANS de
//                               Claude, perquè el model els pugui veure
//                               (D-13). Un cartell que no puja es perd,
//                               la fila no
//   4. Claude                 → UNA crida: el text i els cartells, i
//                               torna una llista d'actes (fins a deu),
//                               cadascun amb el número del seu cartell
//   5. pendents.json          → filaSegura() per a cada acte; fora els
//                               que ja han passat i els que ja són a la
//                               cua; totes les files en un sol commit.
//                               Cap acte trobat = una fila buida amb
//                               l'avís, perquè el curador ho vegi
//
// EL CAMÍ D'UNA TRAMESA DEL FORMULARI, en ordre:
//   1. el secret de la capçalera  ← el primer de tot; si no, 403
//   2. només POST                 → qualsevol altre mètode, 405
//   3. mapa determinista          → camp a camp: el formulari ja dona
//                                   els camps separats, i el cartell
//                                   ja ha pujat a Cloudinary des del
//                                   navegador de qui l'envia
//   4. Claude                     → UNA crida, només per traduir la
//                                   descripció a la llengua que falta
//                                   i donar el títol en català (D-12).
//                                   Si falla, la fila entra igual,
//                                   amb un avís al curador
//   5. pendents.json              → filaSegura(), com el correu
//
// LA INVARIANT: cap correu no es perd mai, i cap no es perd DE VISTA
// (D-26). El reenviament a l'arxiu es fa ABANS de qualsevol altra cosa i
// no llança mai. Tot el que ve després pot fallar: l'original ja és a
// l'arxiu, i a la cua hi queda una fila d'avís perquè el curador hi vagi.
// Si el correu no ha arribat ni a l'arxiu ni a la cua —o si falta la
// variable ADRECA_ARXIU—, es REBUTJA: el remitent rep un avís de
// no-entrega i el pot tornar a enviar. L'única excepció és el sostre de
// files del dia (D-09): un correu arxivat que no hi cap no deixa fila.
// Empassar-se un correu en silenci és l'única cosa que no ens podem
// permetre.
// Res no arriba mai al web públic sense passar pel curador.
//
// EL CAMÍ DEL DIGEST, en ordre:
//   1. la porta de l'hora     ← el cron de Cloudflare és en UTC i no
//                               sap res de l'horari d'estiu: el
//                               Worker es desperta cada deu minuts
//                               entre les 13.00 i les 14.59 UTC dels
//                               dimarts, i només treballa quan a
//                               París són les 15
//   2. events.json            → per l'API de GitHub, mai de Pages
//   3. la finestra            → els actes «publicat» que comencen
//                               d'avui a d'aquí a set dies, comarca
//                               per comarca
//   4. el registre de Brevo   → a qui ja s'ha enviat el digest d'avui
//   5. un correu per persona  → transaccional, mai cap campanya
//
// LA IDEMPOTÈNCIA DEL DIGEST. No hi ha cap tercer fitxer ni cap base
// de dades on apuntar «ja enviat»: el registre d'enviaments de Brevo
// ÉS l'apunt. Cada correu surt etiquetat `digest-AAAA-MM-DD-comarca`,
// i abans d'enviar res el Worker es llegeix els enviaments d'avui i
// en fa un conjunt. Té dues conseqüències bones: la guarda és per
// PERSONA i no per dia, o sigui que una execució que es mori a mig
// camí no repeteix ningú i la següent continua per on era; i no
// s'inventa cap lloc nou on desar estat (CLAUDE.md §3). I si el
// registre NO es pot llegir, no s'envia res: val més un digest de
// menys que dos digests a tothom.
//
// SECRETS I VARIABLES. Cap valor no viu mai dins d'aquest fitxer.
// Als Secrets del tauler de Cloudflare (Worker > Settings >
// Variables and Secrets):
//   ANTHROPIC_API_KEY      (la clau de la consola d'Anthropic,
//                           platform.claude.com)
//   GITHUB_TOKEN           (gra fi, només aquest repositori, permís
//                           únic `contents: write`)
//   ADRECA_ARXIU           (el Gmail d'arxiu; ha de ser una destinació
//                           VERIFICADA a l'Email Routing, si no el
//                           reenviament falla. És Secret perquè el
//                           repositori és públic i és una adreça
//                           personal, no perquè sigui cap contrasenya.
//                           El digest de prova hi envia la mostra)
//   TYPEBOT_SECRET         (el secret compartit del webhook del
//                           formulari; el mateix valor va al bloc
//                           webhook del Typebot, dins la capçalera
//                           X-Typebot-Secret)
//   BREVO_API_KEY          (la clau d'API de Brevo; viatja només a la
//                           capçalera `api-key`, mai al registre)
//   BREVO_LIST_ROSSELLO    (l'id numèric de la llista de subscriptors
//   BREVO_LIST_CONFLENT     de cada comarca a Brevo: cinc Secrets, un
//   BREVO_LIST_VALLESPIR    per llista. No són contrasenyes, però són
//   BREVO_LIST_CAPCIR       dades del compte i el repositori és
//   BREVO_LIST_CERDANYA     públic)
// I una viu al tauler com a variable de text (no com a Secret):
//   CLOUDINARY_CLOUD_NAME  (no és secreta de cap manera: surt a l'URL
//                           de cada cartell del web públic)
//
// DESPLEGAMENT: vegeu docs/pas-fase2-worker-email.md (el correu),
// docs/pas-fase3a-worker-formulari.md (el formulari) i
// docs/pas-fase3b-worker-digest.md (el digest).
// ============================================================

import PostalMime from './postal-mime.js';

// --- El repositori. Les mateixes coordenades que curador.html ---
var GITHUB_OWNER = 'CLMVallespir';
var GITHUB_REPO = 'agenda-catalogne-nord';
var GITHUB_BRANCH = 'main';
var FITXER_PENDENTS = 'pendents.json';
var FITXER_EVENTS = 'events.json';

// Les pauses abans de cada reintent quan GitHub falla o algú altre acaba
// d'escriure, i quant s'espera cada resposta. Curtes, perquè el Typebot
// espera la resposta del formulari 60 segons i la traducció ja n'hi pot
// gastar 30.
var ESPERES_GITHUB_MS = [1000, 2000, 4000];
var TEMPS_MAXIM_GITHUB_MS = 15000;

// --- El correu que no es pot acceptar: el que llegeix el remitent ---
var TEXT_REBUIG = 'L\'agenda no ha pogut acceptar aquest correu; torna a enviar-lo més tard. · L\'agenda n\'a pas pu accepter ce message ; merci de le renvoyer plus tard.';

// El començament de l'avís que queda a la cua el dia que el sostre de D-09
// tanca la porta. També és el que diu si l'avís d'avui ja hi és.
var AVIS_PORTA_TANCADA = 'La porta del correu s\'ha tancat per avui: ja hi han entrat massa files';

// --- L'API de Claude (Anthropic) ---
// Es paga amb el crèdit mensual de l'organització, que ha de tenir un límit de despesa a la consola:
// quan s'acaba, les crides fallen en lloc de cobrar res (§3 de
// CLAUDE.md).
// El nom del model viu en UNA constant i prou. Si algun dia torna un
// 404 amb el nom del model a dins, és el cicle de vida normal
// d'Anthropic: mira quin Haiku hi ha vigent i canvia-la. Haiku i
// prou: el model següent costa vint vegades més.
var CLAUDE_MODEL = 'claude-haiku-5-5';
var CLAUDE_URL = 'https://api.anthropic.com/v1/messages';
// La versió de l'API, a la capçalera `anthropic-version`. Fixa a
// posta: una versió nova pot canviar el que torna, i es canvia a mà.
var CLAUDE_VERSIO_API = '2026-10-21';
// Els 17 camps fan menys de 2 048 tokens; la resta és per al
// pensament, que compta dins d'aquest sostre (vegeu
// demanaExtraccioClaude()). Els que no s'usen no es paguen.
var CLAUDE_MAX_TOKENS = 8192;

// Les claus de cada `acte` que ha de tornar el model: les 17 de la
// regla 4 del prompt, en el mateix ordre. L'API les fa complir
// (`output_config.format`, vegeu esquemaExtraccio()). SI LA REGLA 4 DEL PROMPT CANVIA
// DE CLAUS, AQUESTA LLISTA CANVIA AMB ELLA.
var CLAUS_EXTRACCIO = [
  'id', 'titol', 'data_inici', 'data_fi', 'hora', 'lloc', 'municipi',
  'comarca', 'categoria', 'descripcio_ca', 'descripcio_fr', 'associacio',
  'imatge_url', 'font_url', 'estat', 'data_entrada', 'periodicitat'
];

// --- Un correu, diversos actes (D-13) ---
// Els actes que s'encuen d'un sol correu, com a molt. El prompt diu el
// mateix («fins a deu»); aquí es torna a tallar per si el model no hi fa
// cas. Si en sobren, es queden els més propers en el temps.
var MAX_ACTES_PER_CORREU = 10;

// Els cartells adjunts que pugen a Cloudinary i que el model veu, com a
// molt. Cada un és una crida més al Worker (el pla gratuït en permet 50
// per execució) i uns 1 200 tokens més d'entrada a Claude.
var MAX_CARTELLS_PER_CORREU = 4;

// --- La traducció del formulari (D-12) ---
// Les claus de l'objecte que ha de tornar el model quan tradueix la
// descripció d'una tramesa del formulari. SI EL PROMPT DE TRADUCCIÓ
// CANVIA DE CLAUS, AQUESTA LLISTA CANVIA AMB ELL.
var CLAUS_TRADUCCIO_FORMULARI = ['titol', 'traduccio'];

// El temps màxim de la crida de traducció. El Typebot espera la
// resposta del Worker, i una crida penjada li faria esgotar el seu
// temps d'espera (que s'ha d'haver apujat a 60 s, vegeu
// docs/pas-fase3a-worker-formulari.md). Passat aquest temps la fila
// entra sense traducció i amb l'avís.
var TEMPS_MAXIM_TRADUCCIO_MS = 30000;

// Quant s'espera cada intent d'extreure un correu, i la pausa abans del
// segon. Sense temps màxim, una crida penjada s'emportaria el correu sense
// deixar cap avís a la cua (D-26).
var TEMPS_MAXIM_EXTRACCIO_MS = 90000;
var PAUSA_SEGON_INTENT_MS = 3000;

// Els avisos que la traducció deixa a nota_curador.
var AVIS_TRADUIT_DEL_FRANCES = 'Descripció catalana traduïda per un model a partir del francès de l\'associació. Comprova-la abans de publicar.';
var AVIS_TRADUIT_DEL_CATALA = 'Descripció francesa traduïda per un model a partir del català de l\'associació. Comprova-la abans de publicar.';
var AVIS_TRADUCCIO_FALLIDA = 'La traducció automàtica de la descripció ha fallat: completa l\'altra llengua abans de publicar.';

// --- Cloudinary: pujada sense signatura (docs/pas-3-cloudinary.md) ---
// El preset ja porta la carpeta (clm-agenda/posters) i la
// transformació d'entrada (w_800,c_limit,q_80,f_webp), que és la que
// converteix un PDF en un WebP de la primera pàgina. Aquí només cal
// el nom del cloud: cap signatura, cap secret.
var CLOUDINARY_PRESET = 'agenda-posters';

// --- El formulari Typebot: el secret compartit ---
// El bloc webhook del Typebot ha d'enviar aquesta capçalera amb el
// valor del Secret TYPEBOT_SECRET. L'URL del Worker és públic: sense
// aquesta comprovació, qualsevol que el trobés podria injectar files
// a la cua del curador.
var CAPCALERA_SECRET = 'X-Typebot-Secret';

// --- El digest setmanal de Brevo (Fase 3b) ---
// L'HORA. El cron de Cloudflare és sempre en UTC i no sap res de
// l'horari d'estiu. Les 15.00 de París són les 13.00 UTC a l'estiu i
// les 14.00 UTC a l'hivern, i no hi ha cap manera d'escriure això en
// una expressió cron. La solució més simple que ho garanteix tot
// l'any: el cron desperta el Worker cada deu minuts durant les DUES
// hores candidates, i el Worker mira quina hora és a París i se'n
// torna a dormir si no són les 15. L'expressió es configura al tauler
// (Settings -> Trigger Events -> Cron Triggers) i és una de sola:
// "*/10 13,14 * * TUE".
var HORA_DIGEST_PARIS = 15;

// Cada despertada envia com a molt aquests correus, i la següent
// —deu minuts després— continua per on era. El motiu és el límit del
// pla gratuït de Cloudflare: 50 subpeticions per execució, i cada
// correu n'és una (i unes quantes se'n van a llegir el GitHub, el
// registre de Brevo i les llistes). Amb sis despertades dins l'hora
// hi caben uns 240 correus, per sota del sostre diari de Brevo.
// Això només funciona perquè la guarda d'idempotència és per
// persona: si fos per dia, la segona despertada no enviaria res.
var MAX_ENVIAMENTS_PER_EXECUCIO = 40;

// Fins a quants dies després d'avui mira el digest. Amb set, els actes
// del dimarts següent també hi surten.
var DIES_FINESTRA = 7;

// El sostre diari de correus transaccionals del pla gratuït de Brevo
// i el llindar on val la pena deixar-ne un avís al registre. No es
// talla res: només s'avisa, perquè es pugui planificar el pas a
// campanyes abans que els enviaments comencin a fallar.
var BREVO_MAX_DIARI = 300;
var BREVO_LLINDAR_AVIS = 280;

// --- Brevo: els tres punts de l'API que fa servir el digest ---
var BREVO_ENVIA_URL = 'https://api.brevo.com/v3/smtp/email';
var BREVO_CONTACTES_URL = 'https://api.brevo.com/v3/contacts/lists/';
// El registre es llegeix per «events»: GET /v3/smtp/emails no deixa
// demanar tots els correus d'un dia, vol una adreça o una plantilla.
var BREVO_HISTORIAL_URL = 'https://api.brevo.com/v3/smtp/statistics/events';
var BREVO_PER_PAGINA = 500;

// Una pausa curta entre correus, per no atabalar l'API de Brevo.
var PAUSA_ENTRE_CORREUS_MS = 150;

// --- El remitent del digest ---
// Cap dels tres no és secret: totes dues adreces són públiques i el
// nom també. L'adreça de RESPOSTA no és agenda@clm.cat a posta:
// agenda@ va a parar al gestor email() d'aquest mateix Worker, i una
// resposta demanant la baixa hi entraria com una fila nova a la cua
// del curador. Les baixes, doncs, van a contacte@clm.cat.
var DIGEST_REMITENT_EMAIL = 'agenda@clm.cat';
var DIGEST_REMITENT_NOM = 'Agenda cultural de la Catalunya Nord';
var DIGEST_ADRECA_BAIXA = 'contacte@clm.cat';
var AGENDA_URL = 'https://agenda.clm.cat';

// Com comença l'assumpte de tots els digests.
var ASSUMPTE_DIGEST = 'Agenda cultural — ';

// --- Les cinc comarques i el que Brevo en necessita ---
// Una sola taula explícita, sense cap truc de transliteració: el nom
// de la comarca tal com surt a l'esquema, el nom del Secret que en
// guarda l'id de llista, i el tros d'etiqueta (sense accents) que
// marca els correus ja enviats.
var COMARQUES_BREVO = [
  { comarca: 'Rosselló', secret: 'BREVO_LIST_ROSSELLO', etiqueta: 'rossello' },
  { comarca: 'Conflent', secret: 'BREVO_LIST_CONFLENT', etiqueta: 'conflent' },
  { comarca: 'Vallespir', secret: 'BREVO_LIST_VALLESPIR', etiqueta: 'vallespir' },
  { comarca: 'Capcir', secret: 'BREVO_LIST_CAPCIR', etiqueta: 'capcir' },
  { comarca: 'Cerdanya', secret: 'BREVO_LIST_CERDANYA', etiqueta: 'cerdanya' }
];

// --- Els valors permesos dels dos camps d'enumeració (CLAUDE.md §4) ---
var COMARCA_VALUES = ['Rosselló', 'Conflent', 'Vallespir', 'Capcir', 'Cerdanya'];
var CATEGORIA_VALUES = [
  'Música',
  'Teatre',
  'Dansa i ball',
  'Conferència',
  'Exposició',
  'Mercat',
  'Cinema',
  'Taller',
  'Activitat infantil',
  'Patrimoni i tradicions',
  'Concentració',
  'Esports',
  'Vida associativa'
];

// El prompt d'extracció. És una còpia LITERAL de
// prompts/extract-event.txt, que n'és el mestre llegible i provable.
// Si en canvies un, canvia l'altre: han de dir exactament el mateix.
// Acaba amb la línia "CORREU:"; el text del correu s'afegeix després.
// (L'únic caràcter escapat aquí baix és la tanca markdown ```, que
// s'escriu \`\`\` perquè aquest text viu entre cometes invertides.)
var EXTRACTION_PROMPT = `Ets un extractor de dades per a l'agenda cultural de la Catalunya Nord. Llegeixes el correu electrònic que hi ha al final d'aquest missatge, després de la línia "CORREU:", i els cartells que hi van adjunts, i en retreus la informació de cada esdeveniment cultural que anuncien.

DATA DE REFERÈNCIA
Avui és: {{AVUI}}
Fes servir aquesta data únicament per deduir l'any quan el correu esmenta una data sense any: tria la pròxima ocurrència futura d'aquesta data.

CARTELLS
Cartells adjunts a aquest correu: {{CARTELLS}}.
Mira'ls sencers: un cartell pot anunciar un acte que el text del correu no esmenta, i aquell acte també compta.

FORMAT DE RESPOSTA — REGLES ABSOLUTES
1. Respon NOMÉS amb un objecte JSON vàlid. Cap text abans ni després. Cap explicació. Cap bloc de codi markdown (res de \`\`\`).
2. L'objecte té una sola clau, "esdeveniments": una llista amb un element per esdeveniment. Cada element té dues claus, "cartell" i "acte".
3. "cartell" és el número del cartell adjunt que anuncia aquest esdeveniment ("1", "2"…), o cadena buida "" si cap cartell no l'anuncia. Un mateix cartell pot anar amb diversos esdeveniments, per exemple el programa d'un mes.
4. "acte" és un objecte que conté exactament aquestes 17 claus, totes presents sempre, en aquest ordre:
   id, titol, data_inici, data_fi, hora, lloc, municipi, comarca, categoria, descripcio_ca, descripcio_fr, associacio, imatge_url, font_url, estat, data_entrada, periodicitat
5. Tots els valors són cadenes de text (strings).
6. Si no pots determinar un camp amb certesa a partir del correu o dels cartells, el seu valor és una cadena buida "". No facis servir mai null. No ometis mai cap clau. No inventis mai cap dada.
7. Si el correu no anuncia cap esdeveniment, la llista és buida.

QUÈ ÉS UN ESDEVENIMENT
- Un acte obert al públic, amb una data o una periodicitat. Un element de la llista per acte.
- Un correu o un butlletí en pot anunciar diversos: extreu-los tots, fins a deu. Si n'anuncia més de deu, queda't amb els deu més propers en el temps.
- No extreguis els actes que ja han passat: els repassos i els resums («el mes passat…», «retour sur…») no són esdeveniments.
- Un cicle amb sessions en dates diferents (un cicle de cinema, unes jornades amb una conferència cada dia) dona un esdeveniment per sessió.
- Una activitat que es repeteix amb regularitat (un curs setmanal, un mercat de cada dissabte) és un sol esdeveniment, amb la regularitat al camp periodicitat.
- Un mateix acte que surt dues vegades (al text i al cartell, per exemple) és un sol esdeveniment.

CAMPS QUE HAS D'EXTREURE
- titol: títol de l'esdeveniment, en català. Si el correu el dona en francès, escriu-lo en català, però conserva els noms propis (grups, obres, llocs) tal com apareixen.
- data_inici: format AAAA-MM-DD.
- data_fi: format AAAA-MM-DD. Si l'esdeveniment dura un sol dia, el mateix valor que data_inici.
- hora: format HH:MM (24 hores). Cadena buida si dura tot el dia o si el correu no ho indica.
- lloc: nom del local o de l'espai (per exemple: "Sala polivalent", "Església de Sant Pere", "Plaça de la República").
- municipi: nom del municipi, en la forma catalana si la coneixes (per exemple: "Perpinyà", "Prada", "Ceret").
- comarca: NOMÉS una d'aquestes cinc, escrita exactament així: Rosselló, Conflent, Vallespir, Capcir, Cerdanya. Dedueix-la del municipi només si la correspondència és clara i segura. Si tens cap dubte, cadena buida.
- categoria: NOMÉS una d'aquestes tretze, escrita exactament així: Música, Teatre, Dansa i ball, Conferència, Exposició, Mercat, Cinema, Taller, Activitat infantil, Patrimoni i tradicions, Concentració, Esports, Vida associativa. Si cap no encaixa clarament, cadena buida.
- descripcio_ca: de 2 a 4 frases en català. Redacta-la tu directament en català natural i correcte a partir de la informació del correu i del cartell; no facis una traducció literal del francès. To informatiu i acollidor, sense exclamacions publicitàries. No hi afegeixis informació que el correu o el cartell no donin.
- descripcio_fr: traducció francesa fidel de descripcio_ca, també de 2 a 4 frases.
- associacio: nom de l'entitat o associació organitzadora.
- periodicitat: si el correu diu que l'esdeveniment es repeteix amb regularitat (un curs setmanal, un mercat de cada dissabte, un taller de cada dimarts), escriu-ho en una frase curta i natural en català (per exemple: "cada dissabte al matí", "els dijous a les 18h"). Si l'acte és puntual o el correu no ho diu amb claredat, cadena buida "". No inventis mai cap periodicitat que el correu no digui.

CAMPS QUE NO HAS D'OMPLIR MAI
- id, imatge_url, font_url, estat, data_entrada: retorna sempre cadena buida "". Aquests camps els omple el sistema, no tu.

EXEMPLE DE RESPOSTA (només per il·lustrar el format; no copiïs aquestes dades)
{
  "esdeveniments": [
    {
      "cartell": "1",
      "acte": {
        "id": "",
        "titol": "Ball de la festa major",
        "data_inici": "2026-09-14",
        "data_fi": "2026-09-14",
        "hora": "18:30",
        "lloc": "Plaça del Firal",
        "municipi": "Prats de Molló",
        "comarca": "Vallespir",
        "categoria": "Dansa i ball",
        "descripcio_ca": "La festa major de Prats de Molló es tanca amb un ball obert a tothom a la plaça del Firal. L'orquestra local farà ballar petits i grans fins a mitjanit. L'entrada és gratuïta.",
        "descripcio_fr": "La fête patronale de Prats-de-Mollo se termine par un bal ouvert à tous sur la place du Firal. L'orchestre local fera danser petits et grands jusqu'à minuit. L'entrée est gratuite.",
        "associacio": "Comitè de festes de Prats de Molló",
        "imatge_url": "",
        "font_url": "",
        "estat": "",
        "data_entrada": "",
        "periodicitat": ""
      }
    }
  ]
}

CORREU:
`;

// El prompt de traducció del formulari (D-12). NO és el prompt
// d'extracció ni el de l'Action: aquell treu disset camps d'un correu,
// el de l'Action reescriu el francès cru de l'ADT66; aquest TRADUEIX el
// text que una associació ja ha escrit, sense reescriure'l. Les regles
// dels noms propis i dels pobles venen de les lliçons de l'Action
// (NOTES.md, «La Menera» / «Le Tech»). La fitxa s'enganxa darrere de
// la línia `FITXA:`, com el correu darrere de `CORREU:`.
var PROMPT_TRADUCCIO_FORMULARI = [
  'Ets el traductor de l\'agenda cultural «Què fas?» de la Catalunya Nord, que es publica en català i en francès.',
  'Una associació ha omplert el formulari de l\'agenda i n\'ha escrit la descripció en una sola llengua. La teva feina és traduir aquesta descripció a l\'altra llengua i donar el títol de l\'acte en català. Res més.',
  '',
  'FORMAT DE RESPOSTA — REGLES ABSOLUTES',
  '1. Respon NOMÉS amb un objecte JSON vàlid, amb exactament aquestes 2 claus: titol, traduccio. Tots dos valors són cadenes de text.',
  '2. Cap text abans ni després, cap explicació, cap bloc de codi markdown.',
  '',
  'ELS DOS CAMPS',
  '- titol: el títol de l\'acte en català. Si el TÍTOL que reps ja és en català, copia\'l lletra per lletra, sense corregir-lo ni millorar-lo. Si és en francès, tradueix-lo, llevat del que sigui nom propi (regla de sota). Mai tot en majúscules.',
  '- traduccio: la DESCRIPCIÓ traduïda a la LLENGUA DE DESTINACIÓ. Traducció fidel: la mateixa informació, ni més ni menys, en el mateix ordre. No resumeixis, no hi afegeixis res, no la milloris. Si porta horaris, preus o adreces, tradueix-los també: són de l\'associació.',
  '',
  'LA LLENGUA HA DE SER DE DEBÒ',
  '- En català: cap paraula ni expressió francesa sense traduir dins d\'una frase catalana, i formes catalanes de debò, no calcs del francès: «saveurs du terroir» és «sabors de la terra».',
  '- En francès: un francès correcte i natural, no un calc del català.',
  '- El to és el de l\'original. No hi posis exclamacions ni crides al lector que l\'original no porti.',
  '',
  'ELS NOMS PROPIS NO ES TRADUEIXEN MAI',
  '- Un nom propi es copia tal com surt: noms de grup, de companyia, d\'artista, de festival, de sala, d\'associació, títols d\'obra, i noms de lloc com masos, rius, serres o barris.',
  '- Els pobles de la Catalunya Nord tenen una forma catalana i una de francesa (Perpinyà · Perpignan, Prada · Prades, Ceret · Céret): fes servir la de la llengua en què escrius, i si no la saps del cert, copia la que surt al text. Mai no canviïs un poble per un altre: «La Menera» no és «Le Tech».',
  '- Una descripció genèrica amb majúscules («Forum des Associations», «Marché de Noël») no és cap nom propi: diu què és l\'acte, no com es diu, i es tradueix.',
  '',
  'NO INVENTIS RES',
  'Tradueix només el que diu la DESCRIPCIÓ. No hi afegeixis el poble, la data, l\'hora ni res que només surti al TÍTOL o al MUNICIPI. Si la DESCRIPCIÓ és il·legible o no és ni en català ni en francès, torna traduccio com a cadena buida.',
  '',
  'EXEMPLE DE RESPOSTA (només per il·lustrar el format; no copiïs aquestes dades)',
  '{"titol":"Castanyada de l\'escola","traduccio":"L\'associació de pares organitza una castanyada al pati de l\'escola. Hi haurà castanyes torrades, música i jocs per a la mainada. L\'entrada és lliure."}',
  '',
  'FITXA:'
].join('\n');

// ============================================================
// EL GESTOR
// ============================================================

export default {
  // ------------------------------------------------------------
  // Un correu rebut a agenda@clm.cat. Arxiva primer, analitza
  // després. No torna res i no llança mai: si alguna cosa peta, el
  // correu ja és a l'arxiu i a la cua en queda un avís (D-26).
  // ------------------------------------------------------------
  async email(message, env, ctx) {
    // Sense adreça d'arxiu no hi ha manera de desar l'original, i
    // empassar-se un correu en silenci és l'única cosa que no ens
    // podem permetre. Val més rebutjar-lo: el remitent rep un avís de
    // no-entrega amb el text de sota i el pot tornar a enviar quan la
    // configuració estigui posada. És un rebuig PERMANENT (un 5xx):
    // el servidor del remitent no ho reintentarà sol, ho ha de fer la
    // persona — per això el text li diu què fer.
    if (!env.ADRECA_ARXIU) {
      console.log('email(): falta la variable ADRECA_ARXIU. Rebutjo el correu en comptes d\'empassar-me\'l.');
      message.setReject(TEXT_REBUIG);
      return;
    }

    // PRIMER de tot, l'arxiu. Aquest ordre és la invariant de la
    // Fase 2: si reenviéssim al final, un error a mig camí (o un
    // límit de CPU) deixaria el correu sense cap còpia enlloc.
    var arxivat = await reenviaAArxiu(message, env);
    var encuat = await encuaCorreu(message, env, arxivat);

    // Ni a l'arxiu ni a la cua: ningú no en sabria res. El remitent ho ha
    // de saber, i és l'únic que el pot tornar a enviar.
    if (!arxivat && !encuat) {
      console.log('email(): ni arxivat ni encuat. Rebutjo el correu perquè el remitent ho sàpiga.');
      message.setReject(TEXT_REBUIG);
    }
  },

  // ------------------------------------------------------------
  // Una petició HTTP. L'única que s'accepta és el POST del webhook
  // del formulari Typebot, amb el secret compartit a la capçalera.
  // Torna sempre una Response, també quan rebutja.
  // ------------------------------------------------------------
  async fetch(request, env, ctx) {
    // EL SECRET PRIMER, abans de mirar res més: ni el mètode, ni el
    // cos, ni res. L'URL del Worker és públic, i qui no porta el
    // secret no ha de saber ni què hi ha darrere ni per què l'hem
    // rebutjat: rep un 403 pelat. El motiu real va al registre, que
    // és on el mira el propietari.
    if (!secretCorrecte(request, env)) {
      return respostaJson(403, { ok: false, error: 'no autoritzat' });
    }

    // Només POST (docs/pas-fase3a-worker-formulari.md). Aquí ja sabem que qui pregunta
    // porta el secret, o sigui que sí que li podem dir la veritat:
    // un 405 li estalvia mitja tarda de buscar on és l'error.
    if (request.method !== 'POST') {
      console.log('fetch(): mètode ' + request.method + ' rebutjat; només POST.');
      return respostaJson(405, { ok: false, error: 'només POST' });
    }

    // LA PORTA DE PROVA DEL DIGEST (Fase 3b). Mateix secret i mateix
    // POST que el formulari; només hi ha una marca a l'URL. Envia el
    // digest d'avui NOMÉS a l'adreça d'arxiu, amb una etiqueta de
    // prova que no toca ni consulta la guarda del digest de debò.
    // Existeix perquè, si no, l'única manera de provar la Fase 3b
    // seria esperar el dimarts a les tres de la tarda.
    var url = new URL(request.url);
    if (url.searchParams.get('digest') === 'prova') {
      return await respostaDigestDeProva(request, env);
    }

    return await respostaDelFormulari(request, env);
  },

  // ------------------------------------------------------------
  // El despertador setmanal del digest. El cron de Cloudflare és en
  // UTC, així que el Worker es desperta cada deu minuts durant les
  // dues hores que poden ser les 15.00 de París (13.00 UTC a l'estiu,
  // 14.00 a l'hivern) i només treballa quan de debò ho són. No torna
  // res i no llança mai: el que falli queda al registre.
  // ------------------------------------------------------------
  async scheduled(event, env, ctx) {
    var ara = new Date(event.scheduledTime);
    var hora = horaDeParis(ara);
    if (hora !== HORA_DIGEST_PARIS) {
      console.log('scheduled(): a París són les ' + hora + ', no les ' + HORA_DIGEST_PARIS + '. Cap digest.');
      return;
    }

    try {
      await enviaDigestSetmanal(env, ara);
    } catch (error) {
      console.log('scheduled(): el digest d\'aquesta setmana ha fallat: ' + error.message);
    }
  }
};

// ------------------------------------------------------------
// Reenvia el correu original al Gmail d'arxiu. NO LLANÇA MAI: un
// arxiu que falla es registra i prou, perquè el gestor ha de
// continuar igualment. Torna cert si s'ha reenviat.
// ------------------------------------------------------------
async function reenviaAArxiu(message, env) {
  // Que l'adreça hi sigui, ja ho ha comprovat email(): si faltés, el
  // correu s'hauria rebutjat i aquí no hi arribaríem.
  var adreca = env.ADRECA_ARXIU;

  try {
    await message.forward(adreca);
    return true;
  } catch (error) {
    // Causa més probable: l'adreça no és una destinació verificada
    // a l'Email Routing de Cloudflare.
    console.log('reenviaAArxiu(): el reenviament ha fallat: ' + error.message);
    return false;
  }
}

// ------------------------------------------------------------
// Afegeix un text a la nota_curador de la fila, separat per un espai.
// ------------------------------------------------------------
function afegeixNota(fila, text) {
  if (typeof fila.nota_curador === 'string' && fila.nota_curador !== '') {
    fila.nota_curador = fila.nota_curador + ' ' + text;
  } else {
    fila.nota_curador = text;
  }
}

// ------------------------------------------------------------
// Diu si l'URL és del Cloudinary de l'agenda (el nom del cloud).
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
// L'amfitrió d'una URL per al registre; mai l'URL sencer.
// ------------------------------------------------------------
function amfitrioDeLUrl(url) {
  try {
    return new URL(url).hostname;
  } catch (error) {
    return 'URL no vàlid';
  }
}

// ------------------------------------------------------------
// Si la data de fi és anterior a la d'inici, avisa el curador.
// ------------------------------------------------------------
function avisaDatesInvertides(fila) {
  if (fila.data_inici !== '' && fila.data_fi !== '' && fila.data_fi < fila.data_inici) {
    afegeixNota(fila, 'Atenció: la data de fi és anterior a la d\'inici. Corregeix-la abans de publicar.');
  }
}

// ------------------------------------------------------------
// Passa un correu a la cua. Si res del camí falla —el model, GitHub, el
// MIME—, hi deixa una fila d'avís perquè el curador vagi a l'arxiu
// (D-26). No llança mai. Torna cert si el contingut del correu és a la cua,
// o si no hi havia res per encuar-hi.
//
// Un correu que no s'ha pogut arxivar no deixa cap avís: no hi hauria cap
// original per anar a mirar. email() el rebutja.
// ------------------------------------------------------------
async function encuaCorreu(message, env, arxivat) {
  var assumpte = '(no s\'ha pogut llegir)';
  try {
    var correu = await PostalMime.parse(message.raw);
    assumpte = assumpteNet(correu);
    return await processaCorreu(correu, env, arxivat);
  } catch (error) {
    console.log('encuaCorreu(): no he pogut fer la fila d\'aquest correu: ' + error.message);
    if (arxivat) {
      await deixaAvisALaCua('Aquest correu no s\'ha pogut passar a la cua (' + motiuCurt(error) +
        '). Mira l\'original a l\'arxiu: «' + assumpte + '». Si és un acte, entra\'l pel formulari.', env);
    }
    return false;
  }
}

// ------------------------------------------------------------
// Una fila buida a la cua amb un avís per al curador, dins del sostre de
// files del dia (D-09): una riuada de correus trencats no ha de poder omplir
// la cua. No llança mai: si tampoc no s'hi pot escriure, queda al registre.
// No torna res.
// ------------------------------------------------------------
async function deixaAvisALaCua(avis, env) {
  var fila = filaSegura(construeixFila({}, ''), 'correu');
  afegeixNota(fila, avis);
  try {
    var decisio = await decideixAdmissio('', env.GITHUB_TOKEN);
    if (!decisio.admesa) {
      console.log('deixaAvisALaCua(): sense avís propi: ' + decisio.motiu);
      await avisaPortaTancada(decisio, env);
      return;
    }
    await afegeixAPendents([fila], env.GITHUB_TOKEN, 'correu');
  } catch (error) {
    console.log('deixaAvisALaCua(): l\'avís tampoc no s\'ha pogut escriure: ' + error.message);
  }
}

// ------------------------------------------------------------
// Diu al curador, un sol cop al dia, que el sostre de D-09 ha tancat la porta i
// que hi ha correus que només són a l'arxiu. Una fila i prou: una riuada no ha
// d'omplir la cua per aquí. No llança mai i no torna res.
// ------------------------------------------------------------
async function avisaPortaTancada(decisio, env) {
  var avui = new Date().toISOString().slice(0, 10);
  for (var i = 0; i < decisio.cua.length; i++) {
    var vella = decisio.cua[i] || {};
    if (String(vella.data_entrada).slice(0, 10) === avui &&
        String(vella.nota_curador).indexOf(AVIS_PORTA_TANCADA) === 0) {
      return;
    }
  }

  var fila = filaSegura(construeixFila({}, ''), 'correu');
  afegeixNota(fila, AVIS_PORTA_TANCADA + ' (' + MAX_FILES_PORTES_PER_DIA +
    ' files). Els correus que arribin fins demà només són a l\'arxiu: mira\'ls allà.');
  try {
    await afegeixAPendents([fila], env.GITHUB_TOKEN, 'correu');
  } catch (error) {
    console.log('avisaPortaTancada(): no he pogut escriure l\'avís: ' + error.message);
  }
}

// ------------------------------------------------------------
// La primera frase d'un error, per a una nota: pendents.json és públic, i el
// detall sencer que torna un servei no hi ha d'anar. Sense claudàtors, com
// tota nota_curador. Torna el text.
// ------------------------------------------------------------
function motiuCurt(error) {
  var frase = String(error.message).split('. ')[0];
  frase = frase.replace(/[\[\]]/g, '').replace(/\s+/g, ' ').replace(/\.$/, '').trim();
  return talla(frase, 120);
}

// ------------------------------------------------------------
// El correu, ja llegit, a files a la cua: una per acte (D-13). Llança si
// res del camí falla; encuaCorreu() ho recull. Torna cert si el contingut
// és a la cua o no hi havia res per encuar, i fals si el correu no s'ha
// admès (D-09).
// ------------------------------------------------------------
async function processaCorreu(correu, env, arxivat) {
  var textCorreu = textDelCorreu(correu);
  var adjunts = cartellsAdjunts(correu);

  // Un correu sense gens de text no es pot analitzar: seria una crida a
  // Claude llençada. Si porta un cartell, el curador l'ha d'anar a mirar;
  // si no porta res, no hi ha res a mirar.
  if (textCorreu === '') {
    if (adjunts.length === 0) {
      console.log('processaCorreu(): correu buit. Sense fila.');
      return true;
    }
    throw new Error('no porta cap text, només adjunts.');
  }

  // LA PORTA, ABANS DE PAGAR RES (D-09): llegir la cua, admetre, i
  // només llavors cridar Claude. Un correu no admès ja és a l'arxiu.
  var decisio = await decideixAdmissio(textCorreu, env.GITHUB_TOKEN);
  if (decisio.admesa === false) {
    console.log('processaCorreu(): no admès: ' + decisio.motiu + ' Sense fila.');
    await avisaPortaTancada(decisio, env);
    return false;
  }

  // Els cartells PRIMER, Claude després (D-13): el model els ha de
  // veure per saber quin va amb quin acte, i els veu per l'URL de
  // Cloudinary. Si l'extracció falla, els cartells pujats queden
  // orfes a Cloudinary: és el preu acceptat.
  var urlsCartells = await pujaCartells(adjunts, env.CLOUDINARY_CLOUD_NAME);

  // L'avui de París i no el d'UTC: entre mitjanit i les dues, «dissabte» o
  // «demà» caurien un dia abans.
  var avui = dataDeParis(new Date());
  var resposta = await demanaExtraccioClaude(decisio.text, urlsCartells, env.ANTHROPIC_API_KEY, avui);
  var elements = elementsDeLaResposta(resposta);

  // CAP ACTE TROBAT: una fila buida amb l'avís, no res. Pot ser una
  // confirmació de subscripció o un correu bo mal llegit, i només el
  // curador ho pot dir; sense fila no ho veuria ningú.
  if (elements.length === 0) {
    var buida = filaSegura(construeixFila({}, ''), 'correu');
    afegeixNota(buida, 'El model no hi ha trobat cap acte. Mira l\'original a l\'arxiu: «' +
      assumpteNet(correu) + '».');
    afegeixAvisosDelCorreu(buida, decisio.avis, urlsCartells, []);
    await afegeixAPendents([buida], env.GITHUB_TOKEN, 'correu');
    console.log('processaCorreu(): cap acte trobat. Fila buida afegida a la cua.');
    // La fila buida envia el curador a l'arxiu: si l'original no hi és, el
    // contingut del correu no és enlloc.
    return arxivat;
  }

  // Cada acte surt per filaSegura(): divuit camps, els sostres, el
  // títol d'una línia (va al missatge del commit) i les dates.
  var files = [];
  var cartellsUsats = [];
  for (var i = 0; i < elements.length; i++) {
    var numero = numeroDeCartell(elements[i].cartell, urlsCartells.length);
    var imatgeUrl = '';
    if (numero > 0) {
      imatgeUrl = urlsCartells[numero - 1];
      cartellsUsats.push(numero);
    }
    var fila = filaSegura(construeixFila(elements[i].acte, imatgeUrl), 'correu');
    avisaDatesInvertides(fila);
    if (numero > 0 && (urlsCartells.length > 1 || elements.length > 1)) {
      afegeixNota(fila, 'El model hi ha posat el cartell ' + numero + ' del correu: comprova que és el d\'aquest acte.');
    }
    files.push(fila);
  }

  var triades = triaFilesDelCorreu(files, decisio.cua, decisio.lloc, avui);
  if (triades.files.length === 0) {
    console.log('processaCorreu(): ' + triades.motiu + ' Cap fila nova.');
    return true;
  }

  for (var j = 0; j < triades.files.length; j++) {
    var triada = triades.files[j];
    if (elements.length > 1) {
      afegeixNota(triada, 'Correu amb ' + elements.length + ' actes (' + (j + 1) + ' de ' +
        triades.files.length + ' encuats).');
    }
    if (triades.motiu !== '') {
      afegeixNota(triada, triades.motiu);
    }
  }
  // Els avisos que són del correu i no de cap acte (el text tallat, els
  // cartells que no han anat enlloc) van a la primera fila i prou.
  afegeixAvisosDelCorreu(triades.files[0], decisio.avis, urlsCartells, cartellsUsats);
  if (!arxivat) {
    afegeixNota(triades.files[0], 'L\'original NO és a l\'arxiu: el reenviament ha fallat.');
  }

  await afegeixAPendents(triades.files, env.GITHUB_TOKEN, 'correu');
  console.log('processaCorreu(): ' + triades.files.length + ' files afegides a la cua.');
  return true;
}

// ------------------------------------------------------------
// Els avisos d'un correu que no són de cap acte: el text tallat per
// admetEntrada(), i cada cartell que el model no ha posat a cap acte,
// amb el seu URL perquè el curador el pugui fer servir. Modifica la
// fila; no torna res.
// ------------------------------------------------------------
function afegeixAvisosDelCorreu(fila, avisAdmissio, urlsCartells, cartellsUsats) {
  if (avisAdmissio !== '') {
    afegeixNota(fila, avisAdmissio);
  }
  for (var i = 0; i < urlsCartells.length; i++) {
    var numero = i + 1;
    if (cartellsUsats.indexOf(numero) === -1) {
      afegeixNota(fila, 'El cartell ' + numero + ' del correu no s\'ha posat a cap acte: ' + urlsCartells[i]);
    }
  }
}

// ------------------------------------------------------------
// L'assumpte del correu per a una nota: una línia, sense claudàtors
// (filaSegura() no en deixa cap a nota_curador) i curt. Torna el text.
// ------------------------------------------------------------
function assumpteNet(correu) {
  var assumpte = '';
  if (correu.subject) {
    assumpte = String(correu.subject);
  }
  assumpte = assumpte.replace(/[\[\]]/g, '').replace(/\s+/g, ' ').trim();
  if (assumpte === '') {
    return '(sense assumpte)';
  }
  return talla(assumpte, 150);
}

// ------------------------------------------------------------
// La llista d'actes de la resposta del model, cadascun com a
// { cartell, acte }. Un element que no sigui un objecte amb un `acte`
// objecte es llença; si n'hi ha més de MAX_ACTES_PER_CORREU, es queden
// els primers (triaFilesDelCorreu() ja ordena per data després).
// Torna la llista, buida si el model no n'ha trobat cap.
// ------------------------------------------------------------
function elementsDeLaResposta(resposta) {
  var llista = resposta.esdeveniments;
  if (!Array.isArray(llista)) {
    throw new Error('la resposta del model no porta la llista «esdeveniments».');
  }

  var elements = [];
  for (var i = 0; i < llista.length; i++) {
    var element = llista[i];
    if (element === null || typeof element !== 'object') {
      continue;
    }
    if (element.acte === null || typeof element.acte !== 'object' || Array.isArray(element.acte)) {
      continue;
    }
    elements.push({ cartell: campText(element, 'cartell'), acte: element.acte });
    if (elements.length === MAX_ACTES_PER_CORREU) {
      break;
    }
  }
  return elements;
}

// ------------------------------------------------------------
// El número de cartell que ha dit el model, si és un dels que hi ha
// ("1" fins a `quants`). Torna el número, o 0 si no n'hi ha cap de bo.
// ------------------------------------------------------------
function numeroDeCartell(text, quants) {
  for (var numero = 1; numero <= quants; numero++) {
    if (text === String(numero)) {
      return numero;
    }
  }
  return 0;
}

// ------------------------------------------------------------
// De les files d'un correu, les que s'encuen: fora les que ja han
// passat (esCaducada()), fora les que ja són a la cua o que el mateix
// correu repeteix (jaHiEs()), i com a molt `lloc` files, les més
// properes en el temps. Una fila que repeteix un acte `publicat` amb
// una altra hora, un altre lloc o una altra data de fi SÍ que entra,
// amb un avís: és un possible canvi (canvisDUnPublicat()). Torna
// { files, motiu }: `motiu` diu què s'ha deixat fora, o "" si res.
// ------------------------------------------------------------
function triaFilesDelCorreu(files, cua, lloc, avui) {
  var queden = [];
  var passades = 0;
  var repetides = 0;

  for (var i = 0; i < files.length; i++) {
    var canvis = canvisDUnPublicat(files[i], cua);
    if (esCaducada(files[i], avui)) {
      passades++;
    } else if (canvis !== '' && !jaHiEs(files[i], queden)) {
      afegeixNota(files[i], 'Possible canvi d\'un acte publicat: ' + canvis + '. ' +
        'Corregeix l\'acte publicat (els que duren, a «Activitats recurrents») i ' +
        'rebutja aquesta fila. No la publiquis: seria un duplicat.');
      queden.push(files[i]);
    } else if (portaElCartellDeLEntitat(files[i], cua) && !jaHiEs(files[i], queden)) {
      afegeixNota(files[i], 'Aquest acte ja hi és, de l\'ADT66, i això porta el cartell de l\'entitat. ' +
        'Si és publicat, completa\'l amb aquesta fila; si encara és a la cua, publica aquesta i rebutja l\'altra.');
      queden.push(files[i]);
    } else if (jaHiEs(files[i], cua) || jaHiEs(files[i], queden)) {
      repetides++;
    } else {
      queden.push(files[i]);
    }
  }

  queden.sort(comparaPerDataInici);
  var sobrants = 0;
  if (queden.length > lloc) {
    sobrants = queden.length - lloc;
    queden = queden.slice(0, lloc);
  }

  var parts = [];
  if (passades > 0) {
    parts.push(passades + ' ja havien passat');
  }
  if (repetides > 0) {
    parts.push(repetides + ' ja eren a la cua');
  }
  if (sobrants > 0) {
    parts.push(sobrants + ' no hi cabien pel sostre del dia (l\'original és a l\'arxiu)');
  }

  var motiu = '';
  if (parts.length > 0) {
    motiu = 'Del mateix correu, ' + parts.join(', ') + '.';
  }
  return { files: queden, motiu: motiu };
}

// ------------------------------------------------------------
// Si la fila és un acte `publicat` de la cua (mateix id, títol i
// municipi) amb una altra hora, un altre lloc o una altra data de fi,
// torna els canvis com a text («hora: «09:00» → «10:00»»); si no, "".
// Les descripcions no es comparen: el model les escriu diferent cada
// cop, i un butlletí que repeteix l'acte tal qual no ha d'entrar.
// ------------------------------------------------------------
function canvisDUnPublicat(fila, cua) {
  for (var i = 0; i < cua.length; i++) {
    var altra = cua[i] || {};
    if (altra.estat === 'publicat' && altra.id === fila.id && altra.titol === fila.titol &&
        altra.municipi === fila.municipi && fila.id !== '') {
      var parts = [];
      var camps = ['hora', 'lloc', 'data_fi'];
      for (var j = 0; j < camps.length; j++) {
        if (fila[camps[j]] !== '' && fila[camps[j]] !== altra[camps[j]]) {
          parts.push(camps[j] + ': «' + altra[camps[j]] + '» → «' + fila[camps[j]] + '»');
        }
      }
      return parts.join('; ');
    }
  }
  return '';
}

// ------------------------------------------------------------
// Diu si la fila porta el cartell d'un acte que ja és a la cua, en qualsevol
// estat, i que només ha vingut de l'ADT66. És la manera que té una entitat de
// fer arribar el cartell d'un acte que ja tenim sense (D-32): si es llencés com
// a repetida, no ho sabria ningú.
// ------------------------------------------------------------
function portaElCartellDeLEntitat(fila, cua) {
  if (fila.imatge_url === '') {
    return false;
  }
  var iguals = cua.filter(function (altra) {
    return jaHiEs(fila, [altra]);
  });
  return iguals.length > 0 && iguals.every(function (altra) {
    return String(altra.nota_curador || '').indexOf(MARCA_ADT66) !== -1;
  });
}

// ------------------------------------------------------------
// Diu si la fila ja és a la llista, sigui quin sigui l'estat: mateix
// id, mateix títol i mateix municipi (CLAUDE.md §4). Exacte i prou: el
// que no coincideixi del tot s'encua, i el curador el resol.
// ------------------------------------------------------------
function jaHiEs(fila, llista) {
  if (fila.id === '' && fila.titol === '') {
    return false;
  }
  for (var i = 0; i < llista.length; i++) {
    var altra = llista[i] || {};
    if (altra.id === fila.id && altra.titol === fila.titol && altra.municipi === fila.municipi) {
      return true;
    }
  }
  return false;
}

// ------------------------------------------------------------
// Ordre per data d'inici, i les files sense data al final. Per a sort().
// ------------------------------------------------------------
function comparaPerDataInici(a, b) {
  if (a.data_inici === b.data_inici) {
    return 0;
  }
  if (a.data_inici === '') {
    return 1;
  }
  if (b.data_inici === '') {
    return -1;
  }
  if (a.data_inici < b.data_inici) {
    return -1;
  }
  return 1;
}

// ============================================================
// EL FORMULARI (TYPEBOT)
// ============================================================

// ------------------------------------------------------------
// El secret compartit de la capçalera. Torna cert només si el
// Worker té el secret configurat I la petició porta el mateix
// valor. No registra mai el valor de cap dels dos.
// ------------------------------------------------------------
function secretCorrecte(request, env) {
  var esperat = env.TYPEBOT_SECRET;

  // Sense secret configurat, la porta queda tancada per a tothom.
  // Sembla exagerat i no ho és: l'alternativa —acceptar-ho tot
  // mentre falti el secret— obriria la cua al primer que trobés
  // l'URL, i justament el dia que la configuració no és a lloc.
  if (!esperat) {
    console.log('secretCorrecte(): falta el Secret TYPEBOT_SECRET. Rebutjo tota petició fins que hi sigui.');
    return false;
  }

  var rebut = request.headers.get(CAPCALERA_SECRET);
  if (rebut === null) {
    console.log('secretCorrecte(): petició sense la capçalera ' + CAPCALERA_SECRET + '.');
    return false;
  }

  if (rebut !== esperat) {
    console.log('secretCorrecte(): la capçalera ' + CAPCALERA_SECRET + ' no coincideix.');
    return false;
  }

  return true;
}

// ------------------------------------------------------------
// El POST del formulari, de JSON a fila a la cua. Qui la crida ja
// ha comprovat el secret i el mètode. No llança: torna sempre la
// Response que toca, i registra el detall de tot el que falla.
// ------------------------------------------------------------
async function respostaDelFormulari(request, env) {
  var cos = null;
  try {
    cos = await request.json();
  } catch (error) {
    console.log('respostaDelFormulari(): el cos no és JSON vàlid: ' + error.message);
    return respostaJson(400, { ok: false, error: 'el cos ha de ser un objecte JSON' });
  }

  // Un JSON vàlid també pot ser una llista, un número o null, i
  // d'aquests campText() en trauria bestieses. Només un objecte val.
  if (cos === null || typeof cos !== 'object' || Array.isArray(cos)) {
    console.log('respostaDelFormulari(): el cos és JSON, però no és un objecte.');
    return respostaJson(400, { ok: false, error: 'el cos ha de ser un objecte JSON' });
  }

  var fila = construeixFilaFormulari(cos);

  // Una tramesa sense títol ni data no és cap esdeveniment: seria
  // una fila buida per revisar. El correu fa servir un llindar més
  // baix (només rebutja un correu sense text): les portes manuals
  // són permissives a posta (D-04).
  if (fila.titol === '' && fila.data_inici === '') {
    console.log('respostaDelFormulari(): tramesa sense títol ni data. Cap fila.');
    return respostaJson(400, { ok: false, error: 'cal com a mínim un títol o una data' });
  }

  // El sostre de files del dia (D-09), comptat a la cua, ABANS de pagar
  // la traducció. Aquí només hi compta el nombre de files: el text que
  // va al model és la descripció, ja limitada pel sostre del camp.
  var decisio = null;
  try {
    decisio = await decideixAdmissio('', env.GITHUB_TOKEN);
  } catch (error) {
    console.log('respostaDelFormulari(): no he pogut llegir la cua: ' + error.message);
    return respostaJson(500, { ok: false, error: 'no he pogut desar la tramesa' });
  }
  if (decisio.admesa === false) {
    console.log('respostaDelFormulari(): no admès: ' + decisio.motiu);
    return respostaJson(429, { ok: false, error: 'massa trameses avui; torna-ho a provar demà' });
  }

  // La llengua que falta (D-12). ABANS de filaSegura(), perquè el que
  // escriu el model passi pels mateixos sostres i pel mateix id que la
  // resta de la fila. No llança mai: si falla, la fila entra igual.
  await completaTraduccio(fila, env.ANTHROPIC_API_KEY);

  // La forma, DESPRÉS de la comprovació de dalt, que es fa sobre el que
  // ha enviat el formulari: filaSegura() només sanitza i no ha de canviar
  // què s'accepta (D-04). Divuit camps, sostres, títol d'una línia, dates.
  fila = filaSegura(fila, 'formulari');

  // Només es fia d'una imatge del nostre Cloudinary: qualsevol
  // altra URL es descarta i el curador en queda avisat a la nota.
  if (fila.imatge_url !== '' && !esDelNostreCloudinary(fila.imatge_url, env.CLOUDINARY_CLOUD_NAME)) {
    console.log('respostaDelFormulari(): imatge descartada, amfitrió: ' + amfitrioDeLUrl(fila.imatge_url) + '.');
    fila.imatge_url = '';
    afegeixNota(fila, 'Imatge descartada: l\'URL del formulari no era del Cloudinary de l\'agenda.');
  }

  avisaDatesInvertides(fila);

  try {
    await afegeixAPendents([fila], env.GITHUB_TOKEN, 'formulari');
  } catch (error) {
    console.log('respostaDelFormulari(): no he pogut escriure la fila: ' + error.message);
    return respostaJson(500, { ok: false, error: 'no he pogut desar la tramesa' });
  }

  console.log('respostaDelFormulari(): fila afegida a la cua. id: "' + fila.id + '".');
  return respostaJson(200, { ok: true, id: fila.id });
}

// ------------------------------------------------------------
// Munta la fila de 17 camps a partir del cos del formulari. Mapa
// determinista, camp a camp, sense cap crida a Claude: el formulari
// ja dona la informació separada. La traducció ve després, a
// completaTraduccio(). Torna l'objecte de la fila.
// ------------------------------------------------------------
function construeixFilaFormulari(cos) {
  var titol = campText(cos, 'titol');
  var dataInici = campText(cos, 'data_inici');
  var dataFi = campText(cos, 'data_fi');

  // El formulari no demana data_fi si l'acte és d'un sol dia, i
  // l'esquema diu que en aquest cas data_fi és igual a data_inici.
  if (dataFi === '') {
    dataFi = dataInici;
  }

  // El formulari recull UNA descripció i un senyal de quina llengua
  // és (CLAUDE.md §7): el text va a la banda que toca i l'altra
  // queda buida, fins que completaTraduccio() l'omple (D-12).
  // Es compara en minúscules per si el Typebot envia "FR" o "Fr".
  var descripcio = campText(cos, 'descripcio');
  var idioma = campText(cos, 'idioma_descripcio').toLowerCase();
  var descripcioCa = '';
  var descripcioFr = '';
  if (idioma === 'fr') {
    descripcioFr = descripcio;
  } else {
    descripcioCa = descripcio;
  }

  return {
    // --- L'id el reconstrueix sempre el sistema, mai el formulari ---
    id: creaId(dataInici, titol),
    // --- Els camps que omple l'associació al formulari ---
    titol: titol,
    data_inici: dataInici,
    data_fi: dataFi,
    hora: campText(cos, 'hora'),
    lloc: campText(cos, 'lloc'),
    municipi: campText(cos, 'municipi'),
    // La interfície del formulari ja constreny aquests dos a la
    // llista, però l'endpoint accepta qualsevol POST que porti el
    // secret: es filtren igual, com al camí del correu.
    comarca: valorPermes(campText(cos, 'comarca'), COMARCA_VALUES),
    categoria: valorPermes(campText(cos, 'categoria'), CATEGORIA_VALUES),
    descripcio_ca: descripcioCa,
    descripcio_fr: descripcioFr,
    associacio: campText(cos, 'associacio'),
    // El cartell ja ha pujat del navegador a Cloudinary dins el flux
    // del Typebot: l'URL arriba fet i es desa tal qual (o "" si
    // l'associació s'ha saltat el pas).
    imatge_url: campText(cos, 'imatge_url'),
    // --- Els camps que omple el sistema, mai el formulari ---
    font_url: '',                             // el formulari no demana cap enllaç d'origen
    estat: 'pendent',                         // sempre: espera el curador
    data_entrada: new Date().toISOString(),   // quan s'ha creat la fila
    // El Typebot ho demana al pas 5bis (docs/pas-5-typebot-questionari.md):
    // si l'usuari diu que és puntual, o el pas no s'ha configurat encara al
    // servei, arriba buida — mai s'inventa ni es dedueix d'altres camps.
    periodicitat: campText(cos, 'periodicitat')
  };
}

// ------------------------------------------------------------
// Omple la descripció que falta d'una fila del formulari, i el títol
// en català, amb una crida a Claude (D-12). El text de l'associació
// no es toca mai: només s'omple la banda buida. Si les dues bandes ja
// són plenes, o totes dues buides, no crida res. NO LLANÇA MAI: aquesta
// porta no té cap arxiu, i una traducció fallida no pot costar la
// tramesa (D-04); la fila entra igual, amb l'avís a nota_curador.
// Modifica la fila que rep; no torna res.
// ------------------------------------------------------------
async function completaTraduccio(fila, apiKey) {
  var llenguaOriginal = '';
  var original = '';
  if (fila.descripcio_fr !== '' && fila.descripcio_ca === '') {
    llenguaOriginal = 'fr';
    original = fila.descripcio_fr;
  } else if (fila.descripcio_ca !== '' && fila.descripcio_fr === '') {
    llenguaOriginal = 'ca';
    original = fila.descripcio_ca;
  } else {
    return;
  }

  var resposta = null;
  try {
    resposta = await demanaTraduccioClaude(fila, llenguaOriginal, original, apiKey);
  } catch (error) {
    console.log('completaTraduccio(): la traducció ha fallat: ' + error.message);
    afegeixNota(fila, AVIS_TRADUCCIO_FALLIDA);
    return;
  }

  var traduccio = campText(resposta, 'traduccio');
  if (traduccio === '') {
    console.log('completaTraduccio(): el model no ha tornat cap traducció.');
    afegeixNota(fila, AVIS_TRADUCCIO_FALLIDA);
    return;
  }

  if (llenguaOriginal === 'fr') {
    fila.descripcio_ca = traduccio;
    afegeixNota(fila, AVIS_TRADUIT_DEL_FRANCES);
  } else {
    fila.descripcio_fr = traduccio;
    afegeixNota(fila, AVIS_TRADUIT_DEL_CATALA);
  }

  // El títol, només si el model n'ha tornat un i és diferent. L'original
  // queda a la nota: el curador hi ha de poder veure si un nom propi
  // s'ha traduït per error.
  var titol = campText(resposta, 'titol');
  if (titol !== '' && titol !== fila.titol) {
    afegeixNota(fila, 'Títol traduït; l\'original era «' + fila.titol + '».');
    fila.titol = titol;
  }
}

// ------------------------------------------------------------
// Una Response de JSON amb el codi que se li digui. Un sol lloc on
// es decideix la forma de la resposta, perquè totes siguin iguals.
// ------------------------------------------------------------
function respostaJson(codi, objecte) {
  return new Response(JSON.stringify(objecte), {
    status: codi,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}

// ============================================================
// EL CORREU
// ============================================================

// ------------------------------------------------------------
// El text que enviarem al model: l'assumpte, una línia buida i el
// cos. Torna "" si el correu no porta gens de text (ni assumpte ni
// cos): així qui la crida sap que no val la pena cridar Claude.
// ------------------------------------------------------------
function textDelCorreu(correu) {
  var assumpte = '';
  if (correu.subject) {
    assumpte = correu.subject.trim();
  }

  var cos = '';
  if (correu.text) {
    cos = correu.text.trim();
  } else if (correu.html) {
    // Molts correus d'associació arriben NOMÉS en HTML, i postal-mime
    // no els converteix: el camp `text` hi ve buit. Els desbrossem
    // nosaltres perquè el model rebi text i no desenes de kB
    // d'etiquetes i estils.
    cos = textDeHtml(correu.html);
  }

  if (assumpte === '' && cos === '') {
    return '';
  }
  return 'Assumpte: ' + assumpte + '\n\n' + cos;
}

// ------------------------------------------------------------
// Un HTML a text pla, de la manera més tosca que serveix: fora
// <script> i <style>, un salt de línia allà on l'HTML el marca, fora
// la resta d'etiquetes, i quatre entitats desxifrades. No pretén ser
// un navegador: només ha de deixar el text llegible per al model.
// Torna el text.
// ------------------------------------------------------------
function textDeHtml(html) {
  var text = html;
  // El contingut de <script> i <style> no és text del correu.
  text = senseBlocs(senseBlocs(text, 'script'), 'style');
  // Les etiquetes que de debò fan salt de línia.
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/(p|div|li|tr|h1|h2|h3|h4|table)>/gi, '\n');
  // La resta d'etiquetes, fora. El `<` de dins dels claudàtors hi és a
  // posta: sense, milers de `<` seguits costen segons de CPU.
  text = text.replace(/<[^<>]*>/g, ' ');
  // Les entitats que surten de debò en un correu (les altres, si en
  // queda alguna, el model ja les entén pel context).
  text = text.replace(/&nbsp;/gi, ' ');
  text = text.replace(/&amp;/gi, '&');
  text = text.replace(/&lt;/gi, '<');
  text = text.replace(/&gt;/gi, '>');
  text = text.replace(/&quot;/gi, '"');
  text = text.replace(/&#39;/g, '\'');
  // Espais i línies buides repetides, a un.
  text = text.replace(/[ \t]+/g, ' ');
  text = text.replace(/\n[ \t]*\n[\s]*\n+/g, '\n\n');
  return text.trim();
}

// ------------------------------------------------------------
// L'HTML sense els blocs d'una etiqueta (`<style …>…</style>`), cadascun
// canviat per un espai. Un bloc sense tancar es queda. Recorre el text un sol
// cop: una expressió regular que ho fes tot el recorreria sencer per cada
// etiqueta oberta. Torna el text.
// ------------------------------------------------------------
function senseBlocs(html, etiqueta) {
  var obertura = new RegExp('<' + etiqueta, 'gi');
  var tancament = new RegExp('</' + etiqueta + '>', 'gi');
  var trossos = [];
  var posicio = 0;

  while (true) {
    obertura.lastIndex = posicio;
    var obre = obertura.exec(html);
    if (obre === null) {
      break;
    }
    tancament.lastIndex = obre.index;
    var tanca = tancament.exec(html);
    if (tanca === null) {
      break;
    }
    trossos.push(html.slice(posicio, obre.index));
    posicio = tancament.lastIndex;
  }
  trossos.push(html.slice(posicio));
  return trossos.join(' ');
}

// ------------------------------------------------------------
// Els adjunts que serveixen de cartell (imatges o PDF), en l'ordre
// del correu i com a molt MAX_CARTELLS_PER_CORREU. Les imatges EN
// LÍNIA s'ignoren expressament: són logotips de signatura i icones de
// xarxes, no cartells. Torna la llista, buida si no n'hi ha cap.
// ------------------------------------------------------------
function cartellsAdjunts(correu) {
  var cartells = [];
  var adjunts = correu.attachments;
  if (!adjunts) {
    return cartells;
  }

  for (var i = 0; i < adjunts.length; i++) {
    var adjunt = adjunts[i];
    if (adjunt.related === true || adjunt.disposition === 'inline') {
      continue;
    }
    var tipus = adjunt.mimeType;
    if (!tipus) {
      continue;
    }
    if (tipus.indexOf('image/') === 0 || tipus === 'application/pdf') {
      cartells.push(adjunt);
      if (cartells.length === MAX_CARTELLS_PER_CORREU) {
        break;
      }
    }
  }
  return cartells;
}

// ------------------------------------------------------------
// Puja els cartells a Cloudinary, d'un en un. Un cartell que no puja
// es registra i es deixa: sense ell les files encara són bones. Torna
// els URL dels que han pujat, en ordre; el model els veu numerats així.
// ------------------------------------------------------------
async function pujaCartells(cartells, cloudName) {
  var urls = [];
  for (var i = 0; i < cartells.length; i++) {
    try {
      urls.push(await pujaCartellCloudinary(cartells[i], cloudName));
    } catch (error) {
      console.log('pujaCartells(): el cartell ' + (i + 1) + ' no s\'ha pogut pujar: ' + error.message);
    }
  }
  return urls;
}

// ============================================================
// CLOUDINARY
// ============================================================

// ------------------------------------------------------------
// Puja un cartell (imatge o PDF) a Cloudinary amb el preset sense
// signatura. Torna l'URL pública (secure_url) o llança un error clar.
// ------------------------------------------------------------
async function pujaCartellCloudinary(adjunt, cloudName) {
  if (!cloudName) {
    throw new Error('falta la variable CLOUDINARY_CLOUD_NAME.');
  }

  var url = 'https://api.cloudinary.com/v1_1/' + cloudName + '/image/upload';
  var nom = adjunt.filename;
  if (!nom) {
    nom = 'cartell';
  }

  var formulari = new FormData();
  formulari.append('upload_preset', CLOUDINARY_PRESET);
  formulari.append('file', new Blob([adjunt.content], { type: adjunt.mimeType }), nom);

  var resposta = await fetch(url, {
    method: 'POST',
    body: formulari
  });

  if (!resposta.ok) {
    var detall = await resposta.text();
    throw new Error('Cloudinary ha respost amb codi ' + resposta.status + '. ' + detall);
  }

  var dades = await resposta.json();
  if (!dades.secure_url) {
    throw new Error('Cloudinary no ha tornat cap secure_url.');
  }
  return dades.secure_url;
}

// ============================================================
// CLAUDE
// ============================================================

// ------------------------------------------------------------
// Envia el text del correu i els cartells a Claude amb el prompt
// d'extracció, i torna la resposta ja convertida en objecte:
// { esdeveniments: [{ cartell, acte }] } (D-13). Els cartells van
// davant del text, com a imatges per URL de Cloudinary, en l'ordre de
// `urlsCartells`: el primer és el cartell 1. Fa fins a dos intents, com
// l'Action. Llança si el segon també falla o no torna JSON.
// ------------------------------------------------------------
async function demanaExtraccioClaude(textCorreu, urlsCartells, apiKey, avui) {
  var cartells = 'cap';
  if (urlsCartells.length > 0) {
    var numeros = [];
    for (var i = 0; i < urlsCartells.length; i++) {
      numeros.push('cartell ' + (i + 1));
    }
    cartells = urlsCartells.length + ', les imatges que van abans d\'aquest text, en aquest ordre: ' +
      numeros.join(', ');
  }

  var prompt = EXTRACTION_PROMPT.replace('{{AVUI}}', avui).replace('{{CARTELLS}}', cartells);

  var contingut = [];
  for (var j = 0; j < urlsCartells.length; j++) {
    contingut.push({ type: 'image', source: { type: 'url', url: urlsCartells[j] } });
  }
  contingut.push({ type: 'text', text: prompt + textCorreu });

  try {
    return await cridaClaude(contingut, esquemaExtraccio(), apiKey, AbortSignal.timeout(TEMPS_MAXIM_EXTRACCIO_MS));
  } catch (error) {
    console.log('demanaExtraccioClaude(): primer intent fallit: ' + error.message);
  }
  await pausa(PAUSA_SEGON_INTENT_MS);
  return await cridaClaude(contingut, esquemaExtraccio(), apiKey, AbortSignal.timeout(TEMPS_MAXIM_EXTRACCIO_MS));
}

// ------------------------------------------------------------
// L'esquema de la resposta d'extracció: un objecte amb la llista
// `esdeveniments`, i cada element amb `cartell` (cadena) i `acte` (les
// 17 claus de CLAUS_EXTRACCIO). És el que l'API fa complir. Torna
// l'esquema.
// ------------------------------------------------------------
function esquemaExtraccio() {
  var element = {
    type: 'object',
    properties: {
      cartell: { type: 'string' },
      acte: esquemaDeCadenes(CLAUS_EXTRACCIO)
    },
    required: ['cartell', 'acte'],
    additionalProperties: false
  };
  return {
    type: 'object',
    properties: {
      esdeveniments: { type: 'array', items: element }
    },
    required: ['esdeveniments'],
    additionalProperties: false
  };
}

// ------------------------------------------------------------
// Demana a Claude la traducció de la descripció d'una tramesa del
// formulari a l'altra llengua, i el títol en català (D-12). Torna
// l'objecte de dues claus (CLAUS_TRADUCCIO_FORMULARI) sense mirar-ne
// cap: qui decideix què se n'escriu és completaTraduccio(). Llança si
// la crida falla, passa de TEMPS_MAXIM_TRADUCCIO_MS o no torna JSON.
// ------------------------------------------------------------
async function demanaTraduccioClaude(fila, llenguaOriginal, original, apiKey) {
  var llenguaOrigen = 'català';
  var llenguaDesti = 'francès';
  if (llenguaOriginal === 'fr') {
    llenguaOrigen = 'francès';
    llenguaDesti = 'català';
  }

  // El text va limitat al sostre del camp, com quedarà a la fila: no
  // es paga la traducció de res que filaSegura() hauria tallat.
  var fitxa = 'LLENGUA ORIGINAL: ' + llenguaOrigen +
    '\nLLENGUA DE DESTINACIÓ: ' + llenguaDesti +
    '\nMUNICIPI: ' + fila.municipi +
    '\nTÍTOL: ' + fila.titol +
    '\nDESCRIPCIÓ: ' + talla(original, SOSTRES.descripcio_ca);

  var senyal = AbortSignal.timeout(TEMPS_MAXIM_TRADUCCIO_MS);
  return await cridaClaude(PROMPT_TRADUCCIO_FORMULARI + '\n' + fitxa, esquemaDeCadenes(CLAUS_TRADUCCIO_FORMULARI), apiKey, senyal);
}

// ------------------------------------------------------------
// Una crida a Claude amb un sol missatge `user` i la resposta obligada
// a aquest esquema JSON. `contingut` és el text del missatge, o una
// llista de blocs (imatges i text). `senyal` és un AbortSignal per
// tallar-la a temps. Torna
// l'objecte. Llança si la crida falla o la resposta no és JSON.
// ------------------------------------------------------------
async function cridaClaude(contingut, esquema, apiKey, senyal) {
  if (!apiKey) {
    throw new Error('falta el secret ANTHROPIC_API_KEY.');
  }

  var cos = {
    model: CLAUDE_MODEL,
    max_tokens: CLAUDE_MAX_TOKENS,
    // AMB PENSAMENT, I A ESFORÇ ALT, com a l'Action. A la prova del
    // 23 d'octubre de 2026 sobre 19 files de l'ADT66, Haiku sense
    // pensar saltava les regles del prompt en 15 i amb pensament en
    // cap (NOTES.md). L'extracció també és seguir regles: no
    // inventar, comarca i categoria de la llista, dates. El
    // pensament no torna cap text (un bloc `thinking` buit, que
    // extreuTextResposta() salta) però es paga com a sortida i compta
    // dins de CLAUDE_MAX_TOKENS. Cap `temperature`: la versió
    // CLAUDE_VERSIO_API la rebutja.
    thinking: { type: 'adaptive' },
    output_config: {
      effort: 'high',
      format: { type: 'json_schema', schema: esquema }
    },
    messages: [
      { role: 'user', content: contingut }
    ]
  };

  var peticio = {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': CLAUDE_VERSIO_API
    },
    body: JSON.stringify(cos),
    signal: senyal
  };

  var resposta = await fetch(CLAUDE_URL, peticio);

  if (!resposta.ok) {
    var detall = await resposta.text();
    throw new Error('Claude ha respost amb codi ' + resposta.status + '. ' + detall);
  }

  var dades = await resposta.json();
  var text = extreuTextResposta(dades);
  return analitzaJsonResposta(text);
}

// ------------------------------------------------------------
// Treu el text de resposta de dins l'objecte que torna Claude.
// Llança un error clar si la resposta ve tallada, declinada o
// sense text. El text es busca pel TIPUS de bloc, mai per la
// posició: només el bloc `type === 'text'` és la resposta.
// Torna el text.
// ------------------------------------------------------------
function extreuTextResposta(dades) {
  if (dades.stop_reason === 'max_tokens') {
    throw new Error('la resposta de Claude s\'ha tallat (max_tokens): apuja CLAUDE_MAX_TOKENS.');
  }
  if (dades.stop_reason === 'refusal') {
    throw new Error('Claude ha declinat la petició (stop_reason: refusal).');
  }

  var blocs = Array.isArray(dades.content) ? dades.content : [];
  for (var i = 0; i < blocs.length; i++) {
    if (blocs[i] && blocs[i].type === 'text' && typeof blocs[i].text === 'string') {
      return blocs[i].text;
    }
  }
  throw new Error('la resposta de Claude no conté text (stop_reason: ' + dades.stop_reason + ').');
}

// ------------------------------------------------------------
// L'esquema JSON d'un objecte amb aquestes claus: totes cadenes,
// totes obligatòries i cap més. És el que l'API fa complir a la
// resposta. Torna l'esquema.
// ------------------------------------------------------------
function esquemaDeCadenes(claus) {
  var propietats = {};
  for (var i = 0; i < claus.length; i++) {
    propietats[claus[i]] = { type: 'string' };
  }
  return {
    type: 'object',
    properties: propietats,
    required: claus.slice(),
    additionalProperties: false
  };
}

// ------------------------------------------------------------
// Converteix el text del model en objecte. Se li demana JSON i prou,
// però per si de cas es talla del primer "{" a l'últim "}" abans de
// parsejar. Llança si no hi ha objecte JSON. Torna l'objecte.
// ------------------------------------------------------------
function analitzaJsonResposta(text) {
  var inici = text.indexOf('{');
  var fi = text.lastIndexOf('}');
  if (inici === -1 || fi === -1 || fi < inici) {
    throw new Error('la resposta del model no conté cap objecte JSON.');
  }

  var objecte = JSON.parse(text.substring(inici, fi + 1));
  if (typeof objecte !== 'object' || objecte === null || Array.isArray(objecte)) {
    throw new Error('la resposta del model no és un objecte JSON.');
  }
  return objecte;
}

// ============================================================
// LA FILA
// ============================================================

// ------------------------------------------------------------
// Munta la fila de 17 camps, cadascun pel seu nom i en l'ordre de
// l'esquema (CLAUDE.md §4). Tot són cadenes; cap valor buit no és
// mai null. Torna l'objecte de la fila.
// ------------------------------------------------------------
function construeixFila(dadesExtretes, imatgeUrl) {
  var titol = campText(dadesExtretes, 'titol');
  var dataInici = campText(dadesExtretes, 'data_inici');
  var dataFi = campText(dadesExtretes, 'data_fi');

  // Un acte d'un sol dia pot arribar sense data_fi. L'esquema diu
  // que en aquest cas data_fi és igual a data_inici.
  if (dataFi === '') {
    dataFi = dataInici;
  }

  return {
    // --- L'id el reconstrueix sempre el sistema, mai el model ---
    id: creaId(dataInici, titol),
    // --- Els camps que dedueix el model ---
    titol: titol,
    data_inici: dataInici,
    data_fi: dataFi,
    hora: campText(dadesExtretes, 'hora'),
    lloc: campText(dadesExtretes, 'lloc'),
    municipi: campText(dadesExtretes, 'municipi'),
    comarca: valorPermes(campText(dadesExtretes, 'comarca'), COMARCA_VALUES),
    categoria: valorPermes(campText(dadesExtretes, 'categoria'), CATEGORIA_VALUES),
    descripcio_ca: campText(dadesExtretes, 'descripcio_ca'),
    descripcio_fr: campText(dadesExtretes, 'descripcio_fr'),
    associacio: campText(dadesExtretes, 'associacio'),
    // --- Els camps que omple el sistema, mai el model ---
    imatge_url: imatgeUrl,                    // Cloudinary, o "" si no n'hi ha
    font_url: '',                             // un correu no porta cap enllaç de font
    estat: 'pendent',                         // sempre: espera el curador
    data_entrada: new Date().toISOString(),   // quan s'ha creat la fila
    periodicitat: campText(dadesExtretes, 'periodicitat')
  };
}

// ------------------------------------------------------------
// Llegeix un camp d'un objecte i el torna com a cadena neta. Un camp
// que falta, buit o null torna "". Així la resta del codi no ha de
// comprovar mai res.
// ------------------------------------------------------------
function campText(objecte, clau) {
  var valor = objecte[clau];
  if (valor === undefined || valor === null) {
    return '';
  }
  return String(valor).trim();
}

// ------------------------------------------------------------
// Còpia literal de creaId (curador.html). Fa
// l'id: la data d'inici, un guió, i un pedaç curt fet de les tres
// primeres paraules del títol. El sistema RECONSTRUEIX sempre l'id,
// mai es refia del que hagi tornat el model. Torna "" si no hi ha
// data d'inici.
// ------------------------------------------------------------
function creaId(dataInici, titol) {
  if (dataInici === '') {
    return '';
  }

  var text = titol.toLowerCase();
  // Parteix les lletres accentuades en lletra + accent i llença els
  // accents (à -> a, é -> e, ç -> c...).
  text = text.normalize('NFD').replace(/[̀-ͯ]/g, '');
  // Fora apòstrofs, drets i corbats.
  text = text.replace(/['’]/g, '');
  // Tot el que no sigui lletra, xifra o espai es torna espai.
  text = text.replace(/[^a-z0-9]+/g, ' ');
  text = text.trim();

  if (text === '') {
    return dataInici;
  }

  var paraules = text.split(/\s+/);
  var paraulesCurtes = paraules.slice(0, 3);
  return dataInici + '-' + paraulesCurtes.join('-');
}

// ------------------------------------------------------------
// Còpia literal de valorPermes (curador.html).
// Torna el valor si és a la llista permesa, si no "".
// ------------------------------------------------------------
function valorPermes(valor, llistaPermesa) {
  if (llistaPermesa.indexOf(valor) === -1) {
    return '';
  }
  return valor;
}

// ============================================================
// LA FILA SEGURA — CÒPIA LITERAL
// ============================================================
//
// Tot el que hi ha d'aquí fins a la secció GITHUB és una còpia LITERAL
// d'eines/fila-segura.js (llevat de campSegur(), que aquí no cal) i de
// l'esUrlSegura() d'url-segura.js. Les dues portes passen la fila per
// filaSegura() abans d'escriure-la: divuit camps, tots cadenes, els
// sostres, el títol d'una línia, les dates, les adreces i la nota.
// creaId() i valorPermes() ja són més amunt.
//
// NO ES TOCA AQUÍ. Es toca l'original, es copia aquí, i
// `node eines/verifica-copies-worker.js` ha de sortir en verd.

// Els únics esquemes que poden anar a un enllaç. `http:` hi és a posta:
// encara hi ha webs d'organitzadors que no tenen `https:`.
var ESQUEMES_SEGURS = ['http:', 'https:'];

// Els divuit camps de la fila, amb el nom i l'ordre del §4 de CLAUDE.md.
var CAMPS = [
  'id', 'titol', 'data_inici', 'data_fi', 'hora', 'lloc', 'municipi',
  'comarca', 'categoria', 'descripcio_ca', 'descripcio_fr', 'associacio',
  'imatge_url', 'font_url', 'estat', 'data_entrada', 'periodicitat',
  'nota_curador'
];

// El sostre de cada camp de text, en caràcters. No són cap regla editorial:
// impedeixen que una sola fila faci créixer la cua sense límit (l'API de
// continguts de GitHub no torna res per damunt d'1 MB, D-08) i que es pagui
// la traducció d'un text desmesurat.
//
// Mesurats el 29 d'octubre de 2026 sobre el flux sencer de l'ADT66 (1 367
// ofertes, ja mapejades) i les 1 225 files de pendents.json i events.json: el
// valor més llarg de cada camp hi cap amb marge. El que més s'hi acosta és
// una descripció de l'ADT66 de 5 610 caràcters; la segona en fa 3 872.
var SOSTRES = {
  titol: 200,
  hora: 20,
  lloc: 300,
  municipi: 100,
  descripcio_ca: 6000,
  descripcio_fr: 6000,
  associacio: 300,
  periodicitat: 200,
  nota_curador: 2000
};

// Una adreça més llarga no és de cap cartell ni de cap web de debò (la més
// llarga del 29 d'octubre en fa 199). Es buida i no es talla: una adreça
// tallada ja no porta enlloc.
var SOSTRE_ADRECA = 2000;

var PATRO_DATA = /^\d{4}-\d{2}-\d{2}$/;

// Una hora escrita com l'escriu la gent: «21:00», «9.30», «21h30», «21 h».
var PATRO_HORA = /^(\d{1,2})(?:\s*[:.hH]\s*(\d{2})|\s*[hH])$/;

// El tag d'ancoratge al davant de la nota, amb la forma que li dona
// creaTagIdentificador() a eines/adt66-identificador.js.
var PATRO_TAG_AL_DAVANT = /^\[ADT66 id: [^\s\]]+\]/;

// ------------------------------------------------------------
// La fila neta que pot entrar a la cua, feta dels camps que dona una porta.
// `origen` és 'adt66', 'correu' o 'formulari': només l'ADT66 pot dur el tag
// d'ancoratge al davant de la nota. Torna una fila nova; la d'entrada no es
// toca.
// ------------------------------------------------------------
function filaSegura(campsBruts, origen) {
  var bruts = campsBruts || {};
  var avisos = [];
  var fila = {};

  for (var i = 0; i < CAMPS.length; i++) {
    fila[CAMPS[i]] = textDelCamp(CAMPS[i], bruts[CAMPS[i]]);
  }

  tallaAlsSostres(fila, avisos);

  fila.data_inici = dataSegura(fila.data_inici, 'La data d\'inici', avisos);
  fila.data_fi = dataSegura(fila.data_fi, 'La data de fi', avisos);
  fila.hora = horaSegura(fila.hora, avisos);
  fila.comarca = valorPermes(fila.comarca, COMARCA_VALUES);
  fila.categoria = valorPermes(fila.categoria, CATEGORIA_VALUES);
  fila.imatge_url = adrecaSegura(fila.imatge_url, 'El cartell', avisos);
  fila.font_url = adrecaSegura(fila.font_url, 'L\'enllaç de la font', avisos);

  // Els tres camps del sistema: mai els que arriben.
  fila.id = creaId(fila.data_inici, fila.titol);
  fila.estat = 'pendent';
  fila.data_entrada = new Date().toISOString();

  fila.nota_curador = ajuntaAvisos(notaSenseTagsFalsos(fila.nota_curador, origen), avisos);

  return fila;
}

// ------------------------------------------------------------
// Un valor qualsevol com a cadena retallada; el títol, a més, en una sola
// línia. Un valor desconegut és "" (§4 de CLAUDE.md: mai null, mai omès).
// ------------------------------------------------------------
function textDelCamp(camp, valor) {
  var text = '';
  if (valor !== undefined && valor !== null) {
    text = String(valor).trim();
  }

  if (camp === 'titol') {
    text = text.replace(/\s+/g, ' ');
  }

  return text;
}

// ------------------------------------------------------------
// Talla cada camp de text al seu sostre i avisa de cada camp tallat.
// ------------------------------------------------------------
function tallaAlsSostres(fila, avisos) {
  var camps = Object.keys(SOSTRES);

  for (var i = 0; i < camps.length; i++) {
    var camp = camps[i];
    var tallat = talla(fila[camp], SOSTRES[camp]);
    if (tallat !== fila[camp]) {
      fila[camp] = tallat;
      avisos.push('El camp ' + camp + ' passava de ' + SOSTRES[camp] + ' caràcters i s\'ha tallat: reviseu-ne el final.');
    }
  }
}

// ------------------------------------------------------------
// El text tallat a `sostre` caràcters. Compta caràcters de debò i no unitats
// UTF-16, perquè el tall no parteixi mai un emoji per la meitat. Sense
// sostre, o si ja hi cap, el torna igual.
// ------------------------------------------------------------
function talla(text, sostre) {
  if (sostre === undefined || text.length <= sostre) {
    return text;
  }

  var caracters = Array.from(text);
  if (caracters.length <= sostre) {
    return text;
  }

  return caracters.slice(0, sostre).join('').trim();
}

// ------------------------------------------------------------
// La data si té la forma AAAA-MM-DD, o "" amb un avís. L'avís no copia el
// valor: cap text de fora no ha d'anar a parar a la nota.
// ------------------------------------------------------------
function dataSegura(valor, quina, avisos) {
  if (valor === '' || PATRO_DATA.test(valor)) {
    return valor;
  }

  avisos.push(quina + ' no tenia la forma AAAA-MM-DD i queda buida: poseu-la a mà.');
  return '';
}

// ------------------------------------------------------------
// L'hora en la forma HH:MM. Una que no s'entén no es buida: el formulari no
// té arxiu, i «de 10 a 12» encara diu alguna cosa al curador. Es deixa tal com
// ha arribat, amb un avís, i curador.js no la deixa publicar així.
// ------------------------------------------------------------
function horaSegura(valor, avisos) {
  if (valor === '') {
    return '';
  }

  var trobat = PATRO_HORA.exec(valor);
  if (trobat !== null) {
    var hores = Number(trobat[1]);
    var minuts = Number(trobat[2] || '0');
    if (hores <= 23 && minuts <= 59) {
      return String(hores).padStart(2, '0') + ':' + String(minuts).padStart(2, '0');
    }
  }

  avisos.push('L\'hora no té la forma HH:MM: corregiu-la, o deixeu-la buida.');
  return valor;
}

// ------------------------------------------------------------
// L'adreça si pot anar a un enllaç (http o https, url-segura.js) i no és
// desmesurada, o "" amb un avís. Com a la data, l'avís no la copia.
// ------------------------------------------------------------
function adrecaSegura(adreca, quina, avisos) {
  if (adreca === '') {
    return '';
  }
  if (adreca.length <= SOSTRE_ADRECA && esUrlSegura(adreca)) {
    return adreca;
  }

  avisos.push(quina + ' no era cap adreça web (http o https) o era massa llarga: queda buit.');
  return '';
}

// ------------------------------------------------------------
// La nota sense cap claudàtor, llevat del tag d'ancoratge que una fila de
// l'ADT66 porta al davant. Així cap text de dins la nota no pot ser un tag
// [ADT66 id: …] que dedup-contra-fitxers.js llegiria com a bo.
// ------------------------------------------------------------
function notaSenseTagsFalsos(nota, origen) {
  var tag = '';
  var resta = nota;

  if (origen === 'adt66') {
    var trobat = nota.match(PATRO_TAG_AL_DAVANT);
    if (trobat !== null) {
      tag = trobat[0];
      resta = nota.slice(tag.length);
    }
  }

  return tag + resta.replace(/[\[\]]/g, '');
}

// ------------------------------------------------------------
// Els avisos d'aquest mòdul darrere de la nota, separats per un espai: la
// mateixa regla que ajuntaNotes() (eines/dedup-esdeveniments.js).
// ------------------------------------------------------------
function ajuntaAvisos(nota, avisos) {
  var parts = [];
  if (nota !== '') {
    parts.push(nota);
  }
  return parts.concat(avisos).join(' ');
}

// ------------------------------------------------------------
// Diu si una adreça es pot posar a un `href`: absoluta, i amb esquema
// `http:` o `https:`. Una cadena buida, o qualsevol cosa que no sigui una
// cadena, no. L'analitza `new URL()`, el mateix analitzador del navegador:
// els espais i tabuladors que el navegador ignoraria dins `java script:`
// també els ignora aquí, i l'esquema surt igual que el veuria el navegador.
// ------------------------------------------------------------
function esUrlSegura(url) {
  if (typeof url !== 'string' || url === '') {
    return false;
  }

  var analitzada;
  try {
    analitzada = new URL(url);
  } catch (error) {
    return false;
  }

  return ESQUEMES_SEGURS.indexOf(analitzada.protocol) !== -1;
}

// ============================================================
// LA PORTA D'ENTRADA — CÒPIA LITERAL
// ============================================================
//
// Les constants i les dues funcions de sota són una còpia LITERAL
// d'eines/admet-entrada.js: quantes files poden entrar per dia per les
// dues portes, i quant del text d'un correu va al model (D-09).
//
// NO ES TOCA AQUÍ. Es toca l'original, es copia aquí, i
// `node eines/verifica-copies-worker.js` ha de sortir en verd.

// Les files que poden entrar en un dia per les dues portes manuals juntes.
// Mesurat el 29 d'octubre de 2026 a l'historial de git: des del 28 d'agost hi
// han entrat 4 files (1 per correu, 3 pel formulari), com a molt 3 en un dia,
// i totes de prova. Vint és molt per sobre de l'ús d'avui i encara para una
// riuada el mateix dia.
var MAX_FILES_PORTES_PER_DIA = 20;

// Els caràcters d'un correu que van al model, assumpte inclòs. Un anunci
// d'associació en fa uns quants centenars; vint mil ja és un butlletí sencer.
var MAX_CARACTERS_CORREU = 20000;

// El començament del tag que posa el mapeig de l'ADT66 al davant de la nota.
var MARCA_ADT66 = '[ADT66 id: ';

// ------------------------------------------------------------
// La decisió d'una tramesa: { admesa, text, avis, motiu }. `text` és el que
// pot anar al model (tallat si calia), `avis` el que s'ha de dir al curador si
// s'ha tallat, i `motiu` el que va al registre si no s'admet.
// ------------------------------------------------------------
function admetEntrada(text, filesAvui) {
  if (filesAvui >= MAX_FILES_PORTES_PER_DIA) {
    return {
      admesa: false,
      text: '',
      avis: '',
      motiu: 'avui ja han entrat ' + filesAvui + ' files per les portes manuals (sostre: ' +
        MAX_FILES_PORTES_PER_DIA + '). No s\'admet res més fins demà.'
    };
  }

  var caracters = Array.from(text);
  if (caracters.length <= MAX_CARACTERS_CORREU) {
    return { admesa: true, text: text, avis: '', motiu: '' };
  }

  return {
    admesa: true,
    text: caracters.slice(0, MAX_CARACTERS_CORREU).join(''),
    avis: 'El correu passava de ' + MAX_CARACTERS_CORREU + ' caràcters i el model només n\'ha llegit el principi: l\'original és a l\'arxiu.',
    motiu: ''
  };
}

// ------------------------------------------------------------
// Quantes files de la cua han entrat avui per les portes manuals: data_entrada
// d'avui (AAAA-MM-DD en UTC, com la marca ISO), cap tag de l'ADT66 al davant i
// cap `font_url`: les files dels webs de les entitats (D-20) no compten.
// ------------------------------------------------------------
function filesDeLesPortesDAvui(cua, avui) {
  var quantes = 0;

  for (var i = 0; i < cua.length; i++) {
    var fila = cua[i] || {};
    var entrada = typeof fila.data_entrada === 'string' ? fila.data_entrada : '';
    var nota = typeof fila.nota_curador === 'string' ? fila.nota_curador : '';
    var font = typeof fila.font_url === 'string' ? fila.font_url : '';
    if (entrada.slice(0, 10) === avui && nota.indexOf(MARCA_ADT66) !== 0 && font === '') {
      quantes++;
    }
  }

  return quantes;
}

// ============================================================
// ELS ACTES PASSATS — CÒPIA LITERAL
// ============================================================
//
// Les tres funcions de sota són una còpia LITERAL de les de
// curador-cua.js: la regla única de «ja ha passat» (CLAUDE.md §4). El
// correu la fa servir per no encuar els actes d'un butlletí que ja
// han passat (D-13).
//
// NO ES TOCA AQUÍ. Es toca l'original, es copia aquí, i
// `node eines/verifica-copies-worker.js` ha de sortir en verd.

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
// L'últim dia de l'acte: `data_fi`, o `data_inici` si `data_fi` és buida.
// Torna '' si la data que toca no té la forma AAAA-MM-DD.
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

// ============================================================
// GITHUB
// ============================================================

// ------------------------------------------------------------
// Llegeix pendents.json i hi aplica admetEntrada(): quantes files han
// entrat avui per les portes manuals, i quant del text pot anar al
// model. Llança si falta el token o la cua no es pot llegir: sense
// saber-ho no s'admet res, i encara no s'ha pagat cap crida. Torna la
// decisió d'admetEntrada(), amb dues dades més que fan servir els
// correus de diversos actes (D-13): `cua`, la cua que s'ha llegit, i
// `lloc`, quantes files poden entrar encara avui.
// ------------------------------------------------------------
async function decideixAdmissio(text, token) {
  var actual = await llegeixFitxerGitHub(FITXER_PENDENTS, configuracioGitHub(token));
  if (!Array.isArray(actual.dades)) {
    throw new Error(FITXER_PENDENTS + ' no conté una llista.');
  }

  var avui = new Date().toISOString().slice(0, 10);
  var filesAvui = filesDeLesPortesDAvui(actual.dades, avui);
  var decisio = admetEntrada(text, filesAvui);
  decisio.cua = actual.dades;
  decisio.lloc = MAX_FILES_PORTES_PER_DIA - filesAvui;
  return decisio;
}

// ------------------------------------------------------------
// Afegeix una o més files a pendents.json, en un sol commit: al DAVANT i en
// el seu ordre, perquè el curador vol veure primer el que acaba d'arribar i
// curador.html pinta la cua en l'ordre del fitxer. Els reintents són de
// canviaFitxerGitHub(). No torna res.
//
// La comparteixen els dos camins d'entrada: `origen` ('correu' o
// 'formulari') només serveix per al missatge del commit, que és
// l'única traça de per quina porta ha entrat cada fila.
// ------------------------------------------------------------
async function afegeixAPendents(files, token, origen) {
  var titols = [];
  for (var i = 0; i < files.length; i++) {
    var titol = files[i].titol;
    if (titol === '') {
      titol = '(sense títol)';
    }
    titols.push(titol);
  }
  var missatgeCommit = 'Fila nova a la cua (' + origen + '): ' + titols[0];
  if (files.length > 1) {
    missatgeCommit = files.length + ' files noves a la cua (' + origen + '): ' + titols.join(' · ');
  }

  await canviaFitxerGitHub(FITXER_PENDENTS, function (cua) {
    if (!Array.isArray(cua)) {
      throw new Error(FITXER_PENDENTS + ' no conté una llista.');
    }
    return files.concat(cua);
  }, missatgeCommit, configuracioGitHub(token));
}

// ------------------------------------------------------------
// La configuració de les dues funcions de fitxers-github.js per al Worker.
// Llança si falta el token: sense, el Worker no pot escriure res.
// ------------------------------------------------------------
function configuracioGitHub(token) {
  if (!token) {
    throw new Error('falta el secret GITHUB_TOKEN.');
  }
  return {
    repositori: GITHUB_OWNER + '/' + GITHUB_REPO,
    branca: GITHUB_BRANCH,
    testimoni: token,
    agent: 'quefas-worker',
    esperes: ESPERES_GITHUB_MS,
    tempsMaximMs: TEMPS_MAXIM_GITHUB_MS,
    memoria: null
  };
}

// ============================================================
// ELS FITXERS DE GITHUB — CÒPIA LITERAL
// ============================================================
//
// Tot el que ve fins al digest és una còpia LITERAL de fitxers-github.js:
// com es llegeix i com s'escriu un fitxer JSON del repositori, i què es
// reintenta (D-25). El bàner d'aquell fitxer ho explica tot.
//
// NO ES TOCA AQUÍ. Es toca l'original, es copia aquí, i
// `node eines/verifica-copies-worker.js` ha de sortir en verd.

// --- Les dues portes --------------------------------------------------------

// ------------------------------------------------------------
// Llegeix un fitxer JSON del repositori. Torna { dades, sha }.
// ------------------------------------------------------------
async function llegeixFitxerGitHub(nomFitxer, config) {
  var llegit = await ambReintents(function () {
    return llegeixUnCop(nomFitxer, config);
  }, config);

  oblidaVersio(nomFitxer, config);
  return llegit;
}

// ------------------------------------------------------------
// Canvia un fitxer JSON del repositori en un sol commit. Torna
// { dades, sha, reintents }.
// ------------------------------------------------------------
async function canviaFitxerGitHub(nomFitxer, transforma, missatge, config) {
  // El text d'un PUT que no sabem com ha acabat, o null.
  var textDubtos = null;

  return await ambReintents(async function (reintents) {
    var actual = versioRecordada(nomFitxer, config);
    if (actual === null) {
      actual = await llegeixUnCop(nomFitxer, config);
    }

    // El PUT d'abans no va respondre, però el commit s'havia fet.
    if (textDubtos !== null && textDelFitxer(actual.dades) === textDubtos) {
      recordaVersio(nomFitxer, actual.dades, actual.sha, config);
      return { dades: actual.dades, sha: actual.sha, reintents: reintents };
    }

    var noves = transforma(actual.dades);
    if (noves === actual.dades) {
      return { dades: actual.dades, sha: actual.sha, reintents: reintents };
    }

    var textMissatge = missatge;
    if (typeof missatge === 'function') {
      textMissatge = missatge();
    }

    var text = textDelFitxer(noves);
    try {
      var sha = await escriuUnCop(nomFitxer, text, actual.sha, textMissatge, config);
      recordaVersio(nomFitxer, noves, sha, config);
      return { dades: noves, sha: sha, reintents: reintents };
    } catch (error) {
      // La versió recordada pot no ser la de GitHub: l'intent següent llegeix.
      oblidaVersio(nomFitxer, config);
      if (esFalladaPassatgera(error)) {
        textDubtos = text;
      }
      throw error;
    }
  }, config);
}


// --- Els reintents ----------------------------------------------------------

// ------------------------------------------------------------
// Fa una feina i, si falla d'una manera que es pot arreglar esperant, la
// repeteix després de cada pausa de `config.esperes`. La feina rep quants
// reintents es porten. Torna el que torna la feina, o llança l'últim error.
// ------------------------------------------------------------
async function ambReintents(feina, config) {
  var reintents = 0;

  while (true) {
    try {
      return await feina(reintents);
    } catch (error) {
      var esPotReintentar = esConflicteDeSha(error) || esFalladaPassatgera(error);
      if (!esPotReintentar || reintents >= config.esperes.length) {
        throw error;
      }
      await pausa(config.esperes[reintents]);
      reintents++;
    }
  }
}

// ------------------------------------------------------------
// Diu si GitHub ha rebutjat el PUT perquè el sha ja no és el d'ara.
// ------------------------------------------------------------
function esConflicteDeSha(error) {
  return error.codi === 409 || error.codi === 422;
}

// ------------------------------------------------------------
// Diu si l'error és d'una estona: cap resposta (codi 0), massa peticions
// (429) o una fallada de GitHub (5xx). Un error que no ve de GitHub no porta
// `codi`, i no ho és mai.
// ------------------------------------------------------------
function esFalladaPassatgera(error) {
  return error.codi === 0 || error.codi === 429 || error.codi >= 500;
}

// ------------------------------------------------------------
// Espera els mil·lisegons que se li diguin. Amb 0 no espera gens.
// ------------------------------------------------------------
function pausa(ms) {
  if (!(ms > 0)) {
    return Promise.resolve();
  }
  return new Promise(function (resol) { setTimeout(resol, ms); });
}


// --- La versió recordada ----------------------------------------------------

// ------------------------------------------------------------
// L'última versió escrita del fitxer, { dades, sha }, o null si no se'n
// recorda cap.
// ------------------------------------------------------------
function versioRecordada(nomFitxer, config) {
  if (config.memoria === null || !config.memoria[nomFitxer]) {
    return null;
  }
  return config.memoria[nomFitxer];
}

// ------------------------------------------------------------
// Recorda el que s'acaba d'escriure. Sense sha no es recorda res: no
// serviria per escriure-hi al damunt.
// ------------------------------------------------------------
function recordaVersio(nomFitxer, dades, sha, config) {
  if (config.memoria === null) {
    return;
  }
  if (sha === '') {
    delete config.memoria[nomFitxer];
    return;
  }
  config.memoria[nomFitxer] = { dades: dades, sha: sha };
}

// ------------------------------------------------------------
// Oblida la versió recordada: la propera escriptura tornarà a llegir.
// ------------------------------------------------------------
function oblidaVersio(nomFitxer, config) {
  if (config.memoria !== null) {
    delete config.memoria[nomFitxer];
  }
}


// --- Les peticions ----------------------------------------------------------

// ------------------------------------------------------------
// Un GET del fitxer, sense reintents. Torna { dades, sha }. El paràmetre `t`
// no el llegeix GitHub: fa que cada adreça sigui nova i cap memòria cau
// entremig no torni una lectura anterior.
// ------------------------------------------------------------
async function llegeixUnCop(nomFitxer, config) {
  var url = 'https://api.github.com/repos/' + config.repositori + '/contents/' + nomFitxer +
    '?ref=' + config.branca + '&t=' + Date.now();
  var fitxer = await demanaAGitHub(url, { method: 'GET' },
    'No he pogut llegir ' + nomFitxer, config);
  var contingut = fitxer.content;

  // Per damunt d'1 MB l'API de continguts torna `content` buit (encoding
  // "none"): el contingut es demana a l'API de blobs.
  if (fitxer.encoding === 'none') {
    var blob = await demanaAGitHub(fitxer.git_url, { method: 'GET' },
      'No he pogut llegir el blob de ' + nomFitxer, config);
    contingut = blob.content;
  }

  return { dades: JSON.parse(descodificaBase64(contingut)), sha: fitxer.sha };
}

// ------------------------------------------------------------
// Un PUT del fitxer, sense reintents. Cal el sha d'ara: l'API el demana per
// acceptar la substitució. Torna el sha nou, o '' si la resposta no en porta.
// ------------------------------------------------------------
async function escriuUnCop(nomFitxer, text, sha, missatge, config) {
  var url = 'https://api.github.com/repos/' + config.repositori + '/contents/' + nomFitxer;
  var cos = {
    message: senseMencions(missatge),
    content: codificaBase64(text),
    sha: sha,
    branch: config.branca
  };
  var resposta = await demanaAGitHub(url, { method: 'PUT', body: JSON.stringify(cos) },
    'GitHub ha rebutjat l\'escriptura de ' + nomFitxer, config);

  if (resposta && resposta.content && typeof resposta.content.sha === 'string') {
    return resposta.content.sha;
  }
  return '';
}

// ------------------------------------------------------------
// El missatge d'un commit sense mencions ni referències de GitHub. Hi van
// títols d'actes escrits per tercers, i GitHub llegeix «@nom» com un avís a una
// persona i «closes #12» com l'ordre de tancar-ho. Un espai ho desfà.
// ------------------------------------------------------------
function senseMencions(missatge) {
  return missatge.replace(/([@#])(?=[A-Za-z0-9])/g, '$1 ');
}

// ------------------------------------------------------------
// Una petició a l'API de GitHub, amb temps màxim. Torna la resposta ja
// convertida. Llança errorDeGitHub() si no respon, si respon amb un error o si
// la resposta arriba tallada; `queFeia` és el començament del text.
// ------------------------------------------------------------
async function demanaAGitHub(url, peticio, queFeia, config) {
  peticio.headers = capcaleresGitHub(config);
  peticio.signal = AbortSignal.timeout(config.tempsMaximMs);

  var resposta = null;
  var detall = '';
  try {
    resposta = await fetch(url, peticio);
    if (resposta.ok) {
      return await resposta.json();
    }
    detall = await resposta.text();
  } catch (error) {
    throw errorDeGitHub(queFeia + ': GitHub no respon (' + error.message + ').', 0);
  }

  throw errorDeGitHub(queFeia + ' (codi ' + resposta.status + '). ' + detall.slice(0, 300),
    resposta.status);
}

// ------------------------------------------------------------
// Un Error amb el text i el codi HTTP (0 si no hi ha hagut resposta).
// ------------------------------------------------------------
function errorDeGitHub(text, codi) {
  var error = new Error(text);
  error.codi = codi;
  return error;
}

// ------------------------------------------------------------
// Les capçaleres de cada petició a l'API de GitHub.
// ------------------------------------------------------------
function capcaleresGitHub(config) {
  var capcaleres = {
    'Accept': 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28'
  };
  if (config.agent !== '') {
    capcaleres['User-Agent'] = config.agent;
  }
  if (config.testimoni !== '') {
    capcaleres['Authorization'] = 'Bearer ' + config.testimoni;
  }
  return capcaleres;
}


// --- El text del fitxer -----------------------------------------------------

// ------------------------------------------------------------
// El text exacte amb què es desa una llista: dos espais i un salt al final.
// ------------------------------------------------------------
function textDelFitxer(dades) {
  return JSON.stringify(dades, null, 2) + '\n';
}

// ------------------------------------------------------------
// Text UTF-8 a base64. Es passa per bytes perquè btoa sol no sap res dels
// accents, i a trossos perquè caràcter a caràcter costa set vegades més.
// ------------------------------------------------------------
function codificaBase64(text) {
  var bytes = new TextEncoder().encode(text);
  var trossos = [];
  for (var i = 0; i < bytes.length; i += 8192) {
    trossos.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 8192)));
  }
  return btoa(trossos.join(''));
}

// ------------------------------------------------------------
// Base64 a text UTF-8. El que torna GitHub ve amb salts de línia cada 60
// caràcters: es treuen abans de descodificar.
// ------------------------------------------------------------
function descodificaBase64(base64) {
  var binari = atob(base64.replace(/\n/g, ''));
  var bytes = new Uint8Array(binari.length);
  for (var i = 0; i < binari.length; i++) {
    bytes[i] = binari.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

// ============================================================
// EL DIGEST SETMANAL (BREVO)
// ============================================================

// ------------------------------------------------------------
// L'hora que és a París en un moment donat, com a número de 0 a 23.
// El cron és en UTC i no sap res de l'horari d'estiu; aquesta funció
// sí, perquè el fus «Europe/Paris» el resol el motor de JavaScript.
// Torna el número de l'hora.
// ------------------------------------------------------------
function horaDeParis(data) {
  var format = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris',
    hour: '2-digit',
    hourCycle: 'h23'
  });
  return parseInt(format.format(data), 10);
}

// ------------------------------------------------------------
// La data que és a París en un moment donat, com a "AAAA-MM-DD". Es
// munta per parts, i no amb un format sencer, perquè es vegi que
// l'ordre és any-mes-dia i no cap altre. Torna la cadena.
// ------------------------------------------------------------
function dataDeParis(data) {
  var format = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });

  var parts = format.formatToParts(data);
  var any = '';
  var mes = '';
  var dia = '';
  for (var i = 0; i < parts.length; i++) {
    if (parts[i].type === 'year') {
      any = parts[i].value;
    }
    if (parts[i].type === 'month') {
      mes = parts[i].value;
    }
    if (parts[i].type === 'day') {
      dia = parts[i].value;
    }
  }
  return any + '-' + mes + '-' + dia;
}

// ------------------------------------------------------------
// La data "AAAA-MM-DD" que hi haurà d'aquí a tants dies. Tanca la
// finestra del digest. Es compta a partir de mitjanit UTC perquè el
// resultat només serveix per comparar-lo amb altres cadenes ISO, i
// les cadenes ISO s'ordenen igual que les dates. Torna la cadena.
// ------------------------------------------------------------
function dataMesDies(dataText, dies) {
  var milisegonsPerDia = 24 * 60 * 60 * 1000;
  var inici = new Date(dataText + 'T00:00:00Z');
  var futur = new Date(inici.getTime() + dies * milisegonsPerDia);
  return futur.toISOString().slice(0, 10);
}

// ------------------------------------------------------------
// El digest de la setmana, de cap a cap: llegeix els actes publicats
// dels propers dies i, per cada comarca que en tingui, envia un
// correu a cada subscriptor que encara no l'hagi rebut avui. Llança
// si no pot llegir events.json o el registre de Brevo; una comarca
// que falla, en canvi, no atura les altres. No torna res.
// ------------------------------------------------------------
async function enviaDigestSetmanal(env, ara) {
  var apiKey = env.BREVO_API_KEY;
  if (!apiKey) {
    throw new Error('falta el secret BREVO_API_KEY.');
  }

  var avui = dataDeParis(ara);
  var final = dataMesDies(avui, DIES_FINESTRA);
  var setmanaText = dataLlegibleCatala(avui);

  var llistes = await llegeixEsdevenimentsDeLaSetmana(env.GITHUB_TOKEN, avui, final);
  var setmana = llistes.setmana;
  var permanents = llistes.permanents;
  if (setmana.length === 0) {
    console.log('enviaDigestSetmanal(): cap acte publicat entre ' + avui + ' i ' + final + '. No s\'envia res.');
    return;
  }

  // LA GUARDA, abans de tocar cap llista i abans d'enviar res. Si
  // aquesta lectura peta, la funció sencera peta i no s'envia res:
  // sense saber a qui ja s'ha enviat, val més quedar-se curt.
  var jaEnviats = await adrecesJaEnviadesAvui(apiKey, avui);

  var pressupost = MAX_ENVIAMENTS_PER_EXECUCIO;
  var totalEnviats = 0;

  for (var i = 0; i < COMARQUES_BREVO.length; i++) {
    var fila = COMARQUES_BREVO[i];
    var actes = actesDeLaComarca(setmana, fila.comarca);
    var actesPermanents = actesDeLaComarca(permanents, fila.comarca);
    if (actes.length === 0) {
      continue; // una comarca sense actes aquesta setmana no envia res; les permanents no fan enviar cap digest per si soles
    }
    if (pressupost <= 0) {
      console.log('enviaDigestSetmanal(): pressupost exhaurit. La propera despertada continuarà per ' + fila.comarca + '.');
      break;
    }

    // Una comarca que peta —un id de llista dolent, Brevo caigut— no
    // ha d'endur-se el digest de les altres quatre.
    try {
      var enviats = await enviaDigestComarca(fila, actes, actesPermanents, env, apiKey, jaEnviats, avui, setmanaText, pressupost);
      pressupost = pressupost - enviats;
      totalEnviats = totalEnviats + enviats;
    } catch (error) {
      console.log('enviaDigestSetmanal(): el digest de ' + fila.comarca + ' ha fallat sencer: ' + error.message);
    }
  }

  var totalAvui = jaEnviats.size + totalEnviats;
  console.log('enviaDigestSetmanal(): ' + totalEnviats + ' correus en aquesta despertada, ' + totalAvui + ' en tot el dia.');

  if (totalAvui >= BREVO_LLINDAR_AVIS) {
    console.log('enviaDigestSetmanal(): AVÍS — ' + totalAvui + ' correus avui, a prop del sostre gratuït de Brevo (' +
      BREVO_MAX_DIARI + ' al dia). Convé planificar el pas a campanyes.');
  }
}

// ------------------------------------------------------------
// Una sola lectura d'events.json, SEMPRE per l'API de continguts de
// GitHub (mai de Pages, que serveix còpies de CDN endarrerides), que
// en treu DUES llistes (Q4 de NOTES.md, «Activitats permanents»):
// «setmana» — els actes publicats que comencen entre dues dates, totes
// dues incloses — i «permanents» — els actes publicats amb
// `periodicitat` no buida i `data_fi >= avui`, tinguin o no ocurrència
// aquella setmana, menys les que encara no han començat. Cada acte es torna a muntar camp a camp perquè tots
// els valors siguin cadenes. Totes dues llistes, ordenades per data i
// hora, potser buides. Torna { setmana, permanents }.
// ------------------------------------------------------------
async function llegeixEsdevenimentsDeLaSetmana(token, avui, final) {
  var actual = await llegeixFitxerGitHub(FITXER_EVENTS, configuracioGitHub(token));
  var tots = actual.dades;
  if (!Array.isArray(tots)) {
    throw new Error(FITXER_EVENTS + ' no conté una llista.');
  }

  var setmana = [];
  var permanents = [];

  for (var i = 0; i < tots.length; i++) {
    var acte = tots[i];

    if (campText(acte, 'estat') !== 'publicat') {
      continue;
    }

    var dataInici = campText(acte, 'data_inici');
    var dataFi = campText(acte, 'data_fi');
    var periodicitat = campText(acte, 'periodicitat');

    var muntat = {
      titol: campText(acte, 'titol'),
      data_inici: dataInici,
      data_fi: dataFi,
      hora: campText(acte, 'hora'),
      lloc: campText(acte, 'lloc'),
      municipi: campText(acte, 'municipi'),
      comarca: campText(acte, 'comarca'),
      categoria: campText(acte, 'categoria'),
      descripcio_ca: campText(acte, 'descripcio_ca'),
      descripcio_fr: campText(acte, 'descripcio_fr'),
      associacio: campText(acte, 'associacio'),
      periodicitat: periodicitat
    };

    if (periodicitat !== '' && dataFi >= avui && !encaraNoHaComencat(muntat, avui)) {
      permanents.push(muntat);
    }

    // Una data buida és "" i queda per sota d'avui: els actes sense
    // data cauen aquí, que és exactament on han de caure.
    if (dataInici >= avui && dataInici <= final) {
      setmana.push(muntat);
    }
  }

  setmana.sort(comparaPerDataIHora);
  permanents.sort(comparaPerDataIHora);
  return { setmana: setmana, permanents: permanents };
}

// ------------------------------------------------------------
// Diu si una permanent encara no ha començat. El bloc de permanents no
// porta cap data: uns assajos de gener anunciats al desembre com
// «dimarts, 19 h» farien venir gent on no hi ha ningú. La que comença
// aquesta setmana ja surt a la llista, el dia que toca.
//
// Només val si porta un interval. Un mercat setmanal de l'ADT66 porta
// una sola data, la de la propera ocurrència, i ja fa temps que es fa.
// ------------------------------------------------------------
function encaraNoHaComencat(acte, avui) {
  return acte.data_inici > avui && acte.data_fi !== acte.data_inici;
}

// ------------------------------------------------------------
// Comparador per a sort: ordena els actes per data d'inici i, dins
// del mateix dia, per hora. Tots dos camps són cadenes. Torna un
// número negatiu, zero o positiu.
// ------------------------------------------------------------
function comparaPerDataIHora(a, b) {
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
}

// ------------------------------------------------------------
// Els actes d'una comarca i prou. Un acte amb la comarca buida o
// desconeguda no surt en cap digest: no hi ha cap llista on posar-lo.
// Torna una llista, potser buida.
// ------------------------------------------------------------
function actesDeLaComarca(esdeveniments, comarca) {
  var triats = [];
  for (var i = 0; i < esdeveniments.length; i++) {
    if (esdeveniments[i].comarca === comarca) {
      triats.push(esdeveniments[i]);
    }
  }
  return triats;
}

// ------------------------------------------------------------
// A qui ja s'ha enviat el digest d'avui, segons el registre
// d'enviaments del mateix Brevo. Torna un conjunt de claus
// "etiqueta|adreça": per comarca I per persona, no només per dia.
// Això és tot el sistema d'idempotència del digest — no hi ha cap
// altre lloc on es desi estat. LLANÇA si el registre no es pot
// llegir, o si hi surt un digest sense l'etiqueta, i és a posta: qui
// la crida no ha d'enviar res.
// ------------------------------------------------------------
async function adrecesJaEnviadesAvui(apiKey, avui) {
  var jaEnviats = new Set();
  var desplacament = 0;

  while (true) {
    var pagina = await paginaHistorialBrevo(apiKey, avui, desplacament);
    var enviaments = pagina.events;

    if (!Array.isArray(enviaments) || enviaments.length === 0) {
      break; // cap enviament més
    }

    for (var i = 0; i < enviaments.length; i++) {
      var enviament = enviaments[i];
      var etiqueta = etiquetaDeDigest(enviament);
      if (etiqueta !== '') {
        jaEnviats.add(clauDEnviament(etiqueta, enviament.email));
      } else if (campText(enviament, 'subject').indexOf(ASSUMPTE_DIGEST) !== -1) {
        throw new Error('Brevo (registre d\'enviaments) porta un digest sense etiqueta: no puc saber qui ja el té.');
      }
    }

    // Una pàgina més curta que el màxim vol dir que ja no n'hi ha més.
    if (enviaments.length < BREVO_PER_PAGINA) {
      break;
    }
    desplacament = desplacament + BREVO_PER_PAGINA;
  }

  return jaEnviats;
}

// ------------------------------------------------------------
// L'etiqueta de digest d'un enviament del registre, o "" si no en
// porta cap. Es busca dins del text perquè Brevo pot tornar l'etiqueta
// sola o dins d'una llista escrita com a text: ["digest-…"].
// ------------------------------------------------------------
function etiquetaDeDigest(enviament) {
  var trobada = /digest-[a-z0-9-]+/.exec(String(enviament.tag || ''));
  if (trobada === null) {
    return '';
  }
  return trobada[0];
}

// ------------------------------------------------------------
// La clau d'un enviament: etiqueta i adreça, aquesta en minúscules
// perquè el registre i la llista no discrepin per una majúscula.
// ------------------------------------------------------------
function clauDEnviament(etiqueta, adreca) {
  return etiqueta + '|' + String(adreca).toLowerCase();
}

// ------------------------------------------------------------
// UNA pàgina del registre d'enviaments d'avui: només els «requests»,
// un per correu que Brevo ha acceptat. Un 204 o un cos buit és una
// pàgina buida i prou. Llança en qualsevol altre error. Torna
// l'objecte de la resposta, que porta .events.
// ------------------------------------------------------------
async function paginaHistorialBrevo(apiKey, avui, desplacament) {
  var url = BREVO_HISTORIAL_URL +
    '?event=requests' +
    '&startDate=' + avui +
    '&endDate=' + avui +
    '&limit=' + BREVO_PER_PAGINA +
    '&offset=' + desplacament;

  var resposta = await fetch(url, {
    method: 'GET',
    headers: {
      'api-key': apiKey,
      'accept': 'application/json'
    }
  });

  if (resposta.status === 204) {
    return { events: [] };
  }
  if (!resposta.ok) {
    var detall = await resposta.text();
    throw new Error('Brevo (registre d\'enviaments) ha respost amb codi ' + resposta.status + '. ' + detall);
  }

  var text = await resposta.text();
  if (text.trim() === '') {
    return { events: [] };
  }
  return JSON.parse(text);
}

// ------------------------------------------------------------
// El digest d'UNA comarca: busca l'id de la llista, es baixa els
// contactes, munta el correu UN SOL COP i l'envia a qui encara no
// l'ha rebut avui. Torna quants correus ha enviat. Llança si la
// configuració de la comarca és dolenta o si no pot llegir la
// llista; un destinatari que falla, en canvi, només es registra.
// ------------------------------------------------------------
async function enviaDigestComarca(fila, actes, actesPermanents, env, apiKey, jaEnviats, avui, setmanaText, pressupost) {
  var llistaId = idDeLlistaBrevo(env, fila);
  var etiqueta = 'digest-' + avui + '-' + fila.etiqueta;
  var assumpte = construeixAssumpte(fila.comarca, setmanaText);
  var html = construeixHtmlDigest(fila.comarca, actes, setmanaText, actesPermanents);

  var destinataris = await contactesDeLlista(llistaId, apiKey);
  var enviats = 0;
  var saltats = 0;

  for (var i = 0; i < destinataris.length; i++) {
    var adreca = destinataris[i];

    // La guarda: aquesta persona ja té el digest d'avui d'aquesta
    // comarca. Se salta sense gastar cap subpetició.
    if (jaEnviats.has(clauDEnviament(etiqueta, adreca))) {
      saltats = saltats + 1;
      continue;
    }

    if (enviats >= pressupost) {
      console.log('enviaDigestComarca(): ' + fila.comarca + ' s\'atura al pressupost d\'aquesta despertada; la següent continuarà.');
      break;
    }

    // Un destinatari que falla no ha d'aturar la resta de la llista.
    try {
      await enviaCorreuTransaccional(apiKey, adreca, assumpte, html, etiqueta);
      enviats = enviats + 1;
    } catch (error) {
      console.log('enviaDigestComarca(): un contacte de ' + fila.comarca + ' no ha rebut el digest: ' + error.message);
    }
    await pausa(PAUSA_ENTRE_CORREUS_MS);
  }

  console.log('enviaDigestComarca(): ' + fila.comarca + ' — ' + destinataris.length + ' contactes, ' +
    enviats + ' enviats, ' + saltats + ' ja el tenien.');
  return enviats;
}

// ------------------------------------------------------------
// L'id de la llista de Brevo d'una comarca, llegit del seu Secret.
// Llança amb un missatge clar si el Secret falta o no és un número:
// una configuració dolenta ha de petar aquí, i no més endins, dins
// d'una URL estranya. El valor no surt mai al missatge d'error.
// Torna l'id com a cadena.
// ------------------------------------------------------------
function idDeLlistaBrevo(env, fila) {
  var valor = env[fila.secret];
  if (!valor) {
    throw new Error('falta el secret ' + fila.secret + ' (l\'id de la llista de ' + fila.comarca + ').');
  }
  if (!/^[0-9]+$/.test(valor)) {
    throw new Error('el secret ' + fila.secret + ' ha de ser un número: és l\'id de la llista de Brevo.');
  }
  return valor;
}

// ------------------------------------------------------------
// Totes les adreces d'una llista de Brevo, pàgina a pàgina. Els
// contactes que Brevo té a la llista negra —baixes i rebots— no hi
// surten. Torna una llista d'adreces, potser buida. Llança si l'API
// falla.
// ------------------------------------------------------------
async function contactesDeLlista(llistaId, apiKey) {
  var adreces = [];
  var desplacament = 0;

  while (true) {
    var pagina = await paginaContactesBrevo(llistaId, apiKey, desplacament);
    var contactes = pagina.contacts;

    if (!Array.isArray(contactes) || contactes.length === 0) {
      break; // cap contacte més
    }

    for (var i = 0; i < contactes.length; i++) {
      var contacte = contactes[i];
      if (contacte.emailBlacklisted === true) {
        continue; // es respecten les baixes i els rebots
      }
      if (contacte.email) {
        adreces.push(contacte.email);
      }
    }

    if (contactes.length < BREVO_PER_PAGINA) {
      break;
    }
    desplacament = desplacament + BREVO_PER_PAGINA;
  }

  return adreces;
}

// ------------------------------------------------------------
// UNA pàgina de contactes d'una llista. Com el registre: un 204 és
// una llista buida, no un error. Llança en qualsevol altre cas.
// Torna l'objecte de la resposta, que porta .contacts.
// ------------------------------------------------------------
async function paginaContactesBrevo(llistaId, apiKey, desplacament) {
  var url = BREVO_CONTACTES_URL + llistaId + '/contacts' +
    '?limit=' + BREVO_PER_PAGINA + '&offset=' + desplacament;

  var resposta = await fetch(url, {
    method: 'GET',
    headers: {
      'api-key': apiKey,
      'accept': 'application/json'
    }
  });

  if (resposta.status === 204) {
    return { contacts: [] };
  }
  if (!resposta.ok) {
    var detall = await resposta.text();
    throw new Error('Brevo (contactes de la llista ' + llistaId + ') ha respost amb codi ' + resposta.status + '. ' + detall);
  }

  var text = await resposta.text();
  if (text.trim() === '') {
    return { contacts: [] };
  }
  return JSON.parse(text);
}

// ------------------------------------------------------------
// UN correu transaccional a UNA adreça. Mai cap campanya, i mai
// diverses adreces al mateix correu: així ningú no veu l'adreça de
// ningú. L'etiqueta és el que després permetrà saber que aquesta
// persona ja té el digest d'avui. `contactPixelTrackingConsent: false`
// diu a Brevo que no compti si aquesta persona l'obre o hi clica
// (D-29). La clau només viatja a la capçalera. No torna res; llança
// si Brevo no l'accepta.
// ------------------------------------------------------------
async function enviaCorreuTransaccional(apiKey, adreca, assumpte, html, etiqueta) {
  var cos = {
    sender: { name: DIGEST_REMITENT_NOM, email: DIGEST_REMITENT_EMAIL },
    to: [ { email: adreca, contactPixelTrackingConsent: false } ],
    replyTo: { email: DIGEST_ADRECA_BAIXA },
    subject: assumpte,
    htmlContent: html,
    tags: [ etiqueta ],
    headers: {
      'List-Unsubscribe': '<mailto:' + DIGEST_ADRECA_BAIXA + '?subject=baixa>'
    }
  };

  var resposta = await fetch(BREVO_ENVIA_URL, {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'accept': 'application/json',
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(cos)
  });

  if (resposta.status !== 201 && resposta.status !== 202) {
    var detall = await resposta.text();
    throw new Error('Brevo (enviament) ha respost amb codi ' + resposta.status + '. ' + detall);
  }
}

// ------------------------------------------------------------
// El digest de PROVA. Munta el digest de debò a partir d'events.json
// però l'envia NOMÉS a l'adreça d'arxiu —la del propietari— i amb
// una etiqueta de prova, que no embruta la guarda del digest real.
// Abans llegeix el registre de Brevo com el digest de debò: si no es
// pot llegir, la prova falla. `provaAlRegistre` diu si hi surt una
// prova anterior d'avui, o sigui si la guarda reconeix els enviaments.
// Serveix per provar la Fase 3b qualsevol dia i a qualsevol hora.
// El cos pot dur { "comarca": "Vallespir" }; si no en duu cap, envia
// una mostra de cada comarca que tingui actes. Torna la Response.
// ------------------------------------------------------------
async function respostaDigestDeProva(request, env) {
  var adreca = env.ADRECA_ARXIU;
  if (!adreca) {
    console.log('respostaDigestDeProva(): falta la variable ADRECA_ARXIU; no sé on enviar la prova.');
    return respostaJson(500, { ok: false, error: 'falta ADRECA_ARXIU' });
  }

  var apiKey = env.BREVO_API_KEY;
  if (!apiKey) {
    console.log('respostaDigestDeProva(): falta el secret BREVO_API_KEY.');
    return respostaJson(500, { ok: false, error: 'falta BREVO_API_KEY' });
  }

  // El cos és opcional: un cos buit vol dir «totes les comarques».
  var comarcaDemanada = '';
  try {
    var cos = await request.json();
    if (cos !== null && typeof cos === 'object' && !Array.isArray(cos)) {
      comarcaDemanada = campText(cos, 'comarca');
    }
  } catch (error) {
    comarcaDemanada = '';
  }

  var ara = new Date();
  var avui = dataDeParis(ara);
  var final = dataMesDies(avui, DIES_FINESTRA);
  var setmanaText = dataLlegibleCatala(avui);

  var llistes = null;
  try {
    llistes = await llegeixEsdevenimentsDeLaSetmana(env.GITHUB_TOKEN, avui, final);
  } catch (error) {
    console.log('respostaDigestDeProva(): no he pogut llegir ' + FITXER_EVENTS + ': ' + error.message);
    return respostaJson(500, { ok: false, error: 'no he pogut llegir ' + FITXER_EVENTS });
  }
  var setmana = llistes.setmana;
  var permanents = llistes.permanents;

  var etiquetaDeProva = 'digest-prova-' + avui;
  var jaEnviats = null;
  try {
    jaEnviats = await adrecesJaEnviadesAvui(apiKey, avui);
  } catch (error) {
    console.log('respostaDigestDeProva(): ' + error.message);
    return respostaJson(500, { ok: false, error: error.message });
  }

  var enviats = 0;
  var comarques = [];

  for (var i = 0; i < COMARQUES_BREVO.length; i++) {
    var fila = COMARQUES_BREVO[i];
    if (comarcaDemanada !== '' && comarcaDemanada !== fila.comarca) {
      continue;
    }

    var actes = actesDeLaComarca(setmana, fila.comarca);
    var actesPermanents = actesDeLaComarca(permanents, fila.comarca);
    if (actes.length === 0) {
      continue;
    }

    var assumpte = '[PROVA] ' + construeixAssumpte(fila.comarca, setmanaText);
    var html = construeixHtmlDigest(fila.comarca, actes, setmanaText, actesPermanents);

    try {
      await enviaCorreuTransaccional(apiKey, adreca, assumpte, html, etiquetaDeProva);
      enviats = enviats + 1;
      comarques.push(fila.comarca);
    } catch (error) {
      console.log('respostaDigestDeProva(): la prova de ' + fila.comarca + ' ha fallat: ' + error.message);
    }
  }

  console.log('respostaDigestDeProva(): ' + enviats + ' correus de prova a l\'adreça d\'arxiu. Finestra ' + avui + ' … ' + final + '.');
  return respostaJson(200, {
    ok: true,
    finestra: avui + ' … ' + final,
    actes: setmana.length,
    permanents: permanents.length,
    enviats: enviats,
    comarques: comarques,
    provaAlRegistre: jaEnviats.has(clauDEnviament(etiquetaDeProva, adreca))
  });
}

// ============================================================
// L'HTML DEL DIGEST
//
// La meitat PURA del digest: només munta text i dates, i no crida
// cap API. És el mateix disseny que ja estava aprovat al
// primer digest: targeta blanca sobre fons
// clar, actes agrupats per dia sota una capçalera amb un punt
// daurat, el vermell només a l'hora i al «Fins al…», la categoria
// com una etiqueta negra. Taules i estils en línia, sense fonts
// externes ni imatges, perquè es vegi bé a tots els clients de
// correu — que és per què aquí NO hi ha ni Fraunces ni Montserrat.
// ============================================================

// --- Els colors del web («sang i or» només com a accent) ---
var COLOR_TINTA = '#1a1a1a';        // quasi negre: títols i capçaleres de dia
var COLOR_TINTA_SUAU = '#6f6862';   // tinta apagada: francès i text secundari
var COLOR_ACCENT = '#b5121b';       // vermell: només data i hora
var COLOR_OR = '#fcdd09';           // or: només el punt del dia
var COLOR_VORA = '#e7e4df';         // filets i vora de la targeta
var COLOR_VORA_SUAU = '#f0ede7';    // separador entre actes
var COLOR_FONS = '#f2f1ed';         // fons de la pàgina, darrere la targeta

// --- Els noms dels mesos i dels dies, idèntics als del web ---
var MESOS_CATALA = [
  'gener', 'febrer', 'març', 'abril', 'maig', 'juny',
  'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'
];
var MESOS_FRANCES = [
  'janvier', 'février', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'
];
var DIES_CATALA = ['Diumenge', 'Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte'];
var DIES_FRANCES = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];

// ------------------------------------------------------------
// L'assumpte del digest d'una comarca, en el format acordat:
// «Agenda cultural — [Comarca] — setmana del [data]». Torna la línia.
// ------------------------------------------------------------
function construeixAssumpte(comarca, setmanaText) {
  return ASSUMPTE_DIGEST + comarca + ' — setmana del ' + setmanaText;
}

// ------------------------------------------------------------
// L'HTML sencer del correu d'una comarca: una targeta blanca amb la
// capçalera, els actes agrupats per dia, el bloc compacte de
// permanents (fora del bucle de dies, i sí quan la setmana és buida)
// i el peu de baixa. Torna la cadena d'HTML.
// ------------------------------------------------------------
function construeixHtmlDigest(comarca, esdeveniments, setmanaText, permanents) {
  var contextLinia = escapaHtml(comarca + ' · setmana del ' + setmanaText);

  var cos = '';
  var diaAnterior = '';
  for (var i = 0; i < esdeveniments.length; i++) {
    var esdeveniment = esdeveniments[i];
    if (esdeveniment.data_inici !== diaAnterior) {
      cos = cos + construeixCapcaleraDia(esdeveniment.data_inici);
      diaAnterior = esdeveniment.data_inici;
    }
    cos = cos + construeixBlocEsdeveniment(esdeveniment);
  }

  cos = cos + construeixBlocPermanents(permanents);

  var peu = construeixPeuBaixa();

  var html =
    '<!DOCTYPE html>' +
    '<html lang="ca"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"></head>' +
    '<body style="margin:0;padding:0;background-color:' + COLOR_FONS + ';">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:' + COLOR_FONS + ';">' +
    '<tr><td align="center" style="padding:16px;">' +
    '<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background-color:#ffffff;border:1px solid ' + COLOR_VORA + ';">' +
    '<tr><td style="padding:24px 26px 16px;border-bottom:1px solid ' + COLOR_VORA + ';">' +
    '<div style="font-family:Georgia,\'Times New Roman\',serif;font-size:15px;color:' + COLOR_TINTA + ';letter-spacing:0.02em;">Agenda cultural</div>' +
    '<div style="font-family:Georgia,\'Times New Roman\',serif;font-weight:bold;font-size:23px;color:' + COLOR_TINTA + ';line-height:1.1;">Catalunya Nord</div>' +
    '<div lang="fr" style="font-family:Georgia,\'Times New Roman\',serif;font-style:italic;font-size:12px;color:' + COLOR_TINTA_SUAU + ';padding-top:4px;">Agenda culturel — Catalogne Nord</div>' +
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:' + COLOR_TINTA_SUAU + ';padding-top:8px;">' + contextLinia + '</div>' +
    '</td></tr>' +
    '<tr><td style="padding:0 26px 6px;">' + cos + '</td></tr>' +
    '<tr><td style="padding:16px 26px 24px;border-top:1px solid ' + COLOR_VORA + ';">' + peu + '</td></tr>' +
    '</table></td></tr></table></body></html>';

  return html;
}

// ------------------------------------------------------------
// La capçalera d'un dia, «30 Juny, Dimarts · 30 Juin, Mardi», amb el
// punt daurat, igual que al web. Català primer, francès en cursiva.
// Torna la cadena d'HTML.
// ------------------------------------------------------------
function construeixCapcaleraDia(dataText) {
  var data = objecteDataDe(dataText);
  var textCa;
  var textFr;
  if (data === null) {
    textCa = dataText;
    textFr = '';
  } else {
    textCa = etiquetaDiaCatala(data);
    textFr = etiquetaDiaFrances(data);
  }

  var punt = '<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background-color:' + COLOR_OR + ';margin-right:8px;vertical-align:middle;"></span>';

  var html =
    '<div style="border-bottom:1px solid ' + COLOR_VORA + ';padding-bottom:6px;margin:22px 0 10px;">' +
    punt +
    '<span style="font-family:Georgia,\'Times New Roman\',serif;font-weight:bold;font-size:15px;color:' + COLOR_TINTA + ';vertical-align:middle;">' + escapaHtml(textCa) + '</span>';
  if (textFr !== '') {
    html = html + '<span lang="fr" style="font-family:Georgia,\'Times New Roman\',serif;font-style:italic;font-size:13px;color:' + COLOR_TINTA_SUAU + ';vertical-align:middle;"> · ' + escapaHtml(textFr) + '</span>';
  }
  html = html + '</div>';
  return html;
}

// ------------------------------------------------------------
// El bloc d'UN acte: l'etiqueta negra de categoria, el títol, la
// línia de dades (hora i «Fins al…» en vermell, més el lloc), la
// descripció catalana, la francesa en cursiva i qui l'organitza.
// Tot valor dinàmic passa per escapaHtml. Torna la cadena d'HTML.
// ------------------------------------------------------------
function construeixBlocEsdeveniment(esdeveniment) {
  var xipCategoria = construeixXipCategoria(esdeveniment.categoria);
  var titol = escapaHtml(esdeveniment.titol);
  var meta = construeixMeta(esdeveniment);
  var descCa = escapaHtml(esdeveniment.descripcio_ca);
  var descFr = escapaHtml(esdeveniment.descripcio_fr);
  var associacio = esdeveniment.associacio;

  var bloc =
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid ' + COLOR_VORA_SUAU + ';">' +
    '<tr><td style="padding:14px 0;">';

  if (xipCategoria !== '') {
    bloc = bloc + '<div style="padding-bottom:8px;">' + xipCategoria + '</div>';
  }

  bloc = bloc + '<div style="font-family:Georgia,\'Times New Roman\',serif;font-weight:bold;font-size:17px;line-height:1.25;color:' + COLOR_TINTA + ';">' + titol + '</div>';

  if (meta !== '') {
    bloc = bloc + '<div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:' + COLOR_TINTA_SUAU + ';padding-top:6px;">' + meta + '</div>';
  }
  if (descCa !== '') {
    bloc = bloc + '<div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:' + COLOR_TINTA + ';padding-top:8px;line-height:1.5;">' + descCa + '</div>';
  }
  if (descFr !== '') {
    bloc = bloc + '<div lang="fr" style="font-family:Georgia,\'Times New Roman\',serif;font-style:italic;font-size:13px;color:' + COLOR_TINTA_SUAU + ';padding-top:4px;line-height:1.5;">' + descFr + '</div>';
  }
  if (associacio !== '') {
    bloc = bloc + '<div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;color:' + COLOR_TINTA_SUAU + ';padding-top:6px;">Organitza · Organise : ' + escapaHtml(associacio) + '</div>';
  }

  bloc = bloc + '</td></tr></table>';
  return bloc;
}

// ------------------------------------------------------------
// El bloc compacte de les activitats permanents (regla 3 i Q4 de
// NOTES.md, «Activitats permanents»): germana de
// construeixBlocEsdeveniment(), però sense cartell, sense categoria i
// amb la periodicitat escrita tal com és —una línia per acte, mai una
// línia per ocurrència. Surt també quan la finestra de la setmana és
// buida. Torna "" si no hi ha cap permanent vigent per a la comarca.
// ------------------------------------------------------------
function construeixBlocPermanents(permanents) {
  if (permanents.length === 0) {
    return '';
  }

  var files = '';
  for (var i = 0; i < permanents.length; i++) {
    files = files + construeixLiniaPermanent(permanents[i]);
  }

  return (
    '<div style="margin:22px 0 4px;padding:12px 14px;background-color:' + COLOR_FONS + ';border:1px solid ' + COLOR_VORA + ';">' +
    '<div style="font-family:Georgia,\'Times New Roman\',serif;font-weight:bold;font-size:13px;color:' + COLOR_TINTA + ';text-transform:uppercase;letter-spacing:0.04em;">Activitats permanents</div>' +
    '<div lang="fr" style="font-family:Georgia,\'Times New Roman\',serif;font-style:italic;font-size:11px;color:' + COLOR_TINTA_SUAU + ';padding-bottom:8px;">Activités permanentes</div>' +
    files +
    '</div>'
  );
}

// ------------------------------------------------------------
// Una línia d'UNA activitat permanent: el títol, la periodicitat tal
// com s'ha escrit (en vermell, com la resta de dades) i el lloc, si en
// té. Sense cartell, sense categoria, sense descripció. Torna la
// cadena d'HTML.
// ------------------------------------------------------------
function construeixLiniaPermanent(esdeveniment) {
  var titol = escapaHtml(esdeveniment.titol);
  var lloc = escapaHtml(textLloc(esdeveniment));

  var linia =
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:' + COLOR_TINTA + ';padding:4px 0;line-height:1.4;">' +
    '<strong>' + titol + '</strong> — ' + spanAccent(esdeveniment.periodicitat);
  if (lloc !== '') {
    linia = linia + ' · ' + lloc;
  }
  linia = linia + '</div>';
  return linia;
}

// ------------------------------------------------------------
// L'etiqueta negra amb el nom de la categoria, o "" si l'acte no en
// té cap. Torna la cadena d'HTML.
// ------------------------------------------------------------
function construeixXipCategoria(categoria) {
  if (categoria === '') {
    return '';
  }
  var text = escapaHtml(categoria);
  return '<span style="display:inline-block;background-color:' + COLOR_TINTA + ';color:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:bold;letter-spacing:0.06em;text-transform:uppercase;padding:3px 9px;">' + text + '</span>';
}

// ------------------------------------------------------------
// La línia de dades d'un acte: l'hora («18:30 h», en vermell), el
// lloc i el municipi, i per als actes de més d'un dia el «Fins al…
// · Jusqu'au…» (també en vermell). Les parts s'uneixen amb « · ».
// Torna la línia, o "" si no hi ha res a dir.
// ------------------------------------------------------------
function construeixMeta(esdeveniment) {
  var parts = [];

  if (esdeveniment.hora !== '') {
    parts.push(spanAccent(esdeveniment.hora + ' h'));
  }

  var lloc = textLloc(esdeveniment);
  if (lloc !== '') {
    parts.push(escapaHtml(lloc));
  }

  if (esdeveniment.data_fi !== '' && esdeveniment.data_fi !== esdeveniment.data_inici) {
    var fins = finsAl(esdeveniment.data_fi);
    if (fins !== '') {
      parts.push(spanAccent(fins));
    }
  }

  if (parts.length === 0) {
    return '';
  }
  return parts.join(' · ');
}

// ------------------------------------------------------------
// Embolcalla un tros de text amb el vermell d'accent, en negreta.
// El text s'escapa aquí dins. Torna la cadena d'HTML.
// ------------------------------------------------------------
function spanAccent(text) {
  return '<span style="color:' + COLOR_ACCENT + ';font-weight:bold;">' + escapaHtml(text) + '</span>';
}

// ------------------------------------------------------------
// El lloc de l'acte com a text: «lloc, municipi», només un dels dos,
// o "" si no se'n sap cap. Torna text CRU, sense escapar: qui la
// crida ja l'escapa.
// ------------------------------------------------------------
function textLloc(esdeveniment) {
  var lloc = esdeveniment.lloc;
  var municipi = esdeveniment.municipi;
  if (lloc !== '' && municipi !== '') {
    return lloc + ', ' + municipi;
  }
  if (lloc !== '') {
    return lloc;
  }
  if (municipi !== '') {
    return municipi;
  }
  return '';
}

// ------------------------------------------------------------
// El «Fins al … · Jusqu'au …» d'una data de fi, amb les
// contraccions catalanes correctes (a l'1, al 20, d'agost) i el
// «1er» francès, com al web. Torna "" si la data no és bona.
// ------------------------------------------------------------
function finsAl(dataText) {
  var data = objecteDataDe(dataText);
  if (data === null) {
    return '';
  }
  var dia = data.getDate();
  var mesCa = MESOS_CATALA[data.getMonth()];
  var mesFr = MESOS_FRANCES[data.getMonth()];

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

// ------------------------------------------------------------
// Cert si una paraula comença per vocal, per triar entre «de» i «d'».
// ------------------------------------------------------------
function comencaAmbVocal(paraula) {
  return 'aeiouàéèíòóú'.indexOf(paraula.charAt(0)) !== -1;
}

// ------------------------------------------------------------
// Converteix "AAAA-MM-DD" en un objecte Date, només per llegir-ne el
// dia del mes i el dia de la setmana. Torna null si el format no és
// bo.
// ------------------------------------------------------------
function objecteDataDe(dataText) {
  if (dataText === '') {
    return null;
  }
  var parts = dataText.split('-');
  if (parts.length !== 3) {
    return null;
  }
  var any = parseInt(parts[0], 10);
  var mes = parseInt(parts[1], 10);
  var dia = parseInt(parts[2], 10);
  if (isNaN(any) || isNaN(mes) || isNaN(dia) || mes < 1 || mes > 12 || dia < 1 || dia > 31) {
    return null;
  }
  return new Date(any, mes - 1, dia);
}

// ------------------------------------------------------------
// L'etiqueta catalana d'un dia: «30 Juny, Dimarts».
// ------------------------------------------------------------
function etiquetaDiaCatala(data) {
  return data.getDate() + ' ' + majuscula(MESOS_CATALA[data.getMonth()]) + ', ' + DIES_CATALA[data.getDay()];
}

// ------------------------------------------------------------
// L'etiqueta francesa d'un dia: «30 Juin, Mardi» («1er» el dia u).
// ------------------------------------------------------------
function etiquetaDiaFrances(data) {
  var dia = data.getDate();
  var diaFr;
  if (dia === 1) {
    diaFr = '1er';
  } else {
    diaFr = String(dia);
  }
  return diaFr + ' ' + majuscula(MESOS_FRANCES[data.getMonth()]) + ', ' + DIES_FRANCES[data.getDay()];
}

// ------------------------------------------------------------
// La paraula amb la primera lletra en majúscula.
// ------------------------------------------------------------
function majuscula(paraula) {
  if (paraula === '') {
    return '';
  }
  return paraula.charAt(0).toUpperCase() + paraula.slice(1);
}

// ------------------------------------------------------------
// El peu del correu: l'enllaç al web i la nota de baixa bilingüe.
// Brevo NO afegeix cap enllaç de baixa als correus transaccionals,
// així que la nota hi ha de ser sempre, a tots els missatges. Les
// baixes van a contacte@clm.cat i no a agenda@clm.cat: agenda@ el
// llegeix el gestor email() d'aquest mateix Worker, i una petició de
// baixa hi entraria com una fila nova a la cua del curador.
// Torna la cadena d'HTML.
// ------------------------------------------------------------
function construeixPeuBaixa() {
  var enllac =
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:12px;padding-bottom:10px;">' +
    '<a href="' + escapaHtml(AGENDA_URL) + '" style="color:' + COLOR_ACCENT + ';font-weight:bold;text-decoration:none;">Veure tota l’agenda · Voir tout l’agenda</a>' +
    '</div>';

  var text =
    'Reps aquest correu perquè estàs subscrit/a a l’agenda cultural de la Catalunya Nord. ' +
    'Per donar-te de baixa, respon a aquest correu amb la paraula «baixa» o escriu a ' +
    escapaHtml(DIGEST_ADRECA_BAIXA) + '.' +
    '<br><span style="font-style:italic;">' +
    'Vous recevez ce message car vous êtes abonné·e à l’agenda culturel de Catalogne Nord. ' +
    'Pour vous désabonner, répondez « baixa » à ce courriel ou écrivez à ' +
    escapaHtml(DIGEST_ADRECA_BAIXA) + '.' +
    '</span>';

  return enllac + '<div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;color:' + COLOR_TINTA_SUAU + ';line-height:1.5;">' + text + '</div>';
}

// ------------------------------------------------------------
// Converteix "2026-09-14" en «14 de setembre de 2026». Serveix per
// a la línia d'assumpte. Torna "" si la data és buida o dolenta.
// ------------------------------------------------------------
function dataLlegibleCatala(dataText) {
  var data = objecteDataDe(dataText);
  if (data === null) {
    return '';
  }
  var dia = data.getDate();
  var mesNom = MESOS_CATALA[data.getMonth()];
  var any = data.getFullYear();

  var preposicio;
  if (comencaAmbVocal(mesNom)) {
    preposicio = 'd’';
  } else {
    preposicio = 'de ';
  }
  return dia + ' ' + preposicio + mesNom + ' de ' + any;
}

// ------------------------------------------------------------
// El text amb els caràcters especials de l'HTML convertits en
// entitats. El contingut dels actes ve de fora —correus
// d'associacions, formularis— i no pot injectar mai marcatge dins
// del correu. Torna "" si no hi ha res.
// ------------------------------------------------------------
function escapaHtml(text) {
  if (text === null || text === undefined) {
    return '';
  }
  var resultat = String(text);
  resultat = resultat.replace(/&/g, '&amp;');
  resultat = resultat.replace(/</g, '&lt;');
  resultat = resultat.replace(/>/g, '&gt;');
  resultat = resultat.replace(/"/g, '&quot;');
  resultat = resultat.replace(/'/g, '&#39;');
  return resultat;
}
