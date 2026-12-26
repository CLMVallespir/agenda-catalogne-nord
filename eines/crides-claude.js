// ---------------------------------------------------------------------------
// LES CRIDES A CLAUDE DE L'ACTION (D-27)
//
// Els dos passos de l'Action criden Claude: la traducció de l'ADT66
// (`sincronitza-programada.js`) i els webs de les entitats
// (`fonts-entitats.js`). Aquí hi ha el que tots dos han de fer igual:
//
//   demanaAClaude()  UNA crida: el `fetch`, la clau, la versió de l'API, el
//                    temps màxim i la lectura de la resposta.
//   obreTanda()      LES crides d'una passada: el ritme, i quan cal plegar
//                    (quota, pressupost o temps).
//
// Què es demana, amb quin model i què se'n fa és cosa de cada pas.
//
// EL WORKER NO EL FA SERVIR: porta la seva crida (`cridaClaude()`), que no té
// cap lot, ni ritme, ni pressupost.
//
// UN `fetch` I PROU: el §3 de CLAUDE.md no admet cap paquet npm, i l'SDK
// d'Anthropic ho seria. La clau va només a la capçalera `x-api-key`, mai a
// l'URL ni al registre.
//
// Les proves són a proves/tanda-de-crides.test.js.
// ---------------------------------------------------------------------------


// --- Constants --------------------------------------------------------------

var CLAUDE_URL = 'https://api.anthropic.com/v1/messages';

// La versió de l'API, que viatja a la capçalera `anthropic-version`. Fixa a
// posta: una versió nova pot canviar el que torna l'API, i es canvia a mà.
var CLAUDE_VERSIO_API = '2026-10-21';

// El sostre de la resposta. El pensament també hi compta: si se'l menja tot, la
// crida peta amb `max_tokens`. Els tokens que no s'usen no es paguen.
var CLAUDE_MAX_TOKENS = 8192;

// El temps màxim d'una crida, en mil·lisegons. Sense, una crida penjada
// aturava la passada sencera fins que GitHub matava el run.
var TEMPS_MAXIM_CLAUDE_MS = 120000;


// --- Una crida --------------------------------------------------------------

// ------------------------------------------------------------
// Fa una crida a Claude i en torna l'objecte JSON que ha respost. `peticio`:
//
//   clau       la ANTHROPIC_API_KEY
//   model      el nom del model
//   contingut  la llista de blocs del missatge. Un bloc pot dur
//              `cache_control`: Anthropic en desa el text i els anteriors, i
//              les crides que comencen igual en paguen la desena part
//   esquema    l'esquema JSON que l'API fa complir a la resposta
//   tokens     un comptador de nouComptador(), que va sumant el que s'ha
//              gastat, també si la resposta després no serveix
//
// Llança si la crida falla o si la resposta no és un objecte JSON llegible.
// L'error porta `definitiu` = cert si la mateixa petició tornaria a fallar.
//
// AMB PENSAMENT, I A ESFORÇ ALT. Sense pensar (la primera prova, del 23
// d'octubre de 2026), Haiku saltava les regles del prompt en 15 de 19 files. El
// pensament no torna cap text però es paga com a sortida. Cap `temperature`: la
// versió CLAUDE_VERSIO_API de l'API la rebutja.
// ------------------------------------------------------------
async function demanaAClaude(peticio) {
  var cos = {
    model: peticio.model,
    max_tokens: CLAUDE_MAX_TOKENS,
    thinking: { type: 'adaptive' },
    output_config: {
      effort: 'high',
      format: { type: 'json_schema', schema: peticio.esquema }
    },
    messages: [
      { role: 'user', content: peticio.contingut }
    ]
  };

  var resposta = await fetch(CLAUDE_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': peticio.clau,
      'anthropic-version': CLAUDE_VERSIO_API
    },
    body: JSON.stringify(cos),
    signal: AbortSignal.timeout(TEMPS_MAXIM_CLAUDE_MS)
  });

  if (!resposta.ok) {
    var detall = await resposta.text();
    var motiu = 'Claude ha respost amb codi ' + resposta.status + '. ' + detall;
    // Un 400 o un 413 és culpa d'aquesta petició (una imatge que no es pot
    // baixar, massa text), llevat del 400 que vol dir quota.
    if ((resposta.status === 400 || resposta.status === 413) && !esDeQuota(motiu)) {
      throw errorDefinitiu(motiu);
    }
    throw new Error(motiu);
  }

  var dades = await resposta.json();
  sumaTokens(peticio.tokens, dades.usage);
  return analitzaJson(textDeLaResposta(dades));
}

