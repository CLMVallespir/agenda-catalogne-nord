// ---------------------------------------------------------------------------
// XARXA DE CARACTERITZACIÓ DE LA CUA DEL CURADOR
//
// Fixa què fa `curador.html` quan el curador publica o rebutja un acte: quines
// escriptures fa, en quin ordre, què hi deixa a `events.json` i a
// `pendents.json`, i què diu en cada fallada. S'executa la pàgina de debò
// (`proves/curador-pagina.js`) contra un GitHub fals.
//
// Una refactorització no en pot canviar la sortida (regla 2 del §6 de
// `docs/COORDINACIO.md`). Escrita i en verd ABANS de moure res de dins de
// l'HTML (ARQ-08): carrega la pàgina tal com és, de manera que val igual
// després.
//
// Ús: node --test proves/curador-cua.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var pagina = require('./curador-pagina.js');

var filaPendent = pagina.filaPendent;
var pla = pagina.pla;


// --- Constants --------------------------------------------------------------

var JA_NO_HI_ES = 'La fila ja no era a la cua.';
var JA_PUBLICAT = 'Aquest acte ja estava publicat, no s’ha duplicat.';

// L'avui de la pàgina a totes les proves: anterior a totes les dates de les
// files de prova, perquè la poda d'events.json no depengui del rellotge.
var AVUI_DE_PROVA = '2026-10-15';

// Els disset camps públics: els de la cua menys nota_curador.
var CAMPS_PUBLICS = pagina.CAMPS_DE_CUA.slice(0, 17);


// --- Auxiliars --------------------------------------------------------------

// La fila d'events.json d'un acte: els disset camps, estat «publicat».
function filaEvent(canvis) {
  var fila = filaPendent(canvis);
  var publica = {};
  CAMPS_PUBLICS.forEach(function (nom) {
    publica[nom] = fila[nom];
  });
  publica.estat = 'publicat';
  return publica;
}

// Tres files a la cua: la del mig és la que els tests publiquen o rebutgen.
function tresFiles() {
  return {
    abans: filaPendent({
      id: '2026-11-01-concert-a-ceret', titol: 'Concert a Ceret',
      data_inici: '2026-11-01', data_fi: '2026-11-01'
    }),
    mig: filaPendent({ nota_curador: '[ADT66 id: 42] Municipi que no consta' }),
    despres: filaPendent({
      id: '2026-11-09-mercat-a-arles', titol: 'Mercat a Arles',
      data_inici: '2026-11-09', data_fi: '2026-11-09'
    })
  };
}

// Carrega la pàgina sobre un repositori fals i activa l'escriptura (posa un
// testimoni). Torna { diposit, pag }.
async function preparaPagina(pendents, events) {
  var diposit = pagina.creaDipositFals({ 'pendents.json': pendents, 'events.json': events });
  var pag = await pagina.carregaCurador(diposit);
  pag.ctx.TESTIMONI = 'testimoni-de-prova';
  // Els reintents de conflicte, sense pauses: les proves no han d'esperar.
  pag.ctx.ESPERES_CONFLICTE_MS = [0, 0, 0];
  // Un avui fix i anterior a totes les dates de les files de prova: la poda
  // d'events.json (D-08) no n'ha de treure cap llevat de les que ho demanin.
  pag.ctx.avuiLocal = function () { return AVUI_DE_PROVA; };
  return { diposit: diposit, pag: pag };
}

// El text exacte que GitHub ha de tenir d'un fitxer JSON.
function textDe(dades) {
  return JSON.stringify(dades, null, 2) + '\n';
}

// Els títols de la cua en pantalla.
function titolsDeLaCua(pag) {
  return pla(pag.ctx.CUA).map(function (fila) {
    return fila.titol;
  });
}


// --- carregaCua: només es pinta el que és pendent ---------------------------

// Clica «Marca com a publicada» i espera que la cua d'escriptura s'acabi.
async function clicaIEspera(p, fitxa) {
  fitxa.botoMarca().clica();
  while (p.pag.ctx.DESANT) {
    await new Promise(function (resol) { setImmediate(resol); });
  }
}

test('carregaCua pinta només les files amb estat «pendent»', async function () {
  var files = [
    filaPendent({ titol: 'Pendent 1' }),
    filaPendent({ titol: 'Rebutjada', estat: 'rebutjat' }),
    filaPendent({ titol: 'Publicada', estat: 'publicat' }),
    filaPendent({ titol: 'Estat estrany', estat: 'revisant' }),
    filaPendent({ titol: 'Pendent 2' })
  ];
  var diposit = pagina.creaDipositFals({ 'pendents.json': files, 'events.json': [] });
  var pag = await pagina.carregaCurador(diposit);

  assert.deepEqual(titolsDeLaCua(pag), ['Pendent 1', 'Pendent 2']);
  assert.equal(pag.element('llista-pendents').fills.length, 2);
  assert.equal(pag.element('recompte').textContent, '2 actes pendents');
});

test('dins d’un marc la pàgina no arrenca: ni carrega la cua ni ho amaga', async function () {
  var diposit = pagina.creaDipositFals({ 'pendents.json': [filaPendent()], 'events.json': [] });
  var pag = await pagina.carregaCurador(diposit, { dinsDUnMarc: true });

  assert.equal(pag.element('llista-pendents').fills.length, 0);
  assert.match(pag.element('avis-global').textContent, /no funciona dins d’un marc/);
});


// --- Publica ----------------------------------------------------------------

test('publica: events.json primer i després pendents.json, la fila substituïda al seu lloc', async function () {
  var f = tresFiles();
  var antics = [filaEvent({ id: '2026-10-30-altre-acte', titol: 'Altre acte' })];
  var p = await preparaPagina([f.abans, f.mig, f.despres], antics);

  // El curador corregeix l'hora i la comarca abans de publicar.
  var camps = pagina.campsEditables(f.mig);
  camps.hora = '20:30';
  camps.comarca = 'Capcir';
  var fitxa = pagina.creaFitxaFalsa(camps);

  await p.pag.ctx.publica(fitxa, f.mig);

  assert.deepEqual(p.diposit.registre, [
    'GET events.json', 'PUT events.json', 'GET pendents.json', 'PUT pendents.json'
  ]);
  assert.deepEqual(p.diposit.commits, ['Publica Ball a Prats', 'Marca com a publicada Ball a Prats']);

  // events.json: l'acte afegit al final, amb els disset camps i estat «publicat».
  var publicadaAEvents = filaEvent({ hora: '20:30', comarca: 'Capcir' });
  assert.equal(p.diposit.text('events.json'), textDe(antics.concat([publicadaAEvents])));
  assert.deepEqual(Object.keys(p.diposit.dades('events.json')[1]), CAMPS_PUBLICS);

  // pendents.json: la fila del mig, a la mateixa posició, publicada i amb la
  // nota_curador intacta. Ni una fila treta.
  var publicadaAPendents = filaPendent({
    hora: '20:30', comarca: 'Capcir', estat: 'publicat',
    nota_curador: '[ADT66 id: 42] Municipi que no consta'
  });
  assert.equal(p.diposit.text('pendents.json'), textDe([f.abans, publicadaAPendents, f.despres]));
  assert.deepEqual(Object.keys(p.diposit.dades('pendents.json')[1]), pagina.CAMPS_DE_CUA);

  // La pantalla: la fitxa se'n va, la cua perd la fila, l'avís diu què ha passat.
  assert.equal(fitxa.retirat, true);
  assert.deepEqual(titolsDeLaCua(p.pag), ['Concert a Ceret', 'Mercat a Arles']);
  assert.equal(p.pag.element('avis-global').textContent, 'Publicat: Ball a Prats');
  assert.equal(p.pag.element('avis-global').className, 'avis fet');
});

