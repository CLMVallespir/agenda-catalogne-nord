// ---------------------------------------------------------------------------
// EL WORKER, A NODE
//
// El que comparteixen les proves del Worker: carregar el `worker/worker.js` de
// debò a Node i fer respostes com les de `fetch()`. El Worker és un mòdul ES
// que importa './postal-mime.js': es copien tots dos a una carpeta temporal amb
// l'extensió .mjs i s'importa la còpia. Cap fitxer del repositori no es toca.
//
// Ús: el fan servir `proves/portes-del-worker.test.js` i
// `proves/digest-setmanal.test.js`.
// ---------------------------------------------------------------------------

var fs = require('fs');
var os = require('os');
var path = require('path');
var url = require('url');

var CARPETA_WORKER = path.join(__dirname, '..', 'worker');

// Importa una còpia nova del Worker i en torna l'objecte exportat.
async function carregaWorker() {
  var carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'portes-worker-'));
  var postal = fs.readFileSync(path.join(CARPETA_WORKER, 'postal-mime.js'), 'utf8');
  var worker = fs.readFileSync(path.join(CARPETA_WORKER, 'worker.js'), 'utf8')
    .replace("from './postal-mime.js'", "from './postal-mime.mjs'");
  fs.writeFileSync(path.join(carpeta, 'postal-mime.mjs'), postal);
  fs.writeFileSync(path.join(carpeta, 'worker.mjs'), worker);
  var modul = await import(url.pathToFileURL(path.join(carpeta, 'worker.mjs')).href);
  return modul.default;
}

// Una resposta JSON com les de fetch().
function respostaJson(codi, objecte) {
  return new Response(JSON.stringify(objecte), {
    status: codi,
    headers: { 'Content-Type': 'application/json' }
  });
}

// Base64 d'un text UTF-8, com el camp `content` de l'API de GitHub.
function base64(text) {
  return Buffer.from(text, 'utf8').toString('base64');
}

module.exports = {
  carregaWorker: carregaWorker,
  respostaJson: respostaJson,
  base64: base64
};
