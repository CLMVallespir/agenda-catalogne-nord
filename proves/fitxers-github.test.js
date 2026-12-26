// ---------------------------------------------------------------------------
// PROVES DE FITXERS-GITHUB
//
// Proven `fitxers-github.js` per les seves dues funcions, amb un GitHub fals
// que respon com l'API de continguts: el PUT demana el sha d'ara, i cada
// petició pot fallar com digui la prova.
//
// Ús: node --test proves/fitxers-github.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var fitxers = require('../fitxers-github.js');


// --- Ajudants ---------------------------------------------------------------

// Una configuració sense esperes de debò: tres reintents.
function configuracio(canvis) {
  var config = {
    repositori: 'propietari/repositori', branca: 'main', testimoni: 'token-de-prova',
    agent: 'proves', esperes: [0, 0, 0], tempsMaximMs: 5000, memoria: null
  };
  Object.keys(canvis || {}).forEach(function (clau) {
    config[clau] = canvis[clau];
  });
  return config;
}

// Posa un GitHub fals al lloc de fetch. `falles` és la llista del que ha de
// passar a cada petició, per ordre; null o res vol dir que va bé:
//   un número                respon aquell codi i no fa res
//   'cau'                    no respon
//   { fetPeroRespon: 502 }   fa el commit i respon aquell codi
//   { abans: function }      crida la funció i després respon bé
// Torna { dades(), canvia(), registre, missatges, adreces, capcaleres }.
function githubFals(t, inicials, falles) {
  var text = JSON.stringify(inicials, null, 2) + '\n';
  var versio = 1;
  var gran = false;
  var diposit = {
    registre: [], missatges: [], adreces: [], capcaleres: [],
    dades: function () { return JSON.parse(text); },
    canvia: function (dades) { text = JSON.stringify(dades, null, 2) + '\n'; versio++; },
    mesDUnMega: function () { gran = true; }
  };

  t.mock.method(globalThis, 'fetch', async function (adreca, peticio) {
    var falla = falles.shift() || null;
    diposit.registre.push(peticio.method);
    diposit.adreces.push(adreca);
    diposit.capcaleres.push(peticio.headers);
    assert.ok(peticio.signal instanceof AbortSignal, 'cada petició porta un temps màxim');

    if (falla === 'cau') {
      throw new TypeError('fetch failed');
    }
    if (typeof falla === 'number') {
      return new Response('error simulat', { status: falla });
    }
    if (falla !== null && falla.abans) {
      falla.abans(diposit);
    }
    if (adreca.indexOf('/git/blobs/') !== -1) {
      return Response.json({ content: Buffer.from(text).toString('base64') });
    }
    if (peticio.method === 'GET') {
      if (gran) {
        return Response.json({ content: '', encoding: 'none', sha: 'sha-' + versio,
          git_url: 'https://api.github.com/repos/propietari/repositori/git/blobs/sha-' + versio });
      }
      return Response.json({ content: Buffer.from(text).toString('base64').replace(/(.{60})/g, '$1\n'), sha: 'sha-' + versio });
    }

    var cos = JSON.parse(peticio.body);
    if (cos.sha !== 'sha-' + versio) {
      return new Response('el sha no coincideix', { status: 409 });
    }
    text = Buffer.from(cos.content, 'base64').toString('utf8');
    versio++;
    diposit.missatges.push(cos.message);
    if (falla !== null && falla.fetPeroRespon) {
      return new Response('error simulat', { status: falla.fetPeroRespon });
    }
    return Response.json({ content: { sha: 'sha-' + versio } });
  });
  return diposit;
}

// Una transformació que posa una fila al davant.
function afegeix(nom) {
  return function (llista) {
    return [{ titol: nom }].concat(llista);
  };
}

// Els títols d'una llista de files.
function titols(llista) {
  return llista.map(function (fila) { return fila.titol; });
}


// --- Llegir -----------------------------------------------------------------

test('llegir: torna les dades amb els accents i el sha', async function (t) {
  githubFals(t, [{ titol: 'Festa d’Òpol — «Perellós» 🎭' }], []);
  var llegit = await fitxers.llegeixFitxerGitHub('pendents.json', configuracio());
  assert.deepEqual(llegit, { dades: [{ titol: 'Festa d’Òpol — «Perellós» 🎭' }], sha: 'sha-1' });
});