test('publica: un id que ja és a events.json no s’escriu res i la fila es queda a la cua', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.abans, f.mig, f.despres], [filaEvent({})]);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));

  await p.pag.ctx.publica(fitxa, f.mig);

  assert.deepEqual(p.diposit.registre, ['GET events.json']);
  assert.deepEqual(p.diposit.commits, []);
  assert.equal(fitxa.retirat, false);
  assert.equal(fitxa.avis.textContent,
    JA_PUBLICAT + ' Identificador: 2026-11-07-ball-a-prats. Si és aquest mateix acte, marca’l com a publicat; ' +
    'si és un duplicat, rebutja’l.');
  assert.equal(fitxa.avis.className, 'avis');
  assert.equal(fitxa.botons[0].disabled, false);
  assert.equal(fitxa.botons[1].disabled, false);
  assert.equal(p.pag.element('avis-global').textContent,
    JA_PUBLICAT + ' Identificador: 2026-11-07-ball-a-prats.');
  assert.equal(p.pag.element('avis-global').className, 'avis');
});

test('publica: al mateix commit treu d’events.json els actes que ja han passat, i el missatge ho diu', async function () {
  var f = tresFiles();
  var passat = filaEvent({
    id: '2026-10-01-fira-passada', titol: 'Fira passada',
    data_inici: '2026-10-01', data_fi: '2026-10-01'
  });
  var llarga = filaEvent({
    id: '2026-09-01-exposicio-llarga', titol: 'Exposició llarga',
    data_inici: '2026-09-01', data_fi: '2026-12-31'
  });
  var p = await preparaPagina([f.abans, f.mig, f.despres], [passat, llarga]);

  await p.pag.ctx.publica(pagina.creaFitxaFalsa(pagina.campsEditables(f.mig)), f.mig);

  assert.deepEqual(p.diposit.dades('events.json').map(function (fila) {
    return fila.titol;
  }), ['Exposició llarga', 'Ball a Prats']);
  assert.deepEqual(p.diposit.commits, [
    'Publica Ball a Prats\n\nTreu d’events.json 1 acte que ja ha passat (D-08).',
    'Marca com a publicada Ball a Prats'
  ]);
});

test('publica: si l’acte no es pot publicar, events.json no es toca, tampoc per podar-lo', async function () {
  var f = tresFiles();
  var passat = filaEvent({
    id: '2026-10-01-fira-passada', titol: 'Fira passada',
    data_inici: '2026-10-01', data_fi: '2026-10-01'
  });
  var p = await preparaPagina([f.mig], [passat, filaEvent({})]);
  var eventsAbans = p.diposit.text('events.json');

  await p.pag.ctx.publica(pagina.creaFitxaFalsa(pagina.campsEditables(f.mig)), f.mig);

  assert.equal(p.diposit.text('events.json'), eventsAbans);
  assert.deepEqual(p.diposit.commits, []);
});

test('publica: si algú publica el mateix id enmig d’un conflicte de sha, el reintent no escriu res', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.mig], []);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));

  // L'altre curador publica l'acte just després que aquesta pàgina hagi llegit events.json.
  p.diposit.alLlegir = function (nom, vegada) {
    if (nom === 'events.json' && vegada === 1) {
      p.diposit.canvia('events.json', [filaEvent({})]);
    }
  };

  await p.pag.ctx.publica(fitxa, f.mig);

  assert.deepEqual(p.diposit.registre, ['GET events.json', 'PUT events.json', 'GET events.json']);
  assert.deepEqual(p.diposit.commits, []);
  assert.equal(p.diposit.dades('events.json').length, 1);
  assert.equal(fitxa.retirat, false);
  assert.equal(fitxa.avis.textContent.indexOf(JA_PUBLICAT), 0);
});

test('publica: un conflicte de sha es reintenta un cop i l’acte s’afegeix al fitxer fresc', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.mig], []);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));
  var altre = filaEvent({ id: '2026-11-20-altre-acte', titol: 'Altre acte' });

  p.diposit.alLlegir = function (nom, vegada) {
    if (nom === 'events.json' && vegada === 1) {
      p.diposit.canvia('events.json', [altre]);
    }
  };

  await p.pag.ctx.publica(fitxa, f.mig);

  assert.deepEqual(p.diposit.registre, [
    'GET events.json', 'PUT events.json', 'GET events.json', 'PUT events.json',
    'GET pendents.json', 'PUT pendents.json'
  ]);
  assert.equal(p.diposit.text('events.json'), textDe([altre, filaEvent({})]));
  assert.equal(fitxa.retirat, true);
});

test('publica: si events.json no es pot escriure, no es toca pendents.json i l’acte segueix a la cua', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.abans, f.mig, f.despres], []);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));
  var abans = p.diposit.text('pendents.json');

  p.diposit.fallaPut = function (nom) {
    return nom === 'events.json' ? 500 : null;
  };

  await p.pag.ctx.publica(fitxa, f.mig);

  // Un 500 és d'una estona: es reintenta, com un conflicte (D-25).
  assert.deepEqual(p.diposit.registre, [
    'GET events.json', 'PUT events.json', 'GET events.json', 'PUT events.json',
    'GET events.json', 'PUT events.json', 'GET events.json', 'PUT events.json'
  ]);
  assert.equal(p.diposit.text('pendents.json'), abans);
  assert.equal(fitxa.retirat, false);
  assert.equal(fitxa.avis.textContent,
    'No sé si s’ha publicat. GitHub ha rebutjat l\'escriptura de events.json (codi 500). error simulat' +
    ' Torna a clicar «Publica» sense canviar res: si ja hi era, t’ho dirà.');
  assert.equal(fitxa.avis.className, 'avis error');
  assert.equal(p.pag.element('avis-global').textContent,
    'GitHub no respon. Mira el missatge de la fitxa.');
  assert.equal(p.pag.element('avis-global').className, 'avis error');
  assert.equal(p.pag.ctx.CUA.length, 3);
});

test('publica: quatre conflictes de sha seguits són una fallada, no un cinquè intent', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.mig], []);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));

  p.diposit.fallaPut = function (nom) {
    return nom === 'events.json' ? 409 : null;
  };

  await p.pag.ctx.publica(fitxa, f.mig);

  assert.deepEqual(p.diposit.registre, [
    'GET events.json', 'PUT events.json', 'GET events.json', 'PUT events.json',
    'GET events.json', 'PUT events.json', 'GET events.json', 'PUT events.json'
  ]);
  assert.equal(fitxa.retirat, false);
  assert.equal(fitxa.avis.textContent.indexOf('No s’ha publicat.'), 0);
  assert.equal(fitxa.avis.textContent.indexOf('(codi 409)') > -1, true);
});

