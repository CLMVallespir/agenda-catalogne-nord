// ---------------------------------------------------------------------------
// LA FITXA D'UN ACTE — el formulari del curador, d'una sola peça
//
// Tot el que és una fitxa: com es pinta, com se'n llegeixen els camps, com es
// bloqueja mentre es desa i com hi surt un missatge. La cua i la pestanya
// «Activitats recurrents» fan servir la mateixa; el que les distingeix són els
// botons i els avisos, i els posa qui la crida (creaFitxaDActe()).
//
// NO SAP RES DE GITHUB, NI DEL TESTIMONI, NI DE CAP FITXER. No desa res: cada
// botó crida la feina que li han donat, i qui la fa és curador.js.
//
// ESTATS: cap. Pinta l'acte que rep, sigui quin sigui el seu `estat`.
//
// El carrega curador.html amb <script>, abans de curador.js. Fa servir
// esUrlSegura() (url-segura.js), i variantsDeCartell(), datesAllargades() i
// MESOS_ALLARGADA (curador-cua.js).
//
// Les proves són a proves/curador-fitxa.test.js, que pitgen els botons de debò.
// ---------------------------------------------------------------------------


// --- Constants --------------------------------------------------------------

// Els valors permesos dels dos camps d'enumeració (§4 de CLAUDE.md).
var COMARCA_VALUES = ['Rosselló', 'Conflent', 'Vallespir', 'Capcir', 'Cerdanya'];
var CATEGORIA_VALUES = [
  'Música',
  'Teatre',
  'Dansa i ball',
  'Conferència',
  'Exposició',
  'Mercat',
  'Cinema',
  'Taller',
  'Activitat infantil',
  'Patrimoni i tradicions',
  'Concentració',
  'Esports',
  'Vida associativa'
];

// Icona de reserva quan un acte no porta cartell, presa del web públic.
var ICONA_SENSE_CARTELL = '<svg viewBox="0 0 24 24" focusable="false"><rect x="4" y="5" width="16" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M4 9h16M8.5 3v4M15.5 3v4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';


// --- La fitxa ---------------------------------------------------------------

// ------------------------------------------------------------
// La fitxa sencera d'un acte: cartell, avisos, camps i botons. `opcions` és:
//
//   editable      si es pot tocar. Si no, neix bloquejada
//   avisos        els textos que surten en groc abans dels camps, a més de la
//                 nota_curador de l'acte, si en porta
//   botons        [{ text, classe, enClicar }], en ordre. `enClicar` rep la fitxa
//   ambId         si ensenya l'identificador que tindrà en publicar
//   ambDestaca    si porta la casella «Destaca a la tria de la setmana»
//   peuCartell    què se'n diu, del cartell (creaCartell()); null si res
//   permis        { marcat, peu } si porta la casella del permís del cartell
//                 (D-34), o null. `peu(marcat)` torna el peu que hi toca
//
// Cada canvi que hi fa el curador la marca com a editada. Torna l'<article>.
// ------------------------------------------------------------
function creaFitxaDActe(acte, opcions) {
  var fitxa = document.createElement('article');
  fitxa.className = 'fitxa';
  fitxa.appendChild(creaCartell(acte, opcions.peuCartell));

  var cos = document.createElement('div');
  cos.className = 'cos';

  // Els avisos van abans dels camps: es llegeixen abans de decidir res.
  var nota = creaNotaCurador(acte);
  if (nota !== null) {
    cos.appendChild(nota);
  }
  for (var i = 0; i < opcions.avisos.length; i++) {
    cos.appendChild(creaAvisDeFitxa(opcions.avisos[i]));
  }

  cos.appendChild(creaGraella(acte));

  var identificador = null;
  if (opcions.ambId) {
    identificador = document.createElement('p');
    identificador.className = 'identificador';
    identificador.textContent = textDeLIdentificador(acte);
    cos.appendChild(identificador);
  }

  var accions = document.createElement('div');
  accions.className = 'accions';
  for (var j = 0; j < opcions.botons.length; j++) {
    accions.appendChild(creaBoto(opcions.botons[j], fitxa));
  }
  if (opcions.ambDestaca) {
    accions.appendChild(creaCasellaDestaca(false));
  }
  if (opcions.permis) {
    accions.appendChild(creaCasellaPermis(fitxa, acte, opcions.permis));
  }
  accions.appendChild(creaLlocDelMissatge());
  cos.appendChild(accions);
  fitxa.appendChild(cos);

  // S'escolten els dos esdeveniments a posta: els camps de text van per
  // 'input' i els desplegables per 'change'.
  function apuntaEdicio() {
    marcaEditada(fitxa);
    if (identificador !== null) {
      identificador.textContent = textDeLIdentificador(recullFitxa(fitxa, acte));
    }
  }
  fitxa.addEventListener('input', apuntaEdicio);
  fitxa.addEventListener('change', apuntaEdicio);

  bloquejaAccions(fitxa, !opcions.editable);
  return fitxa;
}

