// ---------------------------------------------------------------------------
// PROVES DEL MAPA: L'ÍNDEX DE POBLES, EL RECOMPTE I L'SVG (D-18, ENC-017)
//
// mapa.js i mapa-dades.js per require, sense pàgina: els noms de poble que
// ja coneixen les eines i els jocs de dades del repositori troben el seu
// poble, el recompte per poble fa cas dels altres filtres i no del seu, i
// l'SVG escapa el que hi posa. La pàgina sencera (el plec, els botons i el
// filtre a l'adreça) es prova a proves/web-public.test.js.
//
// Ús: node --test proves/mapa-pobles.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var path = require('path');

var mapa = require('../mapa.js');
var dades = require('../mapa-dades.js');
var logica = require('../agenda-logica.js');
var alies = require('../eines/pobles-alies.js');
var perComarca = require('../eines/comarca-per-poble.js');

var INDEX = mapa.INDEX_POBLES;
var COMARQUES = ['Rosselló', 'Conflent', 'Vallespir', 'Capcir', 'Cerdanya'];


// --- Auxiliars --------------------------------------------------------------

// Un acte amb els camps que fan falta aquí.
function acte(canvis) {
  var fila = {
    titol: 'Acte', data_inici: '2026-06-10', data_fi: '2026-06-10',
    municipi: '', comarca: 'Rosselló', categoria: 'Música', periodicitat: ''
  };
  Object.keys(canvis).forEach(function (nom) {
    fila[nom] = canvis[nom];
  });
  return fila;
}

// Llegeix un JSON del repositori.
function llegeix(ruta) {
  return JSON.parse(fs.readFileSync(path.join(__dirname, '..', ruta), 'utf8'));
}


// --- Les dades ----------------------------------------------------------------

test('dades: 226 comunes i Llívia, cadascuna dins del dibuix i d’una comarca', function () {
  assert.equal(dades.MAPA_POBLES.length, 227);
  dades.MAPA_POBLES.forEach(function (poble) {
    assert.ok(COMARQUES.indexOf(poble[1]) !== -1, poble[0]);
    assert.ok(poble[2] > 0 && poble[2] < dades.MAPA_AMPLADA, poble[0] + ' x');
    assert.ok(poble[3] > 0 && poble[3] < dades.MAPA_ALCADA, poble[0] + ' y');
    assert.ok(poble[4].length >= 1, poble[0] + ' noms');
  });
  assert.deepEqual(Object.keys(dades.MAPA_COMARQUES), COMARQUES);
  assert.deepEqual(Object.keys(dades.MAPA_ETIQUETES), COMARQUES);
});

test('dades: cap nom no apunta a dos pobles diferents', function () {
  var vist = {};
  dades.MAPA_POBLES.forEach(function (poble) {
    poble[4].forEach(function (nom) {
      var clau = logica.normalitzaPoble(nom);
      if (clau in vist) {
        assert.equal(vist[clau], poble[0], nom);
      }
      vist[clau] = poble[0];
    });
  });
});

test('dades: cada àlies manual apunta a un poble que existeix', function () {
  Object.keys(dades.ALIES_MANUALS).forEach(function (nom) {
    assert.notEqual(mapa.pobleDelCodi(dades.ALIES_MANUALS[nom]), null, nom);
  });
});


// --- L'índex ------------------------------------------------------------------

test('índex: el català, el francès i les majúscules són el mateix poble', function () {
  var perpinya = logica.codiDePoble('Perpinyà', INDEX);
  assert.equal(perpinya, '66136');
  assert.equal(logica.codiDePoble('Perpignan', INDEX), perpinya);
  assert.equal(logica.codiDePoble('  PERPIGNAN ', INDEX), perpinya);
  assert.ok(logica.mateixPoble('VILLENEUVE-LA-RIVIERE', 'Vilanova de la Ribera', INDEX));
  assert.ok(logica.mateixPoble('Palaldà', 'Els Banys i Palaldà', INDEX));
  assert.equal(logica.codiDePoble('Llívia', INDEX), 'llivia');
  assert.equal(logica.codiDePoble('Barcelona', INDEX), '');
  assert.equal(logica.codiDePoble('', INDEX), '');
  assert.equal(logica.codiDePoble('constructor', INDEX), '');
});

test('índex: sense índex, el poble es compara pel nom normalitzat', function () {
  assert.ok(logica.mateixPoble('Prats de Molló', 'prats-de-molló', undefined));
  assert.equal(logica.mateixPoble('Perpinyà', 'Perpignan', undefined), false);
  assert.equal(logica.mateixPoble('', '', undefined), false);
});

