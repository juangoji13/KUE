# PRD-KUE.md — Especificación Maestra, Flujo Git, Vercel Híbrido y Orquestador Autónomo

> **INSTRUCCIÓN DE ARRANQUE AUTÓNOMO (LEER PRIMERO)**
> Al recibir este archivo, actúa de inmediato como **`kue-autonomous-conductor`**:
> 1. **Auto-instalación de Skills del Proyecto:** Crea automáticamente:
>    - `.agent/skills/kue-autonomous-conductor/SKILL.md` (reglas de la Sección 9).
>    - `.agent/skills/git-flow-guardian/SKILL.md` (reglas de la Sección 8).
>    - Verifica y activa `Engram` junto con el stack de skills: `Superpowers` (TDD), `Ponytail`, `Handoff`, `Caveman`, `anti-slop-design`, `Frontend Design`, `Design Engineering / Motion`, `Humanizer`, `zod-strict-schemas`, `web-audio-dsp` (Web Audio API / AudioWorklet) y `tauri-rust-best-practices`.
> 2. **Inicialización Git:** Antes de escribir código de aplicación, inicializa el repositorio con la rama base `main`, crea la rama de integración `develop`, y trabaja cada fase en su rama correspondiente (`chore/*`, `feature/*`, `release/*`) aplicando commits atómicos en formato Conventional Commits.
> 3. **Memoria Engram:** Ejecuta `engram_briefing` al iniciar y guarda un `engram_checkpoint` al aprobar cada fase.
> 4. **Ejecución en Un Solo Intento:** No te detengas a pedir confirmación entre fases. Ejecuta **Setup Git → Fase 1 → Fase 2 → Fase 3 → Fase 4 → Release v1.0.0** de corrido. Solo detente si falta una credencial externa crítica en `.env` o si un Quality Gate falla tras 3 intentos de autocorrección.

---

## 1. Visión del Producto e Identidad

* **Nombre:** `KUE`
* **Objetivo:** Aplicación de escritorio para Windows de uso personal, didáctico y recreativo para mezclar música en vivo buscando directamente online en **YouTube (sin anuncios)** y **Spotify Premium** (puente inteligente), con **2 decks expandibles a 4**, separación de **Stems**, atajos de teclado 100% personalizables, consumo mínimo de espacio en disco y **actualizaciones instantáneas sin reinstalar el `.exe`** (interfaz desplegada en Vercel).
* **Uso:** Exclusivamente local y personal (sin cuentas de terceros, sin servidores backend remotos, sin autenticación multi-usuario).
* **Logo en código (`src/components/KueLogo.tsx`):** SVG vectorial minimalista en código (sin PNG/JPG): plato circular geométrico con línea radial/aguja que rota y hace *snap* con física *spring* en `motion/react` + wordmark `KUE` en mayúsculas (`tracking-[0.2em]`), usando `currentColor`.

---

## 2. Sistema Visual Nocturno y Reglas Anti-Slop (Estrictas)

* **Paleta Nocturna Táctil (Cero fatiga visual de noche):**
  * Fondo principal: `#0B0B0C` (negro mate profundo).
  * Superficies / paneles de deck: `#141416` y divisores finos `1px solid #242428`.
  * Tipografía y controles principales: `#F5F5F7` (blanco nítido) y `#8E8E93` (gris secundario).
  * Color estrictamente funcional:
    * Deck A: `#F5F5F7` (blanco hielo) | Deck B: `#F59E0B` (ámbar cálido).
    * Deck C / D (al expandir a 4): `#60A5FA` (azul sobrio) / `#C084FC` (violeta sobrio).
    * Sync / Compatibilidad armónica: `#10B981` (verde esmeralda).
    * Grabación (`REC`) / Picos de saturación: `#EF4444` (rojo).
* **Patrones PROHIBIDOS (Falla el Quality Gate si aparecen):**
  * Cero brillos neón saturados, cero fondos con gradientes arcoíris, cero *pills* innecesarias y cero interfaces sobrecargadas tipo cabina espacial genérica.
  * Perillas rotatorias físicas (arrastrar arriba/abajo para ajustar, doble clic para centrar en `0`), faders con respuesta lineal precisa y tipografía tabular (`font-variant-numeric: tabular-nums`) para BPM, tiempo restante y pitch.
* **Animaciones 3D y Dinámicas (GPU 60fps con `motion/react`):**
  * **Expansión 2 Decks ↔ 4 Decks:** Transición espacial fluida en perspectiva que reacomoda los decks y waveforms sin cortes ni saltos de audio.
  * **Panel de Configuración y Key-Mapper (Volteo 180° / Cara B):** Al entrar a ajustes o mapeo de teclado, el panel gira en 3D revelando la matriz interactiva de atajos.
  * **Activación de Stems:** Transición física en los 4 botones de Stems (`Voz`, `Batería`, `Bajo`, `Melodía`) con respuesta inmediata de ganancia.

