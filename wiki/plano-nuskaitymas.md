# Plano nuskaitymas

Rezultatas – `projektai/<pavadinimas>/duomenys/planas.py`: viskas surašyta paveikslėlio pikseliais (kad būtų galima
patikrinti pagal vaizdą) ir padalinta iš mastelio. Skriptas išveda `plan.json`, `walls.json` ir `darbiniai/trace_dbg.png`.

## Mastelis

- Jei plane yra matmenų užrašai (kadastrinis planas) – imk 4–6 užrašus, išmatuok pikseliais, mastelis turi sutapti 1–2 px tikslumu.
- Jei yra tik plotai (vystytojo lapas) – imk 2–3 stačiakampes patalpas, skaičiuok iš ploto, patikrink kitomis.
- Jei užrašas nesutampa su brėžiniu – nenaudok jo ir pasakyk vartotojui.
- Butas-30: 38,3 px/m iš užrašų 3,99; 4,83; 3,29; 4,08; 3,06; 2,82.

## Sienos

- Pirmas žingsnis – `irankiai/atsekimas.py` (redaktoriaus „Atsekti automatiškai“): veikia ir linijiniam (kadastriniam) planui,
  duoda ~90 % sienų, pagrindines patalpas ir duris (žr. [irankiai.md](irankiai.md)). Likutį taisyk ranka arba redaktoriuje.
- Skill'o `extract_walls.py` tinka tik planams su pilku sienų užpildu ir mastelio liniuote.
- Pagalba: 4× padidintos iškarpos su 10 px tinkleliu ir ilgų linijų aptikimas (cv2, tamsūs ruožai ≥ 25 px).
- Įstrižos sienos – atskiru sąrašu `facade` (atkarpa a–b, storis), nes `walls` – tik ašiniai stačiakampiai.
- Patikra: `trace_dbg.png` – raudonos sienos turi dengti plano sienas, niekur daugiau.

## Durys ir langai

- Tik ranka. Automatinis angų atpažinimas deda duris skersai kambarių.
- Plona dviguba linija sienos tarpe = anga (durys). Varstymo lanko nėra → tipas nežinomas → „?".
- Stiklo fasadas – ilga juosta su statramsčiais; išėjimai į terasą kadastriniame plane dažnai nepažymėti → klausimas.

## Smulkūs ženklai

Kiekvieną patalpą peržiūrėk 4× padidintą. Mažas stačiakampis ar ovalas prie sienos – kriauklė, klozetas ar vonia; langelis
su kryželiu – dušo trapas arba šachta; plona viengubą linija tarp patalpų – lengva pertvara arba stumdomos durys. Patalpa su
santechnikos ženklu yra sanmazgas ar virtuvė, kad ir kokio dydžio (butas-30: 13 m² patalpa su vitrina pasirodė vonios kambarys).

## Kas plane tikra, o kas ne

Tikra: sienos, angos, matmenys, plotai, santechnikos ženklai, kolonos, lubų aukštis (h=…).
Netikra, kol nepatvirtinta: patalpų paskirtis, virtuvės vieta, durų tipai, visi baldai, langų aukštis, pasaulio šalys.
