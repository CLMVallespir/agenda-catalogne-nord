// ---------------------------------------------------------------------------
// MAPEIG ADT66 -> PRODUCCIÓ
//
// Una sola feina: convertir una oferta del flux WCF de l'ADT66 (els 35 camps
// del §2 bis de NOTES.md, «El flux de l'ADT66») en una fila neta de l'esquema de
// PRODUCCIÓ (els camps del §4 de CLAUDE.md). Res més.
//
//   - Cap crida a la xarxa. Ni al flux de l'ADT66, ni a cap model, ni a
//     Cloudinary. Codi pur: entra una oferta, surt una fila.
//   - Cap escriptura: ni a pendents.json, ni a events.json, ni enlloc.
//   - Cap deduplicació, cap filtre editorial, cap traducció, cap pujada de
//     cartell. Cadascuna és una tasca a part i ja té el seu fitxer.
//   - El crida l'Action (eines/sincronitza-programada.js). És la peça de
//     mapeig sola.
//
// LA FORMA DEL RESULTAT és { fila, metadadades }, i no s'ha de trencar: el dia
// que entri una font nova ha d'entrar pel mateix canal. La procedència NO entra
// mai als camps de producció: surt a part.
//
// L'ÚNICA excepció, i és un camp de l'esquema, no una drecera: `nota_curador`.
// Vegeu el §«La nota del curador» d'aquí sota: aquí hi va PRIMER el tag
// d'ancoratge d'eines/adt66-identificador.js, i després els avisos.
//
//
// --- ELS 35 CAMPS: QUINS ES FAN SERVIR I QUINS NO -------------------------
//
// La llista dels 35 és la del §2 bis de NOTES.md, «El flux de l'ADT66». Aquí
// es diu què se'n fa de cadascun. Si canvies res d'aquí, canvia-ho allà.
//
// ELS QUE ARRIBEN A LA FILA (onze noms del flux, deu camps de la fila: `TRI`
// i `COMMUNDATE` alimenten tots dos la banda de les dates):
//
//   SyndicObjectID    -> `nota_curador`, dins del tag [ADT66 id: …]. MAI a cap
//                        camp públic (§2 quater: l'esquema no creix).
//   SyndicObjectName  -> `titol`, tal qual. Ve en francès i en MAJÚSCULES;
//                        no es tradueix ni es canvia de caixa aquí.
//   TRI               -> `data_inici` i `data_fi`, per classificaDates().
//   COMMUNDATE        -> `hora`, el primer «De HH:MM» o «à HH:MM».
//   COMMUNLIEU        -> `lloc`, net d'HTML i de l'etiqueta «Lieu :»; si ve
//                        buit, de recanvi DETAILADRESSE (vegeu més avall).
//   Commune           -> `municipi`, normalitzat amb eines/pobles-alies.js.
//   RechercheTYPE     -> `categoria`, traduïda del francès i coercida.
//   COMMUNTHEME       -> `categoria` TAMBÉ, i és l'únic camp que en toca un
//                        que ja havia decidit un altre: «Pour enfant» o
//                        «Conte» la posen a Activitat infantil per damunt de
//                        `RechercheTYPE`, tret de la Música. Vegeu
//                        categoriaPerTemaInfantil().
//                        El valor cru continua anant també a
//                        metadadades.descartats.tema.
//   DETAILDESCRIPTIF  -> `descripcio_fr`, net d'HTML i de l'etiqueta francesa.
//   DETAILCONTACT     -> `associacio`, per organitzadorDeContacte(): només
//                        si nomena una entitat; una persona dona "".
//   LISTINGPHOTO      -> `imatge_url`, l'`src` de l'`<img>`.
//   DETAILSITEWEB     -> `font_url`, l'`href` de l'`<a>`.
//
// ELS QUE NO ARRIBEN A LA FILA, i per què. Cap no es perd en silenci: o bé és
// un senyal consumit, o bé va a `metadadades`:
//
//   Updated           -> metadadades.font.actualitzat. És la marca de la
//                        sincronització diferencial, no una dada de l'acte.
//   Published         -> metadadades.font.publicat.
//   ObjectTypeName    -> metadadades.font.tipus_objecte («Fêtes et manifestations»).
//   GmapLatitude      -> metadadades.descartats.latitud. La comarca es treu del
//   GmapLongitude     -> metadadades.descartats.longitud.  municipi, no de les
//                        coordenades (§2 bis de NOTES.md). No es fan servir.
//   Structure         -> metadadades.font.estructura, només el `Name`: és
//                        l'oficina de turisme que ha entrat l'oferta, no
//                        l'organitzador. NO va a `associacio`: posar-hi
//                        l'oficina seria dir que l'acte és seu.
//   DETAILADRESSE     -> metadadades.descartats.adreca (sempre, tal com ve) i,
//                        només si COMMUNLIEU ve buit, també de recanvi a `lloc`
//                        (vegeu llocDeProduccio()). Quan COMMUNLIEU hi és, no
//                        s'hi fusiona: `lloc` és el nom del local.
//   DETAILCOMMUNE     -> metadadades.descartats.municipi_amb_codi. És `Commune`
//                        amb el codi postal enganxat; el codi no és cap camp.
//   ACCROCHE150       -> metadadades.descartats.resum_curt. Un resum de 150
//                        caràcters. NO es fa servir de recanvi de
//                        `DETAILDESCRIPTIF`, que hi és a totes les ofertes.
//   LISTINGACCROCHE   -> metadadades.descartats.resum_llistat. Ídem.
//   DETAILPROGRAMME   -> metadadades.descartats.programa.
//   DETAILTELEPHONE   -> metadadades.descartats.telefon. No va a la fila: el
//   DETAILCOURRIEL    -> metadadades.descartats.correu.   que es pot publicar
//                        el dona contacteDeLOferta(), i la passada l'afegeix a
//                        les descripcions quan ja són traduïdes (D-36).
//   DETAILFETEPAYANTE -> metadadades.descartats.de_pagament. No hi ha camp
//                        de preu; esEntradaGratuita() en llegeix el «oui», i la
//                        passada l'escriu a les descripcions (D-39).
//   DETAILPHOTO       -> metadadades.descartats.foto_detall. Segona foto.
//   DETAILPHOTO_DIAPO -> metadadades.descartats.foto_detall_diapo.
//   LISTINGPHOTO_DIAPO-> metadadades.descartats.foto_llistat_diapo.
//   COMMUNCATEGORIE   -> metadadades.descartats.categoria_adt66. Vocabularis
//   COMMUNTYPE        -> metadadades.descartats.tipus_adt66.  interns de
//   COMMUNNOM         -> metadadades.descartats.nom_comun.    l'ADT66, cap dels
//                        tres no diu la categoria. (`COMMUNTHEME`, el quart
//                        d'aquesta família, ja és a la llista de dalt: des del
//                        4 de setembre de 2026 sí que arriba a la fila.)
//   CHAMPSYSTEME      -> metadadades.descartats.camp_sistema. Camp intern.
//
// **Els dos que falten dels 35.** NOTES.md n'enumera 25 pel seu nom i diu
// «els deu de sempre» sense llistar-los; d'aquells deu, vuit surten anomenats
// als §1.4, §1.5 i §2 bis i són els vuit d'aquí dalt (SyndicObjectID,
// SyndicObjectName, Updated, Published, ObjectTypeName, GmapLatitude,
// GmapLongitude, Structure). Els altres dos no queden escrits enlloc de
// NOTES.md. Aquest mapeig NO en fa servir cap: si el dia que es mesuri el flux
// resulta que porten alguna cosa útil, s'afegeixen aquí i a la taula.
//
//
// --- QUATRE COSES QUE AQUEST MAPEIG NO RESOL, I ÉS A POSTA ----------------
//
// 1. **`comarca` es deduïx del municipi, i al flux d'avui surt SEMPRE plena.**
//    Cap dels 35 camps no la porta, i NOTES.md diu que surt «del municipi, no
//    de les coordenades» — o sigui d'una taula municipi -> comarca. Aquesta
//    taula ara existeix: **eines/comarca-per-poble.js**, escrita el 31 d'agost
//    de 2026 justament per això. Al flux d'aquell dia resol **els 125
//    municipis** i **les 1 453 ofertes**, cap exclosa.
//    Que avui no en quedi cap fora no vol dir que el camí de sortida no hi
//    sigui: un municipi que no sigui a la taula continua caient a "" amb avís
//    al curador, perquè una fila sense comarca no surt al filtre per comarca
//    del web públic.
//    ABANS DEL 31 D'AGOST DE 2026 aquest punt deia que la comarca quedava
//    SEMPRE buida perquè la taula no existia. Si trobes aquesta frase en
//    qualsevol document del projecte, és anterior a aquella data.
//
// 2. **El títol no es tradueix ni es passa a caixa normal.** Ve
//    «LES OCCASIONS DU MULTICOQUE & DU REFIT» i surt igual, sense avís. La
//    traducció la fa després el pas 7 bis d'eines/sincronitza-programada.js,
//    que és qui escriu l'avís de traducció quan ja sap com ha anat, i canviar
//    la caixa a màquina aquí espatllaria els noms propis i les sigles. Val més
//    un títol lleig i cert que un d'endreçat i inventat.
//
// 3. **L'`imatge_url` surt amb el `?width=150&height=120` que hi posa
//    l'ADT66.** 150 px no serveix per a un cartell, i això ja se sap. Aquí
//    l'`src` es copia tal com ve, sense tocar-lo: qui desfà el retall és
//    variantsDeCartell(), a curador-cua.js, que prova l'adreça sense
//    paràmetres i, si no hi és, la del retall. Era la pregunta oberta 5 del §5
//    de NOTES.md, resolta el 31 d'agost de 2026.
//
// 4. **Els actes passats no es treuen.** Una oferta d'una sola data ja
//    passada genera fila igualment. Treure-les és el filtre previ
//    (eines/filtra-candidats.js), amb el mateix criteri per a totes les
//    fonts. L'única excepció ja la fa classificaDates(): una sèrie periòdica
//    sense cap ocurrència futura no té data d'inici i, per tant, no té id.
//
//
// --- LA NOTA DEL CURADOR --------------------------------------------------
//
// EL TAG D'ANCORATGE VA SEMPRE PRIMER, també quan és l'única cosa que hi ha.
// És el contracte que demana el §«CONTRACTE PER A QUI ESCRIGUI EL MAPATGE» de
// eines/adt66-identificador.js: el que diu QUI ÉS la fila va davant del que
// en diu la crítica (procedència, verificació, classificació, cartell), que
// s'hi concatenaran darrere amb ajuntaNotes() quan passin.
//
// A efectes de codi l'ordre és lliure —extreuIdentificador() cerca a tot el
// text—, però la convenció és per al lector de l'avís groc de curador.html, i
// aquesta peça la compleix sense excepció.
//
// Ús des del terminal (Node 18 o superior, cap dependència):
//
//   node eines/mapeja-adt66.js    -> passa la bateria de proves
// ---------------------------------------------------------------------------


// --- El que ve de fora ------------------------------------------------------

// Els noms de poble en les dues llengües, compartits amb el dedup i amb la
// comarca per poble.
var pobles = require('./pobles-alies.js');

// I la pertinença comarcal de cada poble, que viu al seu costat. És la peça
// que fa que aquest canal pugui omplir el camp `comarca`: el flux de l'ADT66
// no en porta cap, i el municipi la determina del tot.
var comarques = require('./comarca-per-poble.js');

// La regla de dates del §3 bis de NOTES.md. Es crida, no es copia: el dia que
// es toqui el llindar, s'ha de tocar en un sol lloc.
var sincronitza = require('./adt66-sincronitza.js');

// El tag d'ancoratge [ADT66 id: …] i la regla d'encadenar notes.
var identificador = require('./adt66-identificador.js');
var dedup = require('./dedup-esdeveniments.js');

// La regla de quines adreces poden anar a un enllaç: http(s) i prou. La
// mateixa que fan servir el web i el curador abans de pintar-les.
var urlSegura = require('../url-segura.js');

// La forma de la fila: l'esquema de divuit camps, les dues llistes, creaId(),
// valorPermes() i filaSegura(), per on passa la fila abans de sortir d'aquí.
var segura = require('./fila-segura.js');


// --- Constants: les categories del flux -------------------------------------

// `RechercheTYPE` ve en francès i sovint amb més d'un valor separat per comes
// («Exposition,Foire»). Aquesta taula ja NO és una conjectura: el 3 de
// setembre de 2026 es va baixar el flux sencer —1 463 ofertes, 41 valors
// distints de `RechercheTYPE`— i s'hi va comptar la distribució real. Els 41
// valors hi són tots: cap no queda sense decidir per descuit.
//
// COMPTE AMB EL SEPARADOR. La coma fa dues feines i no es distingeixen bé:
// separa valors («Spectacle,Théâtre») però també viu DINS de dos valors
// («Projection, cinéma» i «Randonnée, balade»). Partir per comes els trenca
// per la meitat. No passa res, i és a posta: totes dues meitats són a la
// taula i porten a la mateixa categoria, o sigui que el resultat és el mateix
// es parteixi com es parteixi. Les formes senceres també hi són, per si algun
// dia es deixa de partir.
var CATEGORIES_ADT66 = {
  // Directes, un a un.
  'exposition': 'Exposició',
  'concert': 'Música',
  'musique': 'Música',
  'theatre': 'Teatre',
  'marche': 'Mercat',
  'debat / conference': 'Conferència',
  'debat': 'Conferència',
  'conference': 'Conferència',
  'projection, cinema': 'Cinema',
  'projection': 'Cinema',
  'cinema': 'Cinema',
  'stage / atelier': 'Taller',
  'stage': 'Taller',
  'atelier': 'Taller',
  'visite guidee': 'Patrimoni i tradicions',
  'visite': 'Patrimoni i tradicions',
  'patrimoine': 'Patrimoni i tradicions',
  'bal': 'Dansa i ball',
  'danse': 'Dansa i ball',

  // Festa i tradició.
  'festa major': 'Patrimoni i tradicions',
  'aplec': 'Patrimoni i tradicions',
  'defile cortege parade': 'Patrimoni i tradicions',
  "feux d'artifice": 'Patrimoni i tradicions',
  'son et lumiere': 'Patrimoni i tradicions',
  'commemoration': 'Patrimoni i tradicions',

  // Tota mena de parada.
  'vide-grenier': 'Mercat',
  'foire': 'Mercat',
  'brocante': 'Mercat',
  'braderie': 'Mercat',

  // Esports. «Randonnée, balade» ve sempre junt i es parteix per la coma.
  'randonnee, balade': 'Esports',
  'randonnee': 'Esports',
  'balade': 'Esports',
  'pratique sportive encadree': 'Esports',
  'manifestation sportive': 'Esports',
  'competition': 'Esports',
  'trail': 'Esports',
  'excursion': 'Esports',
  'rallye': 'Esports',

  // Vida associativa: el que fa una entitat per als seus.
  'the dansants': 'Vida associativa',
  'rifles': 'Vida associativa'
};

// Els vuit valors que NO s'autoclassifiquen MAI. No és que no sabem
// traduir-los: és que la tria és editorial i la fa el propietari, un per un.
// La fila queda amb `categoria: ""` i una nota que diu el valor original.
//
// «Rassemblement / réunion» és aquí i NO va a `Concentració`, tot i que sigui
// la traducció literal. Ho demana l'encàrrec: un forum d'associacions, una
// assemblea general i una manifestació hi surten totes amb la mateixa
// etiqueta, i el codi no les pot distingir.
var TIPUS_SENSE_CALAIX = {
  'salon': 'Salon',
  'portes ouvertes': 'Portes ouvertes',
  'rassemblement / reunion': 'Rassemblement / réunion',
  'action citoyenne': 'Action citoyenne',
  'repas spectacle': 'Repas spectacle',
  "pot d'accueil": "Pot d'accueil",
  'concours': 'Concours',
  'arts de la rue': 'Arts de la rue'
};

// «Spectacle» (167 ofertes) i «Festival» (28) no diuen de què va l'acte:
// diuen la seva forma. Miren els altres valors de la mateixa oferta, i si no
// n'hi ha cap de reconegut cauen a Teatre, que és el calaix menys dolent per
// a un espectacle escènic sense més senyal.
var TIPUS_COETIQUETA = {
  'spectacle': 'Spectacle',
  'festival': 'Festival'
};

// El valor que demana mirar el títol: `RechercheTYPE` sol no distingeix un
// club d'escacs d'un escape game comercial. Són 45 ofertes.
var TIPUS_JEUX = 'jeux';