---

## 3. Arquitectura Técnica Híbrida (Vercel + Cascarón Nativo Tauri v2)

### 3.1 Modelo de Actualización Sin Reinstalar (Zero-Reinstall)
* **Cascarón Nativo (Instalación Única en Windows):** El ejecutable `.exe` de **Tauri v2** (Rust) se instala una sola vez en Windows y actúa exclusivamente como puente nativo local (`yt-dlp`, `ffmpeg`, worker de Stems, SQLite y gestión de `/temp-audio`).
* **Interfaz Viva en Vercel:** El frontend (React + TypeScript + Vite + Tailwind CSS) se despliega automáticamente en **Vercel** conectado al repositorio de GitHub:
  * Push/merge a `main` → despliegue automático a producción en Vercel (~30s). La próxima vez que se abre KUE en Windows, carga automáticamente la versión nueva sin tocar el `.exe`.
  * En desarrollo local (`npm run tauri dev`), Tauri carga `http://localhost:5173` con Hot Reload instantáneo.
* **Seguridad IPC Remota en Tauri v2 (Obligatoria):**
  * Configurar `src-tauri/capabilities/default.json` con el bloque `remote.urls` restringido **exclusivamente** al dominio de producción en Vercel (`https://<TU_PROYECTO>.vercel.app/*`) y `http://localhost:5173/*` en dev, evitando que cualquier otro sitio pueda invocar comandos de Rust.
  * Configurar `vercel.json` con *rewrites* SPA (`/(.*) -> /index.html`) para soportar rutas y callbacks OAuth sin errores 404.
  * Incluir pantalla de estado limpia en caso de abrir el `.exe` sin conexión a internet (con botón de reintento).
* **Variables de Entorno (Vercel + Local):**
  * Todas las variables del frontend (`VITE_SPOTIFY_CLIENT_ID`, `VITE_SPOTIFY_REDIRECT_URI`, `VITE_APP_URL`) se gestionan directamente desde el panel de **Environment Variables de Vercel** (y `.env.local` en desarrollo).
  * En `src-tauri/tauri.conf.json`, la URL de producción apunta a `VITE_APP_URL` definida en el build del cascarón único. Nunca se suben secretos al repositorio.

### 3.2 Motor de Audio y Fuentes Online
* **Salida de Audio Única:** Enrutamiento limpio hacia el dispositivo de salida principal de Windows (Master único, sin complejidad de pre-escucha dividida).
* **Motor DSP en Tiempo Real:** **Web Audio API + `AudioWorklet`**:
  * EQ de 3 bandas (`Low`, `Mid`, `High`) con botones `Kill` instantáneos.
  * Filtro bipolar por deck (`Low-Pass` a la izquierda / `High-Pass` a la derecha).
  * Control de Tempo/Pitch con **Key Lock** (mantiene la tonalidad vocal al cambiar el BPM).
  * Crossfader central con curva seleccionable (suave / corte rápido) + faders de volumen por canal.
  * Waveforms interactivas en `<canvas>` a 60fps con **Beatgrid visual** y zoom.
  * Grabador de Master (`REC`) que exporta el set directamente a WAV/MP3 en la carpeta elegida.
* **Puente Online (YouTube + Spotify Premium):**
  * **YouTube sin anuncios:** Sidecar local (`yt-dlp` + `ffmpeg`) invocado desde Rust para buscar y obtener el stream de audio limpio sin anuncios.
  * **Spotify Premium (Puente Inteligente):** Conexión OAuth PKCE con Spotify Web API (usando el `VITE_SPOTIFY_CLIENT_ID` desde Vercel) para navegar tus playlists, buscar temas y ver carátulas/metadata; al cargar un tema al deck, el puente Rust resuelve automáticamente el audio limpio equivalente para procesarlo con el 100% del motor DSP.
* **Política Estricta de Espacio en Disco (Caché Efímera):**
  * **Cero acumulación:** Los archivos de audio descargados y los Stems generados viven en una carpeta temporal (`/temp-audio`) con límite estricto (máx. `300 MB` LRU) y **se eliminan automáticamente al descargar la canción del deck o al cerrar la app**.
  * **Base de Datos SQLite (solo KBs):** Guarda únicamente metadata ligera persistente en local: BPM detectado, tonalidad (Camelot), tus 8 Hot Cues por canción, loops guardados, historial de mezclas y tus perfiles de atajos de teclado.

