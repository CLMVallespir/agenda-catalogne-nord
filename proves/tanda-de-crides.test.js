// ---------------------------------------------------------------------------
// PROVES DE LES CRIDES A CLAUDE DE L'ACTION (D-27)
//
// La crida (`demanaAClaude()`) i la tanda (`obreTanda()`) del mòdul
// d'`eines/`, per la seva interfície: Claude és un `fetch` fals i el rellotge
// també, o sigui que cap prova no espera de debò ni gasta res.
//
// Ús: node --test proves/tanda-de-crides.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var claude = require('../eines/crides-claude.js');
var lector = require('../eines/fonts-entitats.js');
var passada = require('./passada-en-sec.js');


// --- Les peces de prova -----------------------------------------------------

// Substitueix el fetch per un que respon sempre el mateix, i torna la llista
// de peticions rebudes.
function simulaClaude(t, codi, cos) {
  var peticions = [];
  t.mock.method(globalThis, 'fetch', async function (adreca, init) {
    peticions.push({ adreca: adreca, capcaleres: init.headers, cos: JSON.parse(init.body) });
    return new Response(JSON.stringify(cos), { status: codi });
  });
  return peticions;
}

// Una resposta de Claude amb el bloc del pensament davant del de text.
function resposta(text, usage) {
  return {
    stop_reason: 'end_turn',
    content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: text }],
    usage: usage
  };
}

// Una petició sencera, amb el comptador que es digui.
function peticio(tokens) {
  return {
    clau: 'clau-de-prova',
    model: 'model-de-prova',
    contingut: [{ type: 'text', text: 'Hola' }],
    esquema: { type: 'object' },
    tokens: tokens || claude.nouComptador()
  };
}

// Un error de Claude tal com el llança demanaAClaude().
function errorDeClaude(codi, tipus, missatge) {
  return new Error('Claude ha respost amb codi ' + codi + '. ' +
    JSON.stringify({ type: 'error', error: { type: tipus, message: missatge } }));
}

// Una tanda sense límits, menys els que es diguin.
function tanda(limits) {
  return claude.obreTanda(Object.assign({ pressupost: 100, pausaMs: 0, tempsMs: 60000 }, limits));
}

// Posa un rellotge fals en què una espera passa a l'acte. Torna { avanca,
// esperes }: la funció que fa passar el temps, i les esperes que s'han demanat.
function rellotgeFals(t) {
  var ara = 1000000;
  var esperes = [];
  t.mock.method(Date, 'now', function () { return ara; });
  t.mock.method(globalThis, 'setTimeout', function (feina, ms) {
    esperes.push(ms);
    ara += ms;
    return setImmediate(feina);
  });
  return { avanca: function (ms) { ara += ms; }, esperes: esperes };
}


// --- Una crida --------------------------------------------------------------

test('crida: la clau va només a la capçalera, i el cos porta el que se li demana', async function (t) {
  var peticions = simulaClaude(t, 200, resposta('{"titol":"T"}'));

  assert.deepEqual(await claude.demanaAClaude(peticio()), { titol: 'T' });

  var enviada = peticions[0];
  assert.equal(enviada.capcaleres['x-api-key'], 'clau-de-prova');
  assert.equal(enviada.adreca.indexOf('clau-de-prova'), -1);
  assert.equal(JSON.stringify(enviada.cos).indexOf('clau-de-prova'), -1);
  assert.equal(enviada.cos.model, 'model-de-prova');
  assert.deepEqual(enviada.cos.messages[0].content, [{ type: 'text', text: 'Hola' }]);
  assert.equal(enviada.cos.output_config.effort, 'high');
  assert.equal('temperature' in enviada.cos, false);
});

test('crida: els tokens se sumen al comptador, també si la resposta no serveix', async function (t) {
  var tokens = claude.nouComptador();
  simulaClaude(t, 200, resposta('cap objecte aquí', {
    input_tokens: 100, cache_creation_input_tokens: 0, cache_read_input_tokens: 8000, output_tokens: 700
  }));

  await assert.rejects(claude.demanaAClaude(peticio(tokens)), /cap objecte JSON/);
  await assert.rejects(claude.demanaAClaude(peticio(tokens)), /cap objecte JSON/);

  assert.deepEqual(tokens, { nous: 200, escrits: 0, rellegits: 16000, sortida: 1400 });
});

test('crida: una resposta tallada, declinada o sense text peta amb el motiu', async function (t) {
  var casos = [
    { cos: { stop_reason: 'max_tokens', content: [{ type: 'text', text: '{' }] }, motiu: /max_tokens/ },
    { cos: { stop_reason: 'refusal', content: [] }, motiu: /refusal/ },
    { cos: { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }] }, motiu: /no conté text/ }
  ];
  for (var i = 0; i < casos.length; i++) {
    simulaClaude(t, 200, casos[i].cos);
    await assert.rejects(claude.demanaAClaude(peticio()), casos[i].motiu);
    t.mock.restoreAll();
  }
});

