# Criteri editorial — què entra a «Què fas?» i què no

*Establert el 20 d'agost de 2026, a partir de vuit casos decidits per Miquel sobre
la importació de tardor 2026. Aquest document és la capa estable: si un cas nou no
hi encaixa, s'hi afegeix una regla, no s'hi fa una excepció silenciosa.*

*Des del 21 de desembre de 2026 (D-22), l'Action passa aquest document sencer
al model a cada traducció de l'ADT66, i el model en treu un veredicte que només
marca la fila (`nota_curador`), no n'exclou cap. Un canvi aquí canvia el
veredicte de la passada següent, sense tocar cap codi.*

## El principi

El 95 % de la vida pública de Catalunya Nord es fa en francès. Un criteri que
exclogués tot el que no és en català deixaria l'agenda buida i faria del projecte
una capella. Però una agenda que ho acceptés tot seria l'agenda de l'oficina de
turisme amb els títols traduïts.

La línia no és, doncs, la llengua de l'activitat. És **aquesta**:

> **Entra el que FA el país. Queda fora el que el CONSUMEIX.**

Un mercat setmanal fa el país: sosté els petits productors que mantenen el camp
viu. Un tren turístic de 124 € el consumeix: converteix el paisatge en producte
per a qui hi passa. Tots dos es fan en francès; només un dels dos és nostre.

D'aquí surt la conseqüència que ordena tota la resta: **la llengua només decideix
quan la llengua és el contingut.** En un mercat, en un concert, en una exposició o
en una sardana, la llengua és l'envàs. En una conferència, un conte, un film, una
obra de teatre o una visita comentada, la llengua és el producte mateix — i
aleshores sí que compta.

## Les set regles

**R1 — Dues famílies.** Classifica primer l'activitat: és **discurs** (la
substància són paraules: conferència, xerrada, conte, visita comentada, film,
teatre, presentació de llibre) o **no-discurs** (la substància no són paraules:
mercat, concert, exposició, festa, sardanes, taller, fira, esport)?

**R2 — La llengua decideix només al discurs.** Una activitat de discurs en català
o bilingüe entra. En francès, entra **només si el subjecte és el país mateix** —
la seva terra, la seva història, la seva memòria, la seva llengua, els seus
artistes. Si no, es **marca**: va a la cua com a pendent amb el senyal, i decideix
el curador. No s'exclou d'ofici i no es publica d'ofici.

**R3 — Preferència associativa.** Associació, comitè de festes, parròquia, casal,
mediateca, comuna — per damunt d'institució pública, per damunt d'oficina de
turisme, i molt per damunt d'operador comercial. **Una iniciativa comercial que
ven una experiència a visitants queda fora sigui quin sigui el tema**: trens
turístics, tastos empaquetats, esdeveniments esportius de franquícia, concerts de
gran sala.

**R4 — Una visita guiada és discurs.** Per tant fora si no es fa en català: el
producte que es ven és el relat, i un relat en francès sobre patrimoni català és
el país explicat als altres. **Excepció: una OBERTURA de patrimoni no és discurs.**
Una visita lliure, unes muralles obertes gratuïtament per les Jornades del
Patrimoni, un taller que es pot recórrer sol — això és la comunitat obrint el seu
patrimoni a ella mateixa, i queda. A la ingestió de l'ADT66 l'aplica
`eines/exclusions-editorials.js`, amb els dos rescats (menció del català,
«portes ouvertes»).

**R5 — Clàusula de mèrit.** La música clàssica i antiga, i les exposicions de
museu, entren pel seu valor propi, encara que no tinguin cap dimensió catalana. La
qualitat és un bé en ella mateixa i és bo que hi sigui.

**R6 — Clàusula de teixit.** Mercats, fires de productors i **fòrums
d'associacions** entren perquè reprodueixen la base material i social del país.
Aquesta clàusula passa per damunt de l'objecció «això no és cultura»: sense
productors i sense associacions no hi ha cultura a sostenir. **A les associacions
se'ls dona més pes que a les iniciatives comercials.**