test('índex: tots els noms de pobles-alies.js i comarca-per-poble.js hi són', function () {
  alies.POBLES_ALIES.forEach(function (parell) {
    assert.notEqual(logica.codiDePoble(parell[0], INDEX), '', parell[0]);
    assert.notEqual(logica.codiDePoble(parell[1], INDEX), '', parell[1]);
  });
  Object.keys(perComarca.POBLES_PER_COMARCA).forEach(function (comarca) {
    perComarca.POBLES_PER_COMARCA[comarca].forEach(function (formes) {
      formes.forEach(function (nom) {
        assert.notEqual(logica.codiDePoble(nom, INDEX), '', nom);
      });
    });
  });
});

test('índex: tots els municipis dels jocs de dades del repositori hi són', function () {
  ['proves/dades/events.json', 'proves/dades/pendents.json', 'events-exemple.json'].forEach(function (ruta) {
    llegeix(ruta).forEach(function (fila) {
      if (fila.municipi !== '') {
        assert.notEqual(logica.codiDePoble(fila.municipi, INDEX), '', ruta + ': ' + fila.municipi);
      }
    });
  });
});


// --- El filtre per poble --------------------------------------------------------

test('filtre: el poble deixa passar les dues grafies, i combina amb la resta', function () {
  var llista = [
    acte({ titol: 'a', municipi: 'Perpinyà' }),
    acte({ titol: 'b', municipi: 'Perpignan', categoria: 'Teatre' }),
    acte({ titol: 'c', municipi: 'Ceret', comarca: 'Vallespir' })
  ];
  var estat = logica.filtresBuits();
  estat.municipi = 'Perpinyà';
  assert.deepEqual(logica.esdevenimentsFiltrats(llista, estat, INDEX).map(function (e) {
    return e.titol;
  }), ['a', 'b']);
  estat.categoria = 'Teatre';
  assert.deepEqual(logica.esdevenimentsFiltrats(llista, estat, INDEX).map(function (e) {
    return e.titol;
  }), ['b']);
});

test('adreça: un poble conegut entra, un de desconegut o massa llarg no', function () {
  function llegeixPoble(cerca) {
    return logica.llegeixFiltresDeLURL(cerca, COMARQUES, ['Música'], INDEX).municipi;
  }
  assert.equal(llegeixPoble('?municipi=Ceret'), 'Ceret');
  assert.equal(llegeixPoble('?municipi=Perpignan'), 'Perpignan');
  assert.equal(llegeixPoble('?municipi=Barcelona'), '');
  assert.equal(llegeixPoble('?municipi=' + 'a'.repeat(81)), '');
  assert.equal(logica.llegeixFiltresDeLURL('?municipi=Ceret', COMARQUES, [], undefined).municipi, '');
  var estat = logica.filtresBuits();
  estat.municipi = 'Prats de Molló';
  estat.comarca = 'Vallespir';
  assert.equal(logica.escriuFiltresALURL(estat, ''), '?comarca=Vallespir&municipi=Prats+de+Moll%C3%B3');
});


// --- El recompte per poble ----------------------------------------------------

test('recompte: per poble, de més a menys, amb els altres filtres i no el del poble', function () {
  var llista = [
    acte({ titol: 'a', municipi: 'Ceret', comarca: 'Vallespir' }),
    acte({ titol: 'b', municipi: 'Céret', comarca: 'Vallespir' }),
    acte({ titol: 'c', municipi: 'Ceret', comarca: 'Vallespir', categoria: 'Teatre' }),
    acte({ titol: 'd', municipi: 'Prada', comarca: 'Conflent' }),
    acte({ titol: 'e', municipi: 'Enlloc' }),
    acte({ titol: 'f', municipi: '' })
  ];
  var estat = logica.filtresBuits();
  estat.municipi = 'Prada';
  var recompte = mapa.comptaPerPoble(llista, estat, INDEX);
  assert.deepEqual(recompte.pobles.map(function (p) {
    return p.nom + ' ' + p.nombre;
  }), ['Ceret 3', 'Prada 1']);
  assert.equal(recompte.senseLloc, 2);

  estat.categoria = 'Música';
  estat.comarca = 'Vallespir';
  recompte = mapa.comptaPerPoble(llista, estat, INDEX);
  assert.deepEqual(recompte.pobles.map(function (p) {
    return p.nom + ' ' + p.nombre;
  }), ['Ceret 2']);
  assert.equal(recompte.senseLloc, 0);
});

