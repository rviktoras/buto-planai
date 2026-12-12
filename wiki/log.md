# Žurnalas

Tik pildomas. `## [YYYY-MM-DD] tipas | pavadinimas`

## [2026-12-05] irankis | Aplinka įdiegta
Blender 5.3, ffmpeg, Blueprint skill'as, Poly Haven medžiagos. Skill'as pritaikytas Mac'ui (Metal). Žr. aplinka.md.

## [2026-12-05] projektas | butas-30 – bandomasis prasukimas
Iš kadastrinio plano padarytas 3D ir 26 s klipo peržiūra 9:16. Daryta be 2D tvirtinimo – rezultatai laikomi bandomaisiais.

## [2026-12-05] sprendimas | Procesas su tvirtinimais
Nustatyta tvarka: planas → 2D su indeksais → tvirtinimas → 3D iš 4 pusių → tvirtinimas → formato pasirinkimas →
žema raiška → aukšta raiška. Žr. procesas.md.

## [2026-12-05] sprendimas | Struktūra ir dokumentacija
Įrankis derinamas šioje sesijoje, nauji butai – naujose sesijose. Dokumentacija – wiki pagal Karpathy principą.
Kiekvienam butui atskiras aplankas `projektai/<pavadinimas>/`.

## [2026-12-05] irankis | planas2d.py
Naujas 2 etapo įrankis: 2D lapas su K/D/L/B indeksais, legenda ir klausimais. Butui-30 sugeneruotas v1.

## [2026-12-05] sprendimas | 2D etapas – klausimai mygtukais
2 etape planas atidaromas dešinėje, klausimai užduodami mygtukais su rekomendacijomis, po kiekvieno rato – nauja versija.

## [2026-12-05] projektas | butas-30 – 2D v2
Patvirtinta: virtuvė prie K4 sienos, K4 – vonia, K5 – kabinetas su stumdomomis durimis D9, K6 – pagr. miegamasis, K3 – vaikų.

## [2026-12-05] irankis | planas2d.py – stumdomos durys
Braižo `plan.json` → `sliding` (D9), legendoje rodo durų tipą; „?" dabar reiškia „dar nepatvirtinta".

## [2026-12-05] projektas | butas-30 – 2D patvirtintas
v3 patvirtino vartotojas po dviejų klausimų ratų mygtukais. Kitas etapas – 3D iš 4 pusių.

## [2026-12-05] irankis | scena3d.py – virtuvė prie bet kurios sienos, sala, stumdomos durys
Papildyta 3 etapui pagal butą-30.

## [2026-12-05] projektas | butas-30 – 3D v1
Keturios pusės ir vaizdas iš viršaus iš patvirtinto 2D v3; laukia tvirtinimo.

## [2026-12-05] projektas | butas-30 – 3D patvirtintas
3D v1 patvirtino vartotojas. Kitas etapas – video (pirma formato pasirinkimas).

## [2026-12-05] sprendimas | Prieš video – scenarijus
Prieš formato klausimą ir bet kokį renderį sutariamas klipo scenarijus (scenos, trukmė, pabaiga, tekstas, garsas).

## [2026-12-05] irankis | filmas.py – scenarijus iš plan.json
Kameros kelias, laikai, žvilgsniai ir statybos tempas perkelti į `plan["film"]`; pridėti žvilgsniai pro duris.

## [2026-12-05] projektas | butas-30 – video peržiūra v1
Scenarijus B (kambarių turas), 16:9, 30 s, be teksto ir garso. Peržiūra 640×360 laukia tvirtinimo.

## [2026-12-05] irankis | filmas.py – greičiai, pakilimas, aplinka
Pridėta `speeds`, `rise`, `exposure`, `aplinka`. Butui-30 peržiūra v2: įėjimai į kambarius, pabaiga iš viršaus, 38 s.

## [2026-12-05] sprendimas | Taisyklės surašytos naujoms sesijoms
CLAUDE.md ir procesas.md perrašyti pagal viską, kas sutarta derinant butą-30: klausimai mygtukais, planas dešinėje, versijos, scenarijus prieš video, pataisymų ratai.

