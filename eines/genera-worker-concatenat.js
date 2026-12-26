// ---------------------------------------------------------------------------
// GENERADOR DEL WORKER CONCATENAT
//
// Una sola feina: tornar a escriure `worker/worker-concatenat.js`, el fitxer
// que s'enganxa al tauler de Cloudflare, a partir de `worker/postal-mime.js`,
// un bàner i `worker/worker.js`. S'executa cada cop que es toca `worker.js`:
//
//   node eines/genera-worker-concatenat.js
//   node eines/verifica-worker-concatenat.js
//
// NO ÉS CAP EINA DE COMPILACIÓ (CLAUDE.md §3): no transforma cap línia de codi,
// només n'ajunta dues còpies i en treu l'`export` i l'`import` que les unien. La
// convenció és la que comprova eines/verifica-worker-concatenat.js.
// ---------------------------------------------------------------------------

var fs = require('fs');
var path = require('path');


// --- Constants --------------------------------------------------------------

var CARPETA = path.join(__dirname, '..', 'worker');
var LINIA_EXPORT = 'export default PostalMime;';
var LINIA_IMPORT = "import PostalMime from './postal-mime.js';";

// El que separa la dependència del nostre codi.
var BANER = [
  '',
  '// ============================================================',
  '//',
  '//   FI DE LA DEPENDÈNCIA VENDORITZADA — COMENÇA EL WORKER',
  '//',
  '//   Tot el que hi ha a SOBRE d\'aquesta línia és worker/postal-mime.js',
  '//   copiat tal qual (CLAUDE.md §3), i tot el de SOTA, worker/worker.js.',
  '//   No editis aquest fitxer: es genera amb',
  '//   `node eines/genera-worker-concatenat.js`.',
  '//',
  '// ============================================================',
  ''
];


// --- Les peces --------------------------------------------------------------

// Les línies d'un fitxer de la carpeta worker/, sense els finals CRLF.
function llegeixLinies(nom) {
  return fs.readFileSync(path.join(CARPETA, nom), 'utf8').split(/\r?\n/);
}

// Les línies sense la que és exactament `linia`. Llança si no hi és un sol cop:
// el fitxer ha canviat de forma i el resultat no seria de fiar.
function senseLaLinia(linies, linia, nom) {
  var resta = linies.filter(function (una) {
    return una !== linia;
  });
  if (resta.length !== linies.length - 1) {
    throw new Error(nom + ' hauria de portar un sol cop la línia «' + linia + '».');
  }
  return resta;
}


// --- Principal --------------------------------------------------------------

// Escriu el concatenat i diu quantes línies té.
function generaConcatenat() {
  var dependencia = senseLaLinia(llegeixLinies('postal-mime.js'), LINIA_EXPORT, 'postal-mime.js');
  var worker = llegeixLinies('worker.js');

  // Les línies en blanc de sobre i de sota de l'import se'n van amb ell.
  var onEsLImport = worker.indexOf(LINIA_IMPORT);
  if (worker[onEsLImport + 1] === '') {
    worker.splice(onEsLImport + 1, 1);
  }
  if (worker[onEsLImport - 1] === '') {
    worker.splice(onEsLImport - 1, 1);
  }
  worker = senseLaLinia(worker, LINIA_IMPORT, 'worker.js');

  var linies = dependencia.concat(BANER, worker);
  fs.writeFileSync(path.join(CARPETA, 'worker-concatenat.js'), linies.join('\n'));
  console.log('worker/worker-concatenat.js: ' + (linies.length - 1) + ' línies.');
}

generaConcatenat();
