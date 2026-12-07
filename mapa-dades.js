// =========================================================================
// MAPA-DADES — el fons del mapa del web públic i on és cada poble (D-18)
//
// Dades, cap lògica. Les fa servir mapa.js. Cap crida a cap servei: el mapa
// és un SVG dibuixat amb aquestes xifres, sense teseles ni biblioteques.
//
// D'ON SURTEN (7 de desembre de 2026, una sola vegada):
//   - els contorns de les 226 comunes dels Pirineus Orientals, d'IGN Admin
//     Express COG 2018, via github.com/gregoiredavid/france-geojson
//     (Licence Ouverte d'Etalab: cal citar-ne la font, i el peu del mapa
//     ho fa);
//   - els noms oficials i els codis INSEE, del paquet
//     @etalab/decoupage-administratif 6.1.0 (Licence Ouverte);
//   - els noms catalans i la comarca de cada poble, d'eines/pobles-alies.js
//     i eines/comarca-per-poble.js. Les 25 comunes que aquesta no porta
//     (sobretot la Fenolleda, que el criteri editorial posa a Rosselló) s'hi
//     van assignar a mà; cap no té actes avui. Montalbà del Castell (Fenolleda)
//     i Montesquiu d'Albera (Albera) són a Rosselló, comprovat el 7/12/2026.
// Projecció: equirectangular, amb la longitud multiplicada pel cosinus de
// 42,62° (prou exacta per a un departament), en unitats de l'SVG.
//
// COM S'ARREGLA A MÀ:
//   - un acte surt «sense poble al mapa» perquè el seu municipi s'escriu
//     d'una manera que no és aquí: afegeix la forma a la llista de noms del
//     seu poble (la línia que porta el codi INSEE), o a ALIES_MANUALS;
//   - un poble mal situat: corregeix-ne x i y (0,0 és el cantó de dalt a
//     l'esquerra; 600 d'ample per 335 d'alt).
// Els contorns de les comarques (MAPA_COMARQUES) no s'editen a mà.
//
// Els dos camins de càrrega, com agenda-logica.js: al navegador, globals;
// a Node, require('./mapa-dades.js').
// =========================================================================


// Mida del dibuix, en unitats de l'SVG (el viewBox).
var MAPA_AMPLADA = 600;
var MAPA_ALCADA = 335;