// ------------------------------------------------------------
// Un Error que no val la pena de reintentar: la petició mateixa no va bé.
// ------------------------------------------------------------
function errorDefinitiu(text) {
  var error = new Error(text);
  error.definitiu = true;
  return error;
}

// ------------------------------------------------------------
// Un comptador de tokens a zero, per a tota una passada:
//
//   nous       els d'entrada que s'han pagat sencers
//   escrits    els d'entrada que s'han desat a la memòria d'Anthropic
//   rellegits  els d'entrada que n'han sortit, a la desena part del preu
//   sortida    els de la resposta, amb el pensament
// ------------------------------------------------------------
function nouComptador() {
  return { nous: 0, escrits: 0, rellegits: 0, sortida: 0 };
}

// ------------------------------------------------------------
// Suma al comptador el que diu el camp `usage` d'una resposta. No torna res.
// ------------------------------------------------------------
function sumaTokens(tokens, usage) {
  var gastat = usage || {};
  tokens.nous += gastat.input_tokens || 0;
  tokens.escrits += gastat.cache_creation_input_tokens || 0;
  tokens.rellegits += gastat.cache_read_input_tokens || 0;
  tokens.sortida += gastat.output_tokens || 0;
}

// ------------------------------------------------------------
// El comptador en una línia, per al registre del run.
// ------------------------------------------------------------
function descriuTokens(tokens) {
  return 'entrada ' + tokens.nous + ' nous, ' + tokens.escrits + ' desats i ' +
    tokens.rellegits + ' rellegits de la memòria · sortida ' + tokens.sortida;
}