test('llegir: un fitxer de més d’1 MB es demana a l’API de blobs', async function (t) {
  var diposit = githubFals(t, [{ titol: 'Gran' }], []);
  diposit.mesDUnMega();
  var llegit = await fitxers.llegeixFitxerGitHub('pendents.json', configuracio());
  assert.deepEqual(titols(llegit.dades), ['Gran']);
  assert.equal(diposit.adreces.length, 2);
});

test('llegir: una fallada d’una estona es torna a provar', async function (t) {
  var diposit = githubFals(t, [{ titol: 'A' }], [503, 'cau']);
  var llegit = await fitxers.llegeixFitxerGitHub('pendents.json', configuracio());
  assert.deepEqual(titols(llegit.dades), ['A']);
  assert.equal(diposit.registre.length, 3);
});

test('llegir: un 401 no s’arregla esperant, i surt de seguida amb el codi', async function (t) {
  var diposit = githubFals(t, [], [401]);
  await assert.rejects(fitxers.llegeixFitxerGitHub('pendents.json', configuracio()), function (error) {
    assert.equal(error.codi, 401);
    assert.equal(error.message, 'No he pogut llegir pendents.json (codi 401). error simulat');
    return true;
  });
  assert.equal(diposit.registre.length, 1);
});

test('capçaleres: el token només si n’hi ha, i el User-Agent només si es diu', async function (t) {
  var diposit = githubFals(t, [], []);
  await fitxers.llegeixFitxerGitHub('pendents.json', configuracio());
  await fitxers.llegeixFitxerGitHub('pendents.json', configuracio({ testimoni: '', agent: '' }));
  assert.equal(diposit.capcaleres[0].Authorization, 'Bearer token-de-prova');
  assert.equal(diposit.capcaleres[0]['User-Agent'], 'proves');
  assert.equal('Authorization' in diposit.capcaleres[1], false);
  assert.equal('User-Agent' in diposit.capcaleres[1], false);
});


// --- Canviar ----------------------------------------------------------------

test('canviar: un sol commit, amb el missatge i el text de sempre', async function (t) {
  var diposit = githubFals(t, [{ titol: 'A' }], []);
  var escrit = await fitxers.canviaFitxerGitHub('pendents.json', afegeix('Nova'), 'Fila nova', configuracio());
  assert.deepEqual(titols(diposit.dades()), ['Nova', 'A']);
  assert.deepEqual(diposit.missatges, ['Fila nova']);
  assert.equal(escrit.reintents, 0);
  assert.equal(escrit.sha, 'sha-2');
});

test('canviar: un text de més de 8192 bytes amb accents arriba sencer', async function (t) {
  var llarg = 'àéíòú·ç«»’'.repeat(3000);
  var diposit = githubFals(t, [], []);
  await fitxers.canviaFitxerGitHub('pendents.json', afegeix(llarg), 'm', configuracio());
  assert.equal(diposit.dades()[0].titol, llarg);
});

test('canviar: el missatge pot ser una funció, i es crida després de transformar', async function (t) {
  var diposit = githubFals(t, [], []);
  var ordre = [];
  await fitxers.canviaFitxerGitHub('pendents.json', function (llista) {
    ordre.push('transforma');
    return llista.concat([{ titol: 'B' }]);
  }, function () {
    ordre.push('missatge');
    return 'Tard';
  }, configuracio());
  assert.deepEqual(ordre, ['transforma', 'missatge']);
  assert.deepEqual(diposit.missatges, ['Tard']);
});

test('canviar: un títol d’un tercer no esmenta ningú ni tanca res a GitHub', async function (t) {
  var diposit = githubFals(t, [], []);
  await fitxers.canviaFitxerGitHub('pendents.json', afegeix('X'),
    'Publica Concert @cobla, closes #12 · Any #1', configuracio());
  assert.deepEqual(diposit.missatges, ['Publica Concert @ cobla, closes # 12 · Any # 1']);
});

test('canviar: en conflicte de sha, torna a llegir i no perd el que ha escrit l’altre', async function (t) {
  var diposit = githubFals(t, [{ titol: 'A' }], [null, { abans: function (d) {
    d.canvia([{ titol: 'Altre' }, { titol: 'A' }]);
  } }]);
  var escrit = await fitxers.canviaFitxerGitHub('pendents.json', afegeix('Nova'), 'm', configuracio());
  assert.deepEqual(titols(diposit.dades()), ['Nova', 'Altre', 'A']);
  assert.equal(escrit.reintents, 1);
});