// Els pobles: [codi INSEE, comarca, x, y, [noms coneguts, català primer]].
// Llívia no és cap comuna francesa i no té codi: hi és com a punt sol.
var MAPA_POBLES = [
  ["66001", "Vallespir", 479, 249, ["L'Albère"]],
  ["66002", "Rosselló", 513, 159, ["Alenyà"]],
  ["66003", "Vallespir", 394, 267, ["Els Banys i Palaldà", "Amélie-les-Bains-Palalda"]],
  ["66004", "Capcir", 141, 193, ["Els Angles", "Les Angles"]],
  ["66005", "Cerdanya", 100, 201, ["Angostrina i Vilanova de les Escaldes", "Angoustrine-Villeneuve-des-Escaldes"]],
  ["66006", "Rosselló", 328, 93, ["Ansinyà", "Ansignan"]],
  ["66007", "Conflent", 317, 145, ["Arboçols", "Arboussols"]],
  ["66008", "Rosselló", 530, 217, ["Argelers", "Argelès-sur-Mer"]],
  ["66009", "Vallespir", 371, 264, ["Arles de Tec", "Arles-sur-Tech"]],
  ["66010", "Conflent", 193, 207, ["Aiguatèbia i Talau", "Ayguatébia-Talau"]],
  ["66011", "Rosselló", 476, 177, ["Bages de Rosselló", "Bages"]],
  ["66012", "Rosselló", 449, 124, ["Bao", "Baho"]],
  ["66013", "Conflent", 329, 201, ["Vallestàvia", "Baillestavy"]],
  ["66014", "Rosselló", 443, 102, ["Baixàs"]],
  ["66015", "Rosselló", 467, 201, ["Banyuls dels Aspres"]],
  ["66016", "Rosselló", 561, 257, ["Banyuls de la Marenda", "Banyuls-sur-Mer"]],
  ["66017", "Rosselló", 532, 66, ["El Barcarès", "Le Barcarès"]],
  ["66018", "Vallespir", 349, 216, ["La Bastide"]],
  ["66019", "Rosselló", 370, 116, ["Bellestar", "Bélesta"]],
  ["66020", "Cerdanya", 146, 224, ["Bolquera", "Bolquère"]],
  ["66021", "Rosselló", 497, 112, ["Bompàs"]],
  ["66022", "Rosselló", 357, 188, ["Bula d'Amunt", "Boule-d'Amont"]],
  ["66023", "Rosselló", 355, 157, ["Bulaternera", "Bouleternère"]],
  ["66024", "Rosselló", 453, 222, ["El Voló", "Le Boulou"]],
  ["66025", "Cerdanya", 104, 270, ["La Guingueta d'Ix", "Bourg-Madame"]],
  ["66026", "Rosselló", 479, 195, ["Brullà", "Brouilla"]],
  ["66027", "Cerdanya", 162, 235, ["La Cabanassa", "La Cabanasse"]],
  ["66028", "Rosselló", 499, 138, ["Cabestany"]],
  ["66029", "Rosselló", 385, 181, ["Queixàs", "Caixas"]],
  ["66030", "Rosselló", 423, 101, ["Calce"]],
  ["66032", "Vallespir", 389, 208, ["Calmella", "Calmeilles"]],
  ["66033", "Rosselló", 396, 160, ["Camèlies", "Camélas"]],
  ["66034", "Conflent", 274, 158, ["Campome"]],
  ["66035", "Conflent", 301, 130, ["Campussí", "Campoussy"]],
  ["66036", "Conflent", 209, 217, ["Canavelles", "Canaveilles"]],
  ["66037", "Rosselló", 525, 136, ["Canet de Rosselló", "Canet-en-Roussillon"]],
  ["66038", "Rosselló", 454, 153, ["Canoes", "Canohès"]],
  ["66039", "Rosselló", 344, 107, ["Caramany"]],
  ["66040", "Rosselló", 366, 172, ["Casafabre", "Casefabre"]],
  ["66041", "Rosselló", 432, 79, ["Cases de Pena", "Cases-de-Pène"]],
  ["66042", "Rosselló", 370, 103, ["Cassanyes", "Cassagnes"]],
  ["66043", "Conflent", 288, 233, ["Castell de Vernet", "Casteil"]],
  ["66044", "Rosselló", 404, 171, ["Castellnou dels Aspres", "Castelnou"]],
  ["66045", "Conflent", 289, 159, ["Catllar"]],
  ["66046", "Rosselló", 271, 62, ["Caudiers de Fenolleda", "Caudiès-de-Fenouillèdes"]],
  ["66047", "Conflent", 177, 201, ["Caudiers de Conflent", "Caudiès-de-Conflent"]],
  ["66048", "Rosselló", 580, 266, ["Cervera de la Marenda", "Cerbère"]],
  ["66049", "Vallespir", 421, 250, ["Ceret"]],
  ["66050", "Rosselló", 499, 92, ["Clairà"]],
  ["66051", "Conflent", 300, 190, ["Clarà i Vilarach", "Clara-Villerach"]],
  ["66052", "Conflent", 286, 182, ["Codalet"]],
  ["66053", "Rosselló", 550, 229, ["Cotlliure", "Collioure"]],
  ["66054", "Conflent", 255, 172, ["Conat"]],
  ["66055", "Rosselló", 385, 154, ["Corbera", "Corbère"]],
  ["66056", "Rosselló", 393, 149, ["Corbera les Cabanes", "Corbère-les-Cabanes"]],
  ["66057", "Conflent", 273, 195, ["Cornellà de Conflent", "Corneilla-de-Conflent"]],
  ["66058", "Rosselló", 411, 122, ["Cornellà de la Ribera", "Corneilla-la-Rivière"]],
  ["66059", "Rosselló", 501, 169, ["Cornellà del Bercol", "Corneilla-del-Vercol"]],
  ["66060", "Vallespir", 336, 246, ["Corsaví", "Corsavy"]],
  ["66061", "Vallespir", 376, 314, ["Costoja", "Coustouges"]],
  ["66062", "Cerdanya", 90, 229, ["Dorres"]],
  ["66063", "Rosselló", 458, 244, ["Les Cluses"]],
  ["66064", "Cerdanya", 127, 235, ["Èguet", "Égat"]],
  ["66065", "Rosselló", 509, 181, ["Elna", "Elne"]],
  ["66066", "Cerdanya", 77, 238, ["Enveig", "Enveitg"]],
  ["66067", "Cerdanya", 146, 285, ["Er", "Err"]],
  ["66068", "Conflent", 248, 217, ["Escaró"]],
  ["66069", "Rosselló", 449, 74, ["Espirà de l'Aglí", "Espira-de-l'Agly"]],
  ["66070", "Conflent", 318, 171, ["Espirà de Conflent"]],
  ["66071", "Rosselló", 403, 90, ["Estagell", "Estagel"]],
  ["66072", "Cerdanya", 123, 250, ["Estavar"]],
  ["66073", "Conflent", 313, 199, ["Estoer", "Estoher"]],
  ["66074", "Conflent", 299, 150, ["Eus"]],
  ["66075", "Cerdanya", 163, 261, ["Eina", "Eyne"]],
  ["66076", "Rosselló", 315, 94, ["Feilluns"]],
  ["66077", "Rosselló", 269, 82, ["Fenouillet"]],
  ["66078", "Conflent", 289, 204, ["Fillols"]],
  ["66079", "Conflent", 326, 179, ["Finestret"]],
  ["66080", "Conflent", 198, 256, ["Fontpedrosa", "Fontpédrouse"]],
  ["66081", "Capcir", 141, 158, ["Fontrabiosa", "Fontrabiouse"]],
  ["66082", "Capcir", 141, 170, ["Formiguera", "Formiguères"]],
  ["66083", "Conflent", 293, 80, ["La Fossa", "Fosse"]],
  ["66084", "Rosselló", 431, 190, ["Forques", "Fourques"]],
  ["66085", "Conflent", 262, 201, ["Fullà", "Fuilla"]],
  ["66086", "Conflent", 342, 185, ["Glorianes"]],
  ["66088", "Rosselló", 367, 139, ["Illa", "Ille-sur-Têt"]],
  ["66089", "Conflent", 330, 173, ["Jóc", "Joch"]],
  ["66090", "Conflent", 234, 191, ["Jujols"]],
  ["66091", "Vallespir", 328, 314, ["La Menera", "Lamanère"]],
  ["66092", "Rosselló", 346, 90, ["Lansac"]],
  ["66093", "Rosselló", 494, 230, ["La Roca d'Albera", "Laroque-des-Albères"]],
  ["66094", "Rosselló", 523, 179, ["Latour-Bas-Elne"]],
  ["66095", "Cerdanya", 69, 251, ["La Tor de Querol", "Latour-de-Carol"]],
  ["66096", "Rosselló", 381, 89, ["La Tor de França", "Latour-de-France"]],
  ["66097", "Rosselló", 338, 76, ["Lesquerde"]],
  ["66098", "Capcir", 157, 216, ["La Llaguna", "La Llagonne"]],
  ["66099", "Rosselló", 418, 211, ["Llauró"]],
  ["66100", "Cerdanya", 155, 272, ["Llo"]],
  ["66101", "Rosselló", 434, 167, ["Llupià"]],
  ["66102", "Conflent", 238, 261, ["Mentet", "Mantet"]],
  ["66103", "Conflent", 314, 161, ["Marqueixanes", "Marquixanes"]],
  ["66104", "Conflent", 304, 173, ["Els Masos", "Los Masos"]],
  ["66105", "Capcir", 166, 194, ["Matamala", "Matemale", "Matemala"]],
  ["66106", "Vallespir", 441, 258, ["Maurellàs", "Maureillas-las-Illas", "Morellàs i les Illes", "Maurellàs i les Illes"]],
  ["66107", "Rosselló", 365, 64, ["Maurí", "Maury"]],
  ["66108", "Rosselló", 396, 127, ["Millars", "Millas"]],
  ["66109", "Conflent", 278, 146, ["Molig", "Molitg-les-Bains"]],
  ["66111", "Rosselló", 346, 127, ["Montalba-le-Château"]],
  ["66112", "Rosselló", 410, 194, ["Montoriol", "Montauriol"]],
  ["66113", "Vallespir", 373, 241, ["Montboló"]],
  ["66114", "Rosselló", 490, 174, ["Montescot"]],
  ["66115", "Rosselló", 470, 226, ["Montesquieu-des-Albères"]],
  ["66116", "Vallespir", 346, 267, ["Montferrer"]],
  ["66117", "Conflent", 168, 231, ["Montlluís", "Mont-Louis"]],
  ["66118", "Rosselló", 395, 104, ["Montner"]],
  ["66119", "Conflent", 242, 141, ["Mosset"]],
  ["66120", "Cerdanya", 119, 278, ["Naüja", "Nahuja"]],
  ["66121", "Rosselló", 384, 129, ["Nefiac", "Néfiach"]],
  ["66122", "Conflent", 224, 166, ["Noedes", "Nohèdes"]],
  ["66123", "Conflent", 230, 235, ["Nyer"]],
  ["66124", "Cerdanya", 130, 229, ["Font-romeu", "Font-Romeu-Odeillo-Via"]],
  ["66125", "Conflent", 217, 184, ["Oleta", "Olette"]],
  ["66126", "Rosselló", 404, 218, ["Oms"]],
  ["66127", "Rosselló", 464, 29, ["Òpol i Perellós", "Opoul-Périllos"]],
  ["66128", "Conflent", 209, 195, ["Orellà", "Oreilla"]],
  ["66129", "Rosselló", 489, 190, ["Ortafà", "Ortaffa"]],
  ["66130", "Cerdanya", 118, 293, ["Osseja"]],
  ["66132", "Cerdanya", 111, 298, ["Palau de Cerdanya", "Palau-de-Cerdagne"]],
  ["66133", "Rosselló", 504, 199, ["Palau del Vidre"]],
  ["66134", "Rosselló", 442, 200, ["Passà"]],
  ["66136", "Rosselló", 480, 129, ["Perpinyà", "Perpignan"]],
  ["66137", "Vallespir", 464, 255, ["El Portús", "Le Perthus"]],
  ["66138", "Rosselló", 459, 101, ["Peirestortes", "Peyrestortes"]],
  ["66139", "Rosselló", 316, 108, ["Pézilla-de-Conflent"]],
  ["66140", "Rosselló", 426, 124, ["Pesillà de la Ribera", "Pézilla-la-Rivière"]],
  ["66141", "Rosselló", 487, 100, ["Pia"]],
  ["66142", "Conflent", 178, 251, ["Planès"]],
  ["66143", "Rosselló", 369, 86, ["Planèzes"]],
  ["66144", "Rosselló", 470, 161, ["Pollestres"]],
  ["66145", "Rosselló", 451, 164, ["Pontellà", "Ponteilla"]],
  ["66146", "Cerdanya", 36, 227, ["Porta"]],
  ["66147", "Cerdanya", 53, 206, ["Portè", "Porté-Puymorens"]],
  ["66148", "Rosselló", 563, 235, ["Portvendres"]],
  ["66149", "Conflent", 292, 173, ["Prada", "Prades"]],
  ["66150", "Vallespir", 296, 280, ["Prats de Molló", "Prats-de-Mollo-la-Preste"]],
  ["66151", "Rosselló", 304, 104, ["Prats-de-Sournia"]],
  ["66152", "Rosselló", 295, 58, ["Prugnanes"]],
  ["66153", "Rosselló", 374, 200, ["Prunet i Bellpuig", "Prunet-et-Belpuig"]],
  ["66154", "Capcir", 161, 151, ["Puigbalador", "Puyvalador"]],
  ["66155", "Conflent", 264, 251, ["Pi de Conflent", "Py"]],
  ["66156", "Rosselló", 268, 112, ["Rabouillet"]],
  ["66157", "Conflent", 183, 187, ["Rellà", "Railleu"]],
  ["66158", "Rosselló", 358, 86, ["Rasiguères"]],
  ["66159", "Capcir", 178, 159, ["Real"]],
  ["66160", "Vallespir", 403, 250, ["Reiners", "Reynès"]],
  ["66161", "Conflent", 276, 175, ["Rià i Cirac", "Ria-Sirach"]],
  ["66162", "Conflent", 335, 166, ["Rigardà"]],
  ["66164", "Rosselló", 471, 84, ["Ribesaltes", "Rivesaltes"]],
  ["66165", "Conflent", 340, 151, ["Rodès"]],
  ["66166", "Conflent", 264, 223, ["Saorra", "Sahorre"]],
  ["66167", "Cerdanya", 135, 258, ["Sallagosa", "Saillagouse"]],
  ["66168", "Rosselló", 513, 207, ["Sant Andreu de Sureda", "Saint-André"]],
  ["66169", "Rosselló", 334, 85, ["Saint-Arnac"]],
  ["66170", "Rosselló", 416, 173, ["Santa Coloma de Tuïr", "Sainte-Colombe-de-la-Commanderie"]],
  ["66171", "Rosselló", 527, 170, ["Sant Cebrià de Rosselló", "Saint-Cyprien"]],
  ["66172", "Rosselló", 459, 119, ["Sant Esteve del Monestir", "Saint-Estève"]],
  ["66173", "Rosselló", 408, 140, ["Sant Feliu d'Amunt", "Saint-Féliu-d'Amont"]],
  ["66174", "Rosselló", 420, 142, ["Sant Feliu d'Avall", "Saint-Féliu-d'Avall"]],
  ["66175", "Rosselló", 489, 209, ["Sant Genís de Fontanes", "Saint-Génis-des-Fontaines"]],
  ["66176", "Rosselló", 510, 69, ["Sant Hipòlit de la Salanca", "Saint-Hippolyte"]],
  ["66177", "Rosselló", 466, 189, ["Sant Joan la Cella", "Saint-Jean-Lasseille"]],
  ["66178", "Vallespir", 438, 228, ["Sant Joan de Pladecorts", "Saint-Jean-Pla-de-Corts"]],
  ["66179", "Vallespir", 369, 292, ["Sant Llorenç de Cerdans", "Saint-Laurent-de-Cerdans"]],
  ["66180", "Rosselló", 521, 76, ["Sant Llorenç de la Salanca", "Saint-Laurent-de-la-Salanque"]],
  ["66181", "Cerdanya", 123, 272, ["Santa Llocaia", "Sainte-Léocadie"]],
  ["66182", "Rosselló", 528, 113, ["Santa Maria la Mar", "Sainte-Marie-la-Mer"]],
  ["66183", "Vallespir", 366, 221, ["Sant Marçal", "Saint-Marsal"]],
  ["66184", "Rosselló", 312, 81, ["Sant Martí de Fenollet", "Saint-Martin-de-Fenouillet"]],
  ["66185", "Rosselló", 370, 157, ["Sant Miquel de Llotes", "Saint-Michel-de-Llotes"]],
  ["66186", "Rosselló", 515, 147, ["Sant Nazari de Rosselló", "Saint-Nazaire"]],
  ["66187", "Rosselló", 323, 61, ["Sant Pau de Fenollet", "Saint-Paul-de-Fenouillet"]],
  ["66188", "Cerdanya", 167, 247, ["Sant Pere dels Forcats", "Saint-Pierre-dels-Forcats"]],
  ["66189", "Rosselló", 500, 150, ["Saleilles"]],
  ["66190", "Rosselló", 487, 52, ["Salses", "Salses-le-Château"]],
  ["66191", "Conflent", 192, 171, ["Sansa"]],
  ["66192", "Conflent", 179, 228, ["Sauto"]],
  ["66193", "Conflent", 249, 195, ["Serdinyà"]],
  ["66194", "Vallespir", 343, 300, ["Serrallonga", "Serralongue"]],
  ["66195", "Rosselló", 438, 139, ["El Soler", "Le Soler"]],
  ["66196", "Rosselló", 513, 236, ["Sureda", "Sorède"]],
  ["66197", "Conflent", 233, 210, ["Soanyes", "Souanyas"]],
  ["66198", "Conflent", 286, 119, ["Sornià", "Sournia"]],
  ["66199", "Vallespir", 392, 227, ["Tellet", "Taillet"]],
  ["66201", "Conflent", 325, 135, ["Tarerac", "Tarerach"]],
  ["66202", "Cerdanya", 115, 234, ["Targasona", "Targasonne"]],
  ["66203", "Vallespir", 368, 228, ["Taulis"]],
  ["66204", "Conflent", 297, 204, ["Taurinyà"]],
  ["66205", "Rosselló", 408, 65, ["Talteüll", "Tautavel"]],
  ["66206", "Vallespir", 325, 268, ["El Tec", "Le Tech"]],
  ["66207", "Rosselló", 424, 180, ["Terrats"]],
  ["66208", "Rosselló", 499, 160, ["Teulís", "Théza"]],
  ["66209", "Conflent", 207, 236, ["Toès i Entrevalls", "Thuès-Entre-Valls"]],
  ["66210", "Rosselló", 424, 158, ["Tuïr", "Thuir"]],
  ["66211", "Rosselló", 424, 200, ["Torderes"]],
  ["66212", "Rosselló", 524, 98, ["Torrelles de la Salanca", "Torreilles"]],
  ["66213", "Rosselló", 450, 143, ["Toluges", "Toulouges"]],
  ["66214", "Rosselló", 456, 206, ["Trasserra", "Tresserre"]],
  ["66215", "Conflent", 324, 122, ["Trevillac", "Trévillach"]],
  ["66216", "Rosselló", 329, 106, ["Trilla"]],
  ["66217", "Rosselló", 449, 178, ["Trullars", "Trouillas"]],
  ["66218", "Cerdanya", 96, 257, ["Ur"]],
  ["66219", "Conflent", 240, 158, ["Urbanyà"]],
  ["66220", "Cerdanya", 137, 301, ["Vallcebollera", "Valcebollère"]],
  ["66221", "Conflent", 326, 224, ["Valmanya"]],
  ["66222", "Conflent", 286, 215, ["Vernet", "Vernet-les-Bains"]],
  ["66223", "Conflent", 264, 183, ["Vilafranca de Conflent", "Villefranche-de-Conflent"]],
  ["66224", "Rosselló", 512, 113, ["Vilallonga de la Salanca", "Villelongue-de-la-Salanque"]],
  ["66225", "Rosselló", 481, 223, ["Vilallonga dels Monts", "Villelongue-dels-Monts"]],
  ["66226", "Rosselló", 460, 185, ["Vilamulaca", "Villemolaque"]],
  ["66227", "Rosselló", 485, 160, ["Vilanova de Raò", "Villeneuve-de-la-Raho"]],
  ["66228", "Rosselló", 440, 124, ["Villeneuve-la-Rivière"]],
  ["66230", "Conflent", 329, 158, ["Vinçà"]],
  ["66231", "Rosselló", 437, 41, ["Vingrau"]],
  ["66232", "Rosselló", 278, 93, ["Vira"]],
  ["66233", "Vallespir", 428, 220, ["Vivers", "Vivès"]],
  ["66234", "Rosselló", 297, 92, ["El Viver", "Le Vivier"]],
  ["llivia", "Cerdanya", 112, 256, ["Llívia"]]
];