test('publica: publicat a events.json però la marca a pendents.json falla, s’avisa a mitges', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.abans, f.mig, f.despres], []);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));
  var abans = p.diposit.text('pendents.json');

  p.diposit.fallaPut = function (nom) {
    return nom === 'pendents.json' ? 403 : null;
  };

  await p.pag.ctx.publica(fitxa, f.mig);

  assert.deepEqual(p.diposit.registre, [
    'GET events.json', 'PUT events.json', 'GET pendents.json', 'PUT pendents.json'
  ]);
  assert.equal(p.diposit.dades('events.json').length, 1);
  assert.equal(p.diposit.text('pendents.json'), abans);
  assert.equal(fitxa.retirat, false);
  assert.equal(fitxa.avis.textContent,
    'Publicat a events.json, però no l’he pogut marcar com a publicada a la cua: ' +
    'GitHub ha rebutjat l\'escriptura de pendents.json (codi 403). error simulat ' +
    'Clica «Marca com a publicada» per acabar.');
  assert.equal(fitxa.avis.className, 'avis error');
  assert.equal(p.pag.element('avis-global').textContent,
    'Publicat a mitges: mira el missatge de la fitxa.');
  assert.equal(p.pag.ctx.CUA.length, 3);

  // «Publica» ja no hi és: amb el títol corregit, publicaria l'acte dos cops.
  assert.equal(fitxa.botons[0].hidden, true);

  // La marca torna a fallar: es diu, i el botó continua actiu.
  await clicaIEspera(p, fitxa);
  assert.match(fitxa.avis.textContent, /^No s’ha marcat\. /);
  assert.equal(fitxa.botoMarca().disabled, false);

  // I quan GitHub torna, una sola escriptura acaba la feina.
  p.diposit.fallaPut = null;
  p.diposit.registre.length = 0;
  await clicaIEspera(p, fitxa);
  assert.deepEqual(p.diposit.registre, ['GET pendents.json', 'PUT pendents.json']);
  assert.equal(p.diposit.commits[p.diposit.commits.length - 1], 'Marca com a publicada Ball a Prats');
  assert.equal(p.diposit.dades('events.json').length, 1);
  assert.equal(p.diposit.dades('pendents.json')[1].estat, 'publicat');
  assert.equal(p.diposit.dades('pendents.json')[1].nota_curador, f.mig.nota_curador);
  assert.equal(fitxa.retirat, true);
  assert.equal(p.pag.ctx.CUA.length, 2);
  assert.equal(p.pag.element('avis-global').textContent, 'Marcat com a publicat: Ball a Prats');
});

test('publica: si GitHub no respon, no diu que no s’ha publicat; tornar-hi ho aclareix i es pot marcar', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.mig], []);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));

  // El PUT arriba a GitHub però la resposta es perd, i després no hi ha xarxa.
  var deDebo = p.pag.ctx.fetch;
  var tallada = false;
  p.pag.ctx.fetch = async function (url, opcions) {
    if (!tallada && opcions.method === 'PUT') {
      await deDebo(url, opcions);
      tallada = true;
    }
    if (tallada) {
      throw new Error('Failed to fetch');
    }
    return await deDebo(url, opcions);
  };

  await p.pag.ctx.publica(fitxa, f.mig);
  assert.match(fitxa.avis.textContent, /^No sé si s’ha publicat\. .*Torna a clicar «Publica» sense canviar res/);
  assert.equal(p.diposit.dades('events.json').length, 1);

  p.pag.ctx.fetch = deDebo;
  await p.pag.ctx.publica(fitxa, f.mig);
  assert.equal(fitxa.avis.textContent.indexOf(JA_PUBLICAT), 0);
  assert.equal(fitxa.botons[0].hidden, false);

  await clicaIEspera(p, fitxa);
  assert.equal(p.diposit.dades('events.json').length, 1);
  assert.equal(p.diposit.dades('pendents.json')[0].estat, 'publicat');
  assert.equal(fitxa.retirat, true);
});

test('publica: sense dates bones no escriu res, i diu què falta', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.mig], []);
  var casos = [
    { data_inici: '', data_fi: '', diu: 'No s’ha publicat. Falta la data d’inici (AAAA-MM-DD): sense, l’acte no surt al web.' },
    { data_inici: '2026-11-07', data_fi: '', diu: 'No s’ha publicat. Falta la data de fi (AAAA-MM-DD): sense, l’acte no s’acaba mai.' },
    { data_inici: '2026-11-07', data_fi: '2026-11-01', diu: 'No s’ha publicat. La data de fi és anterior a la d’inici.' }
  ];

  for (var i = 0; i < casos.length; i++) {
    var camps = pagina.campsEditables(f.mig);
    camps.data_inici = casos[i].data_inici;
    camps.data_fi = casos[i].data_fi;
    var fitxa = pagina.creaFitxaFalsa(camps);
    await p.pag.ctx.publica(fitxa, f.mig);
    assert.equal(fitxa.avis.textContent, casos[i].diu);
    assert.equal(fitxa.botons[0].disabled, false);
  }
  assert.deepEqual(p.diposit.registre, []);
});

test('mentre es desa, els camps de la fitxa també es bloquegen, i tornen si falla', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.mig], []);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));
  var bloquejats = function () {
    return fitxa.entrades.filter(function (entrada) { return entrada.disabled; }).length;
  };
  p.diposit.fallaPut = function () { return 403; };

  var feta = p.pag.ctx.publica(fitxa, f.mig);
  assert.equal(bloquejats(), fitxa.entrades.length);
  await feta;
  assert.equal(bloquejats(), 0);
});

test('publica: si la fila ja no és a pendents.json, l’acte queda publicat i es diu en veu alta', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.abans, f.mig, f.despres], []);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));

  // Algú altre ha tocat la fila entre la càrrega de la cua i el clic.
  var tocada = filaPendent({ nota_curador: 'Un altre agent hi ha escrit' });
  p.diposit.canvia('pendents.json', [f.abans, tocada, f.despres]);
  var abans = p.diposit.text('pendents.json');

  await p.pag.ctx.publica(fitxa, f.mig);

  assert.deepEqual(p.diposit.registre, ['GET events.json', 'PUT events.json', 'GET pendents.json']);
  assert.equal(p.diposit.text('pendents.json'), abans);
  assert.equal(p.diposit.dades('events.json').length, 1);
  assert.equal(fitxa.retirat, true);
  assert.equal(p.pag.element('avis-global').textContent,
    'Publicat: Ball a Prats (2026-11-07-ball-a-prats). La fila ja no era a la cua: ' +
    'algú altre l’ha tocada mentre es publicava. Torna a carregar la cua.');
  assert.equal(p.pag.element('avis-global').className, 'avis');
});

test('publica: sense testimoni no fa res', async function () {
  var f = tresFiles();
  var diposit = pagina.creaDipositFals({ 'pendents.json': [f.mig], 'events.json': [] });
  var pag = await pagina.carregaCurador(diposit);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));

  await pag.ctx.publica(fitxa, f.mig);

  assert.deepEqual(diposit.registre, []);
  assert.equal(fitxa.retirat, false);
});


// --- Publica: el cartell a Cloudinary (D-07) --------------------------------

var MINIATURA_ADT66 = 'http://cdt66.media.tourinsoft.eu/upload/ball.jpg?width=150&height=120';
var ORIGINAL_ADT66 = 'http://cdt66.media.tourinsoft.eu/upload/ball.jpg';
var COPIA = 'https://res.cloudinary.com/clm-agenda/image/upload/v1/ball.webp';
// L'entrada de credits-cartells.json que deixa publicar el cartell de l'ADT66.
var CREDIT_ADT66 = { cartell: 'ball', origen: 'datatourisme', credit: 'Vila de Prats', actualitzat: '2026-10-01' };

