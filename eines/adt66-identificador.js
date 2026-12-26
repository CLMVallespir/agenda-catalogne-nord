// ---------------------------------------------------------------------------
// IDENTIFICADOR D'ADT66 DINS LA NOTA DEL CURADOR
//
// Una sola feina: escriure el `SyndicObjectID` d'una oferta de l'ADT66 dins
// de `nota_curador`, i tornar-lo a treure d'allà quan calgui. Res més.
//
// PER QUÈ EXISTEIX. Cada passada de l'Action ha de saber quina fila ve de quina
// oferta, per no tornar-la a oferir i per veure si un acte publicat ha canviat
// o ha caigut del flux (D-17). NOTES.md, «El flux de l'ADT66», tanca la porta
// a resoldre-ho amb un camp nou, i demostra que `font_url` tampoc no el pot
// portar de manera útil.
//
// Queda `nota_curador`, i hi encaixa per disseny, no per manca de lloc millor.
// El §4 de CLAUDE.md diu que és un camp de servei: **l'escriuen només els
// agents de darrere, el frontend públic no el llegeix mai, i no arriba a
// `events.json`**. Un identificador intern de proveïdor vol exactament aquestes
// tres coses: que hi sigui mentre la fila és a la cua, que no arribi mai a
// `events.json`, i que ningú de fora no el vegi.
//
// AQUEST FITXER NO CONSTRUEIX CAP FILA. No sap què és una oferta de l'ADT66,
// no llegeix el flux WCF i no crida cap API. Entra text, en surt text. La
// fila la fa mapejaOfertaADT66() (eines/mapeja-adt66.js), amb aquest contracte.
//
//
// --- CONTRACTE DEL MAPATGE ADT66 -> FILA ------------------------------------
//
// EN EL MOMENT DE CREAR LA FILA, ABANS QUE CAP ALTRE AGENT TOQUI
// `nota_curador`, CAL CRIDAR `creaTagIdentificador(syndicObjectID)` I
// PREPENDRE'L AMB `ajuntaNotes()`:
//
//   fila.nota_curador = dedup.ajuntaNotes(
//     identificador.creaTagIdentificador(oferta.SyndicObjectID),
//     fila.nota_curador
//   );
//
// EL TAG VA PRIMER A LA CADENA DE NOTES, DAVANT DE PROCEDÈNCIA, VERIFICACIÓ,
// CLASSIFICACIÓ I CARTELL. La raó no és estètica: aquelles quatre són judicis
// sobre el CONTINGUT de la fila —si és certa, si hi ha d'entrar, com quedarà
// la fitxa—, i aquest tag és la IDENTITAT de la fila, d'on ve. El que diu qui
// és una cosa va davant del que en diu la crítica.
//
// L'ORDRE, A EFECTES DE CODI, ÉS LLIURE: `ajuntaNotes()` només encadena i
// `extreuIdentificador()` cerca dins de tot el text, en qualsevol posició. Si
// el tag acaba al mig, res no es trenca. L'ordre és una convenció per al
// lector de l'avís groc de `curador.html`.
//
// NO ARRIBA MAI A `events.json`, I ÉS DELIBERAT. `recullFitxa()` construeix
// els camps públics i `nota_curador` no hi entra. És exactament el que ha de
// passar —un identificador de proveïdor no és informació pública— i no
// s'ha d'«arreglar».
//
// PERÒ ES QUEDA A `pendents.json` (canviat l'1 d'octubre de 2026). En
// publicar, `curador.html` ja no treu la fila de la cua: la substitueix per
// una fila amb `estat = "publicat"` i la `nota_curador` intacta. Així el tag
// continua protegint l'oferta, i la capa 1 de dedup-contra-fitxers.js la
// reconeix com a `ja_publicat` en comptes de tornar-la a encuar. Per això
// `construeixAncoratge()` llegeix TOTS els tags d'una nota
// (`extreuIdentificadors()`) i recorre les files de tot estat.
//
// UNA FILA POT NO PORTAR-NE CAP, I NO ÉS CAP ERROR. Les files que vénen del
// correu o del Typebot no tenen cap oferta ADT66 darrere.
// `extreuIdentificador()` hi torna `null` i `construeixAncoratge()` les
// ignora en silenci.
//
// Ús des del terminal (Node 18 o superior, cap dependència):
//
//   node eines/adt66-identificador.js    -> passa la bateria de proves
// ---------------------------------------------------------------------------


