# CLAUDE.md — «Què fas?» · Agenda de Catalunya Nord

*Constitució del projecte per a l'agent de codi. Sempre en context. Descriu el
sistema tal com és avui; la història, les decisions tancades i les lliçons són
a `NOTES.md`.*

---

## 1. Què és

Una agenda cultural automatitzada i de cost gairebé zero per a **Catalunya Nord**
(les cinc comarques: Rosselló, Conflent, Vallespir, Capcir, Cerdanya). Nom públic:
**«Què fas?»**. Projecte d'una sola persona voluntària (Miquel, el propietari), que
**no és desenvolupador professional**: tot ha de continuar sent reparable per ell,
sol, al cap de sis mesos.

L'arquitectura — tota, i l'única. Són **dos contextos d'execució**, no un: el
Worker, que treballa **per esdeveniment** i en directe, i l'Action, que treballa
**per lot** i periòdicament. Els dos escriuen al mateix `pendents.json` i cap
dels dos no toca mai `events.json`.

```
associació ──correu──► agenda@clm.cat ──► Cloudflare Email Routing
                                                │
associació ──formulari Typebot──► POST ──►  UN SOL WORKER (Cloudflare)
                                            ├─ email():     reenvia l'original a Gmail (arxiu) → parseja → Cloudinary (cartells) → Claude (text i cartells, un o més actes, D-13) → pendents.json
                                            ├─ fetch():     mapa determinista del formulari → Claude tradueix la llengua que falta (D-12) → pendents.json
                                            └─ scheduled(): digest setmanal per comarca via Brevo
                                                │
flux ADT66 ──────────────────────────────►  UNA SOLA ACTION (GitHub Actions)
                                            └─ .github/workflows/sincronitza-adt66.yml
                                                 └─ eines/sincronitza-programada.js
                                                      sincronitza → mapeja → classifica → filtra → tradueix (Claude) → pendents.json
                                                      (Claude sí, fins a dos intents per fila; Cloudinary no;
                                                       només s'encua el que Claude ha traduït, D-10)
webs de les entitats (RSS) ───────────────►         └─ eines/fonts-entitats.js (segon pas, D-20)
                                                      canal → articles nous (font_url) → Claude (text i imatges) → pendents.json
                                                 (els dos passos criden Claude per eines/crides-claude.js, D-27)
                                                │
                              curador.html (GitHub Pages) ──valida──► events.json
                                                │
                              web públic estàtic (GitHub Pages) llegeix events.json
```

- **`events.json`** (arrel del repositori) és la font de veritat del que és públic,
  i només hi ha actes que no han passat: cada publicació en treu els passats (D-08).
- **`pendents.json`** (arrel del repositori) és la cua de revisió del curador
  **i la memòria de rebuig del projecte**: rebutjar una fila no la suprimeix, li
  posa `estat = "rebutjat"` i la deixa on és; publicar tampoc no la suprimeix, hi
  posa `estat = "publicat"`. Per això la cua del curador filtra explícitament
  `estat === 'pendent'` en pintar.
- **`credits-cartells.json`** (arrel) diu quins cartells es poden ensenyar i amb quin
  crèdit (D-30). El web, el portal i el curador el llegeixen. No és estat: `eines/busca-credits.js`
  el refà sencer a partir dels altres dos i de DATAtourisme.
- El **Gmail d'arxiu** només rep correu reenviat pel Worker. Cap script no hi viu.
  És el registre permanent de cada tramesa original.

Públic: la ciutadania nord-catalana en general. To: obert, cultural, acollidor —
**mai activista ni polític**.

## 2. Com treballar

- **Fes la cosa més simple que funcioni.** Cap funcionalitat, abstracció ni
  refactorització més enllà del que la tasca demana. No dissenyis per a necessitats
  hipotètiques.
- **Quan tinguis prou informació, actua.** Si hi ha una tria oberta, proposa una
  recomanació, no un menú.
- **Abans d'informar de progrés, audita cada afirmació contra un resultat real
  d'aquesta sessió.** Si una prova falla, digues-ho amb la sortida; si un pas s'ha
  saltat, digues-ho.
- **Atura't només quan calgui de debò:** una acció destructiva, un canvi real
  d'abast, o una dada que només el propietari pot donar (claus, DNS, comptes).
- **`NOTES.md` és l'única història del projecte.** Abans de tocar una part,
  llegeix-ne les entrades: hi ha les decisions que no es reobren (§2), el que se
  sap de les fonts i els errors que no s'han de repetir. Una lliçó per entrada,
  amb resum i el perquè; les que resultin errònies s'esborren. Una decisió nova
  hi entra amb el número següent. No hi dupliquis el que el repositori ja
  registra.
- **Cap carpeta d'arxiu, cap document de feina que sobrevisqui a la feina.** Una
  eina d'un sol ús s'esborra quan el seu resultat és commitat; un handoff, un
  sondeig o un informe, quan el que ensenya ha passat a `NOTES.md` o aquí. El
  passat el guarda git.
- Si una petició xoca amb una restricció del §3, **fes aflorar la tensió** i
  proposa l'alternativa més simple dins l'esperit — no trenquis el patró en silenci.