test('crida: un error de l’API porta el codi i el cos', async function (t) {
  simulaClaude(t, 529, { type: 'error', error: { type: 'overloaded_error' } });
  await assert.rejects(claude.demanaAClaude(peticio()), /codi 529.*overloaded_error/);
});


// --- El ritme ---------------------------------------------------------------

test('crida: un 400 d’aquesta petició és definitiu; la quota i un 529, no', async function (t) {
  async function errorAmb(codi, missatge) {
    simulaClaude(t, codi, { type: 'error', error: { type: 'x', message: missatge } });
    try {
      await claude.demanaAClaude(peticio());
    } catch (error) {
      return error;
    } finally {
      t.mock.restoreAll();
    }
  }
  assert.equal((await errorAmb(400, 'Unable to download the file')).definitiu, true);
  assert.equal((await errorAmb(400, 'You have reached your specified API usage limits')).definitiu, undefined);
  assert.equal((await errorAmb(529, 'Overloaded')).definitiu, undefined);
});

test('ritme: el temps mínim es compta d’inici a inici, no després de la crida', async function (t) {
  var rellotge = rellotgeFals(t);
  var lot = tanda({ pausaMs: 4500, tempsMs: 10000000 });
  function queTriga(ms) {
    return async function () { rellotge.avanca(ms); };
  }

  await lot.crida(queTriga(1000));   // la primera no espera
  await lot.crida(queTriga(8000));   // en falten 3500
  await lot.crida(queTriga(0));      // l'anterior ja ha trigat més: no espera

  assert.deepEqual(rellotge.esperes, [3500]);
  assert.equal(lot.crides(), 3);
});


// --- Quan cal plegar --------------------------------------------------------

test('plegar: el pressupost compta també les crides que han petat', async function () {
  var lot = tanda({ pressupost: 2 });

  await lot.crida(async function () { return 1; });
  assert.equal(lot.prou(), '');
  await assert.rejects(lot.crida(async function () { throw new Error('xarxa'); }), /xarxa/);

  assert.equal(lot.prou(), 'pressupost');
  assert.equal(lot.motiuDeQuota(), '');
});

test('plegar: passat el temps, ja no se’n comença cap més', async function (t) {
  var rellotge = rellotgeFals(t);
  var lot = tanda({ tempsMs: 60000 });

  await lot.crida(async function () { rellotge.avanca(59000); });
  assert.equal(lot.prou(), '');
  rellotge.avanca(1000);
  assert.equal(lot.prou(), 'temps');
});

test('plegar: el 429, el 402 i els 400 de despesa i de crèdit són quota; la resta, no', async function () {
  var casos = [
    { error: errorDeClaude(429, 'rate_limit_error', 'Too many requests.'), prou: 'quota' },
    { error: errorDeClaude(402, 'billing_error', 'Billing issue.'), prou: 'quota' },
    { error: errorDeClaude(400, 'invalid_request_error', 'You have reached your specified API usage limits.'), prou: 'quota' },
    { error: errorDeClaude(400, 'invalid_request_error', 'Your credit balance is too low.'), prou: 'quota' },
    { error: errorDeClaude(400, 'invalid_request_error', 'max_tokens: invalid'), prou: '' },
    { error: errorDeClaude(529, 'overloaded_error', 'Overloaded.'), prou: '' }
  ];
  for (var i = 0; i < casos.length; i++) {
    var lot = tanda({});
    var error = casos[i].error;
    await assert.rejects(lot.crida(async function () { throw error; }), error);
    assert.equal(lot.prou(), casos[i].prou, error.message);
  }
});

test('plegar: el límit exhaurit es diu amb el tipus, el codi i el missatge', function () {
  assert.equal(
    claude.descriuLimitDeQuota('Claude ha respost amb codi 429. {"type":"error","error":{"type":"rate_limit_error",' +
      '"message":"Prou.","details":{"error_code":"enforced_spend_limit_reached"}}}'),
    'rate_limit_error · enforced_spend_limit_reached · Prou.');
  assert.equal(claude.descriuLimitDeQuota('Claude ha respost amb codi 429. <html>'), 'Anthropic no diu quin límit és');
});


// --- Els dos passos de l'Action, amb la crida de debò -----------------------

// La passada en sec de l'ADT66 que crida Claude, com `--en-sec --amb-claude`.
function passadaAmbClaude(pressupost) {
  return passada.passadaEnSec({
    avui: passada.ESCENARIS[0],
    ofertes: require('./dades/flux-adt66.json'),
    pendents: [],
    events: [],
    opcions: { cridaClaude: null, ambClaude: true, clauClaude: 'clau-de-prova', pressupost: pressupost }
  });
}