// Els patrons de joc de taula o de club, al títol ja normalitzat. Surten de
// mirar els 45 títols de `Jeux` del flux del 3 de setembre de 2026.
var PATRONS_JOC_DE_CLUB = [
  'petanque', 'scrabble', 'echecs', 'belote', 'tarot', 'cartes', 'dominos',
  'bitlles', 'quilles', 'rami', 'bridge', 'dames', 'loto',
  'jeu de societe', 'jeux de societe', 'club de jeu',
  'soiree jeux', 'session jeux', 'apres-midi jeux'
];

// Els patrons de negoci comercial. No decideixen cap categoria: només fan que
// la nota digui per què la fila queda buida.
var PATRONS_JOC_COMERCIAL = [
  'escape game', 'laser game', 'paintball', 'karting', 'bowling',
  'accrobranche', 'realite virtuelle'
];

// El forum d'associacions es reconeix pel TÍTOL i no per `RechercheTYPE`: les
// 40 ofertes del flux es reparteixen entre `Salon`, `Portes ouvertes`,
// `Rassemblement / réunion`, `Vide-grenier` i cap valor. Cap no diu què és.
var PATRO_FORUM = 'forum';
// Escurçat a «assoc» a posta i no «associa»: el flux del 3 de setembre de
// 2026 porta una oferta escrita «FORUM DES ASSOCATIONS», amb l'errada de
// l'origen, i «associa» se la deixava. Amb «forum» al davant, «assoc» no
// pot agafar res que no sigui això.
var PATRO_ASSOCIACIONS = 'assoc';


// --- Constants: el tema infantil --------------------------------------------

// El públic infantil NO viu a `RechercheTYPE`: aquell vocabulari diu la FORMA
// de l'acte («Spectacle», «Atelier», «Concert») i no per a qui és. Es va
// comptar el flux sencer del 4 de setembre de 2026 —1 513 ofertes— i cap dels
// 41 valors de `RechercheTYPE` no parla de criatures. El senyal viu a
// `COMMUNTHEME`, que és un altre vocabulari de l'ADT66, amb valors separats
// per comes («Artisanat, Pour enfant»). Dels 33 temes distints del flux,
// «Pour enfant» surt a 70 ofertes i «Conte» a 10.
//
// Els DOS valors que mouen la regla d'aquí sota. Es comparen sobre el valor
// sencer ja normalitzat —minúscules i sense accents—, tros a tros, i no com a
// subcadena del text sencer: «Conte» ha de ser el tema, no una síl·laba d'una
// altra paraula.
var TEMES_INFANTILS = ['pour enfant', 'conte'];

// Els dos que NO hi entren, i queda escrit perquè és la pregunta que
// tornarà: «Cirque» (6 ofertes) i «Bande dessinée» (3) són GÈNERES, no
// públics. Un circ el veu tothom i una exposició de còmic sovint és per a
// adults. No hi ha cap constant per a aquests dos: no hi són a la llista de
// dalt i prou.

// La categoria a què porta el tema infantil. És una de les tretze de sempre
// (§4 de CLAUDE.md): la regla no n'afegeix cap valor nou a l'enum.
var CATEGORIA_INFANTIL = 'Activitat infantil';

// L'única categoria que el tema infantil no desplaça.
var CATEGORIA_MUSICA = 'Música';

// El separador de valors de `COMMUNTHEME`. És el mateix caràcter que a
// `RechercheTYPE`, però són dos camps i dos vocabularis: dues constants.
var SEPARADOR_TEMES = ',';

// La regla conservadora de la Q1 (NOTES.md, «Activitats permanents (periodicitat)»).
// Mesurats els 31 temes reals de `COMMUNTHEME` (16 de setembre de 2026, 1 652
// ofertes), un sol valor diu explícitament una freqüència: «Marché
// hebdomadaire». Cap no diu «mensuel» ni equivalent, o sigui que aquesta
// llista en té UN de sol i la regla no s'activa mai per a cap altre tema. Res
// no s'infereix del salt de `TRI`, ni ara ni mai (Q1): la ZUMBA de Santa
// Maria la Mar és setmanal amb un salt mesurat de 3 dies, i cap heurística de
// dates no ho hauria endevinat sense mentir alguna vegada.
var TEMES_PERIODICITAT_SETMANAL = ['marche hebdomadaire'];

// El text lliure que produeix la regla. Cap dia, cap hora: només ho diu
// «Marché hebdomadaire», no quin dia és el mercat.
var PERIODICITAT_SETMANAL = 'cada setmana';


// --- Constants: les etiquetes franceses del flux ----------------------------

// Els camps del flux porten una etiqueta en francès enganxada al davant del
// text de debò («Descriptif de la manifestation : Canet-en-Roussillon
// devient…», «Lieu : au Port»). Si no es treu, acaba dins de `lloc` i de
// `descripcio_fr` com si fos contingut. El patró agafa unes quantes paraules
// seguides de dos punts al començament del text ja net d'HTML, i només si són
// poques: una etiqueta és de tres o quatre paraules, i una frase de debò amb
// dos punts al mig és molt més llarga.
var ETIQUETA_FRANCESA = /^[A-ZÀ-Ý][^:.!?]{0,60}\s*:\s*/;


// --- Constants: l'organitzador a partir del contacte ------------------------

// `DETAILCONTACT` no diu qui organitza l'acte: diu a qui s'ha de trucar
// («Contacter Madame X», «Contacter BILLETTERIE», «Contacter ASSOCIATION
// PÉTANQUE MARITIME»). Sovint és una persona particular, i el seu nom no pot
// sortir mai al web com a organitzador. Per això `associacio` només se'n queda
// el que porta una d'aquestes paraules d'entitat; tota la resta (una persona,
// una taquilla, una botiga, una sigla) dona "". Si dubtes, buit: un
// organitzador que falta no fa mal a ningú, un nom privat publicat sí.
// Es comparen com a paraula sencera sobre el text normalitzat.
var PARAULES_D_ENTITAT = [
  'association', 'asso', 'assoc', 'club', 'comite', 'amicale', 'foyer',
  'federation', 'compagnie', 'cie', 'mediatheque', 'bibliotheque', 'musee',
  'collections', 'service', 'commune', 'mairie', 'ville', 'centre', 'theatre',
  'ecole', 'college', 'lycee', 'cinema', 'orchestre', 'chorale', 'cobla',
  'casal', 'amics', 'esbart', 'cercle', 'paroisse'
];

// Un tractament al davant del nom: «Madame BONNAL», «Monsieur SALVA», «M. X».
// Quan és «Madame, Monsieur» sol és una fórmula de cortesia i el que ve
// després és una entitat; quan és un de sol, és una persona.
var TRACTAMENT_GENERIC = /^(madame|mme)\s*[,/]?\s*(monsieur|m\.)\s+/i;
var TRACTAMENT_PERSONAL = /^(madame|monsieur|mademoiselle|mme|mlle|m\.|mr)(\s|$)/i;

// On s'acaba el nom de l'entitat i comença el d'una persona: «ASSOCIATION
// PROJ'AIDE 66 - CHANTAL DIDELOT», «… DE MON VILLAGE / KEVIN BALESTRIERI»,
// «NATHALIE MOYA, DIRECTRICE DE LA CRÈCHE». Es queda el tros del davant.
var TALL_DE_PERSONA = /\s+[-–\/]\s+|,\s*|\s+(madame|monsieur|mme|m\.)\s+/i;

// Un contacte que és un taulell i no cap persona: sencer, i res més.
var TAULELL = /^(billetterie|accueil|reservations?|renseignements?|office de tourisme|office du tourisme|secretariat)$/;

// Les paraules que, dins d'un nom passat de majúscules a minúscules, es
// queden en minúscula si no són la primera.
var PARAULES_MENUDES = ['de', 'du', 'des', 'la', 'le', 'les', 'et', 'en', 'au', 'aux', 'a', 'à', 'sur', 'sous', 'pour'];

// El separador de valors de `RechercheTYPE`.
var SEPARADOR_TIPUS = ',';


// --- La funció --------------------------------------------------------------

// ------------------------------------------------------------
// Converteix una oferta del flux WCF de l'ADT66 en una fila de producció.
// Torna dues coses ben separades:
//
//   fila         els camps canònics, tots cadenes, en l'ordre del §4. És
//                l'únic que pot anar a pendents.json.
//   metadadades  tota la resta: d'on surt, quan es va tocar, i el que s'ha
//                descartat pel camí. NO té encara cap lloc definitiu al
//                sistema.
//
// Una oferta que no porti un camp és igual que una que el porti buit o a
// `null`: tot això és "" (§4 de CLAUDE.md: mai null, mai absent). El flux en
// porta de `null` de debò —898 de 1 504 a `DETAILSITEWEB`—, o sigui que la
// coerció no és teòrica.
// ------------------------------------------------------------
function mapejaOfertaADT66(ofertaWCF) {
  var oferta = ofertaWCF || {};
  var avisos = [];

  var titol = titolDeProduccio(oferta);
  var categoria = categoriaDeProduccio(cadena(oferta.RechercheTYPE), titol, avisos);
  var quan = datesDeProduccio(oferta, categoria, avisos);
  var municipi = municipiDeProduccio(cadena(oferta.Commune), avisos);
  // La descripció es calcula aquí i no dins de la fila perquè els senyals
  // de més avall també l'han de llegir.
  var descripcio = descripcioDeProduccio(oferta);

  var fila = {
    // L'id no s'hereta MAI: el SyndicObjectID de l'oferta no hi entra.
    id: segura.creaId(quan.data_inici, titol),
    titol: titol,
    data_inici: quan.data_inici,
    data_fi: quan.data_fi,
    hora: quan.hora,
    lloc: llocDeProduccio(oferta),
    municipi: municipi,
    // El municipi ja normalitzat, no el brut: la deducció de comarca vol el
    // nom en la forma que la taula coneix.
    comarca: comarcaDeProduccio(municipi, avisos),
    categoria: categoria,
    // El flux és tot en francès: la banda catalana la completa el curador,
    // exactament la regla del Typebot (§7 de CLAUDE.md).
    descripcio_ca: '',
    descripcio_fr: descripcio,
    // Mai el contacte tal com ve: hi ha noms de persones particulars.
    associacio: organitzadorDeContacte(oferta.DETAILCONTACT),
    imatge_url: adrecaSegura(adrecaDeImatge(oferta.LISTINGPHOTO), 'El cartell', avisos),
    font_url: adrecaSegura(adrecaDeEnllac(oferta.DETAILSITEWEB), 'L\'enllaç de l\'organitzador', avisos),
    // Els dos camps que omple el sistema i que la font no toca mai.
    // filaSegura() els torna a posar igual, com l'id.
    estat: 'pendent',
    data_entrada: new Date().toISOString(),
    // La regla conservadora de la Q1: buida sempre, tret del sol tema que
    // diu explícitament una freqüència. Neix ja en català —el pas 7 bis no
    // l'ha de tocar quan ja porta «cada setmana» (fora d'abast aquí, §8).
    periodicitat: periodicitatDeProduccio(oferta.COMMUNTHEME),
    // S'omple al final, quan ja s'han recollit tots els avisos.
    nota_curador: ''
  };

  if (fila.id === '') {
    avisos.push('Sense data futura: l\'id queda buit i aquesta fila no es pot identificar.');
  }

  // Els dos senyals. NO toquen mai ni la categoria ni l'estat: només
  // afegeixen un avís perquè el curador hi vagi a mirar.
  avisaDeNovaEra(titol, descripcio, avisos);
  avisaDePreuEsportiu(fila.categoria, descripcio, avisos);

  // El tema infantil, l'ÚLTIMA cosa que toca la categoria. Va darrere dels dos
  // senyals a posta: els senyals jutgen la FORMA de l'acte, que és el que diu
  // `RechercheTYPE`, i un club esportiu de pagament ha de seguir avisant tant
  // si és per a criatures com si no.
  fila.categoria = categoriaPerTemaInfantil(fila.categoria, oferta.COMMUNTHEME, avisos);

  avisaDeTotElDia(oferta, quan.diaObert, avisos);

  fila.nota_curador = notaCurador(oferta, avisos);

  // La fila surt per filaSegura(): els divuit camps en ordre, els sostres, i
  // cap claudàtor a la nota fora del tag, que alguns avisos copien text del
  // flux (eines/fila-segura.js).
  return {
    fila: segura.filaSegura(fila, 'adt66'),
    metadadades: metadadadesDeProduccio(oferta, quan, avisos)
  };
}


// --- La nota del curador ----------------------------------------------------

// ------------------------------------------------------------
// La `nota_curador` de la fila: el tag d'ancoratge PRIMER, i els avisos
// d'aquest mapeig darrere. S'ajunten amb ajuntaNotes(), que és la regla
// compartida d'encadenar notes (eines/dedup-esdeveniments.js).
//
// L'ordre no és estètic. El tag diu QUI ÉS la fila —de quina oferta ve— i els
// avisos són judicis sobre el seu contingut; el que diu qui és va davant. I
// és el que demana el contracte del §«CONTRACTE» de
// eines/adt66-identificador.js, que compta que els agents de darrere
// (procedència, verificació, classificació, cartell) hi concatenin darrere.
//
// Una oferta sense `SyndicObjectID` no dona cap tag —creaTagIdentificador()
// hi torna ""— i llavors la nota són els avisos i prou. No és cap error de
// forma: és una fila sense ancoratge, que és la veritat.
// ------------------------------------------------------------
function notaCurador(oferta, avisos) {
  var tag = identificador.creaTagIdentificador(oferta.SyndicObjectID);
  return dedup.ajuntaNotes(tag, avisos.join(' '));
}


// --- Els senyals: avisos que no canvien mai la fila -------------------------
// Tots dos NOMÉS empenyen text a `avisos`, que acabarà a `nota_curador`. No
// toquen ni `categoria` ni `estat`: cap fila no es descarta ni es reclassifica
// per un senyal. La decisió és sempre del curador.

// El vocabulari de nova era, en dues llistes i no una. La de sota és de
// termes que sols no volen dir res —una conferència sobre «l'énergie» pot ser
// d'plaques solars— i per això en calen DOS perquè el senyal salti. La de
// dalt són termes que en un cartell cultural no surten per casualitat.
//
// La llista és OBERTA a posta i no pretén ser cap taxonomia: si el curador
// veu que se li escapa alguna cosa, hi afegeix la paraula i ja està.
var NOVA_ERA_FORTS = [
  'chakra', 'chakras', 'gourou', 'guru', 'holistique', 'holistiques',
  'reiki', 'channeling', 'chamanisme', 'chamanique', 'lithotherapie',
  'sonotherapie', 'guerisseur', 'guerisseuse', 'magnetisme', 'radiesthesie',
  'geobiologie', 'kundalini', 'karma', 'akashiques',
  'eveil spirituel', 'nouvel age', 'new age', 'fleurs de bach',
  'soin energetique', 'soins energetiques', 'medecine douce',
  'medecines douces'
];

var NOVA_ERA_FEBLES = [
  'spiritualite', 'spirituel', 'spirituelle', 'energie', 'energies',
  'energetique', 'vibration', 'vibratoire', 'meditation', 'bien-etre',
  'sophrologie', 'yoga', 'ressourcement', 'harmonisation', 'lacher-prise',
  'developpement personnel', 'transformation interieure'
];

// Quants euros fan que una activitat esportiva mereixi una ullada.
//
// D'ON SURT EL 25. El flux de l'ADT66 NO PORTA CAP CAMP DE PREU:
// `DETAILFETEPAYANTE` sembla que n'hagi de ser un pel nom, però és un booleà
// —«Entrée gratuite : oui» (637 ofertes) o «non» (634)— i no diu mai quant
// costa res. L'únic import que hi ha en tot el flux és el que algú hagi
// escrit dins de la descripció, en text corrent.
//
// El 25 és un número TRIAT, no mesurat: a la comarca, una sortida d'entitat
// va de 5 a 15 €, i per damunt de 25 ja acostuma a ser una prova comercial
// amb cronometratge. Amb aquest llindar, el 3 de setembre de 2026 el senyal
// salta a 3 ofertes de les 1 463: una balada en caiac de 60 € i la Ronde
// Céretana de 28 €, que hi surt dos cops. Si es demostra que va curt o
// llarg, es canvia aquesta constant i prou.
var EUROS_QUE_FAN_MIRAR = 25;

// Els imports en euros escrits dins d'un text. Accepta «12 €», «12&euro;»,
// «12 euros» i «12 EUR», amb decimals o sense.
var PATRO_EUROS = /(\d{1,4})(?:[.,]\d{1,2})?\s*(?:€|&euro;|euros?|eur)(?![a-z])/gi;

// L'avís que s'afegeix quan l'hora s'ha buidat perquè la franja és de tot el dia.
var AVIS_TOT_EL_DIA = 'Horari: tot el dia segons l\'ADT66.';