// --- Constants --------------------------------------------------------------

// L'etiqueta del tag, amb el mateix patró de claudàtors que les altres peces:
// [Suggeriment editorial: …], [Verificació: …], [Cartell: …].
var MARCA_IDENTIFICADOR = '[ADT66 id: ';

// El tag sencer, tal com queda escrit i tal com es torna a llegir. El grup és
// tot el que no sigui un espai ni un claudàtor de tancament: un
// `SyndicObjectID` és una sola paraula (ex.: FMALAR066FS0009D).
var PATRO_IDENTIFICADOR = /\[ADT66 id: ([^\s\]]+)\]/;


// --- Les funcions -----------------------------------------------------------

// ------------------------------------------------------------
// El tag que porta el `SyndicObjectID` dins d'una `nota_curador`.
// Un identificador buit no dona cap tag: val més cap marca que una de falsa.
// ------------------------------------------------------------
function creaTagIdentificador(syndicObjectID) {
  var identificador = cadena(syndicObjectID);

  if (identificador === '') {
    return '';
  }

  var tag = MARCA_IDENTIFICADOR + identificador + ']';

  // La comprovació és l'anada i tornada de debò, no que el patró hi encaixi:
  // un identificador amb un claudàtor a dins («amb]cosa») donaria un tag que
  // el patró sí que troba, però que es rellegiria escapçat. Si el tag no torna
  // exactament el mateix ID, no és cap tag: val més cap marca que una de
  // falsa, i qui el llegeixi ho veurà com una fila sense ancoratge, que és la
  // veritat.
  if (extreuIdentificador(tag) !== identificador) {
    return '';
  }

  return tag;
}

// ------------------------------------------------------------
// El `SyndicObjectID` que hi hagi dins d'una `nota_curador`, o `null` si no
// n'hi ha cap. Cerca dins de tot el text: el tag pot ser al principi, al mig
// o al final, envoltat d'altres seccions de nota.
// ------------------------------------------------------------
function extreuIdentificador(notaCurador) {
  var nota = cadena(notaCurador);

  if (nota === '') {
    return null;
  }

  var trobat = nota.match(PATRO_IDENTIFICADOR);

  if (trobat === null) {
    return null;
  }

  return trobat[1];
}

// ------------------------------------------------------------
// TOTS els `SyndicObjectID` que hi hagi dins d'una `nota_curador`, com un
// array (buit si no n'hi ha cap). Una fila publicada pot portar-ne més
// d'un si en el futur s'hi fusionen notes; cal llegir-los tots perquè
// cap no deixi de protegir la fila.
// ------------------------------------------------------------
function extreuIdentificadors(notaCurador) {
  var nota = cadena(notaCurador);
  var identificadors = [];

  if (nota === '') {
    return identificadors;
  }

  var patro = new RegExp(PATRO_IDENTIFICADOR.source, 'g');
  var trobat = patro.exec(nota);

  while (trobat !== null) {
    identificadors.push(trobat[1]);
    trobat = patro.exec(nota);
  }

  return identificadors;
}

// ------------------------------------------------------------
// L'ancoratge oferta -> fila d'una llista de files, llegint el tag de cada
// `nota_curador`.
//
//   llistaDeFiles   array de files de producció (les de `pendents.json`)
//
// Torna { ancoratge, duplicats }:
//   ancoratge   Map de syndicObjectID -> fila. Les files sense tag no hi són:
//               no és cap error, és una fila que no ve de l'ADT66.
//   duplicats   array de { syndicObjectID, fila } amb les files repetides.
//               Mana la primera de la llista; les altres queden aquí perquè
//               dues files amb el mateix identificador és una anomalia que
//               algú ha de mirar. No atura res i no es silencia.
// ------------------------------------------------------------
function construeixAncoratge(llistaDeFiles) {
  var ancoratge = new Map();
  var duplicats = [];

  if (!Array.isArray(llistaDeFiles)) {
    return { ancoratge: ancoratge, duplicats: duplicats };
  }

  for (var i = 0; i < llistaDeFiles.length; i++) {
    var fila = llistaDeFiles[i];

    if (!fila) {
      continue;
    }

    var identificadors = extreuIdentificadors(fila.nota_curador);

    for (var j = 0; j < identificadors.length; j++) {
      var identificador = identificadors[j];

      if (ancoratge.has(identificador) === true) {
        // Si l'ancoratge ja el té de la mateixa fila (id repetit dins la
        // mateixa nota), no és cap duplicat: és la mateixa fila.
        if (ancoratge.get(identificador) !== fila) {
          duplicats.push({ syndicObjectID: identificador, fila: fila });
        }
        continue;
      }

      ancoratge.set(identificador, fila);
    }
  }

  return { ancoratge: ancoratge, duplicats: duplicats };
}