test('publica: el cartell de l’ADT66 es copia sense la miniatura i la còpia va als dos fitxers', async function () {
  var fila = filaPendent({ imatge_url: MINIATURA_ADT66, nota_curador: '[ADT66 id: 42]' });
  var p = await preparaPagina([fila], []);
  p.pag.ctx.CREDITS = [CREDIT_ADT66];
  p.diposit.cartells[ORIGINAL_ADT66] = COPIA;
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(fila));

  await p.pag.ctx.publica(fitxa, fila);

  assert.deepEqual(p.diposit.registre, [
    'POST cloudinary ' + ORIGINAL_ADT66,
    'GET events.json', 'PUT events.json', 'GET pendents.json', 'PUT pendents.json'
  ]);
  assert.equal(p.diposit.text('events.json'), textDe([filaEvent({ imatge_url: COPIA })]));
  assert.equal(p.diposit.text('pendents.json'), textDe([filaPendent({
    imatge_url: COPIA, estat: 'publicat', nota_curador: '[ADT66 id: 42]'
  })]));
  assert.equal(fitxa.retirat, true);
});

test('publica: un cartell de l’ADT66 sense crèdit no es copia, i l’acte es publica sense (D-31)', async function () {
  var fila = filaPendent({ imatge_url: MINIATURA_ADT66, nota_curador: '[ADT66 id: 42]' });
  var p = await preparaPagina([fila], []);
  p.diposit.cartells[ORIGINAL_ADT66] = COPIA;
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(fila));

  await p.pag.ctx.publica(fitxa, fila);

  assert.deepEqual(p.diposit.registre, [
    'GET events.json', 'PUT events.json', 'GET pendents.json', 'PUT pendents.json'
  ]);
  assert.equal(p.diposit.dades('events.json')[0].imatge_url, '');
  assert.equal(p.diposit.dades('pendents.json')[0].imatge_url, '');
  assert.equal(fitxa.retirat, true);
});

test('publica: si l’original no hi és, es copia la miniatura', async function () {
  var fila = filaPendent({ imatge_url: MINIATURA_ADT66 });
  var p = await preparaPagina([fila], []);
  p.diposit.cartells[MINIATURA_ADT66] = COPIA;
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(fila));

  await p.pag.ctx.publica(fitxa, fila);

  assert.deepEqual(p.diposit.registre.slice(0, 2), [
    'POST cloudinary ' + ORIGINAL_ADT66, 'POST cloudinary ' + MINIATURA_ADT66
  ]);
  assert.equal(p.diposit.dades('events.json')[0].imatge_url, COPIA);
  assert.equal(fitxa.retirat, true);
});

test('publica: si Cloudinary no pot copiar el cartell, no s’escriu res i l’acte segueix a la cua', async function () {
  var fila = filaPendent({ imatge_url: 'https://www.exemple.cat/cartell.jpg' });
  var p = await preparaPagina([fila], []);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(fila));
  var abans = p.diposit.text('pendents.json');

  await p.pag.ctx.publica(fitxa, fila);

  assert.deepEqual(p.diposit.registre, ['POST cloudinary https://www.exemple.cat/cartell.jpg']);
  assert.deepEqual(p.diposit.dades('events.json'), []);
  assert.equal(p.diposit.text('pendents.json'), abans);
  assert.equal(fitxa.retirat, false);
  assert.equal(fitxa.avis.textContent,
    'No s’ha publicat. No s’ha pogut copiar el cartell a Cloudinary (Cloudinary ha respost 400: ' +
    'Error in loading https://www.exemple.cat/cartell.jpg). Torna-ho a provar, o buida ' +
    '«URL del cartell» per publicar sense cartell.');
  assert.equal(fitxa.avis.className, 'avis error');
  assert.equal(fitxa.botons[0].disabled, false);
  assert.equal(p.pag.element('avis-global').textContent,
    'La publicació ha fallat. L’acte segueix a la cua.');
  assert.equal(p.pag.ctx.CUA.length, 1);
});

test('publica: un cartell que ja és del Cloudinary de l’agenda no es torna a pujar', async function () {
  var fila = filaPendent({ imatge_url: COPIA });
  var p = await preparaPagina([fila], []);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(fila));

  await p.pag.ctx.publica(fitxa, fila);

  assert.deepEqual(p.diposit.registre, [
    'GET events.json', 'PUT events.json', 'GET pendents.json', 'PUT pendents.json'
  ]);
  assert.equal(p.diposit.dades('events.json')[0].imatge_url, COPIA);
});

test('cua d’escriptura: en un lot, el cartell que falla atura la seva publicació i no la de les altres', async function () {
  var f = tresFiles();
  f.mig.imatge_url = MINIATURA_ADT66;
  f.despres.imatge_url = 'https://www.exemple.cat/cartell.jpg';
  var p = await preparaPagina([f.abans, f.mig, f.despres], []);
  p.pag.ctx.CREDITS = [CREDIT_ADT66];
  p.diposit.cartells[ORIGINAL_ADT66] = COPIA;
  var fitxes = [f.abans, f.mig, f.despres].map(function (fila) {
    return pagina.creaFitxaFalsa(pagina.campsEditables(fila));
  });

  // El rebuig obre la cua d'escriptura; les dues publicacions hi entren
  // mentre es desa i surten juntes al lot següent.
  await Promise.all([
    p.pag.ctx.rebutja(fitxes[0], f.abans),
    p.pag.ctx.publica(fitxes[1], f.mig),
    p.pag.ctx.publica(fitxes[2], f.despres)
  ]);

  assert.deepEqual(p.diposit.commits, [
    'Rebutja Concert a Ceret',
    'Publica Ball a Prats',
    'Marca com a publicada Ball a Prats'
  ]);
  assert.deepEqual(p.diposit.dades('events.json').map(function (fila) {
    return fila.titol + ' ' + fila.imatge_url;
  }), ['Ball a Prats ' + COPIA]);
  assert.deepEqual(p.diposit.dades('pendents.json').map(function (fila) {
    return fila.estat;
  }), ['rebutjat', 'publicat', 'pendent']);
  assert.equal(fitxes[1].retirat, true);
  assert.equal(fitxes[2].retirat, false);
  assert.equal(fitxes[2].avis.className, 'avis error');
  assert.equal(fitxes[2].botons[0].disabled, false);
});


// --- Rebutja ----------------------------------------------------------------

test('rebutja: una sola escriptura, la fila es queda al seu lloc amb estat «rebutjat»', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.abans, f.mig, f.despres], []);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));
  var eventsAbans = p.diposit.text('events.json');

  await p.pag.ctx.rebutja(fitxa, f.mig);

  assert.deepEqual(p.diposit.registre, ['GET pendents.json', 'PUT pendents.json']);
  assert.deepEqual(p.diposit.commits, ['Rebutja Ball a Prats']);
  assert.equal(p.diposit.text('pendents.json'), textDe([
    f.abans,
    filaPendent({ estat: 'rebutjat', nota_curador: '[ADT66 id: 42] Municipi que no consta' }),
    f.despres
  ]));
  assert.equal(p.diposit.text('events.json'), eventsAbans);

  assert.equal(p.pag.confirmacions.length, 1);
  assert.equal(p.pag.confirmacions[0].indexOf('Rebutjar «Ball a Prats»?'), 0);
  assert.equal(fitxa.retirat, true);
  assert.deepEqual(titolsDeLaCua(p.pag), ['Concert a Ceret', 'Mercat a Arles']);
  assert.equal(p.pag.element('recompte').textContent, '2 actes pendents');
  assert.equal(p.pag.element('avis-global').textContent, 'Rebutjat: Ball a Prats');
  assert.equal(p.pag.element('avis-global').className, 'avis fet');
});

