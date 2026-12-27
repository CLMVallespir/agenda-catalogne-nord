// ---------------------------------------------------------------------------
// PROVES DEL DIGEST SETMANAL
//
// L'únic codi del projecte que escriu a persones de debò: `scheduled()` i la
// porta de prova del Worker, de punta a punta en Node. GitHub i Brevo són
// falsos. El Brevo fals guarda el registre d'enviaments com el de debò, perquè
// aquest registre és tota la memòria del digest.
//
// Ús: node --test proves/digest-setmanal.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var ajuda = require('./worker-a-node.js');

// Un dimarts d'hivern: les 15.00 de París són les 14.00 UTC.
var DIMARTS = '2027-01-12';
var HORA_BONA = DIMARTS + 'T14:00:00Z';

var LLISTES = { '1': 'Rosselló', '2': 'Conflent', '3': 'Vallespir', '4': 'Capcir', '5': 'Cerdanya' };


// --- Les peces de prova -----------------------------------------------------

// Les variables del tauler que fan falta al digest.
function entorn() {
  return {
    TYPEBOT_SECRET: 'secret-de-prova',
    GITHUB_TOKEN: 'token-de-prova',
    BREVO_API_KEY: 'clau-brevo',
    ADRECA_ARXIU: 'arxiu@example.org',
    BREVO_LIST_ROSSELLO: '1',
    BREVO_LIST_CONFLENT: '2',
    BREVO_LIST_VALLESPIR: '3',
    BREVO_LIST_CAPCIR: '4',
    BREVO_LIST_CERDANYA: '5'
  };
}

// Un acte publicat al Vallespir, amb els camps que es vulguin canviar.
function acte(canvis) {
  return Object.assign({
    titol: 'Ball', data_inici: '2027-01-15', data_fi: '2027-01-15', hora: '21:00',
    lloc: 'Sala', municipi: 'Ceret', comarca: 'Vallespir', categoria: 'Música',
    descripcio_ca: 'Text.', descripcio_fr: 'Texte.', associacio: 'Entitat',
    estat: 'publicat', periodicitat: ''
  }, canvis);
}

// Una llista de contactes: persona1@example.org, persona2@example.org…
function persones(quantes) {
  var contactes = [];
  for (var i = 1; i <= quantes; i++) {
    contactes.push({ email: 'persona' + i + '@example.org', emailBlacklisted: false });
  }
  return contactes;
}

// Substitueix el fetch per un GitHub que serveix `serveis.actes` i un Brevo amb
// els `serveis.contactes` de cada comarca. `serveis.falla(tipus, detall)` torna
// el codi d'error d'una crida, o null; el tipus és 'events', 'registre',
// 'llista' (detall: comarca) o 'enviament' (detall: adreça). Les pauses no
// esperen. Torna { enviats, registre, crides }.
function simulaServeis(t, serveis) {
  var estat = { enviats: [], registre: serveis.registre || [], crides: [] };

  function pagina(llista, adreca) {
    var desplacament = Number(adreca.searchParams.get('offset'));
    var limit = Number(adreca.searchParams.get('limit'));
    return llista.slice(desplacament, desplacament + limit);
  }

  t.mock.method(globalThis, 'setTimeout', function (feina) { return setImmediate(feina); });
  t.mock.method(console, 'log', function () {});
  t.mock.method(globalThis, 'fetch', async function (text, init) {
    var adreca = new URL(text);
    var tipus = '';
    var detall = '';
    var cos = null;

    if (adreca.hostname === 'api.github.com') {
      tipus = 'events';
    } else if (adreca.pathname === '/v3/smtp/statistics/events') {
      tipus = 'registre';
      assert.equal(adreca.searchParams.get('event'), 'requests');
    } else if (adreca.pathname.indexOf('/v3/contacts/lists/') === 0) {
      tipus = 'llista';
      detall = LLISTES[adreca.pathname.split('/')[4]];
    } else if (adreca.pathname === '/v3/smtp/email') {
      tipus = 'enviament';
      cos = JSON.parse(init.body);
      detall = cos.to[0].email;
    } else {
      throw new Error('crida inesperada: ' + text);
    }
    estat.crides.push(tipus);

    var codi = serveis.falla ? serveis.falla(tipus, detall) : null;
    if (codi) {
      return ajuda.respostaJson(codi, { message: 'error simulat' });
    }

    if (tipus === 'events') {
      return ajuda.respostaJson(200, { content: ajuda.base64(JSON.stringify(serveis.actes)), sha: 's' });
    }
    if (tipus === 'registre') {
      var apuntats = pagina(estat.registre, adreca);
      // Com el Brevo de debò: sense res a dir, un 204 amb el cos buit.
      return apuntats.length === 0 ? new Response(null, { status: 204 }) :
        ajuda.respostaJson(200, { events: apuntats });
    }
    if (tipus === 'llista') {
      return ajuda.respostaJson(200, { contacts: pagina(serveis.contactes[detall] || [], adreca) });
    }
    estat.enviats.push({ cos: cos, capcaleres: init.headers });
    estat.registre.push({ email: detall, event: 'requests', subject: cos.subject, tag: cos.tags[0] });
    return ajuda.respostaJson(201, { messageId: 'x' });
  });

  return estat;
}