// Formes que no són cap nom de comuna però que les fonts fan servir: un
// antic poble agregat o un nom català que no és a les taules d'eines/.
var ALIES_MANUALS = {
  "Vilanova de la Ribera": "66228",
  "Palaldà": "66003",
  "Les Illes": "66106",
  "Angostrina": "66005",
  "Vilanova de les Escaldes": "66005",
  "Càldegues": "66025",
  "Caldégas": "66025",
  "Villeneuve-de-la-Rivière": "66228",
  "Angoustrine": "66005",
  "Villeneuve-des-Escaldes": "66005",
  "Targassonne": "66202",
  "Ponteilla-Nyls": "66145",
  "Olette-Évol": "66125",
  "Clara": "66051",
  "Amélie-les-Bains": "66003",
  "Els Banys d'Arles i Palaldà": "66003",
  "Els Banys": "66003"
};

// On va el nom de cada comarca, dins del dibuix. Rosselló i Vallespir s'han
// mogut a mà cap a un racó sense pobles, perquè els cercles no el tapin.
var MAPA_ETIQUETES = {
  'Rosselló': [474, 54],
  'Conflent': [262, 192],
  'Vallespir': [345, 305],
  'Capcir': [150, 172],
  'Cerdanya': [79, 245]
};

// El contorn de cada comarca, com a camí d'SVG (generat, no s'edita a mà).
var MAPA_COMARQUES = {
  'Rosselló': 'M389 199 L380 204 L382 214 L379 217 L377 212 L374 211 L370 212 L366 210 L364 214 L360 212 L359 209 L356 209 L358 206 L348 204 L348 201 L345 200 L351 189 L352 182 L349 169 L350 166 L347 160 L349 158 L346 154 L348 146 L345 141 L346 140 L333 132 L341 123 L339 119 L339 115 L332 117 L323 113 L321 115 L314 115 L313 112 L311 116 L309 116 L299 105 L283 101 L282 114 L277 114 L277 117 L273 117 L263 127 L248 122 L258 113 L262 112 L263 108 L260 96 L261 93 L257 86 L258 72 L253 71 L253 61 L248 59 L248 57 L251 57 L250 54 L255 50 L273 46 L301 52 L310 51 L321 44 L327 49 L341 49 L341 47 L362 53 L386 53 L393 56 L399 56 L405 53 L415 53 L422 44 L425 32 L436 20 L448 18 L454 11 L467 8 L474 18 L483 20 L487 26 L515 36 L538 52 L536 97 L537 118 L536 125 L531 123 L530 125 L536 126 L535 158 L541 212 L544 216 L554 219 L555 223 L563 222 L567 226 L568 223 L576 228 L570 233 L573 236 L575 236 L572 243 L574 244 L573 246 L583 248 L583 252 L586 255 L584 258 L588 260 L585 262 L589 265 L587 268 L592 269 L589 271 L579 273 L569 270 L565 271 L561 276 L555 277 L540 259 L537 250 L534 250 L526 254 L521 251 L516 250 L513 254 L508 255 L499 246 L494 250 L485 242 L475 240 L472 238 L465 242 L465 248 L462 249 L457 255 L452 252 L450 241 L457 237 L457 233 L452 234 L451 229 L448 228 L441 218 L442 214 L438 213 L433 210 L422 214 L416 222 L416 224 L413 223 L414 229 L408 234 L404 231 L401 226 L394 223 L392 217 L394 216 L393 209 L396 207 L395 205 L398 206 L401 196ZM294 87 L299 80 L299 75 L287 75 L289 85Z',
  'Conflent': 'M250 277 L243 275 L236 278 L223 270 L218 275 L209 277 L202 281 L196 281 L187 277 L183 278 L174 266 L172 262 L175 257 L170 243 L174 234 L171 230 L169 230 L170 231 L168 233 L165 230 L180 220 L177 218 L173 209 L169 206 L172 201 L171 198 L175 194 L174 187 L176 184 L174 181 L179 176 L180 170 L184 162 L191 154 L197 153 L196 150 L202 145 L218 137 L222 128 L226 126 L226 122 L229 125 L236 127 L249 123 L258 124 L263 127 L273 117 L277 117 L277 114 L282 114 L283 101 L299 105 L309 116 L311 116 L313 112 L314 115 L321 115 L323 113 L332 117 L339 115 L339 119 L341 123 L333 132 L346 140 L345 141 L348 146 L346 154 L349 158 L347 160 L350 166 L349 169 L352 182 L351 189 L345 198 L341 210 L343 213 L341 218 L341 228 L327 237 L316 234 L307 236 L301 243 L284 255 L276 264ZM287 75 L299 75 L299 80 L296 86 L292 87 L289 85Z',
  'Vallespir': 'M342 316 L341 322 L338 324 L337 327 L329 326 L320 322 L314 323 L307 312 L303 311 L302 307 L299 307 L293 303 L294 297 L293 294 L285 295 L275 290 L263 288 L259 286 L257 281 L252 282 L247 277 L270 268 L294 246 L301 243 L304 239 L306 239 L307 236 L316 234 L327 237 L337 232 L342 228 L341 218 L343 213 L341 210 L345 200 L348 201 L348 204 L358 206 L356 209 L359 209 L360 212 L364 214 L366 210 L370 212 L374 211 L377 212 L379 217 L382 214 L380 206 L382 201 L400 195 L401 196 L400 202 L398 206 L395 205 L396 207 L393 209 L394 216 L392 217 L394 223 L401 226 L405 232 L408 234 L411 232 L414 229 L413 223 L416 224 L416 222 L422 214 L435 210 L438 213 L442 214 L441 218 L448 228 L451 229 L452 234 L457 233 L457 237 L450 241 L452 250 L455 254 L457 255 L462 249 L465 248 L465 242 L472 238 L475 240 L485 242 L494 250 L490 259 L488 260 L477 257 L475 258 L469 254 L466 256 L465 261 L456 258 L451 269 L447 269 L444 274 L442 273 L440 280 L434 281 L431 284 L428 284 L423 277 L414 277 L407 279 L397 287 L390 288 L389 297 L382 297 L381 299 L385 302 L385 309 L390 314 L391 322 L385 323 L367 320 L352 313Z',
  'Capcir': 'M171 207 L177 218 L180 220 L166 229 L160 228 L156 223 L147 219 L141 213 L136 212 L128 205 L120 205 L119 199 L122 195 L120 194 L120 191 L124 187 L116 180 L116 178 L111 171 L110 167 L119 148 L131 153 L137 150 L138 147 L144 148 L148 145 L154 145 L163 147 L171 142 L180 148 L186 147 L190 155 L184 162 L180 170 L179 176 L174 181 L176 184 L174 187 L175 194 L171 198 L172 201 L169 206Z',
  'Cerdanya': 'M126 320 L124 316 L114 311 L105 301 L104 288 L102 285 L103 277 L96 274 L97 266 L94 261 L92 261 L88 265 L76 264 L73 263 L72 258 L65 254 L63 256 L61 256 L58 254 L57 248 L49 244 L46 245 L41 241 L36 244 L25 243 L18 238 L12 240 L10 228 L8 227 L11 225 L11 223 L13 221 L13 209 L15 206 L19 201 L27 201 L34 196 L40 197 L54 190 L60 190 L61 192 L64 190 L65 193 L69 192 L69 187 L76 185 L78 180 L77 178 L80 173 L82 177 L90 176 L93 179 L97 177 L97 174 L100 172 L107 173 L110 170 L116 178 L116 180 L124 187 L120 191 L120 194 L122 195 L119 199 L120 205 L128 205 L136 212 L141 213 L147 219 L156 223 L160 228 L166 229 L166 231 L168 233 L170 231 L169 230 L171 230 L174 234 L170 243 L175 257 L172 263 L183 278 L171 284 L168 292 L166 294 L166 300 L155 305 L154 311 L149 310 L143 314 L133 313 L128 315ZM119 244 L111 239 L111 244 L105 248 L102 259 L103 261 L113 265 L125 264 L125 262 L124 260 L116 256 L114 252 L117 245Z'
};


// ---------------------------------------------------------------- per a Node

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    MAPA_AMPLADA: MAPA_AMPLADA,
    MAPA_ALCADA: MAPA_ALCADA,
    MAPA_POBLES: MAPA_POBLES,
    ALIES_MANUALS: ALIES_MANUALS,
    MAPA_ETIQUETES: MAPA_ETIQUETES,
    MAPA_COMARQUES: MAPA_COMARQUES
  };
}
