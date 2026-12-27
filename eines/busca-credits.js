// ---------------------------------------------------------------------------
// BUSCA-CREDITS — refà `credits-cartells.json` (D-30)
//
// Diu, per a cada cartell d'`events.json` i de les files pendents, si es pot
// ensenyar i amb quin crèdit.
// Qui llegeix el resultat i què en fa: `credits-cartells.js`, a l'arrel.
//
// D'ON SURT CADA COSA:
//   events.json     els actes publicats i el seu cartell. Només es llegeix.
//   pendents.json   d'on ve cada acte. S'hi miren les files de QUALSEVOL
//                   `estat`, perquè només en compta el tag [ADT66 id: …] de
//                   `nota_curador`: una fila sense tag la va fer arribar una
//                   entitat o una persona. De les files `pendent` també se'n
//                   busca el cartell: el curador ha de saber, abans de
//                   publicar, si es pot copiar (D-31). Només es llegeix.
//   DATAtourisme    l'autor de la foto dels actes de l'ADT66, sota Licence
//                   Ouverte 2.0. El seu `identifier` és el mateix codi que el
//                   tag, i per això l'acte es troba sense comparar cap títol.
//
// QUAN UNA FOTO DE L'ADT66 TÉ CRÈDIT (creditDeLaFoto()):
//   - el fitxer de DATAtourisme és el mateix que el nostre, pel nom;
//   - porta autor, i l'autor no és cap banc d'imatges;
//   - no porta cap altra llicència, ni cap data de drets ja passada.
// Si falla res d'això, el cartell no entra al fitxer i el web no l'ensenya. Un
// acte sense cap fila a `pendents.json` tampoc no hi entra: no se'n sap l'origen.
//
// SI DATATOURISME FALLA, o si no coneix cap dels actes, no s'escriu res: el web
// continua amb el fitxer d'ahir i el run surt en vermell.
//
// Ús des del terminal (Node 18 o superior, cap dependència):
//
//   node eines/busca-credits.js            -> refà el fitxer, per l'API de GitHub
//   node eines/busca-credits.js --en-sec   -> l'escriu al terminal, i prou
//
// Secrets, com a variables d'entorn: DATATOURISME_API_KEY sempre, i
// GITHUB_TOKEN per escriure. El workflow és `.github/workflows/busca-credits.yml`.
//
// Proves: proves/foto-amb-autor.test.js.
// ---------------------------------------------------------------------------

var fs = require('fs');
var path = require('path');
var nomDeCartell = require('../cartells-retirats.js').nomDeCartell;
var canviaFitxerGitHub = require('../fitxers-github.js').canviaFitxerGitHub;
var extreuIdentificadors = require('./adt66-identificador.js').extreuIdentificadors;


// --- Constants --------------------------------------------------------------

var ARREL = path.join(__dirname, '..');
var FITXER_CREDITS = 'credits-cartells.json';
var REPOSITORI_PER_OMISSIO = 'CLMVallespir/agenda-catalogne-nord';
var BRANCA = 'main';

var ADRECA_DATATOURISME = 'https://api.datatourisme.fr/v1/entertainmentAndEvent';

// Quants codis es demanen per crida. L'API en torna 100 per pàgina com a molt, i
// l'adreça no s'ha de fer massa llarga.
var CODIS_PER_CRIDA = 50;

var TEMPS_MAXIM_MS = 60000;
var ESPERES_GITHUB_MS = [2000, 5000, 15000, 30000];

// Els bancs d'imatges venen un ús per client: el crèdit no ens en dona cap.
var PATRO_BANC_IMATGES = /stock|getty|freepik|depositphotos|123rf|dreamstime|alamy|fotolia|canva/i;


// --- D'on ve cada cartell ---------------------------------------------------

