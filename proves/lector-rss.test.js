// ---------------------------------------------------------------------------
// PROVES DEL LECTOR DELS CANALS RSS DE LES ENTITATS (D-20)
//
// `eines/fonts-entitats.js` provat sense xarxa: el canal és un tros del d'Aire
// Nou de Baó baixat el 10 de desembre de 2026 (`proves/dades/canal-aire-nou.xml`,
// sense les adreces de correu dels autors), Claude és fals i respon el que
// cada prova li diu, i l'escriptura és una funció que apunta el que rep.
//
// El nom del fitxer no porta el de cap mòdul d'`eines/` (§2 de CLAUDE.md).
//
// Ús: node --test proves/lector-rss.test.js
// ---------------------------------------------------------------------------

var test = require('node:test');
var assert = require('node:assert/strict');
var fs = require('fs');
var path = require('path');
var lector = require('../eines/fonts-entitats.js');


// --- Les dades --------------------------------------------------------------

var CANAL = fs.readFileSync(path.join(__dirname, 'dades', 'canal-aire-nou.xml'), 'utf8');
var AVUI = '2026-12-10';
var FONT = { associacio: 'Aire Nou de Baó', url: 'https://canal.exemple/rss' };
var LINK_RIFLA = 'https://www.airenou.cat/?view=article&id=1397:rifla-a-favor-de-la-veu-de-catalunya-nord&catid=25';
var LINK_DIADES = 'https://www.airenou.cat/?view=article&id=1389:diades-2026&catid=25';

// Un acte tal com el torna el model: les disset claus, totes cadenes.
function acteDeProva(titol, dataInici, hora) {
  return {
    id: 'no-se-n-ha-de-refiar', titol: titol, data_inici: dataInici, data_fi: '',
    hora: hora, lloc: 'Sala de Festes de la Vilbau', municipi: 'Baó', comarca: 'Rosselló',
    categoria: 'Vida associativa', descripcio_ca: 'Text català.', descripcio_fr: 'Texte français.',
    associacio: '', imatge_url: '', font_url: '', estat: '', data_entrada: '', periodicitat: ''
  };
}

// Una passada amb el canal de prova, Claude fals i l'escriptura apuntada.
// Torna { informe, crides, escrites }.
async function passada(opcions) {
  var crides = [];
  var escrites = [];
  var donades = {
    avui: AVUI,
    enSec: opcions.enSec === true,
    pausaMs: 0,
    fonts: [FONT],
    pendents: opcions.pendents || [],
    baixa: function () { return Promise.resolve(opcions.canal || CANAL); },
    escriu: function (files) { escrites.push(files); return Promise.resolve(); }
  };
  if (opcions.sensClaude !== true) {
    donades.cridaClaude = function (article) {
      crides.push(article.link);
      return Promise.resolve(opcions.resposta);
    };
  }
  if (typeof opcions.avui === 'string') {
    donades.avui = opcions.avui;
  }
  var informe = await lector.llegeixFonts(donades);
  return { informe: informe, crides: crides, escrites: escrites };
}

// Una fila de la cua, d'un estat, amb aquesta adreça de font.
function filaDeLaCua(estat, fontUrl) {
  return { id: '', titol: 'Una fila', estat: estat, font_url: fontUrl, nota_curador: '' };
}


// --- L'anàlisi del canal ----------------------------------------------------

test('llegeix els tres item del tros real, amb el link desfet i el dia de pubDate', function () {
  var articles = lector.llegeixArticles(CANAL);
  assert.equal(articles.length, 3);
  assert.equal(articles[0].titol, 'Rifla a favor de la Veu de Catalunya Nord');
  assert.equal(articles[0].link, LINK_RIFLA);
  assert.equal(articles[0].link.indexOf('&amp;'), -1);
  assert.equal(articles[0].data, '2026-11-24');
  assert.equal(articles[1].data, '2026-10-24');
  assert.ok(articles[0].html.indexOf('<img') !== -1);
});

test('un item sense link es llença i un sense pubDate porta data buida', function () {
  var xml = '<rss><channel><item><title>Sense enllaç</title></item>' +
    '<item><title>A &amp; B</title><link>https://x.exemple/a?b=1&amp;c=2</link></item></channel></rss>';
  var articles = lector.llegeixArticles(xml);
  assert.equal(articles.length, 1);
  assert.equal(articles[0].titol, 'A & B');
  assert.equal(articles[0].link, 'https://x.exemple/a?b=1&c=2');
  assert.equal(articles[0].data, '');
});