test('rebutja: si el curador no confirma, no s’escriu res', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.mig], []);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));
  p.pag.respostaConfirm = false;

  await p.pag.ctx.rebutja(fitxa, f.mig);

  assert.deepEqual(p.diposit.registre, []);
  assert.equal(fitxa.retirat, false);
  assert.equal(p.pag.ctx.CUA.length, 1);
});

test('rebutja: si la fila ja no és a pendents.json, es diu a la fitxa i no s’escriu res', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.abans, f.mig, f.despres], []);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));

  p.diposit.canvia('pendents.json', [f.abans, f.despres]);
  var abans = p.diposit.text('pendents.json');

  await p.pag.ctx.rebutja(fitxa, f.mig);

  assert.deepEqual(p.diposit.registre, ['GET pendents.json']);
  assert.equal(p.diposit.text('pendents.json'), abans);
  assert.equal(fitxa.retirat, false);
  assert.equal(fitxa.avis.textContent, JA_NO_HI_ES);
  assert.equal(fitxa.avis.className, 'avis error');
  assert.equal(p.pag.element('avis-global').textContent,
    'El rebuig ha fallat. Mira el missatge de la fitxa.');
});

test('rebutja: si l’escriptura falla, la fila es queda a la cua', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.mig], []);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));
  p.diposit.fallaPut = function () {
    return 500;
  };

  await p.pag.ctx.rebutja(fitxa, f.mig);

  assert.equal(fitxa.retirat, false);
  assert.equal(p.pag.ctx.CUA.length, 1);
  assert.equal(fitxa.avis.className, 'avis error');
  assert.equal(p.pag.element('avis-global').className, 'avis error');
});

test('rebutja: sense testimoni no demana confirmació ni escriu res', async function () {
  var f = tresFiles();
  var diposit = pagina.creaDipositFals({ 'pendents.json': [f.mig], 'events.json': [] });
  var pag = await pagina.carregaCurador(diposit);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));

  await pag.ctx.rebutja(fitxa, f.mig);

  assert.deepEqual(diposit.registre, []);
  assert.deepEqual(pag.confirmacions, []);
  assert.equal(fitxa.retirat, false);
});


// --- La cua d'escriptura ----------------------------------------------------

// Una fitxa i la fila que porta, per als tests de diverses decisions.
function fitxaDe(fila) {
  return pagina.creaFitxaFalsa(pagina.campsEditables(fila));
}

test('cua d’escriptura: tres clics seguits fan un commit per fitxer i decisió i després un de sol per al lot', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.abans, f.mig, f.despres], []);
  var fitxes = [fitxaDe(f.abans), fitxaDe(f.mig), fitxaDe(f.despres)];

  // El primer clic engega l'escriptura; els altres dos arriben mentre vola.
  var fetes = [
    p.pag.ctx.publica(fitxes[0], f.abans),
    p.pag.ctx.publica(fitxes[1], f.mig),
    p.pag.ctx.rebutja(fitxes[2], f.despres)
  ];
  assert.equal(fitxes[1].avis.textContent, 'En cua per publicar…');
  assert.equal(fitxes[2].avis.textContent, 'En cua per rebutjar…');
  assert.equal(fitxes[1].botons[0].disabled, true);
  await Promise.all(fetes);

  // El segon lot parteix de l'última versió escrita: cap lectura més.
  assert.deepEqual(p.diposit.registre, [
    'GET events.json', 'PUT events.json', 'GET pendents.json', 'PUT pendents.json',
    'PUT events.json', 'PUT pendents.json'
  ]);
  assert.deepEqual(p.diposit.commits, [
    'Publica Concert a Ceret',
    'Marca com a publicada Concert a Ceret',
    'Publica Ball a Prats',
    'Cua del curador: 2 decisions\n\nMarca com a publicada Ball a Prats\nRebutja Mercat a Arles'
  ]);

  assert.deepEqual(p.diposit.dades('events.json').map(function (fila) {
    return fila.titol;
  }), ['Concert a Ceret', 'Ball a Prats']);
  assert.deepEqual(p.diposit.dades('pendents.json').map(function (fila) {
    return fila.estat;
  }), ['publicat', 'publicat', 'rebutjat']);
  assert.equal(fitxes[0].retirat && fitxes[1].retirat && fitxes[2].retirat, true);
  assert.equal(p.pag.ctx.CUA.length, 0);
  assert.equal(p.pag.ctx.DESANT, false);
});

test('cua d’escriptura: en un lot, l’acte ja publicat es queda a la cua i els altres s’escriuen', async function () {
  var f = tresFiles();
  var jaHiEra = filaEvent({ id: f.despres.id, titol: f.despres.titol,
    data_inici: f.despres.data_inici, data_fi: f.despres.data_fi });
  var p = await preparaPagina([f.abans, f.mig, f.despres], [jaHiEra]);
  var fitxes = [fitxaDe(f.abans), fitxaDe(f.mig), fitxaDe(f.despres)];

  var fetes = [
    p.pag.ctx.rebutja(fitxes[0], f.abans),
    p.pag.ctx.publica(fitxes[1], f.mig),
    p.pag.ctx.publica(fitxes[2], f.despres)
  ];
  await Promise.all(fetes);

  // El commit del lot només nomena el que s'ha escrit.
  assert.deepEqual(p.diposit.commits, [
    'Rebutja Concert a Ceret',
    'Publica Ball a Prats',
    'Marca com a publicada Ball a Prats'
  ]);
  assert.equal(p.diposit.dades('events.json').length, 2);
  assert.deepEqual(p.diposit.dades('pendents.json').map(function (fila) {
    return fila.estat;
  }), ['rebutjat', 'publicat', 'pendent']);
  assert.equal(fitxes[1].retirat, true);
  assert.equal(fitxes[2].retirat, false);
  assert.equal(fitxes[2].avis.textContent.indexOf(JA_PUBLICAT), 0);
  assert.equal(fitxes[2].botons[0].disabled, false);
  assert.deepEqual(titolsDeLaCua(p.pag), ['Mercat a Arles']);
});

test('cua d’escriptura: dos conflictes i a la tercera va bé, sobre el fitxer fresc', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.abans, f.mig, f.despres], []);
  var fitxa = fitxaDe(f.mig);

  p.diposit.fallaPut = function (nom, vegada) {
    return nom === 'pendents.json' && vegada <= 2 ? 409 : null;
  };

  await p.pag.ctx.rebutja(fitxa, f.mig);

  assert.deepEqual(p.diposit.registre, [
    'GET pendents.json', 'PUT pendents.json', 'GET pendents.json', 'PUT pendents.json',
    'GET pendents.json', 'PUT pendents.json'
  ]);
  assert.deepEqual(p.diposit.commits, ['Rebutja Ball a Prats']);
  assert.equal(fitxa.retirat, true);
});

