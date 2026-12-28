// ---------------------------------------------------------------------------
// PROVES DE LA TRIA DE LA SETMANA (`seleccio.js`, ENC-013)
//
// La part pura (`triaSeleccio` i les seves regles) es carrega per `require()`;
// el pintat, a través de la pàgina sencera dins de `vm`
// (`proves/web-public-pagina.js`), amb avui fixat a l'1 de juny de 2026
// (dilluns).
//
// Ús: node --test proves/tria-setmana.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var path = require('path');
var seleccio = require('../seleccio.js');
var pagina = require('./web-public-pagina.js');


// --- Dades ------------------------------------------------------------------

var AVUI = '2026-06-01';

// Un Date local a partir de 'AAAA-MM-DD'.
function data(text) {
  var parts = text.split('-');
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

// Un acte de la setmana, amb cartell; `canvis` en sobreescriu alguns camps.
function acte(canvis) {
  var fila = {
    id: '', titol: 'Acte', data_inici: '2026-06-03', data_fi: '2026-06-03', hora: '',
    lloc: '', municipi: 'Ceret', comarca: 'Vallespir', categoria: 'Música',
    descripcio_ca: 'Text.', descripcio_fr: 'Texte.', associacio: '',
    imatge_url: 'https://res.cloudinary.com/clm-agenda/image/upload/x.webp',
    font_url: '', estat: 'publicat', data_entrada: '', periodicitat: ''
  };
  Object.keys(canvis || {}).forEach(function (nom) {
    fila[nom] = canvis[nom];
  });
  return fila;
}

// Els títols d'una llista d'actes.
function titols(llista) {
  return llista.map(function (e) {
    return e.titol;
  });
}

// Tria amb avui = AVUI.
function tria(llista) {
  return seleccio.triaSeleccio(llista, data(AVUI));
}


// --- Les constants ----------------------------------------------------------

test('constants: les de l’encàrrec', function () {
  assert.equal(seleccio.MAX_SELECCIO, 6);
  assert.equal(seleccio.MAX_PER_COMARCA, 2);
  assert.equal(seleccio.DIES_SELECCIO, 7);
  assert.deepEqual(seleccio.CATEGORIES_PREFERIDES,
    ['Patrimoni i tradicions', 'Vida associativa', 'Dansa i ball', 'Música', 'Teatre', 'Conferència']);
  assert.equal(seleccio.ORGANITZACIONS_PREFERIDES.length, 16, 'la llista del propietari, 6 de desembre');
});

test('constants: cada categoria preferida és a CATEGORIES d’app.js', function () {
  var app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  seleccio.CATEGORIES_PREFERIDES.forEach(function (categoria) {
    assert.ok(app.indexOf("{ ca: '" + categoria + "'") !== -1, categoria);
  });
});


// --- Candidats ---------------------------------------------------------------

test('candidats: cap acte sense cartell, cap de llarga durada ni recurrent', function () {
  var llista = [
    acte({ titol: 'bo 1', comarca: 'Vallespir' }),
    acte({ titol: 'bo 2', comarca: 'Rosselló' }),
    acte({ titol: 'bo 3', comarca: 'Conflent' }),
    acte({ titol: 'sense cartell', comarca: 'Capcir', imatge_url: '' }),
    acte({ titol: 'llarga', comarca: 'Cerdanya', data_inici: '2026-06-02', data_fi: '2026-06-30' }),
    acte({ titol: 'recurrent', comarca: 'Cerdanya', periodicitat: 'cada dissabte' })
  ];
  assert.deepEqual(titols(tria(llista)), ['bo 1', 'bo 2', 'bo 3']);
});

test('candidats: d’avui a avui + 6, ni ahir ni d’aquí a set dies', function () {
  var llista = [
    acte({ titol: 'ahir', data_inici: '2026-05-31', data_fi: '2026-06-01', comarca: 'Capcir' }),
    acte({ titol: 'avui', data_inici: '2026-06-01', data_fi: '2026-06-01', comarca: 'Vallespir' }),
    acte({ titol: 'diumenge', data_inici: '2026-06-07', data_fi: '2026-06-07', comarca: 'Rosselló' }),
    acte({ titol: 'avui + 6', data_inici: '2026-06-07', data_fi: '2026-06-07', comarca: 'Conflent' }),
    acte({ titol: 'avui + 7', data_inici: '2026-06-08', data_fi: '2026-06-08', comarca: 'Cerdanya' })
  ];
  assert.deepEqual(titols(tria(llista)), ['avui', 'avui + 6', 'diumenge']);
});


// --- Nivells -----------------------------------------------------------------

test('categories: categoria preferida per ordre de la llista; la resta no hi entra', function () {
  var llista = [
    acte({ titol: 'exposició', categoria: 'Exposició', data_inici: '2026-06-01', data_fi: '2026-06-01', comarca: 'Capcir' }),
    acte({ titol: 'música', categoria: 'Música', data_inici: '2026-06-02', data_fi: '2026-06-02', comarca: 'Vallespir' }),
    acte({ titol: 'patrimoni', categoria: 'Patrimoni i tradicions', data_inici: '2026-06-06', data_fi: '2026-06-06', comarca: 'Rosselló' }),
    acte({ titol: 'conferència', categoria: 'Conferència', data_inici: '2026-06-03', data_fi: '2026-06-03', comarca: 'Conflent' })
  ];
  assert.deepEqual(titols(tria(llista)), ['patrimoni', 'música', 'conferència']);
  assert.deepEqual(llista.map(seleccio.nivellDe), [5, 4, 4, 4]);
});

test('la resta, mai: una plaça que els altres nivells no omplen queda buida', function () {
  var llista = [
    acte({ titol: 'música', categoria: 'Música', comarca: 'Vallespir' }),
    acte({ titol: 'teatre', categoria: 'Teatre', comarca: 'Rosselló' }),
    acte({ titol: 'ball', categoria: 'Dansa i ball', comarca: 'Conflent' }),
    acte({ titol: 'taller', categoria: 'Taller', comarca: 'Capcir' }),
    acte({ titol: 'sense categoria', categoria: '', comarca: 'Cerdanya' })
  ];
  assert.deepEqual(titols(tria(llista)).sort(), ['ball', 'música', 'teatre']);
  // dos de categoria preferida i dos de la resta: menys de 3, res
  assert.deepEqual(tria(llista.slice(1)), []);
});

test('a igualtat de nivell i categoria, el més proper en data (i després hora i títol)', function () {
  var llista = [
    acte({ titol: 'C', categoria: 'Música', data_inici: '2026-06-05', data_fi: '2026-06-05', comarca: 'Rosselló' }),
    acte({ titol: 'B', categoria: 'Música', data_inici: '2026-06-02', data_fi: '2026-06-02', hora: '21:00', comarca: 'Conflent' }),
    acte({ titol: 'A', categoria: 'Música', data_inici: '2026-06-02', data_fi: '2026-06-02', hora: '18:00', comarca: 'Vallespir' })
  ];
  assert.deepEqual(titols(tria(llista)), ['A', 'B', 'C']);
});

test('organitzacions: una organització preferida passa al davant, de qualsevol categoria', function () {
  var llista = [
    acte({ titol: 'patrimoni', categoria: 'Patrimoni i tradicions', comarca: 'Rosselló', data_inici: '2026-06-02', data_fi: '2026-06-02' }),
    acte({ titol: 'òmnium', categoria: 'Taller', comarca: 'Vallespir', data_inici: '2026-06-06', data_fi: '2026-06-06',
      associacio: 'Òmnium Catalunya Nord' }),
    acte({ titol: 'música', categoria: 'Música', comarca: 'Conflent' })
  ];
  assert.deepEqual(titols(tria(llista)), ['òmnium', 'patrimoni', 'música']);
  assert.equal(seleccio.nivellDe(llista[1]), 2);
});

test('nivells: destacat, organització, enviat per una entitat, categoria', function () {
  var llista = [
    acte({ titol: 'patrimoni', categoria: 'Patrimoni i tradicions', comarca: 'Rosselló', data_inici: '2026-06-01', data_fi: '2026-06-01' }),
    acte({ titol: 'enviat', categoria: 'Taller', comarca: 'Conflent', origen: 'entitat' }),
    acte({ titol: 'aire nou', categoria: 'Taller', comarca: 'Capcir', associacio: 'Aire Nou de Baó', origen: 'entitat' }),
    acte({ titol: 'destacat', categoria: 'Cinema', comarca: 'Vallespir', destacat: 'si', data_inici: '2026-06-07', data_fi: '2026-06-07' })
  ];
  assert.deepEqual(titols(tria(llista)), ['destacat', 'aire nou', 'enviat', 'patrimoni']);
  // una marca amb un valor inesperat no val res
  assert.equal(seleccio.nivellDe(acte({ categoria: 'Taller', destacat: 'no', origen: 'adt66' })), 5);
});

test('destacats: sense sostre de comarca, però hi compten; i el cartell i la setmana manen igual', function () {
  var llista = [
    acte({ titol: 'd1', destacat: 'si', hora: '10:00' }),
    acte({ titol: 'd2', destacat: 'si', hora: '11:00' }),
    acte({ titol: 'd3', destacat: 'si', hora: '12:00' }),
    acte({ titol: 'automàtic del Vallespir' }),
    acte({ titol: 'automàtic del Conflent', comarca: 'Conflent' }),
    acte({ titol: 'sense cartell', destacat: 'si', imatge_url: '' }),
    acte({ titol: 'massa lluny', destacat: 'si', data_inici: '2026-06-08', data_fi: '2026-06-08' })
  ];
  assert.deepEqual(titols(tria(llista)), ['d1', 'd2', 'd3', 'automàtic del Conflent']);
});

test('actesPerDestacar: dues setmanes, amb cartell, de qualsevol categoria, en ordre de calendari', function () {
  var llista = [
    acte({ titol: 'avui + 13', data_inici: '2026-06-14', data_fi: '2026-06-14' }),
    acte({ titol: 'avui + 14', data_inici: '2026-06-15', data_fi: '2026-06-15' }),
    acte({ titol: 'cinema', categoria: 'Cinema' }),
    acte({ titol: 'recurrent', periodicitat: 'cada dissabte' }),
    acte({ titol: 'sense cartell', imatge_url: '' })
  ];
  assert.deepEqual(titols(seleccio.actesPerDestacar(llista, data(AVUI))), ['cinema', 'avui + 13']);
});

test('organitzacions: accents, majúscules, signes, articles i sigles', function () {
  var si = [
    'Els Angelets de la terra',
    'OMNIUM CATALUNYA-NORD',
    'Òmnium Cultural Catalunya Nord',
    'Aire Nou de Bao',
    'Aire Nou de Baó',
    'Airenou de Bao',
    'Association Casa Macia',
    'Centre Cultural Catala del Vallespir',
    'CCCV',
    'Concert organitzat pel CCCV i la Bressola',
    'Amics de La Bressola',
    'Casal del Volo',
    'APLEC - Associació per a l’Ensenyament del Català',
    'Escola de català de Ceret'
  ];
  var no = [
    '',
    'Contacter Madame X',
    'Comitè de l’Aplec de Sant Martí',
    'cccv',
    'Òmnium Cultural',
    'Les Cireres',
    'Casal'
  ];
  si.forEach(function (nom) {
    assert.equal(seleccio.esOrganitzacioPreferida(nom), true, nom);
  });
  no.forEach(function (nom) {
    assert.equal(seleccio.esOrganitzacioPreferida(nom), false, nom);
  });
  assert.deepEqual(seleccio.formesDeNom('Centre Cultural Català del Vallespir (CCCV)'),
    ['Centre Cultural Català del Vallespir', 'CCCV']);
});


// --- Repartiment, mínim i determinisme ------------------------------------------

test('sostre per comarca: mai més de 2 d’una comarca, i màxim 6', function () {
  var llista = [];
  ['Rosselló', 'Rosselló', 'Rosselló', 'Rosselló', 'Vallespir', 'Vallespir', 'Vallespir',
    'Conflent', 'Cerdanya', 'Capcir', 'Capcir'].forEach(function (comarca, i) {
    llista.push(acte({ titol: 'acte ' + i, categoria: 'Música', comarca: comarca, hora: String(10 + i) + ':00' }));
  });
  var triats = tria(llista);
  assert.equal(triats.length, 6);
  var perComarca = {};
  triats.forEach(function (e) {
    perComarca[e.comarca] = (perComarca[e.comarca] || 0) + 1;
  });
  assert.deepEqual(perComarca, { 'Rosselló': 2, 'Vallespir': 2, 'Conflent': 1, 'Cerdanya': 1 });
});

test('menys de 3 → res', function () {
  assert.deepEqual(tria([acte({ comarca: 'Vallespir' }), acte({ comarca: 'Rosselló' })]), []);
  // tres actes, però tots del Vallespir: el sostre en deixa 2, i 2 no fan selecció
  assert.deepEqual(tria([acte({ titol: 'a' }), acte({ titol: 'b' }), acte({ titol: 'c' })]), []);
  assert.deepEqual(tria([]), []);
});

test('determinisme: mateixes dades i mateix dia, mateix resultat, en qualsevol ordre', function () {
  var llista = [];
  for (var i = 0; i < 12; i++) {
    llista.push(acte({
      titol: 'acte ' + i,
      categoria: seleccio.CATEGORIES_PREFERIDES[i % 6],
      comarca: ['Rosselló', 'Vallespir', 'Conflent', 'Capcir', 'Cerdanya'][i % 5],
      data_inici: '2026-06-0' + (1 + (i % 7)),
      data_fi: '2026-06-0' + (1 + (i % 7))
    }));
  }
  var primera = titols(tria(llista));
  var girada = titols(tria(llista.slice().reverse()));
  assert.deepEqual(girada, primera);
  assert.deepEqual(titols(tria(llista)), primera);
});


// --- El pintat, a la pàgina ------------------------------------------------------

// Sis actes de comarques diferents per a la setmana de l'1 de juny.
var ACTES_PAGINA = [
  acte({ titol: 'Ball al Vallespir', categoria: 'Dansa i ball', comarca: 'Vallespir', municipi: 'Ceret', data_inici: '2026-06-02', data_fi: '2026-06-02' }),
  acte({ titol: 'Patrimoni al Rosselló', categoria: 'Patrimoni i tradicions', comarca: 'Rosselló', municipi: 'Elna', data_inici: '2026-06-04', data_fi: '2026-06-04' }),
  acte({ titol: 'Música al Conflent', categoria: 'Música', comarca: 'Conflent', municipi: 'Prada', data_inici: '2026-06-03', data_fi: '2026-06-03' }),
  acte({ titol: 'Exposició sense cartell', categoria: 'Exposició', comarca: 'Capcir', imatge_url: '', data_inici: '2026-06-03', data_fi: '2026-06-03' })
];

test('pintat: es mostra sense filtres, amb una targeta per acte triat', async function () {
  var p = await pagina.carregaWebPublic({ avui: AVUI, dades: ACTES_PAGINA });
  assert.equal(p.element('seleccio-setmana').hidden, false);
  var targetes = pagina.cerca(p, 'llista-seleccio', 'a', 'targeta-seleccio');
  // la tria surt per preferència, però es pinta en ordre de calendari
  assert.deepEqual(titols(tria(ACTES_PAGINA)), ['Patrimoni al Rosselló', 'Ball al Vallespir', 'Música al Conflent']);
  assert.deepEqual(targetes.map(function (t) { return t.href; }), [ACTES_PAGINA[0], ACTES_PAGINA[2], ACTES_PAGINA[1]].map(function (e) {
    return '?acte=' + encodeURIComponent(p.ctx.clauDActe(e));
  }));
  assert.equal(targetes[2].textContent, '4 Juny, Dijous4 Juin, JeudiPatrimoni al RossellóElna');
});

test('pintat: amb qualsevol filtre actiu, la selecció s’amaga; sense, torna', async function () {
  var p = await pagina.carregaWebPublic({ avui: AVUI, dades: ACTES_PAGINA, cerca: '?comarca=Vallespir' });
  assert.equal(p.element('seleccio-setmana').hidden, true);
  pagina.triaComarca(p, '');
  assert.equal(p.element('seleccio-setmana').hidden, false);
  pagina.triaDates(p, '2026-06-02', '');
  assert.equal(p.element('seleccio-setmana').hidden, true);
});

test('pintat: tocar una targeta desplega l’acte a la llista', async function () {
  var p = await pagina.carregaWebPublic({ avui: AVUI, dades: ACTES_PAGINA });
  var targeta = pagina.cerca(p, 'llista-seleccio', 'a', 'targeta-seleccio')[0];
  targeta.dispara('click');
  var seccio = p.element('llista-esdeveniments').fills.filter(function (s) {
    return s.id === 'd-2026-06-02';
  })[0];
  var cos = seccio.querySelectorAll('.cos-esdeveniment')[0];
  assert.equal(cos.classList.contains('obert'), true);
  assert.equal(cos.desplacat, 1, 'porta a l’acte, no al dia');
  targeta.dispara('click');
  assert.equal(cos.classList.contains('obert'), true, 'un segon toc no el plega');
});

test('pintat: amb menys de 3 candidats no es mostra', async function () {
  var p = await pagina.carregaWebPublic({ avui: AVUI, dades: ACTES_PAGINA.slice(0, 2) });
  assert.equal(p.element('seleccio-setmana').hidden, true);
});

test('pintat: amb dos actes del mateix títol i dia, només se’n desplega el que s’ha tocat', async function () {
  var rifes = ['Ceret', 'Prada'].map(function (municipi) {
    return acte({ titol: 'Rifa de Nadal', municipi: municipi, comarca: municipi === 'Ceret' ? 'Vallespir' : 'Conflent',
      categoria: 'Patrimoni i tradicions', data_inici: '2026-06-02', data_fi: '2026-06-02' });
  });
  var p = await pagina.carregaWebPublic({ avui: AVUI, dades: rifes.concat(ACTES_PAGINA) });
  var targeta = pagina.cerca(p, 'llista-seleccio', 'a', 'targeta-seleccio').filter(function (una) {
    return una.textContent.indexOf('Prada') !== -1 && una.textContent.indexOf('Rifa') !== -1;
  })[0];
  targeta.dispara('click');

  var oberts = p.element('d-2026-06-02').querySelectorAll('.cos-esdeveniment').filter(function (cos) {
    return cos.classList.contains('obert');
  });
  assert.equal(oberts.length, 1);
  assert.match(oberts[0].textContent, /Prada/);
});
