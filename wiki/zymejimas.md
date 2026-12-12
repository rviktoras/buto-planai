# Žymėjimas indeksais

Indeksai skirti tam, kad pataisymą būtų galima pasakyti viena eilute: „B7 perkelk prie L6", „D4 – stumdomos", „K4 – kabinetas".

| Raidė | Kas | Pavyzdys | Pastabos |
|---|---|---|---|
| K | patalpa | K3 | Numeris = plano patalpos numeris, jei planas juos turi (30-3 → K3) |
| K1a, K1b… | zona atviroje patalpoje | K1c Virtuvė | Kai viena patalpa turi kelias paskirtis |
| T | terasa / balkonas | T1 | |
| D | durys | D4 | D1 visada įėjimas. Legendoje: plotis, tipas, į kurią patalpą |
| L | langas / vitrina | L2 | Legendoje: ilgis, pasaulio šalis (jei žinoma), patalpa |
| B | baldas ar įrenginys | B7 | Tik stambūs: lovos, sofa, stalai, spintos, virtuvė, santechnika |

## Taisyklės

- **„?" po pavadinimo** – pasiūlymas, dar nepatvirtintas. Be „?" – nuskaityta iš plano arba patvirtinta vartotojo.
  Patvirtintame lape „?" nelieka; kas ir kada patvirtinta – `plan.json` → `patvirtinta` ir `projektas.md`.
- Baldai: žali – pasiūlyti, pilki – nubraižyti plane arba patvirtinti.
- Stumdomos durys (plona linija plane, ne anga sienoje) – atskiras sąrašas `sliding`, indeksas tęsia D numeraciją (D9).
- Durų legendoje: plotis, tipas ir varstymo pusė („varstomos į kambarį").
- Lovos galvūgalis – storesnė juosta tame gale.
- Kėdės, naktinės spintelės, augalai, kilimai, šviestuvai – braižomi, bet be indeksų.
- Patvirtinus 2D, indeksai nebekeičiami: 3D ir video aptariami tais pačiais numeriais. Naujas baldas gauna kitą laisvą numerį.
- Lape – likusių klausimų sąrašas, bet pagrindinis klausimų kelias yra mygtukai pokalbyje ([procesas.md](procesas.md)).

## Spalvos (irankiai/planas2d.py)

svetainė – geltona, virtuvė – oranžinė, miegamasis – mėlyna, vaikų kambarys – žalia, sanmazgas – žydra,
sandėlis – pilka, koridorius – smėlio, kabinetas – violetinė, terasa – ruda. Durys oranžinės, langai mėlyni.

## Keli aukštai ir laiptai (nuo 2026-12-12)

- Kelių aukštų name prieš indeksą rašoma aukšto raidė: R – rūsys, A – 1 aukštas, B – 2 aukštas (RK1, AD2, BL3, AB4).
  Jei byloje patalpos sunumeruotos, K numeris imamas iš bylos (1-8 → BK8), kad lapą būtų lengva lyginti su originalu.
- **S – laiptai** (RS1, AS1, BS1): violetinis stačiakampis su pakopomis; rodyklė rodo kilimo kryptį, taškas – apačią.
  Tie patys laiptai kiekviename aukšte, kuriame matomi, turi to aukšto indeksą; legendoje parašyta, ką jungia.
- Nuožulnių lubų ribos mansardoje – pilkas punktyras su užrašu „h=…“.