// ------------------------------------------------------------
// Els codis de l'ADT66 de cada `id` de `pendents.json`, com un objecte
// { id: [codis] }. Un `id` amb la llista buida és una fila sense tag.
// ------------------------------------------------------------
function codisPerId(pendents) {
  var perId = {};
  pendents.forEach(function (fila) {
    perId[fila.id] = (perId[fila.id] || []).concat(extreuIdentificadors(fila.nota_curador));
  });
  return perId;
}

// ------------------------------------------------------------
// Els actes dels quals es busca el cartell: els publicats i els pendents.
// ------------------------------------------------------------
function actesPerMirar(events, pendents) {
  return events.concat(pendents.filter(function (fila) {
    return fila.estat === 'pendent';
  }));
}

// ------------------------------------------------------------
// Reparteix els actes amb cartell en { entitats, adt66 }: noms de cartell de les
// entitats, i { cartell, codis } dels de l'ADT66. Els que no se sap d'on venen
// no són enlloc, i els de l'ADT66 amb el sí de qui organitza (`origen`, D-34)
// tampoc: ja surten sense el fitxer, i si el permís es retira s'amaguen de seguida.
// ------------------------------------------------------------
function reparteixCartells(actes, pendents) {
  var perId = codisPerId(pendents);
  var reparteix = { entitats: [], adt66: [] };

  actes.forEach(function (acte) {
    if (!acte.imatge_url) {
      return;
    }
    var cartell = nomDeCartell(acte.imatge_url);
    var codis = perId[acte.id];
    var esDeLADT66 = codis !== undefined && codis.length > 0;
    if (esDeLADT66 && acte.origen !== 'entitat') {
      reparteix.adt66.push({ cartell: cartell, codis: codis });
    } else if (!esDeLADT66 && (codis !== undefined || acte.origen === 'entitat')) {
      reparteix.entitats.push(cartell);
    }
  });
  return reparteix;
}


// --- La foto a DATAtourisme -------------------------------------------------

// ------------------------------------------------------------
// Un nom de fitxer per comparar-lo: minúscules, lletres i xifres, i prou.
// Cloudinary canvia alguns signes i majúscules quan copia un fitxer.
// ------------------------------------------------------------
function nomComparable(nom) {
  return nom.toLowerCase().replace(/[^a-z0-9]/g, '');
}

// ------------------------------------------------------------
// El nom del nostre cartell sense les sis lletres que Cloudinary hi afegeix al
// final («musee-puig-3_knr6ha»).
// ------------------------------------------------------------
function senseSufixCloudinary(cartell) {
  return cartell.replace(/_[a-z0-9]{6}$/, '');
}