test('les imatges: la barra doble fora, les relatives resoltes, cap repetida ni de cap altre esquema', function () {
  var html = '<img src="https://www.airenou.cat//images/a.jpg">' +
    '<img alt="" src="/images/b.jpg">' +
    '<img src="https://www.airenou.cat/images/a.jpg">' +
    '<img src="data:image/png;base64,AAAA">';
  var imatges = lector.imatgesDeLArticle(html, LINK_RIFLA);
  assert.deepEqual(imatges, [
    'https://www.airenou.cat/images/a.jpg',
    'https://www.airenou.cat/images/b.jpg'
  ]);
});

test('el text sense etiquetes, amb les entitats desfetes', function () {
  var text = lector.textDeLArticle('<p>Hola&nbsp;i&nbsp;adéu</p><ul><li>u</li><li>dos &amp; tres</li></ul>');
  assert.equal(text, 'Hola i adéu\n\n- u\n\n- dos & tres');
});

test('el missatge a Claude: les imatges per URL davant i el prompt mestre amb el text de l\'article', function () {
  var article = lector.llegeixArticles(CANAL)[0];
  var contingut = lector.contingutPerAClaude(article, AVUI);
  assert.equal(contingut.length, 3);
  assert.deepEqual(contingut[0], { type: 'image', source: { type: 'url', url: 'https://www.airenou.cat/images/2026/rifla/rifla-1.jpg' } });
  assert.equal(contingut[1].source.url, 'https://www.airenou.cat/images/2026/rifla/Cartell-rifla-2026.jpeg');
  var text = contingut[2].text;
  assert.ok(text.indexOf('Avui és: 2026-12-10') !== -1);
  assert.ok(text.indexOf('{{') === -1);
  assert.ok(text.indexOf('2, les imatges que van abans d\'aquest text') !== -1);
  assert.ok(text.indexOf('CORREU:\nAssumpte: Rifla a favor de la Veu de Catalunya Nord\n\nRiflem') !== -1);
});

test('l\'esquema demana les disset claus públiques, sense nota_curador', function () {
  var acte = lector.esquemaExtraccio().properties.esdeveniments.items.properties.acte;
  assert.equal(acte.required.length, 17);
  assert.equal(acte.required.indexOf('nota_curador'), -1);
  assert.equal(acte.required[0], 'id');
  assert.equal(acte.required[16], 'periodicitat');
});


// --- Quins articles ---------------------------------------------------------

test('la finestra de 45 dies: el 10 de desembre només hi entra la rifla', async function () {
  var r = await passada({ resposta: { esdeveniments: [] } });
  assert.deepEqual(r.crides, [LINK_RIFLA]);
  assert.equal(r.informe.canals[0].articles, 3);
  assert.equal(r.informe.canals[0].dinsFinestra, 1);
});

test('el 30 de novembre hi entren la rifla i les diades', async function () {
  var r = await passada({ resposta: { esdeveniments: [] }, avui: '2026-11-30' });
  assert.deepEqual(r.crides, [LINK_RIFLA, LINK_DIADES]);
});

test('el sostre de 5 articles per canal, els més nous primer', function () {
  var articles = [];
  for (var i = 1; i <= 7; i++) {
    articles.push({ titol: 'A' + i, link: 'https://x.exemple/' + i, data: '2026-12-0' + i, html: '' });
  }
  var tria = lector.triaArticles(articles, {}, AVUI);
  assert.equal(tria.triats.length, 5);
  assert.equal(tria.triats[0].titol, 'A7');
  assert.equal(tria.triats[4].titol, 'A3');
  assert.equal(tria.ajornats, 2);
});

test('la memòria per font_url: una fila rebutjada o publicada fa l\'article conegut', async function () {
  var estats = ['rebutjat', 'publicat', 'pendent', 'estrany'];
  for (var i = 0; i < estats.length; i++) {
    var r = await passada({
      resposta: { esdeveniments: [] },
      pendents: [filaDeLaCua(estats[i], LINK_RIFLA)]
    });
    assert.deepEqual(r.crides, [], 'estat ' + estats[i]);
    assert.equal(r.informe.canals[0].coneguts, 1);
  }
});