**R7 — Davant d'un dubte, investiga l'organitzador.** El cinema és el cas difícil:
un film no diu per ell mateix si l'agenda l'ha de portar. Cerca si l'organitzador
subtitula en català, si té secció catalana, si comunica en dues llengües, si té
domini .cat. Un gest cap al català converteix un cas dubtós en una referència.

## La Fenolleda

*Afegit el 31 d'agost de 2026. No és una regla de què entra, sinó de **on va** el
que entra — però és una decisió del curador igual que les set, i havia de quedar
escrita en algun lloc.*

L'agenda té cinc comarques i prou: Rosselló, Conflent, Vallespir, Capcir,
Cerdanya. La Fenolleda no n'és cap. Però hi arriben actes —fòrums d'associacions,
mercats, festes— i un acte sense comarca no surt a cap filtre del web ni entra a
cap digest de Brevo: publicar-lo sense comarca és no publicar-lo.

> **La Fenolleda va a Rosselló.**

**«La Fenolleda» vol dir tota la comarca històrica, no una llista de pobles.**
Sant Pau de Fenollet i Bellestar són els dos que es van citar primer, perquè són
els que apareixien al material d'aquell moment, però eren **exemples i no la
llista**: qualsevol poble fenolledenc va a Rosselló per la mateixa regla, i
afegir-n'hi un a la taula no és ampliar la decisió sinó aplicar-la. Això queda
dit aquí expressament perquè no calgui tornar-ho a debatre cada vegada que el
flux porti un poble nou.

Els vuit que hi ha a la taula avui: Sant Pau de Fenollet, Bellestar, Maurí,
Ansinyà, Caudiers de Fenolleda, Sant Martí de Fenollet, El Viver i la Tor de
França. La Tor de França hi entra igual que la resta encara que les fonts es
reparteixin entre posar-la a la Fenolleda i posar-la a Rosselló: totes dues
lectures acaben al mateix lloc.

La taula que ho aplica és `eines/comarca-per-poble.js`. És l'única assignació de
tot el fitxer que no ve d'una llista administrativa: la resta surt de
l'Enciclopèdia Catalana i de la Viquipèdia, i aquesta surt d'aquí.

## Els casos que van fixar el criteri

| Cas | Decisió | Per què |
|---|---|---|
| Mercat de Prada, mercat de Ribesaltes | Entra | R6. Es fan en francès i tant se val: sostenen els petits productors. |
| Concerts del Vallespir Barroc, orgue d'Arles de Tec | Entra | R5. Qualitat i alta cultura. A més, «Els Amics de l'Orgue d'Arles de Tec» tenen el nom declarat en català. |
| Visites guiades de Sant Joan de Pladecorts i de Reiners | Fora | R4. Visita de pagament en francès venuda per l'oficina de turisme. |
| Tren Roig, Geotrèn, viatge sensorial de l'Aglí | Fora | R3. Atracció turística; el país hi fa de decorat. |
| Fòrums de les associacions (7 pobles) | Entra | R6. Havia suposat que eren tràmit administratiu: era un error. Són el teixit associatiu presentant-se. |
| Festival Courts Circuit 66 | Entra, i és una referència | R7. Recerca feta: subtitula en francès **i** català, té secció «Curts cat» i un jurat de la federació catalana de cineclubs. |
| Carte Blanche («Esperanza», «Mardochi»), Pellicu-Live, cinema a la fresca «Dragons» | Marcat | R2. Discurs en francès sense cap lligam amb el país. |
| «El Llibre Vivent de passejada» | Entra | R7. Semblava un conte en francès; el Departament publica que és «en français et en catalan», amb títols bilingües i «Entrada gratuïta». |

## Els tres casos més discutibles

Cal saber-ho: aquestes tres decisions són les que es podrien girar.

