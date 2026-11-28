# KUE

Mezclador de música en vivo para Windows con arquitectura híbrida **Vercel + Tauri v2**:
- **2 Decks expandibles a 4** con waveforms a 60fps, Beatgrid, `SYNC` y compatibilidad armónica (Rueda Camelot).
- **Motor DSP en tiempo real** (`Web Audio API` + `AudioWorklet`): EQ de 3 bandas + `Kill`, filtro bipolar `LPF/HPF`, Pitch con `Key Lock`, Crossfader (`Suave` / `Corte rápido`) y grabador Master `REC`.
- **Puente Online**: YouTube sin anuncios (`yt-dlp` + `ffmpeg` sidecar) y Spotify Premium (OAuth PKCE) con caché efímera LRU de máximo `300 MB`.
- **Separación de Stems (4 bandas)**: `Voz`, `Batería`, `Bajo` y `Melodía`.
- **Key-Mapper 100% personalizable** con modo aprendizaje y persistencia local en SQLite.

Consulta [docs/readme-setup.md](docs/readme-setup.md) para la configuración de Vercel y la compilación única del cascarón `.exe`.
