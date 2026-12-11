// ---------------------------------------------------------------------------
// FONTS DE LES ENTITATS — ELS CANALS RSS DELS WEBS D'ASSOCIACIONS (D-20)
//
// Una sola feina: llegir el canal RSS del web de cada entitat de
// FONTS_ENTITATS, demanar a Claude els actes de cada article nou i encuar-los
// a `pendents.json`. Ningú no ha de reenviar res: si l'entitat publica l'acte
// al seu web, arriba a la cua.
//
//   baixaCanal()  ->  llegeixArticles()  ->  triaArticles()
//                 ->  demanaExtraccioClaude()  ->  filesDeLArticle()
//                 ->  escriuNoves()
//
// ÉS EL SEGON PAS DE L'ACTION, NO UNA PORTA DEL WORKER. Va darrere de la
// sincronització de l'ADT66 al mateix workflow (.github/workflows/
// sincronitza-adt66.yml), amb el mateix `en_sec`, i com ella escriu NOMÉS
// `pendents.json`, per l'API de continguts, sense `git push`. No toca
// `events.json`, ni Cloudinary, ni el Worker.
//
// QUINS ESTATS TRACTA (§4 de CLAUDE.md ho exigeix declarat):
//
//   - Les files que ESCRIU són sempre `pendent`: surten de filaSegura().
//   - De les files que JA HI HA en llegeix NOMÉS `font_url`, de TOTES, sigui
//     quin sigui l'estat (`pendent`, `publicat`, `rebutjat` o un d'inesperat),
//     i no en filtra cap per estat: un article ja és conegut si alguna fila en
//     porta l'adreça. Filtrar-hi «només les pendents» faria tornar cada
//     setmana l'article rebutjat. No en reescriu ni en treu cap: la poda és
//     cosa del pas de l'ADT66.
//
// LA MEMÒRIA ÉS LA CUA, i res més (§3 de CLAUDE.md: l'estat viu en dos JSON).
// Cada fila que surt d'un article porta l'adreça de l'article a `font_url`.
// Un article sense cap acte deixa igualment una fila buida amb l'adreça i un
// avís: el curador la rebutja i queda com a memòria, i l'article no es torna a
// demanar. Cap tag nou a `nota_curador`, i per tant filaSegura() i la seva
// còpia del Worker no canvien.
//
// EL PROMPT ÉS EL MESTRE, prompts/extract-event.txt, llegit del disc i sense
// tocar-lo: el text de l'article va darrere de `CORREU:` com a «Assumpte:
// <títol>» més el text sense etiquetes, i les imatges de l'article (fins a
// MAX_CARTELLS_PER_ARTICLE) davant, per URL, igual que fa
// demanaExtraccioClaude() del Worker amb els cartells d'un correu. El model
// les ha de veure: a l'article de la rifla d'Aire Nou, l'hora i el preu només
// són al cartell.
//
// EL CARTELL VA TAL QUAL a `imatge_url`, amb l'adreça del web de l'entitat. El
// curador el copia a Cloudinary en publicar (D-07); l'Action no hi toca.
//
// EN SEC (`--en-sec`) HO FA TOT, crides a Claude incloses si hi ha clau, i no
// escriu res. Aquí no cal l'interruptor `--amb-claude` del pas de l'ADT66: el
// pressupost és de 20 crides, no de 300, i és la manera de veure les files al
// registre del run abans del primer run de debò. Cada passada en sec torna a
// pagar els mateixos articles, perquè no deixa memòria.
//
// QUAN SURT EN VERMELL: si un canal no s'ha pogut llegir, si hi havia articles
// a llegir i falta ANTHROPIC_API_KEY, o si hi havia articles i no se n'ha
// pogut llegir cap. Una fallada de configuració ha de ser visible.
//
// Ús des del terminal (Node 18 o superior, cap dependència):
//
//   node eines/fonts-entitats.js --en-sec          -> ho fa tot menys escriure
//   node eines/fonts-entitats.js                   -> llegeix, crida i escriu
//   node eines/fonts-entitats.js --pressupost=3    -> com a molt 3 crides
//
// Secrets a l'entorn, els mateixos del pas de l'ADT66: GITHUB_TOKEN (sense,
// `pendents.json` es llegeix del disc i no es pot escriure) i
// ANTHROPIC_API_KEY.
//
// Les proves són a proves/lector-rss.test.js.
// ---------------------------------------------------------------------------

var fs = require('fs');
var path = require('path');

// La forma de cada fila (els divuit camps, sostres, dates, llistes, adreces).
var segura = require('./fila-segura.js');

// La regla de «l'acte ja ha passat», la mateixa del curador i de la poda.
var esCaducada = require('../curador-cua.js').esCaducada;

// Quines adreces poden anar a un enllaç o a una imatge: http i https.
var esUrlSegura = require('../url-segura.js').esUrlSegura;

// La comarca de cada poble, la mateixa taula que fa servir el mapeig de l'ADT66.
var obtenComarca = require('./comarca-per-poble.js').obtenComarca;


// --- Les entitats -----------------------------------------------------------

// Els canals que es llegeixen. AFEGIR UNA ENTITAT ÉS AFEGIR-HI UNA LÍNIA:
// `associacio` és el nom que va a la fila quan el model no en diu cap, i `url`
// l'adreça del canal RSS 2.0 (Atom no es llegeix).
var FONTS_ENTITATS = [
  { associacio: 'Aire Nou de Baó', url: 'https://www.airenou.cat/?view=category&id=25&format=feed&type=rss' }
];