// L'avís que s'afegeix quan l'hora s'ha buidat perquè és la que l'ADT66 posa quan
// ningú no n'ha escrit cap (D-33).
var AVIS_HORA_PER_DEFECTE = 'Horari: l\'ADT66 diu les 05:00, que és el que hi surt quan ningú no ha posat l\'hora. Busqueu-la al cartell.';

// Els dies que hi pot haver, com a molt, entre dos dies oberts d'una exposició.
var FORAT_MAXIM_EXPOSICIO = 7;

// ------------------------------------------------------------
// Afegeix l'avís de «tot el dia» quan la franja de l'oferta ho és.
// ------------------------------------------------------------
function avisaDeTotElDia(oferta, dia, avisos) {
  var franja = sincronitza.franjaDeLoferta(oferta, dia);
  if (sincronitza.esTotElDia(franja.inici, franja.final)) {
    avisos.push(AVIS_TOT_EL_DIA);
  } else if (franja.inici === sincronitza.HORA_PER_DEFECTE) {
    avisos.push(AVIS_HORA_PER_DEFECTE);
  }
}

// ------------------------------------------------------------
// Marca una fila que fa olor de nova era o de guia espiritual. Mira el títol
// i la descripció alhora, perquè el títol sol sovint no ho diu.
// ------------------------------------------------------------
function avisaDeNovaEra(titol, descripcio, avisos) {
  var text = normalitzaText(titol + ' ' + descripcio);

  if (text === '') {
    return;
  }

  var trobats = paraulesTrobades(text, NOVA_ERA_FORTS);

  if (trobats.length === 0) {
    var febles = paraulesTrobades(text, NOVA_ERA_FEBLES);
    // Un terme feble tot sol no diu res; dos ja fan un patró.
    if (febles.length < 2) {
      return;
    }
    trobats = febles;
  }

  avisos.push('Possible nova era o guia espiritual («' + trobats.join('», «') +
    '»): comproveu de qui és l\'acte i si hi entra.');
}

// ------------------------------------------------------------
// Marca una activitat esportiva que demani un import alt. Només mira les
// files que han quedat a Esports: a la resta, el preu no és aquest senyal.
// ------------------------------------------------------------
function avisaDePreuEsportiu(categoria, descripcio, avisos) {
  if (categoria !== 'Esports') {
    return;
  }

  var maxim = euroMesAlt(descripcio);

  if (maxim < EUROS_QUE_FAN_MIRAR) {
    return;
  }

  avisos.push('Possible activitat esportiva de pagament elevat (' + maxim +
    ' €): comproveu si és una entitat o un negoci.');
}

// ------------------------------------------------------------
// L'import en euros més alt que hi hagi dins d'un text, o 0 si no n'hi ha
// cap. Els cèntims s'ignoren: per decidir si un preu és alt no fan res.
// ------------------------------------------------------------
function euroMesAlt(text) {
  var net = cadena(text);

  if (net === '') {
    return 0;
  }

  var maxim = 0;
  // El patró és global i guarda la posició entre crides: es reinicia sempre.
  PATRO_EUROS.lastIndex = 0;
  var trobat = PATRO_EUROS.exec(net);

  while (trobat !== null) {
    var import_ = Number(trobat[1]);
    if (import_ > maxim) {
      maxim = import_;
    }
    trobat = PATRO_EUROS.exec(net);
  }

  return maxim;
}

// ------------------------------------------------------------
// Quines paraules d'una llista surten dins d'un text ja normalitzat, com a
// paraula sencera. Sense això, «karma» sortiria dins de «karmapolice».
//
// I ATENCIÓ AMB LES HOMOGRAFIES, que la comprovació de paraula sencera no
// resol: «aura» era a la llista forta i es va haver de treure, perquè en
// francès és el futur d'«avoir» —«la fête aura lieu»— i marcava 27 de les
// 45 ofertes. Abans d'afegir un terme curt, comproveu que no sigui també
// una paraula corrent en francès.
// ------------------------------------------------------------
function paraulesTrobades(text, paraules) {
  var trobades = [];

  for (var i = 0; i < paraules.length; i++) {
    if (teParaulaSencera(text, paraules[i])) {
      trobades.push(paraules[i]);
    }
  }

  return trobades;
}

// ------------------------------------------------------------
// Si una paraula surt dins d'un text sense cap lletra enganxada ni davant ni
// darrere. El text ja ve en minúscules i sense accents, o sigui que amb l'a-z
// n'hi ha prou.
// ------------------------------------------------------------
function teParaulaSencera(text, paraula) {
  var des = text.indexOf(paraula);

  while (des !== -1) {
    var abans = des === 0 ? ' ' : text.charAt(des - 1);
    var despres = text.charAt(des + paraula.length) || ' ';

    if (!esLletra(abans) && !esLletra(despres)) {
      return true;
    }

    des = text.indexOf(paraula, des + 1);
  }

  return false;
}

// ------------------------------------------------------------
// Si un caràcter és una lletra de l'a a la z. Prou per a un text normalitzat.
// ------------------------------------------------------------
function esLletra(caracter) {
  return caracter >= 'a' && caracter <= 'z';
}

// --- Les peces: els camps que necessiten una decisió ------------------------

// ------------------------------------------------------------
// El títol que va a producció. Ve de `SyndicObjectName`, en francès i en
// majúscules, i surt tal qual (vegeu el §«QUATRE COSES» de la capçalera).
// ------------------------------------------------------------
// Es neteja amb textDeHtml() i NO amb textDeCamp(): `SyndicObjectName` és un
// camp de text pla, no en porta cap etiqueta francesa al davant, i passar-hi
// el patró d'etiquetes escapçaria qualsevol títol que dugui dos punts
// («FESTIVAL : LES NUITS DE…» es quedaria en «LES NUITS DE…»).
//
// SENSE AVÍS DES DEL 30 DE SETEMBRE DE 2026. Abans en posava un («cal
// traduir-lo»), escrit aquí, abans de la traducció, i que ningú no esborrava
// després: sortia a totes les files, també a les ben traduïdes. Qui sap si la
// fila s'ha traduït és el pas 7 bis d'eines/sincronitza-programada.js, i
// l'avís que toca l'escriu posaAvisDeTraduccio(), quan ja ho ha intentat.
function titolDeProduccio(oferta) {
  return textDeHtml(cadena(oferta.SyndicObjectName));
}

// ------------------------------------------------------------
// Les tres dates de l'esquema. La classificació contigu/periòdic la fa
// classificaDates() d'eines/adt66-sincronitza.js, que és qui té la regla del
// §3 bis de NOTES.md: aquí NO es reimplementa res, només es crida i s'hi
// afegeix l'avís que li toca al curador.
//
// Un acte periòdic es publica com un sol dia —la propera ocurrència— i els
// altres dies es perden: és una pèrdua real, deliberada i documentada. El
// curador ha de saber que aquella fila no diu tots els dies de l'acte.
//
// UNA EXPOSICIÓ NO ÉS CAP ACTE PERIÒDIC (D-33). Que tanqui els dilluns no la fa
// de dies solts: dura fins al darrer dia. Se'n publica l'interval sencer, i el
// curador rep l'avís de mirar quins dies tanca. Si l'oferta en porta diverses
// èpoques, l'interval és el d'ara (tramActual(), D-38).
// ------------------------------------------------------------
function datesDeProduccio(oferta, categoria, avisos) {
  var dates = sincronitza.datesDeLoferta(oferta);
  if (categoria === 'Exposició') {
    dates = sincronitza.datesDObertura(oferta);
  }

  if (dates.length === 0) {
    avisos.push('L\'oferta de l\'ADT66 no porta cap data llegible al camp TRI.');
    return { data_inici: '', data_fi: '', hora: '', tipus: 'contigu', quantes: 0 };
  }

  var classificacio = sincronitza.classificaDates(dates);

  var diaObert = classificacio.dataInici;
  var quantes = dates.length;

  var tram = null;
  if (classificacio.tipus === 'dispers' && categoria === 'Exposició') {
    tram = sincronitza.tramActual(dates, FORAT_MAXIM_EXPOSICIO);
  }
  if (tram !== null && tram.inici !== tram.final) {
    classificacio = { tipus: 'exposicio', dataInici: tram.inici, dataFi: tram.final };
    quantes = tram.quantes;
    avisos.push('Exposició: l\'ADT66 en diu ' + quantes + ' dies oberts dins d\'aquest interval. Mireu quins dies tanca.');
  }

  if (classificacio.tipus === 'dispers' && classificacio.dataInici !== '') {
    avisos.push('L\'acte es fa ' + dates.length + ' dies escampats: només se\'n publica la propera ocurrència, i els altres dies no hi surten.');
  }

  if (classificacio.tipus !== 'exposicio') {
    avisaDePeriodeLlarg(oferta, classificacio, avisos);
  }

  if (classificacio.tipus === 'dispers' && classificacio.dataInici === '') {
    // Amb el darrer dia, i no amb la data buida, filtraCandidats() veu que ja ha
    // passat. Si encara hi ha un període obert (un joc de cartes de tot l'any) la
    // data queda buida, i la fila arriba al curador: en dubte, s'encua.
    avisos.push('Totes les ' + dates.length + ' dates de l\'acte són passades.');
    if (!sincronitza.tePeriodeObert(oferta)) {
      var darrerDia = dates[dates.length - 1];
      classificacio = { tipus: 'dispers', dataInici: darrerDia, dataFi: darrerDia };
    }
  }

  return {
    data_inici: classificacio.dataInici,
    data_fi: classificacio.dataFi,
    hora: sincronitza.horaDeLoferta(oferta, diaObert),
    diaObert: diaObert,
    tipus: classificacio.tipus,
    quantes: quantes
  };
}

// ------------------------------------------------------------
// Un període de més d'un mes que no és cap exposició pot ser un mercat de cada
// setmana o una fira de Nadal, i el flux no ho diu. En surt el primer dia, i el
// curador rep el període sencer per decidir-ho.
// ------------------------------------------------------------
function avisaDePeriodeLlarg(oferta, classificacio, avisos) {
  var periodes = sincronitza.periodesDeLoferta(oferta);
  for (var i = 0; i < periodes.length; i++) {
    if (periodes[i].inici === classificacio.dataInici && periodes[i].final > classificacio.dataFi) {
      avisos.push('L\'ADT66 diu del ' + periodes[i].inici + ' al ' + periodes[i].final +
        ', i aquí només hi ha el primer dia. Si es fa cada dia, poseu-hi la data de fi; si no, la periodicitat.');
      return;
    }
  }
}

// ------------------------------------------------------------
// El lloc de l'acte. Primer el nom del local, de `COMMUNLIEU`; si ve buit
// (l'ADT66 hi posa sovint un espai sol), l'adreça postal de `DETAILADRESSE`
// de recanvi; si tampoc n'hi ha, cadena buida. Tots dos camps passen per
// textDeCamp(): fora l'HTML, les entitats, l'etiqueta «Lieu :» i els espais
// de sobra. No s'hi afegeix mai ni el poble ni el codi postal.
// ------------------------------------------------------------
function llocDeProduccio(oferta) {
  var lloc = enUnaLinia(textDeCamp(oferta.COMMUNLIEU));
  if (lloc !== '') {
    return lloc;
  }
  return enUnaLinia(textDeCamp(oferta.DETAILADRESSE));
}

// ------------------------------------------------------------
// Un text de més d'una línia («Palais des Congrès», «Place Armand Lanoux»),
// en una de sola i separat per comes. Amb el salt, el camp del curador
// n'enganxava les paraules.
// ------------------------------------------------------------
function enUnaLinia(text) {
  return text.replace(/[\s,]*\n[\s,]*/g, ', ');
}

// ------------------------------------------------------------
// La descripció francesa, de `DETAILDESCRIPTIF`. Ve amb HTML i amb
// «Descriptif de la manifestation :» al davant; totes dues coses fora. La
// banda catalana queda buida, i SENSE AVÍS pel mateix motiu que el títol
// (vegeu titolDeProduccio()): l'avís de traducció l'escriu el pas 7 bis.
// ------------------------------------------------------------
function descripcioDeProduccio(oferta) {
  return textDeCamp(oferta.DETAILDESCRIPTIF);
}

// ------------------------------------------------------------
// La comarca. Cap dels 35 camps del flux no la porta —no és una divisió que
// l'administració francesa faci servir—, o sigui que es deduïx del municipi
// amb eines/comarca-per-poble.js. Deduir-la no és cap suposició: el municipi
// determina la comarca del tot.
//
// FINS AL 31 D'AGOST DE 2026 AQUÍ NO ES DEDUÏA RES: no hi havia taula, el
// camp quedava "" a TOTES les files d'aquest canal i s'avisava el curador
// perquè la posés a mà. Ara la taula existeix i l'avís només surt quan el
// poble no hi és, que al flux d'aquell dia no és cap municipi de 125.
//
// Passa igualment per valorPermes() perquè totes les vies d'entrada coerceixin
// l'enum de la mateixa manera: obtenComarca() ja torna un dels cinc valors o
// "", però la coerció és la mateixa a tot arreu i no s'ha de saltar aquí.
// ------------------------------------------------------------
function comarcaDeProduccio(municipi, avisos) {
  var comarca = segura.valorPermes(comarques.obtenComarca(municipi), segura.COMARCA_VALUES);

  if (comarca === '') {
    avisos.push('El municipi «' + municipi + '» no és a la taula de comarques: cal posar la comarca a mà, o la fila no sortirà al filtre per comarca.');
  }

  return comarca;
}

// ------------------------------------------------------------
// La categoria. Sis passos, en aquest ordre exacte, i l'ordre és tot:
//
//   1. El títol, quan diu una cosa que `RechercheTYPE` no pot dir: el forum
//      d'associacions, i el joc de club quan l'oferta porta `Jeux`.
//   2. La taula directa, valor per valor; mana el primer que tingui calaix.
//   3. `Jeux` sense patró reconegut al títol -> buida, amb nota.
//   4. Un dels vuit valors que no s'autoclassifiquen -> buida, amb nota.
//   5. `Spectacle` o `Festival` tots sols -> Teatre, amb nota.
//   6. Res de tot això -> buida, amb nota.
//
// PER QUÈ EL TÍTOL VA PRIMER. Dels 45 casos de `Jeux`, uns quants porten
// també un valor de la taula directa: «CONCOURS DE PÉTANQUE À RIGARDA» ve
// amb `Jeux,Pratique sportive encadrée`. Si la taula manés, la petanca
// acabaria a Esports, i l'encàrrec diu que la petanca és Vida associativa.
// Per als 40 forums d'associacions és el mateix: cap dels seus valors
// (`Salon`, `Portes ouvertes`, `Rassemblement / réunion`, `Vide-grenier`) no
// diu què és, i un d'ells el faria Mercat.
//
// PER QUÈ EL PAS 3 VA DESPRÉS DE LA TAULA I NO ABANS. Hi ha ofertes com
// «Concert,Jeux,Spectacle» on `Jeux` és una etiqueta secundària d'un
// concert. Si `Jeux` decidís abans que la taula, un concert quedaria buit.
//
// PER QUÈ EL PAS 4 VA ABANS DEL 5. «Salon,Spectacle» existeix al flux (2
// ofertes). La lletra de l'encàrrec diu que `Spectacle` tot sol, «sense cap
// altre valor reconegut», cau a Teatre; i `Salon` no és cap valor reconegut.
// Però un saló amb espectacle és un saló, i posar-lo a Teatre seria just la
// endevinalla que la llista dels vuit vol evitar. Mana la llista dels vuit i
// la fila va a revisió. ÉS UNA INTERPRETACIÓ, no la lletra: si es vol l'altra,
// s'intercanvien els dos blocs i prou.
//
// I HI HA UN SETÈ PAS QUE NO ÉS AQUÍ. El tema infantil de `COMMUNTHEME`
// s'aplica a sobre del que decideixi aquesta funció, i viu a part, a
// categoriaPerTemaInfantil(): aquí es resol la FORMA de l'acte, allà el
// PÚBLIC. Aquesta funció no sap res del tema, i és a posta —dues preguntes
// diferents, dos camps del flux diferents, dues funcions.
//
// La categoria de producció és UNA, no una llista.
// ------------------------------------------------------------
function categoriaDeProduccio(valor, titol, avisos) {
  var clauTitol = normalitzaText(titol);
  var tipus = tipusReconeguts(valor);

  // 1. El títol, per damunt de tot.
  if (clauTitol.indexOf(PATRO_FORUM) !== -1 &&
      clauTitol.indexOf(PATRO_ASSOCIACIONS) !== -1) {
    return 'Vida associativa';
  }
  if (tipus.teJeux && tePatro(clauTitol, PATRONS_JOC_DE_CLUB)) {
    return 'Vida associativa';
  }

  // 2. La taula directa.
  if (tipus.categoria !== '') {
    return tipus.categoria;
  }

  // 3. `Jeux` que no és cap joc de club.
  if (tipus.teJeux) {
    if (tePatro(clauTitol, PATRONS_JOC_COMERCIAL)) {
      avisos.push('Ve marcada «Jeux» i el títol sembla una activitat comercial: la categoria queda buida a posta. Decidiu-la a mà, o deixeu la fila fora.');
    } else {
      avisos.push('Ve marcada «Jeux» sense cap patró de joc de club al títol: la categoria queda buida. Si és un joc d\'entitat, és Vida associativa; si és un negoci, la fila no hi entra.');
    }
    return '';
  }

  // 4. Els vuit que no s'autoclassifiquen mai.
  if (tipus.senseCalaix.length > 0) {
    avisos.push('La categoria queda buida a posta: «' + tipus.senseCalaix.join('», «') + '» no s\'autoclassifica i l\'ha de decidir el curador.');
    return '';
  }

  // 5. La co-etiqueta tota sola.
  if (tipus.coetiqueta !== '') {
    avisos.push('Ve marcada només «' + tipus.coetiqueta + '», que no diu de què va: es posa Teatre per defecte. Comproveu-ho.');
    return 'Teatre';
  }

  // 6. Res.
  if (cadena(valor) !== '') {
    avisos.push('La categoria «' + cadena(valor) + '» no té equivalent entre les tretze: queda buida.');
  }
  return '';
}

