// ---------------------------------------------------------------------------
// FITXERS-GITHUB — llegir i canviar els dos fitxers d'estat
//
// L'únic lloc on s'escriu com es llegeix i com es desa un fitxer JSON del
// repositori per l'API de continguts de GitHub: el sha, el base64, els fitxers
// de més d'1 MB, el temps màxim i, sobretot, QUÈ ES REINTENTA. Qui el fa servir
// només diu quin fitxer i què hi canvia (D-25).
//
// DUES FUNCIONS, i prou:
//
//   llegeixFitxerGitHub(nomFitxer, config)
//     Torna { dades, sha }.
//
//   canviaFitxerGitHub(nomFitxer, transforma, missatge, config)
//     Llegeix, aplica `transforma` i escriu, en un sol commit. Torna
//     { dades, sha, reintents }. `transforma` rep la llista llegida i en torna
//     una de nova; mai no toca la que rep, perquè un reintent la torna a cridar
//     sobre el fitxer fresc. Si torna LA MATEIXA llista, no s'escriu res.
//     Si llança, no s'escriu res i l'error surt tal qual.
//     `missatge` és el text del commit, o una funció que el torna i que es
//     crida DESPRÉS de `transforma`.
//
// Totes dues llancen un Error amb un text per a persones i `codi`: el codi
// HTTP, o 0 si GitHub no ha arribat a respondre.
//
// LA CONFIGURACIÓ, un objecte amb:
//
//   repositori    'propietari/repositori'
//   branca        la branca on es llegeix i s'escriu
//   testimoni     el token; '' per llegir sense (el repositori és públic)
//   agent         el User-Agent. L'API el demana sempre; al navegador, '',
//                 perquè ja hi posa el seu
//   esperes       les pauses entre intents, en mil·lisegons. Tants reintents
//                 com pauses
//   tempsMaximMs  quant s'espera una resposta abans de donar-la per perduda
//   memoria       null, o un objecte on es recorda l'última versió escrita de
//                 cada fitxer: { 'pendents.json': { dades, sha } }. La propera
//                 escriptura en parteix sense tornar a llegir, perquè l'API pot
//                 servir una còpia de fa fins a 60 segons. Una lectura
//                 l'esborra: la còpia recordada no pot ser més vella que el que
//                 ensenya la pàgina
//
// QUÈ ES REINTENTA:
//   - 409 i 422, el sha ja no és el d'ara: algú altre ha escrit. Es torna a
//     llegir i es torna a transformar.
//   - 429, 5xx i cap resposta (codi 0): GitHub falla una estona.
//   La resta (401, 403, 404…) no s'arregla esperant, i surt de seguida.
//
// UN PUT SENSE RESPOSTA POT HAVER ANAT BÉ. Un 502 o una connexió tallada no
// diuen si el commit s'ha fet. Per això, abans de reintentar, es torna a llegir:
// si el fitxer ja és el que s'havia enviat, la feina és feta. Sense això, les
// files noves entrarien dues vegades. Només si, a més, algú altre ha escrit en
// aquells segons, una fila nova pot entrar repetida: es veu a la cua, i es rebutja.
//
// QUI EL FA SERVIR:
//   Action     require('../fitxers-github.js')
//   curador    <script src="fitxers-github.js"> abans de curador.js
//   Worker     una còpia LITERAL de les funcions de sota, que
//              `node eines/verifica-copies-worker.js` compara. Si toques aquest
//              fitxer, copia-la i regenera worker/worker-concatenat.js.
//
// Es prova amb `node --test proves/fitxers-github.test.js`.
// ---------------------------------------------------------------------------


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


// --- Per a Node -------------------------------------------------------------

// Al navegador `module` no existeix i les funcions de dalt ja són globals.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    llegeixFitxerGitHub: llegeixFitxerGitHub,
    canviaFitxerGitHub: canviaFitxerGitHub
  };
}