test('canviar: un 502 o una connexió tallada a l’escriptura es tornen a provar', async function (t) {
  var diposit = githubFals(t, [{ titol: 'A' }], [null, 502, null, 'cau']);
  var escrit = await fitxers.canviaFitxerGitHub('pendents.json', afegeix('Nova'), 'm', configuracio());
  assert.deepEqual(titols(diposit.dades()), ['Nova', 'A']);
  assert.equal(escrit.reintents, 2);
});

test('canviar: un 502 d’un commit que s’ha fet no l’escriu dues vegades', async function (t) {
  var diposit = githubFals(t, [{ titol: 'A' }], [null, { fetPeroRespon: 502 }]);
  var escrit = await fitxers.canviaFitxerGitHub('pendents.json', afegeix('Nova'), 'm', configuracio());
  assert.deepEqual(titols(diposit.dades()), ['Nova', 'A']);
  assert.equal(diposit.missatges.length, 1);
  assert.equal(escrit.sha, 'sha-2');
});

test('canviar: quan s’acaben les esperes, surt l’últim error amb el codi', async function (t) {
  var diposit = githubFals(t, [], [null, 500, null, 500, null, 500, null, 500]);
  await assert.rejects(fitxers.canviaFitxerGitHub('events.json', afegeix('Nova'), 'm', configuracio()), function (error) {
    assert.equal(error.codi, 500);
    assert.equal(error.message, 'GitHub ha rebutjat l\'escriptura de events.json (codi 500). error simulat');
    return true;
  });
  assert.deepEqual(diposit.dades(), []);
  assert.equal(diposit.registre.length, 8);
});

test('canviar: un 403 a l’escriptura no es torna a provar', async function (t) {
  var diposit = githubFals(t, [], [null, 403]);
  await assert.rejects(fitxers.canviaFitxerGitHub('pendents.json', afegeix('Nova'), 'm', configuracio()));
  assert.deepEqual(diposit.registre, ['GET', 'PUT']);
});

test('canviar: si la transformació llança, no s’escriu res i l’error surt tal qual', async function (t) {
  var diposit = githubFals(t, [], []);
  await assert.rejects(fitxers.canviaFitxerGitHub('pendents.json', function () {
    throw new Error('ja no hi era');
  }, 'm', configuracio()), { message: 'ja no hi era' });
  assert.deepEqual(diposit.registre, ['GET']);
});

test('canviar: si la transformació torna la mateixa llista, cap commit', async function (t) {
  var diposit = githubFals(t, [{ titol: 'A' }], []);
  await fitxers.canviaFitxerGitHub('pendents.json', function (llista) { return llista; }, 'm', configuracio());
  assert.deepEqual(diposit.registre, ['GET']);
});


// --- La memòria -------------------------------------------------------------

test('memòria: la segona escriptura parteix de la primera sense llegir', async function (t) {
  var diposit = githubFals(t, [], []);
  var config = configuracio({ memoria: {} });
  await fitxers.canviaFitxerGitHub('pendents.json', afegeix('1'), 'm', config);
  await fitxers.canviaFitxerGitHub('pendents.json', afegeix('2'), 'm', config);
  assert.deepEqual(diposit.registre, ['GET', 'PUT', 'PUT']);
  assert.deepEqual(titols(diposit.dades()), ['2', '1']);
});

test('memòria: una lectura l’esborra, i un conflicte també', async function (t) {
  var diposit = githubFals(t, [], []);
  var config = configuracio({ memoria: {} });
  await fitxers.canviaFitxerGitHub('pendents.json', afegeix('1'), 'm', config);
  await fitxers.llegeixFitxerGitHub('pendents.json', config);
  assert.deepEqual(config.memoria, {});

  await fitxers.canviaFitxerGitHub('pendents.json', afegeix('2'), 'm', config);
  diposit.canvia([{ titol: 'Altre' }]);
  await fitxers.canviaFitxerGitHub('pendents.json', afegeix('3'), 'm', config);
  assert.deepEqual(titols(diposit.dades()), ['3', 'Altre']);
});