// ------------------------------------------------------------
// La línia que diu quin id tindrà l'acte si es publica tal com és ara.
// ------------------------------------------------------------
function textDeLIdentificador(acte) {
  return 'Identificador en publicar: ' + creaId(acte.data_inici, acte.titol);
}

// ------------------------------------------------------------
// Un botó de la fitxa, amb el text, la classe i la feina que li donen.
// ------------------------------------------------------------
function creaBoto(descripcio, fitxa) {
  var boto = document.createElement('button');
  boto.type = 'button';
  boto.className = 'boto ' + descripcio.classe;
  boto.textContent = descripcio.text;
  boto.addEventListener('click', function () {
    return descripcio.enClicar(fitxa);
  });
  return boto;
}

// ------------------------------------------------------------
// El lloc, buit i amagat, on avisaFitxa() escriu com va la feina.
// ------------------------------------------------------------
function creaLlocDelMissatge() {
  var lloc = document.createElement('span');
  lloc.className = 'avis';
  lloc.hidden = true;
  lloc.setAttribute('data-avis-fitxa', '');
  return lloc;
}

// ------------------------------------------------------------
// Construeix l'avís de nota_curador, si la fila en porta. És el que un
// agent de darrere ha deixat dit sobre AQUESTA fila (títol per
// traduir, municipi que no consta...), no una dada de l'acte: per això
// només es mostra, no s'edita, i no porta data-camp.
//
// Torna null quan no hi ha nota: cap requadre buit a la fitxa.
// ------------------------------------------------------------
function creaNotaCurador(esdeveniment) {
  var nota = '';
  if (typeof esdeveniment.nota_curador === 'string') {
    nota = esdeveniment.nota_curador.trim();
  }

  if (nota === '') {
    return null;
  }

  var avis = document.createElement('div');
  avis.className = 'nota-curador';
  avis.setAttribute('role', 'note');

  var etiqueta = document.createElement('span');
  etiqueta.className = 'etiqueta';
  etiqueta.textContent = 'Avís sobre aquesta fila';
  avis.appendChild(etiqueta);

  var text = document.createElement('span');
  text.className = 'text';
  text.textContent = nota;
  avis.appendChild(text);

  return avis;
}

// ------------------------------------------------------------
// Un avís groc dins d'una fitxa, com el de nota_curador, amb `text`.
// ------------------------------------------------------------
function creaAvisDeFitxa(text) {
  var avis = document.createElement('div');
  avis.className = 'nota-curador';
  avis.setAttribute('role', 'note');
  avis.textContent = text;
  return avis;
}

