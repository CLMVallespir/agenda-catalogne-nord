# NOTES.md — la història del projecte i les lliçons

*L'únic lloc on viu el passat de «Què fas?». `CLAUDE.md` diu com és el sistema
avui; aquest fitxer diu com s'hi ha arribat, quines decisions no s'han de
reobrir i quins errors no s'han de repetir. Abans de tocar una part, llegeix-ne
les entrades. Una lliçó per entrada, amb el perquè: una nota que no diu per què
no serveix de res d'aquí sis mesos. Les que resultin falses s'esborren. Dates
sempre absolutes.*

*Tot el que les etapes anteriors van deixar al repositori —el codi d'Apps
Script, els documents de coneixement antics, els handoffs, els sondeigs, les
auditories, la canonada de recerca, les eines d'un sol ús i el pla per fases—
es va esborrar el 23 d'octubre de 2026. Ho guarda l'historial de git:
`git log --diff-filter=D --name-only -- <ruta>` diu en quin commit va marxar un
fitxer, i `git show <commit>^:<ruta>` el torna a ensenyar.*

---

## 1. Cronologia

- **Juny de 2026.** Primera versió: un full de càlcul de Google, Apps Script
  que llegia el Gmail i cridava Gemini, i el web estàtic a GitHub Pages (12 de
  juny, disseny «sang i or»). Cloudinary amb preset *unsigned* el mateix dia.
- **Juliol.** Auditoria del codi i de la seguretat del sistema Apps Script. El
  que encara s'aplica al sistema d'avui és al §6.
- **20 d'agost.** `docs/CRITERI-EDITORIAL.md`, a partir de vuit casos que
  Miquel va decidir sobre la importació de tardor.
- **27 d'agost.** `CLAUDE.md` com a constitució i un pla per fases amb una
  porta per fase. Disseny blanc-i-negre i logotip «Què fas?». `postal-mime`
  3.0.0 vendoritzat.
- **29 d'agost.** En un sol dia: `curador.html`; el Worker amb `email()`,
  `fetch()` i `scheduled()`, desplegat a mà i amb el Git Build desconnectat; i
  el tall de cinta: Apps Script arxivat, full retirat, `pendents.json` sembrat
  des del CSV del full. Primeres peces del canal de l'ADT66. `nota_curador`
  entra a l'esquema.
- **30–31 d'agost.** Dates contínues i periòdiques, detecció de retirades,
  cartells forans a Cloudinary, comarca per poble, neteja del text de font.
- **3 de setembre.** Dedup contra els fitxers (capes 1 i 2). Rebutjar passa a
  marcar. L'enum de categoria resulta viure a catorze llocs: neix
  `verifica-enum.js`.
- **4 de setembre.** Segon context d'execució: l'Action de GitHub, amb el pas
  7 bis que tradueix cada fila al català. Finestra de 30 dies.
- **8–17 de setembre.** `periodicitat`, el camp 18è i públic. Neix
  `verifica-camps.js`.
- **22 de setembre.** La quota diària de Gemini s'acaba a mitja passada: 44 de
  les 46 últimes files entren en francès.
- **30 de setembre – 1 d'octubre.** La poda treu també les `pendent`
  caducades; publicar marca la fila en lloc de treure-la; la capa 1 llegeix
  tots els tags d'una nota; exclusions per criteri polític i tastos comercials.
  Quatre eines d'un sol ús repassen els fitxers d'aquells dies.
- **3–7 d'octubre.** Protocol Claude Chat ⇄ Claude Code
  (`docs/COORDINACIO.md`), encàrrecs ENC-000 a ENC-007 (§7), decisions D-01 a
  D-05 (§2), xarxa de proves de la passada de l'Action.
- **22 d'octubre.** Cua d'escriptura a `curador.html`; les peces d'estat
  passen a `curador-cua.js`.
- **23 d'octubre.** Gemini → Claude Haiku 5.5 al Worker i a l'Action. Neteja
  de les etapes anteriors (D-06). Miquel confirma que els activadors i el Web
  App d'Apps Script, i el full, ja no hi són.
- **27 d'octubre.** Els cartells d'octubre, a Cloudinary (151 pendents, 128
  publicats). El curador copia el cartell en publicar (D-07).
- **29 d'octubre.** Revisió de seguretat. `events.json` (718 KB, 451 de 584
  actes ja passats) anava cap al límit d'1 MB de l'API de continguts: el
  curador el poda a cada publicació (D-08). Neix `url-segura.js`: cap enllaç
  que no sigui http(s), ni a l'entrada de l'ADT66 ni al web ni al curador.
- **30 d'octubre.** `filaSegura()` a les tres portes, sostre d'entrada
  (D-09), CSP al curador i al web. Miquel enganxa el Worker: hi són vius
  Claude, ENC-007, `filaSegura()` i `admetEntrada()`.
- **31 d'octubre.** Cap fila en francès a la cua (D-10). Les 34 pendents sense
  versió catalana, rebutjades.
- **11 de novembre.** Comptador de visites al web públic (D-11).
- **23 de novembre.** El Worker tradueix la descripció del formulari (D-12).
  Un correu pot donar diversos actes, i el model en veu els cartells (D-13).
- **7 de desembre.** La pestanya «Publicats que duren» del curador (D-16) i
  els avisos de l'ADT66 sobre els actes que duren (D-17).
- **25 i 26 de desembre.** Revisió de l'arquitectura sencera: quinze errades
  reproduïdes. Les proves passen soles a cada push (D-24), una sola peça llegeix
  i desa els dos fitxers (D-25), un correu que falla deixa rastre (D-26) i les
  crides a Claude de l'Action surten d'un sol mòdul (D-27). La resta de la
  revisió, a ENC-029 a ENC-032; el que s'ha deixat estar, al final del §6.
- **28 de desembre.** Una revisió externa del web, feta com a visitant. El que
  s'aguantava contra el codi i les dades és a D-35 (el web) i D-36 (l'ADT66).

---

## 2. Decisions vigents

No es reobren sense una decisió nova de Miquel. Numerades com al registre del
protocol de coordinació.

- **D-01 · 6 d'octubre de 2026 · tancada el 23 d'octubre.** La canonada de
  recerca fora de línia (cinc mòduls que no carregava ni el Worker ni
  l'Action) es va deixar en espera. El 23 d'octubre Miquel la va fer esborrar:
  no formava part del sistema viu.
- **D-02 · 6 d'octubre.** La passada de l'Action es prova des de fora: el
  rellotge es congela amb els temporitzadors simulats de `node:test` i el flux
  se substitueix des de fora. La interfície de `sincronitzaProgramada()` no
  creix per a les proves. Es reobre si la simulació del rellotge es trenca amb
  una versió de Node.
- **D-03 · 6 d'octubre, ampliada el 23.** `CLAUDE.md` és l'única descripció
  del sistema, i `NOTES.md` l'única història. Una còpia per a una eina, un
  skill o un projecte de Claude es genera a partir d'ells quan cal i no es desa
  al repositori. Va néixer perquè cinc documents més descrivien el projecte, cap
  no s'havia tocat des de setembre i el 6 d'octubre tots contradeien el codi.
- **D-04 · 7 d'octubre.** Les portes manuals són permissives a posta: qui omple
  el formulari o escriu a `agenda@` s'ha pres la molèstia, i llevat de l'espam
  i d'un bon motiu, es publica. El correu només rebutja un text buit; el
  formulari, una tramesa sense títol ni data. Una admissió única per a les dues
  portes (ARQ-04) es va tancar sense fer-se: l'asimetria és petita i el Worker
  no té xarxa de proves.
- **D-05 · 7 d'octubre.** Una `data_fi` anterior a `data_inici` és un error. A
  l'ADT66 no es pot produir (les dates surten ordenades); a les portes manuals
  no es descarta: el Worker hi posa un avís a `nota_curador`.
- **D-06 · 23 d'octubre.** Neteja de les etapes anteriors. Fora del repositori:
  `docs/arxiu/`, `docs/arxiu-google/`, `FASES.md`, els handoffs, els sondeigs,
  les auditories, `docs/DECISIONS-ARQUITECTURA.md` (ara és aquest §2), la
  canonada de recerca, les eines d'un sol ús, `importa-csv.js` i el seu CSV,
  `wrangler.jsonc` i `.assetsignore`. La regla que en queda: **no es tornen a
  fer carpetes d'arxiu.** Una eina d'un sol ús s'esborra quan el seu resultat
  és commitat; un document de feina (handoff, sondeig, informe) s'esborra quan
  el que ensenya ha passat aquí o a `CLAUDE.md`.
- **D-07 · 27 d'octubre.** El cartell es copia a Cloudinary **en publicar**,
  des de `curador.html` (`copiaCartells()`), i no abans a mà. Va néixer perquè
  `cartells-a-cloudinary.js` no s'havia tornat a llançar des de l'1 d'octubre:
  el 27, 129 dels 146 actes vius del web mostraven la miniatura de 150 px de
  l'ADT66, il·legible al visor. Un pas manual que depèn de recordar-se'n
  s'oblida. Ara la pàgina prova l'original i després la miniatura
  (`variantsDeCartell()`), i si Cloudinary no en pot copiar cap **no publica**:
  el curador ho torna a provar o buida el camp. Mai no es publica un cartell
  d'un tercer. De retruc, una fila rebutjada ja no deixa cap còpia a
  Cloudinary. L'Action continua sense tocar Cloudinary. La còpia a mà
  (`cartells-a-cloudinary.js` i els seus dos mòduls, 1 805 línies) es va
  esborrar el 26 de desembre: Miquel ja no la feia servir.
- **D-08 · 29 d'octubre.** `events.json` només guarda actes que no han
  passat. Cada publicació del curador en treu, al mateix commit, els que
  tenen l'últim dia (`data_fi`, o `data_inici` si és buida) anterior a avui
  al rellotge del navegador (`podaEventsPassats()`), i el missatge del commit
  diu quants. Va néixer perquè res no el podava: el 29 d'octubre feia 718 KB i
  creixia uns 20 KB al dia, i l'API de continguts de GitHub —l'única via per
  on el llegeixen el curador, l'Action i el digest del Worker— deixa el camp
  `content` buit per damunt d'1 MB; hi hauria arribat cap al 12-14 de
  novembre. El web ja amagava els passats, el filtre de l'Action ja no els
  ofereix, i una fila treta queda a l'historial de git. La regla de «ja ha
  passat» és una de sola, `esCaducada()` a `curador-cua.js`, i la poda de
  `pendents.json` de l'Action la crida d'allà. Es reobre si mai es vol un
  arxiu públic d'actes passats: llavors, un fitxer apart.
- **D-09 · 30 d'octubre.** Un sostre numèric a tot el que entra, en un sol
  lloc per context. Al Worker, `admetEntrada()` (`eines/admet-entrada.js`, amb
  còpia literal): com a molt **20 files per dia** entre el correu i el
  formulari, comptades a `pendents.json` (data_entrada d'avui, cap tag de
  l'ADT66 i, des del 26 de desembre, cap `font_url`: les files dels webs de les
  entitats i les càrregues a mà tancaven la porta a les associacions), i només els **20 000 primers caràcters** d'un correu van al model.
  El Worker llegeix la cua i decideix ABANS de cridar Claude: un correu no
  admès no costa res, és igualment a l'arxiu i, des del 26 de desembre, deixa un
  avís a la cua, un per dia; el formulari respon 429. A
  l'Action, el sostre de files és el pressupost de crides (300; des de D-10,
  sense clau ja no s'encua res); la baixada del flux té un minut i 20 MB, i
  cada crida a Claude dos minuts. No és cap criteri editorial i no toca D-04: no mira qui envia ni què
  diu. Va néixer de la revisió de seguretat del 29 d'octubre (una riuada de
  correus gastava el crèdit i acostava `pendents.json` al límit d'1 MB). Ús real
  mesurat: 4 files per les portes manuals des del 28 d'agost, com a molt 3 en
  un dia. Es reobre si les associacions s'hi acosten: es canvia
  `MAX_FILES_PORTES_PER_DIA` i es copia al Worker.
- **D-10 · 31 d'octubre.** De l'ADT66, a la cua només hi arriba el que Claude
  ha escrit en català: títol, `descripcio_ca` i `descripcio_fr`. Dues portes.
  Abans de cap crida, `filtraCandidats()` descarta l'oferta sense títol o amb
  menys de 9 paraules de descripció (`MIN_PARAULES_DESCRIPCIO`). Després,
  `tradueixLot()` no torna ni les declinades ni les fallades: no s'escriuen,
  no es marquen, i el flux les torna a oferir. Sense clau no s'encua res, i si
  hi havia files a traduir i cap no ho ha estat, el run surt en vermell
  (`traduccioEnVerd()`). Va néixer de la cua: el 31 d'octubre 34 de les 70
  pendents eren en francès, i de les 110 files sense versió catalana que hi
  havien entrat mai, el curador no en va publicar cap (79 rebutjades, 31
  pendents) contra 220 publicades amb traducció. El 9 surt del flux real: cap
  publicada no en tenia menys (n'hi ha de publicades amb 9 i 10), i 30 de les
  110 declinades sí. Les 34 pendents en francès es van marcar `rebutjat` el
  mateix dia, per decisió de Miquel. La resta de camps buits (`categoria`,
  `lloc`, `hora`, `associacio`) no descarten res: també falten a files
  publicades. Les portes manuals no hi passen (D-04): qui vol que hi surti un
  acte que l'ADT66 dona mig buit, l'envia. Es reobre si el curador troba a
  faltar actes descartats: es baixa el llindar.
- **D-11 · 11 de novembre.** Un comptador de visites, i res més d'analítica.
  Cloudflare Web Analytics, amb el fragment JS a `index.html`, `qui-som.html`
  i `mencions-legals.html` (no al curador). Gratuït,
  sense galetes, sense seguir cap visitant: només xifres de conjunt, que es
  consulten al tauler de Cloudflare (Analytics & Logs → Web Analytics). Fragment
  i no proxy perquè `agenda.clm.cat` va directe a GitHub Pages, sense passar
  per Cloudflare. La CSP d'`index.html` deixa carregar
  `static.cloudflareinsights.com` i enviar a `cloudflareinsights.com`; sense
  això el navegador bloqueja el comptador en silenci. Les mencions legals ho
  diuen. Va néixer perquè Miquel vol saber quanta gent consulta l'agenda.
  Compta visites a la pàgina, no quins actes es miren: comptar-ho seria seguir
  clics, i és fora d'abast (`CLAUDE.md` §8).
- **D-12 · 23 de novembre.** El formulari ja no deixa cap llengua buida.
  `completaTraduccio()`, al Worker, fa una crida a Claude
  (`PROMPT_TRADUCCIO_FORMULARI`, dues claus: `titol` i `traduccio`) que omple
  la descripció que falta i dona el títol en català; el text de l'associació
  no es toca, i el títol original queda a `nota_curador` si canvia. Es fa
  després d'`admetEntrada()` (una tramesa refusada no paga res) i abans de
  `filaSegura()` (el que escriu el model passa pels mateixos sostres i fa
  l'`id`). Si la crida falla, passa de 30 s o torna buida, la fila entra igual
  amb un avís: aquesta porta no té arxiu i D-04 no deixa perdre cap tramesa.
  Va néixer de la cua: el Typebot promet «nosaltres ens encarregarem de
  l'altra» i qui se n'encarregava era el curador a mà; la «Rifle de l'école
  élémentaire» es va publicar el 8 de novembre sense català. Cost: com a molt
  20 crides al dia (D-09), d'un text de 2–4 frases, menys d'un cèntim cadascuna.
  El bloc webhook del Typebot ha d'esperar 60 s (`docs/pas-fase3a-worker-formulari.md`).
- **D-13 · 23 de novembre.** Un correu, tants actes com anunciï. El prompt
  d'extracció torna una llista `esdeveniments` (fins a deu,
  `MAX_ACTES_PER_CORREU`), i a cada element el número del seu `cartell` i
  l'`acte` amb les 17 claus. Els cartells adjunts (fins a quatre,
  `MAX_CARTELLS_PER_CORREU`) pugen a Cloudinary **abans** de Claude, que els
  rep per URL i els veu: un acte que només surt al cartell també entra, i cada
  acte rep el seu cartell. Miquel va acceptar el preu: si l'extracció falla,
  els cartells pujats queden orfes a Cloudinary. Cada fila passa per
  `filaSegura()`; `triaFilesDelCorreu()` en treu les que ja han passat
  (`esCaducada()`, en còpia literal) i les que ja són a la cua amb el mateix
  `id` + `titol` + `municipi`, sigui quin sigui l'estat (un acte rebutjat no
  torna amb el butlletí següent; la resta s'encua, si dubtes, encua; des de
  D-17, un `publicat` amb una altra hora, lloc o data de fi entra), i les
  que sobren del sostre de D-09, començant per les més llunyanes. Totes les
  files d'un correu entren en un sol commit. Les notes diuen «Correu amb N
  actes», quin cartell ha triat el model quan n'hi havia per triar, i l'URL
  del cartell que no ha anat a cap acte. Si el model no troba cap acte,
  entra una fila buida amb l'avís i l'assumpte: una confirmació de
  subscripció es rebutja en un clic, i un correu bo mal llegit no es perd.
  Va néixer de dos usos: associacions que envien un acte amb el cartell d'un
  altre, i els butlletins de llistes de distribució amb el programa del mes.
  Els límits (deu per correu, vint per dia, `CLAUDE_MAX_TOKENS` = 8192) no es
  van tocar: s'ajustaran amb dades reals.