// Desperta el Worker en un moment donat, com el cron de Cloudflare.
async function desperta(moment) {
  var worker = await ajuda.carregaWorker();
  await worker.scheduled({ scheduledTime: Date.parse(moment || HORA_BONA) }, entorn(), {});
}

// Les adreces a qui s'ha enviat, en ordre.
function adreces(estat) {
  return estat.enviats.map(function (enviat) { return enviat.cos.to[0].email; });
}

// L'HTML de l'únic correu enviat.
function html(estat) {
  assert.equal(estat.enviats.length, 1);
  return estat.enviats[0].cos.htmlContent;
}


// --- L'hora -----------------------------------------------------------------

test('hora: només a les 15 de París, a l’hivern i a l’estiu', async function (t) {
  var casos = [
    { moment: '2027-01-12T13:50:00Z', envia: false },
    { moment: '2027-01-12T14:00:00Z', envia: true },
    { moment: '2027-07-13T13:10:00Z', envia: true },
    { moment: '2027-07-13T14:00:00Z', envia: false }
  ];
  for (var i = 0; i < casos.length; i++) {
    var estat = simulaServeis(t, {
      actes: [acte({}), acte({ data_inici: '2027-07-16', data_fi: '2027-07-16' })],
      contactes: { Vallespir: persones(1) }
    });
    await desperta(casos[i].moment);
    assert.equal(estat.enviats.length, casos[i].envia ? 1 : 0, casos[i].moment);
    if (!casos[i].envia) {
      assert.equal(estat.crides.length, 0, 'fora d’hora no es fa cap crida');
    }
    t.mock.restoreAll();
  }
});


// --- Qui el rep -------------------------------------------------------------

test('enviament: un correu per persona i només el de la seva comarca', async function (t) {
  var estat = simulaServeis(t, {
    actes: [acte({ titol: 'Ball de Ceret' }), acte({ titol: 'Concert de Prada', comarca: 'Conflent' })],
    contactes: {
      Vallespir: persones(2),
      Conflent: [{ email: 'prada@example.org' }],
      Capcir: [{ email: 'capcir@example.org' }]
    }
  });
  await desperta();

  assert.deepEqual(adreces(estat).sort(), ['persona1@example.org', 'persona2@example.org', 'prada@example.org']);
  estat.enviats.forEach(function (enviat) {
    var esDePrada = enviat.cos.to[0].email === 'prada@example.org';
    assert.equal(enviat.cos.to.length, 1);
    assert.equal(enviat.cos.htmlContent.indexOf('Concert de Prada') !== -1, esDePrada);
    assert.equal(enviat.cos.htmlContent.indexOf('Ball de Ceret') !== -1, !esDePrada);
    assert.deepEqual(enviat.cos.tags, ['digest-' + DIMARTS + (esDePrada ? '-conflent' : '-vallespir')]);
  });
});

