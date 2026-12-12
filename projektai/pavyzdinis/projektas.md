# pavyzdinis

> Pavyzdinis projektas. Bendrinamoje kopijoje nėra `04-video/`, plano versijų (`duomenys/versijos/`) ir darbinių kadrų –
> čia minimi failai iš tų aplankų neįdėti dėl dydžio. Klipą galima išrenderinti iš naujo (`wiki/video.md`).

Šaltinis: `01-planas/plan.jpg` (įkelta per redaktorių 2026-12-07, originalus failo vardas „Buto planas.jpg“).

| Etapas | Būsena |
|---|---|
| 1. Planas | įkeltas 2026-12-07 |
| 2. 2D su indeksais | **patvirtinta 2026-12-09, v9** (baldai – IKEA prekės; anksčiau v7; indeksai nebekeičiami) |
| 3. 3D iš 4 pusių | **patvirtinta 2026-12-09, v3** (pagal plano v9; anksčiau v2) |
| 4. Vaizdo klipas | **galutinis paruoštas 2026-12-10**: `04-video/galutinis-16x9.mp4` (peržiūra v1 patvirtinta 2026-12-09) |

## Patvirtinti sprendimai

(dar nėra)

## Eiga

- 2026-12-07 v3: nuotrauka ištiesinta (`duomenys/brezinys-istiesintas-1.png`; kraštai buvo pasvirę −5,25° ir 8,66°).
- 2026-12-07 v4: planas sudarytas pokalbyje **iš brėžinyje užrašytų matmenų**, ne automatiniu atsekimu
  (`darbiniai/sudaryti_plana.py`). Mastelis 45,351 px/m iš 4,84 m (K1 plotis); ištiesinta nuotrauka buvo ~10 % suspausta
  vertikaliai, todėl pabrėžis – ištempta kopija `duomenys/brezinys-istiesintas-2.png`.
- Indeksai: K1 = 5-1 (27,20 m²), K2 = 5-2 san. mazgas (2,96), K3 = 5-3 (12,36), K4 = balkonas 0,89 × 2,56;
  D1 įėjimas, D2 san. mazgo durys, D3 anga 1,58 m K1↔K3; L1 (K3), L2 ir L3 (K1); B1 dušas, B2 klozetas, B3 praustuvas.

- 2026-12-07 v5–v6: du klausimų ratai. Indeksai dabar: K1 svetainė su virtuve, K2 san. mazgas, K3 miegamasis, K4 balkonas;
  D1 įėjimas, D2 san. mazgas, D3 stumdomos K1↔K3, D4 balkono durys; L1 (K3), L2 ir L3 (K1); B1–B3 santechnika,
  B4 virtuvė 2,03 m, B5 šaldytuvas.

## Patvirtinta 2026-12-07 (mygtukais)

- K1 – svetainė su virtuve, K3 – miegamasis.
- D3 – stumdomos durys 1,58 m. Balkono durys D4 – viršutinėje buvusio L2 dalyje, varstosi į K1.
- D1 – į butą, vyriai prie dešinės sienos. D2 – į išorę, į nišą.
- Virtuvė B4 – linija 2,03 m kaip plane; šaldytuvas B5 – prie san. mazgo sienos K1 pusėje.

- K3: lova 1,6 m galvūgaliu prie kairės sienos (B6), spinta 1,57 m dešinėje (B7).
- K1: sofa 2,2 m prie dešinės sienos (B8), TV konsolė tarp L2 ir L3 (B9), stalas 1,2 × 0,8 m su 4 kėdėmis prie L3 (B10).
- Spinta prie įėjimo (B11), skalbimo mašina K2 (B12), augalai. Balkono baldų nereikia.

## Prielaidos (nepatvirtinta)

- Sienų storiai iš brėžinio pikselių: išorinė ~0,49–0,50 m, tarpbutinė ~0,26 m, pertvaros 0,12 m.
- D1 plotis 0,90 m, D2 0,70 m, D4 0,80 m; palangės 0,9 m; lubos 2,65 m.
- Laiptinė, kaimyno butas ir ventiliacijos kanalai nebraižyti (šachtos iškyša 0,60 × 1,13 – kaip siena).
- B5 – redaktoriaus katalogo modelis (`glb`); ar jį rodo Blender `scena3d.py`, nepatikrinta.
- B11 pastatyta virš nišos prie dešinės sienos (nišoje 1,06 m netelpa dėl D1 ir D2 varstymo).
- Tarp stalo B10 kėdžių ir virtuvės B4 lieka ~0,35 m; sofa B8 ir TV B9 ne tiksliai vienas prieš kitą.
- Neklausta: aukštas, vaizdas pro langus (reikės 3D/klipui).

## 3D