- **D-14 · 6 de desembre.** El web públic guanya peces noves dins el
  llenguatge visual tancat: l'estat dels filtres a la cadena de consulta
  (`comarca`, `categoria`, `des`, `fins`, amb `replaceState`), capçaleres de
  dia enganxades amb un `id` per dia, etiquetes «Avui»/«Demà», recompte viu,
  dreceres de dates que omplen l'interval, comptadors per faceta, xips de
  filtres actius, full de filtres en mòbil i una selecció de la setmana
  automàtica calculada al navegador. Cap color, tipografia ni component visual
  nou fora d'aquests; cap fitxer d'estat nou; cap pàgina pregenerada (no hi ha
  compilació, `CLAUDE.md` §3). `CLAUDE.md` §9 («No toquis el disseny del web
  públic») s'entén amb aquesta excepció. L'esquema no creix: cap camp de
  llengua de l'acte, de preu ni d'infants, i cap efemèride. La tria manual de
  la selecció (`seleccio.json`, un tercer fitxer d'estat) queda fora fins a una
  decisió pròpia (és D-23, sense fitxer nou). Va néixer de la inspecció d'All City Athens (5 de desembre).
- **D-15 · 6 de desembre.** La llista per dies del web públic surt tallada:
  d'entrada, una setmana d'actes puntuals (`DIES_PER_BLOC` = 7), i menys si
  n'hi ha més de `MAX_ACTES_PER_BLOC` = 30 (triat pel propietari el 7 de
  desembre, com les ~28 files d'All City). La mitjana setmanal mesurada a
  l'historial d'`events.json` és de 87 (21 de setembre – 6 de desembre de
  2026, onze setmanes senceres, de 30 a 139 actes), i per això un bloc sol
  ser de dos o tres dies. Els dies no es parteixen mai, i el primer hi va
  sempre. Un botó «Mostra més actes · Voir
  plus d'événements (N)» afegeix el bloc següent amb la mateixa regla. **Amb un
  interval de dates (`des`/`fins`) no es talla res**: qui tria unes dates, o
  obre una adreça que les porta, ho veu tot. Amb comarca o categoria sí, i
  el botó diu quants actes queden. Una marca `#d-AAAA-MM-DD` (adreça
  compartida, tria de la setmana) desplega la llista fins a aquell dia. La
  franja de llarga durada i recurrents no es talla. El recompte continua
  comptant-ho tot. Ho va demanar el propietari: la llista era tan llarga que
  ningú no arribava a les activitats permanents del peu.
  Per la mateixa raó, la franja de llarga durada i recurrents passa del peu
  al davant de la llista, en una caixa de files compactes: una miniatura de
  44 px que obre el visor (la de la llista en fa 100) i un `<details>`
  (títol i «municipi · quan»; obert, descripcions i font), plegada a tres
  (`MAX_FRANJA_PLEGADA`) amb «Veure-les totes (N) · Les
  voir toutes (N)». Ha d'ocupar menys que la tria de la setmana: el propietari (7 de
  desembre) vol que qui hi entra per primer cop la vegi, però un acte
  recurrent es pot trobar un altre dia i un de puntual no. Títol nou,
  «Exposicions i activitats que duren · Expositions et activités au long
  cours»: el vell («Activitats recurrents… cursos, tallers i mercats») no
  deia el que hi ha, que són sobretot exposicions. El mateix 7 de desembre
  el propietari el va canviar per «Expos i activitats recurrents · Expos et
  activités récurrentes», encara que n'hi hagi amb data de fi, i la pestanya
  del curador per «Activitats recurrents»: és el nom que tria, no el reobris.
- **D-16 · 7 de desembre.** `curador.html` té una segona pestanya,
  «Activitats recurrents» (abans «Publicats que duren»), per corregir o despublicar els actes d'`events.json`
  que van a la caixa del web (`esActeQueDura()` a `curador-cua.js`:
  `periodicitat` o més de 5 dies, també sense dates). Només aquests: els
  puntuals passen pel web pocs dies i no ho necessiten. Escriu **només**
  `events.json`, al mateix lloc (`substitueixPublicat()`) o traient l'acte
  (`treuPublicat()`), d'una en una i mai alhora que la cua d'escriptura. La
  fila `publicat` de `pendents.json` no es toca: és la que evita que l'ADT66
  torni a oferir un acte despublicat. No desa dates dolentes
  (`errorDeDates()`) ni un cartell nou de fora del Cloudinary de l'agenda
  (D-07). Ho va demanar el propietari: no hi havia cap manera d'arreglar un
  acte publicat sense editar el JSON a mà. Ajudes perquè no caduquin sense
  voler (7 de desembre, també del propietari): la fitxa avisa quan s'acaba
  d'aquí a 14 dies o menys (`avisDeFinal()`); les recurrents porten un botó
  «+3 mesos» que **proposa** les dates (`datesAllargades()`: la fi actual,
  o avui si ja ha passat, més tres mesos) i no desa res; i a la cua, una
  recurrent sense dates porta un avís i el mateix botó
  (`esRecurrentSenseDates()`). Cap motor no genera dates (§3): el curador
  decideix cada allargada.
