# KUE — Guía de Instalación Única y Despliegue Híbrido (Vercel + Tauri v2)

## 1. Conectar el Repositorio a Vercel (Actualizaciones Instantáneas)
1. Importa `https://github.com/juangoji13/KUE` en [Vercel](https://vercel.com).
2. Framework Preset: **Vite** (`npm run build`, output `dist`, ya configurado en `vercel.json`).
3. En **Settings → Environment Variables**, agrega:
   - `VITE_APP_URL`: `https://<tu-proyecto>.vercel.app`
   - `VITE_SPOTIFY_CLIENT_ID`: tu Client ID de Spotify Developer Dashboard
   - `VITE_SPOTIFY_REDIRECT_URI`: `https://<tu-proyecto>.vercel.app/auth/spotify/callback`
4. Cada `push` o merge a `main` desplegará automáticamente la nueva interfaz en ~30 segundos sin reinstalar el `.exe`.

## 2. Compilar el Cascarón Nativo en Windows (Instalación Única)
Requisitos previos en Windows:
- [Rustup / Cargo](https://rustup.rs/) + Microsoft C++ Build Tools.
- Node.js 20+.

1. Asegúrate de que `src-tauri/capabilities/default.json` incluya tu dominio exacto de Vercel en `remote.urls`.
2. Coloca los binarios sidecar en `src-tauri/binaries/` (ignorados por Git):
   - `yt-dlp.exe`
   - `ffmpeg.exe`
3. Compila el instalador una única vez:
   ```powershell
   npm install
   npx tauri build
   ```
4. Instala el `.exe` / `.msi` generado en `src-tauri/target/release/bundle/`.

## 3. Publicar Ramas y Tag en GitHub
```bash
git push --all origin
git push --tags origin
```