test('cua d’escriptura: si un altre escriptor s’hi ha avançat, la versió recordada no val i es torna a llegir', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.abans, f.mig, f.despres], []);

  await p.pag.ctx.rebutja(fitxaDe(f.abans), f.abans);

  // L'Action escriu pendents.json entre dos clics.
  var actual = p.diposit.dades('pendents.json');
  p.diposit.canvia('pendents.json', actual.concat([filaPendent({ id: 'nova', titol: 'Nova' })]));
  p.diposit.registre.length = 0;

  await p.pag.ctx.rebutja(fitxaDe(f.mig), f.mig);

  assert.deepEqual(p.diposit.registre, ['PUT pendents.json', 'GET pendents.json', 'PUT pendents.json']);
  assert.deepEqual(p.diposit.dades('pendents.json').map(function (fila) {
    return fila.estat;
  }), ['rebutjat', 'rebutjat', 'pendent', 'pendent']);
});

test('cua d’escriptura: després de tornar a carregar, una fila que acaba d’entrar es pot rebutjar i publicar', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.abans], []);
  await p.pag.ctx.rebutja(pagina.creaFitxaFalsa(pagina.campsEditables(f.abans)), f.abans);

  // Arriba un correu amb dos actes, i el curador torna a carregar la cua.
  p.diposit.canvia('pendents.json', [f.mig, f.despres].concat(p.diposit.dades('pendents.json')));
  await p.pag.ctx.carregaCua();
  assert.deepEqual(titolsDeLaCua(p.pag), ['Ball a Prats', 'Mercat a Arles']);

  var rebutjada = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));
  await p.pag.ctx.rebutja(rebutjada, f.mig);
  assert.equal(rebutjada.retirat, true);

  var publicada = pagina.creaFitxaFalsa(pagina.campsEditables(f.despres));
  await p.pag.ctx.publica(publicada, f.despres);
  assert.equal(publicada.retirat, true);

  var estats = p.diposit.dades('pendents.json').map(function (fila) { return fila.estat; });
  assert.deepEqual(estats, ['rebutjat', 'publicat', 'rebutjat']);
  assert.equal(p.diposit.dades('events.json').length, 1);
});

test('cua d’escriptura: mentre es desa, la cua no es pot tornar a carregar', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.mig], []);

  var feta = p.pag.ctx.rebutja(fitxaDe(f.mig), f.mig);
  p.pag.ctx.recarregaLaCua();

  assert.equal(p.pag.element('avis-global').textContent,
    'Encara s’estan desant decisions. Espera que acabin i torna-ho a provar.');
  await feta;
  assert.deepEqual(p.diposit.registre, ['GET pendents.json', 'PUT pendents.json']);
});


// --- Les peces que canvien l'estat de la cua --------------------------------

test('trobaIndex: la primera coincidència exacta, o -1 si la fila ha canviat', async function () {
  var f = tresFiles();
  var p = await preparaPagina([], []);
  var cua = [f.abans, f.mig, f.despres, f.mig];

  assert.equal(p.pag.ctx.trobaIndex(cua, f.mig), 1);
  assert.equal(p.pag.ctx.trobaIndex(cua, filaPendent({ hora: '22:00', nota_curador: f.mig.nota_curador })), -1);
  assert.equal(p.pag.ctx.trobaIndex([], f.mig), -1);
});

test('idJaPublicat: id + titol + municipi; el mateix id en un altre poble no compta, i un id buit mai', async function () {
  var p = await preparaPagina([], []);
  var ball = filaEvent({ id: '2026-11-07-ball-a-prats' });
  var events = [ball, filaEvent({ id: '' })];

  assert.equal(p.pag.ctx.idJaPublicat(events, ball), true);
  assert.equal(p.pag.ctx.idJaPublicat(events, filaEvent({ id: '2026-11-08-altre' })), false);
  assert.equal(p.pag.ctx.idJaPublicat(events, filaEvent({ id: '2026-11-07-ball-a-prats', municipi: 'Ceret' })), false);
  assert.equal(p.pag.ctx.idJaPublicat(events, filaEvent({ id: '2026-11-07-ball-a-prats', titol: 'Ball a Prats, segona part' })), false);
  assert.equal(p.pag.ctx.idJaPublicat(events, filaEvent({ id: '' })), false);
});

test('creaFilaPublicada: divuit camps en ordre, estat «publicat», nota_curador de l’original', async function () {
  var p = await preparaPagina([], []);
  var editat = filaEvent({ hora: '20:30' });
  editat.estat = 'pendent';

  var ambNota = pla(p.pag.ctx.creaFilaPublicada(editat, filaPendent({ nota_curador: 'una nota' })));
  assert.deepEqual(Object.keys(ambNota), pagina.CAMPS_DE_CUA);
  assert.equal(ambNota.estat, 'publicat');
  assert.equal(ambNota.hora, '20:30');
  assert.equal(ambNota.nota_curador, 'una nota');

  // Una fila antiga sense el camp, o amb un valor que no és cadena: cadena buida.
  var senseNota = filaPendent({});
  delete senseNota.nota_curador;
  assert.equal(pla(p.pag.ctx.creaFilaPublicada(editat, senseNota)).nota_curador, '');
  assert.equal(pla(p.pag.ctx.creaFilaPublicada(editat, filaPendent({ nota_curador: null }))).nota_curador, '');
});

test('substitueixPerPublicada: canvia la fila al seu lloc sense tocar la llista original', async function () {
  var f = tresFiles();
  var p = await preparaPagina([], []);
  var pendents = [f.abans, f.mig, f.despres];
  var abans = JSON.stringify(pendents);
  var publicada = filaPendent({ estat: 'publicat', nota_curador: f.mig.nota_curador });

  var nova = pla(p.pag.ctx.substitueixPerPublicada(f.mig, publicada)(pendents));

  assert.deepEqual(nova, pla([f.abans, publicada, f.despres]));
  assert.equal(JSON.stringify(pendents), abans);
});

test('substitueixPerPublicada: si la fila ja no hi és, peta amb el text de sempre', async function () {
  var f = tresFiles();
  var p = await preparaPagina([], []);

  assert.throws(function () {
    p.pag.ctx.substitueixPerPublicada(f.mig, f.mig)([f.abans, f.despres]);
  }, { message: JA_NO_HI_ES });
});

test('marcaRebutjadaALaCua: copia la fila amb estat «rebutjat» sense tocar l’original', async function () {
  var f = tresFiles();
  var p = await preparaPagina([], []);
  var pendents = [f.abans, f.mig, f.despres];
  var abans = JSON.stringify(pendents);

  var nova = pla(p.pag.ctx.marcaRebutjadaALaCua(f.mig)(pendents));

  assert.equal(nova.length, 3);
  assert.deepEqual(nova[1], pla(filaPendent({ estat: 'rebutjat', nota_curador: f.mig.nota_curador })));
  assert.deepEqual([nova[0], nova[2]], pla([f.abans, f.despres]));
  assert.equal(JSON.stringify(pendents), abans);
});

test('marcaRebutjadaALaCua: si la fila ja no hi és, peta amb el text de sempre', async function () {
  var f = tresFiles();
  var p = await preparaPagina([], []);

  assert.throws(function () {
    p.pag.ctx.marcaRebutjadaALaCua(f.mig)([f.abans, f.despres]);
  }, { message: JA_NO_HI_ES });
});


// --- Pestanya «Activitats recurrents» ------------------------------------------

