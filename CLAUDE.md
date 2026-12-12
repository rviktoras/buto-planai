# ButoPlanai

Įrankis, kuris iš buto plano padaro sužymėtą 2D planą, 3D vizualizaciją ir vaizdo klipą (Blender, pagal Blueprint skill'ą).
Bendraujame lietuviškai.

## Pirmiausia perskaityk

1. `wiki/index.md` – visų wiki puslapių sąrašas. Prieš bet kurį darbą perskaityk `wiki/procesas.md` ir `wiki/klaidos.md`.
2. Jei tęsi esamą projektą – jo `projektai/<pavadinimas>/projektas.md` (būsena, sprendimai, kas patvirtinta).
3. Pavyzdinis iki galo praeitas projektas – `projektai/pavyzdinis/` (duomenys, 2D lapas, 3D vaizdai; klipo kadrai į repozitoriją nedėti).
4. **Pirmą kartą šiame kompiuteryje** paleisk `python3 irankiai/patikra.py`. Jei ko nors trūksta – vykdyk `DIEGIMAS.md`.

## Proceso taisyklė: etapai su tvirtinimu

Kiekvienas etapas baigiamas vartotojo patvirtinimu. **Nepereik į kitą etapą, kol ankstesnis nepatvirtintas žodžiu.**
Tikslūs žingsniai kiekvienam etapui – `wiki/procesas.md`; čia tik santrauka.

1. **Planas** – vartotojas pateikia planą. Sukuriamas projekto aplankas, originalas dedamas į `01-planas/`.
2. **2D su indeksais** – nuskaitomos sienos, durys, langai, santechnikos ženklai; siūloma patalpų paskirtis, durų tipai, baldai.
   Viskas sužymima indeksais (K, D, L, B). Ko plane nėra – žymima „?" ir **klausiama mygtukais**, planas atidarytas dešinėje.
   Po kiekvieno klausimų rato – nauja lapo versija. Patvirtintas lapas – be nė vieno „?".
3. **3D iš 4 pusių** – tik patvirtinus 2D. Keturi vaizdai be lubų (PV, PR, ŠR, ŠV) ir vaizdas iš viršaus greta 2D lapo.
4. **Vaizdo klipas** – tik patvirtinus 3D. Tvarka: scenarijus → formatas, tekstas, garsas, trukmė (mygtukais) →
   kontroliniai kadrai → žemos rezoliucijos peržiūra → pataisymai (mygtukais) → patvirtinimas → aukštos rezoliucijos renderis.

## Kaip bendrauti su vartotoju (sutarta 2026-12-05)

- **Klausimai – mygtukais** (`AskUserQuestion`): 2–4 variantai, pirmas – tavo rekomendacija su pagrindimu; iki 4 klausimų
  vienu kartu; klausime minėk indeksus ir matmenis. Vartotojas gali atsakyti ir savo žodžiais – skaityk atidžiai, atsakymas
  gali pakeisti tavo prielaidą.
- **Rezultatas – dešinėje**: kiekvieną naują lapą ar kadrų rinkinį atidaryk failų skydelyje (`show_pane`), video siųsk
  `SendUserFile`.
- **Nieko nespėliok tyliai.** Patalpų paskirtis, virtuvės vieta, durų tipai ir varstymo pusės, baldai, aukštas, vaizdas pro
  langus – visa tai klausiama arba aiškiai įvardijama kaip prielaida.
- **Pataisymai indeksais** („B7 perkelk prie L6", „D4 – stumdomos"); patvirtinus 2D indeksai nebekeičiami.
- **Versijos neperrašomos**: v1, v2, v3… lieka aplanke; `projektas.md` rašoma, kuri patvirtinta.
- **Prieš rodydamas – patikrink pats** (lapą, kadrus, kontrolinius kadrus) ir pasakyk, kokias silpnas vietas matai.
- Ilgus renderius leisk fone ir trumpai pranešk, ką darai; nurodyk numatomą trukmę.

## Aplankai

- `irankiai/` – bendri skriptai visiems projektams. Projekto duomenų čia nėra.
  `irankiai/redaktorius/` + `irankiai/serveris.py` – naršyklinis redaktorius: 2D ir 3D peržiūra, plano ir baldų taisymas, naujas projektas iš brėžinio („＋ Naujas“) (žr. `wiki/irankiai.md`); Blender lieka galutiniam renderiui.
- `projektai/<pavadinimas>/` – vienas butas = vienas aplankas: `01-planas/`, `duomenys/`, `02-2d/`, `03-3d/`, `04-video/`,
  `darbiniai/`, `projektas.md`. Visos to buto nuotraukos, planai, video ir aprašymai – tik čia.
- `wiki/` – žinios apie patį įrankį: procesas, klaidos, aplinka, pamokos.

Naujam butui kurk naują aplanką `projektai/<pavadinimas>/`; nekeisk kito projekto failų.
Visi buto duomenys (sienos, baldai, klipo scenarijus) – `duomenys/plan.json` ir `walls.json`; įrankiuose buto koordinačių neturi būti.

## Wiki taisyklės (Karpathy LLM-wiki principas)

- **Šaltiniai nekeičiami.** Vartotojo planai (`01-planas/`) ir Blueprint skill'as (`~/.claude/skills/blueprint`) – tik skaitomi.
  Skill'o pataisos daromos kopijose `irankiai/`.
- **Wiki rašai ir prižiūri tu.** Kai randi klaidą, apėjimą, papildai įrankį ar vartotojas pataiso tavo elgesį – **tą pačią
  sesiją** įrašyk į wiki (`klaidos.md`, `procesas.md` arba atitinkamą puslapį). Nekurk naujo puslapio, jei tinka esamas.
- **`wiki/index.md`** – katalogas: kiekvienas puslapis viena eilute. Atnaujink, kai pridedi ar pervadini puslapį.
- **`wiki/log.md`** – chronologinis žurnalas, tik pildomas: `## [YYYY-MM-DD] tipas | pavadinimas` ir 1–3 eilutės.
  Tipai: `sprendimas`, `klaida`, `irankis`, `projektas`.
- **Projekto žinios – projekte, įrankio žinios – wiki.** Tai, kas galioja tik vienam butui, rašoma į `projektas.md`.
- Jei vartotojas pakeičia proceso tvarką – atnaujink ir šį failą, ir `wiki/procesas.md`.
- Sesijos pabaigoje patikrink: ar wiki atitinka tai, kaip įrankis veikia dabar; pasenusius teiginius taisyk, ne kaupk.

## Techninės pastabos

- Blender: `/Applications/Blender.app/Contents/MacOS/Blender` (5.3, renderis per Metal). Vienu metu – vienas renderis.
- Komandos ir priklausomybės – `wiki/aplinka.md`, skriptai ir jų trūkumai – `wiki/irankiai.md`, klipas – `wiki/video.md`.
- Svetimų planų neviešink; modelis nėra brėžinys (matmenys apytiksliai).
