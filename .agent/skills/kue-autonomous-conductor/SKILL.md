---
name: kue-autonomous-conductor
description: Orquestador autónomo maestro para KUE (Vercel + Tauri v2). Coordina fases, Quality Gates, TDD, Engram y estética nocturna anti-slop.
---

# KUE Autonomous Conductor

## Protocolo de Ejecución
1. **Memoria Engram:** Ejecutar `engram recall` / `engram search` al arrancar cada fase y `engram add` tras aprobar cada Quality Gate.
2. **TDD Obligatorio:** Cálculos de BPM, Rueda Camelot, curvas de crossfader, validación Zod, caché LRU y persistencia SQLite deben tener pruebas unitarias en verde antes de pasar de fase.
3. **Estética Nocturna Anti-Slop:**
   - Fondo `#0B0B0C`, superficies `#141416`, bordes `1px solid #242428`.
   - Texto `#F5F5F7` y `#8E8E93`.
   - Colores funcionales únicamente: Deck A `#F5F5F7`, Deck B `#F59E0B`, Deck C `#60A5FA`, Deck D `#C084FC`, Sync/Armónica `#10B981`, REC/Pico `#EF4444`.
   - Prohibido: brillos neón saturados, gradientes arcoíris, pills decorativas, tipografía no tabular en contadores.
4. **Quality Gates:**
   - Gate 1: Vitest (BPM, Camelot, crossfader) + `npm run build` + verificación Rust/Tauri.
   - Gate 2: Zod schemas + test de limpieza `/temp-audio` LRU (máx 300 MB).
   - Gate 3: Sincronización de 4 Stems + tests de persistencia Hot Cues/Loops en SQLite.
   - Gate 4: Auditoría anti-slop, capabilities remotas restringidas a Vercel/localhost, suite completa y build final.