// ------------------------------------------------------------
// Llegeix el `RechercheTYPE` sencer d'una oferta i en torna els quatre
// senyals que el pas de decisió necessita, tots alhora:
//
//   categoria    la primera de la taula directa, o "" si no n'hi ha cap
//   senseCalaix  els valors dels vuit que no s'autoclassifiquen, pel seu nom
//   coetiqueta   «Spectacle» o «Festival» si n'hi ha, o ""
//   teJeux       si l'oferta ve marcada «Jeux»
//
// Es fa en una passada perquè els quatre surten de la mateixa llista i
// recórrer-la quatre vegades no diria res més.
// ------------------------------------------------------------
function tipusReconeguts(valor) {
  var senyals = {
    categoria: '',
    senseCalaix: [],
    coetiqueta: '',
    teJeux: false
  };

  var text = cadena(valor);
  if (text === '') {
    return senyals;
  }

  var trossos = text.split(SEPARADOR_TIPUS);

  for (var i = 0; i < trossos.length; i++) {
    var clau = normalitzaText(trossos[i]);
    if (clau === '') {
      continue;
    }

    if (clau === TIPUS_JEUX) {
      senyals.teJeux = true;
      continue;
    }
    if (TIPUS_SENSE_CALAIX[clau] !== undefined) {
      senyals.senseCalaix.push(TIPUS_SENSE_CALAIX[clau]);
      continue;
    }
    if (TIPUS_COETIQUETA[clau] !== undefined) {
      if (senyals.coetiqueta === '') {
        senyals.coetiqueta = TIPUS_COETIQUETA[clau];
      }
      continue;
    }
    // Una font que ja escrigui el vocabulari bo ha de poder passar directa.
    if (senyals.categoria === '') {
      senyals.categoria = categoriaDunTros(trossos[i]);
    }
  }

  return senyals;
}

// ------------------------------------------------------------
// Un sol valor de `RechercheTYPE` traduït a una de les tretze, o "" si no en
// té cap. Primer es prova el vocabulari bo, després la taula del francès.
// ------------------------------------------------------------
function categoriaDunTros(tros) {
  var net = cadena(tros);

  if (net === '') {
    return '';
  }

  var directa = segura.valorPermes(net, segura.CATEGORIA_VALUES);
  if (directa !== '') {
    return directa;
  }

  var traduida = CATEGORIES_ADT66[normalitzaText(net)] || '';

  return segura.valorPermes(traduida, segura.CATEGORIA_VALUES);
}

// ------------------------------------------------------------
// El públic mana sobre la forma, tret de la música: si `COMMUNTHEME` diu «Pour enfant» o
// «Conte», la categoria passa a Activitat infantil, tant se val què hagués
// donat `RechercheTYPE`.
//
// UNA sola excepció, la Música (D-36): l'ADT66 posa «Pour enfant» a concerts i
// balls oberts a tothom, i qui busca música no els trobava. Es queda Música, i
// la nota diu que la font el dona per a criatures. Si hi havia Taller o Teatre,
// hi passa per damunt
// igual. És a posta —una regla amb precedències condicionals no es pot
// llegir d'un cop— i és REVERSIBLE: quan desplaça una categoria que deia
// alguna cosa, ho escriu a la nota amb el valor desplaçat, i el curador el
// torna a posar amb un clic si l'acte no era infantil.
//
// Si `RechercheTYPE` no donava res, no hi ha res desplaçat i no cal cap avís:
// la regla omple un buit, no discuteix amb ningú.
//
// Torna la categoria que ha de quedar. No toca la fila: qui la crida hi
// assigna el resultat.
// ------------------------------------------------------------
function categoriaPerTemaInfantil(categoria, campTema, avisos) {
  if (!temaEsInfantil(campTema)) {
    return categoria;
  }

  // Ja hi era: no s'ha desplaçat res i no hi ha res a dir.
  if (categoria === CATEGORIA_INFANTIL) {
    return CATEGORIA_INFANTIL;
  }

  if (categoria === CATEGORIA_MUSICA) {
    avisos.push('L\'ADT66 el dona per a criatures; s\'ha deixat a Música.');
    return CATEGORIA_MUSICA;
  }

  if (categoria !== '') {
    avisos.push('Categoria per tema infantil; RechercheTYPE deia: ' + categoria);
  }

  return CATEGORIA_INFANTIL;
}

// ------------------------------------------------------------
// Si el `COMMUNTHEME` d'una oferta porta cap dels temes infantils. El camp ve
// com a HTML i amb l'etiqueta francesa al davant («<strong><br />Thème
// :</strong> Artisanat, Pour enfant»): textDeCamp() treu totes dues coses, i
// després es parteix per comes i es compara TROS SENCER contra la llista.
// ------------------------------------------------------------
function temaEsInfantil(campTema) {
  var text = textDeCamp(campTema);

  if (text === '') {
    return false;
  }

  var trossos = text.split(SEPARADOR_TEMES);

  for (var i = 0; i < trossos.length; i++) {
    var clau = normalitzaText(trossos[i]);
    if (TEMES_INFANTILS.indexOf(clau) !== -1) {
      return true;
    }
  }

  return false;
}

// ------------------------------------------------------------
// La regla conservadora de la Q1: `periodicitat` de la fila. Mateix
// mecanisme que temaEsInfantil() —es parteix `COMMUNTHEME` per comes i es
// compara TROS SENCER, mai com a subcadena—, però amb una llista d'un sol
// valor i sense tocar la categoria. Si cap tros no hi coincideix, buida: la
// omple el curador (regla 3 de NOTES.md, «Activitats permanents (periodicitat)»).
// ------------------------------------------------------------
function periodicitatDeProduccio(campTema) {
  var text = textDeCamp(campTema);

  if (text === '') {
    return '';
  }

  var trossos = text.split(SEPARADOR_TEMES);

  for (var i = 0; i < trossos.length; i++) {
    var clau = normalitzaText(trossos[i]);
    if (TEMES_PERIODICITAT_SETMANAL.indexOf(clau) !== -1) {
      return PERIODICITAT_SETMANAL;
    }
  }

  return '';
}

// ------------------------------------------------------------
// Si un text ja normalitzat conté algun dels patrons de la llista.
// ------------------------------------------------------------
function tePatro(text, patrons) {
  if (text === '') {
    return false;
  }
  for (var i = 0; i < patrons.length; i++) {
    if (text.indexOf(patrons[i]) !== -1) {
      return true;
    }
  }
  return false;
}

// ------------------------------------------------------------
// La clau de cerca de tot el que es compara amb un patró: minúscules, sense
// accents, amb els apòstrofs corbats passats a rectes i els espais repetits a
// un. El francès del flux escriu «Visite guidée» i «VISITE GUIDEE» segons
// l'oferta, i el títol ve sencer en majúscules.
// ------------------------------------------------------------
function normalitzaText(valor) {
  var net = cadena(valor).toLowerCase();
  net = net.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  net = net.replace(/[\u2018\u2019]/g, "'");
  return net.replace(/\s+/g, ' ').trim();
}


// ------------------------------------------------------------
// El municipi en la forma que es publica. `Commune` ve sempre en francès i
// en majúscules («CANET-EN-ROUSSILLON»); normalitzaNom() ja treu la caixa i
// els accents, o sigui que la taula el troba igual.
//
// Si el poble no és a la taula, es passa tal com ve i s'avisa: val més
// publicar «SAINTE-MARIE» i que el curador ho corregeixi, que no pas
// inventar-se una forma catalana. És la mateixa regla que al mapeig de
// recerca.
// ------------------------------------------------------------
function municipiDeProduccio(valor, avisos) {
  if (valor === '') {
    return '';
  }

  var catalana = formaCatalana(valor);
  if (catalana !== '') {
    return catalana;
  }

  avisos.push('El municipi «' + valor + '» no és a la taula de pobles: el deixo tal com ve.');
  return valor;
}

// ------------------------------------------------------------
// La forma catalana d'un nom de poble, vingui en la llengüa que vingui.
// Torna '' si el poble no és a cap de les dues taules.
//
// DUES FONTS, I L'ORDRE MANA. Primer pobles-alies.js, que és la taula que
// existeix justament per dir quina forma es publica; després
// comarca-per-poble.js, que en porta la forma catalana com a primer element de
// cada entrada.
//
// PER QUÈ N'HI HA DUES, i no és cap descuit. Fins al 5 de setembre de 2026
// aquesta funció només mirava la taula d'àlies, i 55 dels 131 municipis d'una
// passada del flux de l'ADT66 hi arribaven en francès i en majúscules
// —«SAINTE-MARIE-LA-MER», «LE BARCARES», «TAURINYA»— tot i que el
// projecte ja en tenia la forma catalana escrita a l'altra taula
// («Santa Maria la Mar», «El Barcarès», «Taurinyà»). No hi faltaven noms:
// hi faltava la consulta.
//
// NO ES FUSIONA RES. Són dos diccionaris i es miren l'un darrere l'altre. Cap
// nom no es copia d'una taula a l'altra, i no n'hi ha cap de tercera: qui
// vulgui afegir un poble continua tenint dos llocs on mirar i un de sol on
// escriure'l. Comprovat el 5 de setembre de 2026 que cap poble no surt a les
// dues taules amb formes catalanes DIFERENTS, o sigui que avui la precedència
// no tapa cap desacord; el dia que en tapi un, el que mana és pobles-alies.js.
// ------------------------------------------------------------
function formaCatalana(nom) {
  var clau = pobles.normalitzaNom(nom);
  if (clau === '') {
    return '';
  }

  if (MAPA_ALIES[clau]) {
    return MAPA_ALIES[clau];
  }

  return MAPA_COMARQUES[clau] || '';
}

// ------------------------------------------------------------
// Munta el diccionari «forma normalitzada -> forma catalana que es publica»
// a partir de pobles-alies.js. Les dues llengües hi apunten, i totes dues
// porten a la primera columna de la taula, que és la catalana.
// ------------------------------------------------------------
function construeixMapaDAlies() {
  var mapa = {};

  for (var i = 0; i < pobles.POBLES_ALIES.length; i++) {
    var parell = pobles.POBLES_ALIES[i];
    mapa[pobles.normalitzaNom(parell[0])] = parell[0];
    mapa[pobles.normalitzaNom(parell[1])] = parell[0];
  }

  return mapa;
}

// ------------------------------------------------------------
// El mateix diccionari, però a partir de la taula de comarca-per-poble.js.
// Allà cada entrada és una llista de formes del mateix poble i la PRIMERA és
// la catalana: n'hi ha que en porten dues —el francès, quan el poble no és a
// pobles-alies.js— i alguna que en porta tres, de comunes reanomenades.
// Totes les formes hi apunten, i totes porten a la primera.
// ------------------------------------------------------------
function construeixMapaDeComarques() {
  var mapa = {};
  var comarquesAmbPobles = Object.keys(comarques.POBLES_PER_COMARCA);

  for (var i = 0; i < comarquesAmbPobles.length; i++) {
    var llista = comarques.POBLES_PER_COMARCA[comarquesAmbPobles[i]];

    for (var j = 0; j < llista.length; j++) {
      var formes = llista[j];

      for (var k = 0; k < formes.length; k++) {
        mapa[pobles.normalitzaNom(formes[k])] = formes[0];
      }
    }
  }

  return mapa;
}

// Els dos diccionaris es munten un sol cop, en carregar el fitxer.
var MAPA_ALIES = construeixMapaDAlies();
var MAPA_COMARQUES = construeixMapaDeComarques();


// --- Les peces: treure l'adreça d'un camp HTML ------------------------------

// ------------------------------------------------------------
// L'`href` del primer `<a>` d'un camp, o "" si no n'hi ha cap. `DETAILSITEWEB`
// arriba com `<a href='https://…' target='_blank'>…</a>`, amb cometes simples,
// i a 898 de 1 504 ofertes arriba a `null` de debò.
//
// DECISIÓ TANCADA (§2 ter de NOTES.md, «El flux de l'ADT66»): `font_url` és això i
// prou. És el web de l'ORGANITZADOR, no cap fitxa de l'ADT66 —no n'hi ha cap
// de construïble des del SyndicObjectID—, i no hi ha cap altra `font_url`
// disponible en tot el flux.
// ------------------------------------------------------------
function adrecaDeEnllac(camp) {
  var html = cadena(camp);

  if (html === '') {
    return '';
  }

  var trobat = html.match(/<a\b[^>]*\bhref\s*=\s*("([^"]*)"|'([^']*)')/i);

  if (trobat === null) {
    return adrecaNua(html);
  }

  return cadena(trobat[2] === undefined ? trobat[3] : trobat[2]);
}

// ------------------------------------------------------------
// L'`src` de la primera `<img>` d'un camp, o "" si no n'hi ha cap.
// `LISTINGPHOTO` arriba com `<img src="http://cdt66.media.tourinsoft.eu/…" />`.
//
// L'adreça es copia TAL COM VE, amb el `?width=150&height=120` inclòs. No
// s'hi toca res a posta: qui desfà el retall és variantsDeCartell(), a
// curador-cua.js, que sap que l'adreça sense paràmetres dona
// l'original. Aquí no es decideix res sobre imatges.
// ------------------------------------------------------------
function adrecaDeImatge(camp) {
  var html = cadena(camp);

  if (html === '') {
    return '';
  }

  var trobat = html.match(/<img\b[^>]*\bsrc\s*=\s*("([^"]*)"|'([^']*)')/i);

  if (trobat === null) {
    return adrecaNua(html);
  }

  return cadena(trobat[2] === undefined ? trobat[3] : trobat[2]);
}

// ------------------------------------------------------------
// L'adreça d'un camp que porta l'URL sense cap etiqueta al voltant. És el
// recanvi de les dues funcions de dalt: si algun dia el flux deixés de posar
// l'HTML, el valor continuaria servint. Torna "" si no sembla cap adreça.
// ------------------------------------------------------------
function adrecaNua(text) {
  if (text.indexOf('<') !== -1) {
    return '';
  }
  if (text.indexOf('http') !== 0) {
    return '';
  }
  return text;
}

// ------------------------------------------------------------
// L'adreça tal com ve si pot anar a un enllaç (http o https, url-segura.js),
// o "" amb un avís si no. L'avís no copia l'adreça a posta: un text del flux
// dins nota_curador podria portar un tag [ADT66 id: …] fals. `quina` diu de
// quin camp es tracta, començant en majúscula.
// ------------------------------------------------------------
function adrecaSegura(adreca, quina, avisos) {
  if (adreca === '' || urlSegura.esUrlSegura(adreca)) {
    return adreca;
  }

  avisos.push(quina + ' no era cap adreça web (http o https): queda buit.');
  return '';
}


// --- Les peces: l'organitzador ---------------------------------------------

