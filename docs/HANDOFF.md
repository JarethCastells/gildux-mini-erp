# Guía de Entrega (Handoff) — GILDUX Restoration Gallery Mini ERP

Bienvenido al repositorio del **Mini ERP Multi-Sucursal de GILDUX Restoration Gallery (Querétaro)**. Este documento reúne todo lo que necesitas para levantar el proyecto en menos de 2 minutos, entender las reglas reales del negocio y continuar el desarrollo sin fricción.

---

## 1. Contexto del Negocio (Reglas Críticas)

El sistema fue diseñado tras analizar `https://gildux.mx/` y los requerimientos operativos reales de la tienda:

1. **3 Sucursales en Querétaro, pero SOLO 1 Taller Central**:
   - **Sucursal Juriquilla (`juriquilla`)**: **ÚNICA sucursal con Taller Central** (`has_workshop = 1`) y punto de recepción de envíos nacionales por paquetería.
   - **Sucursal Plaza El Puente (`plaza-el-puente`)**: Recepción y entrega al cliente (sin taller).
   - **Sucursal Antea / Jurica (`antea`)**: Recepción y entrega al cliente (sin taller).
   - Todas las piezas dejadas en Plaza El Puente o Antea deben trasladarse al **Taller Central Juriquilla** y luego regresar a la sucursal donde las recogerá el cliente.
2. **Pedidos Multi-Prenda con Entregas Parciales**:
   - Un mismo folio (ej. `#0047`) puede contener varias prendas (zapatos, chamarra, camisa, bolso, etc.).
   - Si el cliente recoge 1 prenda, el ticket cambia automáticamente a **`entrega_parcial` (ABIERTO)** y **solo se cierra (`cerrado`)** cuando la última prenda del ticket se marca como `entregado`.
   - Esta regla vive en `recalcOrderStatus()` dentro de `server/src/db.js`.
3. **Sincronización en Tiempo Real**:
   - Todas las sucursales comparten el estado en vivo mediante **WebSockets (`/ws`)**: nuevos pedidos (mostrador o portal web), cambios de estatus, entregas parciales, chat interno, valijas de traslado, ventas Ledernov y alertas.
4. **Alertas, Correo y WhatsApp (OpenWA)**:
   - Un worker en segundo plano escanea cada 5 minutos pedidos vencidos o sin actividad (>24 h) y dispara alertas con acciones rápidas: *"Pedir +2 días"*, *"Tu pedido está listo"* y *"Gracias por tu preferencia"*.
   - Integra cliente HTTP para **OpenWA** (`@open-wa/wa-automate`) con respaldo automático a enlaces directos `https://wa.me/...`.

---

## 2. Arranque Rápido (Local)

### Requisitos
- **Node.js v22+** (probado en Node `v24.13.1`; usa `node:sqlite` nativo, **no requiere instalar PostgreSQL, MySQL ni compilar binarios nativos**).

### Instalación y Ejecución
```bash
# 1. Instalar dependencias (raíz, server y client)
npm run install:all

# 2. Compilar el frontend de producción
npm run build

# 3. Iniciar el servidor completo (API + WebSocket + Frontend en http://localhost:4000)
npm start
```

Para desarrollar con recarga automática (Vite en `:5173` con proxy hacia API en `:4000`):
```bash
npm run dev
```

Para ejecutar las pruebas automatizadas (con el servidor corriendo en `:4000`):
```bash
npm test
```

---

## 3. Credenciales de Prueba (Login Real)

Las cuentas se crean automáticamente al iniciar la base de datos SQLite (`server/data/gildux_erp.sqlite`) con contraseñas hasheadas con `scrypt`:

| Rol | Correo | Contraseña | Sucursal Asignada | Permisos Principales |
| :--- | :--- | :--- | :--- | :--- |
| **Administrador General** | `admin@gildux.mx` | `gildux2026` | Todas (libre cambio) | Acceso total: 15 módulos, usuarios, OpenWA, reportes, respaldos |
| **Maestro de Taller** | `taller@gildux.mx` | `taller2026` | Juriquilla *(fija)* | Taller, pedidos, QC, fotos Antes/Después, garantías, envíos, chat |
| **Recepción Sucursal** | `puente@gildux.mx` | `puente2026` | Plaza El Puente *(fija)* | Mostrador, entregas parciales, cobros, citas, CRM, Ledernov, PreLoved, corte de caja |
| **Recepción Sucursal** | `antea@gildux.mx` | `antea2026` | Antea / Jurica *(fija)* | Igual que Plaza El Puente |

> El **Portal Público del Cliente** (rastreo por folio `?track=0047`, cotizador y registro web) es accesible **sin iniciar sesión** desde el botón *"Portal del Cliente"* en la pantalla de Login.

---

## 4. Estructura del Proyecto