- **D-18 · 7 de desembre.** El web públic té un mapa dels actes, com el d'All
  City (ENC-017): un plec «Mapa dels actes · Carte des événements» davant de
  la franja, obert d'entrada en pantalla ampla (≥ 48rem, triat pel
  propietari el 7 de desembre) i plegat en mòbil; `localStorage` recorda si
  el visitant l'obre o el plega,
  amb un SVG de les cinc comarques i un cercle per poble, d'àrea proporcional
  al nombre d'actes amb els filtres d'ara menys el del poble. Cada comarca
  i cada cercle és un botó (també amb el teclat). El dibuix és en blanc i
  negre, sense farciment gris (decisió del propietari del 7 de desembre):
  contorn de tinta sobre el fons; la comarca que té el ratolí a sobre
  s'inverteix i s'acosta (zoom de 1,06 amb els seus pobles), i es dibuixa
  l'última perquè només tapi la vora de les veïnes, que es poden continuar
  tocant; la triada es queda invertida. El cercle creix i
  mostra un globus amb el nom i els actes. Tocar una comarca filtra per
  comarca (i treu el poble); tocar un cercle filtra per poble: un cinquè
  filtre, `municipi`, a l'adreça (`?municipi=Ceret`), amb xip actiu
  com els altres. En pantalla ampla, amb el mapa obert, els botons de
  comarca de la barra s'amaguen (el mapa els fa redundants, decisió del
  propietari del 7 de desembre); al mòbil i amb el mapa plegat hi
  tornen. Sense llista de pobles sota el mapa, a posta: qui hi entra sap
  més o menys on és el seu poble. **L'esquema no creix:** l'acte no porta coordenades; el
  poble es busca pel camp `municipi` a una taula fixa, `mapa-dades.js` (les
  226 comunes i Llívia, codi INSEE, noms català i francès, punt dins el
  dibuix), i dues grafies del mateix poble són el mateix filtre
  (`mateixPoble()`). Un acte amb un municipi que no hi és surt a la llista i
  no al mapa, i el peu del mapa ho compta: s'arregla afegint la grafia a la
  taula. Cap tesel·la, cap biblioteca, cap crida a fora, cap canvi de CSP.
  Contorns d'IGN Admin Express 2018 (Licence Ouverte, citada al peu), noms
  de `@etalab/decoupage-administratif`; 25 comunes sense comarca a
  `eines/comarca-per-poble.js` (Fenolleda i alguna de l'Albera) es van
  assignar a mà, i cap no té actes avui. Fora d'abast, a posta: zoom i
  desplaçament, un punt per local i la columna lateral d'escriptori d'All
  City.
- **D-19 · 7 de desembre.** En pantalla ampla (≥ 48rem) la categoria es tria
  amb una fila de tretze icones, les mateixes que substitueixen el cartell
  (`CATEGORIA_ICONES`), en lloc del selector, que el propietari trobava lleig
  (ENC-018). Cada botó porta una etiqueta d'una paraula en català i, a sota,
  en francès (`curtCa`, `curtFr` a `CATEGORIES` d'`app.js`); el nom sencer va
  al rètol i, amb el recompte, a l'`aria-label`. Tornar a pitjar la triada la
  treu; una categoria sense actes queda apagada, no s'amaga (D-14). En mòbil
  no canvia res: el full de filtres (ENC-012) continua amb el selector,
  perquè tretze icones no hi caben en una fila. El filtre continua sent
  `?categoria=` amb el nom català sencer. La barra d'escriptori passa de 163
  a 192 px.
- **D-20 · 10 de desembre.** Les entitats que publiquen els seus actes en un
  web amb canal RSS arriben a la cua sense que ningú reenviï res (ENC-020; la
  primera, Aire Nou de Baó). És un segon pas de l'única Action, darrere del de
  l'ADT66 i amb el mateix `en_sec`, no una porta del Worker:
  `eines/fonts-entitats.js`, amb la llista `FONTS_ENTITATS` (afegir una
  entitat és afegir-hi una línia). RSS 2.0 amb expressions regulars, cap
  biblioteca; Atom no. Articles dels darrers 45 dies, cinc per canal i passada,
  com a molt 20 crides. **La memòria és la cua:** un article és conegut si
  alguna fila de `pendents.json`, de qualsevol estat, en porta l'adreça a
  `font_url`; cap fitxer d'estat ni cap tag nou, i per tant `filaSegura()` i la
  còpia del Worker no canvien. El model és el de l'extracció, amb el prompt
  mestre **sense tocar** (el Worker no es torna a desplegar): el títol de
  l'article fa d'assumpte, el text va sense etiquetes, i les imatges de
  l'article (fins a quatre) van per URL, perquè a Aire Nou l'hora i el preu
  sovint només són al cartell. El cartell va tal qual a `imatge_url` i el
  curador el copia en publicar (D-07). Un article sense cap acte deixa una fila
  buida amb l'adreça: el curador la rebutja i ja no es torna a demanar. Un acte
  que ja ha passat no s'encua; si tots els d'un article han passat, no queda
  cap fila i l'article es torna a llegir (una crida) a cada passada mentre sigui
  dins la finestra, a canvi de no omplir la cua de files buides. En sec també
  crida Claude, per veure les files al registre abans del primer run de debò.
  Decisió del propietari del 10 de desembre.
- **D-21 · 11 de desembre.** Cinc exclusions editorials noves a l'ADT66 i el
  «Tast comercial» eixamplat (ENC-021), totes deterministes, a
  `EXCLUSIONS_EDITORIALS`: guia de muntanya de pagament, escape game, concurs de
  bellesa, Le Noël de Perlimpinpin i les gires comercials del Palais des Congrès
  (detall i contraexemples a `docs/CRITERI-EDITORIAL.md`). El Tast agafa ara
  l'aperitiu vinyater i deixa passar els mercats, que decideix el curador. El
  que es mesura és la **proporció de rebutjades** (el 29 % de les files de
  l'ADT66 decidides, 104 de 363, l'11 de desembre), no la mida de la cua: el
  pressupost de 300 crides no es toca. Les grans institucions de Perpinyà no
  s'exclouen per lloc, perquè el curador hi publica tant com hi rebutja. Cap
  filtre per model: el model només marca (D-22). Decisió del propietari de
  l'11 de desembre.
- **D-22 · 21 de desembre.** La crida de traducció de l'ADT66 dona també un
  **veredicte editorial**: Haiku llegeix `docs/CRITERI-EDITORIAL.md` sencer a
  cada passada i diu `entra`, `dubte` o `fora`, amb la regla (R2–R7,
  `exclusio` o `cap`). El sistema en compon una frase fixa a `nota_curador`
  («Veredicte del model: fora (R3).»); el model no hi escriu cap text seu. **No
  aparta cap fila**: «si dubtes, encua» (§4 ter de `CLAUDE.md`), i D-10 no
  canvia. Ni Jev ni Clef (comentats a l'octubre): Haiku ja era a la crida, i
  una crida de classificació a part passaria del pressupost de 300. El
  criteri s'aclareix al document a partir de les discrepàncies: les files
  «entra» que el curador rebutja i les «fora» que publica. Una exclusió
  automàtica seria una decisió nova, i només si, sobre almenys 60 files
  decidides amb veredicte, com a molt 1 de cada 20 publicades porta «fora» i
  almenys la meitat de les rebutjades porten «fora» o «dubte» (llindars fixats
  per Miquel abans de cap resultat). Cost: uns 4.500 tokens més d'entrada per
  crida, 0,14 $ per passada (§5.5). Decisió del propietari del 21 de desembre.
  El vespre del mateix dia, després de dues passades curades (entra 90 %
  publicades, fora 0 de 4, però «dubte» en 6 files de cada 10 i publicades a
  mitges), «dubte» queda reservat als casos que el criteri deixa al curador, i
  la manca de dades ja no ho és. Mesurat amb una eina d'un sol ús (ja
  esborrada) sobre les 200 files decidides més recents: «dubte» passa de 124
  a 19; «entra», 81 publicades i 13 rebutjades; «fora», 23 publicades i 64
  rebutjades. **L'exclusió automàtica dels «fora» no es valida**: 23 de 104
  publicades (22 %) passen del llindar d'1 de cada 20. Els errors són donacions
  de sang, rifles i revetlles associatives de poble, concerts de Canet i
  tallers de Sant Cebrià: el criteri s'ha d'aclarir abans de tornar-ho a
  mirar a la passada següent.
- **D-23 · 23 de desembre.** «La tria de la setmana» posa al davant, per aquest
  ordre: els actes que el curador destaca, les organitzacions preferides, els
  actes que ens fa arribar una persona o una entitat, i les categories de
  sempre per omplir. Dues marques opcionals a `events.json`, `destacat` i
  `origen` (`CLAUDE.md` §4), i no `seleccio.json`: un tercer fitxer d'estat
  trencava el §3. No entren a l'esquema de divuit camps, i per això ni el
  Worker ni el prompt no es toquen. Els destacats no tenen el sostre de dos per
  comarca, però hi compten; el cartell, els set dies i el mínim de tres actes
  valen per a tothom. Si no es destaca res, la tria és automàtica. Es destaca
  en publicar (una casella a la fitxa) o a la pestanya «Tria de la setmana»
  del curador (dues setmanes d'actes, `actesPerDestacar()`). «El més català» ho
  diu el curador i no cap regla: cap camp no diu la llengua d'un acte, i
  endevinar-la pel text no és fiable. Els actes publicats abans no porten
  `origen` i no s'han reomplert: el 23 de desembre l'únic puntual que no venia
  de l'ADT66 era la rifla d'Aire Nou, que ja entra per la llista. Aquell dia la
  llista no reconeixia ni Aire Nou de Baó ni Òmnium Cultural per la grafia: una
  entitat nova s'hi afegeix tal com surt a `associacio`.
- **D-24 · 26 de desembre.** Les proves s'executen soles a cada push de codi
  (`.github/workflows/proves.yml`). El perquè: `verifica-camps.js` va ser en
  vermell des del 7 de desembre, quan els camps de la fitxa van passar de
  `creaFitxa()` a `creaGraella()`, i més de vint PR es van fusionar sense que res ho
  digués. Avisa i no bloqueja: ni impedeix fusionar una PR ni atura Pages. Un
  commit que només toca `events.json` o `pendents.json` no l'engega. No és cap
  tercer context d'execució: permís de lectura, cap secret i cap crida a fora.
  Els verificadors i les bateries hi van pel nom, mai `eines/*.js`, perquè
  n'hi ha que baixen el flux o reescriuen la cua.
- **D-25 · 26 de desembre.** Llegir i desar `pendents.json` i `events.json` és
  feina d'un sol fitxer, `fitxers-github.js`, a l'arrel perquè el carreguen el
  curador (`<script>`) i l'Action (`require`); el Worker en porta la còpia
  literal que `verifica-copies-worker.js` compara. Abans n'hi havia quatre
  còpies que no es comportaven igual: el curador reintentava quatre cops, els
  altres un, i cap no reintentava un 502, que a l'Action llençava una hora de
  traducció pagada. Un PUT sense resposta pot haver anat bé: abans de repetir-lo
  es torna a llegir i es compara, i si el fitxer ja és el que s'havia enviat, no
  s'escriu res més. L'interval i el nombre de reintents els posa qui crida.
- **D-26 · 26 de desembre.** Un correu que falla deixa rastre a la cua. Abans, si
  Claude o GitHub fallaven, el correu era a l'arxiu i enlloc més: calia mirar
  els registres, que duren set dies, per saber que existia. Ara hi ha dos
  intents d'extracció, i si no se'n surt, una fila buida amb l'assumpte i el
  motiu, que el curador rebutja quan l'ha resolta. Si tampoc no s'ha pogut
  arxivar i no queda enlloc, el correu es rebutja (`setReject`): és la mateixa
  regla que ja valia quan falta `ADRECA_ARXIU`. Un correu sense arxivar però
  encuat no es rebutja, perquè el remitent el tornaria a enviar i entraria dos
  cops: ho diu la nota.
- **D-27 · 26 de desembre.** Les crides a Claude de l'Action són feina d'un sol
  mòdul, `eines/crides-claude.js`: la petició, la lectura de la resposta, el
  ritme, el pressupost, el temps i quan s'ha de plegar (`obreTanda()`). Els dos
  passos en portaven còpies germanes, i la del pas dels webs no tenia cap sostre
  de temps: ara plega als deu minuts. El ritme es compta d'inici a inici: abans
  s'esperaven 4,5 s després de cada resposta, i una passada plena durava entre
  59 i 74 minuts; el compte en dona ara entre 37 i 52 (calculat, no mesurat). El
  bloc que es repeteix a cada fila de l'ADT66 (el criteri i el prompt) va al
  davant i amb `cache_control`, i el registre del run diu quants tokens han
  sortit de la memòria. El text que llegeix el model és el mateix, byte per byte.
  El Worker no hi entra: fa una crida per correu, i no pot fer `require`.
- **D-28 · 26 de desembre.** Les miniatures del web demanen a Cloudinary una
  còpia quadrada de 300 px (`cartell-petit.js`), i el visor, el cartell sencer.
  Abans, la primera pantalla baixava 1,37 MB de cartells de fins a 800 px per
  ensenyar-los a 136 com a màxim; ara, 0,37. La mida s'escriu dins l'adreça en
  pintar, i `events.json` no canvia. Una sola mida per a tots els llocs, perquè
  cada mida és una transformació més per cartell. Compte del cost: el pla
  gratuït de Cloudinary té 25 crèdits, i un crèdit són 1 000 transformacions;
  uns 300 cartells nous al mes són 0,3 crèdits. Una còpia ja feta no torna a
  comptar per més visites que tingui. Si la còpia no arriba, l'`<img>` torna a
  provar amb el cartell sencer.

- **D-29 · 27 de desembre.** Un cartell es pot deixar d'ensenyar sense perdre
  l'acte: el nom del fitxer va a `cartells-retirats.js` i la targeta hi posa la
  icona de la categoria. `events.json` no canvia, perquè només l'escriu el
  curador. Fins ara, d'un acte d'un sol dia ja publicat no es podia treure la
  imatge des d'enlloc. El fitxer s'ha d'esborrar a part a Cloudinary, i al
  portal hi ha una llista germana (`sense_imatge`, al repositori `clm-web`).
  Amb la mateixa decisió: el digest demana a Brevo que no compti qui l'obre ni
  qui hi clica (`contactPixelTrackingConsent: false` a cada destinatari; val
  des que el Worker s'enganxa al tauler), les mencions legals diuen d'on venen
  les informacions i com demanar una retirada, i les dades de prova ja no
  porten noms de persones.

- **D-30 · 27 de desembre.** Un cartell només surt si se sap d'on ve: o el va
  enviar o publicar l'entitat de l'acte, o és una foto de l'ADT66 que DATAtourisme
  publica amb l'autor, i llavors surt amb el crèdit, la font i la data (la
  Licence Ouverte 2.0 ho demana). Els altres deixen lloc a la icona de la
  categoria, i l'acte hi és igualment (decisió del propietari). El dia de fer-ho:
  187 cartells de l'ADT66 per venir, 27 amb crèdit; tres d'aquests ja eren a
  `cartells-retirats.js`. Tornen sols el dia que DATAtourisme en dona l'autor.
  - **Qui ho sap.** `eines/busca-credits.js`, en un workflow propi
    (`busca-credits.yml`), refà `credits-cartells.json` cada nit i després de cada
    publicació. El web i el portal `viu.clm.cat` el llegeixen; el curador no.
  - **No és cap tercer fitxer d'estat** (§3 de CLAUDE.md): surt sencer
    d'`events.json`, de `pendents.json` i de DATAtourisme. Si s'esborra o es fa
    malbé, es torna a fer. No es podia posar a `events.json`, que només l'escriu el
    curador.
  - **La foto s'ha de trobar pel nom del fitxer**, a més del codi de l'acte: d'alguns
    actes, DATAtourisme en té una altra que la nostra, i el crèdit no li
    correspondria. Un crèdit d'un banc d'imatges, una altra llicència o uns drets
    vençuts valen com si no n'hi hagués.
  - **Cinc cartells d'agost sense fila a `pendents.json`** no surten: no se'n sap
    l'origen.
  - **DATAtourisme va endarrerit**: el 27 de desembre no tenia cap acte de l'ADT66
    creat o canviat després del 6 de novembre. Fins que es posi al dia, el flux
    continua sent el d'ara i els actes nous surten amb la icona.

- **D-31 · 27 de desembre.** Un cartell que el web no ensenyaria tampoc no es copia.
  D-30 l'amagava, però en publicar l'acte `copiaCartells()` el pujava igualment al
  Cloudinary de l'agenda i `events.json`, que és públic, en deia l'adreça: una còpia
  sense permís, encara que ningú no la veiés al web. Ara l'acte es publica sense
  cartell. La regla és la mateixa per a tothom, `potSortirElCartell()` a
  `credits-cartells.js`.
  - **La cua ho diu a cada foto**: «Surt al web» amb el crèdit o «és de l'entitat», o
    «No surt al web», i llavors en gris. `busca-credits.js` busca també el crèdit de
    les files pendents, perquè el curador ho sàpiga abans de publicar.
  - **Sense testimoni, una foto que no pot sortir no es carrega**: `curador.html` és
    una pàgina pública.
  - **El que es perd**: d'un acte publicat sense cartell, la foto ja no torna sola si
    DATAtourisme en dona l'autor més tard. Amb l'ADT66 aturat al 6 de novembre no en
    sortiria cap; si s'hi torna a posar, caldrà mirar-ho.
  - **El que queda**: les còpies fetes abans continuen a Cloudinary. S'han d'esborrar
    a part.
  - La pestanya de la tria comptava cartells que el web amaga des de D-30. Ja no.

- **D-32 · 27 de desembre.** Un organitzador pot donar el cartell d'un acte que ja
  tenim de l'ADT66. Fins ara topava amb tres portes tancades: el Worker llençava el
  correu com a repetit si el títol coincidia; el curador no podia tocar un acte
  publicat d'un sol dia (D-16); i D-30 hauria amagat el cartell igualment, perquè
  l'acte porta el tag de l'ADT66. Dels 1 573 actes publicats des del juny, 1 377
  venen de l'ADT66, i de quatre de cada cinc dels que hi ha ara al web no se'n sap
  l'organitzador.
  - **Worker** (`portaElCartellDeLEntitat()`): una fila repetida amb cartell entra si
    l'acte només el teníem de l'ADT66. La segona vegada ja és repetida. Val des que
    s'enganxa al tauler.
  - **Curador**: a la fila d'una entitat, un botó «Completa «…»» per a cada acte
    publicat que s'hi assembla (`publicatsSemblants()`: els mateixos dies i el mateix
    poble, o dues paraules del títol; quatre com a màxim). L'acte guarda l'`id`, agafa
    els camps plens i porta `origen: "entitat"` només si la fila porta cartell: si no,
    una foto de l'ADT66 passaria per seva. Si el títol canvia, D-17 ja no hi avisa: a
    partir d'aquí mana l'organitzador.
  - **D-16 es reobre en un punt**: deia que un acte d'un sol dia no calia corregir-lo.
    Cal quan qui l'organitza ho demana, i ara la pestanya té una cerca que troba
    qualsevol publicat. Sense cercar, tot és com era.

- **D-33 · 27 de desembre.** Una exposició dura fins al darrer dia. En comparar els
  cartells amb el que diu l'agenda, una exposició oberta fins al 29 de març sortia
  només l'1 de gener i l'endemà hauria desaparegut: com que tanca alguns dies, la
  regla de les dates la prenia per un acte de dies solts, com un mercat.
  - `datesDeProduccio()` (`eines/mapeja-adt66.js`): si la categoria és `Exposició` i
    no hi ha cap forat de més de set dies, es publica l'interval sencer i la nota
    demana al curador quins dies tanca. Una que obre un diumenge al mes continua
    sortint dia per dia.
  - **Les 05:00 no són cap hora**: és el que surt al flux quan ningú no l'ha posada.
    Les tres que s'havien publicat eren falses. Queda buida, amb avís.
  - Val per a les files noves. Les ja publicades es corregeixen a mà, a «Activitats
    recurrents».

- **D-34 · 27 de desembre.** Quan qui organitza un acte diu que sí per escrit, el
  cartell que ja teníem de l'ADT66 pot sortir. Fins ara només hi havia la via de
  D-32: que l'entitat enviés el cartell. Dels 153 cartells amagats d'actes per
  venir, 84 diuen qui organitza.
  - **Curador**: una casella a la fitxa, a la cua i als publicats. Posa
    `origen: "entitat"` a l'acte i el peu del cartell ho diu de seguida. Només hi és
    si canvia que el cartell surti o no: mai en una foto que ja surt amb crèdit, ni
    en un cartell dels retirats.
  - **El permís té nom**: sense «Associació», ni es publica ni es desa. La prova és el
    correu de l'entitat, que es guarda; aquí no hi ha cap llista de qui ha dit que sí.
  - **Es retira desmarcant-la.** Per això `busca-credits.js` ja no posa aquests
    cartells al fitxer: hi haurien quedat fins a la passada següent.
  - **El que no fa**: un acte publicat sense cartell (D-31) no en recupera cap. Cal que
    l'entitat l'enviï, i «Completa…».

- **D-17 · 7 de desembre.** L'Action avisa quan l'ADT66 diu una altra cosa
  d'un acte que dura i ja és publicat, o quan l'ha retirat, i **no aplica
  res**: el curador aplica el canvi a la pestanya de D-16 i rebutja l'avís.
  `avisosDePublicats()` (`eines/avisos-de-publicats.js`) mira cada fila
  `publicat` de `pendents.json` amb tag, en troba l'acte d'`events.json` per
  `id` + `titol` + `municipi`, i només si dura (`esActeQueDura()`) i no ha
  passat. Compara amb el flux `data_inici`, `data_fi`, `hora`, `lloc` i
  `municipi` (en una recurrent, només els tres últims: el flux en dona la
  propera ocurrència); un valor buit al flux no és cap canvi. Un tag que ja no
  és al flux és una retirada (amb el flux buit, cap). L'avís és una fila
  `pendent`: còpia de l'acte publicat amb els valors nous, el tag i una nota
  `ACTUALITZACIÓ ADT66` o `RETIRADA ADT66`; cap crida a Claude. Un avís no es
  repeteix mentre a la cua n'hi hagi un amb el mateix tag, marca i valors, en
  qualsevol estat: rebutjar-lo és el «no» que no torna. **El fre:** més de
  `MAX_AVISOS_PER_PASSADA` = 5 avisos en una passada és soroll, no se n'encua
  cap i el run surt en vermell; el propietari el va voler en lloc d'una
  passada en sec a mà. Acceptat pel propietari: si a D-16 es canvia el títol,
  la data d'inici o el municipi d'un acte, la parella es perd i aquell acte ja
  no rep avisos (la pestanya no toca la fila `publicat`). Els actes puntuals
  no en reben: no tenen on corregir-se. Les excepcions d'una sola data
  (anul·lació o canvi d'hora d'una setmana) no tenen camp: van escrites a les
  dues descripcions, i si cal, una fila puntual per al dia. **Pel correu**, el
  Worker ja no llença com a repetit un acte `publicat` que torna amb una altra
  `hora`, un altre `lloc` o una altra `data_fi`: l'encua amb l'avís «Possible
  canvi d'un acte publicat» (`canvisDUnPublicat()` dins
  `triaFilesDelCorreu()`), i el curador l'aplica a mà. Les descripcions no es
  comparen, perquè el model les escriu diferent cada cop i un butlletí que
  repeteix l'acte no ha d'entrar. Una anul·lació d'un acte sencer no es caça:
  el curador la llegeix a l'arxiu.

- **D-35 · 28 de desembre.** Amb dates triades, el web no fa passar per actes d'aquell
  dia els que només duren. El diumenge 27 deia «54 actes»: n'hi havia 12, i 42 cursos i
  exposicions, amb 33 classes d'Òmnium que no fan sessió ni diumenge ni per vacances.
  - **Es compten a part** («12 actes + 9 que duren») i la franja baixa sota la llista,
    amb una nota. Sense dates, es queda a dalt (D-15).
  - **Una classe no surt els dies que no es fa** (`teSessioEntre()`): si `periodicitat` diu
    els dies de la setmana, i cap no cau dins de l'interval, o tots són de vacances i la
    descripció diu que llavors no n'hi ha. No genera dates (§3). Si el text no és clar
    («cada setmana», «de dilluns a divendres»), l'acte surt. D'una exposició no se sap
    quins dies tanca. **Cada estiu cal afegir el curs nou a `VACANCES_ESCOLARS`**
    (`agenda-logica.js`): sense, les classes tornen a sortir per vacances.
  - **Un acte ja començat** surt sota «Avui», i un d'avui amb l'hora passada ho diu. No
    s'amaga: no se sap quan acaba.
  - **Un filtre de l'adreça que no s'entén s'avisa**; abans sortia tot sense dir res. Un
    interval al revés ho diu i no ensenya res.
  - **Cerca per paraules** (`passaCerca()`): el començament de cada paraula, sense
    accents, i el poble en les dues llengües. És el paràmetre `cerca` de l'adreça.
  - **Enllaç a un acte**: `?acte=<clau>` obre la mateixa pàgina amb l'acte desplegat, i cap
    pàgina per acte. La clau és de `clauDActe()`: l'`id` tot sol no és únic. Si el curador
    canvia el títol o el poble, l'enllaç vell avisa que l'acte ja no hi és.
  - **El títol ja no és un enllaç**: se n'anava a un altre web sense dir-ho. «Més
    informació» diu a quin web porta i s'obre a part. «Hi ha un error?» obre un correu.
  - Els noms del mapa van damunt dels cercles, i un enllaç per a qui va amb teclat salta als
    actes. Són peces noves dins l'excepció de D-14, i cap color nou.
- **D-36 · 28 de desembre.** De l'ADT66 s'aprofita el contacte. 148 dels 199 actes puntuals
  publicats no tenien enllaç ni telèfon, i 36 demanaven reserva sense dir com.
  - `contacteDeLOferta()` (`eines/mapeja-adt66.js`) només torna el que és d'una entitat.
    Una persona, res; una taquilla, ningú, o una entitat amb un nom al costat, només un
    telèfon fix. Si dubta, buit: un número privat publicat no es pot desfer.
  - `afegeixContactes()` el posa al final de les dues descripcions, **darrere de la
    traducció**: el model no el veu ni el pot canviar. Cap camp nou.
  - **Un concert continua sent Música** encara que l'ADT66 hi digui «Pour enfant»: 7 dels 25
    actes infantils eren concerts i festes per a tothom.
  - **Un lloc de dues línies va en una, amb coma**: el camp del curador se'n menjava el salt
    i sortia «Palais des CongrèsPlace…». Els avisos de D-17 no miren la puntuació del lloc.
  - Val per a les files noves. Les ja publicades es corregeixen a mà, al curador.

- **D-37 · 28 de desembre.** Segona volta de la revisió externa. El que s'ha comprovat:
  - **La tria de la setmana porta a l'acte**, no al dia, i l'enllaç és el de l'acte (`?acte=…`).
  - **Unes dates que ja han passat ho diuen** i no ensenyen res: només hi sortia el que dura.
  - **Buscar un poble és el poble**: «Perpignan» trobava cinc actes més que el mapa, perquè
    una descripció l'anomenava. Al títol i a l'organitzador encara hi compta.
  - **El curador avisa d'un duplicat probable** (`repetitsProbables()`): el mateix dia, hora i
    poble, i una paraula del títol. L'ADT66 porta actes amb dos codis i dos títols (les
    sardanes de Cap d'Any a Ceret, publicades dues vegades). Avisa i prou: no aparta res.
  - **Que no es fa**: treure el mapa o el tema fosc (no demanen manteniment), i pàgines per
    acte (D-35).

- **D-38 · 28 de desembre.** De l'ADT66 es llegeix el període, no només el primer dia.
  «Du 01/01/2027 au 30/04/2027» porta el primer dia a `TRI` i el darrer només a
  `COMMUNDATE`, i el codi només mirava `TRI`: el que durava es publicava com un sol dia,
  i el que ja havia començat es descartava per passat. El 28 de desembre faltaven a la
  cua una seixantena d'ofertes en curs, 37 d'elles exposicions.
  - Un període de **fins a un mes** (`ABAST_MAXIM_DIES`) va del primer dia al darrer.
  - Una **exposició**, el temps que duri; si l'oferta en porta una línia per temporada,
    l'interval i l'hora són els d'ara (`tramActual()`).
  - **La resta de períodes llargs, no**: «du 01/01 au 31/12» és com s'hi escriu un mercat
    setmanal. En surt el primer dia, i la nota diu el període sencer.
  - Una sèrie tota passada, sense cap període obert, porta el seu darrer dia, i el
    filtre la descarta.
- **D-39 · 28 de desembre.** De l'ADT66 s'escriu «Entrada gratuïta» al final de les dues
  descripcions (`afegeixEntradaGratuita()`), sense cap camp nou: D-14 no es toca. Només si
  l'oferta ho marca i la descripció no parla de preus, perquè hi ha ofertes marcades
  gratuïtes que hi diuen «Tarif : 4 €» (`esEntradaGratuita()`). Tampoc als mercats ni a la vida
  associativa: a una rifla el cartró es paga. D'un «non» no se'n diu res: no sabem quant costa. No es fa «a 20 minuts de»: el mapa només dona la distància en línia
  recta, que a muntanya enganya.
- **D-40 · 28 de desembre.** El que el text de l'ADT66 ja diu va al camp que li toca. Dels
  181 actes publicats sense organitzador, 36 el deien a la descripció («l'associació Val
  Llech organitza…»): el model llegia el text i ho llençava, perquè només se li demanava la
  traducció. Els cartells en diuen 75, i 14 són els mateixos: el text és la font barata, i el
  cartell la que en porta més.
  - **La mateixa crida** torna tres claus més: `organitzador`, `lloc` i `categoria`. Cap crida
    nova.
  - **Només s'omple el que falta** (`completaDelText()`, `eines/completa-del-text.js`): el que
    diu l'ADT66 no es canvia. Dues excepcions: a una adreça sola s'hi posa el nom del local al
    davant, i el «Teatre» que es posa per defecte a un «Spectacle» es pot corregir.
  - **L'organitzador i el lloc han de ser al text francès, lletra per lletra.** Si no hi són,
    el model se'ls ha inventat i no s'escriuen. Mai el nom d'una persona.
  - **La nota ho diu** a cada camp omplert, i el registre de la passada en porta el compte.
  - **El text també s'equivoca**: a Mosset diu que hi convida la comuna, i el cartell diu
    Mosset Amic Sempre. Per això hi ha D-41.
  - **Provat amb el model de debò** el 28 de desembre, amb 55 ofertes: 30 organitzadors, 28 de
    bons, un a mitges i un d'equivocat (la federació en comptes de la companyia); 13 llocs i 10
    categories, tots versemblants. El «Teatre» per defecte no hi va sortir cap vegada.
  - Val per a les files noves.
- **D-41 · 28 de desembre.** Claude llegeix el cartell de cada fila traduïda
  (`eines/llegeix-cartell.js`). Fins ara el model només sabia si hi havia imatge.
  - **Omple el que falta**: l'organitzador, el lloc (o el nom del local davant d'una adreça
    sola) i l'hora, aquesta només d'un cartell d'aquell sol dia.
  - **La data no es toca mai**: una altra data, un dia de la setmana que no hi lliga (un
    cartell d'un altre any) o el final de les inscripcions van a `nota_curador`.
  - **Llegir no és publicar**: què s'ensenya ho continua dient D-30.
  - **Cap telèfon, correu ni nom de persona**, i al registre del run, que és públic, només
    recomptes.
  - **Provat amb 153 imatges publicades** que una persona ja havia mirat, amb el prompt que hi
    ha al codi. Reconeix 80 dels 86 cartells. Hauria omplert 50 organitzadors: 45 de bons, 3
    d'equivocats (un logotip o un poble mal llegit) i 2 de discutibles. Els 39 noms de lloc són
    al cartell; un no diu res («maison de village»). Hauria deixat 4 avisos, tots fundats: un
    cartell vell, un dia de diferència i dos finals d'inscripció. Un avís cada vegada que el
    cartell i la fila no diuen el mateix dia n'hauria deixat 14, gairebé tots de sèries.
  - **El que la prova no diu**: es va fer amb les còpies de 800 px de Cloudinary, i la passada
    baixa l'original de l'ADT66. Mireu el recompte de «no s'han pogut llegir» la primera vegada.
  - **El cost**: 153 lectures, uns 0,06 $. Té la seva tanda (200 crides, 8 minuts); el cartell
    que no s'arriba a llegir no atura la fila.
  - Val per a les files noves de l'ADT66.
  - **La primera passada de debò**, el 29 de desembre: 80 de 83 originals llegits (tres passaven
    de 3,5 MB). De 85 files sense organitzador se n'han omplert 42, 28 amb el text i 14 amb el
    cartell. «La Villette», que surt a totes les Micro-Folies, ja no s'agafa.
- **D-42 · 29 de desembre.** Un text massa curt ja no fa perdre els actes que més compten. El
  propietari ho ha triat entre tres opcions: tots, només aquests, o cap.
  - **El forat**: aquell dia el model va declinar 47 de les 133 noves, i almenys 34 ja les havia
    declinat dos dies abans. Entre elles, una obra de teatre en català. D-10 les deixava fora i
    només es veien al registre.
  - **N'entren tres menes** (`motiuPerEntrar()`, `eines/textos-curts.js`): en català, d'una
    tradició o d'una associació. Ho decideixen tres llistes de paraules sobre el text i
    l'organitzador, també el que diu el cartell. Només pel títol, 8 de les 47.
  - **Una frase i prou**, en català i en francès, amb el que ja se sap de l'acte. La nota diu al
    curador que el text era curt i per què ha entrat.
  - **La resta es continua perdent** (mercats, vots de l'alcalde, cinema). Les ofertes de menys de
    9 paraules (`MIN_PARAULES_DESCRIPCIO`) tampoc no hi arriben: no passen el filtre previ.
  - **No provat amb el model de debò**: el prompt de la frase s'ha de mirar a la primera passada.

Decisions anteriors al registre, igual de tancades (el perquè és a la lliçó que
s'indica):

- `nota_curador` no arriba mai a `events.json` (29 d'agost) — §5.2.
- Rebutjar marca, no suprimeix: la memòria de rebuig (3 de setembre) — §5.4.
- Publicar marca la fila com a `publicat` (1 d'octubre) — §5.2.
- El llindar de la capa 2 és 0,75 i no el 0,55 del dedup (3 de setembre) —
  §5.4.
- El Worker només es desplega a mà (29 d'agost) — §5.1.
- Tota la Fenolleda va a Rosselló (31 d'agost) — `docs/CRITERI-EDITORIAL.md`.
- El Cinema d'Elna s'exclou només per l'adreça, 13 boulevard Voltaire (6
  d'octubre): una exclusió silenciosa és pitjor que una fila de més.
- Haiku i prou, amb pensament (23 d'octubre) — §5.5.

---

**D-10, detall i el runner no és un servidor** (mogut de `CLAUDE.md` §7 bis, 25/11/2026):

- **Abans de gastar cap crida**, `filtraCandidats()` descarta l'oferta sense
  títol o amb menys de 9 paraules de descripció (`MIN_PARAULES_DESCRIPCIO`).
  El motiu surt al registre del run, al bloc del filtre previ.
- **Després**, `tradueixLot()` només torna les files amb títol, `descripcio_ca`
  i `descripcio_fr` escrits pel model. Les declinades i les fallades no
  s'escriuen i el flux les torna a oferir la setmana següent; cap fila en
  francès no arriba mai a la cua.
- Que faltin `categoria`, `lloc`, `hora` o `associacio` **no** descarta res:
  també falten a files publicades. Les portes manuals del Worker no hi passen
  (D-04).

**Per què això no trenca el §3** («cap servidor més enllà de l'únic Worker»): un
runner d'Actions no és cap servidor. No escolta res, no té adreça, no és
accessible des de fora i no existeix entre execucions. La restricció era contra
tenir una màquina engegada a mantenir; això és un guió que s'executa i para.

## 3. Activitats permanents (`periodicitat`)

Decidit entre el 8 i el 17 de setembre de 2026. El codi cita aquestes regles
pel seu nom.

- **Regla 3.** `periodicitat = ""` vol dir «acte puntual», no «no ho sabem».
  Per això les files antigues sense el camp són correctes i no cal reomplir-les.
- **Text lliure en català**, sense gramàtica de calendari ni cap motor que
  generi les dates de cada repetició. La vigència d'una permanent és la seva
  `data_fi`, i caduca pels mateixos camins que tot: `preparaEsdeveniments()`
  d'`app.js`, `podaCaducades()` i el digest. El curador aprova la recurrència
  un sol cop; les repeticions no tornen a la cua.
- **Q1.** L'ADT66 omple `periodicitat` (amb «cada setmana») només quan
  `COMMUNTHEME` és **exactament** «Marché hebdomadaire»: igualtat, mai
  subcadena. Mai no s'infereix de `TRI`, de `COMMUNDATE` ni de la descripció.
  La ZUMBA de Santa Maria la Mar és setmanal i té 22 dates escampades amb un
  salt mitjà de 3 dies: una heurística de salts hi hauria escrit una
  periodicitat falsa, i el lector hauria anat on no hi ha ningú. Si el senyal
  pot mentir, el camp queda buit i l'omple el curador.
- **Q2.** El col·lapse de dates de l'ADT66 i `periodicitat` són capes
  diferents; la franja de llarga durada (`DIES_LLARGA_DURADA = 5`) no es toca.
  Al web, les permanents **no tenen secció pròpia**: `app.js` les posa a la
  mateixa franja de llarga durada (`esLlargaDurada(e) || e.periodicitat`).
- **Q3.** En una fusió, una `periodicitat` plena guanya una de buida. Si totes
  dues són plenes i diferents, guanya la de la font de més rang
  (`JERARQUIA_FONTS`) i s'afegeix un avís amb `ajuntaNotes()`.
- **Q4.** El bloc de permanents del digest porta les permanents vigents
  (`data_fi >= avui`), tinguin o no data aquella setmana, menys les que encara
  no han començat (`encaraNoHaComencat()`, 26 de desembre): dos assajos d'Aire
  Nou que comencen el 12 de gener haurien sortit com a vigents el 29 de desembre; `DIES_FINESTRA = 7`
  només governa la llista per dies. Una sola lectura d'`events.json`, dues
  llistes. Va per comarca: una permanent sense comarca no surt a cap digest.
- **Q5, no implementada.** El pas de traducció de l'Action hauria de traduir
  `periodicitat` dins la mateixa crida. No ho fa; l'impacte és petit perquè
  l'ADT66 només produeix «cada setmana», que ja és català.

---

## 4. El flux de l'ADT66

Fets de la font que no es veuen llegint el codi. Mesurats entre el 29 d'agost
i el 4 de setembre de 2026 sobre el flux sencer (1 463–1 543 ofertes).

- **On és.** `api-v3.tourinsoft.com` respon 302 cap a `wcf.tourinsoft.com`, i
  és allà on s'ha de llegir: la metadata de l'`api-v3` declara 22 camps; la del
  destí, 35. El WCF accepta `$filter=Updated gt datetime'…'`, no pagina (cap
  `odata.nextLink`) i dona el flux sencer en una sola resposta: una
  sincronització és un sol GET.
- **Organitzador: no n'hi ha.** Cap camp no diu qui organitza l'acte.
  `SyndicStructureId` és un GUID sense nom i `DETAILCONTACT` és buit a 1 213 de
  1 513 ofertes. Per això les regles R3, R4 (per organitzador) i R7 del criteri
  editorial no es poden fer amb codi: són del curador.
- **`DETAILCONTACT` és a qui trucar, no qui organitza** *(6 de desembre,
  ENC-014)*. Ve com «Contacter Madame X», «Contacter BILLETTERIE» o
  «Contacter ASSOCIATION …», i fins aleshores anava tal qual a `associacio`:
  39 actes publicats mostraven un contacte com a organitzador, molts amb el
  nom d'una persona particular. Ara `organitzadorDeContacte()` només se'n
  queda el nom que porta una paraula d'entitat (`PARAULES_D_ENTITAT`) i torna
  `""` per a tota la resta. El perquè: un organitzador que falta no fa mal a
  ningú, un nom privat publicat sí. Conseqüència: el filtre de soroll de
  `filtraCandidats()` ja no veu el contacte cru com a organitzador (no s'hi
  havia vist mai cap paraula de soroll). Les 16 organitzacions preferides de
  `seleccio.js` no surten a cap contacte de l'ADT66: el nivell 1 de la tria
  només s'omple amb el que arriba per correu o formulari.
- **`CHAMPSYSTEME`** («Offre modifiée le … par X») diu quina oficina edita
  l'oferta, amb 28 editors (Perpignan Tourisme, OTI Pyrénées Méditerranée i OTI
  Conflent Canigó en fan més de 200 cadascuna). És l'únic indici de procedència
  del flux, i el mapeig el descarta.
- **`font_url`** surt de `DETAILSITEWEB`, que és el web de l'**organitzador**
  (151 dominis, cap de l'ADT66) i només hi és a 606 de 1 504 ofertes. El flux
  no porta cap adreça de cap fitxa de l'ADT66: el web departamental construeix
  les fitxes amb un `id_sheet` del seu CMS (`…-fr-{id_sheet}/`) que no és al
  flux. `tourisme-canigo.com/agenda/x-{id}/` resol per `SyndicObjectID` però
  cobreix un 14 % com a màxim. `…/Objects('{ID}')?$format=json` del WCF dona
  200 o 404: serveix de sonda, no d'enllaç. Decisió tancada: `font_url` =
  `DETAILSITEWEB` o `""`.
- **Dates.** `TRI` porta totes les dates d'una oferta, n'hi ha amb 470, però d'un
  període només el primer dia: el darrer és a `COMMUNDATE` (D-38). Un acte
  és continu si les dates van seguides (un dia de buit tolerat) **i** l'abast
  no passa d'un mes; si no, és periòdic i es publica la propera ocurrència (una
  exposició, l'interval sencer: D-33). Els
  dies no publicats d'una oferta periòdica es perden, sense enllaç de consol.
  Afecta el 14,9 % del flux.
- **Categories.** `RechercheTYPE` diu la forma de l'acte; el públic és a
  `COMMUNTHEME` («Pour enfant», «Conte» → `Activitat infantil`, i la categoria
  desplaçada queda escrita a la nota; la Música no es desplaça, D-36). Vuit valors de `RechercheTYPE` van sempre
  a revisió manual (Salon, Portes ouvertes, Rassemblement/réunion, Repas
  spectacle, Pot d'accueil, Action citoyenne, Arts de la rue, Concours), i
  `Concentració` no es pot omplir mai des d'aquesta font. Hi ha valors amb una
  coma a dins (`Projection, cinéma`): avui les dues meitats van al mateix
  calaix.
- **`DETAILFETEPAYANTE`** és un booleà d'entrada gratuïta (D-39), no un preu. El flux
  no porta cap import; els que hi ha són dins la descripció.
- **Etiquetes de formulari.** Set etiquetes franceses encapçalen els camps
  («Descriptif de la manifestation :», «Lieu :»…). `netejaTextFont()` treu
  aquestes set, i només a principi de línia: «Tarif : 5 €» és contingut.
- **Cartells.** L'`src` porta `?width=150&height=120`, una miniatura;
  `variantsDeCartell()` prova l'original primer i la miniatura després, i
  només per al domini de l'ADT66. `curador.html` en fa el mateix en publicar
  (D-07).
- **Retirades.** Des de D-17, una retirada d'un acte publicat que dura es veu
  perquè el seu tag ja no és al flux, que arriba sencer en un sol GET. La d'un
  acte puntual o d'una oferta que encara no s'ha publicat no es caça.
- **La regla que l'Action no ha de trencar mai: no reescriure una fila que ja és
  a la cua.** `curador-cua.js` troba la fila comparant-la sencera amb
  `JSON.stringify`; si l'Action la canviés mentre el curador la té oberta, el
  «Rebutja» fallaria amb «ja no era a la cua».
- **El cron de l'Action és comentat** (`.github/workflows/sincronitza-adt66.yml`).
  Avui la passada es llança a mà.

---

## 5. Lliçons

### 5.1 El Worker i el desplegament

**El que no es pot refer, fes-ho primer.** *29 d'agost de 2026.* `email()`
reenvia l'original al Gmail d'arxiu abans de fer res més. Un `try/finally` no
basta: el límit de CPU o un error dins el mateix `finally` el poden saltar, i un
correu que el Worker no reenvia desapareix, perquè Email Routing ja no el torna
a enviar. Si falta `ADRECA_ARXIU`, el correu es **rebutja** amb un avís bilingüe
i no s'escriu cap fila: val més que el remitent sàpiga que no ha arribat. Un
`finally` és per netejar, no per garantir.

**Al camí del formulari no hi ha arxiu de recanvi.** *29 d'agost.* Un correu
que falla és al Gmail i es pot tornar a processar; una tramesa del Typebot que
falla en escriure no és enlloc. Per això `respostaDelFormulari()` torna un
`500` explícit i mai un `200` mentider. No es construeix cap segon magatzem: es
recorda l'asimetria.

**Quan falta la clau del pany, la porta es tanca.** *29 d'agost.* Sense
`TYPEBOT_SECRET` configurat, el Worker rebutja tothom. El secret es comprova
abans del mètode i abans de llegir el cos: a qui no el porta, un `403` pelat; a
qui el porta, la veritat (`405` si el mètode no és POST).

**Dues vies de desplegament alhora es trepitgen en silenci.** *Fase 3a, agost.*
Amb el Git Build connectat i pedaços fets al tauler, cada empenta substituïa el
codi bo i el símptoma era `Handler does not export a fetch() function`: semblava
un error de codi i era una carrera. El senyal: la pestanya Deployments alternava
«Wrangler» i «Quick Editor» cada pocs minuts sense que ningú toqués res. Es va
desconnectar el Git Build i el 23 d'octubre se'n van treure els fitxers. A més,
la vista Quick Edit no sap afegir un segon mòdul: d'aquí el fitxer concatenat.
Per què el disseny de dos fitxers no anava pel camí de Git no es va arribar a
saber; si mai s'hi torna, cal provar-ho aïllat abans de refiar-s'hi.

**La configuració viu allà on la llegeix la via de desplegament que fas servir
de debò.** *29 d'agost.* Amb `wrangler deploy`, les variables de text del tauler
s'esborraven a cada desplegament. Amb el desplegament manual passa al revés: el
que es declara en un fitxer no ho llegeix ningú, i `CLOUDINARY_CLOUD_NAME` i
l'activador cron s'han de posar al tauler. Un cron que no existeix no deixa cap
registre; una variable que falta fa entrar els cartells sense imatge dies
després, sense cap error que ho relacioni. I **un Secret canviat no és viu fins
que es desplega**: si el registre diu que falta una variable que jures haver
posat, mira primer Deployments, i mira l'hora de l'entrada (es guarden tres
dies).

**El fitxer que es desplega no és el que s'edita.** *29 d'agost.*
`worker/worker-concatenat.js` és generat. Es toca `worker.js`, es regenera el
concatenat i s'enganxa sencer; mai al revés. `eines/verifica-worker-concatenat.js`
comprova la convenció abans d'enganxar.

**El codi del Worker que canvia sense desplegar fa mentir els documents.** *7
d'octubre.* Des de l'ENC-007, `worker.js` escriu avisos a `nota_curador`, però
el Worker desplegat no; durant setmanes `CLAUDE.md` deia una cosa i el repositori
una altra. Un canvi al Worker no és fet fins que s'ha enganxat: mentrestant, els
documents han de dir que està pendent.

**postal-mime no converteix l'HTML a text.** *29 d'agost.* En un correu només
HTML, `email.text` és `undefined`. Molts correus d'associació són així: sense
`textDeHtml()`, el model rebria només l'assumpte. I la comprovació de «correu
buit» s'ha de fer sobre el contingut, no sobre la cadena muntada
(`'Assumpte: ' + ''` mai no és buida).

**El cron de Cloudflare és en UTC: dues hores i un porter.** *29 d'agost.* Les
15.00 de París són les 13.00 o les 14.00 UTC. Una sola expressió,
`*/10 13,14 * * TUE`, desperta el Worker dotze cops i `horaDeParis()` deixa passar
les de l'hora bona. Dos activadors farien sortir el digest dues vegades mig any,
i gastarien dues de les **cinc places de cron per compte**. Fes servir
`hourCycle: 'h23'`, no `hour12: false`, que en alguns motors dona «24» a
mitjanit.

**Al cron de Cloudflare, el dia 2 és dilluns.** *27 de desembre.* Cloudflare
compta els dies d'1 (diumenge) a 7 (dissabte); GitHub Actions i el cron de tota
la vida, de 0 (diumenge) a 6. Els documents deien `* * 2` per al dimarts, i el
Worker, que només mira l'hora, s'hauria despertat els dilluns. Al tauler, el dia
s'escriu amb lletres: `TUE`.

**Una adreça IP que canvia i el bloqueig de Brevo no fan parella.** *27 de
desembre.* Brevo pot engegar sol el bloqueig d'IP desconegudes (Settings →
Security → Authorized IPs) després de 30 dies sense veure'n cap de nova. El
Worker no té cap IP fixa: el bloqueig ha d'estar apagat per a les claus d'API.
I `contactPixelTrackingConsent` (D-29) només compta si a Settings → Contacts →
Per-contact pixel tracking consent hi ha «Yes»; aleshores Brevo compta les
obertures i els clics sense dir de qui són.

**El servei que fa la feina ja guarda el registre de la feina.** *29 d'agost.*
La guarda del digest és el registre d'enviaments de Brevo (etiqueta
`digest-AAAA-MM-DD-comarca` + adreça), no cap fitxer. És per persona, no per
dia, i això és el que fa possible el digest amb **50 subpeticions per
execució**: cada despertada continua on va quedar l'anterior. Si el registre no
es pot llegir, no s'envia res: millor un digest de menys que dos a tothom.

**Un servei fals que diu que sí a tot no prova la crida.** *27 de desembre.* El
digest demanava el registre a `GET /v3/smtp/emails` només amb dates, i Brevo hi
respon 400: vol una adreça, un missatge o una plantilla. El Brevo fals de les
proves ho acceptava i la porta `?digest=prova` se saltava la guarda, i per això
cap digest de debò no havia sortit mai. Ara es llegeix de
`/v3/smtp/statistics/events`, i la porta de prova passa per la mateixa guarda.

**L'HTML de correu no és HTML web.** *Juliol.* Taules, estils en línia, cap
tipografia externa (Georgia/Arial), i cada camp dinàmic per `escapaHtml`. Un
correu transaccional no porta baixa automàtica: la línia de baixa i
`List-Unsubscribe` hi són perquè Brevo no els afegeix, i les baixes es treuen a
mà de la llista.

**Arxivar el codi d'un sistema no l'atura.** *29 d'agost.* El repositori i el
compte de Google eren dos llocs: mentre els activadors d'Apps Script visquessin,
els subscriptors haurien rebut dos digests. Quan retiris una cosa que s'executa
sola en un lloc que no controles des del repositori, la feina és apagar el que
la desperta. (Fet: confirmat el 23 d'octubre de 2026.)

### 5.2 El curador

**Quan dues escriptures no poden ser atòmiques, que la fallada dupliqui, mai que
esborri.** *29 d'agost.* Publicar escriu `events.json` primer i marca
`pendents.json` després. Al revés, una fallada enmig deixaria l'acte marcat i
fora del web, sense rastre; així deixa un duplicat visible a la cua.

**Una operació no atòmica ha de reconèixer la seva pròpia feina.** *29
d'agost.* `publica()` s'empassava «la fila ja no hi és» i `events.json` no
mirava si l'`id` ja hi era: dos clics, o dos curadors, publicaven el mateix acte
dues vegades. Ara els botons es bloquegen amb la mateixa bandera que apaga la
fitxa, i `idJaPublicat()` va **dins** la transformació que rep el reintent, de
manera que el segon intent ho torna a mirar. Un `id` buit no identifica ningú:
`creaId()` torna `''` sense data d'inici.

**Els 409 eren les escriptures del mateix curador, que topaven.** *22
d'octubre.* «is at b8724b4 but expected 1702a55» eren dos commits del curador a
cinc segons l'un de l'altre: GitHub rebutja un commit sobre una branca que s'ha
mogut, i l'únic reintent immediat tornava a topar. A més, la lectura de l'API de
continguts porta `Cache-Control: max-age=60`. Ara les decisions passen per una
cua: les que s'acumulen surten en un sol commit per fitxer, cada escriptura
parteix del SHA que ha tornat el PUT anterior, i en conflicte rellegeix (amb un
paràmetre `t` contra la memòria cau) fins a tres cops, a 1, 2 i 4 s.

**La còpia recordada no pot ser més vella que la pantalla.** *26 de desembre.*
Des del 22 d'octubre la pàgina recorda l'última versió que ha escrit de cada
fitxer. «Torna a carregar la cua» en llegia una de nova per pintar-la, però la
recordada es quedava: rebutjar una fila que acabava d'entrar deia sempre «ja no
era a la cua», i publicar-la la posava al web i la deixava `pendent`. El reintent
no ho arreglava, perquè la cerca fallava abans de cap PUT. Ara
`llegeixFitxer()` esborra la recordada.

**Un camp que falta no és un camp buit.** *26 de desembre.* Set actes
d'`events.json` anteriors al camp `periodicitat` no en porten la clau. El
navegador converteix `undefined` en la paraula «undefined», i corregir-ne un a
«Activitats recurrents» l'hauria enviada al web en lloc de les dates. El document
fals de les proves no feia aquesta conversió, i per això no es veia: ara sí.

**«No s'ha publicat» s'ha de saber, no suposar.** *26 de desembre.* Si la
connexió cau després del PUT, l'acte pot ser públic. La pàgina deia que no, i
publicar-lo un altre cop amb el títol corregit el posava dues vegades. Ara, sense
resposta, diu que no ho sap; i quan l'acte ja hi és, la fitxa ofereix «Marca com a
publicada», que només escriu a la cua. Rebutjar-lo no era el mateix: els avisos
de D-17 busquen la fila `publicat`.

**Publicar marca, no treu.** *1 d'octubre.* `events.json` no conserva
`nota_curador`, on viu el tag `[ADT66 id: …]`: si publicar treia la fila, la
sincronització ja no reconeixia l'oferta i la tornava a encuar. Ara la fila
queda a la mateixa posició amb `estat = "publicat"`, i la poda la treu quan
l'acte ha passat.

**Un camp de servei no travessa la frontera del públic.** *29 d'agost.*
`nota_curador` s'ensenya al curador i s'atura: `events.json` es baixa sencer a
qualsevol navegador, i una nota interna no informa ningú. L'avís no porta
`data-camp`, de manera que `recullFitxa()` ni el veu. No es perd: l'historial de
`pendents.json` el guarda. Abans de propagar un camp a un fitxer nou, pregunta
qui llegirà aquell fitxer.

**Si una acció pot llençar feina de l'usuari, ha de preguntar o desar.** *29
d'agost.* Recarregar la cua o activar el testimoni repintava des del fitxer i
buidava les correccions sense desar. Ara surt un avís. El senyal és un atribut
`data-editada` a la mateixa fitxa: no cal reiniciar cap comptador, perquè
`fitxa.remove()` se l'emporta sol. Els desplegables disparen `change`, no
`input`. La guarda va a les portes (el botó, l'activació), no dins
`carregaCua()`. Tancar la pestanya, en canvi, no avisa: triat a posta.

**Un avís que es confon amb un èxit és pitjor que no dir res.** *29 d'agost.*
Els avisos neutres («ja estava publicat», «la cua ha canviat») són grisos; el
negre és de «Publicat».

**La fila es troba comparant-la sencera.** `trobaIndex()` de `curador-cua.js`
fa servir `JSON.stringify`: aguanta que les files canviïn d'ordre, però no que
canviïn de contingut. D'aquí la regla del §4 que l'Action no reescriu files de
la cua. Si dues files són idèntiques, `treuDeLaCua()` les treu totes dues de la
pantalla fins que es recarrega.

**Regles de `nota_curador`, versió completa** (mogudes de `CLAUDE.md` §4 ter, 25/11/2026):

**Regles pròpies de `nota_curador`** — és un camp de servei, no de contingut:

- **L'escriuen només els agents de darrere:** `mapejaOfertaADT66()` (el tag
  `[ADT66 id: …]`, sempre el primer, i els avisos del mapeig), la passada de
  l'Action, la fusió de `eines/dedup-esdeveniments.js` i el
  Worker (`afegeixNota()`). Ni el model d'extracció, ni el Typebot, ni cap
  persona hi escriuen: el prompt no el coneix i el formulari no el demana.
- **El frontend públic no el llegeix mai.** `index.html` i `app.js` llegeixen
  els camps pel nom i mai no itineren les claus d'un esdeveniment; qui hi toqui
  ha de mantenir-ho així.
- **Només es mostra a `curador.html`**, com un avís groc a dalt de la fitxa, i
  **no és editable**: no porta `data-camp`, de manera que `recullFitxa()` ni el
  veu.
- **No arriba mai a `events.json`, i és deliberat** (decidit el 29 d'agost de
  2026; no és cap descuit i no s'ha d'«arreglar»). `recullFitxa()` construeix
  els **17 camps públics exactes**. `events.json` es serveix sencer a qualsevol
  navegador, i una nota de treball intern no hi pinta res; si mai cal
  consultar-la, la traça queda a l'historial de git de `pendents.json`.
- És l'única excepció a «cada camp descriu l'acte»: aquest descriu **la fila**.
  Per això, quan es fusionen dues files duplicades, es queden **totes dues
  notes** (`ajuntaNotes()`).

### 5.3 L'Action i les fonts externes

**L'últim pas és el més car de perdre.** *26 de desembre.* La passada tradueix
una hora i escriu al final, amb un sol PUT. Un 502 d'un segon o el
`timeout-minutes` del workflow llençaven tota la feina pagada, i el 21 de
desembre una passada ja va durar 74 dels 90 minuts. Ara la traducció té un temps màxim propi, més curt
que el del run, i l'escriptura reintenta uns dos minuts. Si es canvia el
pressupost, la pausa o el `timeout-minutes`, s'han de mirar tots tres, i també el temps del pas dels webs
(`TEMPS_MAXIM_PAS_FONTS_MS`), que ve darrere: 65 i 10 minuts caben en 90.

**Quan una API redirigeix, la metadata que val és la del destí.** *29
d'agost.* Vam donar el flux de l'ADT66 per inservible llegint la metadata del
porter, i la conclusió era que calia escriure a l'ADT66 per demanar una cosa que
ja teníem. El senyal hi era: una agenda sense dates d'acte no té sentit. Si a
una font li falta justament el camp que la justifica, sospita de tu abans que
d'ella.

**Un 200 no és un èxit: mira la forma i la mida del cos.** *29 d'agost.* Un POST
amb els identificadors mal embolcallats tornava 200 i el flux sencer, 560
vegades més gran. Un web de turisme torna 52 kB idèntics per a un identificador
inventat. Si una lectura «diferencial» ho torna tot, sospita de la petició.

**Quota exhaurida i fila que falla sempre són dos casos.** *4 de setembre.*
Tractar el 429 com a «fila descartada» feia que una fila que peta sempre no
entrés mai, i no se la distingia d'una que només s'havia quedat sense torn.
Abans de decidir si un error descarta o encua, pregunta't si depèn de la fila o
del servei. Avui: fins a dos intents per fila; quota o límit de despesa aturen
la passada (`esQuotaExhaurida()`).

**Un límit de files i un pressupost de crides no es fusionen.** *4 de
setembre.* Un protegeix un recurs compartit i l'altre no; ajuntar-los en un
número amaga per a què serveix cadascun.

**Una crida per fila.** *4 de setembre.* Diverses fitxes en un sol missatge fan
que el model barregi les files i n'inventi, amb errors d'alineació que no es
veuen. Si falta capacitat, més passades, no lots.

**No passis al model els camps que ja tenen lloc propi.** *4 de setembre.* El
prompt de traducció no rep ni el municipi ni la categoria: si els veu, els
enganxa al títol.

**Un workflow programat s'apaga sol als 60 dies, i s'emporta el botó manual.**
*Setembre.* GitHub desactiva el `schedule:` d'un repositori públic sense
activitat, i amb ell el `workflow_dispatch` del mateix fitxer. Una temporada sense
actes és justament quan passarà, i una cua que no creix sembla una cua al dia.
Un commit qualsevol reinicia el compte. Val el dia que s'activi el cron.

**Una font de tercers et pot tallar.** *3 de setembre.* `tourisme-canigo.com`
va deixar de respondre, també a `robots.txt`, després d'una vintena de
peticions seguides. No en facis dependre cap procés automàtic.

**No et fiïs del nom d'un camp de fora.** `DETAILFETEPAYANTE` no porta cap
preu; `aura` és el futur d'*avoir* («la fête aura lieu») i va marcar 27 ofertes
de 45 com a guia espiritual. Abans d'afegir un terme curt a una llista de
patrons, comprova que no sigui una paraula corrent de la llengua del text; i
deixa'l prou curt per aguantar errades de la font (`FORUM DES ASSOCATIONS`).

**Una font externa marca els buits de maneres diverses.** Absent, `""`,
`"null"` i `"n/a"` s'han de tractar igual. Un camp bilingüe «X / Y» no té ordre
fix entre llengües: es resol amb la taula d'equivalències, mai per posició.

**Una recerca externa no redacta, no posa topònims ni categoritza.** Ho va haver
de desfer més d'una importació. Qualsevol recerca que alimenti la cua porta les
dades de la font tal com són; el català i el calaix els posen el sistema i el
curador.

### 5.4 Dades, deduplicació i llindars

**La memòria de rebuig és un camp, no un magatzem.** *3 de setembre.* Amb una
font que torna cada setmana, rebutjar sense memòria vol dir rebutjar cada
setmana. La temptació era `rebutjats.json`; el camp `estat` ja tenia el valor
`rebutjat`. Abans d'afegir un magatzem, mira si l'estat que et falta ja té on
cabre.

**Una clau de comparació val el que valen les dades que hi entren.** *29
d'agost.* «Municipi + data» no lliga res entre fonts sense la taula de noms de
poble (Prats de Molló / PRATS-DE-MOLLO-LA-PRESTE). I els títols només es
comparen dins d'una llengua: entre llengües el veredicte és «dubtós», mai
«diferents». La taula viu un sol cop a `eines/pobles-alies.js` perquè creix:
**el que es copia ha de ser el que no creix.**

**Mesura d'on ve el volum abans d'escriure el filtre.** *4 de setembre.* El
dedup dins del lot treia 25 files de 1 373 (1,8 %). El volum era la finestra de
dates: 851 files començaven dins de 30 dies, i la finestra era de 12 mesos.

**La vora de sota d'una finestra és l'últim dia de l'acte.** *29 d'agost.* Amb
`data_inici`, el 19 % de les files reals —mercats d'un any, exposicions—
haurien sortit com a «passades» mentre eren obertes. Per sota mana `data_fi`;
per dalt, `data_inici`. Compta quantes files cauen a cada banda abans d'escriure
la comparació.

**Dibuixa la distribució abans de triar un llindar.** *30 d'agost.* El salt
entre dates semblava l'indicador de «periòdic»; un taller obert cada dia menys
diumenge té salt 2 i 223 dies d'abast. Feien falta dues condicions. Busca un
contraexemple on l'indicador i el problema convisquin.

**Un camp sempre buit pot venir d'un altre camp.** *31 d'agost.* La comarca no
és al flux, però el municipi la determina del tot: de 0 a 1 453 files amb
comarca. «La font no ho porta» i «la font no ho escriu però ho fixa» són dues
coses. I un avís que surt al 100 % de les files no és un avís, és un camp mal
omplert. Quan una decisió es dona amb exemples, escriu si són exemples o la
llista: «Sant Pau de Fenollet i Bellestar» eren els dos pobles a la vista, i la
regla era «la Fenolleda».

**Una fuita que fa aparèixer feina no és com una que fa desaparèixer
informació.** *4 de setembre.* Una fila fusionada dins el lot porta dos tags i
la capa 1 només en llegia un: la segona oferta tornava un cop com a `nova`. Es
va deixar així perquè empenyia cap a encuar. L'1 d'octubre es va tancar igual,
quan la capa 1 va passar a llegir tots els tags (`extreuIdentificadors()`) per
protegir les publicades. Compta les fuites segons cap a on empenyen.

**Quan un document es contradiu, mana la línia que es pot tornar a mesurar.**
*30 d'agost.* El handoff deia que `font_url` portava al calendari sencer, i ho
feia servir per justificar que es perdien dies; la taula de cobertura deia 606
de 1 504. La taula era la bona. Una frase que justifica una pèrdua amb una
compensació és on cal comprovar que la compensació existeix.

**Un URL de font pot ser una miniatura.** *31 d'agost.* Abans de normalitzar un
URL de tercers, mira què hi ha a les dues bandes: un paràmetre pot ser decoració,
la mida de la imatge o l'única cosa que la fa existir (`?itok=` de Drupal).

**«Camp ple» no vol dir «ja és nostre».** *31 d'agost.* La guarda de
la còpia de cartells (`esDelNostreCloudinary()`) mira el domini, no si `imatge_url` és buit. Quan una guarda
sembla que buidi la peça de feina, pregunta quina propietat volies protegir.

**Una etiqueta de camp i una frase que hi sembla s'escriuen igual.** *31
d'agost.* El patró genèric «Paraula :» s'hauria menjat «Tarif : 5 €». El que
separa l'etiqueta de la frase és la posició i la llista tancada; comptar-les
(1 442 contra 3) va ser el que va tancar la llista.

**L'enum viu a molts llocs, i un recompte envelleix sol.** *3 de setembre.*
`CLAUDE.md` deia «quatre llocs» i en eren catorze. `Concentració` es va afegir a
dos, i una fila publicada va viure dies amb una categoria que `valorPermes()`
hauria buidat en desar-la. Quan una constant es copia a més de dos llocs, el
document porta la llista de llocs, no el número, i un guió la comprova
(`verifica-enum.js`, `verifica-camps.js`). Un camp que falta fa encara menys
soroll que una categoria dolenta: no deixa ni un buit.

**L'`id` no és únic.** *16 de setembre.* `creaId()` fa el slug amb les tres
primeres paraules, articles inclosos: «Fòrum de les associacions de…» de sis
pobles el mateix dia donaven el mateix `id`. Per identificar una fila, `id` tot
sol no val: `id` + `titol` + `municipi`.

**Una decisió evident amb dos elements pot ser insostenible amb cent.** *29
d'agost.* Comparar per parells i ajuntar-ho en un lot va fer sortir tres regles
noves: la fusió en cadena, les llistes exclusives i, sobretot, que una fila
sense clau forta feia parella «dubtosa» amb totes les altres i buidava el lot.
Abans de cridar en bucle una funció pensada per a un cas, mira què fa la seva
branca menys probable multiplicada per la mida del lot.

**Una funció que torna una còpia trenca els índexs per referència.** *29
d'agost.* Un `Map` indexat per l'objecte fila queda penjat de files mortes quan
una peça en torna una de nova; res no peta. La reindexació forma part de la
connexió.

**Una peça i el seu cablejat no tenen per què fer el mateix per defecte.** *29
d'agost.* Una peça que respon per la fila pot escriure «sense classificar»; el
cablejat que respon pel lot no l'ha de cridar si no hi ha res connectat, o un
lot de sempre sortiria canviat.

**Decideix si una peça informa o alerta.** *29 d'agost.* Una que informa parla
sempre; una que alerta calla quan no passa res, i llavors la feina és que tots
els fracassos parlin. El groc del curador ha de voler dir «atura't i mira».

**Una peça que no és idempotent obliga qui la crida a saber per on ha passat.**
Si afegeix una nota cada vegada, no es pot arreglar esborrant notes:
`nota_curador` no s'esborra mai. No es deriva cap valor que es pugui calcular
d'un altre (el dia de la setmana surt de la data), i el lloc no és l'adreça.

**Llindar de la capa 2 d'ancoratge: 0,75, no el 0,55 del dedup** (mogut de `CLAUDE.md` §4 ter, 25/11/2026). Mesurat sobre 92 títols reals: «El Taller de les Barques de Paulilles» i «El Taller de les Descobertes de Paulilles», mateix poble i mateix dia, fan 0,500 i són dos tallers diferents; la franja [0,55–0,75) és la de «una paraula distintiva canviada»; una substitució entre títols de n paraules dona (n−1)/(n+1), que no arriba a 0,75 fins a n = 7, i 88 dels 92 títols en tenen sis o menys. Per damunt de 0,75 gairebé només hi ha títols que **afegeixen** paraules a un altre, que és la forma d'un duplicat de debò. El cost acceptat: un acte publicat i la seva versió llarga a la cua poden quedar per sota (0,444) i s'encuen. És la direcció bona de l'error.

### 5.5 El model

**De Gemini a Claude Haiku 5.5: la quota, no la qualitat.** *23 d'octubre.* El
pla gratuït de Gemini donava 500 crides al dia **per projecte de Google**, i el
Worker i l'Action en compartien un: el 22 de setembre la passada es va menjar
la quota i 44 de 46 files van entrar en francès. L'organització té 40 $ al mes de
crèdit a Anthropic, que es renova sol, i Claude no té quota diària.

El compte, amb els preus d'Haiku 5.5 (0,10 $ / 0,50 $ el milió de tokens
d'entrada / sortida): una traducció al pitjor cas, 0,0047 $; una passada de
300 crides, 1,42 $; un mes de cinc dimarts, 7,12 $; un correu mesurat, uns
0,001 $. Des de D-22 (21 de desembre) cada traducció porta el criteri
editorial sencer, uns 4.500 tokens més d'entrada: +0,14 $ per passada, i el
pitjor mes passa a uns 7,80 $. Des de D-27 el criteri i el prompt surten de la
memòria de l'API, que cobra 0,01 $ el milió en comptes de 0,10: uns 0,2 $ menys
per passada plena (calculat; el registre del run en dona la xifra). Sonnet costa vint vegades més i el pitjor mes no hi cabria: **Haiku i
prou.**

**Amb pensament, no sense.** *23 d'octubre.* Les mateixes 19 files de l'ADT66
revisades una per una: sense pensar, Haiku va trencar 12 regles dures del prompt
(dates o preus a la descripció, poble al títol, «jaguars» → «guepards»); amb
`thinking: adaptive` i `effort: high`, cap. El preu és que declina més: una fila
amb una sola frase de matèria va entrar en francès. D'aquí `max_tokens = 8192`
als dos contextos.

**Ha de fallar, no cobrar.** L'excepció del §3 de `CLAUDE.md` només val amb un
límit de despesa a la consola (Billing → Spend limits, o un workspace propi) no
més alt que el crèdit, i sense recàrrega automàtica. En arribar-hi, l'API torna
un 400 o un 429 i l'Action atura la passada; la resta torna la setmana
següent. Per jutjar el prompt sense escriure res:
`node eines/sincronitza-programada.js --en-sec --amb-claude --pressupost=20 --fitxes`.

La clau ha de ser d'espai de treball (`sk-ant-api…`); una `sk-ant-usr…` torna
un 400 que demana `anthropic-workspace-id`. Risc obert: un butlletí d'uns deu
actes pot topar amb `max_tokens` 8192 i no donar cap fila; Miquel manté els
límits fins que les dades reals mostrin un problema (23/11/2026).

**Cos de la petició a Claude** (mogut de `CLAUDE.md` §7, 25/11/2026):

Capçaleres `x-api-key` (la clau; mai a l'URL, mai al registre),
`anthropic-version` = `CLAUDE_VERSIO_API` (`2026-10-21`, fixa a posta) i
`content-type`. Cos idèntic als dos contextos llevat de l'esquema: `model`,
`max_tokens`, `thinking: { type: 'adaptive' }` amb
`output_config.effort: 'high'` (sense pensar, Haiku saltava les regles del
prompt; la prova és a `NOTES.md`), `messages` amb un sol missatge `user`
(al correu, els cartells hi van davant del text com a blocs `image` per URL
de Cloudinary), i
`output_config.format` amb l'esquema JSON de les claus que demana el prompt
—al Worker, la llista `esdeveniments` del prompt d'extracció, amb `cartell`
i les 17 claus de cada `acte` (`esquemaExtraccio()`, `CLAUS_EXTRACCIO`),
les 2 de la traducció del formulari al Worker
(`CLAUS_TRADUCCIO_FORMULARI`), les 3 de la traducció a l'Action
(`ESQUEMA_TRADUCCIO`)—, que és el que
garanteix el JSON.

Cos idèntic als dos contextos llevat de l'esquema: `model`, `max_tokens`, `thinking: { type: 'adaptive' }` amb `output_config.effort: 'high'` (sense pensar, Haiku saltava les regles del prompt), un sol missatge `user` (al correu, els cartells hi van davant del text com a blocs `image` per URL de Cloudinary) i `output_config.format` amb l'esquema JSON de les claus que demana el prompt: al Worker, `esquemaExtraccio()`/`CLAUS_EXTRACCIO` (cartell i 17 claus per `acte`) i `CLAUS_TRADUCCIO_FORMULARI` (2); a l'Action, `ESQUEMA_TRADUCCIO` (3). Això garanteix el JSON.

### 5.6 Proves, eines i verificadors

**`eines/` no és una carpeta de proves.** *31 d'agost.* `for f in eines/*.js`
va disparar una eina que reescrivia `pendents.json` si no se li passava
`--prova` (ja esborrada), i encara baixa el flux. Les proves s'executen una per una. Un guió nou que escriu ho fa
només amb una bandera, mai per omissió.

**«En sec» no vol dir «sense xarxa».** Una passada en sec de l'Action no escriu
res, però baixa el flux sencer (4,5 MB) i crida Claude. Les proves fan servir el
flux congelat de `proves/dades/`.

**Una data a mig teclejar val `''`.** *26 de desembre.* Escriure `''` a un camp
`<input type="date">` que ja diu `''` sembla que no faci res, però n'esborra el
que s'hi ha començat a posar. Per això `escriuCampDeData()` compara abans
d'escriure.

**Una mutació que no canvia res dona un fals verd.** *6 d'octubre.* `sed
'1500s/e/E/'` sobre una línia sense cap «e» va deixar el fitxer igual i la prova
en verd, amb raó. Abans de creure una prova sobre una mutació, comprova amb
`cmp` que el fitxer ha canviat, i fes sempre una passada de control sense canvi.

**Les dades personals d'un joc de proves no es buiden a cegues.** *6
d'octubre.* Dels camps que el codi llegeix, se substitueix només el tros (el
telèfon, el correu) i es comprova que cada oferta cau a la mateixa branca abans
i després. Una oferta sintètica pot caure en una altra regla: dues bases
triades per a «portes ouvertes» les excloïa «Tast comercial».

**El joc de dades de la xarxa de l'Action.** *6 d'octubre.*
`proves/dades/flux-adt66.json` són 42 ofertes de les 1 425 del flux d'aquell
dia, triades per branca de la passada (les tres primeres per `SyndicObjectID`),
amb els telèfons i correus substituïts. Dos escenaris: el 6 d'octubre i el 15
de novembre, perquè hi hagi poda. No cobreix el descart per paraula clau del
filtre previ ni el `ja_publicat` de la capa 2. L'esperat es regenera
(`node proves/regenera-esperat-passada.js`) només quan un canvi de comportament
és a posta, i el commit ho diu; mai en una refactorització. `recompte` es calcula
abans del filtre de finestra, i una oferta que canvia de branca mou també els
comptadors derivats.

**Com es prova el web públic.** *6 de desembre (ENC-008).*
`proves/web-public-pagina.js` carrega `index.html` i els seus scripts locals
dins de `vm`, amb un avui fixat i un `fetch` fals (`proves/dades/events.json`,
o `events-exemple.json` amb `?prova=1`); `proves/web-public.test.js` hi prova
els filtres pitjant botons, i compara el DOM pintat amb
`proves/dades/web-public-dom.txt`. La lògica sense DOM és a
`agenda-logica.js`, que `proves/agenda-logica-modul.test.js` carrega amb
`require`. La fotografia es regenera (`node proves/regenera-dom-web-public.js`)
només quan un canvi del que es veu és a posta; mai en una refactorització.
Des de l'ENC-009 la finestra falsa porta també `history.replaceState`: la
prova llegeix l'adreça que la pàgina escriu (`adreces`, `cercaActual()`).

**A Git Bash, `grep -c $'\r$'` menteix.** *6 d'octubre.* Amb
`core.autocrlf=true`, la font fiable dels finals de línia és
`git ls-files --eol`.

**Una condició de sortida ha de quadrar amb l'abast del verificador.** *16 de
setembre.* Una sessió deia «el verificador ha de tornar 0», però el verificador
mirava també la feina de la sessió següent.

**A `curador.html`, cap `<script>` escrit, ni dins d'un comentari.** *30
d'octubre.* `proves/curador-pagina.js` busca els scripts de la pàgina amb una
expressió regular, no amb un analitzador d'HTML: un comentari que deia «abans
de cap `<script>`» va fer caure les 36 proves alhora.

**Una CSP es prova en un navegador, no en Node.** *30 d'octubre.* Node no
l'aplica. Es va comprovar amb Edge sense finestra (`msedge --headless=new
--dump-dom`) i un servidor local: el codi en línia queda bloquejat, `index.html`
pinta les 199 targetes, el curador carrega la cua de GitHub, i dins d'un
`<iframe>` no arrenca.

### 5.7 Treballar amb agents i documents

**Una lectura ampla no la fa cap sub-agent: parteix-la abans.** *6 d'octubre.*
Un auditor va arribar a 450 000 tokens sense escriure res; en sis trossos, cada
un amb un sub-agent nou, va acabar. Màxim 150 000 per sub-agent.

**Els perfils de només lectura no poden escriure la seva sortida.** *6
d'octubre.* El coordinador desa el text que torna `agenda-lector` i fa ell les
comprovacions amb git.

**Un recompte d'una sessió anterior envelleix.** *6 d'octubre.* «6 962 línies»
eren 7 038; «una sola línia» eren tres. Als documents, la regla verificable, no
la xifra. Pel mateix motiu, a `CLAUDE.md` es cita pel nom del bloc o de la
funció, mai per `fitxer:línia`.

**Un rebase canvia el hash.** *6 d'octubre.* Per saber si un commit d'un informe
és a `main`, `git patch-id --stable`, no el hash.

**El que es crea fora d'un encàrrec es queda sense seguir.** *6 d'octubre.* Un
document nou no va entrar a cap commit fins que es va demanar a part, i en una
neteja de l'arrel 43 fitxers no seguits van desaparèixer sense cap rastre a git.
Tot fitxer nou que s'hagi de conservar es commita el mateix dia.

**La sessió no sempre corre amb el model que diu l'encàrrec.** *6–7
d'octubre.* I l'esforç d'un sub-agent el fixa el seu perfil, no la crida.

**Cinc descripcions del projecte acaben dient cinc coses.** *6 d'octubre.* El
dia que es van comparar amb el codi, cap no hi quadrava (D-03). Una descripció i
una història, i prou (D-06).

---

## 6. Deute conegut i pendents

Comprovat al codi el 23 d'octubre de 2026. Cada punt diu la funció o el fitxer,
no la línia.

**Seguretat i robustesa del Worker i del web**

- **El correu no va tancat ni declarat «només dades» dins el prompt** (el text
  va darrere de `CORREU:`). La protecció d'avui és que tota fila neix `pendent`.
  Si es corregeix, al prompt mestre i a la còpia del Worker alhora.
- **Qualsevol remitent d'`agenda@` gasta una crida**, fins al sostre del dia
  (D-09): una riuada ja no gasta el crèdit, però sí que tanca la porta a les
  associacions fins l'endemà. La confirmació del primer remitent és ajornada
  (`CLAUDE.md` §8).
- **Cap porta del Worker no mira duplicats** abans d'escriure (D-04 ho
  accepta).
- **El fracàs d'una comarca del digest només queda al registre**, que dura tres
  dies; el sostre de Brevo (`BREVO_MAX_DIARI`) també només avisa allà.
- **El digest no porta les exposicions llargues començades abans de la
  setmana**: tria per `data_inici`.

**Curador**

- El testimoni no es valida en activar-lo: un de caducat diu «Escriptura
  activada» i falla al primer PUT. El missatge diu que n'enganxis un de nou, i
  canviar-lo no perd les edicions obertes.
- `curador-cua.js` no comprova `Array.isArray` abans de transformar (el Worker
  sí): un JSON malformat dona un `TypeError` opac a mitja publicació.
- **El web públic es pot posar dins d'un marc**, a posta: no hi ha res a clicar
  que canviï res, i una associació podria voler-lo incrustar. El curador no.

**Action**

- El reintent d'`escriuCua` torna a podar però no torna a classificar: un acte
  que el curador publiqui durant la passada pot entrar igualment a la cua.
- El recompte «lot després de fusionar-los» no resta les excloses per criteri.
- On viu la `metadadades` del mapeig no és decidit (la recomanació és «enlloc»).
- Fusionar contra `events.json` (no només etiquetar) encara no es fa.
- Q5 de `periodicitat` (§3).
- El cron és comentat: activar-lo és decisió de Miquel.

**Codi**

- `creaId()` i les tres paraules (§5.4). Arreglar-ho vol dir tocar totes les
  còpies i reescriure ids ja publicats.
- ARQ-02: quatre normalitzacions germanes de text (`normalitzaText` a
  `filtra-candidats.js` i `mapeja-adt66.js`, `normalitzaPerVisita`,
  `normalitzaPerExclusio`) sense cap verificador. Abans d'unificar-les cal
  decidir si «bd» → «boulevard» val només per a adreces.
- ARQ-05, a mitges: dues convencions de rellotge (UTC i París) conviuen; el
  comentari de `filtra-candidats.js` ho diu.
- `dedup-contra-fitxers.js` té un `filaDeProva()` escrit a mà quan el del veí
  es munta sobre `CAMPS`.

**Analitzat el 26 de desembre i deixat com és** (es reobre només si canvia la
xifra o el fet que s'hi diu)

- **Buidar les descripcions de les files decidides** (candidat 7 de la revisió).
  `pendents.json` passaria de 708 a 412 KB, un 42 % menys. No es fa: trenca la
  regla del §4 de `CLAUDE.md` (la fila publicada es guarda sencera), i el límit
  d'1 MB ja no talla res, perquè `fitxers-github.js` passa a l'API de blobs. Es
  reobre si el Worker surt amb «Exceeded CPU» al tauler de Cloudflare.
- **La memòria de rebuig caduca amb la data de la fila.** Una oferta recurrent
  rebutjada torna quan la seva fila es poda: de 124 que han tornat, 50 s'han
  acabat publicant. Fer el «no» etern n'hauria perdut 50.
- **El model declina una part de les ofertes** (el 27 % de les crides), i cada
  setmana les torna a declinar. Guardar-les seria una tercera memòria. El
  registre del run en diu ara els títols: si hi surt un acte bo, el que s'ha de
  tocar és el prompt.
- **Un article d'entitat amb tots els actes passats es rellegeix cada setmana**,
  fins als 45 dies de la finestra: una crida per passada i article.
- **El correu sense delimitar dins el prompt** (més amunt): canviar el prompt
  demana una avaluació amb correus de debò, no una prova automàtica.
- **Les bateries dins dels mòduls d'`eines/` es queden on són**: moure-les a
  `proves/` és feina sense cap error que ho demani.

**Fora del repositori (Miquel)**

- Enganxar el Worker al tauler de Cloudflare: porta el canvi del correu de D-17
  (`canvisDUnPublicat()`), D-25, D-26, les permanents que encara no han començat
  (Q4) i l'ENC-029.
- Revocar la clau de Gemini i treure qualsevol `GEMINI_API_KEY` dels Secrets de
  Cloudflare i dels d'Actions.
- Al preset `agenda-posters` de Cloudinary: mida màxima (uns 10 MB), formats
  (`jpg,png,webp,gif,pdf`) i alerta d'ús. Si un PDF no es veu: Settings →
  Security → «Allow delivery of PDF and ZIP files».
- El token de GitHub de gra fi caduca: apunta la data de renovació. Quan caduca,
  el Worker i el curador fallen amb un 401.
- No consta per escrit cap observació del primer dimarts real del digest (la
  meitat de la porta de la Fase 3b que la prova manual no exercita).
- Una adreça personal va ser en un document arxivat d'aquest repositori públic.
  Esborrar el fitxer no la treu de l'historial de git; només ho faria reescriure
  l'historial, que el 23 d'octubre es va decidir no fer.
- Fonts noves en estudi: la clau de l'API d'IntraMuros i la font `.htm` de
  Ceret i el Voló (vegeu `SUIVI.md`).

---

## 7. Registre d'encàrrecs

ENC (Claude Chat → Claude Code) i el seu INF, segons `docs/COORDINACIO.md`. El
següent és l'ENC-036 (el 016 es va fondre amb el 015).

| ENC | Data | Tema | Resultat |
|---|---|---|---|
| 000 | 2026-10-03 | Posada en marxa del protocol | `.gitignore` i l'auditoria d'Apps Script a l'arxiu |
| 001 | 2026-10-03 | Auditoria d'arquitectura | set candidats, ARQ-01 a ARQ-07 |
| 002 | 2026-10-06 | Protocol v1.2 i verificador del Worker concatenat (ARQ-03) | primera prova amb `node:test` |
| 003 | 2026-10-06 | La xarxa de la passada de l'Action (ARQ-01, primera part) | 42 ofertes, les dues mutacions la posen en vermell |
| 004 | 2026-10-06 | `CLAUDE.md`, única descripció (D-03) | cinc documents arxivats, contradiccions de l'INF-001 corregides |
| 005 | 2026-10-06 | El Cinema d'Elna, exclòs només per l'adreça | dues ofertes sintètiques d'Elna a la xarxa |
| 006 | 2026-10-07 | El criteri editorial automàtic en un sol mòdul (ARQ-07) | `aplicaCriteriAutomatic()`, sense canvi de comportament |
| 007 | 2026-10-07 | Les portes manuals: imatge, dates invertides, D-04 i D-05 | fet; el Worker, enganxat el 30 d'octubre |
| 008 | 2026-12-06 | Xarxa del web públic i partició d'`app.js` | 27 proves; la lògica sense DOM a `agenda-logica.js`, cap canvi visible |
| 009 | 2026-12-06 | L'estat dels filtres a l'adreça | `?comarca=…&categoria=…&des=…&fins=…`, amb `replaceState`; `estatFiltres` amb `''` per «sense filtre»; 38 proves |
| 010 | 2026-12-06 | La llista: dies enganxats, «Avui»/«Demà», recompte | una `section#d-AAAA-MM-DD` per dia amb la capçalera `sticky` sota la barra (`--sticky-top`); recompte viu `aria-live`; 49 proves |
| 011 | 2026-12-06 | Els filtres: dreceres, comptadors, xips actius | quatre dreceres que omplen `des`/`fins`, comptador per faceta amb els altres filtres, xips actius sota la barra; en mòbil la barra passa de 161 a 292 px, d'aquí l'ENC-012; 59 proves |
| 012 | 2026-12-06 | Mòbil: els filtres en un full | per sota de 48rem la barra és una fila (recompte + «Filtres (N)», 65 px) i els controls es mouen a un `<dialog>` amb `showModal()`; per sobre, cap canvi; 64 proves |
| 013 | 2026-12-06 | Selecció de la setmana, pas 1 | `seleccio.js`: fins a sis actes amb cartell dels set dies que venen, per nivells (organització, categoria) i 2 per comarca, només sense filtres; 16 organitzacions preferides del propietari, i una plaça que els nivells 1 i 2 no omplen queda buida; 80 proves |
| 014 | 2026-12-06 | L'organitzador de l'ADT66 sense noms privats | `organitzadorDeContacte()` a `mapeja-adt66.js`; 39 files d'`events.json` i 112 de `pendents.json` netejades amb la mateixa regla (28 i 84 buides); 4 casos nous a la bateria; esperat de la passada regenerat (només `associacio`) |
| 015 | 2026-12-06 | La llista tallada a una setmana (D-15) | `darrerDiaDelBloc()` a `agenda-logica.js`: set dies o 30 actes, dies sencers; botó «Mostra més actes (N)»; sense tall amb interval de dates; `#d-…` desplega fins al dia; la franja, al davant, en files compactes amb miniatura i plegada a tres; 81 proves al web públic i la lògica |
| 017 | 2026-12-07 | El mapa dels actes (D-18) | `mapa.js` + `mapa-dades.js`: SVG de comarques, un cercle per poble, filtre `municipi` a l'adreça; 227 punts, els 92 municipis d'`events.json` i `pendents.json` hi troben poble; 14 proves noves a `proves/mapa-pobles.test.js` i 5 a la pàgina |
| 018 | 2026-12-07 | La categoria amb icones en pantalla ampla (D-19) | fila de tretze botons amb icona i etiqueta curta ca/fr en lloc del selector a partir de 48rem; el mòbil, igual; 3 proves noves a la pàgina, fotografia del DOM regenerada |
| 019 | 2026-12-14 | Càrrega única: classes d'Òmnium i assajos d'Aire Nou | 35 files `pendent` al final de `pendents.json` (33 classes amb el cartell de cada poble ja a Cloudinary, 2 assajos amb foto de domini públic), 0 saltades; primera càrrega de dades feta per un fil amb PR (`docs/COORDINACIO.md` §2 bis, punt 6) |
| 020 | 2026-12-10 | Els canals RSS de les entitats (D-20) | `eines/fonts-entitats.js`, segon pas de l'Action; memòria per `font_url`; prompt d'extracció sense tocar, imatges per URL; 22 proves a `proves/lector-rss.test.js` amb un tros del canal d'Aire Nou; cap canvi al Worker |
| 021 | 2026-12-11 | Exclusions editorials noves de l'ADT66 (D-21) | cinc entrades noves a `EXCLUSIONS_EDITORIALS` i el Tast eixamplat; 18 proves a `proves/criteri-editorial.test.js`; esperat de la passada regenerat a posta: hi cauen el Mas Gregori i l'escape game de les Caves Byrrh, i res més |
| 022 | 2026-12-21 | El veredicte editorial d'Haiku (D-22) | dues claus noves a l'esquema de la traducció, el criteri editorial sencer al missatge, una frase fixa a `nota_curador` i cap fila apartada; 10 proves a `proves/veredicte-del-model.test.js`; esperat de la passada regenerat a posta: només els recomptes nous de l'informe, cap fila canviada. Les 302 files `pendent` de l'ADT66 tretes de la cua perquè la passada següent les torni a oferir amb veredicte |
| 023 | 2026-12-23 | La tria: destacats, entitats i categories (D-23) | marques `destacat` i `origen` a `events.json`, cinc nivells a `seleccio.js`, casella en publicar i tercera pestanya al curador; 9 proves noves |
| 024 | 2026-12-26 | Les proves, soles a cada push (D-24) | `.github/workflows/proves.yml`: 17 fitxers de proves, 4 verificadors i 7 bateries; la fila 9 de `verifica-camps.js` mira `creaGraella()`; cap canvi al codi de producció |
| 025 | 2026-12-26 | Les errades de la revisió d'arquitectura (D-25, D-26) | `fitxers-github.js` als quatre escriptors; avís a la cua quan un correu falla; l'Action plega als 65 minuts, no corre dos cops alhora i es posa en vermell amb un flux escapçat; el curador comprova les dates i acaba una publicació a mitges; el web torna a carregar una pestanya d'ahir i torna als resultats en filtrar; la vista prèvia de l'enllaç (`og:` a `index.html`). Esperat de la passada regenerat a posta: el nom de la pestanya als avisos i un comptador nou |
| 026 | 2026-12-26 | El digest provat, les crides a Claude en un sol mòdul (D-27) i quatre retocs del web | 17 proves del digest, que van trobar les permanents anunciades abans de començar; `eines/crides-claude.js` amb 13 proves; `events.json` només es torna a baixar si ha canviat; la tria desplega l'acte tocat i no els que tenen el mateix títol; el mapa només recorda el que tria el visitant; CSP a `qui-som.html` i `mencions-legals.html`. Esperat de la passada regenerat a posta: el comptador de tokens |
| 027 | 2026-12-26 | Cartells petits a les miniatures (D-28) | `cartell-petit.js`, cridat des de `creaBotoCartell()` i `creaTargetaSeleccio()`; primera pantalla d'1,37 a 0,37 MB de cartells en mòbil i d'1,35 a 0,36 en escriptori; 3 proves a `proves/miniatures.test.js`; cap canvi a `events.json`, al curador ni al Worker |
| 028 | 2026-12-26 | Fora la còpia manual de cartells (D-07) | esborrats `cartells-a-cloudinary.js`, `puja-cartell.js` i `cloudinary-adapter.js` d'`eines/` (1 805 línies); el curador ja copia cada cartell en publicar; cap canvi al que s'executa |
| 029 | 2026-12-26 | Els punts petits de la revisió, a les portes i a l'Action | hores a `HH:MM` (`horaSegura()`); avís a la cua quan el sostre del dia tanca el correu, i els webs de les entitats ja no hi compten; l'any es dedueix amb el dia de París; cap menció ni cap número als commits; un article que el model no pot llegir mai no es repeteix cada setmana; el registre diu els títols declinats; `eines/genera-worker-concatenat.js` |
| 030 | 2026-12-26 | El curador: una sola fitxa (candidat 3) | `curador-fitxa.js`, amb el DOM idèntic a l'anterior; `errorPerPublicar()` per publicar i per corregir; canviar el testimoni no perd edicions; dues càrregues alhora no dupliquen fitxes; `proves/curador-fitxa.test.js` pitja els botons de debò |
| 031 | 2026-12-26 | El web: una sola porta per als filtres (candidat 4) | `canviaFiltres()`, amb el DOM idèntic; el botó enrere torna a posar els filtres; un canvi de filtre treu el salt de dia de l'adreça; `img-src` a la CSP d'`index.html` |
| 032 | 2026-12-26 | Fora els fitxers que res no fa servir (candidat 8) | `eines/proves-7bis.js`, `eines/deteccio-retirades.js` i `_local/prova-local.html`; tres proves noves amb el flux congelat; l'enum, de dotze còpies a deu |
| 033 | 2026-12-28 | El que va trobar una revisió externa (D-35, D-36) | dates i filtres que no enganyen, cerca, enllaç a cada acte i avís d'error; de l'ADT66, el contacte, els concerts a Música i els llocs en una línia |
| 034 | 2026-12-28 | Segona volta de la revisió externa (D-37) | la tria porta a l'acte, dates passades, cerca per poble, avís de duplicats al curador; i els períodes de l'ADT66 (D-38) |
| 035 | 2026-12-28 | «Entrada gratuïta» de l'ADT66 (D-39) | a les descripcions, si l'oferta ho marca i el text no parla de preus |

ARQ-04 es va tancar sense fer-se (D-04); ARQ-06 era la canonada de recerca
(D-01); ARQ-08, la cua del curador a `curador-cua.js`, es va fer el 22
d'octubre fora d'aquest registre.
