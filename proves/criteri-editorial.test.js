// ---------------------------------------------------------------------------
// PROVES DEL CRITERI EDITORIAL AUTOMÀTIC — LES EXCLUSIONS DE L'ADT66
//
// Cada entrada d'EXCLUSIONS_EDITORIALS (eines/exclusions-editorials.js) té
// almenys un cas que cau i un contraexemple que passa. Els contraexemples són
// els que Miquel va donar l'11 de desembre de 2026 (Vall'respir, la masterclass
// Ableton, els mercats en un domini) o actes que ja havia publicat.
//
// Les ofertes són sintètiques i porten només els camps crus que les regles
// miren (SyndicObjectName, DETAILDESCRIPTIF, DETAILADRESSE, DETAILSITEWEB,
// Commune), escrits com al flux.
//
// Ús: node --test proves/criteri-editorial.test.js
// ---------------------------------------------------------------------------
var test = require('node:test');
var assert = require('node:assert');
var criteri = require('../eines/exclusions-editorials.js');


// --- Peces ------------------------------------------------------------------

// El nom de l'entrada que exclou una oferta, o '' si passa.
function exclusioDe(oferta) {
  var entrada = criteri.trobaExclusio(oferta);
  if (entrada === null) {
    return '';
  }
  return entrada.nom;
}

// Una oferta sintètica amb els camps que miren les regles.
function oferta(titol, descripcio, commune, adreca, web) {
  return {
    SyndicObjectName: titol,
    DETAILDESCRIPTIF: descripcio || '',
    Commune: commune || '',
    DETAILADRESSE: adreca || '',
    DETAILSITEWEB: web || ''
  };
}


// --- Tast comercial, eixamplat ----------------------------------------------

test('Tast: l\'aperitiu vinyater del Mas Gregori cau', function () {
  var o = oferta('APÉRITIF VIGNERON AU DOMAINE MAS GREGORI',
    'Un moment pour partager et mieux connaître le domaine et ses vins.', 'Sorède');
  assert.strictEqual(exclusioDe(o), 'Tast comercial');
});

test('Tast: les Instants vignerons cauen', function () {
  var o = oferta('INSTANTS VIGNERONS : SPÉCIAL FÊTES - CHAMPAGNES ET SPIRITUEUX',
    'Soirée consacrée aux plaisirs de la dégustation.', 'Port-Vendres', '19, rue Jules Pams');
  assert.strictEqual(exclusioDe(o), 'Tast comercial');
});

test('Tast: un mercat de Nadal en un domini passa (el decideix el curador)', function () {
  var o = oferta('MARCHÉ DE NOËL DE CALCE',
    'Exposants, dégustation des vins du domaine et animations.', 'Calce');
  assert.strictEqual(exclusioDe(o), '');
});

test('Tast: el petit marché des créatrices passa', function () {
  var o = oferta('LE PETIT MARCHÉ DES CRÉATRICES',
    'Au caveau du domaine, créatrices locales et dégustation.', 'Maury');
  assert.strictEqual(exclusioDe(o), '');
});


// --- Guia de muntanya de pagament -------------------------------------------

test('Guia: la ruta pel canal de Bohère cau', function () {
  var o = oferta('RANDO ACCOMPAGNÉE : LE CANAL DE BOHÈRE',
    'Claire, accompagnatrice en montagne, guide cet itinéraire à travers des sentiers choisis.', 'Clara-Villerach');
  assert.strictEqual(exclusioDe(o), 'Guia de muntanya de pagament');
});

test('Guia: l\'excursió de Vall\'respir als Banys passa', function () {
  var o = oferta('RANDONNÉE ACCOMPAGNÉE SENTIER BOTANIQUE',
    'L\'association Vall\'respir organise une randonnée accompagnée au départ de la place de la Sardane.', 'Amélie-les-Bains-Palalda');
  assert.strictEqual(exclusioDe(o), '');
});

test('Guia: una sortida d\'un parc natural amb acompanyant de muntanya passa', function () {
  var o = oferta('DÉCOUVERTE DE LA RÉSERVE',
    'Sortie proposée par la réserve naturelle, encadrée par un accompagnateur en montagne.', 'Py');
  assert.strictEqual(exclusioDe(o), '');
});


// --- Escape game ------------------------------------------------------------

test('Escape game: l\'escape game de les Caves Byrrh cau', function () {
  var o = oferta('CAVES BYRRH - ESCAPE GAME', 'Jeu d\'évasion dans les caves.', 'Thuir');
  assert.strictEqual(exclusioDe(o), 'Escape game');
});