## [2026-12-07] irankis | HTML redaktorius – 1 žingsnis (peržiūra)
`irankiai/serveris.py` + `irankiai/redaktorius/`: 2D SVG planas ir 3D baltas maketas su sienų pjūviu iš to paties `plan.json`.
Kryptis: viskas HTML, Blender tik galutiniam renderiui. Aprašymas – `irankiai.md`.

## [2026-12-07] irankis | HTML redaktorius – 2 žingsnis (pavadinimai ir versijos)
Patalpų ir zonų pavadinimai keičiami tiesiai plane; išsaugojimas kuria `duomenys/versijos/plan-vN.json` ir atnaujina `plan.json`.
Išbandyta su kopija laikiname aplanke; buto-30 duomenys nekeisti.

## [2026-12-07] irankis | Redaktorius – plotas ir indeksas
Pavadinimo langelyje pridėti indekso ir ploto laukai; indekso keitimas pervadina zonas ir nuorodas `patalpa` laukuose.

## [2026-12-07] irankis | Redaktorius – baldų tempimas, sukimas, katalogas
2D plane baldai tempiami, sukami, dubliuojami, šalinami, pridedami iš katalogo; prilipimas prie sienų, atšaukimas Cmd+Z.
Išbandyta su kopija (išsaugota v2, `plan.json` formatas tinkamas Blender); buto-30 duomenys nekeisti.

## [2026-12-07] irankis | Redaktorius – plano taisymas ant brėžinio
Taisymo režimas: sienos, kolonos, durys, langai, fasado atkarpos; durų įterpimas į sieną; `walls.json` saugomas versijomis.
Išbandyta su kopija (walls-v2, plan-v2); buto-30 duomenys nekeisti. Patalpų ir buto kontūrai dar netaisomi.

## [2026-12-07] irankis | Redaktorius – Kenney baldų modeliai
Vartotojo leidimu atsisiųstas Kenney Furniture Kit (CC0) į `redaktorius/vendor/kenney-furniture/`; 53 modeliai kataloge, tipas `glb`.
Blender šio tipo dar nepiešia. three.js vietinės kopijos nebeieškoma – kraunama per importmap iš CDN.

## [2026-12-07] irankis | scena3d.py – redaktoriaus GLB modeliai
Pridėtas baldo tipas `glb` (Kenney modeliai): importas, tempimas į stačiakampį, medžiagų pakeitimas. Bandomasis renderis su kopija pavyko.

## [2026-12-07] irankis | Redaktorius – naujas projektas iš brėžinio
„＋ Naujas“ (`POST /api/naujas`): aplankai, brėžinys, tušti `plan.json` / `walls.json`; mastelis dviem taškais; „＋ Patalpa“ su tempiamais kampais.
Atsekimą daro Claude tiesiai į JSON (žingsniai – `procesas.md`). Išbandyta tik bandomajame aplanke; tikrų projektų nekurta.

## [2026-12-07] irankis | Redaktorius – žingsnių juosta, spalvotas 3D, vaizdo išsaugojimas
Vartotojo prašymu prieš Blender mygtuką padarytas visas kelias naršyklėje: 7 žingsniai, stilius „Spalvotas“ (grindų dangos, baldų spalvos, šešėliai),
„⤓ Vaizdas“ → `03-3d/vaizdas-NN-*.png`. Išbandyta su kopija; tikrame buto-30 aplanke vaizdų neišsaugota.

## [2026-12-07] irankis | Automatinis brėžinio atsekimas
`irankiai/atsekimas.py` + mygtukas „Atsekti automatiškai“ 3 žingsnyje: sienos, angos ir patalpos iš linijinio plano be rankinio braižymo.
Butas-30: 93 % sienų ploto sutampa su ranka atsektu; WC nerastas, fasadas laipteliais. Išbandyta tik su šiuo vienu brėžiniu, tik kopijoje.

## [2026-12-07] irankis | Nuotraukos ištiesinimas prieš atsekimą
„Ištiesinti nuotrauką“ 1 žingsnyje: posūkis ir perspektyva iš linijų, kopija į `duomenys/`, mastelis nustatomas iš naujo. Viena stora linija – irgi siena.
Vartotojo projektas `pavyzdinis` (telefono nuotrauka) bandytas tik kopijoje; tikrame projekte mygtukų nespausta.