// ------------------------------------------------------------
// L'organitzador que es pot publicar a partir de `DETAILCONTACT`, o "". És
// l'únic camp del flux que en diu alguna cosa (NOTES.md, «El flux de
// l'ADT66»). Treu «Contacter» i la fórmula «Madame, Monsieur»; si el que queda
// és una persona, o no porta cap paraula d'entitat, torna "". El nom en
// majúscules passa a minúscules amb inicials.
// ------------------------------------------------------------
function organitzadorDeContacte(camp) {
  var text = primeraLinia(textDeCamp(camp));
  text = text.replace(/^contacter\s*:?\s*/i, '');
  text = text.replace(TRACTAMENT_GENERIC, '');

  if (TRACTAMENT_PERSONAL.test(text)) {
    return '';
  }

  text = text.split(TALL_DE_PERSONA)[0].trim();
  // «OT COLLECTIONS DE SAINT CYPRIEN»: l'oficina de turisme hi fa d'intermediària.
  text = text.replace(/^ot\s+/i, '');

  if (!portaParaulaDEntitat(text)) {
    return '';
  }
  if (text === text.toUpperCase()) {
    return nomAmbInicials(text);
  }
  return text;
}

// Si la descripció ja parla de diners o de gratuïtat, mana ella: hi ha ofertes
// marcades «gratuites» que hi diuen «Tarif : 4 €».
var PARLA_DE_PREU = /€|\beuros?\b|\btarifs?\b|gratui|entr[ée]e libre|acc[èe]s libre/i;

// ------------------------------------------------------------
// Diu si es pot escriure «Entrada gratuïta» d'una oferta (D-39): l'ADT66 la marca
// amb «Entrée gratuite : oui» i la descripció no en diu res.
// ------------------------------------------------------------
function esEntradaGratuita(ofertaWCF) {
  var oferta = ofertaWCF || {};
  if (!/\boui$/i.test(textDeCamp(oferta.DETAILFETEPAYANTE).trim())) {
    return false;
  }
  return !PARLA_DE_PREU.test(textDeCamp(oferta.DETAILDESCRIPTIF));
}

// ------------------------------------------------------------
// El contacte que es pot publicar d'una oferta: un telèfon, si no un correu, o
// "". El flux barreja entitats i particulars, i un número privat no pot sortir
// mai al web. Per això depèn de qui diu `DETAILCONTACT` que s'ha de trucar:
//   - una entitat i prou            -> el telèfon que hi hagi, o el correu
//   - una entitat i una persona, una taquilla, o ningú -> només un telèfon fix
//   - qualsevol altra cosa (una persona, un nom que no coneixem) -> res
// ------------------------------------------------------------
function contacteDeLOferta(ofertaWCF) {
  var oferta = ofertaWCF || {};
  var qui = primeraLinia(textDeCamp(oferta.DETAILCONTACT)).replace(/^contacter\s*:?\s*/i, '').trim();
  var telefon = primerTelefon(textDeCamp(oferta.DETAILTELEPHONE));
  var entitat = organitzadorDeContacte(oferta.DETAILCONTACT) !== '';

  if (entitat && !TALL_DE_PERSONA.test(qui.replace(TRACTAMENT_GENERIC, ''))) {
    return telefon || primerCorreu(textDeCamp(oferta.DETAILCOURRIEL));
  }
  if ((entitat || qui === '' || TAULELL.test(normalitzaText(qui))) && !esMobil(telefon)) {
    return telefon;
  }
  return '';
}

// ------------------------------------------------------------
// El primer telèfon francès d'un text, escrit de dues en dues xifres, o "".
// ------------------------------------------------------------
function primerTelefon(text) {
  var trobat = text.match(/(?:\+33\s?(?:\(0\)\s?)?|\b0)([1-9](?:[\s.-]?\d{2}){4})(?!\d)/);
  if (trobat === null) {
    return '';
  }
  return ('0' + trobat[1].replace(/\D/g, '')).match(/\d{2}/g).join(' ');
}

// ------------------------------------------------------------
// Diu si un telèfon ja escrit per primerTelefon() és d'un mòbil.
// ------------------------------------------------------------
function esMobil(telefon) {
  return /^0[67]/.test(telefon);
}

// ------------------------------------------------------------
// La primera adreça de correu d'un text, o "".
// ------------------------------------------------------------
function primerCorreu(text) {
  var trobat = text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/);
  if (trobat === null) {
    return '';
  }
  return trobat[0].toLowerCase();
}

// ------------------------------------------------------------
// La primera línia no buida d'un text. Hi ha contactes que l'ADT66 repeteix
// dues vegades seguides.
// ------------------------------------------------------------
function primeraLinia(text) {
  var linies = text.split('\n');

  for (var i = 0; i < linies.length; i++) {
    if (linies[i].trim() !== '') {
      return linies[i].replace(/\s+/g, ' ').trim();
    }
  }
  return '';
}

// ------------------------------------------------------------
// Si un nom porta alguna de les PARAULES_D_ENTITAT com a paraula sencera.
// ------------------------------------------------------------
function portaParaulaDEntitat(text) {
  var paraules = normalitzaText(text).split(/[^a-z]+/);

  for (var i = 0; i < paraules.length; i++) {
    if (PARAULES_D_ENTITAT.indexOf(paraules[i]) !== -1) {
      return true;
    }
  }
  return false;
}

// ------------------------------------------------------------
// «ASSOCIATION SAINT-CYPRIEN RANDO» -> «Association Saint-Cyprien Rando».
// Les PARAULES_MENUDES es queden en minúscula, tret de la primera.
// ------------------------------------------------------------
function nomAmbInicials(text) {
  var paraules = text.toLowerCase().split(' ');

  for (var i = 0; i < paraules.length; i++) {
    if (i > 0 && PARAULES_MENUDES.indexOf(paraules[i]) !== -1) {
      continue;
    }
    paraules[i] = paraules[i].replace(/(^|[-'’])(\S)/g, function (tot, abans, lletra) {
      return abans + lletra.toUpperCase();
    });
  }
  return paraules.join(' ');
}


// --- Les peces: neteja de valors --------------------------------------------

// ------------------------------------------------------------
// El text net d'un camp del flux: fora l'HTML, fora les entitats, i fora
// l'etiqueta francesa que l'ADT66 enganxa al davant («Lieu : », «Descriptif
// de la manifestation : »).
//
// Treure-la és obligatori i no és cosmètic: si es quedés, `lloc` diria
// «Lieu : au Port» i la descripció que se n'anirà a traduir començaria per
// una etiqueta de formulari que el traductor es prendria per contingut.
// ------------------------------------------------------------
function textDeCamp(camp) {
  var text = textDeHtml(cadena(camp));

  if (text === '') {
    return '';
  }

  return text.replace(ETIQUETA_FRANCESA, '').trim();
}

// ------------------------------------------------------------
// Un HTML a text pla, de la manera més tosca que serveix. És germana de la
// textDeHtml() de worker/worker.js —mateixa idea, mateixa tosquedat— amb les
// entitats accentuades del francès afegides, que al flux de l'ADT66 surten a
// cada camp (`&agrave;`, `&eacute;`, `&ecirc;`…).
//
// No pretén ser un navegador: només ha de deixar el text llegible.
// ------------------------------------------------------------
function textDeHtml(html) {
  var text = html;

  // El contingut de <script> i <style> no és text de l'oferta.
  text = text.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ');
  // Les etiquetes que de debò fan salt de línia.
  text = text.replace(/<br\s*\/?>/gi, '\n');
  text = text.replace(/<\/(p|div|li|tr|h1|h2|h3|h4|table)>/gi, '\n');
  // La resta d'etiquetes, fora.
  text = text.replace(/<[^<>]*>/g, ' '); // el `<` de dins, com a neteja-text.js
  // Les entitats amb nom que surten de debò en aquest flux.
  text = desxifraEntitats(text);
  // Les entitats numèriques, que també n'hi ha.
  text = text.replace(/&#(\d+);/g, function (tot, numero) {
    return String.fromCharCode(Number(numero));
  });
  // Espais i línies buides repetides, a un.
  text = text.replace(/[ \t]+/g, ' ');
  text = text.replace(/\n[ \t]*\n[\s]*\n+/g, '\n\n');

  return text.trim();
}

// ------------------------------------------------------------
// Les entitats HTML amb nom, desxifrades. `&amp;` va l'ÚLTIMA a posta: si es
// fes primer, un `&amp;eacute;` del text original es convertiria en
// `&eacute;` i la passada següent el desxifraria, que és inventar-se una
// lletra que no hi era.
// ------------------------------------------------------------
function desxifraEntitats(text) {
  var net = text;

  net = net.replace(/&nbsp;/gi, ' ');
  net = net.replace(/&agrave;/g, 'à');
  net = net.replace(/&acirc;/g, 'â');
  net = net.replace(/&eacute;/g, 'é');
  net = net.replace(/&egrave;/g, 'è');
  net = net.replace(/&ecirc;/g, 'ê');
  net = net.replace(/&euml;/g, 'ë');
  net = net.replace(/&icirc;/g, 'î');
  net = net.replace(/&iuml;/g, 'ï');
  net = net.replace(/&ocirc;/g, 'ô');
  net = net.replace(/&ugrave;/g, 'ù');
  net = net.replace(/&ucirc;/g, 'û');
  net = net.replace(/&ccedil;/g, 'ç');
  net = net.replace(/&oelig;/g, 'œ');
  net = net.replace(/&laquo;/g, '«');
  net = net.replace(/&raquo;/g, '»');
  net = net.replace(/&rsquo;/g, '’');
  net = net.replace(/&quot;/gi, '"');
  net = net.replace(/&lt;/gi, '<');
  net = net.replace(/&gt;/gi, '>');
  net = net.replace(/&amp;/gi, '&');

  return net;
}

// ------------------------------------------------------------
// Qualsevol valor convertit a cadena retallada. Un valor que no sigui text
// —un número, un `null` de debò, un camp absent— és "" (§4 de CLAUDE.md).
// El flux en porta de `null` de debò a `DETAILSITEWEB`, 898 de 1 504.
// ------------------------------------------------------------
function cadena(valor) {
  if (valor === undefined || valor === null) {
    return '';
  }
  if (typeof valor !== 'string') {
    return String(valor).trim();
  }
  return valor.trim();
}


// --- Les peces: la metadada -------------------------------------------------

// ------------------------------------------------------------
// Tot el que NO pot anar als camps de producció, agrupat per què és. Té la
// forma `font`, `dates`, `descartats`, `avisos`:
//
//   font        d'on surt l'oferta i quan la va tocar l'ADT66
//   dates       què n'ha dit classificaDates(): quantes n'hi havia i si
//               l'acte és continu o periòdic. És la traça de per què
//               `data_inici` i `data_fi` han sortit com han sortit.
//   descartats  valors reals que producció no té on posar. NO són brossa:
//               el telèfon, el correu, l'adreça, el programa i les altres
//               fotos algun dia podrien fer falta i aquí no es perden.
//   avisos      les notes que ha generat aquest mateix mapeig
//
// ON VIU AIXÒ: encara no està decidit. Aquesta funció no ho resol a posta.
// ------------------------------------------------------------
function metadadadesDeProduccio(oferta, quan, avisos) {
  return {
    font: {
      proveidor: 'ADT66',
      syndic_object_id: cadena(oferta.SyndicObjectID),
      actualitzat: cadena(oferta.Updated),
      publicat: cadena(oferta.Published),
      tipus_objecte: cadena(oferta.ObjectTypeName),
      estructura: nomDeLestructura(oferta.Structure)
    },
    dates: {
      quantes: quan.quantes,
      tipus: quan.tipus
    },
    descartats: {
      latitud: cadena(oferta.GmapLatitude),
      longitud: cadena(oferta.GmapLongitude),
      adreca: textDeCamp(oferta.DETAILADRESSE),
      municipi_amb_codi: textDeCamp(oferta.DETAILCOMMUNE),
      resum_curt: textDeCamp(oferta.ACCROCHE150),
      resum_llistat: textDeCamp(oferta.LISTINGACCROCHE),
      programa: textDeCamp(oferta.DETAILPROGRAMME),
      telefon: textDeCamp(oferta.DETAILTELEPHONE),
      correu: textDeCamp(oferta.DETAILCOURRIEL),
      de_pagament: textDeCamp(oferta.DETAILFETEPAYANTE),
      foto_detall: adrecaDeImatge(oferta.DETAILPHOTO),
      foto_detall_diapo: adrecaDeImatge(oferta.DETAILPHOTO_DIAPO),
      foto_llistat_diapo: adrecaDeImatge(oferta.LISTINGPHOTO_DIAPO),
      tema: cadena(oferta.COMMUNTHEME),
      categoria_adt66: cadena(oferta.COMMUNCATEGORIE),
      tipus_adt66: cadena(oferta.COMMUNTYPE),
      nom_comun: cadena(oferta.COMMUNNOM),
      camp_sistema: cadena(oferta.CHAMPSYSTEME)
    },
    avisos: avisos
  };
}

// ------------------------------------------------------------
// El nom de l'oficina de turisme que ha entrat l'oferta. NO va a
// `associacio`: l'oficina no és qui organitza l'acte, i posar-l'hi seria dir
// que l'acte és seu.
// ------------------------------------------------------------
function nomDeLestructura(estructura) {
  if (!estructura) {
    return '';
  }
  return cadena(estructura.Name);
}


// --- El que surt d'aquest fitxer --------------------------------------------
// Només la funció, i organitzadorDeContacte(), que és la regla que va netejar
// també les files ja escrites (ENC-014); la resta de peces són seves.
// L'exportació NO connecta res: aquest fitxer continua sense llegir ni
// escriure enlloc; el crida eines/sincronitza-programada.js.

module.exports = {
  mapejaOfertaADT66: mapejaOfertaADT66,
  organitzadorDeContacte: organitzadorDeContacte,
  contacteDeLOferta: contacteDeLOferta,
  esEntradaGratuita: esEntradaGratuita,
  AVIS_TOT_EL_DIA: AVIS_TOT_EL_DIA
};


// --- Proves des del terminal ------------------------------------------------
// Tot el que ve a partir d'aquí és per poder exercitar la funció a mà. No
// forma part de la peça i no s'ha de copiar enlloc.
//
// CAP PROVA NO TOCA LA XARXA. Les ofertes d'aquí sota estan fetes a mà a
// partir dels casos que NOTES.md, «El flux de l'ADT66», documenta de debò —el registre
// retallat del §2 bis, els dos contraexemples de la taula del §3 bis, les
// xifres de cobertura del §2 ter—, no descarregades. La forma és la del flux;
// el contingut és curt a posta perquè es pugui llegir.

// ------------------------------------------------------------
// Una data DD/MM/AAAA a uns quants dies vista, per als casos que han de
// dependre d'«avui» sense quedar caducats el mes que ve. Es fa amb UTC perquè
// només serveix per fabricar una entrada, no per decidir res.
// ------------------------------------------------------------
function dataRelativa(diesEndavant) {
  var quan = new Date(Date.now() + diesEndavant * 86400000);
  var dia = String(quan.getUTCDate()).padStart(2, '0');
  var mes = String(quan.getUTCMonth() + 1).padStart(2, '0');
  return dia + '/' + mes + '/' + quan.getUTCFullYear();
}

// ------------------------------------------------------------
// Una sèrie de dates DD/MM/AAAA separades per espais, com les escriu el camp
// `TRI`: `quantes` dates a `cadaQuants` dies de distància, començant d'aquí a
// `comenca` dies. Serveix per fabricar els casos periòdics sense haver
// d'escriure 192 dates a mà.
// ------------------------------------------------------------
function serieDeDates(comenca, cadaQuants, quantes) {
  var dates = [];
  for (var i = 0; i < quantes; i++) {
    dates.push(dataRelativa(comenca + i * cadaQuants));
  }
  return dates.join(' ');
}