test('enviament: respon a contacte@, porta la baixa i la clau només va a la capçalera', async function (t) {
  var estat = simulaServeis(t, { actes: [acte({})], contactes: { Vallespir: persones(1) } });
  await desperta();

  var enviat = estat.enviats[0];
  assert.equal(enviat.cos.to[0].contactPixelTrackingConsent, false); // Brevo no compta qui l'obre (D-29)
  assert.equal(enviat.cos.replyTo.email, 'contacte@clm.cat');
  assert.equal(enviat.cos.headers['List-Unsubscribe'], '<mailto:contacte@clm.cat?subject=baixa>');
  assert.match(enviat.cos.htmlContent, /Per donar-te de baixa/);
  assert.match(enviat.cos.htmlContent, /Pour vous désabonner/);
  assert.equal(enviat.cos.subject, 'Agenda cultural — Vallespir — setmana del 12 de gener de 2027');
  assert.equal(enviat.capcaleres['api-key'], 'clau-brevo');
  assert.equal(JSON.stringify(enviat.cos).indexOf('clau-brevo'), -1);
});

test('enviament: qui és a la llista negra de Brevo no rep res', async function (t) {
  var estat = simulaServeis(t, {
    actes: [acte({})],
    contactes: { Vallespir: [{ email: 'baixa@example.org', emailBlacklisted: true }].concat(persones(1)) }
  });
  await desperta();
  assert.deepEqual(adreces(estat), ['persona1@example.org']);
});


// --- Mai dues vegades -------------------------------------------------------

test('guarda: 45 persones són 40 i 5 en dues despertades, i la tercera no envia res', async function (t) {
  var estat = simulaServeis(t, { actes: [acte({})], contactes: { Vallespir: persones(45) } });

  await desperta(DIMARTS + 'T14:00:00Z');
  assert.equal(estat.enviats.length, 40);
  await desperta(DIMARTS + 'T14:10:00Z');
  assert.equal(estat.enviats.length, 45);
  await desperta(DIMARTS + 'T14:20:00Z');

  assert.equal(new Set(adreces(estat)).size, 45);
  assert.equal(estat.enviats.length, 45);
});

test('guarda: el registre es llegeix sencer, també la segona pàgina', async function (t) {
  var registre = [];
  for (var i = 0; i < 500; i++) {
    registre.push({ email: 'altre' + i + '@example.org', tag: 'una-altra-cosa' });
  }
  registre.push({ email: 'persona1@example.org', tag: 'digest-' + DIMARTS + '-vallespir' });

  var estat = simulaServeis(t, { actes: [acte({})], contactes: { Vallespir: persones(2) }, registre: registre });
  await desperta();
  assert.deepEqual(adreces(estat), ['persona2@example.org']);
});

test('guarda: el digest de la setmana passada no compta', async function (t) {
  var estat = simulaServeis(t, {
    actes: [acte({})],
    contactes: { Vallespir: persones(1) },
    registre: [{ email: 'persona1@example.org', tag: 'digest-2027-01-05-vallespir' }]
  });
  await desperta();
  assert.equal(estat.enviats.length, 1);
});

test('guarda: l’etiqueta val sola o dins d’una llista, i l’adreça amb majúscules o sense', async function (t) {
  var estat = simulaServeis(t, {
    actes: [acte({})],
    contactes: { Vallespir: persones(3) },
    registre: [
      { email: 'Persona1@example.org', tag: 'digest-' + DIMARTS + '-vallespir' },
      { email: 'persona2@example.org', tag: '["digest-' + DIMARTS + '-vallespir"]' }
    ]
  });
  await desperta();
  assert.deepEqual(adreces(estat), ['persona3@example.org']);
});

test('guarda: un digest sense etiqueta al registre ho atura tot; un altre correu, no', async function (t) {
  var casos = [
    { subject: 'Agenda cultural — Vallespir — setmana del 12 de gener de 2027', enviats: 0 },
    { subject: 'Confirma la subscripció', enviats: 1 }
  ];
  for (var i = 0; i < casos.length; i++) {
    var estat = simulaServeis(t, {
      actes: [acte({})],
      contactes: { Vallespir: persones(1) },
      registre: [{ email: 'altre@example.org', subject: casos[i].subject }]
    });
    await desperta();
    assert.equal(estat.enviats.length, casos[i].enviats, casos[i].subject);
    t.mock.restoreAll();
  }
});