- **Perfils de sub-agent a `.claude/agents/`:** `agenda-lector` (només lectura:
  anàlisi i verificacions, sense git ni escriptures), `agenda-auditor` (només
  lectura: evidències d'arquitectura, sense judici) i `agenda-implementador`
  (canvis de codi amb una especificació completa, sense git ni fitxers d'estat).
  Git i l'escriptura de `pendents.json`/`events.json` són només del coordinador.
- **Coordinació amb Claude Chat:** encàrrecs (`ENC`) i informes (`INF`) segons
  `docs/COORDINACIO.md`, que diu també quin criteri guanya quan *Clean Code* i els
  mòduls profunds no diuen el mateix.
- **Proves:** amb `node:test` i `node:assert`, que venen amb Node (zero
  dependències). Viuen a `proves/` i s'executen una per una:
  `node --test proves/<nom>.test.js`. La majoria de mòduls d'`eines/` porten
  també una bateria pròpia (`node eines/<nom>.js`), però **no executis mai la
  carpeta sencera**: `eines/adt66-sincronitza.js` baixa el flux.
  Un fitxer de `proves/` que fa `require` d'un mòdul d'`eines/` no pot dur al nom
  el nom de cap mòdul d'`eines/`: les guardes de les bateries miren
  `process.argv[1]` per subcadena i s'engegarien. `proves/passada-action.test.js`
  és la xarxa de la passada de l'Action: una refactorització no en pot canviar la
  sortida. A cada push de codi, `.github/workflows/proves.yml` les executa totes,
  amb els quatre verificadors i nou bateries d'`eines/` (D-24): avisa, no
  bloqueja res. Una prova nova hi entra sola; un verificador nou s'hi afegeix.

## 3. Restriccions innegociables

- **Només capes gratuïtes:** Cloudflare (Email Routing + Workers + Web Analytics), GitHub Pages,
  Cloudinary, Brevo. Cap infraestructura de pagament, mai.
  **Única excepció, decidida pel propietari el 23 d'octubre de 2026:** l'API de
  Claude (Anthropic). No és cap capa gratuïta: és un servei de pagament que
  cobreix el crèdit mensual gratuït de l'organització. Per això l'excepció només
  val amb **un límit de despesa a la consola d'Anthropic que no passi del
  crèdit**, i sense cap targeta amb recàrrega automàtica: quan el crèdit
  s'acaba, les crides han de fallar, no cobrar. El compte del cost és a
  `NOTES.md`.
- **Cap framework, cap eina de compilació, cap npm.** JavaScript vanilla pertot.
  **Única excepció:** `postal-mime`, *vendoritzat* — un sol fitxer fixat, copiat
  al repositori amb la versió i l'URL d'origen al comentari de capçalera. Cap
  `package.json`, cap `node_modules`.
- **Desplegament sense cadena d'eines:** el Worker es desplega **només** enganxant
  `worker/worker-concatenat.js` a l'editor del tauler de Cloudflare. És un fitxer
  generat: `postal-mime.js` sense el seu `export`, un bàner, i `worker/worker.js`
  sense l'`import`. Es toca `worker.js`, es regenera el concatenat al mateix
  commit (`node eines/genera-worker-concatenat.js`) i s'enganxa sencer; mai al revés. Abans d'enganxar-lo,
  `node eines/verifica-worker-concatenat.js` i
  `node eines/verifica-copies-worker.js` (les còpies literals de mòduls de Node
  que porta el Worker) han de sortir en verd. El Git Build
  de Cloudflare és desconnectat a posta, i cap `wrangler` ni cap fitxer de
  configuració de desplegament: dues vies alhora es trepitgen en silenci.
- **Cap base de dades.** L'estat viu en dos fitxers JSON al repositori
  (`events.json`, `pendents.json`) i prou.
- **Cap compte d'usuari, cap login, cap servidor més enllà de l'únic Worker.**
- **Les imatges viuen a Cloudinary, mai a Git.**
- **Bilingüe, català primer,** a tot el que veu el públic (§6). Excepció única:
  `curador.html` és només en català — l'únic usuari n'és el curador.
- **Els secrets viuen als Secrets del Worker** (`ANTHROPIC_API_KEY`,
  `GITHUB_TOKEN`, `BREVO_API_KEY`, `TYPEBOT_SECRET`, `ADRECA_ARXIU` + IDs de
  llistes Brevo). El `CLOUDINARY_CLOUD_NAME` no és secret i és una variable de
  text del tauler. Mai al codi, mai als registres, mai a Git.
- El token de GitHub és **de gra fi, limitat a aquest repositori, només
  `contents: write`**.

## 4. L'esquema — canònic i exacte

**Divuit camps**, amb aquests noms i aquest ordre, idèntics a tot arreu. No en
canviïs mai cap sense tocar **tots** els llocs de la llista del §4 bis alhora.
Els disset primers descriuen l'acte i són públics; el 18è, `nota_curador`,
descriu la fila i no surt mai de la cua.

1. `id` — `YYYY-MM-DD-slug` (ex.: `2026-09-14-ball-prats`); buit si no hi ha data
2. `titol` — títol, en català
3. `data_inici` — `YYYY-MM-DD`
4. `data_fi` — `YYYY-MM-DD`; igual a `data_inici` si és d'un sol dia.
    Mai anterior a `data_inici` (D-05): a l'ADT66 no es pot produir; a les portes
    manuals el Worker ho avisa a `nota_curador`.
5. `hora` — `HH:MM` 24 h; buit si tot el dia o desconegut. A les portes,
    `horaSegura()` hi porta «21h30» o «9:30»; el que no s'entén es queda amb un
    avís, i el curador no publica res que no sigui `HH:MM` o buit
6. `lloc` — nom del local
7. `municipi` — poble, en forma catalana quan es coneix (Perpinyà, Prada, Ceret)
8. `comarca` — una de les 5 exactes, si no `""`
9. `categoria` — una de les 13 exactes, si no `""`
10. `descripcio_ca` — 2–4 frases, català natural
11. `descripcio_fr` — traducció francesa fidel de `descripcio_ca`
12. `associacio` — entitat organitzadora
13. `imatge_url` — URL de Cloudinary; `""` si no n'hi ha.
    La del formulari només s'accepta si és del Cloudinary de l'agenda.
14. `font_url` — enllaç a la font original; `""` si no n'hi ha.
    Només `http:` o `https:` (`esUrlSegura()` de `url-segura.js`), com tota
    adreça que va a un enllaç.
15. `estat` — `pendent` · `publicat` · `rebutjat`
16. `data_entrada` — marca de temps ISO de creació de la fila
17. `periodicitat` — activitat permanent: frase lliure en català («cada
    dissabte al matí»); `""` vol dir «acte puntual», no «no ho sabem». Les
    regles (Q1–Q5) són a `NOTES.md`, «Activitats permanents».
18. `nota_curador` — avisos per a qui revisa la fila; `""` per defecte, i
    l'únic dels divuit que **no** arriba a `events.json` (vegeu més avall)

**Dues marques opcionals, només a `events.json`** (D-23): `origen: "entitat"`
(l'acte no ve de l'ADT66, i es dedueix en publicar, de l'absència del tag a
`nota_curador`; o qui l'organitza ha dit que sí al cartell, i ho marca el curador,
D-34) i `destacat: "si"` (el curador el vol a «La tria de la setmana»).
Les escriu només `curador.html` (`ambMarquesDeTria()`) i les llegeix
`seleccio.js`; `origen`, també els crèdits dels cartells (D-30). No són camps de l'esquema: quan no toquen **no hi són**, no van mai
a `pendents.json`, i ni el model ni el Worker ni l'Action no les coneixen.

**Comarques:** Rosselló · Conflent · Vallespir · Capcir · Cerdanya
**Categories (13):** Música · Teatre · Dansa i ball · Conferència · Exposició ·
Mercat · Cinema · Taller · Activitat infantil · Patrimoni i tradicions ·
Concentració · Esports · Vida associativa

Regles de què depèn el codi:

- **Tot camp és una cadena.** Valor desconegut = `""` — mai `null`, mai omès.
- `imatge_url`, `font_url`, `estat` i `data_entrada` **els omple el sistema, mai el
  model d'extracció** (el prompt els retorna buits expressament).
- **No et refiïs mai de l'`id` que retorni el model:** reconstrueix-lo sempre amb
  `creaId(dataInici, titol)`. Coerceix `comarca` i `categoria` a la llista permesa
  amb `valorPermes(...)`, si no `""`. L'`id` no és únic (tres paraules del
  títol): per identificar una fila, `id` + `titol` + `municipi`.
- **La fila d'una porta surt per `filaSegura(campsBruts, origen)`**
  (`eines/fila-segura.js`): els divuit camps en ordre i tots cadenes, un sostre
  de caràcters per camp de text (amb avís si talla), el títol en una sola línia
  (va al missatge dels commits), dates `AAAA-MM-DD` o `""` amb avís, l'hora `HH:MM`, les dues
  llistes, adreces http(s), `id`/`estat`/`data_entrada` del sistema, i cap
  claudàtor a `nota_curador` fora del tag `[ADT66 id: …]` del davant. Només
  sanitza: no decideix res d'entrar (D-04). Es crida a la porta, **abans de cap
  fusió**. Hi passen les tres portes: l'ADT66 (`mapejaOfertaADT66()`, i la
  traducció de l'Action per `campSegur()`), i el correu i el formulari del
  Worker, que en porta una còpia literal (`verifica-copies-worker.js`).
  `proves/portes-del-worker.test.js` prova les dues portes del Worker a Node,
  amb GitHub i Claude falsos.

**Regles pròpies d'`estat` a `pendents.json`** — `rebutjat` hi és **persistent**:

- **Rebutjar no suprimeix la fila.** `rebutja()` a `curador.html` llegeix
  `pendents.json`, posa `estat = "rebutjat"` a la fila i torna a escriure el
  fitxer sencer. Cap `splice`, cap fila treta.
- **Per això `pendents.json` és la memòria de rebuig del projecte.** Un acte que
  el curador ha dit que no ha de deixar rastre en algun lloc, o la
  sincronització automàtica de l'ADT66 el tornarà a oferir cada setmana. Aquest
  lloc és el mateix fitxer, perquè el §3 diu que l'estat viu en dos fitxers JSON
  i prou.
- **La cua només pinta `estat === 'pendent'`**, i el filtre és literalment això,
  no `!== 'rebutjat'`: qualsevol estat nou o inesperat queda fora de la cua per
  defecte, que és el costat segur.
- **Publicar marca, igual que rebutjar:** dues escriptures, `events.json` primer
  i després **substituir**, a la mateixa posició de `pendents.json`, la fila per
  la publicada (`estat = "publicat"`, `nota_curador` intacta, els 18 camps).
  `events.json` no conserva `nota_curador`, on viu el tag `[ADT66 id: …]`: sense
  la fila, la passada següent no reconeixeria l'oferta publicada.
- **Corregir o despublicar un acte (D-16, D-32)** és la pestanya «Activitats
  recurrents» del curador: hi surten els que duren, i la cerca hi troba qualsevol
  altre publicat. Escriu només `events.json` i deixa la fila `publicat`
  de `pendents.json` com era, perquè l'ADT66 no el torni a oferir.
- **Completar un acte publicat amb el que envia l'entitat (D-32)**: el botó «Completa…»
  d'una fila de la cua sense tag de l'ADT66 posa el cartell i els camps plens a l'acte
  d'`events.json` (mateix `id`, `origen: "entitat"` si porta cartell) i després
  marca la fila `rebutjat`. És l'única via per donar cartell a un acte que ja és al web.
- **La poda de l'Action (`podaCaducades()`) i la del curador (`podaEventsPassats()`, D-08)
  treuen les `pendent`, `rebutjat` i `publicat` que ja han passat**, amb l'única regla
  `esCaducada()` a `curador-cua.js` (el Worker en porta una còpia literal). Una fila sense
  data utilitzable o amb un estat inesperat no es poda mai; si no es pot publicar res del
  lot, no s'escriu res, ni la poda.
- **El curador poda `events.json` a cada publicació (D-08)**, al mateix commit
  i amb la mateixa regla: `podaEventsPassats()` a `curador-cua.js`, amb l'avui
  del rellotge del navegador. La regla de «ja ha passat» és una de sola,
  `esCaducada()` a `curador-cua.js`, i `podaCaducades()` la hi va a buscar (el
  Worker en porta una còpia literal, `verifica-copies-worker.js`). Si no
  es pot publicar cap acte del lot, no s'escriu res, ni la poda.
- **En fusionar dues files duplicades, l'estat es resol per precedència i mai
  per posició.** L'ordre, de més fort a més fluix, és
  **`publicat` > `rebutjat` > `pendent`** (i, si cap dels dos no és cap dels
  tres, el primer que digui alguna cosa). Ho decideix
  `resolEstat(estatA, estatB)` a `eines/dedup-esdeveniments.js`. `publicat`
  primer perquè ja ha passat el filtre humà; `rebutjat` abans que `pendent`
  perquè un rebuig és una decisió sobre l'**esdeveniment**, no sobre la fila.
- **Tot mòdul nou que llegeixi `pendents.json` ha de declarar quins estats
  tracta**, al bàner de dalt del fitxer, i filtrar-los explícitament amb
  `=== 'pendent'` —mai `!== 'rebutjat'`. L'estat que cada mòdul existent tracta és al
  seu bàner.
- **L'Action no reescriu mai una fila que ja és a la cua.** `curador-cua.js`
  troba la fila comparant-la sencera (`JSON.stringify`); si canviés mentre el
  curador la té oberta, la seva decisió fallaria amb «ja no era a la cua».

## 4 ter. Ancoratge contra el que ja tenim — dues capes, i el biaix cap a encuar

Quan una font externa torna a oferir el mateix acte cada setmana, cal saber si
ja el tenim. `eines/dedup-contra-fitxers.js` ho resol en **dues capes de força
diferent**, i **no escriu res**: torna una etiqueta per oferta
—`ja_publicat` · `ja_a_la_cua` · `ja_rebutjat` · `nova`— i qui la crida decideix.
**`events.json` només es llegeix; d'aquesta capa no en surt mai cap escriptura.**

- **Capa 1, exacta, contra `pendents.json`.** El tag `[ADT66 id: …]` que
  `mapejaOfertaADT66()` deixa a `nota_curador` es torna a llegir amb
  `extreuIdentificadors()` d'`eines/adt66-identificador.js`, que en llegeix
  **tots** els tags d'una nota; l'oferta entrant en porta un de sol i el llegeix
  amb `extreuIdentificador()`. Igualtat d'identificador, cap llindar. Mira
  **totes** les files del fitxer, sense filtrar-ne cap per estat: filtrar-hi
  «només les pendents» faria tornar cada setmana l'oferta rebutjada, i l'oferta
  publicada la protegeix la seva fila `publicat` (`ja_publicat`).
- **Capa 2, difusa, contra `events.json`.** Les files d'`events.json` no porten
  identificador i no en portaran mai (`recullFitxa()` deixa `nota_curador`
  fora), i `font_url` no el pot portar (`NOTES.md`, «El flux de l'ADT66»). Es
  reutilitza `comparaEsdeveniments()` sencer —municipi normalitzat +
  `data_inici` com a clau dura, Jaccard dels títols com a desempat— i s'hi posa
  un llindar **més exigent** al damunt.

**La regla que mana el disseny: si dubtes, ENCUA.** Un duplicat a
`pendents.json` és visible i el curador el resol en un clic; un acte descartat
per error no el veurà mai ningú. Tot el que no sigui una coincidència clara
surt com a `nova`.

**El llindar de la capa 2 és 0,75, no el 0,55 del mòdul de dedup**: allà fusionar deixa una
fila a la cua, aquí passar el llindar vol dir que l'acte no arriba enlloc. La justificació
mesurada és a `NOTES.md` §5.4. Direcció acceptada de l'error: un duplicat s'encua.

Un `estat` de `pendents.json` que no sigui cap dels tres **no s'endevina**: la
capa 1 no diu res i l'oferta acaba a `nova`. El costat segur d'aquest mòdul és
deixar-la ENTRAR, al contrari que a `curador.html`, on és deixar-la FORA de la
cua. Als dos llocs el costat segur és el que no fa desaparèixer informació
sense que ningú ho vegi.

**`nota_curador` és un camp de servei: descriu la fila, no l'acte.** L'escriuen només els agents de
darrere (`mapejaOfertaADT66()`, la passada de l'Action, la fusió de dedup, el
Worker); ni el model, ni el Typebot, ni cap persona. El frontend públic no la llegeix mai.
`curador.html` la mostra com un avís groc, no editable (sense `data-camp`). **No arriba mai a
`events.json`, i és deliberat** (29 d'agost de 2026; no l'«arreglis»): `recullFitxa()` construeix
els 17 camps públics exactes. En fusionar dues files es queden totes dues notes (`ajuntaNotes()`).
Justificació completa: `NOTES.md` §5.2.

## 4 bis. On viu l'enum — la llista completa

**Un valor nou de `comarca` o de `categoria` s'ha d'afegir als deu llocs de la
taula el mateix dia**, o el sistema el buida sol: `valorPermes()` retorna `""`
per a tot el que no és a la seva llista, i tant `curador.html` com el Worker el
criden en desar.

**No ho comprovis a mà —hi ha un guió que ho fa:**

```
node eines/verifica-enum.js
```

Llegeix les dues llistes bones de `prompts/extract-event.txt` (el mestre, §7),
les compara amb totes les còpies, i torna 1 si res no quadra. Enxampa un valor
que falti, un que sobri, l'ordre canviat, el numeral del prompt que es queda
enrere («una d'aquestes **deu**» amb tretze valors a la llista) i una còpia del
prompt del Worker que hagi deixat de ser literal. **Executa'l sempre que toquis
un enum, i abans de desplegar el Worker.** El germà per al joc de camps és
`node eines/verifica-camps.js`.

`node eines/verifica-enum.js` llista les deu còpies vives (set fitxers: prompt mestre, Worker i
el seu concatenat, `app.js`, `curador-fitxa.js`, `eines/dedup-esdeveniments.js`,
`eines/fila-segura.js`) i les compara.

**Els dos documents que també l'escriuen** i que queden desfasats si no es
toquen: aquest fitxer (§4) i `docs/pas-5-typebot-questionari.md`.

**Una còpia congelada que NO s'ha de sincronitzar mai:**
`img/_ds/clm-vallespir-design-system-*/_ds_bundle.js`, export d'una eina de
disseny del 27 d'agost de 2026, amb una còpia fossilitzada de `CATEGORIES` a
dins. **Cap pàgina no el carrega**: els dos `.dc.html` d'`img/_disseny/` només en fan
servir `tokens/colors.css`. És una fotografia, no codi.

*La resta d'ocurrències del repositori són **dades o casos de prova**, no
enums: `events.json`, `pendents.json`, `events-exemple.json` i `proves/dades/`.
No es toquen quan creix l'enum.*

## 5. Estil de codi

- **Una funció = una feina.** Explícit per damunt d'implícit:
  `if (estat === 'publicat')`, mai `if (fila[14])`.
- **Noms de domini en català:** `carregaEsdeveniments`, `creaTargeta`,
  `analitzaCorreu`, `construeixFila`. Abreviatures acceptades: `url`, `id`, `ca`,
  `fr`.
- Un comentari d'una línia a cada funció; un bloc bàner a dalt de cada fitxer;
  separadors de secció amb guions.
- `async/await` amb `try/catch` explícit; gestió d'errors explícita a cada crida
  d'API; mai registrar cap clau.
- Cap truc: ni ternaris niats, ni desestructuració als arguments, ni one-liners
  encadenats en codi crític.
- **Autoprova de tot fitxer:** podria el propietari, no professional, obrir-lo al
  cap de sis mesos i arreglar-hi un error sense demanar ajuda? Si no, simplifica.
- Als documents, cita una funció o un bloc pel nom, mai per `fitxer:línia`:
  les línies es mouen.

## 6. Protocol lingüístic (tot el que veu el públic)

Català sempre primer; el francès just a sota, més petit, en Georgia itàlica i
apagat. Separador bilingüe: ` · `. Apòstrofs corbats (`l'agenda`, `d'agost`) i
contraccions correctes (`a l'1`, `al 20`, `Fins al…`; francès `1er`, `Jusqu'au`).
Les dues llengües no comparteixen mai tipografia: Fraunces (títols catalans),
Montserrat (cos català i UI), Georgia itàlica (francès). Cap exclamació
publicitària.

## 7. Mecànica dels serveis (fets, no decisions)

- **Claude (Anthropic)** — **Una constant de model per camí, que no es mouen
  juntes**: al Worker, `CLAUDE_MODEL` = `claude-haiku-5-5`; a l'Action,
  `CLAUDE_MODEL_TRADUCCIO` = `claude-haiku-5-5` (ADT66), `CLAUDE_MODEL_CARTELLS` =
  `claude-haiku-5-5` (els cartells de l'ADT66, D-41), `CLAUDE_MODEL_FRASES` = `claude-haiku-5-5` (D-42) i
  `CLAUDE_MODEL_FONTS` =
  `claude-haiku-5-5` (webs de les entitats, D-20). A l'Action, la petició, el
  ritme i el pressupost són a `eines/crides-claude.js` (D-27); el Worker té la seva
  crida a part. Tots amb
  `CLAUDE_MAX_TOKENS` = 8192, perquè el pensament hi compta. Haiku i prou: el
  model següent costa vint vegades més i el pitjor mes ja no cap en el crèdit.
  Un `fetch` a `https://api.anthropic.com/v1/messages` i cap SDK (§3: cap npm).
  Capçaleres `x-api-key` (mai a l'URL ni al registre) i `anthropic-version` =
  `CLAUDE_VERSIO_API` (`2026-10-21`, fixa a posta); el cos de la petició és a `NOTES.md` §5.5.
  **Cap `temperature`**: la versió `2026-10-21` la rebutja.
  El text es busca pel **tipus de bloc** (`type === 'text'`), mai per la
  posició, i un `stop_reason` `max_tokens` o `refusal` és un error. Resposta
  parsejada defensivament del primer `{` a l'últim `}`. Si mai retorna 404 amb
  el nom del model, és cicle de vida normal d'Anthropic: mira quin Haiku hi ha
  vigent i canvia la constant.
- **Prompt d'extracció** — `prompts/extract-event.txt` és el mestre; la còpia dins
  el Worker ha de ser-hi **idèntica, al peu de la lletra**. `{{AVUI}}` se
  substitueix per la data d'avui (`YYYY-MM-DD`), serveix només per inferir un any
  absent; `{{CARTELLS}}`, pel nombre de cartells que el model veu («cap» si no
  n'hi ha); el text del correu s'afegeix després de la línia `CORREU:`. El
  prompt exigeix només JSON, sense preàmbul ni tanques markdown: una llista
  `esdeveniments` (buida si no n'hi ha cap, fins a deu), i a cada element el
  número del seu `cartell` i un `acte` amb les 17 claus públiques (§4) sempre
  presents com a cadenes (D-13).
- **Cloudinary** — pujada *unsigned*: preset `agenda-posters`, carpeta
  `clm-agenda/posters`, transformació d'entrada `w_800,c_limit,q_80,f_webp`. Només
  cal el nom del cloud, cap signatura. El preset ja converteix un PDF en WebP de la
  primera pàgina: puja el PDF tal qual. El correu hi puja fins a quatre imatges
  o PDF adjunts (`MAX_CARTELLS_PER_CORREU`), **abans** de Claude, que els veu i
  diu quin va amb quin acte (D-13); ignora les imatges en línia. **En publicar, `curador.html` copia a
  Cloudinary el cartell que encara no hi és** (`copiaCartells()`; per a
  l'ADT66, l'original abans que la miniatura de 150 px) i, si no pot, no
  publica: mai no surt al web el cartell d'un tercer (D-07). **Un cartell que el web no
  ensenyaria no es copia**, i l'acte es publica sense (D-31). Mai des de
  l'Action. **El web demana les miniatures a 300 px** (`cartell-petit.js`, D-28)
  escrivint la mida dins l'adreça; `events.json` hi té sempre la del cartell
  sencer. Cap altra peça no hi puja els cartells de la cua. Un cartell que s'ha de
  deixar d'ensenyar va a `cartells-retirats.js` (D-29). **Un cartell que no és a
  `credits-cartells.json` no surt** si l'acte no porta `origen: "entitat"`: hi va la
  icona de la categoria (`credits-cartells.js`, D-30).
- **DATAtourisme** — dona l'autor de les fotos de l'ADT66, sota Licence Ouverte 2.0
  (`https://api.datatourisme.fr/v1/`, secret `DATATOURISME_API_KEY` de l'Action). El
  seu `identifier` és el codi del tag `[ADT66 id: …]`. Només el crida
  `eines/busca-credits.js`, amb un workflow propi: cada nit i a cada publicació.
- **GitHub** — lectura i escriptura de `pendents.json` i `events.json` **sempre
  via l'API de continguts** (mai llegint de Pages, que serveix còpies de CDN
  endarrerides), i **sempre amb `fitxers-github.js`** (D-25): GET per obtenir
  contingut + SHA, un sol PUT amb base64 i `JSON.stringify(dades, null, 2)`. Un
  conflicte de SHA (escriptor concurrent), un 429, un 5xx o cap resposta es
  reintenten; un 401, un 403 o un 404, no. Cada context hi posa les seves pauses:
  tres al curador i al Worker (1, 2 i 4 s), cinc a l'Action (fins a un minut).
  L'Action el carrega amb `require`, el curador amb `<script>` i el Worker en
  porta una còpia literal (`verifica-copies-worker.js`). Al curador, a més, les
  decisions passen per una cua d'escriptura, d'una en una, les que s'hi
  acumulen surten en un sol commit per fitxer, i la pàgina recorda el SHA que
  torna cada PUT.
- **Brevo** — un correu **transaccional per subscriptor** (mai campanya), amb línia
  de baixa bilingüe a cada missatge i sense comptar qui l'obre (D-29). Llistes per
  comarca (IDs als Secrets).
- **Typebot** — el formulari no és cap fitxer del repositori: s'edita al servei, i
  la seva especificació és `docs/pas-5-typebot-questionari.md`. Recull **una
  sola** `descripcio` més un senyal `idioma_descripcio` (`"ca"`/`"fr"`): posa el
  text a la banda que toca, i `completaTraduccio()` omple l'altra amb una crida
  a Claude, i el títol en català (D-12). El text de l'associació no es toca. Si
  la crida falla, la fila entra igual amb un avís a `nota_curador`: aquesta
  porta no té arxiu. La crida té 30 s (`TEMPS_MAXIM_TRADUCCIO_MS`), i el bloc
  webhook del Typebot ha d'esperar-ne 60. El cartell ja puja del navegador a
  Cloudinary dins el flux del Typebot: l'URL arriba fet, guarda'l tal qual.

## 7 bis. Els dos contextos d'execució, i quina configuració viu a cadascun

Hi ha **dos** llocs on s'executa codi sol, i no es poden configurar al mateix
lloc. (`proves.yml` no és cap tercer: només comprova el codi, sense cap secret,
i no toca cap dada, D-24. `busca-credits.yml` tampoc: no crida cap model i només
escriu `credits-cartells.json`, que es pot refer, D-30.)

| | **El Worker** (Cloudflare) | **L'Action** (GitHub Actions) |
|---|---|---|
| Unitat de treball | un esdeveniment, en directe | un lot sencer, periòdicament |
| Què el dispara | un correu, un POST del Typebot, el cron del digest | el botó «Run workflow» (el cron setmanal hi és escrit però comentat) |
| Feines | tres portes: `email()`, `fetch()`, `scheduled()` | dues, en dos passos del mateix workflow: l'ADT66 (amb la lectura dels cartells, 200 crides i 8 minuts com a molt), i els canals RSS dels webs de les entitats (D-20) |
| Crida models? | **sí** — Claude i Cloudinary | **sí, Claude i prou**. ADT66: fins a dos intents per fila (`INTENTS_PER_FILA`), i cada intent gasta pressupost, per traduir-la al català abans d'encuar-la (pas 7 bis); la que no es tradueix no s'encua (D-10). La mateixa crida llegeix `docs/CRITERI-EDITORIAL.md` sencer i torna un veredicte (entra, dubte, fora) i la regla, que el sistema escriu com a frase fixa a `nota_curador` i que no aparta cap fila (D-22). Entitats: una crida d'extracció per article nou, amb el prompt mestre i les imatges per URL, com a molt 20 (`PRESSUPOST_CRIDES_FONTS`). Cloudinary, mai |
| Escriu | `pendents.json` | `pendents.json`, i res més (els dos passos) |
| Es desplega | enganxant `worker/worker-concatenat.js` al tauler de Cloudflare | fent commit del `.yml`; no hi ha res a desplegar |
| Fitxers | `worker/worker.js`, `worker/worker-concatenat.js` | `.github/workflows/sincronitza-adt66.yml` + `eines/sincronitza-programada.js` + `eines/fonts-entitats.js` + `eines/crides-claude.js` |

**On viu cada configuració — i no es comparteixen mai:**

- **Al tauler del Worker** (Cloudflare → Worker → Settings): els Secrets
  `ANTHROPIC_API_KEY`, `GITHUB_TOKEN` (el de gra fi, §3), `BREVO_API_KEY`,
  `TYPEBOT_SECRET`, `ADRECA_ARXIU` i els IDs de llistes de Brevo; la variable de
  text `CLOUDINARY_CLOUD_NAME`; i l'activador cron `*/10 13,14 * * TUE` (Trigger
  Events → Cron Triggers). **Un Secret canviat no és viu fins que es desplega.**
- **Secrets de l'Action** (GitHub → Settings → Secrets and variables →
  Actions del repositori), i n'hi ha tres:
    - `GITHUB_TOKEN` **no s'hi ha de posar**: és el token efímer que GitHub posa
      sol a cada run, amb `permissions: contents: write` declarat al `.yml`;
      neix i mor amb el run.
    - `ANTHROPIC_API_KEY` **sí que s'hi ha de posar a mà, un sol cop**. Aquest
      magatzem és **diferent** del dels Secrets de Cloudflare: posar-la en un
      lloc no la posa a l'altre. La mateixa clau serveix per als dos: el límit
      que compta —la despesa del mes— és de l'organització o del workspace, no
      de la clau. El pressupost de 300 crides de l'Action és un sostre de
      despesa (`PRESSUPOST_CRIDES_CLAUDE`).
    - `DATATOURISME_API_KEY`, també a mà: només la fa servir `busca-credits.yml`
      (D-30). Sense, aquell run surt en vermell i els crèdits es queden com eren.
    - **Si `ANTHROPIC_API_KEY` no hi és, no s'encua res i el run surt en
      vermell**, amb un ATENCIÓ al registre. Igual quan hi havia files a
      traduir i no se n'ha traduït cap (`traduccioEnVerd()`): la clau, el
      model o la quota. És una configuració incompleta que es veu, no una
      fallada silenciosa.
- **Les coordenades del repositori** (`propietari/repositori`, branca, noms dels
  dos fitxers) són constants dins de cada fitxer de codi. A l'Action, el
  repositori el dona `GITHUB_REPOSITORY`, que ve del propi run.

**Quant pot entrar (D-09) — un sostre per context, i cap criteri:**

- **Al Worker, `admetEntrada()`** (`eines/admet-entrada.js`, en còpia literal
  com `filaSegura()`): 20 files per dia entre correu i formulari (les dels
  webs de les entitats no hi compten), i 20 000 caràcters de cada correu al model. Les dues portes llegeixen la cua i
  decideixen **abans** de cridar Claude (`decideixAdmissio()`); un correu no
  admès és igualment a l'arxiu i deixa a la cua un avís, un de sol per dia; el
  formulari respon 429.
- **A l'Action**, el pressupost de crides és també el sostre de files: només
  s'encua el que Claude ha traduït. La baixada del flux té un minut i 20 MB
  (`textAmbSostre()`), i cada crida a Claude, dos minuts. La traducció plega als
  65 minuts (`TEMPS_MAXIM_PAS_TRADUCCIO_MS`) i s'escriu el que hi ha: GitHub mata
  el run als 90, i un run mort no escriu res. Un flux de menys de 500 ofertes
  (`MINIM_OFERTES_FLUX`), o amb la majoria sense títol o sense data, o un canal sense cap article surten en vermell. Al pas dels webs de les
  entitats, deu minuts (`TEMPS_MAXIM_PAS_FONTS_MS`), 20 crides per passada, cinc articles per canal i deu actes per article.

**Un correu que falla deixa rastre (D-26).** Si el model o GitHub fallen, el
Worker deixa a la cua una fila buida amb l'assumpte i el motiu; l'original és a
l'arxiu. L'extracció té dos intents i 90 s cada un. Si ni s'ha pogut arxivar ni
encuar, el correu es rebutja i el remitent ho sap.

**Avisos de publicats (D-17):** l'Action encua també una fila d'avís
(`ACTUALITZACIÓ ADT66` o `RETIRADA ADT66` a `nota_curador`) quan el flux
canvia o retira un acte que dura i ja és publicat (`avisosDePublicats()`,
`eines/avisos-de-publicats.js`). No aplica res i no crida Claude; més de cinc
avisos en una passada és soroll, no se n'encua cap i el run surt en vermell.

**Què entra a la cua des de l'ADT66 (D-10):** dues portes, `filtraCandidats()` abans de gastar
cap crida (títol i 9 paraules de descripció com a mínim, `MIN_PARAULES_DESCRIPCIO`) i
`tradueixLot()` després (només files amb títol, `descripcio_ca` i `descripcio_fr` del model).
La mateixa crida omple l'organitzador, el lloc i la categoria que l'ADT66 deixa buits, si el text
els diu (`completaDelText()`, `eines/completa-del-text.js`, D-40). Una segona crida llegeix el
cartell de cada fila traduïda (`llegeixCartells()`, `eines/llegeix-cartell.js`, D-41): omple
l'organitzador, el lloc i l'hora buits i avisa si la data no lliga, sense tocar-la mai. **Una
excepció a D-10 (D-42):** la fila que el model declina per falta de text entra igualment, amb una
frase, si és en català, d'una tradició o d'una associació (`recuperaTextosCurts()`,
`eines/textos-curts.js`; 60 crides i 2 minuts com a molt).
Després, `afegeixEntradaGratuita()` hi escriu «Entrada gratuïta» quan l'ADT66 ho marca (D-39) i
`afegeixContactes()` posa al final de les descripcions el telèfon o el correu de
l'entitat, mai el d'una persona (`contacteDeLOferta()`, D-36).
Detall i per què l'Action no trenca el §3: `NOTES.md` §2.

**Què entra a la cua des dels webs de les entitats (D-20):** `FONTS_ENTITATS` a
`eines/fonts-entitats.js` (una línia per entitat, RSS 2.0). Els articles dels
darrers 45 dies (`FINESTRA_DIES`), cinc per canal com a molt, que cap fila de
`pendents.json`, de cap estat, no porti a `font_url`: aquesta és tota la memòria.
Un acte per fila per `filaSegura(…, 'entitat')`; un article sense cap acte deixa una
fila buida amb l'adreça, que el curador rebutja i fa de memòria (igual si el model
no el pot llegir mai: `errorDefinitiu()`, i el run surt en vermell); un acte passat no
s'encua. El cartell va tal qual a `imatge_url` i el curador el copia en publicar
(D-07). En sec també crida Claude i no escriu res.

## 8. Fora d'abast — no ho construeixis, ni si t'ho demanen de passada (confirma primer)

Comptes d'usuari o login · portal d'autosubmissió · edició d'esdeveniments al web
públic · comentaris o funcions socials · analítica o seguiment més enllà del
comptador de visites de D-11 (Cloudflare Web Analytics, sense galetes, xifres de
conjunt) · cap base de dades ·
cap servidor més enllà de l'únic Worker · cap framework CSS o JS.

**Ajornat amb camí ja acordat** (no per construir ara):

- **Tokens de curació per comarca.** Quan una associació vulgui curar la seva
  comarca: un token de gra fi propi + `curador.html?comarca=Vallespir` que filtra
  la cua. Cap taula d'usuaris; l'historial de commits diu qui ha aprovat què.
  Només després d'una temporada d'ús en solitari.
- **Confirmació del primer remitent.** Quan calgui, una llista `remitents.json`
  al repositori gestionada pel Worker. No dissenyar-ho fins que faci falta.
- **Respondre des de `agenda@clm.cat`** («send mail as» amb relay SMTP): només
  quan la recepció porti temps rodant.
- **Adreça atrapa-ho-tot `*@clm.cat`:** xarxa contra errates, a canvi de brossa.
  Decisió del propietari, cap codi.

## 9. Actius existents — NO els reconstrueixis

Tot el que és al repositori (web públic, curador, Worker, prompts, `docs/`) és en producció:
`ls` és la llista; no ho refacis. Regles que no es dedueixen del `ls`:

- **No toquis el disseny** del web públic (blanc-i-negre, dos temes). Excepció acotada: les
  peces que llisten D-14, D-15, D-18 (el mapa), D-19 (les icones de categoria) i D-35 (`NOTES.md` §2),
  i cap altra.
- **Les quatre pàgines `.html` de l'arrel porten una CSP en `<meta>`** (`script-src 'self'` més Cloudflare
  Web Analytics, D-11): **cap codi en línia** ni cap atribut `on…=`; el codi va a un `.js`. La del
  curador només deixa parlar amb `api.github.com` i `api.cloudinary.com`, i la pàgina no arrenca
  dins d'un marc (`estaDinsDUnMarc()`).
- **La fitxa d'un acte al curador és una de sola,** `creaFitxaDActe()` a `curador-fitxa.js`, per publicar
  i per corregir; `curador.js` hi posa els botons i els avisos. Abans d'escriure, totes dues passen
  per `errorPerPublicar()` (`curador-cua.js`).
- **Un filtre del web públic només es canvia amb `canviaFiltres()`** (`app.js`): estat, controls, adreça i
  pintat, sempre junts. `?acte=<clau>` obre un sol acte (`clauDActe()`, D-35). Amb dates triades, el
  que dura es compta a part i va sota la llista. La CSP d'`index.html` només deixa imatges pròpies i de Cloudinary (D-07).
- **`url-segura.js`** és la regla única de quines adreces poden anar a un enllaç (`http:` o `https:`);
  el Worker en porta una còpia literal.
- **`img/_disseny/` comença amb `_` a posta:** Pages no publica aquestes carpetes, i els `.dc.html`
  carreguen codi d'un CDN sense CSP. No les posis en una carpeta publicada.
- **`docs/CRITERI-EDITORIAL.md`** és el criteri del curador (les exclusions i «Tast
  comercial» les aplica `eines/exclusions-editorials.js`), i l'Action el passa sencer al model per
  al veredicte de l'ADT66 (D-22): un canvi al document canvia el veredicte. **`NOTES.md`**: història, decisions, lliçons.