// ------------------------------------------------------------
// Construeix el bloc del cartell: la imatge que s'obre a mida
// sencera, o el quadre de reserva amb la icona quan no n'hi ha.
// Una adreça que no és http(s) (url-segura.js) no fa cap enllaç:
// surt el quadre de reserva, com si no n'hi hagués.
//
// `peu` és { text, surt, esVeu }, o null: el text de sota la imatge, si el
// cartell sortirà al web (si no, es pinta apagat) i si aquí es pot carregar.
// ------------------------------------------------------------
function creaCartell(esdeveniment, peu) {
  var marc = document.createElement('div');
  marc.className = 'cartell';
  if (peu) {
    marc.classList.toggle('no-surt', !peu.surt);
    marc.appendChild(creaPeuDeCartell(peu.text));
  }

  if (!esUrlSegura(esdeveniment.imatge_url) || (peu && !peu.esVeu)) {
    marc.classList.add('sense-cartell');
    var icona = document.createElement('span');
    icona.className = 'icona';
    icona.setAttribute('aria-hidden', 'true');
    icona.innerHTML = ICONA_SENSE_CARTELL;
    marc.appendChild(icona);
    return marc;
  }

  // L'ADT66 dona una miniatura de 150 px (`?width=150&height=120`): la fitxa
  // ensenya l'original, i torna a la miniatura només si l'original no carrega.
  // Les mateixes variants que fa servir la còpia a Cloudinary en publicar.
  var variants = variantsDeCartell(esdeveniment.imatge_url);

  var enllac = document.createElement('a');
  enllac.href = variants[0];
  enllac.target = '_blank';
  enllac.rel = 'noopener';

  var imatge = document.createElement('img');
  imatge.src = variants[0];
  imatge.alt = 'Cartell: ' + esdeveniment.titol;
  imatge.loading = 'lazy';
  if (variants.length > 1) {
    imatge.addEventListener('error', function () {
      tornaALaMiniatura(imatge, enllac, variants[1]);
    }, { once: true });
  }

  enllac.appendChild(imatge);
  marc.appendChild(enllac);
  return marc;
}

// ------------------------------------------------------------
// El text de sota el cartell.
// ------------------------------------------------------------
function creaPeuDeCartell(text) {
  var peu = document.createElement('span');
  peu.className = 'peu-cartell';
  peu.textContent = text;
  return peu;
}

// ------------------------------------------------------------
// Quan l'original d'un cartell no carrega, la fitxa ensenya la
// miniatura que hi havia a la fila.
// ------------------------------------------------------------
function tornaALaMiniatura(imatge, enllac, miniatura) {
  imatge.src = miniatura;
  enllac.href = miniatura;
}


// --- Els camps --------------------------------------------------------------

// ------------------------------------------------------------
// Els camps editables d'un acte, en el mateix ordre a la cua i a la
// pestanya dels publicats que duren.
// ------------------------------------------------------------
function creaGraella(esdeveniment) {
  var graella = document.createElement('div');
  graella.className = 'graella';
  graella.appendChild(creaCamp('titol', 'Títol', esdeveniment.titol, true));
  graella.appendChild(creaCamp('data_inici', 'Data d’inici', esdeveniment.data_inici));
  graella.appendChild(creaCamp('data_fi', 'Data de fi', esdeveniment.data_fi));
  graella.appendChild(creaCamp('hora', 'Hora', esdeveniment.hora));
  graella.appendChild(creaCamp('lloc', 'Lloc', esdeveniment.lloc));
  graella.appendChild(creaCamp('municipi', 'Municipi', esdeveniment.municipi));
  graella.appendChild(creaDesplegable('comarca', 'Comarca', esdeveniment.comarca, COMARCA_VALUES));
  graella.appendChild(creaDesplegable('categoria', 'Categoria', esdeveniment.categoria, CATEGORIA_VALUES));
  graella.appendChild(creaArea('descripcio_ca', 'Descripció en català', esdeveniment.descripcio_ca));
  graella.appendChild(creaArea('descripcio_fr', 'Descripció en francès', esdeveniment.descripcio_fr));
  graella.appendChild(creaCamp('associacio', 'Associació', esdeveniment.associacio, true));
  graella.appendChild(creaCamp('imatge_url', 'URL del cartell', esdeveniment.imatge_url, true));
  graella.appendChild(creaCamp('font_url', 'URL de la font', esdeveniment.font_url, true));
  graella.appendChild(creaCamp('periodicitat', 'Periodicitat', esdeveniment.periodicitat, true));
  return graella;
}