test('guarda: si no es pot llegir el registre o events.json, no s’envia res', async function (t) {
  var talls = ['registre', 'events'];
  for (var i = 0; i < talls.length; i++) {
    var estat = simulaServeis(t, {
      actes: [acte({})],
      contactes: { Vallespir: persones(3) },
      falla: function (tipus) { return tipus === talls[i] ? 500 : null; }
    });
    await desperta();
    assert.equal(estat.enviats.length, 0, talls[i]);
    t.mock.restoreAll();
  }
});


// --- Quan una cosa falla ----------------------------------------------------

test('fallada: un destinatari que falla no atura els altres, i la despertada següent hi torna', async function (t) {
  var trencat = true;
  var estat = simulaServeis(t, {
    actes: [acte({})],
    contactes: { Vallespir: persones(3) },
    falla: function (tipus, detall) {
      return trencat && tipus === 'enviament' && detall === 'persona2@example.org' ? 500 : null;
    }
  });

  await desperta(DIMARTS + 'T14:00:00Z');
  assert.deepEqual(adreces(estat), ['persona1@example.org', 'persona3@example.org']);

  trencat = false;
  await desperta(DIMARTS + 'T14:10:00Z');
  assert.deepEqual(adreces(estat).slice(2), ['persona2@example.org']);
});

test('fallada: una comarca que falla no s’endú les altres', async function (t) {
  var estat = simulaServeis(t, {
    actes: [acte({ comarca: 'Rosselló' }), acte({})],
    contactes: { 'Rosselló': persones(1), Vallespir: [{ email: 'ceret@example.org' }] },
    falla: function (tipus, detall) { return tipus === 'llista' && detall === 'Rosselló' ? 404 : null; }
  });
  await desperta();
  assert.deepEqual(adreces(estat), ['ceret@example.org']);
});


// --- Quins actes hi surten --------------------------------------------------

test('actes: els publicats d’avui fins d’aquí a set dies, per data i hora', async function (t) {
  var estat = simulaServeis(t, {
    actes: [
      acte({ titol: 'QUART', data_inici: '2027-01-19' }),
      acte({ titol: 'TERCER', data_inici: '2027-01-15', hora: '21:00' }),
      acte({ titol: 'SEGON', data_inici: '2027-01-15', hora: '10:00' }),
      acte({ titol: 'PRIMER', data_inici: DIMARTS }),
      acte({ titol: 'AHIR', data_inici: '2027-01-11' }),
      acte({ titol: 'MASSA LLUNY', data_inici: '2027-01-20' }),
      acte({ titol: 'SENSE DATA', data_inici: '', data_fi: '' }),
      acte({ titol: 'NO PUBLICAT', estat: 'pendent' }),
      acte({ titol: 'SENSE COMARCA', comarca: '' })
    ],
    contactes: { Vallespir: persones(1) }
  });
  await desperta();

  var text = html(estat);
  var ordre = ['PRIMER', 'SEGON', 'TERCER', 'QUART'].map(function (titol) { return text.indexOf(titol); });
  assert.ok(ordre[0] > 0);
  assert.deepEqual(ordre, ordre.slice().sort(function (a, b) { return a - b; }));
  ['AHIR', 'MASSA LLUNY', 'SENSE DATA', 'NO PUBLICAT', 'SENSE COMARCA'].forEach(function (titol) {
    assert.equal(text.indexOf(titol), -1, titol);
  });
  // El dia 15 porta dos actes i una sola capçalera.
  assert.equal(text.split('15 Gener, Divendres').length, 2);
});

test('actes: una setmana sense cap acte no envia res, encara que hi hagi permanents', async function (t) {
  var estat = simulaServeis(t, {
    actes: [acte({ data_inici: '2026-09-21', data_fi: '2027-06-15', periodicitat: 'dilluns, 18 h' })],
    contactes: { Vallespir: persones(1) }
  });
  await desperta();
  assert.equal(estat.enviats.length, 0);
  assert.deepEqual(estat.crides, ['events']);
});