// --- Les peces --------------------------------------------------------------

// ------------------------------------------------------------
// Un valor com a cadena retallada. Un camp desconegut és '' (§4 de CLAUDE.md).
// ------------------------------------------------------------
function cadena(valor) {
  if (valor === null || valor === undefined) {
    return '';
  }
  return String(valor).trim();
}


module.exports = {
  creaTagIdentificador: creaTagIdentificador,
  extreuIdentificador: extreuIdentificador,
  extreuIdentificadors: extreuIdentificadors,
  construeixAncoratge: construeixAncoratge
};


// --- Proves des del terminal ------------------------------------------------
// Tot el que ve a partir d'aquí és per poder exercitar les funcions a mà. No
// forma part de la peça i no s'ha de copiar enlloc. Cap prova no toca la
// xarxa.

// ------------------------------------------------------------
// Una fila de producció de prova, amb els divuit camps buits menys els que
// interessen al cas.
// ------------------------------------------------------------
function filaDeProva(extres) {
  var camps = [
    'id', 'titol', 'data_inici', 'data_fi', 'hora', 'lloc', 'municipi',
    'comarca', 'categoria', 'descripcio_ca', 'descripcio_fr', 'associacio',
    'imatge_url', 'font_url', 'estat', 'data_entrada', 'periodicitat',
    'nota_curador'
  ];

  var fila = {};
  for (var i = 0; i < camps.length; i++) {
    fila[camps[i]] = '';
  }
  fila.estat = 'pendent';

  for (var camp in extres) {
    if (Object.prototype.hasOwnProperty.call(extres, camp)) {
      fila[camp] = extres[camp];
    }
  }

  return fila;
}