// ------------------------------------------------------------
// Construeix un camp de text amb la seva etiqueta. Torna l'element
// embolcall, amb l'<input> accessible per data-camp.
// ------------------------------------------------------------
function creaCamp(nomCamp, etiqueta, valor, ample) {
  var embolcall = document.createElement('div');
  embolcall.className = 'camp camp-' + nomCamp;
  if (ample) {
    embolcall.classList.add('ample');
  }

  var etiquetaEl = document.createElement('label');
  etiquetaEl.textContent = etiqueta;
  embolcall.appendChild(etiquetaEl);

  var entrada = document.createElement('input');
  entrada.type = 'text';
  // Un camp d'una línia es menja els salts i enganxa les paraules: hi va una coma.
  entrada.value = textDelValor(valor).replace(/[\s,]*\n[\s,]*/g, ', ');
  entrada.setAttribute('data-camp', nomCamp);
  etiquetaEl.appendChild(entrada);

  return embolcall;
}

// ------------------------------------------------------------
// Construeix un desplegable amb la llista de valors permesa, més una
// opció buida per als casos que el curador encara no ha decidit.
// ------------------------------------------------------------
function creaDesplegable(nomCamp, etiqueta, valor, opcions) {
  var embolcall = document.createElement('div');
  embolcall.className = 'camp camp-' + nomCamp;

  var etiquetaEl = document.createElement('label');
  etiquetaEl.textContent = etiqueta;
  embolcall.appendChild(etiquetaEl);

  var selector = document.createElement('select');
  selector.setAttribute('data-camp', nomCamp);

  var buida = document.createElement('option');
  buida.value = '';
  buida.textContent = '— sense triar —';
  selector.appendChild(buida);

  for (var i = 0; i < opcions.length; i++) {
    var opcio = document.createElement('option');
    opcio.value = opcions[i];
    opcio.textContent = opcions[i];
    selector.appendChild(opcio);
  }

  selector.value = valor;
  etiquetaEl.appendChild(selector);

  return embolcall;
}

// ------------------------------------------------------------
// Construeix una àrea de text (les dues descripcions), sempre ampla.
// ------------------------------------------------------------
function creaArea(nomCamp, etiqueta, valor) {
  var embolcall = document.createElement('div');
  embolcall.className = 'camp camp-' + nomCamp + ' ample';

  var etiquetaEl = document.createElement('label');
  etiquetaEl.textContent = etiqueta;
  embolcall.appendChild(etiquetaEl);

  var area = document.createElement('textarea');
  area.value = textDelValor(valor);
  area.setAttribute('data-camp', nomCamp);
  etiquetaEl.appendChild(area);

  return embolcall;
}

// ------------------------------------------------------------
// El valor d'un camp per posar-lo a la fitxa: el text, o "" si l'acte no
// porta la clau. Sense això el navegador hi escriu la paraula «undefined»,
// i en desar aniria al web (set actes vells no porten `periodicitat`).
// ------------------------------------------------------------
function textDelValor(valor) {
  if (valor === undefined || valor === null) {
    return '';
  }
  return String(valor);
}

// ------------------------------------------------------------
// La casella «Destaca a la tria de la setmana», amb la seva etiqueta. No
// porta data-camp a posta: no és cap camp de l'acte, és la marca `destacat`.
// ------------------------------------------------------------
function creaCasellaDestaca(marcada) {
  return creaCasella('data-destaca', 'Destaca a la tria de la setmana (cal cartell)', marcada);
}

