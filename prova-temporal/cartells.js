// One-off test: Claude Haiku reads the 153 published pictures, without seeing what the
// agenda says. Runs only in GitHub Actions on a branch (the API key lives there).
// Writes nothing to the repository. Results leave encrypted: CLAU_PUBLICA is an RSA
// public key made for the run, and only the thread that holds the private key reads them.
// Usage: node llegeix-cartells.js <images.json>   images = [{n, url}]
var crypto = require('crypto');
var fs = require('fs');
var claude = require('../eines/crides-claude.js');

var PROMPT = [
  'Look at this picture from a cultural agenda in Northern Catalonia (France). Report only what is printed in it. Never guess: an empty string is a good answer.',
  '- es_cartell: "si" if it is a poster or flyer for a particular event or programme; "no" if it is a stock photo, a logo, a film poster or a generic drawing.',
  '- titol: the event title as printed.',
  '- data_inici, data_fi: YYYY-MM-DD if day and month are printed; if the year is not printed use 2026 for August to December and 2027 for January to July. Same value in both for a one-day event.',
  '- any_escrit: the year only if it is printed, otherwise empty.',
  '- dia_setmana: the weekday as printed for the first date, otherwise empty.',
  '- hora: start time HH:MM.',
  '- lloc: name of the venue as printed, without the town.',
  '- organitzador: the association, club, committee, town hall or venue that organises it, as printed or by its logo. Not performers, not sponsors, never a private person.',
  '- limit_inscripcio: last day to book, YYYY-MM-DD, if printed.',
  'Do not report phone numbers, e-mail addresses or names of private persons.'
].join('\n');
var CLAUS = ['es_cartell', 'titol', 'data_inici', 'data_fi', 'any_escrit', 'dia_setmana', 'hora', 'lloc', 'organitzador', 'limit_inscripcio'];
var propietats = {};
CLAUS.forEach(function (c) { propietats[c] = { type: 'string' }; });
var ESQUEMA = { type: 'object', properties: propietats, required: CLAUS, additionalProperties: false };

function xifra(text) {
  var clau = crypto.randomBytes(32), iv = crypto.randomBytes(12);
  var c = crypto.createCipheriv('aes-256-gcm', clau, iv);
  var cos = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  var k = crypto.publicEncrypt(process.env.CLAU_PUBLICA, clau);
  return [k, iv, c.getAuthTag(), cos].map(function (b) { return b.toString('base64'); }).join('.');
}

async function principal() {
  var imatges = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
  var tokens = claude.nouComptador(), sortida = [], fallades = 0;
  var tanda = claude.obreTanda({ pressupost: 170, pausaMs: 1500, tempsMs: 40 * 60000 });
  for (var i = 0; i < imatges.length && tanda.prou() === ''; i++) {
    var im = imatges[i];
    try {
      var r = await tanda.crida(function () {
        return claude.demanaAClaude({ clau: process.env.ANTHROPIC_API_KEY, model: 'claude-haiku-5-5', esquema: ESQUEMA, tokens: tokens,
          contingut: [{ type: 'image', source: { type: 'url', url: im.url } }, { type: 'text', text: PROMPT }] });
      });
      sortida.push(Object.assign({ n: im.n }, r));
    } catch (e) { fallades++; sortida.push({ n: im.n, error: String(e.message).slice(0, 200) }); }
  }
  console.log('read ' + sortida.length + ', failed ' + fallades + ', stop «' + tanda.prou() + '» · ' + claude.descriuTokens(tokens));
  (xifra(JSON.stringify(sortida)).match(/.{1,3000}/g)).forEach(function (t) { console.log('RESULT ' + t); });
}
principal().catch(function (e) { console.error(e.message); process.exit(1); });