// --- Constants: quins articles ----------------------------------------------

// Només els articles publicats aquests darrers dies (`pubDate`). Un article
// més vell no es llegeix mai, conegut o no.
var FINESTRA_DIES = 45;

// Com a molt, tants articles nous per canal i passada. Els altres esperen la
// passada següent: un web que en publica deu de cop no es menja el pressupost.
var MAX_ARTICLES_PER_CANAL = 5;


// --- Constants: la baixada --------------------------------------------------
// El mateix sostre que la baixada del flux de l'ADT66
// (eines/adt66-sincronitza.js): un minut i 20 MB.
var TEMPS_MAXIM_CANAL_MS = 60000;
var BYTES_MAXIMS_CANAL = 20000000;

// Com es presenta el lector als webs de les entitats.
var AGENT = 'agenda-catalunya-nord/1.0 (+https://agenda.clm.cat)';


// --- Constants: Claude ------------------------------------------------------
// Les mateixes del Worker i del pas de l'ADT66 (§7 de CLAUDE.md). El model
// porta sufix perquè és d'aquest camí: es pot canviar sense tocar els altres.
var CLAUDE_MODEL_FONTS = 'claude-haiku-5-5';
var CLAUDE_URL = 'https://api.anthropic.com/v1/messages';
var CLAUDE_VERSIO_API = '2026-10-21';
var CLAUDE_MAX_TOKENS = 8192;
var TEMPS_MAXIM_CLAUDE_MS = 120000;

// Les crides d'una passada, com a molt: una per article. És un sostre de
// despesa, a part dels 300 del pas de l'ADT66.
var PRESSUPOST_CRIDES_FONTS = 20;

// La pausa entre dues crides, la mateixa del pas de l'ADT66.
var PAUSA_ENTRE_CRIDES_MS = 4500;

// Les imatges d'un article que veu el model, com a molt, i els caràcters del
// text: els mateixos sostres que el correu (MAX_CARTELLS_PER_CORREU i
// MAX_CARACTERS_CORREU del Worker).
var MAX_CARTELLS_PER_ARTICLE = 4;
var MAX_CARACTERS_TEXT = 20000;

// Els actes d'un article que s'encuen, com a molt (el prompt diu «fins a deu»).
var MAX_ACTES_PER_ARTICLE = 10;

// El prompt d'extracció, el mestre. Es llegeix del disc, no se'n fa cap còpia.
var RUTA_PROMPT = path.join(__dirname, '..', 'prompts', 'extract-event.txt');


// --- Constants: GitHub ------------------------------------------------------
var REPOSITORI_PER_OMISSIO = 'CLMVallespir/agenda-catalogne-nord';
var BRANCA = 'main';
var FITXER_PENDENTS = 'pendents.json';


// --- La passada -------------------------------------------------------------

// ------------------------------------------------------------
// Fa una passada sencera per tots els canals. `opcions` és { enSec, token,
// clauClaude, repositori, avui, pressupost, pausaMs, fonts, baixa,
// cridaClaude, pendents, escriu }; les cinc últimes són per a les proves:
//
//   fonts        la llista de canals (per omissió, FONTS_ENTITATS)
//   baixa        function(url) -> promesa del text del canal
//   cridaClaude  function(article, avui) -> promesa de la resposta del model
//   pendents     la cua, ja llegida
//   escriu       function(files) -> promesa; el que escriu les files noves
//
// Torna l'informe: { canals: [{ associacio, url, error, articles,
// dinsFinestra, coneguts, aLlegir, ajornats }], articles: [{ titol, link,
// motiu, files }], noves, aLlegir, llegits, escrit, motiuSenseClaude }.
// ------------------------------------------------------------
async function llegeixFonts(opcions) {
  var config = configuracio(opcions);
  var cua = await llegeixCua(config);
  var conegudes = adrecesConegudes(cua);

  var informe = {
    canals: [],
    articles: [],
    noves: [],
    aLlegir: 0,
    llegits: 0,
    escrit: false,
    motiuSenseClaude: config.motiuSenseClaude
  };

  // 1. Els canals, un per un. Un canal que falla no atura els altres.
  var pendentsDeLlegir = [];
  for (var i = 0; i < config.fonts.length; i++) {
    var font = config.fonts[i];
    var canal = { associacio: font.associacio, url: font.url, error: '', articles: 0,
      dinsFinestra: 0, coneguts: 0, aLlegir: 0, ajornats: 0 };
    informe.canals.push(canal);

    try {
      var xml = await config.baixa(font.url);
      var articles = llegeixArticles(xml);
      var tria = triaArticles(articles, conegudes, config.avui);
      canal.articles = articles.length;
      canal.dinsFinestra = tria.dinsFinestra;
      canal.coneguts = tria.coneguts;
      canal.aLlegir = tria.triats.length;
      canal.ajornats = tria.ajornats;
      for (var j = 0; j < tria.triats.length; j++) {
        pendentsDeLlegir.push({ font: font, article: tria.triats[j] });
      }
    } catch (error) {
      canal.error = error.message;
    }
  }

  informe.aLlegir = pendentsDeLlegir.length;

  // 2. Claude, un article per crida, fins al pressupost.
  var crides = 0;
  var quotaExhaurida = false;
  for (var k = 0; k < pendentsDeLlegir.length; k++) {
    var peca = pendentsDeLlegir[k];
    var registre = { titol: peca.article.titol, link: peca.article.link, motiu: '', files: 0 };
    informe.articles.push(registre);

    if (config.cridaClaude === null) {
      registre.motiu = 'no llegit: ' + config.motiuSenseClaude;
      continue;
    }
    if (quotaExhaurida) {
      registre.motiu = 'no llegit: la quota de Claude s\'ha acabat';
      continue;
    }
    if (crides >= config.pressupost) {
      registre.motiu = 'no llegit: pressupost de crides exhaurit';
      continue;
    }

    if (crides > 0) {
      await espera(config.pausaMs);
    }
    crides++;

    try {
      var resposta = await config.cridaClaude(peca.article, config.avui);
      var resultat = filesDeLArticle(resposta, peca.article, peca.font, config.avui);
      registre.files = resultat.files.length;
      registre.motiu = resultat.motiu;
      informe.llegits++;
      for (var m = 0; m < resultat.files.length; m++) {
        informe.noves.push(resultat.files[m]);
      }
    } catch (error) {
      registre.motiu = 'crida fallida: ' + error.message.slice(0, 300);
      if (esQuotaExhaurida(error.message)) {
        quotaExhaurida = true;
      }
    }
  }

  // 3. L'escriptura, una sola, i mai en sec.
  if (!config.enSec && informe.noves.length > 0) {
    await config.escriu(informe.noves);
    informe.escrit = true;
  }

  return informe;
}