test('una adreça que no és la mateixa no fa de memòria', async function () {
  var r = await passada({
    resposta: { esdeveniments: [] },
    pendents: [filaDeLaCua('rebutjat', LINK_RIFLA.replace('&catid=25', '&amp;catid=25'))]
  });
  assert.deepEqual(r.crides, [LINK_RIFLA]);
});


// --- Les files --------------------------------------------------------------

test('Claude amb 0 actes: una fila buida amb l\'adreça i l\'avís', async function () {
  var r = await passada({ resposta: { esdeveniments: [] } });
  assert.equal(r.escrites.length, 1);
  var fila = r.escrites[0][0];
  assert.equal(r.escrites[0].length, 1);
  assert.equal(fila.font_url, LINK_RIFLA);
  assert.equal(fila.titol, '');
  assert.equal(fila.estat, 'pendent');
  assert.equal(fila.associacio, 'Aire Nou de Baó');
  assert.ok(fila.nota_curador.indexOf('El model no hi ha trobat cap acte') === 0);
  assert.equal(Object.keys(fila).length, 18);
});

test('Claude amb 1 acte: la fila sencera, amb el cartell, l\'id del sistema i l\'associació del canal', async function () {
  var r = await passada({ resposta: { esdeveniments: [
    { cartell: '2', acte: acteDeProva('Rifla de Sant Esteve', '2026-12-26', '20:30') }
  ] } });
  var fila = r.escrites[0][0];
  assert.equal(r.escrites[0].length, 1);
  assert.equal(fila.id, '2026-12-26-rifla-de-sant');
  assert.equal(fila.data_inici, '2026-12-26');
  assert.equal(fila.data_fi, '2026-12-26');
  assert.equal(fila.hora, '20:30');
  assert.equal(fila.municipi, 'Baó');
  assert.equal(fila.imatge_url, 'https://www.airenou.cat/images/2026/rifla/Cartell-rifla-2026.jpeg');
  assert.equal(fila.font_url, LINK_RIFLA);
  assert.equal(fila.associacio, 'Aire Nou de Baó');
  assert.equal(fila.estat, 'pendent');
  assert.deepEqual(Object.keys(fila), require('../eines/fila-segura.js').CAMPS);
  assert.ok(fila.nota_curador.indexOf('imatge 2') !== -1);
  assert.ok(fila.nota_curador.indexOf('Llegit per un model del web d') !== -1);
});

test('una comarca buida es treu del municipi; una de plena no es toca', async function () {
  var sensComarca = acteDeProva('Rifla', '2026-12-26', '20:30');
  sensComarca.comarca = '';
  sensComarca.municipi = 'Bao';
  var ambComarca = acteDeProva('Concert', '2026-12-27', '18:00');
  ambComarca.comarca = 'Vallespir';
  ambComarca.municipi = 'Poble inventat';
  var r = await passada({ resposta: { esdeveniments: [
    { cartell: '', acte: sensComarca }, { cartell: '', acte: ambComarca }
  ] } });
  assert.equal(r.escrites[0][0].comarca, 'Rosselló');
  assert.equal(r.escrites[0][1].comarca, 'Vallespir');
});

test('Claude amb 2 actes: dues files amb la mateixa adreça', async function () {
  var r = await passada({ resposta: { esdeveniments: [
    { cartell: '1', acte: acteDeProva('Rifla', '2026-12-26', '20:30') },
    { cartell: '', acte: acteDeProva('Assaig obert', '2027-01-08', '19:00') }
  ] } });
  assert.equal(r.escrites[0].length, 2);
  assert.equal(r.escrites[0][0].font_url, LINK_RIFLA);
  assert.equal(r.escrites[0][1].font_url, LINK_RIFLA);
  assert.equal(r.escrites[0][1].imatge_url, '');
});

