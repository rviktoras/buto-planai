# ButoPlanai

Iš buto plano nuotraukos – sužymėtas 2D planas, 3D vaizdai iš keturių pusių ir vaizdo klipas. Dirba Claude (Claude Code)
kartu su Blender; jūs atsakinėjate į klausimus mygtukais ir tvirtinate kiekvieną etapą.

**Instrukcija su paveikslėliais: [docs/instrukcija.pdf](docs/instrukcija.pdf)**

![Klipas: butas pasistato ant plano, kamera nusileidžia į vidų](docs/img/klipas.gif)

Tai sumažintas 28 sekundžių klipo vaizdas. Visas klipas (1920×1080): [docs/pavyzdinis-klipas.mp4](docs/pavyzdinis-klipas.mp4).

| 2D planas su indeksais | 3D iš keturių pusių |
|---|---|
| ![2D planas](docs/img/2-2d.jpg) | ![3D vaizdai](docs/img/3-3d.jpg) |

## Trumpai

1. Įsidiekite Claude programą ir Blender (nemokamas).
2. Claude programos „Code“ skiltyje atidarykite tuščią aplanką (pvz., `Dokumentai/ButoPlanai`) ir įklijuokite:
   „Atsisiųsk https://github.com/rviktoras/buto-planai (kaip archyvą, be git) į šį aplanką, perskaityk DIEGIMAS.md ir paruošk šį kompiuterį darbui. Prieš diegdamas pasakyk, ką diegsi.“
   Claude pats atsisiųs šį aplanką ir pradės diegimą; jums liks spausti leidimus.
3. Įkelkite savo buto planą ir parašykite: „Čia mano buto planas. Noriu 2D plano, 3D vaizdų ir klipo.“

Išbandyta tik „Mac“ su Apple procesoriumi. Tikslūs diegimo žingsniai – [DIEGIMAS.md](DIEGIMAS.md).

## Kas viduje

| Aplankas | Kas |
|---|---|
| `CLAUDE.md` | Taisyklės, kurių laikosi Claude: etapai su tvirtinimu, klausimai mygtukais, nieko nespėlioti |
| `wiki/` | Įrankio žinios: procesas, klaidos, skriptų aprašai |
| `irankiai/` | Skriptai (2D lapas, Blender scena, klipas) ir redaktorius naršyklėje |
| `projektai/pavyzdinis/` | Pavyzdinis projektas: planas, duomenys, 2D lapas, 3D vaizdai |
| `docs/` | Instrukcija ir pavyzdinis klipas |

## Ribos

- Modelis nėra brėžinys: matmenys apytiksliai, statyboms ar matavimams netinka.
- Baldai – supaprastinti tūriai su tikrais prekių matmenimis, ne tikri modeliai. Kainos tikrintos 2026-12-08 ir sensta.
- Nesame susiję su IKEA; prekių pavadinimai naudojami tik kaip nuoroda į prekę.
- Svetimų butų planų neviešinkite be savininko sutikimo.

## Licencijos

Šio aplanko kodas ir tekstai – MIT (žr. [LICENSE](LICENSE)). Naudojama:
[Blueprint skill'as](https://github.com/Nyxera0x/blueprint) (MIT, diegiamas atskirai),
Kenney „Furniture Kit“ modeliai (CC0, `irankiai/redaktorius/vendor/kenney-furniture/`),
three.js 0.162 (MIT, `irankiai/redaktorius/vendor/three/`),
Poly Haven medžiagos (CC0, atsisiunčiamos diegiant).

Pavyzdinis projektas `projektai/pavyzdinis/` (plano nuotrauka ir vaizdai) pridėtas tik iliustracijai – MIT licencija jam netaikoma.