// ------------------------------------------------------------
// La configuració sencera d'una passada, amb tot el que hi falti resolt un
// sol cop. Torna l'objecte de configuració.
// ------------------------------------------------------------
function configuracio(opcions) {
  var donades = opcions || {};
  var config = {
    enSec: donades.enSec === true,
    token: donades.token || '',
    repositori: donades.repositori || REPOSITORI_PER_OMISSIO,
    avui: donades.avui || new Date().toISOString().slice(0, 10),
    pressupost: PRESSUPOST_CRIDES_FONTS,
    pausaMs: PAUSA_ENTRE_CRIDES_MS,
    fonts: donades.fonts || FONTS_ENTITATS,
    baixa: donades.baixa || baixaCanal,
    pendents: donades.pendents || null,
    cridaClaude: null,
    motiuSenseClaude: ''
  };

  if (typeof donades.pressupost === 'number') {
    config.pressupost = donades.pressupost;
  }
  if (typeof donades.pausaMs === 'number') {
    config.pausaMs = donades.pausaMs;
  }

  // La crida a Claude: la injectada, o la de debò si hi ha clau.
  var clau = donades.clauClaude || '';
  if (typeof donades.cridaClaude === 'function') {
    config.cridaClaude = donades.cridaClaude;
  } else if (clau !== '') {
    config.cridaClaude = function (article, avui) {
      return demanaExtraccioClaude(article, avui, clau);
    };
  } else {
    config.motiuSenseClaude = 'falta el secret ANTHROPIC_API_KEY';
  }

  // L'escriptura: la injectada, o la de debò per l'API de GitHub.
  if (typeof donades.escriu === 'function') {
    config.escriu = donades.escriu;
  } else {
    config.escriu = function (files) {
      return escriuNoves(files, config);
    };
  }

  return config;
}


// --- La baixada i la lectura del canal --------------------------------------

// ------------------------------------------------------------
// Baixa un canal RSS i en torna el text. Llança si el web no respon bé, si
// triga més de TEMPS_MAXIM_CANAL_MS o si passa de BYTES_MAXIMS_CANAL.
// ------------------------------------------------------------
async function baixaCanal(url) {
  var resposta = await fetch(url, {
    method: 'GET',
    headers: { 'User-Agent': AGENT },
    signal: AbortSignal.timeout(TEMPS_MAXIM_CANAL_MS)
  });

  if (!resposta.ok) {
    throw new Error('no he pogut llegir el canal (codi ' + resposta.status + ').');
  }

  return await textAmbSostre(resposta, BYTES_MAXIMS_CANAL);
}

// ------------------------------------------------------------
// El cos d'una resposta com a text UTF-8, llegit a trossos i tallat si passa
// de `sostre` bytes. Mateixa regla que textAmbSostre() d'adt66-sincronitza.js.
// ------------------------------------------------------------
async function textAmbSostre(resposta, sostre) {
  var declarada = Number(resposta.headers.get('content-length'));
  if (declarada > sostre) {
    throw new Error('el canal fa ' + declarada + ' bytes, més del sostre de ' + sostre + '.');
  }

  var lector = resposta.body.getReader();
  var trossos = [];
  var total = 0;
  while (true) {
    var tros = await lector.read();
    if (tros.done) {
      break;
    }
    total = total + tros.value.length;
    if (total > sostre) {
      await lector.cancel();
      throw new Error('el canal passa del sostre de ' + sostre + ' bytes.');
    }
    trossos.push(tros.value);
  }

  return Buffer.concat(trossos).toString('utf8');
}

// ------------------------------------------------------------
// Els articles d'un canal RSS 2.0, amb expressions regulars i cap biblioteca.
// Torna [{ titol, link, data, html }]: `data` és el dia de `pubDate`
// (AAAA-MM-DD) o "" si no se'n pot llegir cap, `html` la descripció.
// Un `<item>` sense `<link>` es llença: sense adreça no hi ha memòria.
// ------------------------------------------------------------
function llegeixArticles(xml) {
  var articles = [];
  var patroItem = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  var trobat = patroItem.exec(String(xml));

  while (trobat !== null) {
    var item = trobat[1];
    var link = valorDeLaEtiqueta(item, 'link').trim();
    if (link !== '') {
      articles.push({
        titol: valorDeLaEtiqueta(item, 'title').replace(/\s+/g, ' ').trim(),
        link: link,
        data: diaDePublicacio(valorDeLaEtiqueta(item, 'pubDate')),
        html: valorDeLaEtiqueta(item, 'description')
      });
    }
    trobat = patroItem.exec(String(xml));
  }

  return articles;
}