test('recompte: el nom del poble és la grafia que més fan servir els actes', function () {
  assert.equal(mapa.grafiaMesFrequent({ 'Céret': 1, 'Ceret': 2 }, 'Ceret'), 'Ceret');
  assert.equal(mapa.grafiaMesFrequent({ 'Céret': 1, 'Ceret': 1 }, 'Ceret'), 'Ceret');
  assert.equal(mapa.grafiaMesFrequent({ 'Perpignan': 1, 'Perpinyà': 1 }, 'Perpinyà'), 'Perpinyà',
    'a igualtat, el nom de la taula (el català) passa al davant');
  assert.equal(mapa.grafiaMesFrequent({ 'Perpignan': 2, 'Perpinyà': 1 }, 'Perpinyà'), 'Perpignan');
  assert.equal(mapa.grafiaMesFrequent({ 'B': 1, 'A': 1 }, 'C'), 'A');
});

test('radi: creix amb els actes, i un acte sol ja es pot tocar', function () {
  assert.ok(mapa.radiDeCercle(1) > mapa.RADI_MINIM);
  assert.ok(mapa.radiDeCercle(26) > mapa.radiDeCercle(4));
  assert.ok(mapa.radiDeCercle(4) >= mapa.RADI_AMB_XIFRA);
});


// --- Obert o plegat d'entrada ---------------------------------------------------

test('obert d’entrada: amb poble sempre; si no, el desat; si no, segons l’amplada', function () {
  assert.equal(mapa.mapaObertDEntrada(true, 'no', false), true);
  assert.equal(mapa.mapaObertDEntrada(false, 'si', false), true);
  assert.equal(mapa.mapaObertDEntrada(false, 'no', true), false);
  assert.equal(mapa.mapaObertDEntrada(false, '', true), true);
  assert.equal(mapa.mapaObertDEntrada(false, '', false), false);
});


// --- L'SVG ----------------------------------------------------------------------

test('svg: les cinc comarques són botons, la triada invertida, i el poble triat marcat', function () {
  var estat = logica.filtresBuits();
  estat.comarca = 'Vallespir';
  estat.municipi = 'Céret';
  var recompte = {
    pobles: [
      { codi: '66049', nom: 'Ceret', x: 400, y: 250, nombre: 5 },
      { codi: '66136', nom: 'Perpinyà', x: 460, y: 150, nombre: 1 }
    ],
    senseLloc: 0
  };
  var svg = mapa.svgDelMapa(recompte, estat, INDEX);
  assert.equal((svg.match(/<g class="mapa-comarca[^"]*" data-comarca="[^"]+" role="button" tabindex="0"/g) || []).length, 5);
  assert.match(svg, /<g class="mapa-comarca triada" data-comarca="Vallespir" role="button" tabindex="0" aria-pressed="true"/);
  assert.match(svg, /<g class="mapa-poble triat" data-municipi="Ceret" data-nombre="5" role="button" tabindex="0" aria-pressed="true" aria-label="Ceret · 5 actes · 5 événements">/);
  assert.match(svg, /<g class="mapa-poble" data-municipi="Perpinyà" data-nombre="1"[^>]*aria-pressed="false" aria-label="Perpinyà · 1 acte · 1 événement">/);
  assert.match(svg, />5<\/text>/, 'un cercle gran porta la xifra');
  assert.doesNotMatch(svg, />1<\/text>/, 'un cercle petit no');
  var zonaVallespir = svg.indexOf('data-zona="Vallespir"');
  var zonaRossello = svg.indexOf('data-zona="Rosselló"');
  var ceret = svg.indexOf('data-municipi="Ceret"');
  var perpinya = svg.indexOf('data-municipi="Perpinyà"');
  assert.ok(svg.indexOf('data-comarca="Vallespir"') < ceret, 'el poble va després del contorn, a sobre');
  assert.ok(zonaVallespir < ceret && ceret < svg.indexOf('data-zona="Capcir"'),
    'cada poble va dins la zona de la seva comarca, que fa el zoom amb ell');
  assert.ok(zonaRossello < perpinya && perpinya < svg.indexOf('data-zona="Conflent"'));
  assert.equal((svg.match(/<g class="mapa-zona" data-zona="/g) || []).length, 5);
});

test('svg: el nom d’un poble s’escapa', function () {
  var recompte = { pobles: [{ codi: 'x', nom: 'A"<b>&', x: 1, y: 1, nombre: 1 }], senseLloc: 0 };
  var svg = mapa.svgDelMapa(recompte, logica.filtresBuits(), INDEX);
  assert.match(svg, /data-municipi="A&quot;&lt;b&gt;&amp;"/);
  assert.doesNotMatch(svg, /<b>/);
  assert.ok(svg.indexOf('data-municipi=') > svg.lastIndexOf('data-zona='),
    'un poble sense comarca coneguda no es perd: va al final');
});