test('ADT66: cada crida porta el mateix bloc desable, i l’informe suma els tokens', async function (t) {
  var peticions = simulaClaude(t, 200, resposta(JSON.stringify({
    titol: 'Títol', descripcio_ca: 'Text.', descripcio_fr: 'Texte.', veredicte: 'entra', regla: 'R6'
  }), { input_tokens: 300, cache_read_input_tokens: 9000, output_tokens: 700 }));

  var informe = await passadaAmbClaude(3);

  assert.equal(peticions.length, 3);
  assert.equal(informe.traducio.crides, 3);
  assert.equal(informe.traducio.traduides, 3);
  assert.deepEqual(informe.traducio.tokens, { nous: 900, escrits: 0, rellegits: 27000, sortida: 2100 });

  var blocs = peticions.map(function (una) { return una.cos.messages[0].content; });
  assert.deepEqual(blocs[0][0].cache_control, { type: 'ephemeral' });
  assert.deepEqual(blocs[1][0], blocs[0][0]);
  assert.deepEqual(blocs[2][0], blocs[0][0]);
  assert.notEqual(blocs[1][1].text, blocs[0][1].text);
});

test('ADT66: un 429 de debò atura la passada a la primera crida', async function (t) {
  var peticions = simulaClaude(t, 429, { type: 'error', error: { type: 'rate_limit_error', message: 'Prou.' } });

  var informe = await passadaAmbClaude(300);

  assert.equal(peticions.length, 1);
  assert.equal(informe.traducio.exhauridesPerQuota, informe.traducio.aTraduir);
  assert.equal(informe.traducio.limitDeQuota, 'rate_limit_error · Prou.');
});

test('ADT66: una crida que falla es torna a provar, gasta pressupost, i la fila no s’encua', async function (t) {
  var peticions = simulaClaude(t, 529, { type: 'error', error: { type: 'overloaded_error', message: 'Ple.' } });

  var informe = await passadaAmbClaude(6);

  assert.equal(peticions.length, 6);
  assert.equal(informe.traducio.fallades, 3);
  assert.equal(informe.traducio.retalladesPerPressupost, informe.traducio.aTraduir - 3);
  assert.deepEqual(informe.noves, []);
});

test('ADT66: amb el pressupost just, entren els actes que comencen abans', async function (t) {
  simulaClaude(t, 200, resposta(JSON.stringify({
    titol: 'Títol', descripcio_ca: 'Text.', descripcio_fr: 'Texte.', veredicte: 'entra', regla: 'R6'
  })));

  // Una fila sense data va al final, com a comparaPerDataInici().
  function dates(informe) {
    return informe.noves.map(function (fila) { return fila.data_inici || 'sense data'; }).sort();
  }
  var totes = dates(await passadaAmbClaude(300));
  var primeres = dates(await passadaAmbClaude(5));
  assert.ok(totes.length > 5);
  assert.deepEqual(primeres, totes.slice(0, 5));
});

test('ADT66: mitja traducció no és cap traducció', async function (t) {
  simulaClaude(t, 200, resposta(JSON.stringify({
    titol: 'Títol', descripcio_ca: 'Text.', descripcio_fr: '', veredicte: 'entra', regla: 'R6'
  })));

  var informe = await passadaAmbClaude(4);
  assert.equal(informe.traducio.traduides, 0);
  assert.equal(informe.traducio.senseMateria, 4);
  assert.deepEqual(informe.noves, []);
});

// Una passada dels webs de les entitats amb tres articles nous, en sec.
function passadaDeFonts(opcions) {
  var items = [1, 2, 3].map(function (n) {
    return '<item><title>Article ' + n + '</title><link>https://exemple.cat/' + n + '</link>' +
      '<pubDate>Sat, 26 Dec 2026 08:00:00 +0000</pubDate><description>Un text.</description></item>';
  });
  return lector.llegeixFonts(Object.assign({
    avui: '2026-12-26', enSec: true, pausaMs: 0, pendents: [], clauClaude: 'clau-de-prova',
    fonts: [{ associacio: 'Entitat', url: 'https://exemple.cat/rss' }],
    baixa: async function () { return '<rss><channel>' + items.join('') + '</channel></rss>'; }
  }, opcions));
}

test('entitats: la crida de debò llegeix els articles i en suma els tokens', async function (t) {
  var peticions = simulaClaude(t, 200, resposta('{"esdeveniments":[]}', { input_tokens: 2000, output_tokens: 100 }));

  var informe = await passadaDeFonts({});

  assert.equal(peticions.length, 3);
  assert.equal(informe.llegits, 3);
  assert.deepEqual(informe.tokens, { nous: 6000, escrits: 0, rellegits: 0, sortida: 300 });
});

test('entitats: amb la quota, el pressupost o el temps exhaurits, l’article ho diu', async function (t) {
  simulaClaude(t, 429, { type: 'error', error: { type: 'rate_limit_error', message: 'Prou.' } });
  var perQuota = await passadaDeFonts({});
  assert.match(perQuota.articles[0].motiu, /^crida fallida: .*codi 429/);
  assert.match(perQuota.articles[1].motiu, /quota/);

  var perPressupost = await passadaDeFonts({ pressupost: 0 });
  assert.match(perPressupost.articles[0].motiu, /pressupost/);

  var perTemps = await passadaDeFonts({ tempsMs: 0 });
  assert.match(perTemps.articles[0].motiu, /temps/);
  assert.equal(perTemps.llegits, 0);
});