// ------------------------------------------------------------
// El contingut d'una etiqueta d'un `<item>`, o "" si no hi és. Un bloc CDATA
// es torna tal qual; un text normal, amb les entitats desfetes (`&amp;` ->
// `&`), que és com el `<link>` torna a ser l'adreça de debò.
// ------------------------------------------------------------
function valorDeLaEtiqueta(item, nom) {
  var patro = new RegExp('<' + nom + '\\b[^>]*>([\\s\\S]*?)<\\/' + nom + '>', 'i');
  var trobat = patro.exec(item);
  if (trobat === null) {
    return '';
  }

  var contingut = trobat[1].trim();
  var cdata = /^<!\[CDATA\[([\s\S]*?)\]\]>$/.exec(contingut);
  if (cdata !== null) {
    return cdata[1];
  }
  return desfesEntitats(contingut);
}

// ------------------------------------------------------------
// Desfà les entitats HTML i XML d'un text: les cinc de l'XML, `&nbsp;` i les
// numèriques. `&amp;` va l'última, perquè `&amp;lt;` ha de quedar `&lt;`.
// Torna el text.
// ------------------------------------------------------------
function desfesEntitats(text) {
  return String(text)
    .replace(/&#(\d+);/g, function (tot, numero) { return caracterDelCodi(parseInt(numero, 10), tot); })
    .replace(/&#x([0-9a-f]+);/gi, function (tot, numero) { return caracterDelCodi(parseInt(numero, 16), tot); })
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, '\'')
    .replace(/&amp;/g, '&');
}

// ------------------------------------------------------------
// El caràcter d'un codi Unicode, o el text original si el codi no és vàlid.
// ------------------------------------------------------------
function caracterDelCodi(codi, original) {
  if (!isFinite(codi) || codi < 1 || codi > 0x10FFFF) {
    return original;
  }
  return String.fromCodePoint(codi);
}

// ------------------------------------------------------------
// El dia (AAAA-MM-DD, en UTC) d'una data RSS com «Tue, 24 Nov 2026 15:52:48
// +0100», o "" si no es pot llegir.
// ------------------------------------------------------------
function diaDePublicacio(text) {
  var data = new Date(String(text).trim());
  if (String(text).trim() === '' || isNaN(data.getTime())) {
    return '';
  }
  return data.toISOString().slice(0, 10);
}


// --- Quins articles es llegeixen --------------------------------------------

// ------------------------------------------------------------
// Les adreces de font de TOTES les files de la cua, sigui quin sigui l'estat:
// és la memòria dels articles ja llegits. Torna un objecte que fa de conjunt.
// ------------------------------------------------------------
function adrecesConegudes(cua) {
  var conegudes = {};
  var files = Array.isArray(cua) ? cua : [];
  for (var i = 0; i < files.length; i++) {
    var fila = files[i] || {};
    if (typeof fila.font_url === 'string' && fila.font_url !== '') {
      conegudes[fila.font_url] = true;
    }
  }
  return conegudes;
}

// ------------------------------------------------------------
// Tria els articles d'un canal que s'han de llegir: dins la finestra de
// FINESTRA_DIES, que cap fila no conegui per `font_url`, els més nous primer i
// com a molt MAX_ARTICLES_PER_CANAL. Un article sense data no es llegeix: no
// es pot dir si és dins la finestra. Torna { triats, dinsFinestra, coneguts,
// ajornats }.
// ------------------------------------------------------------
function triaArticles(articles, conegudes, avui) {
  var primerDia = diaMenysDies(avui, FINESTRA_DIES);
  var dins = [];
  var coneguts = 0;

  for (var i = 0; i < articles.length; i++) {
    var article = articles[i];
    if (article.data === '' || article.data < primerDia) {
      continue;
    }
    if (conegudes[article.link] === true) {
      coneguts++;
      continue;
    }
    dins.push(article);
  }

  dins.sort(function (a, b) {
    if (a.data === b.data) {
      return 0;
    }
    return a.data < b.data ? 1 : -1;
  });

  var triats = dins.slice(0, MAX_ARTICLES_PER_CANAL);
  return {
    triats: triats,
    dinsFinestra: dins.length + coneguts,
    coneguts: coneguts,
    ajornats: dins.length - triats.length
  };
}

// ------------------------------------------------------------
// Un dia (AAAA-MM-DD) menys uns quants dies. Torna el dia.
// ------------------------------------------------------------
function diaMenysDies(dia, dies) {
  var data = new Date(dia + 'T00:00:00Z');
  data.setUTCDate(data.getUTCDate() - dies);
  return data.toISOString().slice(0, 10);
}


// --- El que veu el model ----------------------------------------------------

// ------------------------------------------------------------
// Les imatges d'un article, en l'ordre de l'HTML, sense repetir-ne cap i com
// a molt MAX_CARTELLS_PER_ARTICLE. Les adreces relatives es resolen contra
// l'article, la barra doble del camí («.cat//images») es treu, i només
// queden les http(s). Torna la llista d'adreces.
// ------------------------------------------------------------
function imatgesDeLArticle(html, link) {
  var imatges = [];
  var patro = /<img\b[^>]*?\ssrc\s*=\s*["']([^"']+)["']/gi;
  var trobat = patro.exec(String(html));

  while (trobat !== null && imatges.length < MAX_CARTELLS_PER_ARTICLE) {
    var adreca = adrecaDImatge(desfesEntitats(trobat[1]), link);
    if (adreca !== '' && imatges.indexOf(adreca) === -1) {
      imatges.push(adreca);
    }
    trobat = patro.exec(String(html));
  }

  return imatges;
}

// ------------------------------------------------------------
// L'adreça absoluta i neta d'una imatge, o "" si no és http(s).
// ------------------------------------------------------------
function adrecaDImatge(src, link) {
  var url;
  try {
    url = new URL(src.trim(), link);
  } catch (error) {
    return '';
  }
  url.pathname = url.pathname.replace(/\/{2,}/g, '/');
  var adreca = url.toString();
  if (!esUrlSegura(adreca)) {
    return '';
  }
  return adreca;
}

// ------------------------------------------------------------
// El text d'un article sense etiquetes: un salt de línia on acaba un
// paràgraf, un títol, un element de llista o un `<br>`, les entitats
// desfetes, i com a molt MAX_CARACTERS_TEXT caràcters. Torna el text.
// ------------------------------------------------------------
function textDeLArticle(html) {
  var text = String(html)
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<\/(p|div|h[1-6]|li|ul|ol|tr)>/gi, '\n')
    .replace(/<[^>]*>/g, ' ');

  text = desfesEntitats(text)
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return text.slice(0, MAX_CARACTERS_TEXT);
}