test('un acte que ja ha passat no s\'encua', async function () {
  var r = await passada({ resposta: { esdeveniments: [
    { cartell: '1', acte: acteDeProva('Ja ha passat', '2026-12-01', '') },
    { cartell: '2', acte: acteDeProva('Rifla', '2026-12-26', '20:30') }
  ] } });
  assert.equal(r.escrites[0].length, 1);
  assert.equal(r.escrites[0][0].titol, 'Rifla');
  assert.ok(r.informe.articles[0].motiu.indexOf('1 ja havien passat') !== -1);
});

test('tots els actes passats: cap fila i res a escriure', async function () {
  var r = await passada({ resposta: { esdeveniments: [
    { cartell: '1', acte: acteDeProva('Ja ha passat', '2026-12-01', '') }
  ] } });
  assert.equal(r.escrites.length, 0);
  assert.equal(r.informe.noves.length, 0);
});

test('en sec ho fa tot i no escriu res', async function () {
  var r = await passada({ enSec: true, resposta: { esdeveniments: [
    { cartell: '2', acte: acteDeProva('Rifla', '2026-12-26', '20:30') }
  ] } });
  assert.equal(r.crides.length, 1);
  assert.equal(r.informe.noves.length, 1);
  assert.equal(r.escrites.length, 0);
  assert.equal(r.informe.escrit, false);
});


// --- Quan surt en vermell ---------------------------------------------------

test('sense clau i amb articles a llegir: res a la cua, i en vermell', async function () {
  var r = await passada({ sensClaude: true });
  assert.equal(r.escrites.length, 0);
  assert.equal(r.informe.aLlegir, 1);
  assert.equal(lector.passadaEnVermell(r.informe), true);
});

test('una resposta sense la llista: la crida falla, res a la cua, i en vermell', async function () {
  var r = await passada({ resposta: { altra: 1 } });
  assert.equal(r.escrites.length, 0);
  assert.ok(r.informe.articles[0].motiu.indexOf('crida fallida') === 0);
  assert.equal(lector.passadaEnVermell(r.informe), true);
});

test('un article que el model no pot llegir deixa una fila de memòria; una fallada d’una estona, no', async function () {
  async function passadaQueFalla(definitiu) {
    var escrites = [];
    var informe = await lector.llegeixFonts({
      avui: AVUI, pausaMs: 0, fonts: [FONT], pendents: [],
      baixa: function () { return Promise.resolve(CANAL); },
      cridaClaude: function () {
        var error = new Error('Claude ha respost amb codi 400. imatge');
        error.definitiu = definitiu;
        return Promise.reject(error);
      },
      escriu: function (files) { escrites = files; return Promise.resolve(); }
    });
    return { informe: informe, escrites: escrites };
  }

  var dolent = await passadaQueFalla(true);
  assert.equal(dolent.escrites.length, 1);
  assert.equal(dolent.escrites[0].titol, '');
  assert.notEqual(dolent.escrites[0].font_url, '');
  assert.match(dolent.escrites[0].nota_curador, /El model no ha pogut llegir l'article/);
  assert.equal(lector.passadaEnVermell(dolent.informe), true);

  var passatger = await passadaQueFalla(undefined);
  assert.equal(passatger.escrites.length, 0);
});

test('cap article nou: en verd i sense crida', async function () {
  var r = await passada({ resposta: { esdeveniments: [] }, pendents: [filaDeLaCua('rebutjat', LINK_RIFLA)] });
  assert.equal(r.crides.length, 0);
  assert.equal(lector.passadaEnVermell(r.informe), false);
});

test('un canal sense cap article: en vermell, perquè el web ha canviat', async function () {
  var r = await passada({ canal: '<html><body>Pàgina no trobada</body></html>', resposta: { esdeveniments: [] } });
  assert.equal(r.crides.length, 0);
  assert.match(r.informe.canals[0].error, /no porta cap article/);
  assert.equal(lector.passadaEnVermell(r.informe), true);
});

test('un canal que no es pot llegir: en vermell, sense aturar la passada', async function () {
  var informe = await lector.llegeixFonts({
    avui: AVUI, pausaMs: 0, pendents: [], fonts: [FONT],
    baixa: function () { return Promise.reject(new Error('codi 500')); },
    cridaClaude: function () { return Promise.resolve({ esdeveniments: [] }); },
    escriu: function () { return Promise.resolve(); }
  });
  assert.equal(informe.canals[0].error, 'codi 500');
  assert.equal(lector.passadaEnVermell(informe), true);
});