1. **Aperitius amb els vinyaters (Banyuls) — decidit FORA.** Xoca amb R6: també
   sosté productors. Però no és el productor venent al seu poble; és l'oficina de
   turisme venent un tast de 10 € per omplir l'*arrière-saison*, amb inscripció
   prèvia. La Verema en Festa, en canvi, entra: és la festa del poble.
2. **Visita del semàfor del cap Béar — MARCAT.** És visita guiada en francès (R4
   diu fora), però és gratuïta, municipal, de patrimoni marítim i dins les
   Jornades del Patrimoni. Es deixa al curador.
3. **«Ceret, Llibres i Editors en Festa» — MARCAT.** Festa del llibre d'una
   llibreria associativa, molt arrelada, però el programa és en francès i gira al
   voltant d'Orson Welles. Si algun any hi ha autors catalans, passa a nucli.

## Els quatre nivells

- **NUCLI** — el país fent-se. És el que dona el registre català a l'agenda.
- **PERIFÈRIA** — legítim i publicable, però no és el que la caracteritza.
- **MARCAT** — discurs en francès sense relació amb la cultura catalana. Entra a
  la cua com a pendent, senyalat; el curador decideix.
- **FORA** — no entra.

Sobre les 102 files de la tardor 2026: **40 nucli, 37 perifèria, 8 marcades, 17
fora**. Al fitxer d'importació hi van 85 (tot menys les fora).

Efecte lateral que val la pena: en treure les 17, `Patrimoni i tradicions` baixa
de 49 files a 34. Bona part del desequilibri de categories no era un problema de
l'enum, sinó de què s'hi publicava. El criteri editorial ha arreglat mig problema
d'esquema.

> **Com distingir NUCLI de PERIFÈRIA quan el cas "entra":** NUCLI és el que
> entra per R2, R3, R4 o R6 (dimensió catalana explícita en el discurs,
> preferència associativa, obertura de patrimoni, o teixit associatiu/
> productiu — R6 ja porta en si mateix la reproducció del país, no necessita
> cap lligam addicional). PERIFÈRIA és el que només entra per R5 (mèrit),
> sense cap altre lligam català explícit — R5 admet explícitament «encara
> que no tinguin cap dimensió catalana». Si un cas de mèrit (R5) té a més un
> lligam català explícit per R7, puja a NUCLI — és el cas de l'orgue d'Arles
> de Tec.

---

## Exclusions per criteri polític (1 d'octubre de 2026)

Tres punts, i cap més:

- **(a) Per lloc, automàtic.** La programació del cinema d'Elna no entra a
  l'agenda. Ho aplica `eines/exclusions-editorials.js` a la ingestió de l'ADT66,
  sense cap intervenció del curador: l'oferta no arriba a `pendents.json` ni
  gasta cap crida al model. El cinema s'identifica per l'adreça (13, boulevard
  Voltaire): una projecció d'un altre organitzador a Elna, en una altra adreça,
  entra a la cua com qualsevol oferta (decisió del 6 d'octubre de 2026).
- **(b) Per contingut, cas per cas, decidit pel curador.** Per exemple, els
  actes de l'agermanament Perpinyà–Palma, les visites al patrimoni militar i
  les exposicions municipals sobre la Sanch. No hi ha cap regla automàtica: el
  curador rebutja la fila a `curador.html`.
- **(c) No s'exclou per organitzador.** Els serveis municipals que sostenen la
  cultura catalana, com la Mediateca de Perpinyà, es continuen publicant.

---

## Activitat comercial: tastos i visites de caves

*1 d'octubre de 2026.* S'exclouen els tastos i les visites de caves o de
domaines privats, perquè són activitat comercial; es mantenen les festes del
vi organitzades per un municipi o una associació.

La clau, que aplica `eines/exclusions-editorials.js` (regla «Tast comercial»)
sobre el títol i la descripció francesos del flux de l'ADT66:

- **A:** el títol o la descripció parlen de tast o de visita de cave/domaine;
- **B:** i hi surt un lloc vinícola (domaine, cave, caveau, château, vignoble,
  cellier, vigneron) com a paraula sencera;
- **C:** i el títol no té cap paraula de festa o d'espectacle com a paraula
  sencera, en singular o plural (festa, fira, verema, festival, spectacle,
  theatre, scene, concert, conte, i les formes franceses fete, foire i
  vendange, perquè el flux de l'ADT66 és en francès) ni de mercat (marché,
  mercat). «Spécial fêtes», «pour les fêtes» i «de fin d'année» no compten com
  a festa: volen dir Nadal.

*11 de desembre de 2026.* A també diu l'aperitiu i la trobada vinyatera
(«apéritif vigneron», «Instants vignerons», «rendez-vous vigneron», «accord
mets et vins»): l'«Apéritif vigneron» del Mas Gregori i les «Instants
vignerons» de Portvendres no deien «dégustation» enlloc i passaven. I els
**mercats en un domini** no segueixen cap regla permanent: el mercat de Nadal de
Calce i el Petit marché des créatrices havien caigut sota la regla, i hi ha
vegades que són pertinents (R6). Arriben a la cua i els decideix el curador.

En cas de dubte, l'oferta entra a la cua: una exclusió silenciosa és pitjor que una fila de més per al curador.

El log de cada passada llista cada exclusió, perquè el curador la pugui auditar.

---

## Exclusions de l'11 de desembre de 2026

Decidides per Miquel amb un exemple i un contraexemple cadascuna. Totes les
aplica `eines/exclusions-editorials.js` sobre l'oferta crua de l'ADT66, abans de
cap crida al model, i totes són de paraules: cap model no hi decideix res.

| Regla | Fora | Es queda | Per què |
|---|---|---|---|
| Guia de muntanya de pagament | Un acompanyant de muntanya («accompagnateur en montagne», «guide de montagne») ven la sortida: el canal de Bohère, Racrêtes | La sortida d'una associació o d'un espai natural: Vall'respir als Banys | R3: és una experiència venuda. La sortida associativa ensenya a cuidar la natura fora del comerç |
| Escape game | El títol és un escape game («escape game», «escape room», «jeu d'évasion»): Caves Byrrh | Un programa que en porta un (mercat, festa, festival): So Nadal al Soler | R3: producte comercial estàndard. Un escape game original o associatiu es pot enviar per les portes manuals |
| Concurs de bellesa | «Miss» al títol amb gala, elecció, concurs, coronació, ambaixadora o bellesa: Gala Miss Excellence Roussillon | Un film que es digui «Little Miss…» | Reprodueix estereotips de gènere que no deixen créixer lliures les nenes |
| Le Noël de Perlimpinpin | La sèrie de Nadal de la Loge de Mer, pel títol | Els altres actes de la Loge de Mer: la Festa del Tió | Programa comercial repetit, sense dimensió associativa, sempre amb el mateix cartell |
| Gira comercial al Palais des Congrès | Candlelight o Disney al títol, a Perpinyà, al Palais des Congrès | El ballet, la simfònica, tot l'Archipel i El Médiator: Casse-Noisette, la masterclass Ableton | R3, «concerts de gran sala». L'oferta d'alt nivell que només es fa en aquests espais la decideix el curador |
| Sessions del Dojo dels Banys *(22 de desembre)* | Les sessions de la sala del Dojo dels Banys i Palaldà: gimnàstica suau, ioga sobre cadira, reforç muscular | Els altres actes dels Banys | L'organització no vol que s'anunciïn |

**Les grans institucions de Perpinyà no s'exclouen per lloc.** Entre l'Archipel,
El Médiator i el Palais des Congrès, el curador n'havia publicat cinc i rebutjat
sis: el lloc no diu prou. Només surten les gires comercials.

---

## Precisions del 21 de desembre de 2026

Decidides per Miquel després de revisar la primera passada amb veredicte del
model (253 files). Modulen les set regles: on una d'aquestes diu una cosa més
concreta que R1–R7, mana aquesta. No les aplica cap codi; el model les llegeix
aquí.

**Associacions i biblioteques.** Un acte associatiu es publica gairebé sempre,
encara que no tingui cap lligam amb la cultura catalana (un taller de dibuix
manga). Els tallers i les activitats de les associacions i de les mediateques
són sovint gratuïts, sense pantalla, fan comunitat i s'adrecen sovint als
joves: la manca de dimensió catalana no els treu.

**Infants i famílies.** Les activitats per a infants tenen més tolerància amb
la manca de catalanitat: són sobretot per a la gent del poble, i a la Catalunya
Nord cal fer lloc perquè les famílies hi tinguin vida, sobretot amb activitats
gratuïtes.

**Mida del poble.** Com més petit és el poble, més tolerància. A Perpinyà, on
passa la major part de l'oferta del flux, l'exigència és la més alta: un acte
de Perpinyà ha de ser més clarament català que el d'un poble per entrar. Elna
té el mateix grau d'exigència que Perpinyà (vegeu també les exclusions per
criteri polític). Un poble que publica molt al flux també rep un criteri més
estricte que un poble petit i aïllat: Sant Cebrià de Rosselló hi és
sobrerepresentat, i una exposició o un taller de Sant Cebrià sense res de
català no entra. Tuïr també publica molt i rep el mateix tracte. A les viles
grans i dinàmiques (Perpinyà, Sant Cebrià, Tuïr), **una fitxa sense imatge
perd punts**: entre entrar i no entrar, decanta cap a fora.

**Programació municipal de Perpinyà.** La música religiosa en un espai
patrimonial durant les festes religioses, o el pessebre gegant a la via
pública, no entren, encara que en un altre lloc serien activitats de qualitat
o tradicions catalanes: aquí el patrimoni hi fa de decorat d'una programació
institucional, no és el país fent-se.

**Cinema.** Només si és documental, si hi ha els autors o productors, si
tracta del país o si és en català. La resta de cinema, fora.

**Festes de temporada (Halloween, Nadal, Cap d'Any…).** Només si porten una
dimensió catalana concreta: una xocolatada, fer cagar el tió, un grup local
(la banda Els Tirons a Ceret). Unes «animacions de Nadal» sense res d'això,
fora: no aporten res a la catalanitat. Halloween, fora: arriba de fora i ocupa
el lloc de les tradicions catalanes d'aquells dies (Tots Sants, la castanyada).
Una cursa o una activitat de Nadal per a infants pot entrar a títol d'infants
i famílies.

**Revetlla de Cap d'Any.** És una festa de tot el món, sense cap tradició
forana que n'esborri una de catalana, i per això entra **quan és pública**:
la revetlla del poble, del comitè de festes o d'una associació. **Fora els
sopars i revetlles de restaurant**, encara que la carta del restaurant sigui
molt catalana: el menú de Cap d'Any és el de la temporada, no el país, i és un
acte privat.

**Rifles.** No són una activitat catalana, però les rifles de final d'any són
una característica del territori i una manera de fer diners de les
associacions locals. Entren les associatives; una rifa comercial, fora.

**Donació de sang.** Entra. No té res de català, però és una necessitat
social: falten donants.

**Mercats.** Els mercats que no són de temporada entren tots (R6). Els de
temporada (de Nadal, d'estiu…) queden fora si no tenen una activitat o una
dimensió catalana clara. Excepció: una activitat concreta d'un mercat que
s'anuncia a part s'avalua sola. Un concert dins d'un mercat de Nadal sense res
de català: el mercat, fora; el concert, s'avalua com a concert.

---

## Les portes manuals: correu i formulari

Qui escriu a agenda@clm.cat o omple el formulari s'ha pres la molèstia de fer-ho.
Llevat del filtre d'espam, aquestes trameses no passen per cap descart automàtic:
el curador les accepta si no hi ha un bon motiu per no fer-ho. Si la data de fi és
anterior a la d'inici, la fila arriba igualment, amb un avís perquè el curador la
corregeixi.
