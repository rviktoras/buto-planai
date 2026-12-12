# Įrankiai

Visos komandos leidžiamos iš `ButoPlanai/` šaknies. `P=projektai/<pavadinimas>`.

## Naujas projektas

```bash
mkdir -p $P/01-planas $P/duomenys $P/02-2d $P/03-3d $P/04-video $P/darbiniai
```

Planą įdėk į `$P/01-planas/plan.png`. Duomenis pildyk tiesiai į `duomenys/plan.json` ir `walls.json` – pavyzdys `projektai/pavyzdinis/duomenys/` (ankstesnis kelias per `planas.py` pikseliais šioje kopijoje neįdėtas).

Tą patį padaro redaktoriaus mygtukas **„＋ Naujas“** (žr. žemiau „Naujas projektas iš brėžinio“): sukuria aplankus,
įdeda brėžinį, tuščius `plan.json` + `walls.json` ir `projektas.md`. Tada `planas.py` nebereikalingas – duomenys pildomi tiesiai JSON.

## Skriptai

| Failas | Etapas | Ką daro |
|---|---|---|
| `$P/duomenys/planas.py` | 2 | Projekto duomenys pikseliais → `plan.json`, `walls.json`, `darbiniai/trace_dbg.png` |
| `irankiai/planas2d.py` | 2 | 2D lapas su indeksais ir legenda → `02-2d/planas-2d-<versija>.png` |
| `irankiai/scena3d.py` | 3 | Blender scena iš `plan.json` + `walls.json`, kadrai → `03-3d/` |
| `irankiai/filmas.py` | 4 | Klipas: planas → statyba → nėrimas → ėjimas; kadrai → `04-video/` |
| `irankiai/montazas.py` | 4 | Kadrai → mp4 + kadrų lapas (po kadrą kas sekundę) |
| `irankiai/atsekimas.py` | 2 | Automatinis atsekimas (OpenCV): brėžinys → sienos, angos, patalpos su „?“; `darbiniai/atsekimas_dbg.png` |

## Komandos

```bash
python3 $P/duomenys/planas.py
python3 irankiai/planas2d.py $P v1
```

```bash
BUTO_PROJEKTAS=$P /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P irankiai/scena3d.py -- top puse_1_pv puse_2_pr puse_3_sr puse_4_sv --samples 32 --res 960x720
```

```bash
BUTO_PROJEKTAS=$P BLUEPRINT_PLAN=$PWD/$P/darbiniai/plan_film.png /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P irankiai/filmas.py -- --res 360x640 --samples 6 --step 3 --out $PWD/$P/04-video/film_preview
python3 irankiai/montazas.py $P/04-video/film_preview $P/04-video/preview.mp4 $P/04-video/preview_sheet.png 3
```

`scena3d.py` kadrai: `top`, `puse_1_pv`…`puse_4_sv`, `dollhouse`, `dollhouse_ne` ir interjero kadrai iš `plan.json` → `shots`.
`--blend` išsaugo sceną. Virtuvė: `kitchen.back` = y0 / y1 / x0 / x1 (prie kurios sienos), `fridge`, `sink`, `hob` neprivalomi; `console` su h ≥ 0,88 statoma kaip virtuvės sala su kaitlente; `sliding` – stumdomos stiklinės durys. `filmas.py --stills 0.5,7,15.6` renderina tik kontrolinius kadrus.

## HTML redaktorius (nuo 2026-12-07)

Naršyklinė 2D + 3D peržiūra iš to paties `plan.json` ir `walls.json`, kuriuos skaito Blender. Padaryta: peržiūra (1 žingsnis),
patalpų ir zonų pavadinimai, paskirtis, plotas ir indeksas su išsaugojimu (2 žingsnis). Toliau – baldų stumdymas, plano taisymas.

**Išsaugojimas ir versijos.** „Išsaugoti" (arba Cmd+S) įrašo visą `plan.json` kaip `duomenys/versijos/plan-vN.json` ir kartu
kaip `duomenys/plan.json` (jį skaito Blender). Prieš pirmą išsaugojimą originalas nukopijuojamas kaip `plan-v1.json`.
Faile atsiranda `_versija` ir `_redaguota`. Serveris priima rašymą tik iš paties redaktoriaus (localhost + antraštė).

**Indekso keitimas.** Indeksas turi būti vienintelis (1–8 raidės ar skaitmenys); pakeitus patalpos indeksą kartu pervadinamos
jos zonos (K1a → K9a) ir nuorodos `patalpa` laukuose (durys, langai). `patvirtinta` tekstai ir `projektas.md` nekeičiami –
jei planas jau patvirtintas, redaktorius apie tai perspėja. Plotas – skaičius su kableliu ar tašku; bendras plotas viršuje
perskaičiuojamas.

**Dėmesio:** po pirmo išsaugojimo tiesa yra `plan.json`, ne `duomenys/planas.py`. Paleidus `planas.py` iš naujo, redaktoriaus
pakeitimai `plan.json` būtų perrašyti (versijos aplanke liktų). Jei reikia keisti sienas skripte – pirma perkelk
pavadinimus į `planas.py`.

Bandymams su kopija: `BUTO_PROJEKTAI=/kelias/iki/kopijos/projektai python3 irankiai/serveris.py 8124`.

```bash
python3 irankiai/serveris.py
```

Tada naršyklėje `http://localhost:8123/` (projektas parenkamas viršuje arba `?p=butas-30`). Serveris klauso tik šio kompiuterio.