---

## 4. Separación de Stems en Vivo (4 Bandas)

* **Bandas:** `Voz` (Vocals), `Batería` (Drums), `Bajo` (Bass) y `Melodía` (Other).
* **Flujo bajo demanda:** Cada deck tiene un botón **`Stems`**. Al activarlo en la canción cargada, un worker local ligero (modelo ONNX cuantizado / Demucs ligero vía sidecar) separa las 4 pistas en segundo plano mostrando una barra de progreso limpia sin detener la reproducción actual.
* **Control en mezcla:** Una vez listos, aparecen 4 controles de volumen/mute sincronizados al milisegundo con el deck principal. Al cambiar de canción o cerrar la app, los archivos temporales de Stems se borran automáticamente para no ocupar disco.

---

## 5. Modo Didáctico y Key-Mapper Personalizable

* **Ayudas Didácticas (Activables/Desactivables):**
  * **Detección automática de BPM y Tonalidad (Rueda Camelot):** Al cargar un tema en el Deck B, si su tonalidad combina armónicamente con el Deck A, se ilumina un indicador verde discreto (`Armónica`).
  * **Botón `SYNC`:** Iguala automáticamente el BPM y alinea el beatgrid entre decks.
  * **Auto-Loops:** Botones rápidos `1/2`, `1`, `2`, `4`, `8` tiempos y `8 Hot Cues` por deck.
* **Editor de Atajos de Teclado (Key-Mapper):**
  * Incluye un preset cómodo de fábrica para teclado estándar (Play/Pause, Sync, Crossfader izq/der, EQ Kills, Hot Cues 1-8, Stems Mute y cambio 2↔4 decks).
  * **Modo Aprendizaje ("Mapear tecla"):** Haces clic en cualquier control de la interfaz, presionas la tecla o combinación deseada y se guarda al instante en SQLite.

---

## 6. Esquema de Base de Datos Local (SQLite)

1. `tracks_meta` (`id PK`, `source IN ('youtube','spotify','local')`, `external_id UNIQUE`, `title`, `artist`, `duration_sec`, `bpm`, `musical_key`, `camelot_code`, `last_played_at`)
2. `hot_cues` (`id PK`, `track_id FK`, `slot INTEGER CHECK(slot BETWEEN 1 AND 8)`, `position_sec REAL`, `label TEXT`, `color TEXT`)
3. `saved_loops` (`id PK`, `track_id FK`, `start_sec REAL`, `end_sec REAL`, `beats INTEGER`)
4. `key_bindings` (`action_id PK`, `key_combo TEXT UNIQUE`, `deck_index INTEGER`, `updated_at`)
5. `app_settings` (`key PK`, `value TEXT`) — incluye `max_cache_mb` (default `300`), `deck_mode` (`2` o `4`), `didactic_hints` (`true`).

---

## 7. Plan de Ejecución por Fases, Ramas Git y Quality Gates

* **Setup Inicial (`chore/project-bootstrap` → `develop`):**
  * Configurar `.gitignore` estricto (bloquear `.env`, `.env.local`, carpeta `/temp-audio`, binarios sidecar descargados, archivos locales de Engram, `target/`, `node_modules/`), `.env.example`, `vercel.json`, ramas `main` y `develop`, y crear las skills en `.agent/skills/`.
* **Fase 1 (`feature/tauri-audio-core` → `develop`):**
  * Scaffold Tauri v2 (con `capabilities` remotas para Vercel y pantalla de fallback offline) + React/Vite/Tailwind + SQLite local + `KueLogo.tsx`.
  * Motor Web Audio API (`AudioWorklet`): 2 decks base, Play/Pause, Crossfader, EQ 3 bandas + Kill, Filtro bipolar, Pitch con Key Lock, salida única Master y grabador `REC`.
  * *Gate 1:* Tests unitarios (Vitest) para cálculos de BPM, compatibilidad Camelot y curvas de crossfader en verde; `npm run build` (listo para Vercel) y `cargo check` sin errores.
* **Fase 2 (`feature/online-bridge-cache` → `develop`):**
  * Integración Rust sidecar con `yt-dlp`/`ffmpeg` (búsqueda y streaming YouTube sin anuncios) + Spotify Web API PKCE (playlists y buscador con puente inteligente).
  * Gestor de caché efímera LRU (límite 300 MB + limpieza automática al descargar deck y al cerrar la app).
  * *Gate 2:* Validación Zod de respuestas de búsqueda + test automatizado verificando que la limpieza de `/temp-audio` elimina archivos huérfanos.