// ------------------------------------------------------------
// El text que va darrere de `CORREU:` al prompt: l'assumpte és el títol de
// l'article, i el cos, el text sense etiquetes. Torna el text.
// ------------------------------------------------------------
function textPerAlModel(article) {
  return 'Assumpte: ' + article.titol + '\n\n' + textDeLArticle(article.html);
}

// ------------------------------------------------------------
// Els blocs del missatge per a Claude: les imatges de l'article primer, per
// URL i en ordre (la primera és el cartell 1), i després el prompt mestre amb
// {{AVUI}} i {{CARTELLS}} posats i el text de l'article. Igual que
// demanaExtraccioClaude() del Worker. Torna la llista de blocs.
// ------------------------------------------------------------
function contingutPerAClaude(article, avui) {
  var imatges = imatgesDeLArticle(article.html, article.link);

  var cartells = 'cap';
  if (imatges.length > 0) {
    var numeros = [];
    for (var i = 0; i < imatges.length; i++) {
      numeros.push('cartell ' + (i + 1));
    }
    cartells = imatges.length + ', les imatges que van abans d\'aquest text, en aquest ordre: ' +
      numeros.join(', ');
  }

  var prompt = fs.readFileSync(RUTA_PROMPT, 'utf8')
    .replace('{{AVUI}}', avui)
    .replace('{{CARTELLS}}', cartells);

  var contingut = [];
  for (var j = 0; j < imatges.length; j++) {
    contingut.push({ type: 'image', source: { type: 'url', url: imatges[j] } });
  }
  contingut.push({ type: 'text', text: prompt + textPerAlModel(article) });
  return contingut;
}


// --- Claude -----------------------------------------------------------------

// ------------------------------------------------------------
// Demana a Claude els actes d'un article amb el prompt d'extracció, i torna la
// resposta ja convertida en objecte: { esdeveniments: [{ cartell, acte }] }.
// Llança si la crida falla o la resposta no és JSON. Mateix cos que
// cridaClaude() del Worker: pensament adaptatiu, esforç alt, cap
// `temperature` (§7 de CLAUDE.md).
// ------------------------------------------------------------
async function demanaExtraccioClaude(article, avui, clau) {
  var cos = {
    model: CLAUDE_MODEL_FONTS,
    max_tokens: CLAUDE_MAX_TOKENS,
    thinking: { type: 'adaptive' },
    output_config: {
      effort: 'high',
      format: { type: 'json_schema', schema: esquemaExtraccio() }
    },
    messages: [
      { role: 'user', content: contingutPerAClaude(article, avui) }
    ]
  };

  var resposta = await fetch(CLAUDE_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': clau,
      'anthropic-version': CLAUDE_VERSIO_API
    },
    body: JSON.stringify(cos),
    signal: AbortSignal.timeout(TEMPS_MAXIM_CLAUDE_MS)
  });

  if (!resposta.ok) {
    var detall = await resposta.text();
    throw new Error('Claude ha respost amb codi ' + resposta.status + '. ' + detall);
  }

  var dades = await resposta.json();
  return analitzaJsonDeClaude(textDeClaude(dades));
}

// ------------------------------------------------------------
// L'esquema de la resposta, el mateix que esquemaExtraccio() del Worker: la
// llista `esdeveniments`, i a cada element `cartell` i `acte` amb les 17 claus
// públiques. Les claus surten de CAMPS de fila-segura.js menys
// `nota_curador`, per no fer-ne cap còpia més. Torna l'esquema.
// ------------------------------------------------------------
function esquemaExtraccio() {
  var propietats = {};
  var claus = [];
  for (var i = 0; i < segura.CAMPS.length; i++) {
    if (segura.CAMPS[i] !== 'nota_curador') {
      propietats[segura.CAMPS[i]] = { type: 'string' };
      claus.push(segura.CAMPS[i]);
    }
  }

  var element = {
    type: 'object',
    properties: {
      cartell: { type: 'string' },
      acte: { type: 'object', properties: propietats, required: claus, additionalProperties: false }
    },
    required: ['cartell', 'acte'],
    additionalProperties: false
  };

  return {
    type: 'object',
    properties: { esdeveniments: { type: 'array', items: element } },
    required: ['esdeveniments'],
    additionalProperties: false
  };
}

