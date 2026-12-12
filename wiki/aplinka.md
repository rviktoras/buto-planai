# Aplinka

Kaip įdiegti – `DIEGIMAS.md` šaknyje. Ar viskas vietoje – `python3 irankiai/patikra.py`.
Išbandyta MacBook Air M serija, 24 GB (2026-12). Kitame kompiuteryje greičiai skirsis – išmatuok ir pataisyk šį puslapį.

| Kas | Kur | Pastabos |
|---|---|---|
| Blender 5.3 | `/Applications/Blender.app/Contents/MacOS/Blender` | Iš blender.org. PATH'e nėra – kviesti pilnu keliu |
| ffmpeg | Python paketas `imageio-ffmpeg` | Kelias: `python3 -c "import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())"` |
| Python 3.9+ | `/usr/bin/python3` | pillow, opencv-python, numpy, imageio-ffmpeg |
| Blueprint skill'as | `~/.claude/skills/blueprint` | Nyxera0x/blueprint, MIT. Tik skaitomas |
| Poly Haven medžiagos | `~/.blueprint/polyhaven` (apie 150 MB) | CC0. Sąrašas `assets.json` |

Homebrew ir Node.js nereikia.

## Skirtumai nuo skill'o instrukcijos (ji rašyta Windows + NVIDIA)

- GPU: `METAL` vietoj `OPTIX`; triukšmo šalinimas `OPENIMAGEDENOISE`. Pataisyta `irankiai/scena3d.py`.
- Pirmas Metal renderis po Blender įdiegimo trunka ~3 min (branduolių kompiliavimas), paskui sekundes.
- Greitis: 960×720 / 32 semplai ≈ 5 s; 1600×1200 / 128 ≈ 20–35 s; peržiūros kadras 360×640 / 6 ≈ 0,75 s.
- Galutinis klipas 1920×1080 / 64 semplai: ~7 s kadrui lauke, ~14 s viduje (42 m² butas, 840 kadrų – 1,5–2,5 val.).
- Tonų kreivė: palikta pavyzdžio `AgX` (skill'o SKILL.md siūlo Khronos PBR Neutral – tada reikia mažinti ekspoziciją).

## Medžiagų atsisiuntimas iš naujo

```bash
python3 ~/.claude/skills/blueprint/houses/apartment/fetch_assets.py
```

Dėmesio: šis skriptas perrašo `assets.json` – jei bus siunčiamos ir kitų namų medžiagos, pirma pasidaryk kopiją ir sujunk.
