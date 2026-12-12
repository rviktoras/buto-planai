# Procesas

Tvarka nustatyta 2026-12-05 derindamas įrankį su butu-30. Kiekvienas etapas turi būti patvirtintas prieš kitą.
Šis puslapis – kontrolinis sąrašas: naujam butui eik per jį iš eilės.

## Bendros taisyklės visiems etapams

- Klausimai užduodami **mygtukais** (`AskUserQuestion`): 2–4 variantai, pirmas – rekomendacija su pagrindimu, iki 4 klausimų
  vienu kartu. Klausimas turi būti suprantamas vienas pats: indeksai, matmenys, kas plane matyti.
- Rezultatas atidaromas **dešinėje** (`show_pane` → failas); video ir kadrų lapai siunčiami `SendUserFile`.
- Atsakymą savo žodžiais skaityk atidžiai: jis gali paneigti tavo prielaidą (butas-30: „K4 yra vonios kambarys, ten yra
  kriauklė" – buvau pasiūlęs vaikų kambarį).
- Po kiekvieno rato: atnaujink `duomenys/planas.py`, sugeneruok **naują versiją** (senų neperrašyk), parodyk, klausk likusių.
- Kas patvirtinta – tą pačią minutę į `projektas.md` (būsenos lentelė + „Patvirtinti sprendimai").
- Prieš rodydamas rezultatą peržiūrėk jį pats ir atsakyme išvardyk silpnas vietas bei prielaidas.

## 1 etapas – planas

1. Sukurk `projektai/<pavadinimas>/` su poaplankiais (komanda – [irankiai.md](irankiai.md)).
2. Originalą išsaugok `01-planas/plan.png` nepakeistą.
3. Sukurk `projektas.md`: šaltinis, data, būsenos lentelė (4 etapai).
4. Duomenis pildyk tiesiai į `duomenys/plan.json` ir `walls.json` (pavyzdys – `projektai/pavyzdinis/duomenys/`).

**Per redaktorių (nuo 2026-12-07).** Vartotojas gali pats spausti „＋ Naujas“ (`http://localhost:8123/`), įkelti brėžinį ir
dviem taškais nustatyti mastelį – 1–3 žingsniai tada jau padaryti, `planas.py` nekuriamas. Prieš tęsdamas perskaityk
`duomenys/walls.json` (`px_per_m`, `mastelis_tikras`) ir `plan.json`. Jei `mastelis_tikras: false` – mastelį nustatyk pats
arba paklausk žinomo matmens.

## 2 etapas – 2D su indeksais

Tikslas: vartotojas mato, ką supratai iš plano, ir pataiso prieš 3D.

1. Nuskaityk mastelį, sienas, angas ([plano-nuskaitymas.md](plano-nuskaitymas.md)).
2. **Kiekvieną patalpą peržiūrėk padidintą** ir ieškok smulkių ženklų prie sienų (kriauklė, klozetas, vonia, trapas, šachta).
   Santechnikos ženklas lemia patalpos tipą. Neaiškus ženklas → klausimas.
3. Pasiūlyk patalpų paskirtį, zonas atviroje erdvėje, baldus su dydžiais. Tikra laikyk tik tai, ką rodo pats planas.
4. Sužymėk indeksais ([zymejimas.md](zymejimas.md)), sugeneruok `02-2d/planas-2d-v1.png`, atidaryk dešinėje.
5. Klausk mygtukais tokia tvarka:
   1. virtuvės vieta;
   2. patalpų paskirtis (visi kambariai vienu klausimu, su plotais ir langais);
   3. durų tipai – kurios stumdomos, ar yra angų be durų;
   4. išėjimai į terasą / balkoną (keli pasirinkimai);
   5. neaiškūs plano ženklai (langelis su kryželiu, plona linija ir pan.);
   6. vonios kambarių įranga, jei jos plane nėra (keli pasirinkimai).
6. Perbraižyk (v2) ir antru ratu klausk:
   1. virtuvės išdėstymas – patikrink, ar pasirinktoje sienoje nėra durų ar langų, ir pasakyk, kiek metrų telpa;
   2. durų varstymo pusės (rekomendacija: į kambarius – į vidų; WC, vonių, sandėliukų – į išorę);
   3. baldų vietos: „tinka, tvirtinu" / „parašysiu pataisymus indeksais" / „baldai nesvarbūs".
7. Patvirtinus – galutinė versija **be „?"** (`"tikra": True` viskam), `klausimai` tuščias, `patvirtinta` sąrašas duomenyse.

**Redaktorius (nuo 2026-12-07).** Patalpų ir zonų pavadinimus, paskirtį, plotą ir indeksą vartotojas gali keisti pats naršyklėje
(`python3 irankiai/serveris.py`, `http://localhost:8123/`): spusteli patalpą arba zonos užrašą, įrašo, spaudžia „Išsaugoti".
Nepavadinta patalpa („?") plane raudona, apačioje rodomas likusių skaičius. Kiekvienas išsaugojimas – nauja versija
`duomenys/versijos/plan-vN.json`. Prieš tęsdamas perskaityk `plan.json` iš naujo – vartotojas galėjo jį pakeisti.
Klausimai mygtukais lieka viskam, ko redaktorius dar nemoka (durys, baldai, virtuvė).

**Kelias redaktoriuje.** Vartotojas mato 7 žingsnių juostą (Brėžinys → Mastelis → Sienos ir patalpos → Pavadinimai → Baldai →
3D vaizdas → Išsaugoti). 3 žingsnyje jis prašo „atsek <projektas>“ – tai ženklas pradėti atsekimą žemiau. Jo išsaugoti spalvoti
kadrai guli `03-3d/vaizdas-*.png`; tai peržiūros iliustracijos, 3 etapo patvirtinimui vis tiek reikia 4 pusių ir vaizdo iš viršaus.

**Automatinis atsekimas pirma.** Vartotojas 3 žingsnyje spaudžia „Atsekti automatiškai“ (arba paleisk pats). Tavo darbas po to –
ne braižyti nuo nulio, o sutvarkyti spėjimą: pašalinti ne šio buto patalpas ir sienas, pridėti nerastas patalpas, pakeisti
fasado „laiptelius“ į `facade`, įrašyti `outline`, `balcony`, pavadinimus iš brėžinio užrašų (plotus tikrink pagal užrašus),
o ko brėžinys nerodo – klausti. Peržiūrėk `darbiniai/atsekimas_dbg.png`.

**Atsekimas į redaktorių (nuo 2026-12-07).** Kai projektas sukurtas per „＋ Naujas“, atsekimo rezultatą rašyk tiesiai į JSON
(metrais: pikseliai / `px_per_m`; x į dešinę, y žemyn), ne į `planas.py`:
1. `walls.json`: `walls` (ašims lygiagretūs stačiakampiai `x0,y0,x1,y1`), `outline` (buto kontūras), `floor`.
2. `plan.json`: `rooms` (`id` K<n>, `poly`, `plotas`, `label`), `openings` (durys D<n> su `leaf`, langai L<n>), `piers`, `columns`,
   `facade`, `sliding`, `balcony`, `kitchen`, `furniture` – struktūrą žiūrėk `projektai/pavyzdinis/duomenys/plan.json`.
3. Visa, ko brėžinys nerodo: `pavadinimas: "?"`, `tikra: false`, ir įrašas `klausimai` sąraše. Nespėliok.
4. Rašyk kaip naują versiją (`versijos/plan-vN.json`, `walls-vN.json` + pagrindiniai failai), ne ant viršaus; redaktoriaus
   išsaugotų vartotojo pakeitimų neprarask – pirma perskaityk naujausią versiją.
5. Atidaryk redaktorių dešinėje (`?p=<pavadinimas>`), patikrink su brėžiniu po apačia, įvardyk silpnas vietas ir klausk mygtukais
   kaip įprasta. Vartotojas smulkmenas (sienos kraštą, durų plotį, patalpos kampą, pavadinimą) gali pataisyti pats.

**Vartai:** vartotojas aiškiai pasako, kad 2D tinka. Į `projektas.md` – patvirtinta versija ir visi sprendimai.

## 3 etapas – 3D iš 4 pusių

1. Patikrink, ar `scena3d.py` moka viską, kas patvirtinta (virtuvė prie reikiamos sienos, stumdomos durys, varčių pusės,
   grindų danga vonioje). Ko nemoka – papildyk įrankį ir įrašyk į [irankiai.md](irankiai.md).
2. Durų varčias (`openings[].leaf`) perrašyk pagal patvirtintas varstymo puses.
3. Renderink `top`, `puse_1_pv`, `puse_2_pr`, `puse_3_sr`, `puse_4_sv` (1280×960, 48 semplai).
4. Sudėk du lapus: `03-3d/3d-4-puses-vN.png` ir `03-3d/3d-virsus-ir-planas-vN.png` (2D lapas greta vaizdo iš viršaus).
5. Sutikrink pats: sienos, durys, baldai ten, kur 2D lape. Tik tada atidaryk dešinėje.
6. Interjero kadrai iš akių aukščio – tik jei vartotojas paprašo.

**Kelių aukštų namas:** vietoj 3–4 žingsnių – `namas3d.py` ir `namo_lapai.py` (žr. [irankiai.md](irankiai.md)): lapas „sudėta“
(4 pusės), lapas „greta“ (4 pusės) ir kiekvienam aukštui vaizdas iš viršaus greta jo 2D lapo. Prieš tai surašyk `duomenys/trimatis.json`
ir vartotojui įvardyk, kas jame – prielaidos (palangių aukščiai, laiptų atžymos, aikštelės lygis).

**Vartai:** vartotojas patvirtina 3D.

## 4 etapas – vaizdo klipas

Detalės ir kameros kelio taisyklės – [video.md](video.md).

1. **Scenarijus.** Tekstu pasiūlyk 2–3 variantus su laiko juosta (A – statyba ir ėjimas, B – kambarių turas nuo įėjimo,
   C – tik iš viršaus) ir rekomendaciją. Nerenderink, kol nepasirinkta.
2. **Mygtukais:** formatas (9:16 / 16:9 / 4:5 / 1:1), tekstas ekrane, garsas, trukmė su maršruto aprašu.
3. Scenarijų įrašyk į `planas.py` → `plan["film"]` ir į `projektas.md`.
4. **Kontroliniai kadrai** (`--stills`, 14–22 laiko taškai, 640×360 arba 360×640). Sudėk į lapą ir peržiūrėk pats: ar kamera
   nežiūri į sieną, spintą, atvertą varčią; ar kambariai ne tamsūs. Taisyk kelią, kol kadrai geri.
5. **Žemos rezoliucijos peržiūra** (trečdalis raiškos, 8 semplai, `--step 2`), fone. Sumontuok mp4 ir kadrų lapą, išsiųsk
   abu su laiko lentele ir silpnų vietų sąrašu.
6. **Pataisymai mygtukais** (keli pasirinkimai): tempas atkarpose, įėjimai į kambarius, šviesa, aplinka už langų; atskirai –
   pabaiga ir pradžios trukmė. Tada nauja peržiūros versija (v2, v3…).
7. **Vartai:** vartotojas patvirtina peržiūrą.
8. **Galutinis renderis** pilna raiška, 64 semplai, visi kadrai, fone. Pirma išrenderink kelis kadrus ir pasakyk tikslesnę
   trukmę. Renderis tęsiamas nuo nutrūkimo vietos.

## Sesijos pabaigoje

- `projektas.md` atitinka tikrą būseną (kas patvirtinta, kurios versijos, kas liko).
- Wiki: naujos klaidos → [klaidos.md](klaidos.md), įrankio pakeitimai → [irankiai.md](irankiai.md), įrašai → [log.md](log.md).
- Jei pasikeitė pati tvarka – šis puslapis ir `CLAUDE.md`.

## Jei vartotojas pateikia patalpų nuotraukas (nuo 2026-12-13, namas-1)

- Išpakuok į `01-planas/nuotraukos/`, sudėk į peržiūros lapus (po 12) ir peržiūrėk visas; `projektas.md` užrašyk, kuri nuotrauka kurią patalpą rodo.
- Kuri patalpa nuotraukoje – nustatyk iš durų, langų ir lubų šlaito padėties, ne iš spėjimo; ko negali nustatyti – klausk.
- Baldai iš nuotraukų – vis tiek pasiūlymai („?“, žali), vietos apytikslės; tvirtina vartotojas.
- Nuotrauka gali paneigti tai, kas jau patvirtinta iš plano (namas-1: BB3 pasirodė bidė, virtuvė perstatyta, rasta byloje nesanti pastogė) –
  pataisyk ir aiškiai pasakyk, kas pasikeitė. Dokumentų nuotraukų su asmens duomenimis nenaudok.