// ------------------------------------------------------------
// L'autor sense el «©» o el «Photo :» del davant, que el web ja hi posa.
// ------------------------------------------------------------
function autorNet(text) {
  return String(text || '')
    .replace(/^\s*(?:(?:cr[ée]dits?\s*)?(?:photos?)?\s*:|[©@]|\(c\)|\s)+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// ------------------------------------------------------------
// L'autor que una foto de DATAtourisme ens deixa citar, o '' si no es pot
// ensenyar. `foto` és un element d'hasMainRepresentation o hasRepresentation.
// ------------------------------------------------------------
function autorDeLaFoto(foto, avui) {
  var anotacio = (foto.hasAnnotation || [])[0];
  if (anotacio === undefined) {
    return '';
  }
  if (anotacio.isCoveredBy && anotacio.isCoveredBy.length > 0) {
    return '';
  }
  if (anotacio.rightsEndDate && String(anotacio.rightsEndDate).slice(0, 10) < avui) {
    return '';
  }
  var autor = autorNet([].concat(anotacio.credits || []).join(', '));
  if (PATRO_BANC_IMATGES.test(autor)) {
    return '';
  }
  return autor;
}

// ------------------------------------------------------------
// Les adreces dels fitxers d'una foto.
// ------------------------------------------------------------
function adrecesDeLaFoto(foto) {
  var adreces = [];
  (foto.hasRelatedResource || []).forEach(function (fitxer) {
    adreces = adreces.concat(fitxer.locator || []);
  });
  return adreces;
}

// ------------------------------------------------------------
// L'entrada d'un cartell segons un acte de DATAtourisme, o null si l'acte no
// porta aquella foto o si la foto no es pot ensenyar. El nom del cartell pot ser
// el de la còpia de Cloudinary, amb el sufix, o el de l'ADT66, sense.
// ------------------------------------------------------------
function creditDeLaFoto(cartell, acte, avui) {
  var nostres = [nomComparable(cartell), nomComparable(senseSufixCloudinary(cartell))];
  var fotos = (acte.hasMainRepresentation || []).concat(acte.hasRepresentation || []);

  for (var i = 0; i < fotos.length; i++) {
    var esLaMateixa = adrecesDeLaFoto(fotos[i]).some(function (adreca) {
      return nostres.indexOf(nomComparable(nomDeCartell(adreca))) !== -1;
    });
    var autor = autorDeLaFoto(fotos[i], avui);
    if (esLaMateixa && autor !== '') {
      return {
        cartell: cartell,
        origen: 'datatourisme',
        credit: autor,
        actualitzat: String(acte.lastUpdate || '').slice(0, 10)
      };
    }
  }
  return null;
}


// --- El fitxer sencer -------------------------------------------------------

// ------------------------------------------------------------
// Les entrades de `credits-cartells.json`, una per cartell i per ordre de nom,
// perquè el fitxer només canviï quan canvia el que diu.
//   trobats   { codi: acte de DATAtourisme }
// ------------------------------------------------------------
function construeixCredits(reparteix, trobats, avui) {
  var perCartell = {};

  reparteix.entitats.forEach(function (cartell) {
    perCartell[cartell] = { cartell: cartell, origen: 'entitat', credit: '', actualitzat: '' };
  });
  reparteix.adt66.forEach(function (un) {
    un.codis.forEach(function (codi) {
      if (trobats[codi] === undefined) {
        return;
      }
      var entrada = creditDeLaFoto(un.cartell, trobats[codi], avui);
      if (entrada !== null) {
        perCartell[un.cartell] = entrada;
      }
    });
  });

  return Object.keys(perCartell).sort().map(function (cartell) {
    return perCartell[cartell];
  });
}


// --- DATAtourisme -----------------------------------------------------------

// ------------------------------------------------------------
// Demana a DATAtourisme els actes d'aquests codis. Torna { codi: acte }. Llança
// si una crida falla: un fitxer fet a mitges amagaria fotos que tenen crèdit.
// ------------------------------------------------------------
async function demanaActes(codis, clau) {
  var trobats = {};
  for (var i = 0; i < codis.length; i += CODIS_PER_CRIDA) {
    var actes = await demanaUnaTanda(codis.slice(i, i + CODIS_PER_CRIDA), clau);
    actes.forEach(function (acte) {
      trobats[acte.identifier] = acte;
    });
  }
  return trobats;
}

// ------------------------------------------------------------
// Una crida, de com a molt CODIS_PER_CRIDA codis. Torna la llista d'actes.
// ------------------------------------------------------------
async function demanaUnaTanda(codis, clau) {
  var adreca = new URL(ADRECA_DATATOURISME);
  adreca.searchParams.set('filters', 'identifier[in]=' + codis.join(','));
  adreca.searchParams.set('fields', 'identifier,lastUpdate,hasMainRepresentation,hasRepresentation');
  adreca.searchParams.set('page_size', '100');
  adreca.searchParams.set('lang', 'fr');

  var resposta = await fetch(adreca, {
    headers: { 'X-API-Key': clau },
    signal: AbortSignal.timeout(TEMPS_MAXIM_MS)
  });
  if (!resposta.ok) {
    throw new Error('DATAtourisme ha respost amb el codi ' + resposta.status + '.');
  }
  var dades = await resposta.json();
  if (!Array.isArray(dades.objects)) {
    throw new Error('DATAtourisme no ha tornat cap llista d\'actes.');
  }
  return dades.objects;
}


// --- La passada -------------------------------------------------------------

// ------------------------------------------------------------
// Llegeix un JSON del disc de treball.
// ------------------------------------------------------------
function llegeixJson(nomFitxer) {
  return JSON.parse(fs.readFileSync(path.join(ARREL, nomFitxer), 'utf8'));
}

// ------------------------------------------------------------
// Escriu el fitxer en un commit, només si ha canviat.
// ------------------------------------------------------------
async function desaCredits(credits, testimoni) {
  await canviaFitxerGitHub(FITXER_CREDITS, function (actuals) {
    if (JSON.stringify(actuals) === JSON.stringify(credits)) {
      return actuals;
    }
    return credits;
  }, 'Crèdits dels cartells: ' + credits.length + ' es poden ensenyar', {
    repositori: process.env.GITHUB_REPOSITORY || REPOSITORI_PER_OMISSIO,
    branca: BRANCA,
    testimoni: testimoni,
    agent: 'quefas-busca-credits',
    esperes: ESPERES_GITHUB_MS,
    tempsMaximMs: TEMPS_MAXIM_MS,
    memoria: null
  });
}

// ------------------------------------------------------------
// Tota la passada. Torna la llista d'entrades.
// ------------------------------------------------------------
async function buscaCredits(clau) {
  var pendents = llegeixJson('pendents.json');
  var reparteix = reparteixCartells(actesPerMirar(llegeixJson('events.json'), pendents), pendents);
  var codis = [];
  reparteix.adt66.forEach(function (un) {
    codis = codis.concat(un.codis);
  });
  codis = Array.from(new Set(codis));

  var trobats = await demanaActes(codis, clau);
  var nombreTrobats = Object.keys(trobats).length;
  if (codis.length > 0 && nombreTrobats === 0) {
    throw new Error('DATAtourisme no coneix cap dels ' + codis.length + ' actes: no s\'escriu res.');
  }

  var credits = construeixCredits(reparteix, trobats, new Date().toISOString().slice(0, 10));
  var ambCredit = credits.filter(function (entrada) {
    return entrada.origen === 'datatourisme';
  });
  console.log('Cartells d\'entitats: ' + (credits.length - ambCredit.length) +
    ' · de l\'ADT66: ' + reparteix.adt66.length +
    ' · actes que DATAtourisme coneix: ' + nombreTrobats + ' de ' + codis.length +
    ' · fotos amb crèdit: ' + ambCredit.length);
  return credits;
}

// ------------------------------------------------------------
// El programa. Qualsevol error surt en vermell i no escriu res.
// ------------------------------------------------------------
async function principal() {
  var enSec = process.argv.indexOf('--en-sec') !== -1;
  try {
    if (!process.env.DATATOURISME_API_KEY) {
      throw new Error('falta el secret DATATOURISME_API_KEY.');
    }
    if (!enSec && !process.env.GITHUB_TOKEN) {
      throw new Error('falta GITHUB_TOKEN: sense token no es pot escriure.');
    }
    var credits = await buscaCredits(process.env.DATATOURISME_API_KEY);
    if (enSec) {
      console.log(JSON.stringify(credits, null, 2));
      return;
    }
    await desaCredits(credits, process.env.GITHUB_TOKEN);
  } catch (error) {
    console.error('ERROR: ' + error.message);
    process.exitCode = 1;
  }
}

module.exports = {
  actesPerMirar: actesPerMirar,
  reparteixCartells: reparteixCartells,
  autorNet: autorNet,
  creditDeLaFoto: creditDeLaFoto,
  construeixCredits: construeixCredits,
  demanaActes: demanaActes
};

if (require.main === module) {
  principal();
}
