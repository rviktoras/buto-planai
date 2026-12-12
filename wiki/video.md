# Vaizdo klipas

## Formatas – visada paklausk prieš renderinant

| Kur | Santykis | Raiška | Pastabos |
|---|---|---|---|
| TikTok, Facebook / Instagram Reels, YouTube Shorts | 9:16 | 1080×1920 | Vertikalus. Išbandyta |
| YouTube (įprastas) | 16:9 | 1920×1080 | Horizontalus. Išbandyta peržiūra 640×360 (butas-30) |
| Facebook srautas | 4:5 arba 1:1 | 1080×1350 / 1080×1080 | Dar neišbandyta |

Vienas renderis = vienas formatas. Jei reikia kelių – kiekvienam atskiras renderis; iškarpyti iš vieno negalima be kadravimo nuostolių.

## Scenarijus – sutariamas pirmas

Pasiūlyk 2–3 variantus (A – statyba ir ėjimas, B – kambarių turas nuo įėjimo, C – tik iš viršaus), tada mygtukais paklausk
formato, teksto, garso ir trukmės. Sutartą scenarijų įrašyk į `planas.py` → `plan["film"]` ir į `projektas.md`.

Kameros kelio taisyklės (iš buto-30): laikytis ≥ 0,6 m nuo spintų ir sienų; tikrinti, ar nusileidimo taške neužstoja atverta
durų varčia; žvilgsnio į kambarį taškas turi būti tiesiai už durų angos, kitaip kamera žiūri į sieną.

Po peržiūros v1 pataisymų klausk mygtukais (keli pasirinkimai): tempas atkarpose, įėjimai į kambarius, šviesa, aplinka už
langų, pabaiga, pradžios trukmė. Butas-30: tušti koridoriai – greitai, kambariuose – lėtai; tamsius kambarius gelbsti lubų
šviestuvai (`downlights`) ir `exposure` 1,5.

## Eiga

1. Kontroliniai kadrai: `--stills` 14–22 laiko taškų (bent po vieną kiekvienai scenai ir kiekvienam įėjimui į kambarį), žema
   raiška. Sudėk į lapą `04-video/kontroliniai/lapas.png` ir peržiūrėk pats. 22 kadrai 640×360 – apie 25 s.
2. Peržiūra: trečdalis raiškos (640×360 arba 360×640), 8 semplai, `--step 2`, fone. Butas-30: 30 s klipas (450 kadrų) – 5 min
   42 s; 38 s klipas su aplinka (570 kadrų) – 8 min 9 s.
3. `montazas.py <kadrų aplankas> <mp4> <lapas.png> 2` – mp4 ir kadrų lapas po kadrą kas sekundę. Vardai:
   `perziura-<formatas>-vN.mp4`, `perziura-<formatas>-vN-lapas.png`. Išsiųsk abu, pridėk laiko lentelę ir silpnų vietų sąrašą.
4. Pataisymai mygtukais → nauja versija. Kartok, kol patvirtinta.
5. Patvirtinus – galutinis: pilna raiška, 64 semplai, visi kadrai, fone. Išmatuota (pavyzdinis, 42 m², 1920×1080, 64 semplai): ~7 s kadrui
   statybos dalyje, ~14 s viduje; 840 kadrų – maždaug 1,5–2,5 val. Didesniam butui išrenderink kelis kadrus ir pasakyk tikslesnę.

## Kas klipe yra prielaida – pasakyk vartotojui

- Aplinka už langų (`film.aplinka`) – išgalvotas miesto siluetas iš blokų, ne tikras vaizdas iš buto.
- Aukštis virš žemės (`aplinka.aukstis`) – paklausk aukšto; butui-30 paimta 24 m be klausimo.
- Saulės kryptis ir pasaulio šalys – iš plano orientacijos (viršus = šiaurė), jei planas to nenurodo.

## Pastabos

- Plano lapas klipe: originalą padidink 3× ir patamsink linijas, išsaugok su alfa kanalu (RGBA) – be alfa fonas už lapo ribų
  išeina juodas (žr. [klaidos.md](klaidos.md)).
- Renderis tęsiasi nuo nutrūkimo vietos, jei kadrai lieka diske.
- Vienu metu – tik vienas Blender renderis.