// Una exposició llarga a events.json i un acte puntual.
function dosPublicats() {
  return {
    expo: filaEvent({
      id: '2026-11-01-expo-a-ceret', titol: 'Expo a Ceret', data_inici: '2026-11-01',
      data_fi: '2027-02-28', categoria: 'Exposició'
    }),
    puntual: filaEvent({ id: '2026-11-20-ball', titol: 'Ball', data_inici: '2026-11-20', data_fi: '2026-11-20' })
  };
}

// Els camps editables d'un acte d'events.json, amb `canvis` al damunt.
function campsDe(acte, canvis) {
  var camps = pagina.campsEditables(acte);
  Object.keys(canvis || {}).forEach(function (nom) {
    camps[nom] = canvis[nom];
  });
  return camps;
}

// Els valors dels camps editables d'un element que ha pintat la pàgina:
// { nom del camp: valor }, buscats per `data-camp` a tots els fills.
function valorsPintats(element) {
  var valors = {};
  element.fills.forEach(function (fill) {
    var nom = fill.getAttribute('data-camp');
    if (nom !== null) {
      valors[nom] = fill.value;
    }
    Object.assign(valors, valorsPintats(fill));
  });
  return valors;
}

test('publicats: la pestanya pinta només els actes que duren', async function () {
  var d = dosPublicats();
  var p = await preparaPagina([], [d.puntual, d.expo]);
  await p.pag.ctx.carregaPublicats();
  assert.equal(p.pag.element('llista-publicats').fills.length, 1);
  assert.equal(p.pag.element('missatge-publicats').textContent, '1 expos i activitats recurrents, publicades.');
  assert.deepEqual(p.diposit.registre, ['GET events.json']);
});

test('publicats: «Desa els canvis» substitueix l’acte al seu lloc, en un sol commit, i pendents.json no es toca', async function () {
  var d = dosPublicats();
  var p = await preparaPagina([], [d.puntual, d.expo]);
  var fitxa = pagina.creaFitxaFalsa(campsDe(d.expo, { titol: 'Exposició a Ceret', data_fi: '2027-03-31' }));

  var desat = pla(await p.pag.ctx.desaPublicat(fitxa, d.expo));

  assert.deepEqual(p.diposit.registre, ['GET events.json', 'PUT events.json']);
  assert.deepEqual(p.diposit.commits, ['Corregeix Exposició a Ceret']);
  var esperat = filaEvent({
    id: '2026-11-01-exposicio-a-ceret', titol: 'Exposició a Ceret', data_inici: '2026-11-01',
    data_fi: '2027-03-31', categoria: 'Exposició'
  });
  assert.equal(p.diposit.text('events.json'), textDe([d.puntual, esperat]));
  assert.deepEqual(desat, esperat);
  assert.equal(fitxa.avis.textContent, 'Desat.');
});

test('publicats: un acte vell sense la clau periodicitat es corregeix i la deixa buida, mai «undefined»', async function () {
  var vell = dosPublicats().expo;
  delete vell.periodicitat;
  var p = await preparaPagina([], [vell]);

  // Els camps, tal com els pinta la pàgina de debò.
  var camps = valorsPintats(p.pag.ctx.creaFitxaPublicat(vell));
  assert.equal(camps.periodicitat, '');

  camps.data_fi = '2027-03-31';
  await p.pag.ctx.desaPublicat(pagina.creaFitxaFalsa(camps), vell);

  assert.equal(p.diposit.dades('events.json')[0].data_fi, '2027-03-31');
  assert.equal(p.diposit.dades('events.json')[0].periodicitat, '');
});

test('els camps de la fitxa: un valor que falta surt buit, també a les descripcions', async function () {
  var p = await preparaPagina([], []);
  assert.deepEqual(valorsPintats(p.pag.ctx.creaCamp('hora', 'Hora', undefined)), { hora: '' });
  assert.deepEqual(valorsPintats(p.pag.ctx.creaArea('descripcio_fr', 'Francès', undefined)), { descripcio_fr: '' });
});

test('publicats: després de tornar a llegir events.json, es corregeix un acte que hi ha afegit un altre', async function () {
  var d = dosPublicats();
  var p = await preparaPagina([], [d.expo]);
  await p.pag.ctx.carregaPublicats();
  var primera = pagina.creaFitxaFalsa(campsDe(d.expo, { titol: 'Expo corregida' }));
  await p.pag.ctx.desaPublicat(primera, d.expo);

  // Una altra pestanya publica una expo nova, i el curador torna a carregar.
  var nova = filaEvent({
    id: '2026-11-05-expo-a-prada', titol: 'Expo a Prada', data_inici: '2026-11-05',
    data_fi: '2027-01-31', categoria: 'Exposició'
  });
  p.diposit.canvia('events.json', p.diposit.dades('events.json').concat([nova]));
  await p.pag.ctx.carregaPublicats();

  var fitxa = pagina.creaFitxaFalsa(campsDe(nova, { hora: '10:00' }));
  await p.pag.ctx.desaPublicat(fitxa, nova);

  assert.equal(fitxa.avis.textContent, 'Desat.');
  assert.equal(p.diposit.dades('events.json')[1].hora, '10:00');
});

test('publicats: unes dates dolentes no s’escriuen', async function () {
  var d = dosPublicats();
  var p = await preparaPagina([], [d.expo]);
  var fitxa = pagina.creaFitxaFalsa(campsDe(d.expo, { data_inici: '' }));
  assert.equal(await p.pag.ctx.desaPublicat(fitxa, d.expo), null);
  assert.deepEqual(p.diposit.registre, []);
  assert.match(fitxa.avis.textContent, /data d’inici/);
});

test('publicats: un cartell nou de fora del Cloudinary de l’agenda no s’escriu (D-07)', async function () {
  var d = dosPublicats();
  var p = await preparaPagina([], [d.expo]);
  var fitxa = pagina.creaFitxaFalsa(campsDe(d.expo, { imatge_url: 'https://exemple.com/cartell.jpg' }));
  assert.equal(await p.pag.ctx.desaPublicat(fitxa, d.expo), null);
  assert.deepEqual(p.diposit.registre, []);
  assert.match(fitxa.avis.textContent, /Cloudinary de l’agenda/);
});

test('publicats: si algú ha canviat l’acte mentrestant, no s’escriu res', async function () {
  var d = dosPublicats();
  var canviat = filaEvent({
    id: '2026-11-01-expo-a-ceret', titol: 'Expo a Ceret', data_inici: '2026-11-01',
    data_fi: '2027-02-28', categoria: 'Exposició', hora: '10:00'
  });
  var p = await preparaPagina([], [canviat]);
  var fitxa = pagina.creaFitxaFalsa(campsDe(d.expo, { titol: 'Nou' }));
  assert.equal(await p.pag.ctx.desaPublicat(fitxa, d.expo), null);
  assert.deepEqual(p.diposit.registre, ['GET events.json']);
  assert.match(fitxa.avis.textContent, /ja no era a events.json/);
});