* **Fase 3 (`feature/stems-4decks-didactic` → `develop`):**
  * Expansión fluida `2 Decks ↔ 4 Decks`, Beatgrid + Waveforms a 60fps, 8 Hot Cues, Auto-Loops, botón `SYNC`, indicador de mezcla armónica y worker local de separación de **Stems (4 bandas)** con limpieza temporal.
  * *Gate 3:* Sincronización exacta de Stems con el reloj del deck y tests de persistencia de Hot Cues/Loops en SQLite pasando al 100%.
* **Fase 4 (`feature/keymapper-nocturnal-ui` → `develop`):**
  * Editor interactivo de atajos de teclado (Key-Mapper) guardado en SQLite + estética nocturna mate completa + transiciones 3D (expansión 2↔4 decks, Cara B 180° en Configuración/Atajos).
  * *Gate 4:* Auditoría `anti-slop-design` aprobada (cero neón barato, cero pills innecesarias, controles táctiles limpios), verificación de `capabilities` remotas de Vercel, suite completa de tests y build final (Web Vercel + cascarón Windows) en verde.
* **Cierre de Versión (`release/v1.0.0` → `main` + `develop`):**
  * Documentación de instalación única (`docs/readme-setup`: cómo conectar el repo a Vercel, configurar `VITE_SPOTIFY_CLIENT_ID` en Vercel, compilar el `.exe` cascarón una única vez y colocar `yt-dlp`/`ffmpeg`), tag `v1.0.0` en `main` y sincronización en `develop`.

---

## 8. Skill Guardiana de Git y GitHub (`git-flow-guardian`)

El agente debe crear `.agent/skills/git-flow-guardian/SKILL.md` aplicando estrictamente este modelo de ramas conectado al ciclo de despliegues de Vercel:

| Rama | Propósito | Origen | Destino | Despliegue Vercel |
| :--- | :--- | :--- | :--- | :--- |
| `main` | Producción estable, etiquetada con SemVer (`v1.0.0`). **Prohibido commitear directo.** | `release/*`, `hotfix/*` | — | **Producción automática** (actualiza KUE al instante) |
| `develop` | Integración continua del proyecto. | `main` | `release/*` | Preview automático |
| `feature/*` | Nuevas funcionalidades (1 rama por fase/módulo). | `develop` | `develop` | Preview automático |
| `release/*` | Preparación, QA y congelación de nueva versión. | `develop` | `main` y `develop` | Preview automático |
| `hotfix/*` | Correcciones urgentes en producción. | `main` | `main` y `develop` | Preview → Producción |
| `bugfix/*` | Solución de errores detectados en desarrollo. | `develop` | `develop` | Preview automático |
| `chore/*` | Mantenimiento, dependencias, configuración y tooling. | `develop` | `develop` | Preview automático |
| `docs/*` | Cambios exclusivos en documentación (`README.md`, `PRD-KUE.md`). | `develop` | `develop` | — |

### Reglas Obligatorias de Commits y Seguridad Git
1. **Conventional Commits:** `<tipo>(<alcance>): <descripción corta en imperativo>` (`feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`).
2. **Merges limpios:** Integrar `feature/*`, `bugfix/*`, `chore/*` y `docs/*` a `develop` con `--no-ff`.
3. **Cero secretos ni binarios pesados en Git:** Verificar antes de cada commit que nunca se suban `.env`, `.env.local`, tokens de Spotify, `/temp-audio` ni ejecutables pesados.
4. **Higiene de GitHub:** Incluir `.github/workflows/ci.yml` para correr tests y build en cada push/PR a `develop` y `main`.

---

## 9. Protocolo del Orquestador (`kue-autonomous-conductor`)

1. **Auto-bootstrap:** Al leer este PRD, crea `.agent/skills/kue-autonomous-conductor/SKILL.md` y `.agent/skills/git-flow-guardian/SKILL.md` en la rama `chore/project-bootstrap`.
2. **Memoria Engram:** Usa `engram_briefing` al arrancar, `engram_recall` antes de cada fase y `engram_checkpoint` tras aprobar cada Quality Gate.
3. **Delegación disciplinada:** Aplica `Superpowers` (TDD obligatorio en cálculos de BPM/Camelot/Audio), `Ponytail` (cambios mínimos precisos), `anti-slop-design` + `Design Engineering / Motion` + `Humanizer` en la UI nocturna, y `Caveman` + `Handoff` para reportes internos compactos.
4. **Autonomía total:** Ejecuta desde el Setup Git hasta el tag `v1.0.0` en `main` sin detenerte entre fases, entregando el árbol de ramas/commits listos para `git push --all origin && git push --tags origin` y despliegue automático en Vercel.