// ------------------------------------------------------------
// Els casos. Cadascun comprova uns quants camps concrets del resultat, de
// manera que la bateria es pugui llegir com una taula del comportament pactat.
// ------------------------------------------------------------
function casosDeProva() {
  return [
    {
      nom: 'Dates contigües: un registre real del flux',
      entrada: {
        SyndicObjectID: 'FMALAR066FS0009D',
        SyndicObjectName: 'LES OCCASIONS DU MULTICOQUE & DU REFIT',
        TRI: '16/10/2026 17/10/2026 18/10/2026',
        COMMUNDATE: '<strong>Le 16/10/2026 De 10:00 &agrave; 19:00</strong><br />',
        Commune: 'CANET-EN-ROUSSILLON',
        COMMUNLIEU: '<strong>Lieu :</strong> au Port',
        DETAILDESCRIPTIF: '<strong>Descriptif de la manifestation :</strong> Canet-en-Roussillon devient la capitale du multicoque.',
        LISTINGPHOTO: '<img src="http://cdt66.media.tourinsoft.eu/upload/nautipole-1.jpg?width=150&height=120" />',
        DETAILSITEWEB: '<a href=\'https://www.lesoccasionsdumulticoque.com/\' target=\'_blank\'>site</a>',
        RechercheTYPE: 'Exposition,Foire',
        Updated: '2026-06-26T16:14:18'
      },
      espera: {
        id: '2026-10-16-les-occasions-du',
        titol: 'LES OCCASIONS DU MULTICOQUE & DU REFIT',
        data_inici: '2026-10-16',
        data_fi: '2026-10-18',
        hora: '10:00',
        lloc: 'au Port',
        municipi: 'Canet de Rosselló',
        categoria: 'Exposició',
        descripcio_ca: '',
        descripcio_fr: 'Canet-en-Roussillon devient la capitale du multicoque.',
        font_url: 'https://www.lesoccasionsdumulticoque.com/',
        imatge_url: 'http://cdt66.media.tourinsoft.eu/upload/nautipole-1.jpg?width=150&height=120',
        estat: 'pendent'
      },
      esperaDates: { tipus: 'contigu', quantes: 3 }
    },
    {
      nom: 'Dates contigües d\'un sol dia: data_fi igual a data_inici',
      entrada: {
        SyndicObjectID: 'FMALAR066V50MJYW',
        SyndicObjectName: 'CONCERT DE LA SAINT-JEAN',
        TRI: '24/06/2026',
        Commune: 'PRATS-DE-MOLLO-LA-PRESTE',
        RechercheTYPE: 'Concert'
      },
      espera: {
        data_inici: '2026-06-24',
        data_fi: '2026-06-24',
        municipi: 'Prats de Molló',
        categoria: 'Música',
        hora: ''
      },
      esperaDates: { tipus: 'contigu', quantes: 1 }
    },
    {
      nom: 'Dates disperses del tipus «470 dates»: mercat setmanal, 60 ocurrències',
      entrada: {
        SyndicObjectID: 'FMALAR066MARCHE01',
        SyndicObjectName: 'GRAND MARCHE HEBDOMADAIRE',
        TRI: serieDeDates(3, 7, 60),
        Commune: 'PRADES',
        RechercheTYPE: 'Marche'
      },
      espera: {
        municipi: 'Prada',
        categoria: 'Mercat'
      },
      esperaDates: { tipus: 'dispers', quantes: 60 },
      comprova: function (fila, problemes) {
        // La propera ocurrència i prou: un sol dia, i data_fi igual.
        if (fila.data_inici === '') {
          problemes.push('esperava una propera ocurrència futura i no n\'hi ha cap');
        }
        if (fila.data_fi !== fila.data_inici) {
          problemes.push('una fila periòdica ha de ser d\'un sol dia: data_fi hauria de ser data_inici');
        }
        if (fila.nota_curador.indexOf('60 dies escampats') === -1) {
          problemes.push('la nota no diu al curador que els altres dies no hi surten');
        }
      }
    },
    {
      nom: 'Dates disperses pel contraexemple del §3 bis: salt de 2, abast de 223',
      entrada: {
        SyndicObjectID: 'FMALAR066ATELIER1',
        SyndicObjectName: 'ATELIER DE MODELAGE EN INDIVIDUEL',
        // Cada dos dies durant 112 ocurrències: salt màxim 2, abast 223 dies.
        // És el cas que demostra que el salt màxim sol no serveix.
        TRI: serieDeDates(2, 2, 112),
        Commune: 'CERET',
        RechercheTYPE: 'Atelier'
      },
      espera: {
        municipi: 'Ceret',
        categoria: 'Taller'
      },
      esperaDates: { tipus: 'dispers', quantes: 112 },
      comprova: function (fila, problemes) {
        if (fila.data_fi !== fila.data_inici) {
          problemes.push('l\'abast de 223 dies havia de fer la fila d\'un sol dia');
        }
      }
    },
    {
      nom: 'Exposició que tanca dos dies per setmana: dura fins al darrer dia (D-33)',
      entrada: {
        SyndicObjectID: 'FMALAR066EXPO0001',
        SyndicObjectName: 'EXPOSITION DE PRINTEMPS',
        TRI: serieDeDates(3, 3, 40),
        Commune: 'COLLIOURE',
        RechercheTYPE: 'Exposition'
      },
      espera: { municipi: 'Cotlliure', categoria: 'Exposició' },
      esperaDates: { tipus: 'exposicio', quantes: 40 },
      comprova: function (fila, problemes) {
        var dies = (Date.parse(fila.data_fi) - Date.parse(fila.data_inici)) / 86400000;
        if (dies !== 117) {
          problemes.push('l\'exposició havia de durar 117 dies i en dura ' + dies);
        }
        if (fila.nota_curador.indexOf('40 dies oberts') === -1 || fila.nota_curador.indexOf('escampats') !== -1) {
          problemes.push('la nota no diu que cal mirar els dies de tancament');
        }
      }
    },
    {
      nom: 'Exposició que només obre un dia al mes: es continua publicant dia per dia',
      entrada: {
        SyndicObjectID: 'FMALAR066EXPO0002',
        SyndicObjectName: 'EXPOSITION DU PREMIER DIMANCHE',
        TRI: serieDeDates(3, 28, 5),
        Commune: 'PERPIGNAN',
        RechercheTYPE: 'Exposition'
      },
      espera: { categoria: 'Exposició' },
      esperaDates: { tipus: 'dispers', quantes: 5 },
      comprova: function (fila, problemes) {
        if (fila.data_fi !== fila.data_inici) {
          problemes.push('havia de sortir un sol dia');
        }
      }
    },
    {
      nom: 'Exposició amb un període per temporada: l\'interval és el d\'ara, amb l\'hora d\'ara (D-38)',
      entrada: {
        SyndicObjectID: 'FMALAR066EXPO0003',
        SyndicObjectName: 'EXPOSITION AU MUSEE',
        // L'any passat; després, d'aquí a -40 dies, a -1, i d'avui a 90.
        TRI: '01/03/2025 ' + dataRelativa(-40) + ' ' + dataRelativa(0),
        COMMUNDATE: '<strong>Du 01/03/2025 au 30/04/2025 - De 09:30 &agrave; 19:00</strong><br />' +
          '<strong>Du ' + dataRelativa(-40) + ' au ' + dataRelativa(-1) + ' - De 10:30 &agrave; 19:00</strong><br />' +
          '<strong>Du ' + dataRelativa(0) + ' au ' + dataRelativa(90) + ' - De 11:00 &agrave; 17:30</strong>',
        Commune: 'PERPIGNAN',
        RechercheTYPE: 'Exposition'
      },
      espera: { categoria: 'Exposició', hora: '11:00' },
      esperaDates: { tipus: 'exposicio', quantes: 131 },
      comprova: function (fila, problemes) {
        var dies = (Date.parse(fila.data_fi) - Date.parse(fila.data_inici)) / 86400000;
        if (dies !== 130) {
          problemes.push('l\'exposició havia de durar 130 dies i en dura ' + dies);
        }
      }
    },
    {
      nom: 'Un període curt que no és cap exposició va del primer dia al darrer (D-38)',
      entrada: {
        SyndicObjectID: 'FMALAR066FIRA0001',
        SyndicObjectName: 'SALON DU LIVRE',
        TRI: '23/01/2027',
        COMMUNDATE: '<strong>Du 23/01/2027 au 24/01/2027 &agrave;&nbsp;10:00</strong>',
        Commune: 'THUIR',
        RechercheTYPE: 'Marche'
      },
      espera: { data_inici: '2027-01-23', data_fi: '2027-01-24', hora: '10:00' },
      esperaDates: { tipus: 'contigu', quantes: 2 }
    },
    {
      nom: 'Un mercat «de l\'1 de gener al 31 de desembre» no dura tot l\'any: el primer dia i un avís (D-38)',
      entrada: {
        SyndicObjectID: 'FMALAR066MARCHE02',
        SyndicObjectName: 'MARCHE TRADITIONNEL',
        TRI: '01/01/2027',
        COMMUNDATE: '<strong>Du 01/01/2027 au 31/12/2027 - De 17:00 &agrave; 19:00</strong>',
        Commune: 'TAURINYA',
        RechercheTYPE: 'Marche'
      },
      espera: { data_inici: '2027-01-01', data_fi: '2027-01-01', hora: '17:00' },
      esperaDates: { tipus: 'contigu', quantes: 1 },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('del 2027-01-01 al 2027-12-31') === -1) {
          problemes.push('la nota no diu el període sencer');
        }
      }
    },
    {
      nom: 'Dates disperses totes passades: el darrer dia, i el filtre la descarta',
      entrada: {
        SyndicObjectID: 'FMALAR066PATRIMO1',
        SyndicObjectName: 'LE PATRIMOINE D\'ARGELES-SUR-MER',
        TRI: '06/03/2025 13/03/2025 20/03/2025 27/03/2025',
        Commune: 'ARGELES-SUR-MER',
        RechercheTYPE: 'Visite guidee'
      },
      espera: {
        data_inici: '2025-03-27',
        data_fi: '2025-03-27',
        municipi: 'Argelers',
        categoria: 'Patrimoni i tradicions'
      },
      esperaDates: { tipus: 'dispers', quantes: 4 },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('són passades') === -1) {
          problemes.push('la nota no diu que totes les dates són passades');
        }
      }
    },
    {
      nom: 'DETAILSITEWEB present: font_url és l\'href de l\'organitzador',
      entrada: {
        SyndicObjectID: 'FMALAR066ARCHIP01',
        SyndicObjectName: 'SAISON DE L\'ARCHIPEL',
        TRI: '12/11/2026',
        Commune: 'PERPIGNAN',
        DETAILSITEWEB: '<a href=\'https://www.theatredelarchipel.org/\' target=\'_blank\' rel=\'noopener\'>www.theatredelarchipel.org</a>',
        RechercheTYPE: 'Theatre'
      },
      espera: {
        font_url: 'https://www.theatredelarchipel.org/',
        municipi: 'Perpinyà',
        categoria: 'Teatre'
      }
    },
    {
      nom: 'DETAILSITEWEB a null (898 de 1 504): font_url coercit a ""',
      entrada: {
        SyndicObjectID: 'FMALAR066SENSEWEB',
        SyndicObjectName: 'FETE DU VILLAGE',
        TRI: '15/08/2026',
        Commune: 'ILLE-SUR-TET',
        DETAILSITEWEB: null,
        LISTINGPHOTO: null,
        DETAILCONTACT: null,
        COMMUNLIEU: null,
        DETAILDESCRIPTIF: null,
        RechercheTYPE: null
      },
      espera: {
        font_url: '',
        imatge_url: '',
        associacio: '',
        lloc: '',
        descripcio_fr: '',
        categoria: '',
        municipi: 'Illa'
      }
    },
    {
      nom: 'DETAILSITEWEB absent del tot: font_url també ""',
      entrada: {
        SyndicObjectID: 'FMALAR066SENSECAMP',
        SyndicObjectName: 'VIDE-GRENIER',
        TRI: '20/09/2026',
        Commune: 'THUIR',
        RechercheTYPE: 'Vide-grenier'
      },
      espera: { font_url: '', municipi: 'Tuïr', categoria: 'Mercat' }
    },
    {
      nom: 'El tag va primer, davant de tots els avisos',
      // Sense TRI a posta: és el que fa sortir un avís darrere del tag. Fins al
      // 30 de setembre de 2026 el feia sortir l'avís del títol, que ja no hi és.
      entrada: {
        SyndicObjectID: 'FMALAR066NOMES1',
        SyndicObjectName: 'CONCERT DE PRIMAVERA',
        Commune: 'ELNE',
        RechercheTYPE: 'Concert'
      },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('[ADT66 id: FMALAR066NOMES1] L\'oferta de l\'ADT66 no porta cap data') !== 0) {
          problemes.push('el tag no és al davant de tot: «' + fila.nota_curador + '»');
        }
      },
      espera: { municipi: 'Elna', categoria: 'Música' }
    },
    {
      nom: 'Hora: «De 05:00 à 23:59» és tot el dia, hora buida',
      entrada: { TRI: '01/07/2026', COMMUNDATE: 'Le 30/09/2026 De 05:00 à 23:59' },
      espera: { hora: '' }
    },
    {
      nom: 'Hora: «De 00:00 à 23:59» és tot el dia, hora buida',
      entrada: { TRI: '01/07/2026', COMMUNDATE: 'Le 30/09/2026 De 00:00 à 23:59' },
      espera: { hora: '' }
    },
    {
      nom: 'Hora: «De 06:30 à 12:00» és una franja real, es queda 06:30',
      entrada: { TRI: '01/07/2026', COMMUNDATE: 'Le 30/09/2026 De 06:30 à 12:00' },
      espera: { hora: '06:30' }
    },
    {
      nom: 'Hora: «De 07:00 à 23:59» és una franja real, es queda 07:00',
      entrada: { TRI: '01/07/2026', COMMUNDATE: 'Le 30/09/2026 De 07:00 à 23:59' },
      espera: { hora: '07:00' }
    },
    {
      nom: 'Hora: «à 05:00» és la que surt quan ningú no n\'ha posat cap: buida i amb avís',
      entrada: { TRI: '01/07/2026', COMMUNDATE: 'Le 30/09/2026 à 05:00' },
      espera: { hora: '' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('Busqueu-la al cartell') === -1) {
          problemes.push('la nota no diu al curador que falta l\'hora');
        }
      }
    },
    {
      nom: 'Hora: «De 05:00 à 18:00» tampoc no és cap hora real',
      entrada: { TRI: '01/07/2026', COMMUNDATE: 'Le 30/09/2026 De 05:00 à 18:00' },
      espera: { hora: '' }
    },
    {
      nom: 'Hora: un mercat que comença a les 06:00 la conserva',
      entrada: { TRI: '01/07/2026', COMMUNDATE: 'Le 30/09/2026 De 06:00 à 13:00' },
      espera: { hora: '06:00' }
    },
    {
      nom: 'Tot el dia: l\'avís va al final de la nota i el tag continua primer',
      entrada: {
        SyndicObjectID: 'FMALAR066TOTDIA', TRI: '01/07/2026', Commune: 'ELNE',
        COMMUNDATE: 'Le 30/09/2026 De 05:00 à 23:59'
      },
      comprova: function (fila, problemes) {
        var final = 'Horari: tot el dia segons l\'ADT66.';
        if (fila.nota_curador.indexOf('[ADT66 id: FMALAR066TOTDIA]') !== 0) {
          problemes.push('el tag no obre la nota: «' + fila.nota_curador + '»');
        }
        if (fila.nota_curador.slice(-final.length) !== final) {
          problemes.push('la nota no acaba amb l\'avís de tot el dia: «' + fila.nota_curador + '»');
        }
      },
      espera: { hora: '' }
    },
    {
      nom: 'Oferta amb SyndicObjectID i quasi res més: el tag obre la nota igual',
      entrada: { SyndicObjectID: 'FMALAR066SOL1', TRI: '01/07/2026', Commune: 'ELNE' },
      comprova: function (fila, problemes) {
        // El que aquest cas vigila és que el tag obri la cadena, també quan
        // darrere no hi ha absolutament res. Elna és a la taula de comarques,
        // o sigui que aquesta oferta no genera cap avís i la nota és el tag
        // sol. Abans de tenir la taula sempre hi havia l'avís de la comarca
        // darrere, i el cas comprovava el tag amb l'espai.
        if (fila.nota_curador.indexOf('[ADT66 id: FMALAR066SOL1]') !== 0) {
          problemes.push('el tag no obre la nota: «' + fila.nota_curador + '»');
        }
      },
      espera: { titol: '', municipi: 'Elna' }
    },
    {
      nom: 'La comarca es deduïx del municipi: ELNE -> Rosselló, sense cap avís',
      entrada: {
        SyndicObjectName: 'CONCERT A ELNA', TRI: '01/07/2026', Commune: 'ELNE',
        RechercheTYPE: 'Concert'
      },
      espera: { municipi: 'Elna', comarca: 'Rosselló', categoria: 'Música' }
    },
    {
      nom: 'Cada comarca per una mostra del flux real',
      entrada: { SyndicObjectName: 'FIRA', TRI: '01/07/2026', Commune: 'PRADES' },
      comprova: function (fila, problemes) {
        var mostres = [
          ['ARLES-SUR-TECH', 'Vallespir'],
          ['LES ANGLES', 'Capcir'],
          ['SAINTE-LEOCADIE', 'Cerdanya'],
          ['CANET-EN-ROUSSILLON', 'Rosselló'],
          ['MOLITG-LES-BAINS', 'Conflent']
        ];
        for (var i = 0; i < mostres.length; i++) {
          var resultat = mapejaOfertaADT66({
            SyndicObjectName: 'FIRA', TRI: '01/07/2026', Commune: mostres[i][0]
          });
          if (resultat.fila.comarca !== mostres[i][1]) {
            problemes.push(mostres[i][0] + ' -> «' + resultat.fila.comarca +
                           '», esperava «' + mostres[i][1] + '»');
          }
        }
      },
      espera: { comarca: 'Conflent' }
    },
    {
      nom: 'Municipi de fora de la taula de comarques: queda "" i avisa',
      // Narbona no és a cap de les cinc comarques i no hi serà mai: serveix
      // per vigilar el camí de sortida sense dependre de cap poble nostre que
      // el criteri editorial pugui acabar assignant. Aquest cas feia servir
      // MAURY fins al 31 d'agost de 2026, quan la Fenolleda va passar a
      // Rosselló i el poble va deixar de valer com a exemple.
      entrada: { SyndicObjectName: 'FIRA A NARBONA', TRI: '01/07/2026', Commune: 'NARBONNE' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('no és a la taula de comarques') === -1) {
          problemes.push('falta l\'avís de la comarca: «' + fila.nota_curador + '»');
        }
      },
      espera: { comarca: '', municipi: 'NARBONNE' }
    },
    {
      nom: 'Tota la Fenolleda va a Rosselló, no només els dos pobles d\'exemple',
      entrada: { SyndicObjectName: 'FIRA A MAURI', TRI: '01/07/2026', Commune: 'MAURY' },
      comprova: function (fila, problemes) {
        var fenolleda = ['ANSIGNAN', 'CAUDIES-DE-FENOUILLEDES', 'LE VIVIER',
                         'SAINT-MARTIN-DE-FENOUILLET', 'LATOUR-DE-FRANCE',
                         'SAINT-PAUL-DE-FENOUILLET', 'BELESTA'];
        for (var i = 0; i < fenolleda.length; i++) {
          var resultat = mapejaOfertaADT66({
            SyndicObjectName: 'FIRA', TRI: '01/07/2026', Commune: fenolleda[i]
          });
          if (resultat.fila.comarca !== 'Rosselló') {
            problemes.push(fenolleda[i] + ' -> «' + resultat.fila.comarca +
                           '», esperava «Rosselló»');
          }
        }
      },
      espera: { comarca: 'Rosselló' }
    },
    {
      nom: 'Sense SyndicObjectID: cap tag, i no és cap error de forma',
      // Sense TRI a posta, pel mateix motiu que el cas del tag de dalt: cal
      // algun avís del mapeig per veure que surt encara que no hi hagi tag.
      entrada: { SyndicObjectName: 'CONCERT SENSE ID', Commune: 'ELNE' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('[ADT66 id:') !== -1) {
          problemes.push('hi ha un tag i l\'oferta no porta cap identificador');
        }
        if (fila.nota_curador === '') {
          problemes.push('els avisos del mapeig han de sortir igualment');
        }
      }
    },
    {
      nom: 'Municipi amb àlies coneguda: es normalitza a la forma catalana',
      entrada: {
        SyndicObjectID: 'FMALAR066ALIES1',
        SyndicObjectName: 'MARCHE DE NOEL',
        TRI: '05/12/2026',
        Commune: 'SAINT-LAURENT-DE-LA-SALANQUE',
        RechercheTYPE: 'Marche'
      },
      espera: { municipi: 'Sant Llorenç de la Salanca' }
    },
    {
      nom: 'Municipi fora de la taula: passa tal qual i avisa',
      entrada: {
        SyndicObjectID: 'FMALAR066DESCONE1',
        SyndicObjectName: 'FETE LOCALE',
        TRI: '05/12/2026',
        Commune: 'QUELQUE-PART-EN-FRANCE'
      },
      espera: { municipi: 'QUELQUE-PART-EN-FRANCE' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('no és a la taula de pobles') === -1) {
          problemes.push('la nota no avisa que el municipi no es coneix');
        }
      }
    },
    {
      nom: 'Randonnée ja no cau a "": des del mapeig mesurat és Esports',
      entrada: {
        SyndicObjectID: 'FMALAR066SPORT1',
        SyndicObjectName: 'RANDONNEE DES CRETES',
        TRI: '10/05/2026',
        Commune: 'PRADES',
        RechercheTYPE: 'Randonnee,Sport'
      },
      espera: { categoria: 'Esports' }
    },
    {
      nom: 'Categoria del tot desconeguda: cau a "" amb avís',
      entrada: {
        SyndicObjectID: 'FMALAR066RAR1',
        SyndicObjectName: 'GASTRONOMIE DU CONFLENT',
        TRI: '10/05/2026',
        Commune: 'PRADES',
        RechercheTYPE: 'Gastronomie'
      },
      espera: { categoria: '' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('no té equivalent entre les tretze') === -1) {
          problemes.push('la nota no avisa de la categoria sense calaix');
        }
      }
    },
    {
      nom: 'La coma parteix «Projection, cinéma»: les dues meitats van a Cinema',
      entrada: {
        SyndicObjectID: 'FMALAR066CINE1',
        SyndicObjectName: 'CINE PLEIN AIR',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Projection, cinéma'
      },
      espera: { categoria: 'Cinema' }
    },
    {
      nom: 'La coma parteix «Randonnée, balade»: les dues meitats van a Esports',
      entrada: {
        SyndicObjectID: 'FMALAR066RAND1',
        SyndicObjectName: 'BALADE AU CANIGO',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Pratique sportive encadrée,Randonnée, balade'
      },
      espera: { categoria: 'Esports' }
    },
    {
      nom: 'Co-etiqueta: «Spectacle,Théâtre» mana el Teatre de la taula',
      entrada: {
        SyndicObjectID: 'FMALAR066SP1',
        SyndicObjectName: 'LA CANTATRICE CHAUVE',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Spectacle,Théâtre'
      },
      espera: { categoria: 'Teatre' }
    },
    {
      nom: 'Co-etiqueta: «Concert,Spectacle» va a Música, no a Teatre',
      entrada: {
        SyndicObjectID: 'FMALAR066SP2',
        SyndicObjectName: 'NIT DE JAZZ',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Concert,Spectacle'
      },
      espera: { categoria: 'Música' }
    },
    {
      nom: 'Co-etiqueta: «Festival,Projection, cinéma» va a Cinema',
      entrada: {
        SyndicObjectID: 'FMALAR066SP3',
        SyndicObjectName: 'FESTIVAL DU FILM',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Festival,Projection, cinéma'
      },
      espera: { categoria: 'Cinema' }
    },
    {
      nom: 'Co-etiqueta tota sola: «Spectacle» cau a Teatre i ho diu a la nota',
      entrada: {
        SyndicObjectID: 'FMALAR066SP4',
        SyndicObjectName: 'GRAND SPECTACLE DE NOEL',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Spectacle'
      },
      espera: { categoria: 'Teatre' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('Teatre per defecte') === -1) {
          problemes.push('la nota no diu que el Teatre és per defecte');
        }
      }
    },
    {
      nom: 'Els vuit sense calaix manen sobre la co-etiqueta: «Salon,Spectacle»',
      entrada: {
        SyndicObjectID: 'FMALAR066SAL1',
        SyndicObjectName: 'SALON DU LIVRE',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Salon,Spectacle'
      },
      espera: { categoria: '' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('Salon') === -1) {
          problemes.push('la nota no diu quin valor ha deixat la fila sense categoria');
        }
      }
    },
    {
      nom: 'Jeux amb joc de club al títol: Vida associativa, per damunt de la taula',
      entrada: {
        SyndicObjectID: 'FMALAR066JEU1',
        SyndicObjectName: 'CONCOURS DE PETANQUE A RIGARDA',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Jeux,Pratique sportive encadrée'
      },
      espera: { categoria: 'Vida associativa' }
    },
    {
      nom: 'Jeux amb escape game: buida amb nota, mai Vida associativa',
      entrada: {
        SyndicObjectID: 'FMALAR066JEU2',
        SyndicObjectName: 'ESCAPE GAME DANS LES VIGNES PAR VINO ENIGMA',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Jeux'
      },
      espera: { categoria: '' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('comercial') === -1) {
          problemes.push('la nota no diu que sembla una activitat comercial');
        }
      }
    },
    {
      nom: 'Tema «Pour enfant»: sobreescriu Taller i ho diu a la nota',
      entrada: {
        SyndicObjectID: 'FMALAR066INF1',
        SyndicObjectName: 'ATELIER CREATIF DES PETITS',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Atelier',
        COMMUNTHEME: '<strong><br />Th&egrave;me :</strong> Artisanat, Pour enfant'
      },
      espera: { categoria: 'Activitat infantil' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('RechercheTYPE deia: Taller') === -1) {
          problemes.push('la nota no diu quina categoria s\'ha desplaçat');
        }
      }
    },
    {
      nom: 'Tema «Pour enfant» en un concert: es queda Música, i ho diu a la nota',
      entrada: {
        SyndicObjectID: 'FMALAR066INF9',
        SyndicObjectName: 'CONCERT JO LA LOOSE',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Concert',
        COMMUNTHEME: '<strong><br />Th&egrave;me :</strong> Pour enfant'
      },
      espera: { categoria: 'Música' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('per a criatures') === -1) {
          problemes.push('la nota no diu que la font el dona per a criatures');
        }
      }
    },
    {
      nom: 'Lloc de dues línies: en una de sola, amb coma',
      entrada: {
        SyndicObjectID: 'FMALAR066LLOC9',
        SyndicObjectName: 'CONCERT',
        TRI: '10/05/2026', Commune: 'PRADES',
        COMMUNLIEU: '<strong>Lieu :</strong> Palais des Congr&egrave;s<br />Place Armand Lanoux'
      },
      espera: { lloc: 'Palais des Congrès, Place Armand Lanoux' }
    },
    {
      nom: 'Tema «Conte»: sobreescriu Teatre igual',
      entrada: {
        SyndicObjectID: 'FMALAR066INF2',
        SyndicObjectName: 'CONTES AU JARDIN',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Theatre',
        COMMUNTHEME: '<strong><br />Th&egrave;me :</strong> Conte, Danse'
      },
      espera: { categoria: 'Activitat infantil' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('RechercheTYPE deia: Teatre') === -1) {
          problemes.push('la nota no diu quina categoria s\'ha desplaçat');
        }
      }
    },
    {
      nom: 'Tema infantil amb RechercheTYPE buit: omple el buit i no avisa',
      entrada: {
        SyndicObjectID: 'FMALAR066INF3',
        SyndicObjectName: 'SALON DU JOUET',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: '',
        COMMUNTHEME: '<strong><br />Th&egrave;me :</strong> Pour enfant'
      },
      espera: { categoria: 'Activitat infantil' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('RechercheTYPE deia') !== -1) {
          problemes.push('avisa d\'una categoria desplaçada que no existia');
        }
      }
    },
    {
      nom: '«Cirque» i «Bande dessinée» NO són tema infantil',
      entrada: {
        SyndicObjectID: 'FMALAR066INF4',
        SyndicObjectName: 'EXPO BD ET ARTS DU CIRQUE',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Exposition',
        COMMUNTHEME: '<strong><br />Th&egrave;me :</strong> Bande dessin&eacute;e, Cirque'
      },
      espera: { categoria: 'Exposició' }
    },
    {
      nom: '«Conte» dins d\'una altra paraula del tema no compta',
      entrada: {
        SyndicObjectID: 'FMALAR066INF5',
        SyndicObjectName: 'DANSE CONTEMPORAINE',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Danse',
        COMMUNTHEME: '<strong><br />Th&egrave;me :</strong> Danse contemporaine'
      },
      espera: { categoria: 'Dansa i ball' }
    },
    {
      nom: 'Sense COMMUNTHEME la categoria de RechercheTYPE no es toca',
      entrada: {
        SyndicObjectID: 'FMALAR066INF6',
        SyndicObjectName: 'CONCERT DE PRINTEMPS',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Concert',
        COMMUNTHEME: '<font></font>'
      },
      espera: { categoria: 'Música' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('tema infantil') !== -1) {
          problemes.push('la regla del tema infantil ha saltat sense tema');
        }
      }
    },
    {
      nom: 'Jeux dins d\'un concert: la taula mana i la fila no queda buida',
      entrada: {
        SyndicObjectID: 'FMALAR066JEU3',
        SyndicObjectName: 'LES 19E JOURNEES BRASSENS A CANET',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Concert,Jeux,Spectacle'
      },
      espera: { categoria: 'Música' }
    },
    {
      nom: 'Forum d\'associacions: el títol mana sobre «Vide-grenier»',
      entrada: {
        SyndicObjectID: 'FMALAR066FOR1',
        SyndicObjectName: 'FORUM DES ASSOCIATIONS ET VIDE GRENIER',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Vide-grenier'
      },
      espera: { categoria: 'Vida associativa' }
    },
    {
      nom: 'Forum d\'associacions sense cap RechercheTYPE: igualment reconegut',
      entrada: {
        SyndicObjectID: 'FMALAR066FOR2',
        SyndicObjectName: 'FORUM DES ASSOCIATIONS THUIR 2026',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: null
      },
      espera: { categoria: 'Vida associativa' }
    },
    {
      nom: 'Rifles: Vida associativa',
      entrada: {
        SyndicObjectID: 'FMALAR066RIF1',
        SyndicObjectName: 'GRAN RIFA DE NADAL',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Rifles'
      },
      espera: { categoria: 'Vida associativa' }
    },
    {
      nom: 'Festa Major i Aplec van a Patrimoni i tradicions',
      entrada: {
        SyndicObjectID: 'FMALAR066FES1',
        SyndicObjectName: 'FESTA MAJOR DE PRATS',
        TRI: '10/05/2026', Commune: 'PRATS-DE-MOLLO-LA-PRESTE',
        RechercheTYPE: 'Festa Major,Aplec'
      },
      espera: { categoria: 'Patrimoni i tradicions' }
    },
    {
      nom: 'Senyal de nova era: un terme fort tot sol ja avisa',
      entrada: {
        SyndicObjectID: 'FMALAR066NE1',
        SyndicObjectName: 'STAGE DE REIKI ET SOINS ENERGETIQUES',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Stage / Atelier'
      },
      espera: { categoria: 'Taller' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('nova era') === -1) {
          problemes.push('no ha saltat el senyal de nova era');
        }
      }
    },
    {
      nom: 'Senyal de nova era: un sol terme feble NO avisa',
      entrada: {
        SyndicObjectID: 'FMALAR066NE2',
        SyndicObjectName: 'CONFERENCE SUR LA TRANSITION ENERGETIQUE',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Débat / Conférence'
      },
      espera: { categoria: 'Conferència' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('nova era') !== -1) {
          problemes.push('ha saltat el senyal amb un sol terme feble');
        }
      }
    },
    {
      nom: 'Senyal de nova era: «aura» dins de «restaurant» no compta',
      entrada: {
        SyndicObjectID: 'FMALAR066NE3',
        SyndicObjectName: 'REPAS AU RESTAURANT DU VILLAGE',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Marché'
      },
      espera: { categoria: 'Mercat' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('nova era') !== -1) {
          problemes.push('«aura» ha saltat dins de «restaurant»');
        }
      }
    },
    {
      nom: 'Senyal de preu: un trail de 40 euros avisa',
      entrada: {
        SyndicObjectID: 'FMALAR066PR1',
        SyndicObjectName: 'TRAIL DU CANIGO',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Trail',
        DETAILDESCRIPTIF: 'Inscription 40 euros par coureur.'
      },
      espera: { categoria: 'Esports' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('pagament elevat') === -1) {
          problemes.push('no ha saltat el senyal de preu');
        }
      }
    },
    {
      nom: 'Senyal de preu: una balada de 5 euros no avisa',
      entrada: {
        SyndicObjectID: 'FMALAR066PR2',
        SyndicObjectName: 'BALADE DU CONFLENT',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Randonnée, balade',
        DETAILDESCRIPTIF: 'Tarif 5 &euro; par personne.'
      },
      espera: { categoria: 'Esports' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('pagament elevat') !== -1) {
          problemes.push('ha saltat el senyal amb un import baix');
        }
      }
    },
    {
      nom: 'Senyal de preu: no toca cap fila que no sigui Esports',
      entrada: {
        SyndicObjectID: 'FMALAR066PR3',
        SyndicObjectName: 'CONCERT DE GALA',
        TRI: '10/05/2026', Commune: 'PRADES',
        RechercheTYPE: 'Concert',
        DETAILDESCRIPTIF: 'Places a 60 euros.'
      },
      espera: { categoria: 'Música' },
      comprova: function (fila, problemes) {
        if (fila.nota_curador.indexOf('pagament elevat') !== -1) {
          problemes.push('el senyal de preu ha saltat fora d\'Esports');
        }
      }
    },
    {
      nom: 'Categoria múltiple: mana el primer valor que té calaix',
      entrada: {
        SyndicObjectID: 'FMALAR066MULTI1',
        SyndicObjectName: 'FETE DU LIVRE',
        TRI: '10/05/2026',
        Commune: 'PRADES',
        RechercheTYPE: 'Loto,Conference'
      },
      espera: { categoria: 'Conferència' }
    },
    {
      nom: 'L\'id no s\'hereta: el SyndicObjectID no hi entra mai',
      entrada: {
        SyndicObjectID: 'FMALAR066V52X1AO',
        SyndicObjectName: 'BALL DE GITANES',
        TRI: '14/09/2026',
        Commune: 'PRATS-DE-MOLLO-LA-PRESTE',
        RechercheTYPE: 'Bal'
      },
      espera: { id: '2026-09-14-ball-de-gitanes', categoria: 'Dansa i ball' }
    },
    {
      nom: 'Les entitats i l\'etiqueta francesa surten del text',
      entrada: {
        SyndicObjectID: 'FMALAR066HTML1',
        SyndicObjectName: 'SOIREE CONTES',
        TRI: '03/10/2026',
        Commune: 'CERET',
        COMMUNLIEU: '<strong>Lieu :</strong> &agrave; la m&eacute;diath&egrave;que',
        DETAILDESCRIPTIF: '<strong>Descriptif de la manifestation :</strong> Une soir&eacute;e de contes.<br />Entr&eacute;e libre.',
        DETAILCONTACT: '<strong>Contact :</strong> Association Les Amis du Conte'
      },
      espera: {
        lloc: 'à la médiathèque',
        associacio: 'Association Les Amis du Conte'
      },
      comprova: function (fila, problemes) {
        if (fila.descripcio_fr.indexOf('Descriptif') !== -1) {
          problemes.push('l\'etiqueta francesa s\'ha quedat dins de la descripció');
        }
        if (fila.descripcio_fr.indexOf('&') !== -1) {
          problemes.push('hi ha entitats sense desxifrar a la descripció');
        }
      }
    },
    {
      nom: 'Lloc: COMMUNLIEU ple es manté, encara que hi hagi adreça',
      entrada: {
        SyndicObjectID: 'FMALAR066LLOC1',
        SyndicObjectName: 'CONCERT A LA SALLE',
        TRI: '10/10/2026',
        Commune: 'CERET',
        COMMUNLIEU: '<strong>Lieu :</strong> Salle des f&ecirc;tes',
        DETAILADRESSE: '12 rue de la Mairie'
      },
      espera: { lloc: 'Salle des fêtes' }
    },
    {
      nom: 'Lloc: COMMUNLIEU és un espai sol i l\'adreça és plena, lloc = adreça',
      entrada: {
        SyndicObjectID: 'FMALAR066LLOC2',
        SyndicObjectName: 'CONCERT AU VILLAGE',
        TRI: '10/10/2026',
        Commune: 'CERET',
        COMMUNLIEU: ' ',
        DETAILADRESSE: '12 rue de la Mairie'
      },
      espera: { lloc: '12 rue de la Mairie' }
    },
    {
      nom: 'Lloc: COMMUNLIEU és un espai sol i l\'adreça és buida, lloc = ""',
      entrada: {
        SyndicObjectID: 'FMALAR066LLOC3',
        SyndicObjectName: 'CONCERT SANS LIEU',
        TRI: '10/10/2026',
        Commune: 'CERET',
        COMMUNLIEU: ' ',
        DETAILADRESSE: ''
      },
      espera: { lloc: '' }
    },
    {
      nom: 'Lloc: l\'adreça de recanvi surt sense espais sobrants',
      entrada: {
        SyndicObjectID: 'FMALAR066LLOC4',
        SyndicObjectName: 'CONCERT A LA PLACE',
        TRI: '10/10/2026',
        Commune: 'CERET',
        COMMUNLIEU: '',
        DETAILADRESSE: '  Place de la République   '
      },
      espera: { lloc: 'Place de la République' }
    },
    {
      nom: 'Títol amb dos punts: no s\'escapça com si fos una etiqueta',
      entrada: {
        SyndicObjectID: 'FMALAR066TITOL1',
        SyndicObjectName: 'FESTIVAL : LES NUITS DE LA GUITARE',
        TRI: '18/07/2026',
        Commune: 'CERET'
      },
      espera: { titol: 'FESTIVAL : LES NUITS DE LA GUITARE' }
    },
    {
      nom: 'Oferta buida del tot: els divuit camps hi són igualment, tots ""',
      entrada: {},
      espera: {
        id: '', titol: '', data_inici: '', data_fi: '', hora: '', lloc: '',
        municipi: '', comarca: '', categoria: '', descripcio_ca: '',
        descripcio_fr: '', associacio: '', imatge_url: '', font_url: '',
        estat: 'pendent', periodicitat: ''
      }
    },
    {
      nom: 'Q1: «Marché hebdomadaire» sol dona «cada setmana»',
      entrada: {
        SyndicObjectID: 'FMALARMARCHE1',
        SyndicObjectName: 'MARCHÉ DE CÉRET',
        TRI: '05/09/2026',
        Commune: 'CERET',
        COMMUNTHEME: '<strong><br />Th&egrave;me :</strong> Marché hebdomadaire'
      },
      espera: { periodicitat: 'cada setmana' }
    },
    {
      nom: 'Q1: «Marché hebdomadaire» amb un altre tema al costat, igual',
      entrada: {
        SyndicObjectID: 'FMALARMARCHE2',
        SyndicObjectName: 'MARCHÉ FERMIER',
        TRI: '05/09/2026',
        Commune: 'CERET',
        COMMUNTHEME: '<strong><br />Th&egrave;me :</strong> Gastronomie, Marché hebdomadaire'
      },
      espera: { periodicitat: 'cada setmana' }
    },
    {
      nom: 'Q1: cap altre tema no activa la regla — «Artisanat» queda buit',
      entrada: {
        SyndicObjectID: 'FMALARMARCHE3',
        SyndicObjectName: 'MARCHÉ ARTISANAL',
        TRI: '05/09/2026',
        Commune: 'CERET',
        COMMUNTHEME: '<strong><br />Th&egrave;me :</strong> Artisanat'
      },
      espera: { periodicitat: '' }
    },
    {
      nom: 'Q1: «marché» dins d\'un altre tema no compta com a subcadena',
      entrada: {
        SyndicObjectID: 'FMALARMARCHE4',
        SyndicObjectName: 'FOIRE',
        TRI: '05/09/2026',
        Commune: 'CERET',
        COMMUNTHEME: '<strong><br />Th&egrave;me :</strong> Grand marché de Noël'
      },
      espera: { periodicitat: '' }
    },
    {
      nom: 'Q1: sense COMMUNTHEME, periodicitat buida',
      entrada: {
        SyndicObjectID: 'FMALARMARCHE5',
        SyndicObjectName: 'FIRA',
        TRI: '05/09/2026',
        Commune: 'CERET'
      },
      espera: { periodicitat: '' }
    },
    {
      nom: 'Structure no va a associacio: l\'oficina no organitza l\'acte',
      entrada: {
        SyndicObjectID: 'FMALAR066STRUCT1',
        SyndicObjectName: 'FOIRE AUX VINS',
        TRI: '11/11/2026',
        Commune: 'RIVESALTES',
        Structure: { Name: 'Office de Tourisme Rivesaltes' },
        RechercheTYPE: 'Foire'
      },
      espera: { associacio: '', municipi: 'Ribesaltes', categoria: 'Mercat' },
      comprova: function (fila, problemes, metadadades) {
        if (metadadades.font.estructura !== 'Office de Tourisme Rivesaltes') {
          problemes.push('l\'estructura no s\'ha conservat a la metadada');
        }
      }
    },
    {
      nom: 'Contacte amb una persona: el nom no arriba mai a associacio',
      entrada: {
        SyndicObjectID: 'FMALAR066CONTACTE1',
        SyndicObjectName: 'LOTO',
        TRI: '11/11/2026',
        Commune: 'CERET',
        DETAILCONTACT: '<br /><strong>Contacter</strong> Madame BONNAL Gwena&euml;lle'
      },
      espera: { associacio: '' }
    },
    {
      nom: 'Contacte sense entitat (una taquilla): associacio buida',
      entrada: {
        SyndicObjectID: 'FMALAR066CONTACTE2',
        SyndicObjectName: 'CONCERT',
        TRI: '11/11/2026',
        Commune: 'CERET',
        DETAILCONTACT: '<br /><strong>Contacter</strong>  BILLETTERIE '
      },
      espera: { associacio: '' }
    },
    {
      nom: 'Contacte «Madame, Monsieur» + entitat: es queda l\'entitat, amb inicials',
      entrada: {
        SyndicObjectID: 'FMALAR066CONTACTE3',
        SyndicObjectName: 'SARDANES',
        TRI: '11/11/2026',
        Commune: 'CERET',
        DETAILCONTACT: '<br /><strong>Contacter</strong> Madame, Monsieur SERVICE CULTURE CATALANE'
      },
      espera: { associacio: 'Service Culture Catalane' }
    },
    {
      nom: 'Contacte entitat - persona: es talla abans de la persona',
      entrada: {
        SyndicObjectID: 'FMALAR066CONTACTE4',
        SyndicObjectName: 'VIDE-GRENIER',
        TRI: '11/11/2026',
        Commune: 'CERET',
        DETAILCONTACT: '<br /><strong>Contacter</strong> ASSOCIATION PROJ\'AIDE 66 - CHANTAL DIDELOT'
      },
      espera: { associacio: 'Association Proj\'Aide 66' }
    }
  ].concat(casosDePalaldaIBanys());
}

