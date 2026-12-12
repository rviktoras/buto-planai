# Diegimas

Šis failas skirtas ir žmogui, ir Claude. Žmogui užtenka dviejų dalykų ranka (Claude programa ir Blender), visa kita
įdiegia Claude. Paveikslėliais iliustruota versija – `docs/instrukcija.pdf`.

Išbandyta: MacBook Air su Apple procesoriumi (M serija), macOS, Blender 5.3, Python 3.9. Windows ir Intel Mac – nebandyta.

## Ką žmogus padaro pats

1. **Claude programa.** Atsisiųskite iš <https://claude.ai/download>, prisijunkite. Reikia plano, kuriame yra „Code“ skiltis.
2. **Blender.** Atsisiųskite iš <https://www.blender.org/download/> (macOS, Apple Silicon), atidarykite `.dmg` ir įtempkite
   Blender į `Applications`. Vieną kartą paleiskite ir uždarykite – macOS paklaus, ar leisti atidaryti.
3. **Vienas sakinys Claude.** Sukurkite tuščią aplanką, pvz., `Dokumentai/ButoPlanai`. Claude programoje atidarykite
   „Code“ skiltį, pasirinkite tą aplanką ir įklijuokite:

   > Atsisiųsk https://github.com/rviktoras/buto-planai (kaip archyvą, be git) į šį aplanką, perskaityk DIEGIMAS.md ir paruošk šį kompiuterį darbui. Prieš diegdamas pasakyk, ką diegsi.

   Claude pats atsisiųs šį aplanką ir pradės diegimą. Prieš kiekvieną atsisiuntimą jis prašys leidimo – leiskite.

Jei aplanką jau atsisiuntėte patys (GitHub puslapyje `Code` → `Download ZIP`), atidarykite jį „Code“ skiltyje ir parašykite:
„Perskaityk DIEGIMAS.md ir paruošk šį kompiuterį darbui. Prieš diegdamas pasakyk, ką diegsi.“

## Ką daro Claude (tvarka)

Prieš kiekvieną diegimą pasakyk vartotojui, kas bus įdiegta ir iš kur. Nieko nediek per `sudo`.

0. Jei atidarytame aplanke dar nėra `CLAUDE.md` ir `irankiai/` – atsisiųsk šią repozitoriją tiesiai į atidarytą aplanką
   (apie 35 MB). Naudok `curl` ir `tar` – jie „Mac“ yra visada, o `git` švariame kompiuteryje nėra:
   ```bash
   curl -L https://github.com/rviktoras/buto-planai/archive/refs/heads/main.tar.gz | tar -xz --strip-components 1
   ```
   Prieš tai patikrink, kad aplankas tuščias; jei jame yra vartotojo failų – paklausk, ar tikrai diegti čia.
   Atsisiuntęs perskaityk `CLAUDE.md` – nuo šiol galioja jo taisyklės.

1. Patikra:
   ```bash
   python3 irankiai/patikra.py
   ```
   Jei `python3` nėra, macOS pasiūlys įdiegti „Command Line Developer Tools“ – vartotojas turi sutikti (apie 5–10 min),
   tada kartok.

2. Python paketai (į vartotojo aplanką, be administratoriaus teisių):
   ```bash
   python3 -m pip install --user pillow opencv-python numpy imageio-ffmpeg
   ```

3. Blueprint skill'as (Nyxera0x/blueprint, MIT licencija) – į `~/.claude/skills/blueprint`:
   ```bash
   mkdir -p ~/.claude/skills && git clone https://github.com/Nyxera0x/blueprint ~/.claude/skills/blueprint
   ```
   Jei `git` nėra – atsisiųsk ZIP (`https://github.com/Nyxera0x/blueprint/archive/refs/heads/main.zip`) ir išpakuok į tą patį
   aplanką. Skill'o failų nekeisk – pataisytos kopijos yra `irankiai/`.

4. Medžiagos ir augalai (Poly Haven, CC0, apie 150 MB, į `~/.blueprint/polyhaven`):
   ```bash
   python3 ~/.claude/skills/blueprint/houses/apartment/fetch_assets.py
   ```

5. Blender bandymas – pavyzdinio projekto vaizdas iš viršaus (pirmas renderis po įdiegimo trunka apie 3 min, nes
   kompiliuojami Metal branduoliai; vėliau – sekundes):
   ```bash
   BUTO_PROJEKTAS=projektai/pavyzdinis /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
     -P irankiai/scena3d.py -- top --samples 16 --res 640x480
   ```
   Rezultatą (`projektai/pavyzdinis/03-3d/render_top.png`) parodyk vartotojui. Šis bandymas perrašo pavyzdžio failą –
   tai vienintelė vieta, kur tai leidžiama.

6. Dar kartą `python3 irankiai/patikra.py` – turi būti visi ✓. Parodyk rezultatą vartotojui.

7. Redaktorius naršyklėje:
   ```bash
   python3 irankiai/serveris.py 8123
   ```
   Leisk fone ir atidaryk `http://localhost:8123/` – turi matytis projektas `pavyzdinis`.

8. Pasakyk vartotojui, kad pirmam butui geriau pradėti naują pokalbį šiame aplanke – tada `CLAUDE.md` taisyklės
   įkeliamos nuo pat pradžių.

## Jei kas nors nepavyksta

| Požymis | Ką daryti |
|---|---|
| `pip` skundžiasi teisėmis | Naudok `--user`; nenaudok `sudo` |
| Blender „cannot be opened“ | Vartotojas turi vieną kartą atidaryti Blender per Finder (dešinys mygtukas → Open) |
| Renderis juodas arba labai lėtas | Patikrink, ar `scena3d.py` naudoja `METAL`; žr. `wiki/aplinka.md` |
| `assets.json` nerastas | Pakartok 4 žingsnį |
| 8123 prievadas užimtas | Serveris jau veikia arba paleisk su kitu numeriu: `python3 irankiai/serveris.py 8124` |

Radęs naują kliūtį – įrašyk ją į `wiki/klaidos.md`.