// ------------------------------------------------------------
// La casella del permís del cartell (D-34). En tocar-la, el cartell de la fitxa
// diu de seguida si sortirà al web. `permis` és el de creaFitxaDActe().
// ------------------------------------------------------------
function creaCasellaPermis(fitxa, acte, permis) {
  var etiqueta = creaCasella('data-permis',
    'Tenim el sí per escrit de qui l’organitza: el cartell pot sortir', permis.marcat);
  var casella = etiqueta.querySelector('[data-permis]');
  casella.addEventListener('change', function () {
    fitxa.querySelector('.cartell').replaceWith(creaCartell(acte, permis.peu(casella.checked)));
  });
  return etiqueta;
}

// ------------------------------------------------------------
// Una casella amb la seva etiqueta. `marca` és l'atribut que la identifica.
// ------------------------------------------------------------
function creaCasella(marca, descripcio, marcada) {
  var etiqueta = document.createElement('label');
  etiqueta.className = 'casella-destaca';

  var casella = document.createElement('input');
  casella.type = 'checkbox';
  casella.checked = marcada;
  casella.setAttribute(marca, '');
  etiqueta.appendChild(casella);

  var text = document.createElement('span');
  text.textContent = descripcio;
  etiqueta.appendChild(text);
  return etiqueta;
}


// --- El que hi ha escrit ----------------------------------------------------

// ------------------------------------------------------------
// Llegeix els camps editats d'una fitxa i els torna com un
// esdeveniment complet de 17 camps. Els camps que el sistema omple
// (estat, data_entrada) es queden com eren; l'id es reconstrueix.
// ------------------------------------------------------------
function recullFitxa(fitxa, original) {
  var editat = {};
  var entrades = fitxa.querySelectorAll('[data-camp]');

  for (var i = 0; i < entrades.length; i++) {
    editat[entrades[i].getAttribute('data-camp')] = entrades[i].value.trim();
  }

  return {
    id: creaId(editat.data_inici, editat.titol),
    titol: editat.titol,
    data_inici: editat.data_inici,
    data_fi: editat.data_fi,
    hora: editat.hora,
    lloc: editat.lloc,
    municipi: editat.municipi,
    comarca: valorPermes(editat.comarca, COMARCA_VALUES),
    categoria: valorPermes(editat.categoria, CATEGORIA_VALUES),
    descripcio_ca: editat.descripcio_ca,
    descripcio_fr: editat.descripcio_fr,
    associacio: editat.associacio,
    imatge_url: editat.imatge_url,
    font_url: editat.font_url,
    estat: original.estat,
    data_entrada: original.data_entrada,
    periodicitat: editat.periodicitat
  };
}

// ------------------------------------------------------------
// Diu si la fitxa té marcada la casella de destacar. Sense casella, no.
// ------------------------------------------------------------
function estaDestacada(fitxa) {
  var casella = fitxa.querySelector('[data-destaca]');
  return casella !== null && casella.checked === true;
}

// ------------------------------------------------------------
// Diu si tenim el permís del cartell (D-34): el que marca la casella, o el que
// ja se sabia (`abans`) si la fitxa no en porta.
// ------------------------------------------------------------
function tePermis(fitxa, abans) {
  var casella = fitxa.querySelector('[data-permis]');
  if (casella === null) {
    return abans;
  }
  return casella.checked === true;
}

// ------------------------------------------------------------
// Marca una fitxa com a editada. La marca viu al mateix element: quan
// la fitxa es publica o es rebutja, fitxa.remove() se l'emporta, i per
// això no hi ha cap comptador a part que es pugui desincronitzar.
// ------------------------------------------------------------
function marcaEditada(fitxa) {
  fitxa.setAttribute('data-editada', '');
}