## [2026-12-07] projektas | pavyzdinis v3–v4
Tikras projektas ištiesintas ir planas sudarytas iš brėžinio matmenų (ne automatiškai); laukia 2D klausimų rato.

## [2026-12-07] klaida | ištiesinimas nepataiso proporcijų
Po ištiesinimo vertikalus mastelis ~10 % mažesnis; apėjimas – ištempti pagal du matmenis (klaidos.md).

## [2026-12-07] projektas | pavyzdinis v5–v7
Trys klausimų ratai mygtukais (patalpos, durys, baldai); v7 laukia 2D patvirtinimo.

## [2026-12-07] projektas | pavyzdinis 2D patvirtinta, 3D v1
2D v7 patvirtinta; Blender 4 pusės ir viršus greta plano paruošti. `scena3d.py` ir `planas2d.py` pritaikyti redaktoriaus formatui.

## [2026-12-08] irankis | scena3d.py kamera pagal buto dydį
Mažas butas kadre buvo per mažas; `FIT` pritaiko atstumą ir vaizdo iš viršaus plotį. pavyzdinis 3D v2.

## [2026-12-08] irankis | baldo matmenys ir atstumai iki sienų redaktoriuje
Matmenų linijos tempiant, atstumų laukai (cm) ir aukščio laukas baldo juostoje; išbandyta pavyzdinis kopijoje.

## [2026-12-08] irankis | prekių katalogas su IKEA matmenimis ir pirkinių sąrašas
`katalogas-prekes.json` (27 prekės iš ikea.com/lt: matmenys, kodas, kaina, nuoroda); redaktoriuje – grupė „IKEA prekės“, prekės
eilutė baldo juostoje, „Pirkiniai“ su suma. Spinta gavo `h`. Išbandyta pavyzdinis kopijoje; tikras projektas nekeistas.

## [2026-12-09] projektas | pavyzdinis baldai – IKEA prekės, 2D v9 patvirtinta, 3D v3
Baldai pakeisti katalogo prekėmis (`darbiniai/pakeisti_prekemis.py`), 2D v9 patvirtinta, 3D v3 perrenderinta ir laukia tvirtinimo.

## [2026-12-09] irankis | klipo užrašai ir atstumtos stumdomos durys
`montazas.py` deda `film.tekstai`; `scena3d.py` klipe atstumia stumdomą varčią. pavyzdinis: 3D v3 patvirtinta, klipo scenarijus A 16:9.

## [2026-12-10] projektas | pavyzdinis galutinis klipas
`04-video/galutinis-16x9.mp4` – 1920×1080, 28 s, su užrašais, be garso. Galutinio renderio greitis įrašytas į `video.md`.

## [2026-12-12] irankis | Redaktorius: stumdomos ↔ varstomos durys, stumdomų durų plotis
`plano-veiksmai.js` + mygtukai „→ varstomos“ / „→ stumdomos“; siena šalia susiaurintų durų pailgėja. `planas2d.py` be klausimų neberašo „tvirtinimui“. Aprašymas – `irankiai.md`.

## [2026-12-12] irankis | three.js vietinė kopija
Redaktorius nebekrauna three.js iš CDN (`irankiai/redaktorius/vendor/three/`) – 3D langas veikia be interneto.

## [2026-12-13] irankis | kelių aukštų namas
`namas3d.py`, `namo_lapai.py` – 3D keliems aukštams (perdangų angos, laiptai, mansardos šlaitai, apžiūros duobė); redaktorius mato aukštus (`namas@aukštas`), laiptus ir šlaitus, turi atsisiuntimo meniu.

## [2026-12-13] irankis | detalesni baldai ir pristatymo vaizdas
Baldų formos pagal pavadinimą ir artimiausią sieną; `baldu_dalys.py` – tos pačios formos Blender'iui (`BUTO_BALDAI=dalys`) ir `pristatymo_lapas.py` (2D lapas be indeksų su patalpų sąrašu). `namas3d.py --out` – kadrai į atskirą aplanką.

## [2026-12-13] klaida | „3D neatsisiunčia“
Redaktoriaus „⤓ Vaizdas“ kadrą tik išsaugodavo projekto aplanke; dabar ir atsisiunčia.