// ------------------------------------------------------------
// El text de la resposta de Claude, buscat pel TIPUS de bloc, mai per la
// posició. Llança si ve tallada, declinada o sense text.
// ------------------------------------------------------------
function textDeClaude(dades) {
  if (dades.stop_reason === 'max_tokens') {
    throw new Error('la resposta de Claude s\'ha tallat (max_tokens).');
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
// Converteix el text del model en objecte, del primer «{» a l'últim «}».
// Llança si no hi ha cap objecte JSON. Torna l'objecte.
// ------------------------------------------------------------
function analitzaJsonDeClaude(text) {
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

// ------------------------------------------------------------
// Diu si un error de Claude és de quota (429, 402, o el 400 del límit de
// despesa o del saldo): llavors no es fa cap crida més a la passada. La
// mateixa regla que esQuotaExhaurida() de sincronitza-programada.js.
// ------------------------------------------------------------
function esQuotaExhaurida(motiu) {
  var text = String(motiu);
  if (text.indexOf('codi 429') !== -1 || text.indexOf('codi 402') !== -1) {
    return true;
  }
  if (text.indexOf('codi 400') !== -1) {
    return text.indexOf('API usage limits') !== -1 || text.indexOf('credit balance') !== -1;
  }
  return false;
}


// --- Les files --------------------------------------------------------------

// ------------------------------------------------------------
// Les files que surten d'un article. Torna { files, motiu }:
//
//   - un acte per fila, per filaSegura(…, 'entitat'), amb `font_url` =
//     l'article, `imatge_url` = la imatge que el model hi associa (tal qual) i
//     `associacio` = la del canal si el model no en diu cap;
//   - els actes que ja han passat (esCaducada()) no s'encuen;
//   - cap acte: una fila buida amb l'adreça i un avís, que fa de memòria;
//   - tots els actes ja passats: cap fila. L'article es tornarà a llegir
//     mentre sigui dins la finestra, i el model hi tornarà a dir el mateix.
//
// Llança si la resposta no porta la llista `esdeveniments`.
// ------------------------------------------------------------
function filesDeLArticle(resposta, article, font, avui) {
  if (resposta === null || typeof resposta !== 'object' || !Array.isArray(resposta.esdeveniments)) {
    throw new Error('la resposta del model no porta la llista «esdeveniments».');
  }

  var imatges = imatgesDeLArticle(article.html, article.link);
  var actes = [];
  for (var i = 0; i < resposta.esdeveniments.length && actes.length < MAX_ACTES_PER_ARTICLE; i++) {
    var element = resposta.esdeveniments[i];
    if (element !== null && typeof element === 'object' && element.acte !== null &&
        typeof element.acte === 'object' && !Array.isArray(element.acte)) {
      actes.push(element);
    }
  }

  if (actes.length === 0) {
    var buida = segura.filaSegura({
      font_url: article.link,
      associacio: font.associacio,
      nota_curador: 'El model no hi ha trobat cap acte. Mira l\'article del web de ' +
        font.associacio + ': «' + titolPerALaNota(article.titol) + '».'
    }, 'entitat');
    return { files: [buida], motiu: 'cap acte: fila buida de memòria' };
  }

  var files = [];
  var passades = 0;
  for (var j = 0; j < actes.length; j++) {
    var fila = filaDeLActe(actes[j], article, font, imatges, actes.length);
    if (esCaducada(fila, avui)) {
      passades++;
    } else {
      files.push(fila);
    }
  }

  var motiu = files.length + ' de ' + actes.length + ' actes encuats';
  if (passades > 0) {
    motiu = motiu + ' (' + passades + ' ja havien passat)';
  }
  return { files: files, motiu: motiu };
}

// ------------------------------------------------------------
// La fila d'un acte que el model ha tret d'un article. Els camps del sistema
// (`id`, `estat`, `data_entrada`) els posa filaSegura(), i també la comarca i
// la categoria de la llista. Torna la fila.
// ------------------------------------------------------------
function filaDeLActe(element, article, font, imatges, quantsActes) {
  var bruts = JSON.parse(JSON.stringify(element.acte));
  var avisos = [];

  // Un acte d'un sol dia pot arribar sense data_fi: és la d'inici.
  if (typeof bruts.data_fi !== 'string' || bruts.data_fi.trim() === '') {
    bruts.data_fi = bruts.data_inici;
  }

  if (typeof bruts.associacio !== 'string' || bruts.associacio.trim() === '') {
    bruts.associacio = font.associacio;
  }

  // El model sovint deixa la comarca buida (a la primera prova, «Bao» sense
  // comarca): el municipi la determina del tot, i es treu de la taula.
  if (typeof bruts.comarca !== 'string' || bruts.comarca.trim() === '') {
    bruts.comarca = obtenComarca(String(bruts.municipi || ''));
  }

  bruts.font_url = article.link;
  bruts.imatge_url = '';
  var numero = numeroDeCartell(element.cartell, imatges.length);
  if (numero > 0) {
    bruts.imatge_url = imatges[numero - 1];
    if (imatges.length > 1 || quantsActes > 1) {
      avisos.push('El model hi ha posat la imatge ' + numero + ' de l\'article: comprova que és la d\'aquest acte.');
    }
  }

  avisos.push('Llegit per un model del web de ' + font.associacio + ' («' +
    titolPerALaNota(article.titol) + '»). Comprova-ho abans de publicar.');
  bruts.nota_curador = avisos.join(' ');

  var fila = segura.filaSegura(bruts, 'entitat');

  // D-05: una data de fi anterior a la d'inici és un error; s'avisa.
  if (fila.data_inici !== '' && fila.data_fi !== '' && fila.data_fi < fila.data_inici) {
    fila.nota_curador = fila.nota_curador + ' La data de fi és anterior a la d\'inici: corregeix-la.';
  }

  return fila;
}

// ------------------------------------------------------------
// El número de cartell que ha dit el model, si és un dels que hi ha ("1" fins
// a `quants`). Torna el número, o 0.
// ------------------------------------------------------------
function numeroDeCartell(text, quants) {
  for (var numero = 1; numero <= quants; numero++) {
    if (String(text).trim() === String(numero)) {
      return numero;
    }
  }
  return 0;
}

// ------------------------------------------------------------
// El títol d'un article per a una nota: una línia, curt i sense claudàtors
// (filaSegura() no en deixa cap a nota_curador). Torna el text.
// ------------------------------------------------------------
function titolPerALaNota(titol) {
  var net = String(titol).replace(/[\[\]]/g, '').replace(/\s+/g, ' ').trim();
  if (net === '') {
    return '(sense títol)';
  }
  return net.slice(0, 150);
}


// --- GitHub -----------------------------------------------------------------
// El mateix patró que el pas de l'ADT66: GET per contingut i sha, un sol PUT,
// i en conflicte de sha es torna a llegir i es reintenta un cop.

// ------------------------------------------------------------
// La cua: la injectada, la de l'API de continguts si hi ha token, o la del
// disc de treball si no n'hi ha. Torna la llista de files.
// ------------------------------------------------------------
async function llegeixCua(config) {
  if (config.pendents !== null) {
    return config.pendents;
  }
  var llegit = await llegeixPendents(config);
  return llegit.dades;
}

// ------------------------------------------------------------
// Llegeix `pendents.json`: per l'API amb token, del disc sense. Torna
// { dades, sha }; sha "" si ve del disc.
// ------------------------------------------------------------
async function llegeixPendents(config) {
  if (config.token === '') {
    return { dades: JSON.parse(fs.readFileSync(FITXER_PENDENTS, 'utf8')), sha: '' };
  }

  var url = 'https://api.github.com/repos/' + config.repositori + '/contents/' +
    FITXER_PENDENTS + '?ref=' + BRANCA;
  var resposta = await fetch(url, { method: 'GET', headers: capcaleresGitHub(config.token) });
  if (!resposta.ok) {
    throw new Error('no he pogut llegir ' + FITXER_PENDENTS + ' (codi ' + resposta.status + ').');
  }
  var fitxer = await resposta.json();

  // Per damunt d'1 MB l'API de continguts torna `content` buit: es demana el blob.
  if (fitxer.encoding === 'none') {
    var respostaBlob = await fetch(fitxer.git_url, { method: 'GET', headers: capcaleresGitHub(config.token) });
    if (!respostaBlob.ok) {
      throw new Error('no he pogut llegir el blob de ' + FITXER_PENDENTS + ' (codi ' + respostaBlob.status + ').');
    }
    var blob = await respostaBlob.json();
    fitxer.content = blob.content;
  }

  return {
    dades: JSON.parse(Buffer.from(fitxer.content, 'base64').toString('utf8')),
    sha: fitxer.sha
  };
}

// ------------------------------------------------------------
// Escriu les files noves al davant de `pendents.json`, tornant a llegir el
// fitxer just abans: el pas de l'ADT66 o el curador l'han pogut moure. Si el
// PUT xoca per sha, es reintenta un sol cop. No torna res.
// ------------------------------------------------------------
async function escriuNoves(files, config) {
  if (config.token === '') {
    throw new Error('falta GITHUB_TOKEN: sense token no es pot escriure a ' + FITXER_PENDENTS + '.');
  }

  var missatge = 'Fonts de les entitats: ' + files.length + ' files noves';
  var intents = 0;
  while (intents < 2) {
    var actual = await llegeixPendents(config);
    try {
      await posaPendents(files.concat(actual.dades), actual.sha, missatge, config);
      return;
    } catch (error) {
      intents++;
      var esConflicte = error.message.indexOf('codi 409') !== -1 ||
        error.message.indexOf('codi 422') !== -1;
      if (!esConflicte || intents >= 2) {
        throw error;
      }
    }
  }
}

// ------------------------------------------------------------
// El PUT sol. Llança amb el codi a dins, que és el que mira el reintent.
// ------------------------------------------------------------
async function posaPendents(dades, sha, missatge, config) {
  var url = 'https://api.github.com/repos/' + config.repositori + '/contents/' + FITXER_PENDENTS;
  var cos = {
    message: missatge,
    content: Buffer.from(JSON.stringify(dades, null, 2) + '\n', 'utf8').toString('base64'),
    sha: sha,
    branch: BRANCA
  };

  var resposta = await fetch(url, {
    method: 'PUT',
    headers: capcaleresGitHub(config.token),
    body: JSON.stringify(cos)
  });

  if (!resposta.ok) {
    var detall = await resposta.text();
    throw new Error('GitHub ha rebutjat l\'escriptura de ' + FITXER_PENDENTS +
      ' (codi ' + resposta.status + '). ' + detall);
  }
}

// ------------------------------------------------------------
// Les capçaleres de l'API de GitHub. Sense User-Agent respon 403.
// ------------------------------------------------------------
function capcaleresGitHub(token) {
  return {
    'Accept': 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'quefas-fonts-entitats',
    'Authorization': 'Bearer ' + token
  };
}

// ------------------------------------------------------------
// Una pausa, en mil·lisegons.
// ------------------------------------------------------------
function espera(ms) {
  return new Promise(function (resol) { setTimeout(resol, ms); });
}


// --- El registre del run ----------------------------------------------------

// ------------------------------------------------------------
// Escriu l'informe d'una passada al terminal, amb les files senceres que
// s'encuen (o s'encuarien, en sec). No torna res.
// ------------------------------------------------------------
function escriuInforme(informe, enSec) {
  console.log('FONTS DE LES ENTITATS' + (enSec ? ' (en sec: no s\'escriu res)' : ''));

  for (var i = 0; i < informe.canals.length; i++) {
    var canal = informe.canals[i];
    console.log('');
    console.log('Canal: ' + canal.associacio + ' — ' + canal.url);
    if (canal.error !== '') {
      console.log('  ERROR: ' + canal.error);
      continue;
    }
    console.log('  articles al canal: ' + canal.articles + ' · dins la finestra de ' + FINESTRA_DIES +
      ' dies: ' + canal.dinsFinestra + ' · ja coneguts: ' + canal.coneguts +
      ' · a llegir: ' + canal.aLlegir + ' · ajornats pel sostre de ' + MAX_ARTICLES_PER_CANAL + ': ' + canal.ajornats);
  }

  console.log('');
  for (var j = 0; j < informe.articles.length; j++) {
    var article = informe.articles[j];
    console.log('Article: «' + article.titol + '» — ' + article.link);
    console.log('  ' + article.motiu);
  }

  if (informe.motiuSenseClaude !== '' && informe.aLlegir > 0) {
    console.log('');
    console.log('ATENCIÓ: ' + informe.motiuSenseClaude + '. No s\'encua res.');
  }

  console.log('');
  for (var k = 0; k < informe.noves.length; k++) {
    console.log('Fila ' + (k + 1) + ':');
    console.log(JSON.stringify(informe.noves[k], null, 2));
  }

  console.log('');
  console.log('Articles a llegir: ' + informe.aLlegir + ' · llegits: ' + informe.llegits +
    ' · files: ' + informe.noves.length + ' · escrit: ' + (informe.escrit ? 'sí' : 'no'));
}

// ------------------------------------------------------------
// Diu si la passada ha d'acabar en vermell: un canal il·legible, o articles a
// llegir i cap de llegit (la clau, el model o la quota). Torna cert o fals.
// ------------------------------------------------------------
function passadaEnVermell(informe) {
  for (var i = 0; i < informe.canals.length; i++) {
    if (informe.canals[i].error !== '') {
      return true;
    }
  }
  return informe.aLlegir > 0 && informe.llegits === 0;
}

// ------------------------------------------------------------
// El punt d'entrada del terminal i del workflow.
// ------------------------------------------------------------
async function principal() {
  var enSec = process.argv.indexOf('--en-sec') !== -1;
  var opcions = {
    enSec: enSec,
    token: process.env.GITHUB_TOKEN || '',
    clauClaude: process.env.ANTHROPIC_API_KEY || '',
    repositori: process.env.GITHUB_REPOSITORY || ''
  };

  for (var i = 0; i < process.argv.length; i++) {
    if (process.argv[i].indexOf('--pressupost=') === 0) {
      var valor = parseInt(process.argv[i].slice('--pressupost='.length), 10);
      if (!isNaN(valor)) {
        opcions.pressupost = valor;
      }
    }
  }

  try {
    var informe = await llegeixFonts(opcions);
    escriuInforme(informe, enSec);
    if (passadaEnVermell(informe)) {
      console.error('ERROR: un canal no s\'ha pogut llegir, o hi havia articles i no se n\'ha llegit cap. Mira el registre de dalt.');
      process.exitCode = 1;
    }
  } catch (error) {
    console.error('Ha fallat: ' + error.message);
    process.exitCode = 1;
  }
}


// --- El que surt d'aquest fitxer --------------------------------------------

module.exports = {
  llegeixFonts: llegeixFonts,
  llegeixArticles: llegeixArticles,
  triaArticles: triaArticles,
  adrecesConegudes: adrecesConegudes,
  imatgesDeLArticle: imatgesDeLArticle,
  textDeLArticle: textDeLArticle,
  contingutPerAClaude: contingutPerAClaude,
  esquemaExtraccio: esquemaExtraccio,
  filesDeLArticle: filesDeLArticle,
  passadaEnVermell: passadaEnVermell,
  FONTS_ENTITATS: FONTS_ENTITATS,
  FINESTRA_DIES: FINESTRA_DIES,
  MAX_ARTICLES_PER_CANAL: MAX_ARTICLES_PER_CANAL,
  PRESSUPOST_CRIDES_FONTS: PRESSUPOST_CRIDES_FONTS
};

if (require.main === module) {
  principal();
}