// ------------------------------------------------------------
// Posa a la fitxa les dates de datesAllargades() (curador-cua.js), a partir
// del que hi ha escrit ara als camps, i la marca com a editada.
// ------------------------------------------------------------
function allargaFitxa(fitxa, avui) {
  var entrades = fitxa.querySelectorAll('[data-camp]');
  var inici = null;
  var fi = null;
  for (var i = 0; i < entrades.length; i++) {
    if (entrades[i].getAttribute('data-camp') === 'data_inici') {
      inici = entrades[i];
    }
    if (entrades[i].getAttribute('data-camp') === 'data_fi') {
      fi = entrades[i];
    }
  }
  var dates = datesAllargades({ data_inici: inici.value.trim(), data_fi: fi.value.trim() }, avui);
  inici.value = dates.data_inici;
  fi.value = dates.data_fi;
  marcaEditada(fitxa);
  avisaFitxa(fitxa, 'Dates proposades: del ' + dates.data_inici + ' al ' + dates.data_fi + '. Encara no s’ha desat res.', '', false);
}

// ------------------------------------------------------------
// Còpia literal de creaId (worker/worker.js). El sistema sempre
// reconstrueix l'id, mai es refia del que porti la fila.
// ------------------------------------------------------------
function creaId(dataInici, titol) {
  if (dataInici === '') {
    return '';
  }

  var text = titol.toLowerCase();
  text = text.normalize('NFD').replace(/[̀-ͯ]/g, '');
  text = text.replace(/['’]/g, '');
  text = text.replace(/[^a-z0-9]+/g, ' ');
  text = text.trim();

  if (text === '') {
    return dataInici;
  }

  var paraules = text.split(/\s+/);
  var paraulesCurtes = paraules.slice(0, 3);
  return dataInici + '-' + paraulesCurtes.join('-');
}

// ------------------------------------------------------------
// Còpia literal de valorPermes (worker/worker.js).
// Torna el valor si és a la llista permesa, si no "".
// ------------------------------------------------------------
function valorPermes(valor, llistaPermesa) {
  if (llistaPermesa.indexOf(valor) === -1) {
    return '';
  }
  return valor;
}


// --- Mentre es desa ---------------------------------------------------------

// ------------------------------------------------------------
// Escriu un missatge dins d'una fitxa concreta i, si cal, la deixa
// mig apagada i amb els botons bloquejats mentre s'hi treballa. Les
// dues coses van sempre juntes a posta: una fitxa apagada que encara
// es pogués clicar és exactament el forat que això tanca.
// ------------------------------------------------------------
function avisaFitxa(fitxa, text, mena, ocupada) {
  var avis = fitxa.querySelector('[data-avis-fitxa]');
  avis.hidden = (text === '');
  avis.textContent = text;
  avis.className = 'avis';
  if (mena) {
    avis.classList.add(mena);
  }
  fitxa.classList.toggle('ocupada', ocupada === true);
  bloquejaAccions(fitxa, ocupada === true);
}

// ------------------------------------------------------------
// Bloqueja (o desbloqueja) els botons i els camps d'una fitxa. Es crida
// abans de qualsevol await, perquè un segon clic no pugui engegar una
// segona escriptura mentre la primera encara vola. Els camps també: el que
// s'hi escrivís mentre es desa quedaria a la pantalla i no a l'acte desat.
//
// També és la porta de la pàgina de només lectura: sense testimoni, la fitxa
// neix bloquejada (creaFitxaDActe) i cap acció no l'arriba a desbloquejar.
// ------------------------------------------------------------
function bloquejaAccions(fitxa, bloquejada) {
  var botons = fitxa.querySelectorAll('.accions .boto');
  for (var i = 0; i < botons.length; i++) {
    botons[i].disabled = bloquejada;
  }

  var camps = fitxa.querySelectorAll('[data-camp]');
  for (var j = 0; j < camps.length; j++) {
    camps[j].disabled = bloquejada;
  }

  ['[data-destaca]', '[data-permis]'].forEach(function (selector) {
    var casella = fitxa.querySelector(selector);
    if (casella !== null) {
      casella.disabled = bloquejada;
    }
  });
}