test('permanents: hi surt la vigent; no la que ha acabat ni la que encara no ha començat', async function (t) {
  var estat = simulaServeis(t, {
    actes: [
      acte({}),
      acte({ titol: 'CLASSES', data_inici: '2026-09-21', data_fi: '2027-06-15', periodicitat: 'dilluns, 18 h' }),
      acte({ titol: 'ACABADA', data_inici: '2026-09-21', data_fi: '2027-01-11', periodicitat: 'dijous' }),
      acte({ titol: 'ASSAJOS', data_inici: '2027-02-02', data_fi: '2027-06-30', periodicitat: 'dimarts, 19 h' }),
      // Un mercat de l'ADT66 porta només la data de la propera ocurrència.
      acte({ titol: 'MERCAT', data_inici: '2027-01-22', data_fi: '2027-01-22', periodicitat: 'cada setmana' })
    ],
    contactes: { Vallespir: persones(1) }
  });
  await desperta();

  var text = html(estat);
  assert.match(text, /CLASSES<\/strong> — .*dilluns, 18 h/);
  assert.match(text, /MERCAT<\/strong> — .*cada setmana/);
  assert.equal(text.indexOf('ACABADA'), -1);
  assert.equal(text.indexOf('ASSAJOS'), -1);
});

test('permanents: la que comença aquesta setmana surt el seu dia, no com si ja es fes', async function (t) {
  var estat = simulaServeis(t, {
    actes: [acte({ titol: 'ASSAJOS', data_inici: '2027-01-19', data_fi: '2027-06-30', periodicitat: 'dimarts, 19 h' })],
    contactes: { Vallespir: persones(1) }
  });
  await desperta();

  var text = html(estat);
  assert.ok(text.indexOf('19 Gener, Dimarts') < text.indexOf('ASSAJOS'));
  assert.equal(text.split('ASSAJOS').length, 2);
  assert.equal(text.indexOf('Activitats permanents'), -1);
});

test('html: cap camp d’un acte no hi entra com a etiqueta', async function (t) {
  var dolent = '<img src=x onerror="alert(1)">';
  var estat = simulaServeis(t, {
    actes: [
      acte({ titol: dolent, lloc: dolent, municipi: dolent, categoria: dolent, descripcio_ca: dolent,
        descripcio_fr: dolent, associacio: dolent, hora: dolent }),
      acte({ titol: dolent, lloc: dolent, data_inici: '2026-09-21', data_fi: '2027-06-15', periodicitat: dolent })
    ],
    contactes: { Vallespir: persones(1) }
  });
  await desperta();
  assert.equal(html(estat).indexOf('<img'), -1);
});


// --- La porta de prova ------------------------------------------------------

// Demana el digest de prova amb el secret que es digui. Torna la Response.
async function demanaProva(secret) {
  var worker = await ajuda.carregaWorker();
  return worker.fetch(new Request('https://worker.example/?digest=prova', {
    method: 'POST',
    headers: { 'X-Typebot-Secret': secret },
    body: '{}'
  }), entorn(), {});
}

test('prova: va només a l’arxiu, amb una etiqueta que no toca la guarda', async function (t) {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(HORA_BONA) });
  var estat = simulaServeis(t, { actes: [acte({})], contactes: { Vallespir: persones(3) } });

  var resposta = await demanaProva('secret-de-prova');

  assert.equal(resposta.status, 200);
  assert.deepEqual(adreces(estat), ['arxiu@example.org']);
  assert.match(estat.enviats[0].cos.subject, /^\[PROVA\] /);
  assert.deepEqual(estat.enviats[0].cos.tags, ['digest-prova-' + DIMARTS]);
  assert.equal(estat.crides.indexOf('llista'), -1);
  t.mock.timers.reset();
});

test('prova: la segona troba la primera al registre; si no es pot llegir, un 500 i cap correu', async function (t) {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(HORA_BONA) });
  var trencat = false;
  var estat = simulaServeis(t, {
    actes: [acte({})],
    contactes: {},
    falla: function (tipus) { return trencat && tipus === 'registre' ? 400 : null; }
  });

  assert.equal((await (await demanaProva('secret-de-prova')).json()).provaAlRegistre, false);
  assert.equal((await (await demanaProva('secret-de-prova')).json()).provaAlRegistre, true);
  trencat = true;
  assert.equal((await demanaProva('secret-de-prova')).status, 500);
  assert.equal(estat.enviats.length, 2);
  t.mock.timers.reset();
});

test('prova: sense el secret, un 403 i cap crida', async function (t) {
  var estat = simulaServeis(t, { actes: [acte({})], contactes: {} });
  assert.equal((await demanaProva('dolent')).status, 403);
  assert.equal(estat.crides.length, 0);
});