// ------------------------------------------------------------
// La bateria de proves. Cada cas diu què comprova i què n'espera.
// ------------------------------------------------------------
function bateria() {
  return [
    {
      nom: 'anada i tornada simple: el tag creat es torna a llegir igual',
      comprova: function () {
        var tag = creaTagIdentificador('FMALAR066FS0009D');
        if (tag !== '[ADT66 id: FMALAR066FS0009D]') {
          return 'el tag no té la forma acordada: «' + tag + '»';
        }
        var tornada = extreuIdentificador(tag);
        if (tornada !== 'FMALAR066FS0009D') {
          return 'l\'anada i tornada no dona el mateix ID: «' + tornada + '»';
        }
        return '';
      }
    },

    {
      nom: 'el tag al mig, entre procedència i classificació',
      comprova: function () {
        var nota = '[Procedència: ADT66] ' +
                   creaTagIdentificador('FMALAR066V50MJYW') +
                   ' [Suggeriment editorial: NUCLI — R1] Sardanes.';
        var tornada = extreuIdentificador(nota);
        return tornada === 'FMALAR066V50MJYW' ? '' :
          'esperava FMALAR066V50MJYW, tinc «' + tornada + '»';
      }
    },

    {
      nom: 'el tag al principi, amb tres seccions al darrere',
      comprova: function () {
        var nota = creaTagIdentificador('FMALAR066AAAAAAA') +
                   ' [Verificació: dubte — hora] Sense hora concreta.' +
                   ' [Suggeriment editorial: PERIFÈRIA — R5] Música clàssica.' +
                   ' [Cartell: no pujat] Cloudinary ha dit que no.';
        var tornada = extreuIdentificador(nota);
        return tornada === 'FMALAR066AAAAAAA' ? '' :
          'esperava FMALAR066AAAAAAA, tinc «' + tornada + '»';
      }
    },

    {
      nom: 'el tag al final, darrere de dues seccions',
      comprova: function () {
        var nota = '[Verificació: sospitós — data_inici] La font diu el 21. ' +
                   '[Cartell: descartat] L\'enllaç va a Facebook. ' +
                   creaTagIdentificador('FMALAR066ZZZZZZZ');
        var tornada = extreuIdentificador(nota);
        return tornada === 'FMALAR066ZZZZZZZ' ? '' :
          'esperava FMALAR066ZZZZZZZ, tinc «' + tornada + '»';
      }
    },

    {
      nom: 'extreuIdentificadors: 0, 1 i 2 tags',
      comprova: function () {
        var zero = extreuIdentificadors('[Cartell: no pujat] Res.');
        if (zero.length !== 0) {
          return 'sense tag esperava un array buit, en tinc ' + zero.length;
        }
        if (extreuIdentificadors(null).length !== 0 || extreuIdentificadors('').length !== 0) {
          return 'una nota nul·la o buida ha de donar un array buit';
        }
        var un = extreuIdentificadors('[ADT66 id: AAA] text');
        if (un.length !== 1 || un[0] !== 'AAA') {
          return 'amb un tag esperava [AAA], tinc ' + JSON.stringify(un);
        }
        var dos = extreuIdentificadors('[ADT66 id: AAA] mig [ADT66 id: BBB] final');
        if (dos.length !== 2 || dos[0] !== 'AAA' || dos[1] !== 'BBB') {
          return 'amb dos tags esperava [AAA,BBB], tinc ' + JSON.stringify(dos);
        }
        return '';
      }
    },

    {
      nom: 'construeixAncoratge indexa una fila per cadascun dels seus ids',
      comprova: function () {
        var doble = filaDeProva({
          estat: 'publicat',
          nota_curador: '[ADT66 id: AAA] [ADT66 id: BBB]'
        });
        var altra = filaDeProva({ nota_curador: '[ADT66 id: BBB]' });
        var resultat = construeixAncoratge([doble, altra]);

        if (resultat.ancoratge.get('AAA') !== doble ||
            resultat.ancoratge.get('BBB') !== doble) {
          return 'la fila de dos tags ha de manar a AAA i a BBB';
        }
        if (resultat.duplicats.length !== 1 ||
            resultat.duplicats[0].syndicObjectID !== 'BBB' ||
            resultat.duplicats[0].fila !== altra) {
          return 'la segona fila amb BBB ha d\'anar a duplicats';
        }
        return '';
      }
    },

    {
      nom: 'una nota sense tag: null',
      comprova: function () {
        var nota = '[Suggeriment editorial: NUCLI — R1] Sardanes.';
        var tornada = extreuIdentificador(nota);
        return tornada === null ? '' : 'esperava null, tinc «' + tornada + '»';
      }
    },

    {
      nom: 'una nota buida, nul·la o absent: null',
      comprova: function () {
        if (extreuIdentificador('') !== null) {
          return 'una nota buida ha de donar null';
        }
        if (extreuIdentificador(null) !== null) {
          return 'una nota nul·la ha de donar null';
        }
        if (extreuIdentificador(undefined) !== null) {
          return 'una nota absent ha de donar null';
        }
        return '';
      }
    },

    {
      nom: 'la nota de retirada no es confon amb un tag d\'identificador',
      comprova: function () {
        var nota = '[ADT66: retirat — ja no apareix al flux complet de 30/08/2026]';
        var tornada = extreuIdentificador(nota);
        return tornada === null ? '' :
          'la nota de retirada s\'ha llegit com un ID: «' + tornada + '»';
      }
    },

    {
      nom: 'un identificador buit o irrecuperable no dona cap tag',
      comprova: function () {
        if (creaTagIdentificador('') !== '') {
          return 'un ID buit ha de donar cap tag';
        }
        if (creaTagIdentificador(null) !== '') {
          return 'un ID nul ha de donar cap tag';
        }
        if (creaTagIdentificador('amb espai') !== '') {
          return 'un ID amb espai no es podria rellegir: ha de donar cap tag';
        }
        if (creaTagIdentificador('amb]claudator') !== '') {
          return 'un ID amb claudàtor no es podria rellegir: ha de donar cap tag';
        }
        return '';
      }
    },

    {
      nom: 'construeixAncoratge amb llista mixta: amb tag, sense tag i dos duplicats',
      comprova: function () {
        var primeraA = filaDeProva({
          titol: 'Ball de Prats',
          nota_curador: creaTagIdentificador('FMALAR066AAAAAAA')
        });
        var segonaA = filaDeProva({
          titol: 'Ball de Prats (repetit)',
          nota_curador: creaTagIdentificador('FMALAR066AAAAAAA') +
                        ' [Cartell: descartat] Facebook.'
        });
        var primeraB = filaDeProva({
          titol: 'Concert a Ceret',
          nota_curador: '[Procedència: ADT66] ' + creaTagIdentificador('FMALAR066BBBBBBB')
        });
        var segonaB = filaDeProva({
          titol: 'Concert a Ceret (repetit)',
          nota_curador: creaTagIdentificador('FMALAR066BBBBBBB')
        });

        var llista = [
          primeraA,
          filaDeProva({ titol: 'Mercat de Prada (del Typebot, sense tag)' }),
          primeraB,
          segonaA,
          filaDeProva({
            titol: 'Conferència (del correu)',
            nota_curador: '[Verificació: dubte — lloc] Sense sala.'
          }),
          segonaB,
          filaDeProva({
            titol: 'Exposició',
            nota_curador: creaTagIdentificador('FMALAR066CCCCCCC')
          })
        ];

        var resultat = construeixAncoratge(llista);

        if (resultat.ancoratge.size !== 3) {
          return 'esperava 3 ancoratges, en tinc ' + resultat.ancoratge.size;
        }
        if (resultat.ancoratge.get('FMALAR066AAAAAAA') !== primeraA) {
          return 'de dues files amb el mateix ID ha de manar la primera (A)';
        }
        if (resultat.ancoratge.get('FMALAR066BBBBBBB') !== primeraB) {
          return 'de dues files amb el mateix ID ha de manar la primera (B)';
        }
        if (resultat.ancoratge.has('FMALAR066CCCCCCC') === false) {
          return 'falta l\'ancoratge de la C';
        }

        if (resultat.duplicats.length !== 2) {
          return 'esperava 2 duplicats, en tinc ' + resultat.duplicats.length;
        }
        if (resultat.duplicats[0].syndicObjectID !== 'FMALAR066AAAAAAA' ||
            resultat.duplicats[0].fila !== segonaA) {
          return 'el primer duplicat no és la segona fila de la A';
        }
        if (resultat.duplicats[1].syndicObjectID !== 'FMALAR066BBBBBBB' ||
            resultat.duplicats[1].fila !== segonaB) {
          return 'el segon duplicat no és la segona fila de la B';
        }
        return '';
      }
    },

    {
      nom: 'construeixAncoratge sense cap fila amb tag: mapa buit, cap error',
      comprova: function () {
        var resultat = construeixAncoratge([
          filaDeProva({ titol: 'Del Typebot' }),
          filaDeProva({ titol: 'Del correu', nota_curador: '[Cartell: no pujat] Cap pujador.' })
        ]);

        if (resultat.ancoratge.size !== 0) {
          return 'esperava un mapa buit, en tinc ' + resultat.ancoratge.size;
        }
        return resultat.duplicats.length === 0 ? '' : 'no hi pot haver cap duplicat';
      }
    },

    {
      nom: 'construeixAncoratge amb una llista que no és cap llista: mapa buit',
      comprova: function () {
        var resultat = construeixAncoratge(null);
        if (resultat.ancoratge.size !== 0 || resultat.duplicats.length !== 0) {
          return 'una llista absent ha de donar un ancoratge buit';
        }
        return '';
      }
    }
  ];
}

// ------------------------------------------------------------
// Passa la bateria i n'escriu el resultat al terminal.
// ------------------------------------------------------------
function principal() {
  var casos = bateria();
  var fallades = 0;

  console.log('IDENTIFICADOR D\'ADT66 — ' + casos.length + ' proves');
  console.log('');

  for (var i = 0; i < casos.length; i++) {
    var problema = casos[i].comprova();

    if (problema === '') {
      console.log('BÉ   ' + casos[i].nom);
    } else {
      console.log('MAL  ' + casos[i].nom);
      console.log('     ' + problema);
      fallades = fallades + 1;
    }
  }

  console.log('');
  if (fallades === 0) {
    console.log('BÉ   les ' + casos.length + ' proves passen.');
  } else {
    console.log(fallades + ' de ' + casos.length + ' proves fallades.');
    process.exitCode = 1;
  }
}

if (typeof process !== 'undefined' && process.argv && process.argv[1] &&
    process.argv[1].indexOf('adt66-identificador') !== -1) {
  principal();
}
