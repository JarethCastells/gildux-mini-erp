# GILDUX Restoration Gallery — Atelier Mini ERP (Querétaro)

Mini ERP en tiempo real con estética **Atelier Luxury** (Obsidiana cálida `#0B0A09`, latón cepillado `#C9A46A`, tipografía editorial `Cormorant Garamond` + `Plus Jakarta Sans` + `JetBrains Mono`), diseñado a medida para **GILDUX Restoration Gallery** (`https://gildux.mx/`) operando **3 sucursales en Querétaro** y **1 Taller Central único** en Sucursal Juriquilla.

---

## Documentación Completa para el Equipo (Handoff)

Si acabas de recibir este proyecto para continuarlo, empieza aquí:

- **[docs/GILDUX_MiniERP_Entrega_Completa.pdf](docs/GILDUX_MiniERP_Entrega_Completa.pdf)** — **PDF Maestro Completo** (portada, capturas reales en escritorio y móvil, arquitectura, 17 tablas SQLite, endpoints, respaldos y lista priorizada de mejoras para producción).
- **[backups/](backups/)** — Respaldos reales incluidos (`gildux_erp_backup.sqlite` y `gildux_erp_backup.json`).

Documentos Markdown complementarios:
1. **[docs/HANDOFF.md](docs/HANDOFF.md)** — Guía maestra de entrega: reglas de negocio, arranque rápido, credenciales de prueba, mapa de archivos y backlog priorizado.
2. **[docs/ARQUITECTURA.md](docs/ARQUITECTURA.md)** — Arquitectura técnica, esquema de las 17 tablas SQLite, eventos WebSocket y matriz de permisos por rol.
3. **[docs/API_REFERENCE.md](docs/API_REFERENCE.md)** — Referencia completa de todos los endpoints REST agrupados por módulo.
4. **[docs/GUIA_DESPLIEGUE_OPENWA.md](docs/GUIA_DESPLIEGUE_OPENWA.md)** — Despliegue en producción (PM2/Nginx), conexión con OpenWA (`@open-wa/wa-automate`) y respaldos.
5. **[ROADMAP.md](ROADMAP.md)** — Historial detallado de las 13 fases construidas y próximas mejoras.

---

## Inicio Rápido

```bash
npm run install:all
npm run build
npm start
```

Abre **http://localhost:4000** (desarrollo con hot-reload: `npm run dev` | pruebas automatizadas: `npm test`).

### Cuentas Demo Precargadas
- **Administrador**: `admin@gildux.mx` / `gildux2026`
- **Taller Juriquilla**: `taller@gildux.mx` / `taller2026`
- **Plaza El Puente**: `puente@gildux.mx` / `puente2026`
- **Antea / Jurica**: `antea@gildux.mx` / `antea2026`