test('Escape game: un programa de mercat de Nadal que en porta un passa', function () {
  var o = oferta('MARCHÉ DE NOËL SO NADAL : ESCAPE GAME, ATELIER, FLASH MOB',
    'Escape game à la médiathèque et atelier créatif.', 'Le Soler');
  assert.strictEqual(exclusioDe(o), '');
});


// --- Concurs de bellesa -----------------------------------------------------

test('Concurs de bellesa: el Gala Miss Excellence Roussillon cau', function () {
  var o = oferta('GALA MISS EXCELLENCE ROUSSILLON 2026',
    'Le gala permet de découvrir qui sera la nouvelle ambassadrice de la région.', 'Canet-en-Roussillon');
  assert.strictEqual(exclusioDe(o), 'Concurs de bellesa');
});

test('Concurs de bellesa: una pel·lícula «Little Miss Sunshine» passa', function () {
  var o = oferta('CINÉ : LITTLE MISS SUNSHINE',
    'Projection du film de Jonathan Dayton et Valerie Faris.', 'Prades');
  assert.strictEqual(exclusioDe(o), '');
});


// --- Le Noël de Perlimpinpin ------------------------------------------------

test('Perlimpinpin: un espectacle de la sèrie cau', function () {
  var o = oferta('LE NOËL DE PERLIMPINPIN : HO, HO', 'Comédie musicale de Noël.', 'Perpignan', 'LOGE DE MER Place de la Loge');
  assert.strictEqual(exclusioDe(o), 'Le Noël de Perlimpinpin');
});

test('Perlimpinpin: un altre acte a la Loge de Mer passa', function () {
  var o = oferta('FÊTE DU TIÓ DE NADAL', 'Le Tió de Nadal arrive à la Loge de Mer.', 'Perpignan', 'LOGE DE MER Place de la Loge');
  assert.strictEqual(exclusioDe(o), '');
});


// --- Gira comercial al Palais des Congrès -----------------------------------

test('Palais des Congrès: un Candlelight cau', function () {
  var o = oferta('CANDLELIGHT : HOMMAGE À JEAN-JACQUES GOLDMAN', 'Concert à la bougie.', 'Perpignan',
    'PALAIS DES CONGRÈS1 Place Armand Lanoux', 'https://www.congres-perpignan.com/events/candlelight');
  assert.strictEqual(exclusioDe(o), 'Gira comercial al Palais des Congrès');
});

test('Palais des Congrès: Disney Symphonique cau', function () {
  var o = oferta('DISNEY SYMPHONIQUE - BOITACLOUS', 'Orchestre et chœurs.', 'Perpignan', 'Palais des Congrès');
  assert.strictEqual(exclusioDe(o), 'Gira comercial al Palais des Congrès');
});

test('Palais des Congrès: el ballet Casse-Noisette passa', function () {
  var o = oferta('CASSE-NOISETTE - PALAIS DES CONGRÈS', 'Ballet en deux actes.', 'Perpignan',
    'PALAIS DES CONGRÈS1 Place Armand Lanoux', 'https://www.congres-perpignan.com/');
  assert.strictEqual(exclusioDe(o), '');
});

test('Palais des Congrès: la masterclass Ableton a El Médiator passa', function () {
  var o = oferta('MASTERCLASS ABLETON LIVE', 'Rencontre mensuelle consacrée à la création musicale numérique.', 'Perpignan',
    'ELMEDIATOR Avenue Maréchal Leclerc', 'https://www.theatredelarchipel.org/');
  assert.strictEqual(exclusioDe(o), '');
});

test('Palais des Congrès: un Candlelight fora de Perpinyà passa', function () {
  var o = oferta('CANDLELIGHT : VIVALDI', 'Concert à la bougie.', 'Céret', 'Église');
  assert.strictEqual(exclusioDe(o), '');
});


// --- Sessions del Dojo dels Banys (22 de desembre de 2026) -----------------

test('Dojo: una sessió a la sala del Dojo dels Banys cau', function () {
  var o = oferta('SÉANCE DE YOGA SUR CHAISE', 'Séance de yoga.', 'AMELIE-LES-BAINS-PALALDA', '');
  o.COMMUNLIEU = 'Salle du Dojo (à côté du gymnase)';
  assert.strictEqual(exclusioDe(o), 'Sessions del Dojo dels Banys');
});

test('Dojo: un altre acte dels Banys passa', function () {
  var o = oferta('CONCERT DE NOËL', 'Concert de la chorale.', 'AMELIE-LES-BAINS-PALALDA', 'Église Saint-Quentin');
  assert.strictEqual(exclusioDe(o), '');
});

test('Dojo: un dojo d\'un altre poble passa', function () {
  var o = oferta('COURS DE JUDO', 'Cours de judo.', 'CERET', 'Dojo municipal');
  assert.strictEqual(exclusioDe(o), '');
});
