# Klaidos ir sprendimai

Formatas: kas nutiko → kodėl → ką daryti. Naujas viršuje.

## Proceso klaidos

**Iš plano iškart padarytas 3D su spėta virtuve ir baldais** (2026-12-05, butas-30)
Kadastriniame plane nėra virtuvės, kambarių paskirties, baldų – viskas buvo parinkta be vartotojo. → Dabar privalomas
2 etapas: 2D su indeksais ir klausimais, tvirtinimas prieš 3D. Žr. [procesas.md](procesas.md).

**Praleistas santechnikos ženklas plane** (2026-12-05, butas-30)
30-4 patalpoje prie sienos buvo mažas kriauklės ženklas – jo nepastebėjau ir pasiūliau vaikų kambarį. Vartotojas pataisė: tai
vonios kambarys. → Nuskaitant planą kiekvieną patalpą peržiūrėti padidintą ir ieškoti mažų ženklų prie sienų; radus neaiškų
ženklą – klausti, ne ignoruoti.

**2D klausimai pateikti tik sąrašu lape** (2026-12-05) → Klausti mygtukais su rekomendacijomis, planas atidarytas dešinėje.

**Klipas pradėtas neklausus formato** (2026-12-05) → Prieš 4 etapą klausti: Facebook / TikTok / YouTube.

## Skill'o (Blueprint) klaidos

- `build.py`, `kit/bkit.py`: GPU įrašytas `OPTIX` – Mac'e neveikia. → `METAL` + `OPENIMAGEDENOISE` (`irankiai/scena3d.py`).
- `fetch_assets.py` perrašo `assets.json` ir ištrina kitų namų įrašus. → Prieš paleidžiant – kopija, po to – sujungti.
- `decorative_book_set_01` neturi glTF – neatsisiunčia. Scena veikia ir be jo.
- Buto pavyzdys be `plan.png` (autorius jo nepridėjo): stiliai renderinasi, klipui reikia savo plano per `BLUEPRINT_PLAN`.
- `extract_walls.py` pritaikytas vienam lapui (mastelio liniuotė, 86 px/m, pilkas užpildas). → Nenaudojame, sienos ranka.
- `build.py` pilnas pavyzdinio buto koordinačių (užuolaidos, paveikslas, šviestuvai, kameros). → `scena3d.py` viską ima iš `plan.json`.
- `film.py` posūkis kelio gale visada prieš laikrodžio rodyklę – gali apsukti 346°. → Pataisyta: trumpiausiu keliu.

## Mūsų klaidos

- **Peržiūros serveris nepasileido per `preview_start`** („Operation not permitted“). Naršyklės skydelio paleistas procesas
  neturi teisės skaityti `Documents`. → Serverį leisti per Bash fone (`python3 irankiai/serveris.py`), o skydelyje atidaryti
  `http://localhost:8123/`. `.claude/launch.json` nenaudojame.

- **Juodas fonas už plano lapo klipe.** Paryškintas planas išsaugotas be alfa kanalo; už paveikslėlio ribų tekstūra grąžina
  juodą. → Saugoti RGBA su alfa 255.
- **`montazas.py` nesukūrė mp4.** ffmpeg `concat` sąraše buvo santykiniai keliai. → Naudoti absoliučius (pataisyta).
- **Interjero kamera atsirėmė į koloną / durų varčią.** Kamera per arti kolonos; varčia atverta skersai įėjimo. →
  Kontrolinius kadrus žiūrėti prieš aukštą raišką; varčias atverti palei sieną.
- **Vaizdas iš viršaus nukirptas.** Ortografinės kameros `ortho_scale` taikomas ilgesnei kadro kraštinei. → `top` renderinamas
  900×1100 su savo masteliu.
- **`t0` perrašytas cikle** `scena3d.py` (rodė „built in 1796473231 s"). → Kintamieji pervadinti.
- **PDF nesiskaito** – nėra `poppler`. → Puslapius renderinti per PDFKit (swift) arba `sips` (tik 1 puslapis).

## Ištiesinta nuotrauka lieka suspausta viena kryptimi

`atsekimas.istiesinti` sutvarko pasvirusias linijas, bet ne proporcijas: kampu fotografuoto lapo vertikalus ir horizontalus
mastelis skiriasi (pavyzdinis: 45,4 ir 41,1 px/m, ~10 %). Vienas mastelis iš dviejų taškų tada meluoja kita kryptimi.
Apėjimas: patikrinti du užrašytus matmenis (horizontalų ir vertikalų) ir ištempti paveikslėlį (`cv2.resize`), kaip
`projektai/pavyzdinis/darbiniai/sudaryti_plana.py`. Redaktoriuje to dar nėra.

## Jei brėžinyje užrašyti matmenys – planą daryk iš jų

Mažos raiškos nuotraukai (pavyzdinis 480 × 640) automatinis atsekimas duoda tik juodraštį. Kai plane yra matmenys ir
plotai, patikimiau sienas surašyti iš skaičių ir pasitikrinti plotu (4,83 × 2,70 − 0,60 × 1,13 = 12,36 m² sutapo tiksliai),
o pikselius naudoti tik tam, ko skaičiai nesako (langų vietos, sienų storiai).

## Sulietų sienų negalima pjauti (2026-12-13)
`scena3d.py` sienos (`extrude_rects`) – persidengiančių stačiakampių tūris, ne švarus kūnas. Boolean su didele dėže grąžino 80 m gabarito
šiukšlę (kamera atsitraukė 285 m – tuščias kadras), `bisect` + užpildymas uždengė kambarius. Sprendimas `namas3d.py`: šlaituoto aukšto
sienas perstatyti po vieną dėžę ir pjauti `bisect` (iškiliam kūnui veikia). Tuščias pilkas kadras → pirmiausia tikrink `--debug` eilutę „FIT“.