| Failas | Ką daro |
|---|---|
| `irankiai/serveris.py` | Atiduoda redaktorių, projekto `plan.json` + `walls.json` (`/api/planas/<projektas>`), paveikslėlius; POST – išsaugo naują versiją; `POST /api/naujas` – naujas projektas iš brėžinio |
| `redaktorius/app.js` | Sujungia 2D ir 3D, pavadinimo langelis, neišsaugotų pakeitimų būsena, išsaugojimas |
| `redaktorius/duomenys.js` | Duomenys → modelis: sienų dalys su aukščio intervalais, stiklai, varčios; išorinė siena atpažįstama pagal `outline` |
| `redaktorius/sienos.js` | Sienų tinklas iš suspaustos gardelės: sienos, sąramos, palangės susilieja be siūlių, linijos tik ties tikromis briaunomis |
| `redaktorius/baldai.js` | Baldas → dėžės / cilindrai; tas pačias dalis piešia 2D (kontūrai) ir 3D (tūriai) |
| `redaktorius/planas2d.js` | SVG planas: sienos, durų lankai, indeksai, užrašai, originalus brėžinys po apačia (slankiklis) |
| `redaktorius/modelis3d.js` | three.js baltas maketas; vaizdai PV / PR / ŠR / ŠV / Viršus; sienų pjūvis |

Sienų pjūvis: **Auto** – išorinės sienos, atsuktos į kamerą, nuleidžiamos iki 0,1 m, vidinės nupjaunamos slankiklio aukštyje
(1,2 m), tolimosios lieka pilnos; **Nupjautos** – visos viename aukštyje; **Pilnos**.

Trūkumai: three.js ir GLB krovėjas kraunami iš interneto (jsdelivr, r162) per `importmap`; vietinės kopijos nėra;
versijų sąrašo ir grįžimo prie senos versijos redaktoriuje dar nėra (failai yra `versijos/`); baldų formos – paprasti tūriai arba Kenney modeliai; lubų, šviestuvų, medžiagų nėra; terasos siena laikoma išorine pagal apytikslę taisyklę.

**Baldai (nuo 2026-12-07).** Baldas 2D plane pažymimas spustelėjus ir tempiamas; kraštas prilimpa prie sienos (12 cm atstumu),
į sieną įlindęs baldas nuspalvinamas raudonai. Viršuje atsiranda juosta: indeksas, pavadinimas, plotis × gylis (tik stačiakampiams),
↻ sukti 90° (R), ⧉ dubliuoti (Cmd+D), ✕ šalinti (Delete). Rodyklės stumia po 5 cm (su Shift – 1 cm), Cmd+Z atšaukia (iki 60 žingsnių,
tik baldų veiksmus). „＋ Baldas…“ – katalogas (`redaktorius/baldu-veiksmai.js`, `KATALOGAS`); naujas baldas dedamas į vaizdo centrą su
kitu laisvu `B<n>` indeksu. 3D modelis perstatomas iškart. Duomenų formatas nekeičiamas (`x0..y1` arba `at`, `face`, `head`, `glass`),
todėl `scena3d.py` išsaugotą planą skaito be pakeitimų. Ribos: virtuvė (`plan.kitchen`) netempiama; kėdės su stalu nejuda kartu;
3D vaizde baldų tempti negalima; augalas prie kolonos gali būti pažymėtas raudonai – tai tik įspėjimas.

**Plano taisymas (nuo 2026-12-07).** 3 žingsnis „Sienos ir patalpos“ įjungia taisymo režimą: brėžinys parodomas po apačia,
baldai ir užrašai prigęsta, o sienas, pilonus, kolonas, duris, langus, fasado atkarpas ir stumdomas duris galima pažymėti.
- Siena: tempiama visa arba už krašto rankenėlės; kraštai prilimpa prie kitų sienų ir angų kraštų (8 cm). Juostoje – ilgis × storis,
  „＋ Durys“ / „＋ Langas“ (įterpia angą į sienos vidurį ir padalija sieną į dvi), ↻, ✕. „＋ Siena“ – nauja 2 m siena vaizdo centre.
- Durys ir langai: stumiami tik išilgai savo sienos; gretimos sienos ilgėja ir trumpėja kartu (lieka bent 5 cm). Rankenėlės keičia
  plotį, varčia (`leaf`) perskaičiuojama. „⇄ vyriai“ ir „⇅ pusė“ keičia varstymą. Pašalinta anga užpildoma siena.
- Kolona tempiama, spindulys – juostoje. Fasado atkarpų ir stumdomų durų tempiami galai; jų šalinti negalima.
- Rodyklės – 5 cm (Shift – 1 cm), Delete, R, Esc, Cmd+Z (bendra atšaukimo eilė su baldais).
Kodas: `redaktorius/plano-veiksmai.js`. Jei keistos sienos, išsaugant kartu rašomi `walls.json` ir `versijos/walls-vN.json`
(originalas – `walls-v1.json`); serveris po kodo pakeitimo turi būti paleistas iš naujo.
Ribos: buto kontūras (`outline`), terasa ir langų indeksų įrašai (`plan.windows`) nekeičiami (patalpų kontūrai – jau taip, žr. žemiau) –
pastūmus išorinę sieną ar fasadą juos reikia pataisyti atskirai; siena, kuri liečia angą šonu, kartu su anga nejuda.