- v8 = v7 + `floors` (marmuro grindys K2) – tik renderiui, planas nepakeistas. 2D lapas: `02-2d/planas-2d-v8.png`.
- `03-3d/3d-4-puses-v1.png`, `03-3d/3d-virsus-ir-planas-v1.png` (Blender, 1280×960, 48 mėginiai).
- Pasaulio šalys nežinomos: PV/PR/ŠR/ŠV – sutartinai, laikant plano viršų šiaure.
- 2026-12-08: `03-3d/3d-4-puses-v2.png`, `03-3d/3d-virsus-ir-planas-v2.png` – kamera pritaikyta buto dydžiui. v1 kadrai – `darbiniai/3d-v1/`, per arti nukirptas bandymas – `darbiniai/3d-v2-per-arti/`.

## 2026-12-09 – baldai pakeisti prekėmis (plano v9, laukia tvirtinimo)

Vartotojo pasirinkimai (mygtukais): B6 – MALM lova 160×200 (175 × 210 cm); B7 – PAX 150 × 58 × 236; B8 – KIVIK trivietė
(228 × 95); B9 – LACK TV staliukas 90 × 36 × 45; B10 – DANDERYD 130 × 80 su 4 STEFAN kėdėmis; B11 – PAX/BERGSBO 100 × 60 × 236;
naktiniai – 2 × HEMNES 46 × 35 × 70; kavos staliukas – LACK 90 × 55 vietoj apvalaus. Prekių suma 1 862,97 € (kainos 2026-12-08).
Indeksai nepakeisti. Skriptas – `darbiniai/pakeisti_prekemis.py`, lapas – `02-2d/planas-2d-v9.png`.
Pastabos: stalas B10 pristumtas 5 cm arčiau lango sienos (iki šaldytuvo B5 lieka 3 cm); kėdės nėra simetriškai stalo atžvilgiu,
nes kairė viršutinė kliudytų TV staliuką B9; tarp lovos B6 ir naktinių staliukų – 1,5 cm; sofa B8 8 cm ilgesnė (iki B11 lieka 27 cm).
**2D v9 patvirtinta 2026-12-09** (vartotojas: „Tvirtinu v9“). 3D v2 atitinka seną v8 išdėstymą – perrenderinama kaip v3 (v2 kadrai – `darbiniai/3d-v2/`).
- 2026-12-09: `03-3d/3d-4-puses-v3.png`, `03-3d/3d-virsus-ir-planas-v3.png` – 3D pagal plano v9 (baldai prekių matmenimis), 1280×960, 48 mėginiai. Laukia tvirtinimo. Prekės braižomos paprastais tūriais (kavos, TV ir naktiniai staliukai – vientisos dėžės).

## Vaizdo klipas (pradėta 2026-12-09)

3D v3 patvirtinta 2026-12-09 („Tvirtinu 3D v3“). Sutarta mygtukais: scenarijus A (planas → statyba → nėrimas į K1 → ėjimas į
miegamąjį K3; pasirinktas mano, nes vartotojas pasirinkimo nenurodė), **16:9** (YouTube / svetainė), užrašai – patalpų
pavadinimai ir plotai, **be garso**, **5 aukštas** (aplinka už langų 13 m virš žemės – išgalvotas siluetas).
- Scenarijus – `plan.json → film` (rašo `darbiniai/klipas.py`; plano versijos v10–v13 skiriasi tik `film`). Trukmė 28 s.
- Kamera nusileidžia K1 už spintos B11, ne prie įėjimo: nišoje tarp B11 ir san. mazgo kampo lieka tik 0,46 m.
- Pro D3 einama kairėje angos pusėje (x ≈ 5,06); klipe stumdoma varčia atstumta 90 % (`scena3d.py`, `sliding[].atvira`).
- Kontroliniai kadrai: `04-video/kontroliniai/lapas.png` (3-ias ratas; ankstesni – `darbiniai/kontroliniai-v1`, `-v2`).
- Peržiūra: `04-video/perziura-16x9-v1.mp4` (640×360, 8 mėginiai, kas antras kadras).
- **Peržiūra v1 patvirtinta 2026-12-09** („Tvirtinu, renderink“) – be pataisymų. Galutinis: 1920×1080, 64 mėginiai, 840 kadrų → `04-video/galutinis-16x9-kadrai/`, `galutinis-16x9.mp4`.
- 2026-12-10: galutinis klipas `04-video/galutinis-16x9.mp4` (1920×1080, 28 s, 30 k/s, 64 mėginiai, su užrašais, be garso, 13 MB) ir `galutinis-16x9-lapas.png`. Kadrai be užrašų – `galutinis-16x9-kadrai/`, su užrašais – `…/su_tekstu/`.