```text
Proyecto_minierp/
├── package.json                     # Scripts raíz (dev, build, start, test, install:all)
├── README.md                        # Índice general del proyecto
├── ROADMAP.md                       # Historial de fases completadas (1–13) y siguientes
├── docs/
│   ├── HANDOFF.md                   # Esta guía de onboarding
│   ├── ARQUITECTURA.md              # Esquema SQLite (17 tablas), WebSockets y permisos
│   ├── API_REFERENCE.md             # Documentación de todos los endpoints REST
│   └── GUIA_DESPLIEGUE_OPENWA.md    # Despliegue en producción y conexión con OpenWA
├── server/
│   ├── data/gildux_erp.sqlite       # Base de datos SQLite autogenerada con datos demo
│   ├── src/
│   │   ├── index.js                 # Servidor Express 5 + WebSocket (/ws) + Worker alertas
│   │   ├── db.js                    # Esquema SQLite, migraciones seguras, seed y auth crypto
│   │   └── notifications.js         # Motor OpenWA, plantillas editables y links wa.me
│   └── test/
│       └── api.test.js              # Pruebas automatizadas con node --test
└── client/
    ├── index.html                   # Fuentes editoriales (Cormorant Garamond, Plus Jakarta Sans, JetBrains Mono)
    └── src/
        ├── index.css                # Sistema de diseño "Atelier Luxury" (Obsidiana + Latón)
        ├── App.jsx                  # Shell adaptativo (Login, Sidebar agrupado, Drawer móvil, Campana Notificaciones)
        ├── lib/
        │   ├── api.js               # Cliente REST con headers de sesión/rol + Web Audio chime
        │   └── permissions.js       # Matriz ROLE_PERMISSIONS y validaciones (LIMITS)
        └── components/
            ├── LoginView.jsx                # Pantalla de acceso split-screen editorial
            ├── DashboardView.jsx            # Panel ejecutivo editorial + pulso de 3 sucursales
            ├── OrderDetailModal.jsx         # Detalle multi-prenda, entregas parciales, fotos, pagos, QC, garantías, timeline
            ├── NewOrderModal.jsx            # Alta de ticket multi-prenda con validaciones
            ├── PrintableTicketModal.jsx     # Comprobante con QR offline + Etiquetas recortables de taller
            ├── WorkshopBoard.jsx            # Kanban de Taller Central + Valijas de Traslado
            ├── AlertsNotificationsView.jsx  # Alertas, Worker, diagnóstico OpenWA y editor de plantillas
            ├── ShipmentsView.jsx            # Envíos nacionales por paquetería hacia Juriquilla
            ├── LedernovPosView.jsx          # Catálogo e inventario Ledernov + Punto de venta
            ├── PreLovedView.jsx             # Boutique de piezas de lujo PreLoved verificadas
            ├── CashRegisterView.jsx         # Corte de caja diario por sucursal
            ├── ReportsView.jsx              # Reportes ejecutivos + exportación CSV
            ├── CustomersCrmView.jsx         # Directorio CRM con nivel VIP e historial
            ├── CalendarView.jsx             # Calendario mensual de entregas y citas
            ├── AuditLogView.jsx             # Bitácora en vivo + respaldos JSON/SQLite
            ├── BranchChatView.jsx           # Chat en tiempo real entre sucursales
            ├── BranchesView.jsx             # Directorio y edición de las 3 sucursales
            ├── SettingsView.jsx             # Preferencias de sonido/toasts, sesión y gestión de usuarios
            ├── CustomerPortalView.jsx       # Portal público (Rastreo, Cotizador interactivo y Pedido Web)
            └── GilduxLogo.jsx               # Emblema SVG simétrico con IDs únicos (useId)
```

---

## 5. Backlog Recomendado para Continuar (Qué Sigue)

El MVP completo (Fases 1–13 + Autenticación + UI Editorial Atelier) ya está operativo y probado. Los próximos pasos de mayor valor para llevarlo a producción real son:

1. **Middleware de autorización estricto en Backend**: actualmente los permisos se aplican en frontend (`ROLE_PERMISSIONS`) y el backend valida sesiones en `/api/auth/me`. Recomendado agregar un middleware `requireAuth` / `requireRole(['administrador'])` en las rutas administrativas (`POST /api/users`, `PATCH /api/settings`, `GET /api/system/backup/*`).
2. **Envío real de correos SMTP (Nodemailer / Resend)**: en `server/src/notifications.js`, conectar un proveedor SMTP real (Gmail App Password, Resend o Postmark) cuando `channel === 'email'`.
3. **Conectar instancia real de OpenWA**: seguir `docs/GUIA_DESPLIEGUE_OPENWA.md` para vincular el WhatsApp oficial de GILDUX Querétaro.
4. **Fase 14 del Roadmap**:
   - Resumen ejecutivo diario formateado listo para copiar/enviar por WhatsApp a dirección desde `ReportsView.jsx`.
   - Filtros por sucursal de origen y categoría dentro de `WorkshopBoard.jsx`.
5. **Almacenamiento externo de fotos (opcional)**: hoy las fotos "Antes y Después" se comprimen a JPEG y se guardan en SQLite (`item_photos.data_url`). Si el volumen supera miles de fotos, migrar a disco (`server/uploads/`) o Cloudflare R2 / S3.