test('publicats: «Despublica» treu l’acte d’events.json i deixa pendents.json com era', async function () {
  var d = dosPublicats();
  var filaDeLaCua = filaPendent({ titol: 'Expo a Ceret', estat: 'publicat', nota_curador: '[ADT66 id: 7]' });
  var p = await preparaPagina([filaDeLaCua], [d.puntual, d.expo]);
  var fitxa = pagina.creaFitxaFalsa(campsDe(d.expo));

  await p.pag.ctx.despublica(fitxa, d.expo);

  assert.match(p.pag.confirmacions[0], /Despublicar «Expo a Ceret»/);
  assert.deepEqual(p.diposit.registre, ['GET events.json', 'PUT events.json']);
  assert.deepEqual(p.diposit.commits, ['Despublica Expo a Ceret']);
  assert.equal(p.diposit.text('events.json'), textDe([d.puntual]));
  assert.equal(p.diposit.text('pendents.json'), textDe([filaDeLaCua]));
  assert.equal(fitxa.retirat, true);
});

test('publicats: sense confirmació o sense testimoni, no s’escriu res', async function () {
  var d = dosPublicats();
  var p = await preparaPagina([], [d.expo]);
  p.pag.respostaConfirm = false;
  await p.pag.ctx.despublica(pagina.creaFitxaFalsa(campsDe(d.expo)), d.expo);
  p.pag.ctx.TESTIMONI = '';
  await p.pag.ctx.desaPublicat(pagina.creaFitxaFalsa(campsDe(d.expo, { titol: 'X' })), d.expo);
  assert.deepEqual(p.diposit.registre, []);
});

test('publicats: mentre la cua d’escriptura desa, la correcció espera; i la cua no s’encalla', async function () {
  var d = dosPublicats();
  var p = await preparaPagina([], [d.expo]);
  p.pag.ctx.DESANT = true;
  var fitxa = pagina.creaFitxaFalsa(campsDe(d.expo, { titol: 'Expo corregida' }));
  var promesa = p.pag.ctx.desaPublicat(fitxa, d.expo);
  await new Promise(function (resolt) { setImmediate(resolt); });
  assert.deepEqual(p.diposit.registre, [], 'espera que acabi la cua');
  p.pag.ctx.DESANT = false;
  await promesa;
  assert.deepEqual(p.diposit.commits, ['Corregeix Expo corregida']);
  assert.equal(p.pag.ctx.DESANT, false);
});

test('publicats: «+3 mesos» omple les dates de la fitxa, la marca com a editada i no escriu res', async function () {
  var d = dosPublicats();
  var p = await preparaPagina([], [d.expo]);
  var fitxa = pagina.creaFitxaFalsa(campsDe(d.expo, { data_fi: '2027-01-15' }));
  p.pag.ctx.allargaFitxa(fitxa, '2026-12-07');
  var camps = fitxa.querySelectorAll('[data-camp]');
  var valors = {};
  for (var i = 0; i < camps.length; i++) {
    valors[camps[i].getAttribute('data-camp')] = camps[i].value;
  }
  assert.equal(valors.data_inici, '2026-11-01');
  assert.equal(valors.data_fi, '2027-04-15');
  assert.notEqual(fitxa.getAttribute('data-editada'), null);
  assert.match(fitxa.avis.textContent, /Encara no s’ha desat res/);
  assert.deepEqual(p.diposit.registre, []);
});


// --- Les marques de la tria de la setmana (D-23) --------------------------------

test('publica: una fila sense tag de l’ADT66 porta origen «entitat» a events.json, i mai a pendents.json', async function () {
  var fila = filaPendent({ nota_curador: 'Correu amb 1 acte' });
  var p = await preparaPagina([fila], []);
  await p.pag.ctx.publica(pagina.creaFitxaFalsa(pagina.campsEditables(fila)), fila);

  var publicat = p.diposit.dades('events.json')[0];
  assert.deepEqual(Object.keys(publicat), CAMPS_PUBLICS.concat(['origen']));
  assert.equal(publicat.origen, 'entitat');
  assert.deepEqual(Object.keys(p.diposit.dades('pendents.json')[0]), pagina.CAMPS_DE_CUA);
});

test('publica: amb la casella marcada, l’acte porta destacat «si»', async function () {
  var f = tresFiles();
  var p = await preparaPagina([f.mig], []);
  var fitxa = pagina.creaFitxaFalsa(pagina.campsEditables(f.mig));
  fitxa.destaca = { checked: true };
  await p.pag.ctx.publica(fitxa, f.mig);

  var publicat = p.diposit.dades('events.json')[0];
  assert.deepEqual(Object.keys(publicat), CAMPS_PUBLICS.concat(['destacat']));
  assert.equal(publicat.destacat, 'si');
});

test('publicats: corregir un acte no li fa perdre les marques', async function () {
  var d = dosPublicats();
  d.expo.origen = 'entitat';
  d.expo.destacat = 'si';
  var p = await preparaPagina([], [d.expo]);
  await p.pag.ctx.desaPublicat(pagina.creaFitxaFalsa(campsDe(d.expo, { hora: '10:00' })), d.expo);
  var desat = p.diposit.dades('events.json')[0];
  assert.equal(desat.hora, '10:00');
  assert.equal(desat.origen, 'entitat');
  assert.equal(desat.destacat, 'si');
});

test('tria: la pestanya ensenya els actes puntuals amb cartell de les dues setmanes que venen', async function () {
  var cartell = 'https://res.cloudinary.com/clm-agenda/image/upload/x.webp';
  var d = dosPublicats();
  var aviat = filaEvent({ titol: 'Aviat', data_inici: '2026-10-20', data_fi: '2026-10-20', imatge_url: cartell });
  aviat.origen = 'entitat';
  var amagat = filaEvent({ titol: 'Amagat', data_inici: '2026-10-20', data_fi: '2026-10-20', imatge_url: cartell });
  var p = await preparaPagina([], [d.expo, d.puntual, aviat, amagat]);
  await p.pag.ctx.carregaTria();
  assert.equal(p.pag.element('llista-tria').fills.length, 1);
  assert.equal(p.pag.element('missatge-tria').textContent,
    '1 actes amb cartell en 14 dies. 0 surten avui a la tria del web.');
  assert.deepEqual(p.diposit.registre, ['GET events.json']);
});

test('tria: destacar i desfer-ho escriu només events.json, al mateix lloc, i conserva l’origen', async function () {
  var d = dosPublicats();
  d.puntual.origen = 'entitat';
  var abans = textDe([d.expo, d.puntual]);
  var p = await preparaPagina([], [d.expo, d.puntual]);
  var fila = pagina.creaFitxaFalsa({});
  fila.destaca = { checked: true };

  await p.pag.ctx.desaDestacat(fila, d.puntual, true);
  var destacat = p.diposit.dades('events.json')[1];
  assert.equal(destacat.destacat, 'si');
  assert.equal(destacat.origen, 'entitat');

  await p.pag.ctx.desaDestacat(fila, destacat, false);
  assert.equal(p.diposit.text('events.json'), abans);
  assert.deepEqual(p.diposit.commits, ['Destaca Ball', 'Treu de destacats Ball']);
  assert.deepEqual(p.diposit.dades('pendents.json'), []);
});

test('tria: si l’acte ha canviat mentrestant, no s’escriu res i la casella torna enrere', async function () {
  var d = dosPublicats();
  var p = await preparaPagina([], [d.expo]);
  var fila = pagina.creaFitxaFalsa({});
  fila.destaca = { checked: true };
  await p.pag.ctx.desaDestacat(fila, d.puntual, true);
  assert.deepEqual(p.diposit.commits, []);
  assert.equal(fila.destaca.checked, false);
  assert.match(fila.avis.textContent, /ja no era a events.json/);
});