// ------------------------------------------------------------
// Els Banys i Palaldà (abans «Amèlia les Banys»): un cas per cada forma amb què
// pot arribar el nom. Totes han de sortir com «Els Banys i Palaldà» a Vallespir,
// i «Palalda» / «Palaldà» com «Palaldà» a Vallespir. Cap resultat no pot dur
// «Banys d'Arles» sense «Palaldà», ni «Amèlia».
// ------------------------------------------------------------
function casosDePalaldaIBanys() {
  var entrades = [
    ['Amélie-les-Bains-Palalda', 'Els Banys i Palaldà'],
    ['Amélie-les-Bains', 'Els Banys i Palaldà'],
    ['Amelie-les-Bains', 'Els Banys i Palaldà'],
    ['Els Banys d\'Arles i Palaldà', 'Els Banys i Palaldà'],
    ['els Banys', 'Els Banys i Palaldà'],
    ['Palalda', 'Palaldà'],
    ['Palaldà', 'Palaldà']
  ];
  var casos = [];

  for (var i = 0; i < entrades.length; i++) {
    casos.push({
      nom: 'Palaldà i els Banys: «' + entrades[i][0] + '» -> «' + entrades[i][1] + '», Vallespir',
      entrada: { SyndicObjectName: 'FIRA', TRI: '01/07/2026', Commune: entrades[i][0] },
      espera: { municipi: entrades[i][1], comarca: 'Vallespir' },
      comprova: function (fila, problemes) {
        if (fila.municipi.indexOf('Banys d\'Arles') !== -1 && fila.municipi.indexOf('Palaldà') === -1) {
          problemes.push('«Banys d\'Arles» sense «Palaldà»: «' + fila.municipi + '»');
        }
        if (fila.municipi.indexOf('Amèlia') !== -1) {
          problemes.push('«Amèlia» ha tornat: «' + fila.municipi + '»');
        }
      }
    });
  }

  return casos;
}