// ------------------------------------------------------------
// El text de la resposta de Claude, buscat pel TIPUS de bloc i mai per la
// posició: davant hi pot haver el bloc del pensament. Llança un error clar si
// la resposta ve tallada, declinada o sense text.
// ------------------------------------------------------------
function textDeLaResposta(dades) {
  if (dades.stop_reason === 'max_tokens') {
    throw errorDefinitiu('la resposta de Claude s\'ha tallat (max_tokens): apuja CLAUDE_MAX_TOKENS.');
  }

  if (dades.stop_reason === 'refusal') {
    throw errorDefinitiu('Claude ha declinat la petició (stop_reason: refusal).');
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
// Converteix el text del model en objecte, tallant-lo del primer «{» a l'últim
// «}» per si de cas. Llança si no hi ha cap objecte JSON.
// ------------------------------------------------------------
function analitzaJson(text) {
  var inici = text.indexOf('{');
  var fi = text.lastIndexOf('}');

  if (inici === -1 || fi === -1 || fi < inici) {
    throw new Error('la resposta del model no conté cap objecte JSON.');
  }

  return JSON.parse(text.substring(inici, fi + 1));
}


// --- Les crides d'una passada -----------------------------------------------

// ------------------------------------------------------------
// Obre la tanda de crides d'una passada. `limits` és:
//
//   pressupost  quantes crides es poden fer, com a molt
//   pausaMs     el temps mínim entre l'INICI d'una crida i l'inici de la
//               següent. Una crida que ja ha trigat més no fa esperar gens
//   tempsMs     passat aquest temps des d'ara, ja no se n'ha de començar cap
//
// Torna un objecte amb quatre funcions:
//
//   prou()          '' si es pot fer una altra crida; si no, per què no:
//                   'quota' (Claude ha dit prou), 'pressupost' o 'temps'. S'ha
//                   de mirar abans de cada crida
//   crida(feina)    espera el torn, compta la crida i torna el que torni
//                   `feina()`. Si `feina()` llança, l'error surt tal qual, i si
//                   era de quota, prou() ja ho diu
//   crides()        quantes se n'han fet, també les que han petat
//   motiuDeQuota()  l'error de quota tal com l'ha dit Claude, o ''
// ------------------------------------------------------------
function obreTanda(limits) {
  var obertura = Date.now();
  var iniciDeLaDarrera = 0;
  var fetes = 0;
  var errorDeQuota = '';

  function prou() {
    if (errorDeQuota !== '') {
      return 'quota';
    }
    if (fetes >= limits.pressupost) {
      return 'pressupost';
    }
    if (Date.now() - obertura >= limits.tempsMs) {
      return 'temps';
    }
    return '';
  }

  async function crida(feina) {
    if (fetes > 0) {
      await espera(limits.pausaMs - (Date.now() - iniciDeLaDarrera));
    }
    iniciDeLaDarrera = Date.now();
    fetes++;

    try {
      return await feina();
    } catch (error) {
      if (esDeQuota(error.message)) {
        errorDeQuota = error.message;
      }
      throw error;
    }
  }

  return {
    prou: prou,
    crida: crida,
    crides: function () { return fetes; },
    motiuDeQuota: function () { return errorDeQuota; }
  };
}

// ------------------------------------------------------------
// Espera els mil·lisegons que se li diguin. Amb 0 o menys no espera gens.
// ------------------------------------------------------------
function espera(ms) {
  if (!(ms > 0)) {
    return Promise.resolve();
  }

  return new Promise(function (resol) { setTimeout(resol, ms); });
}


// --- La quota ---------------------------------------------------------------

// ------------------------------------------------------------
// Diu si el missatge d'una crida fallida vol dir que Claude ha dit prou per a
// tota la passada, i no només per a aquesta crida. demanaAClaude() hi posa el
// codi al davant («codi 429»), i els casos són tres:
//
//   429  el límit per minut, o el sostre de despesa mensual del nivell de
//        l'organització
//   402  un problema de facturació (`billing_error`)
//   400  NOMÉS si el missatge parla del límit de despesa que hi hem posat
//        nosaltres («You have reached your specified … API usage limits») o
//        del saldo de crèdit («credit balance»: així ho ha dit l'API quan el
//        crèdit s'acaba, encara que la documentació d'avui ja no ho esmenti).
//        Qualsevol altre 400 és una petició mal feta, i això sí que és una
//        fallada d'aquesta crida.
//
// El 400 es reconeix pel text perquè l'API no hi posa cap codi propi.
// ------------------------------------------------------------
function esDeQuota(motiu) {
  var text = String(motiu);

  if (text.indexOf('codi 429') !== -1 || text.indexOf('codi 402') !== -1) {
    return true;
  }

  if (text.indexOf('codi 400') !== -1) {
    return text.indexOf('API usage limits') !== -1 || text.indexOf('credit balance') !== -1;
  }

  return false;
}

// ------------------------------------------------------------
// Diu quin límit d'Anthropic s'ha acabat, llegit del cos de l'error: el tipus
// (`rate_limit_error`, `billing_error`, `invalid_request_error`), el codi
// d'`error.details.error_code` si n'hi ha —`enforced_spend_limit_reached` és
// el sostre de despesa del nivell— i el missatge, que diu fins quan. NOMÉS ÉS
// PER AL REGISTRE DEL RUN: el tall per quota fa el mateix sigui quin sigui el
// límit. Si el cos no es pot llegir, ho diu així i no ho endevina.
// ------------------------------------------------------------
function descriuLimitDeQuota(motiu) {
  var error = errorDelCos(motiu);

  if (error === null || typeof error.type !== 'string') {
    return 'Anthropic no diu quin límit és';
  }

  var parts = [error.type];

  if (error.details && typeof error.details.error_code === 'string') {
    parts.push(error.details.error_code);
  }

  if (typeof error.message === 'string') {
    parts.push(error.message);
  }

  return parts.join(' · ');
}

// ------------------------------------------------------------
// L'objecte `error` del cos JSON que porta el motiu d'una crida fallida, o null
// si el cos no és JSON o no en porta cap.
// ------------------------------------------------------------
function errorDelCos(motiu) {
  var cos;
  try {
    cos = analitzaJson(String(motiu));
  } catch (error) {
    return null;
  }

  if (typeof cos.error !== 'object' || cos.error === null) {
    return null;
  }

  return cos.error;
}


// --- El que surt d'aquest fitxer --------------------------------------------

module.exports = {
  demanaAClaude: demanaAClaude,
  nouComptador: nouComptador,
  descriuTokens: descriuTokens,
  obreTanda: obreTanda,
  descriuLimitDeQuota: descriuLimitDeQuota
};