**Detalesni baldai ir pristatymo vaizdas (nuo 2026-12-13, kol kas tik redaktoriuje).** `baldai.js` dalys turi spalvos raktą `c`
(mediena, audinys, patalynė, keramika… – `PART_COL` faile `modelis3d.js`, 2D – CSS klasės `c-<raktas>`), kampų apvalinimą `rr` ir žymą `soft`.
Lova – rėmas, galvūgalis, čiužinys, antklodė, užtiesalas (`spalva`: `blanket` arba `rose`), pagalvės; sofa – pagrindas, atlošas, porankiai,
sėdynės ir atlošo pagalvės; spintos ir komodos – ~0,5 m sekcijos su siūlėmis; `console` pagal pavadinimą: „stalas“ / „suolas“ – stalviršis su
kojomis, „boileris“ / „katilas“ – metalinis korpusas, kita – korpusas. Nauji tipai redaktoriuje: `bath`, `sink`, `toilet_box`, `hob`, `boiler`,
`stove`, `tv_console` (anksčiau – paprasta dėžė). Spalvotame 3D stiliuje – šviesios sienos ir jų viršus, parketas „eglute“, garaže betonas.
2D lange – varnelė „Pristatymas“: tamsiai žalios sienos, patalpos nuspalvintos pagal paskirtį, nuspalvinti baldai, be indeksų, viršuje pavadinimas,
dešinėje patalpų sąrašas su plotais ir bendras plotas (terasa į jį neįeina). „⤓ PNG“ atsisiunčia esamą 2D vaizdą (su indeksais arba pristatymo).
Forma parenkama ir pagal pavadinimą: `console` – „kabykla“, „lentyna“ (atviros lentynos), „pirties suolai“ (du aukštai), „apvalus (stiklinis)
staliukas“, „indaplovė“, „tamsi“ / „pušinė“ (medienos atspalvis); `sink` – „bidė“, „plautuvė / su spintele“, kita – pakabinamas praustuvas.
Baldai žino artimiausią sieną (`setWallContext` → `wallSide`): klozeto bakelis, maišytuvas, TV ekranas ir viršutinis pirties suolas – prie sienos.
Grindų danga 3D lange – iš `trimatis.json` → `grindys` (concrete / tile / sauna), jei projektas ją turi.
Trūksta: redaktoriaus 3D lange baldai po šlaitu nenupjaunami; kėdės redaktoriuje visos žiūri į tą pačią pusę (Blender'yje – į stalą).

**Baldų dalys Python'e (nuo 2026-12-13).** `irankiai/baldu_dalys.py` – tas pats `furnitureParts`, perrašytas į Python, kad atsisiunčiami
lapai rodytų tas pačias formas kaip redaktorius. Naudoja:
- `scena3d.py`, kai `BUTO_BALDAI=dalys` (`build_parts`, `key_mat` – spalvos raktas → medžiaga, `rbox` – dėžė apvalintais kampais); tada
  ir sienų viršūs šviesesni, fonas žalsvas. `namas3d.py` tai įjungia pats (`--baldai seni` grąžina senas formas); butų `scena3d.py`
  be kintamojo nesikeičia. Apžiūros duobė, glb modeliai, augalai, kilimai lieka senosioms funkcijoms.
- `pristatymo_lapas.py` – 2D pristatymo lapas be indeksų (tamsiai žalios sienos, patalpų sąrašas su plotais dešinėje):
  `python3 irankiai/pristatymo_lapas.py projektai/<projektas> [--aukstas id] [v1]` → `02-2d/pristatymas[-<aukštas>]-<ver>.png`.
  Daromas tik iš patvirtinto plano; tvirtinimo lapas su indeksais lieka `planas2d.py`.
Pakeitus `baldai.js` – tą patį pakeisk `baldu_dalys.py` ir palygink: naršyklėje kiekvienam baldui suskaičiuok dalių eilutės santrauką
(tipas, koordinatės mm, `c`, `rr`, `minor`, `soft`, `inner`), Python'e – tą pačią iš `/api/planas/<projektas>`; 2026-12-13 visi 58 namas-1
baldai sutapo. Serveris JSON iš `/failai/` neatiduoda (tik paveikslus), todėl lyginamos santraukos, ne failai.

**3D lango „⤓ Vaizdas“ (nuo 2026-12-13)** kadrą ir išsaugo projekte (`03-3d/vaizdas-NN-…png`), ir iškart atsisiunčia; anksčiau tik išsaugodavo,
ir vartotojui atrodė, kad „3D neatsisiunčia“.

**Kadrų aplankas.** `namas3d.py --out <aplankas>` rašo kadrus ne į `03-3d/`, o kur nurodyta: bandymams – į laikiną aplanką, naujai versijai –
į `03-3d/kadrai-v<N>/`, kad ankstesnės versijos kadrai liktų. `namo_lapai.py <projektas> v<N> <kadrų aplankas>` lapus vis tiek rašo į `03-3d/`.
Redaktoriaus atsisiuntimų sąrašas rodo ir pristatymo lapą bei naujausio `kadrai-v*` viršaus kadrą.

**Baldų modeliai (nuo 2026-12-07).** `redaktorius/vendor/kenney-furniture/` – Kenney Furniture Kit 2.0 (140 GLB modelių, 2,2 MB,
CC0, kenney.nl; `License.txt` šalia). `index.json` su modelių gabaritais sudaro `python3 irankiai/kenney_sarasas.py`.
Kataloge „＋ Baldas…“ – grupė „Modeliai (Kenney, CC0)“: 53 atrinkti modeliai su lietuviškais pavadinimais (`KENNEY` sąrašas
`baldu-veiksmai.js`; modelio vienetai × 2 ≈ metrai, virtuvės ir vonios įrangai matmenys nurodyti atskirai).
Duomenyse tai baldas `{"type": "glb", "glb": "<failas be .glb>", x0, y0, x1, y1, "face", "h"}`: modelis ištempiamas į stačiakampį ir
aukštį `h`, priekis žiūri `face` kryptimi. 3D vaizde modelis rodomas baltas su juodomis briaunomis, 2D – kontūras su nugarėlės juosta.
Krovėjas `GLTFLoader` ir three.js imami iš CDN per `importmap` (`index.html`) – be interneto 3D neveikia.
Blender (`scena3d.py`, funkcija `glb`) tą patį modelį importuoja iš `vendor/kenney-furniture/`, ištempia į stačiakampį ir `h`,
pasuka pagal `face`; Kenney medžiagos pakeičiamos scenos medžiagomis (`GLB_MAT`: wood → ąžuolas, metal → balta, carpet → audinys…).
Išbandyta 2026-12-07 su kopija (sofa, šaldytuvas, lova, klozetas; kadrai `top` ir `puse_1_pv`, 32 mėginiai) – vieta ir kryptis sutampa
su redaktoriumi. Modeliai žemo detalumo, todėl fotorealistiniame kadre atrodo paprasčiau už `BUILD` baldus.

**Naujas projektas iš brėžinio (nuo 2026-12-07).** „＋ Naujas“ viršuje: pavadinimas (mažosios raidės, skaitmenys, brūkšnelis) ir
brėžinio failas (PNG / JPG / WEBP iki 30 MB; PDF pirma paversk paveikslėliu). Serveris (`POST /api/naujas`) sukuria
`projektai/<pavadinimas>/` su poaplankiais, `01-planas/plan.<ext>`, `duomenys/walls.json` (`px_per_m: 50`, `mastelis_tikras: false`,
tuščios sienos) ir minimalų `plan.json`; esamo projekto neperrašo. Redaktorius atsidaro su brėžiniu po apačia.
- **„Mastelis“** (tik kol plane nieko nenubraižyta): spustelėk du taškus ant žinomo matmens, įrašyk metrus → `px_per_m`
  perskaičiuojamas, `mastelis_tikras: true`, išsaugoma ir puslapis perkraunamas.
- **„＋ Patalpa“** (taisymo režime): 3 × 3 m keturkampis vaizdo centre su kitu `K<n>`, pavadinimas „?“, `tikra: false`,
  `plotas_auto: true`. Kampai tempiami, „＋ taškas“ prideda viršūnę, plotas ir užrašo vieta perskaičiuojami. Šalinant klausiama.
- Kol `walls.json` → `outline` tuščias, brėžinys po apačia rodomas visada (80 %), o 3D vaizdas taikomas pagal jau nubraižytas
  patalpas ir sienas (ne pagal visą lapą).
Ribos: buto kontūro (`outline`), grindų (`floor`), terasos (`balcony`) ir virtuvės (`kitchen`) redaktoriuje nubraižyti negalima –
juos įrašo Claude atsekdamas (žr. [procesas.md](procesas.md)); be `balcony` ir `kitchen` `scena3d.py` naujo projekto dar neatidaro.
Atsekimas nėra automatinis: mygtuko „atsek“ nėra, tai daro Claude pokalbyje.

**Automatinis atsekimas (nuo 2026-12-07).** 3 žingsnio mygtukas „Atsekti automatiškai“ (`POST /api/atsekti/<projektas>` →
`irankiai/atsekimas.py`, reikia `opencv-python` ir `numpy`; trunka ~2 s). Pakeičia `walls.json` → `walls` ir `plan.json` → `rooms`,
`openings` (baldai lieka), įrašo kaip naują versiją; prieš tai reikia nustatyto mastelio ir išsaugotų pakeitimų. Viskas žymima
`tikra: false`, patalpos – „?“, į `klausimai` įrašoma, ką patikrinti. Tik peržiūrai: `python3 irankiai/atsekimas.py projektai/<p>`
(nieko nekeičia, piešia `darbiniai/atsekimas_dbg.png`: raudona – sienos, oranžinė – angos, mėlyna – patalpų kontūrai).
Kaip veikia: (1) visos linijos be užrašų – užtvaros, didelės baltos sritys – patalpos; (2) stora linija atpažįstama pagal „rašalo“
kiekį 3×3 lange; tarpas tarp dviejų storų linijų iki 0,42 m – sienos kūnas; (3) siauras plyšys sienoje be storų linijų – anga:
tarp dviejų patalpų iki 2,2 m – durys (varčia – spėjimas), kitaip – langas; (4) smulkios sritys, kurių nuo patalpos neskiria siena
(vonia, dušas), prijungiamos prie patalpos; (5) sienos skaidomos ašiniais stačiakampiais.
Patikra su butu-30 (898 × 820 tšk., 38 tšk./m, linijinis kadastrinis planas): sutampa 93 % ranka atsektų sienų ploto; pagrindinių
patalpų plotai skiriasi 1–6 % nuo užrašytų (46,47 vs 46,91; 14,47 vs 14,92; 15,85 vs 16,17); rastos 8 durys.
Žinomos klaidos tame pačiame plane: WC (1,89 m²) nerastas kaip patalpa; stiklinis fasadas ir įstriža siena virsta sienos
stačiakampių „laipteliais“ (reikia `facade`); kaimyno patalpos, laiptinė ir liftai irgi atsekami – juos reikia pašalinti;
`outline`, terasa, kolonos, langų palangės nenustatomi. Prieš atsekimą išlyginamas apšvietimas ir bandomi trys kontrasto lygiai (paliekamas tas, kuris randa daugiausia patalpų ploto ir durų).
Telefono nuotrauka (`pavyzdinis`, 480 × 640 tšk., popierius pilkas, lapas pasviręs ~3°; bandyta tik su kopija): rezultatas silpnas –
pagrindinė patalpa rasta (29,2 vs 27,20 m²), bet antra patalpa (12,36 m²) „ištekėjo“ pro langą, pasvirusios sienos virto laipteliais,
laiptinė atsekta kaip šiukšlės. Eskizai ir spalvoti planai nebandyti.

**Nuotraukos ištiesinimas (nuo 2026-12-07).** 1 žingsnio mygtukas „Ištiesinti nuotrauką“ (`POST /api/istiesinti/<projektas>` →
`atsekimas.istiesinti`), tik tuščiam planui. Pagal ilgas beveik vertikalias ir horizontalias linijas (Hough) įvertinamas posūkis ir
perspektyva (linijų polinkis kinta per lapą), vaizdas perlenkiamas. Originalas `01-planas/` nekeičiamas: kopija rašoma į
`duomenys/brezinys-istiesintas-N.png`, `walls.json` → `image` rodo į ją, `image_originalas` – į originalą, `mastelis_tikras: false`
(mastelį reikia nustatyti iš naujo). Jau tiesiam brėžiniui (butas-30) nieko nedaro.
`pavyzdinis` kopija: kraštinės buvo pasvirusios −5,25° ir 8,66°, po ištiesinimo sienos atsekamos 55 tvarkingais stačiakampiais
(prieš tai – 105 „laipteliai“), viena stora linija nubraižyta pertvara su durų tarpu atpažįstama. Vis dar blogai: 12,36 m² patalpa
susilieja su gretima arba „išteka“ pro langą, laiptinė atsekama, kairės sienos dalys palaikomos angomis. Atsekimas trunka ~15 s
(4 praėjimai). Ko trūksta: rankinio 4 taškų ištiesinimo, kai automatinis suklysta; lapo apkarpymo.

**Žingsnių juosta, spalvotas 3D ir vaizdo išsaugojimas (nuo 2026-12-07).** Po antrašte – 7 žingsniai: Brėžinys → Mastelis →
Sienos ir patalpos → Pavadinimai → Baldai → 3D vaizdas → Išsaugoti. Žalia varnelė – padaryta (skaičiuojama iš duomenų: brėžinys yra,
`mastelis_tikras`, yra sienų ir patalpų, nėra „?“, yra baldų, yra išsaugotas vaizdas ir planas neturi neišsaugotų pakeitimų).
Žingsnį galima atidaryti bet kada; jis parodo tik savo mygtukus (2 – „Mastelis“, 3 – „＋ Patalpa“, „＋ Siena“ ir taisymo režimas,
5 – „＋ Baldas…“, 6–7 – „⤓ Vaizdas“) ir vieną paaiškinimo eilutę. Varnelės „Taisyti planą“ nebėra – ją pakeitė 2 ir 3 žingsniai.
Atidarius projektą parenkamas pirmas nepadarytas žingsnis; kai padaryti visi penki – iškart 6 su spalvotu vaizdu.
- **Stilius „Maketas / Spalvotas“** (`modelis3d.js`, `setStyle`): spalvotame – medinės grindys, plytelės patalpose su paskirtimi
  `sanmazgas`, terasos lentos, baldų spalvos pagal tipą (`FURN_COL`), Kenney modeliai savo spalvomis, šešėliai; šviesa seka kamerą.
  Dangos – naršyklėje nupieštos tekstūros, ne nuotraukos. Tai iliustracija, ne fotorealistinis renderis (tam lieka Blender).
- **„⤓ Vaizdas“**: esamas 3D kadras (ilgoji kraštinė ~2400 tšk.) įrašomas į `projektai/<p>/03-3d/vaizdas-NN-<stilius>-v<plano versija>.png`
  (`POST /api/vaizdas/<projektas>`); numeris vis kitas, niekas neperrašoma. Kadre – tai, kas ekrane, įskaitant neišsaugotus pakeitimus.
Ribos: 4 pusių rinkinio vienu mygtuku nėra; kadras nekarpomas (aplink butą lieka tuščių paraščių); spalvų ir dangų pasirinkti negalima.

## Žinomi trūkumai (taisytina)

- `filmas.py` scenarijų ima iš `plan.json` → `film`: `duration`, `times`, `build` (statybos pradžia / laiko / skrydžio mastelis), `orbit`, `walk` (pirmas taškas – nusileidimo vieta), `dive_from`, `first_look`, `end_look`, `glances` ([atstumas keliu, taškas, plotis, stiprumas]). Be `film` – seno bandymo reikšmės. Papildomai: `speeds` (greitis kiekvienai `walk` atkarpai), `rise` (pabaigoje pakilimas pro lubas į viršų), `exposure` (ekspozicija viduje), `aplinka` (miesto siluetas ir žemė už langų: `aukstis`, `pastatai`, `medziai`). Įėjimas į kambarį = kelio taškas už durų ir atgal, lėtas greitis, `glances` taškas kambario viduje.
- `filmas.py`: 9:16 ir 16:9 išbandyti (16:9 – `orbit.dist` 42); 4:5 ir 1:1 dar ne.
- `planas2d.py` durų varstymo kryptį braižo tik su `rodyti_varstyma` (žr. žemiau); stumdomas duris braižo iš `sliding`.
- Durų varčios 3D statomos iš `openings[].leaf` (vyris → galas), ne iš `varstymas` – pakeitus pusę, `leaf` reikia perrašyti ranka.
- 4 pusių lapas ir „viršus greta plano“ kol kas sudedami vienkartiniu PIL skriptu – reikia įkelti į `irankiai/`.
- Garso ir detalių skaitiklio (skill'o `score.py`, `hud.py`) dar nepritaikėme.
- Aplinka už langų – tik klipe (`filmas.py`, paprasti blokai); 3D kadruose (`scena3d.py`) pro langus tebėra tik dangus.
- `plan_film.png` (paryškintas planas klipui) kol kas daromas ranka; reikia įtraukti į `filmas.py`.

**Projektai iš redaktoriaus Blender'yje ir 2D lape (2026-12-07, pavyzdinis).** `scena3d.py`: `floors` nebeprivalomas (be jo – visur parketas).
`planas2d.py`: langai, įrašyti kaip `openings` su `kind: "window"`, braižomi ir rašomi į legendą; patalpa be `nr` ir durys be
`plotis` / `tipas` nebelaužo lapo. Kamera (`dollhouse`, `top`) nuo 2026-12-08 pritaikoma buto dydžiui: `FIT` = kontūro ir balkono gabaritų įstrižainė / 21,36 m
(butas-30 = 1, jo kadrai nepakito), taikinys – gabaritų centras, paraštė nemažėja kartu su butu. Lapai vis dar dedami
vienkartiniu PIL skriptu.

**Baldo matmenys ir atstumai iki sienų (nuo 2026-12-08).** Pažymėjus baldą 5 žingsnyje, plane rodomos oranžinės matmenų linijos
nuo kiekvieno jo krašto iki artimiausios sienos (ir tempiant, ir stumiant rodyklėmis), o ant baldo – jo dydis (pvz. „1,20 m × 80 cm“).
Baldo juostoje: plotis × gylis (× aukštis, jei baldas turi `h`) ir keturi laukai „iki sienų ← → ↑ ↓“ centimetrais – įrašius skaičių
baldas pastumiamas tiksliai tiek nuo tos sienos. Kodas: `app.js` (`gapsOf`, `showDims`), `planas2d.js` (`setDims`).
Ribos: atstumas matuojamas tik iki sienų ir langų (ne iki kitų baldų ar durų angų); taškiniams baldams (kėdė, augalas) dydis
imamas iš jų gabarito ir nekeičiamas; virtuvės linijai (`kitchen`) matmenys nerodomi. Idėja – iš planasgyvai.lt demo
(ten dar yra prekių katalogas su kodais ir kainomis, variantai ir laisvo ploto skaičius – mes to neturime).

**Prekių katalogas (nuo 2026-12-08).** `irankiai/redaktorius/katalogas-prekes.json` – 27 IKEA prekės su tikrais išoriniais
matmenimis (m), prekės kodu, kaina EUR ir nuoroda; surinkta iš ikea.com/lt (Alexandria tiekėjas `ikea-com`: `products/search`
su `country: "lt"`, tikslūs plotis/gylis/aukštis – `products/product` pagal prekės URL). Lauke `tikrinta` – duomenų data.
Sąraše „＋ Baldas…“ tai grupė „IKEA prekės (tikrinta …)“. Prekė į planą dedama kaip įprastas tipas (`bed`, `sofa`, `wardrobe`,
`dining_table`, `console`, `chair`) su papildomu lauku `preke {brand, name, desc, article, price, url, w, d, h, tikrinta}` –
todėl Blender ją braižo kaip paprastą tūrį, ne kaip tikrą IKEA modelį. Pažymėjus tokį baldą juostoje rodomas kodas, kaina ir
nuoroda; pakeitus dydį – įspėjimas „matmenys pakeisti“. Mygtukas „Pirkiniai (n)“ (5 žingsnis) – sąrašas pagal kodą su kiekiu,
suma, nuorodomis, „Kopijuoti sąrašą“ ir išlyga (kainos keičiasi; nesame susiję su IKEA).
Ribos: lovos, sofos ir stalo aukštis 3D nekinta (tipas jo neturi); kėdė – taškinis baldas, jos gabaritas plane standartinis;
spinta (`wardrobe`) nuo šiol turi `h` (numatyta 2,4 m Blender / 2,2 m naršyklėje). Kainas atnaujinti – iš naujo surinkti
duomenis ir pakeisti `tikrinta`. IKEA nuotraukų ir 3D modelių nenaudojame; svetimo katalogo (planasgyvai.lt) nekopijuojame.

**Klipo papildymai (2026-12-09).** `montazas.py` 5-as argumentas – `plan.json`: `film.tekstai = [[nuo s, iki s, "tekstas"]]`
uždedami kadro apačioje (kopijos aplanke `<kadrai>/su_tekstu/`, originalai nekeičiami). `scena3d.py`: stumdomų durų varčia
klipe atstumta 90 % (`sliding[].atvira`, 3D kadruose 60 %) – kitaip kamera eina kiaurai stiklą; einama pro laisvą angos pusę.
`plan_film.png` pavyzdinis projektui daro `darbiniai/klipas.py` (3× padidinimas, kontrastas, RGBA).

**Durų tipas ir plotis (nuo 2026-12-12).** 3 žingsnyje pažymėjus stumdomas duris (`sliding`) rodomas jų plotis ir mygtukas
**„→ varstomos“**: atkarpa pakeičiama anga (`openings`, `kind: "door"`, su `leaf`) per gretimų sienų storį, plotis – ne daugiau kaip
0,9 m, vyriai ties pirmuoju galu, varstoma į +y / +x pusę; likusi angos dalis užpildoma – gretima siena pailginama, o jei jos
nėra, pridedamas sienos gabalas. Varstomoms vidaus durims yra **„→ stumdomos“** (plotis lieka, įėjimo durims mygtuko nėra).
Stumdomų durų plotį galima įrašyti laukelyje – pirmasis galas lieka vietoje, siena už kito galo seka kartu. Indeksas išlieka.
Funkcijos: `slidingToDoor`, `doorToSliding`, `setSlidingWidth` (`plano-veiksmai.js`). Ribos: tempiant stumdomų durų galus pele
siena neseka (tik per laukelį); įstrižoms atkarpoms neskirta. Išbandyta su vienomis durimis (D3, 1,58 m → varstomos 0,8 m),
2D ir Blender vaizdai patikrinti bandomojoje kopijoje.

**2D lapo antraštė (nuo 2026-12-12).** `planas2d.py`: kai `klausimai` tuščias, lapas vadinamas „2D planas – …“ (be „tvirtinimui“),
o skyrius KLAUSIMAI nerašomas.

**three.js – vietinė kopija (nuo 2026-12-12).** `irankiai/redaktorius/vendor/three/` (0.162, MIT): `three.module.js`, `addons/loaders/GLTFLoader.js`,
`addons/utils/BufferGeometryUtils.js`. `index.html` importmap rodo į šiuos failus – redaktoriaus 3D langas veikia be interneto.
Keičiant versiją reikia atsisiųsti visus tris failus iš tos pačios versijos.

**Bendrinama kopija (nuo 2026-12-12).** `dalinimui/buto-planai/` – tai, kas keliama į GitHub. Atnaujinimas: `python3 dalinimui/atnaujinti.py`
(kopijuoja `irankiai/` ir šešis wiki puslapius su pakeitimų taisyklėmis, tikrina asmeninius duomenis, perkuria PDF); `--tik-tikrinti` – tik patikra.
`aplinka.md`, `index.md`, `log.md`, `CLAUDE.md`, `README.md`, `DIEGIMAS.md` kopijoje yra savi ir taisomi ranka. `irankiai/patikra.py` – ar kompiuteryje yra viskas, ko reikia.

## Keli aukštai (2D lapas – nuo 2026-12-12, 3D ir redaktorius – nuo 2026-12-13)

Pirmas projektas – `projektai/namas-1` (rūsys, 1 ir 2 aukštas). Būklė 2026-12-12:
- **Nemoka:** `planas2d.py`, `scena3d.py`, redaktorius ir `serveris.py` skaito vieną `duomenys/plan.json` + `walls.json` = vieną aukštą.
  Nėra laiptų (nei 2D ženklo, nei 3D tūrio, nei angos perdangoje), perdangų, aukšto atžymos (`scena3d.py` – vienas `height`, grindys ties z = 0),
  stogo, fasadų, sklypo, rūsio grunto ir šviesduobių.
- **Blueprint skill'e** laiptų ir kelių aukštų pavyzdžio nėra. Perimti galima tik principą: vila (`houses/villa/build.py`) – stogo plokštė
  ir viršutinis tūris ant jos (`slab`), kiemo namas – stogas iš juostų (`roof_strip`). Laiptus reikės rašyti patiems.
- **Sutarta su vartotoju:** vienas projektas, kiekvienam aukštui savo planas tuo pačiu formatu; pirma 2D lapas kiekvienam aukštui,
  po tvirtinimo – 3D, kur aukštai rodomi išskleisti greta ir sudėti vienas ant kito (su laiptais ir perdangomis, be stogo).
  Indeksai su aukšto raide: R (rūsys), A (1 aukštas), B (2 aukštas) – RK1, AD2, BL3; redaktorius tokius priima (1–8 raidės ar skaitmenys).
- **Ką reikės pridėti:** aukštų sąrašą projekte (pavadinimas, raidė, grindų atžyma, aukštis), aukšto parinkimą `planas2d.py` ir redaktoriuje,
  laiptų elementą (2D ženklas su kilimo rodykle + 3D pakopos + anga perdangoje), `scena3d.py` – statyti kelis planus su z poslinkiu
  ir perdangomis, kadrus „išskleista“ ir „sudėta“. Esami vieno aukšto projektai turi veikti nepakeisti.

**Kas padaryta 2026-12-12 (2D).** Kelių aukštų projekte kiekvienas aukštas guli `duomenys/aukstai/<id>/plan.json` + `walls.json`
(+ `versijos/`), o `duomenys/aukstai.json` – sąrašas (id, raidė, pavadinimas, grindų atžyma `z`, aukštis). Formatas tas pats kaip buto,
plius `plan.aukstas`, `plan.stairs` ir `plan.slopes`; visi aukštai toje pačioje koordinačių sistemoje.
```bash
python3 irankiai/planas2d.py $P v1 --aukstas rusys      # → 02-2d/planas-2d-rusys-v1.png
```
- `stairs`: `{id, x0, y0, x1, y1, axis: "x"|"y", up: "+x"|"-x"|"+y"|"-y", steps, pavadinimas, jungia, tikra}` – lape violetinis
  stačiakampis su pakopomis ir rodykle kilimo kryptimi, legendoje skyrius LAIPTAI (S). Posūkio pakopos nebraižomos.
- `slopes`: `[{y, h}]` – nuožulnių lubų ribos (punktyras per visą aukštą su užrašu h); kol kas tik horizontalios linijos.
- `walls.json` → `lapo_didinimas` (numatyta 3): kai pabrėžis jau 150 tšk./m, rašyk 1.
- Naujos `funkcija` reikšmės: `garazas`, `technine`, `laiptine`, `pirtis`. Lauko laiptai įtraukiami į lapo apkarpymą.
- Pabrėžis kiekvienam aukštui ištiesinamas pagal keturis išorinio kontūro kampus (`cv2.getPerspectiveTransform`) projekto
  skripte `projektai/namas-1/darbiniai/sudaryti_plana.py` – taip nuotraukos posvyris ir skirtingi masteliai nebetrukdo.
- Vieno aukšto projektai nepakito (pavyzdinis lapas sugeneruotas iš naujo – toks pat dydis).
Dar nėra: redaktorius ir `serveris.py` aukštų nemato (projektas be `duomenys/plan.json` sąraše nerodomas); `scena3d.py` – nei aukštų,
nei laiptų, nei perdangų; bendro lapo su visais aukštais nėra. PDF puslapiai verčiami paveikslėliais per PDFKit (swift), žr. klaidos.md.

**Redaktorius ir atsisiuntimas (nuo 2026-12-13).** `serveris.py` namo aukštus rodo kaip atskirus įrašus `namas@aukštas`
(sąraše „namas-1 · aukstas-1“; adresas `?p=namas-1@aukstas-1`), skaito ir saugo `duomenys/aukstai/<id>/plan.json` (versijos – to aukšto
`versijos/`). Viršuje – meniu „⬇ Atsisiųsti…“: naujausi to aukšto ir viso namo lapai (2D planas, 3D aukštas iš 4 pusių, 3D iš viršaus greta 2D,
vienas kadras iš viršaus, visas namas, aukštai greta); butui – 2D lapas ir abu 3D lapai. Lapus sudaro `planas2d.py`, `namas3d.py` ir
`namo_lapai.py` – redaktorius tik atiduoda paruoštus failus (`/failai/...?atsisiusti=1`).
Redaktorius rodo laiptus (2D – kontūras, pakopos, rodyklė, indeksas; 3D – pakopos pagal `trimatis.json` atžymas, serveris jas
atiduoda lauke `trimatis` jau perskaičiuotas nuo to aukšto grindų, kartu su aikštelėmis ir angomis perdangoje) ir nuožulnias lubas
(2D – punktyras su „h=…“; 3D – sienų viršus nupjaunamas pagal `plan.slopes`). Laiptai ir šlaitai redaktoriuje tik rodomi, netaisomi.
Apžiūros duobė (baldas `pit`, gylis `depth`, numatyta 1,2 m) – ir redaktoriuje, ir `namas3d.py` daroma į gylį: grindyse išpjaunama anga,
žemiau – sienelės ir dugnas (Blender'yje anga išpjaunama ir šešėlių plokštumoje, kitaip ji uždengtų duobę).
Trūksta: 3D lange – tik vienas aukštas; „Atsekti“ ir „Ištiesinti“ namo aukštui neveikia;
redaktoriuje išsaugojus aukštą, 2D lapą ir Blender kadrus reikia sugeneruoti iš naujo (ir tai jau nauja, nepatvirtinta versija).

**3D keliems aukštams (nuo 2026-12-13): `namas3d.py` + `namo_lapai.py`.**
```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P irankiai/namas3d.py -- $P --samples 64 --res 2000x1380   # 23 kadrai, ~5 min
python3 irankiai/namo_lapai.py $P v1     # → 03-3d/3d-sudeta-v1.png, 3d-isskleista-v1.png, 3d-virsus-ir-planas-<id>-v1.png
```
- `namas3d.py` kiekvieną aukštą stato tuo pačiu `scena3d.py` (vykdo jo kodą su `BUTO_DUOMENYS=<aukšto aplankas>` ir `BUTO_NAMAS=1`:
  scena nevaloma, lubų nėra, kadrai nerenderinami), tada aukšto objektus pririša prie tuščio objekto `aukstas_<id>` ir pakelia į atžymą `z`.
  Aukšto planas prieš tai papildomas laikinoje kopijoje (patvirtinti duomenys nekeičiami): bendras `centre`, aukštis iki kitos perdangos,
  palangės, grindų dangos pagal patalpos `funkcija`, kėdžių ir baldų be `face` kryptys, `console` nuo 0,88 m → `cabinet`.
- Kadrai: `aukstas_<id>_1_pv…4_sv` (vienas aukštas iš 4 pusių → lapas `3d-aukstas-<id>-vN.png`), `sudeta_1_pv…4_sv` (aukštai vienas ant kito), `isskleista_1_pv…4_sv` (aukštai greta viename lygyje, išrikiuoti skersai
  žiūrėjimo krypties – kairėje žemiausias), `virsus_<id>` (vienas aukštas iš viršaus, kiti paslėpti). Kamera pati atsitraukia tiek,
  kad tilptų visi rodomi objektai (`fit_camera`). Be kadrų sąrašo renderina visus; `--blend` išsaugo `03-3d/namas.blend`.
- Projekto `duomenys/trimatis.json` – viskas, ko plane nėra, bet 3D reikia: `perdanga` (storis), `palanges` (aukštui `sill`, `head`),
  `duru_apacia` (durys žemiau grindų – pusaukščio aikštelė), `angos_perdangoje`, `laiptai` (kiekvienam S indeksui aukštas, `z0`, `z1`,
  medžiaga; `null` – tie patys laiptai jau nubraižyti kito aukšto plane), `aiksteles`, `terasos` (su turėklais), `baldu_medziagos`, `grindys`.
  Laiptai be įrašo praleidžiami su įspėjimu „DĖMESIO“.
- Nuožulnios lubos: `plan.slopes` imamos poromis (dvi linijos = vienas šlaitas), viskas virš šlaito plokštumos nupjaunama.
  Sulietų sienų (`extrude_rects`) nei `bisect`, nei Boolean tvarkingai nepjauna, todėl tokio aukšto sienos perstatomos po vieną dėžę.
- `scena3d.py` pakeitimai (butams nieko nekeičia): `balcony` ir `kitchen` nebeprivalomi; angos `z0` ir `head`, numatyta palangė `plan.sill`;
  lauko durys `axis: "y"` piešiamos teisinga kryptimi; nauji baldų tipai `hob`, `sink`, `toilet_box`, `bath`, `pit`, `boiler`, `stove`,
  `cabinet` (dėžė su `h` ir `material`); medžiagos `concrete`, `tile`, `sauna`; spinta nebeaukštesnė už patalpą.
- Nėra: stogo, fasadų apdailos, grunto, laiptų posūkio pakopų ir turėklų, terasos atramų; klipui (`filmas.py`) keli aukštai nepritaikyti.

**Durų varčios 2D lape (nuo 2026-12-13).** Jei `plan.json` turi `"rodyti_varstyma": true`, `planas2d.py` kiekvienoms durims su `leaf`
braižo atvertą varčią ir lanką (oranžine). Seni projektai šio rakto neturi – jų lapai nesikeičia. `leaf` = `{hinge, to}`: vyris ties
sienos paviršiumi toje pusėje, į kurią varstoma; `to` – varčios galas, atvėrus 90°.