// ------------------------------------------------------------
// Passa la bateria i n'escriu el resultat al terminal.
// ------------------------------------------------------------
function provaBateria() {
  var casos = casosDeProva();
  var fallades = 0;

  for (var i = 0; i < casos.length; i++) {
    var cas = casos[i];
    var resultat = mapejaOfertaADT66(cas.entrada);
    var problemes = comparaEsperat(resultat.fila, cas.espera);

    if (cas.esperaDates) {
      if (resultat.metadadades.dates.tipus !== cas.esperaDates.tipus) {
        problemes.push('dates.tipus: esperava «' + cas.esperaDates.tipus +
          '», tinc «' + resultat.metadadades.dates.tipus + '»');
      }
      if (resultat.metadadades.dates.quantes !== cas.esperaDates.quantes) {
        problemes.push('dates.quantes: esperava ' + cas.esperaDates.quantes +
          ', tinc ' + resultat.metadadades.dates.quantes);
      }
    }

    if (cas.comprova) {
      cas.comprova(resultat.fila, problemes, resultat.metadadades);
    }

    // Comprovacions que valen per a tots els casos, no només per als seus.
    problemes = problemes.concat(comprovacionsDeSempre(resultat, cas));

    if (problemes.length > 0) {
      fallades += 1;
    }

    console.log((problemes.length === 0 ? 'BÉ  ' : 'MAL ') + cas.nom);
    for (var p = 0; p < problemes.length; p++) {
      console.log('     ! ' + problemes[p]);
    }
  }

  console.log('');
  console.log(casos.length + ' casos, ' + fallades + ' fallades.');
  if (fallades > 0) {
    process.exitCode = 1;
  }
}

// ------------------------------------------------------------
// El que ha de valer per a TOTES les files, surti d'on surti l'oferta. La
// primera d'aquestes comprovacions és la que vigila el contracte del tag: si
// un dia algú afegeix un avís abans del tag, aquí es veurà de seguida, a tots
// els casos alhora i no només als que se'l miren expressament.
// ------------------------------------------------------------
function comprovacionsDeSempre(resultat, cas) {
  var problemes = [];
  var fila = resultat.fila;

  // EL TAG D'ANCORATGE VA SEMPRE PRIMER, sense excepció.
  var syndicObjectID = cadena((cas.entrada || {}).SyndicObjectID);
  if (syndicObjectID !== '') {
    var tag = '[ADT66 id: ' + syndicObjectID + ']';
    if (fila.nota_curador.indexOf(tag) !== 0) {
      problemes.push('el tag d\'ancoratge no obre nota_curador: «' + fila.nota_curador + '»');
    }
    if (identificador.extreuIdentificador(fila.nota_curador) !== syndicObjectID) {
      problemes.push('el tag no es torna a llegir sencer des de la nota');
    }
  }

  var claus = Object.keys(fila);
  if (claus.join('|') !== segura.CAMPS.join('|')) {
    problemes.push('els camps no són els divuit de l\'esquema, en ordre');
  }
  for (var k = 0; k < claus.length; k++) {
    if (typeof fila[claus[k]] !== 'string') {
      problemes.push(claus[k] + ' no és una cadena');
    }
    if (fila[claus[k]] === 'null' || fila[claus[k]] === 'undefined') {
      problemes.push(claus[k] + ' ha arribat a producció amb el text «' + fila[claus[k]] + '»');
    }
    if (fila[claus[k]].indexOf('<') !== -1) {
      problemes.push(claus[k] + ' porta HTML sense netejar: «' + fila[claus[k]] + '»');
    }
  }
  if (!/^\d{4}-\d{2}-\d{2}T/.test(fila.data_entrada)) {
    problemes.push('data_entrada no és una marca ISO');
  }
  if (fila.estat !== 'pendent') {
    problemes.push('estat hauria de ser «pendent»');
  }
  if (fila.descripcio_ca !== '') {
    problemes.push('descripcio_ca ha de sortir buida: el flux és tot en francès');
  }
  // La comarca no es comprova per valor: cap dels 35 camps no la porta, però
  // es deduïx del municipi, o sigui que depèn del poble de cada cas. El que sí
  // que ha de valer sempre és que sigui una de les cinc, o buida.
  if (fila.comarca !== '' && segura.COMARCA_VALUES.indexOf(fila.comarca) === -1) {
    problemes.push('comarca «' + fila.comarca + '» no és cap de les cinc');
  }
  if (fila.id !== '' && fila.id === syndicObjectID) {
    problemes.push('el SyndicObjectID ha sobreviscut com a id');
  }
  if (fila.data_inici !== '' && fila.data_fi === '') {
    problemes.push('hi ha data_inici i no hi ha data_fi');
  }

  return problemes;
}

// ------------------------------------------------------------
// Compara els camps que un cas vigila amb el que ha sortit de debò. Un cas
// pot no vigilar-ne cap: llavors només hi valen les comprovacions de sempre.
// ------------------------------------------------------------
function comparaEsperat(fila, espera) {
  var problemes = [];

  if (!espera) {
    return problemes;
  }

  var claus = Object.keys(espera);

  for (var i = 0; i < claus.length; i++) {
    var camp = claus[i];
    if (fila[camp] !== espera[camp]) {
      problemes.push(camp + ': esperava «' + espera[camp] + '», tinc «' + fila[camp] + '»');
    }
  }

  return problemes;
}

if (typeof process !== 'undefined' && process.argv && process.argv[1] &&
    process.argv[1].indexOf('mapeja-adt66') !== -1) {
  provaBateria();
}
