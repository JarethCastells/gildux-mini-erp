# Roadmap de Avances — Mini ERP GILDUX Restoration Gallery

## Fase 1 (Completada)
- Análisis visual y funcional de `https://gildux.mx/` (identidad Dark Luxury: `#1E1E1E`, `#A8844F`, tipografía Cinzel/Roboto, servicios y sucursales de Querétaro).
- Backend Node.js + Express + `node:sqlite` + WebSockets (`/ws`) en tiempo real.
- Gestión de 3 sucursales en Querétaro (Juriquilla como Taller Central único, Plaza El Puente y Antea).
- Pedidos multi-prenda con entregas parciales (ej. `#0047`: el ticket queda en `entrega_parcial` abierto hasta entregar la última pieza).
- Tablero de Logística y Taller Central Juriquilla.
- Motor de alertas inteligentes (vencidos, sin atender >24h, por vencer, listos) con acciones rápidas ("Pedir +2 días", "Pedido listo", "Gracias por tu preferencia").
- Capa de integración OpenWA (WhatsApp) + enlace `wa.me` + registro de correos.
- Chat interno en tiempo real entre sucursales con menciones clicables a folios.
- Portal Público del Cliente (rastreo por folio y alta de pedidos en línea).

## Fase 2 (Completada)
- Generador de ticket imprimible / comprobante con código QR offline (`?track=<folio>`) para rastreo rápido en el Portal del Cliente.
- Carga de fotografías "Antes y Después" por artículo en el Taller Central Juriquilla con compresión automática, vista ampliada (lightbox) y visibilidad en el Portal del Cliente.
- Registro de pagos parciales / abonos y botón de liquidación de saldo directamente desde el detalle del ticket con historial sincronizado en tiempo real.

## Fase 3 (Completada)
- Monitor automático en segundo plano (worker cada 5 minutos + escaneo manual bajo demanda) para alertas periódicas sincronizadas vía WebSocket.
- Diagnóstico y prueba de conexión en vivo contra servidor OpenWA (`/api/openwa/test`) mostrando latencia, estado de sesión y respaldo automático a WhatsApp Web.
- Módulo de Envíos Nacionales por Paquetería (`DHL`, `Estafeta`, `FedEx`, `UPS`, `99minutos`) con recepción centralizada en Sucursal Juriquilla (Taller Central), flujo visual de 5 etapas y envío rápido de guía por WhatsApp.

## Fase 4 (Completada)
- Catálogo e inventario en tiempo real de productos de cuidado **Ledernov** (12 productos clave de `gildux.mx/tienda/`) con ajuste rápido de stock, alertas de inventario bajo y Punto de Venta en mostrador vinculado opcionalmente a folios de pedidos.
- Módulo de **Reportes Ejecutivos por Sucursal**: ingresos combinados (servicios + tienda Ledernov), saldos por cobrar, cumplimiento de entregas, desglose por las 3 sucursales de Querétaro, distribución por categoría de restauración, métodos de pago y exportación a CSV.

## Fase 5 (Completada)
- **Directorio CRM de Clientes** (`Clientes CRM`): agregación automática de historial de tickets, piezas restauradas, gasto acumulado (servicios + Ledernov), clasificación VIP automática, saldo pendiente, folios clicables y contacto rápido por WhatsApp/Correo.
- **Roles por Sucursal y Bitácora de Auditoría en Tiempo Real** (`Auditoría`): selector de rol activo (*Administrador General*, *Maestro de Taller Juriquilla*, *Recepción Sucursal*), trazabilidad automática de movimientos en SQLite (`audit_logs`) y transmisión en vivo vía WebSocket con filtros por rol y sucursal.

## Fase 6 (Completada)
- **Calendario de Entregas y Citas en Sucursales** (`Calendario & Citas`): agenda mensual interactiva con fechas promesa de entrega de pedidos y tabla `appointments` en SQLite para citas de valoración/recepción en las 3 sucursales sincronizada en tiempo real.
- **Suite de pruebas automatizadas de API** (`npm test` con `node --test` en `server/test/api.test.js`, 4/4 pasando) + **Guía completa de instalación y conexión OpenWA** en `README.md`.

## Fase 7 (Completada)
- **Corte de Caja Diario por Sucursal** (`Corte de Caja`): consolidado diario de cobros en efectivo, tarjeta y transferencia SPEI sumando abonos de servicios, tienda Ledernov y boutique PreLoved, con cierre de turno, cálculo automático de diferencias e historial auditado en SQLite (`cash_closings`).
- **Boutique de Artículos PreLoved** (`Boutique PreLoved`): vitrina de piezas de lujo verificadas y restauradas por GILDUX (`preloved_items`), ubicación por sucursal en Querétaro, certificado de autenticidad y registro de venta sincronizado en tiempo real.

## Fase 8 (Completada)
- **Manifiesto de Valijas de Traslado (Sucursales ↔ Taller Central Juriquilla)**: nueva tabla `transfer_bags` en SQLite, armado de lotes de piezas con mensajero asignado desde **Taller & Logística**, actualización automática de estatus en tránsito y botón **"Confirmar Recepción"** que mueve todas las piezas de la valija al taller o a sucursal de entrega en un clic.
- **Respaldo Descargable de Base de Datos**: nuevos endpoints `/api/system/backup/json` (snapshot completo de las 13 tablas) y `/api/system/backup/sqlite` (descarga directa del archivo `.sqlite`), accesibles desde el módulo **Auditoría**.

## Fase 9 (Completada)
- **Cotizador Interactivo en el Portal Público del Cliente** (`Cotizador`): calculadora con precios estimados reales por categoría (calzado/sneakers, bolsos, chamarras, prendas, piel y tapicería), opción de tratamiento de piel exótica/alta gama (+20%), resumen multi-pieza con tiempo estimado en taller, envío directo por WhatsApp y botón **"Convertir en Pedido Web"** que prellena el formulario de registro.
- **Exportación CSV de Pedidos y Filtro por Prioridad**: selector rápido de prioridad (`VIP`, `Urgente`, `Normal`), etiquetas visuales de prioridad por folio y exportación CSV de los tickets filtrados desde **Pedidos & Tickets**.

## Fase 10 (Completada)
- **Editor de Plantillas de Mensajes WhatsApp / Correo**: personalización en vivo desde **Alertas & OpenWA** para las 5 plantillas (*Pedido Listo*, *Entrega Parcial*, *Pedir +Tiempo*, *Gracias por tu preferencia* y *Guía de Envío*) con variables dinámicas (`{{cliente}}`, `{{folio}}`, `{{sucursal}}`, `{{piezas}}`, `{{dias}}`, `{{paqueteria}}`, `{{guia}}`) y botón de restauración a valores predeterminados.
- **Control de Garantías y Retrabajos en Taller Central**: nuevas columnas `warranty_count` / `warranty_reason` en `order_items`, endpoint `POST /api/items/:id/warranty` y botón **"Garantía / Retrabajo"** en piezas entregadas para reingresarlas sin costo al **Taller Central Juriquilla**, reabriendo el ticket con trazabilidad en auditoría y etiqueta `Garantía #N`.

## Fase 11 (Completada)
- **Alertas Sonoras Discretas y Contador de Mensajes No Leídos en Chat**: tono sintetizado con Web Audio API (sin archivos externos) con interruptor de sonido en la barra superior para nuevos pedidos y mensajes entrantes, más insignia de mensajes no leídos en **Chat Sucursales** que se limpia automáticamente al abrir el chat.
- **Línea de Tiempo Detallada por Ticket**: nuevo endpoint `GET /api/orders/:id/timeline` y panel cronológico dentro del detalle del pedido que consolida creación, abonos, notificaciones enviadas, auditoría de entregas parciales/garantías y cierre.

## Fase 12 (Completada)
- **Checklist de Control de Calidad (QC) en Taller Central Juriquilla**: columna `qc_checks_json` en SQLite (`order_items`) y barra interactiva de 4 puntos en cada prenda (*Limpieza*, *Hidratación*, *Color / Acabado*, *Cubrepolvo GILDUX*) sincronizada en tiempo real con sello **`✓ QC Aprobado 4/4`**.
- **Atajos de Teclado Rápidos para Mostrador**: `/` enfoca al instante la búsqueda global de folios y clientes, `Alt+N` abre el modal de Nuevo Pedido y `Esc` cierra modales activos.

## Fase 13 (Completada)
- **Etiquetas Individuales por Prenda (Tags de Taller)**: dentro del modal imprimible (`Ticket / QR`) ahora puedes alternar entre **Comprobante Cliente** y **Etiquetas Taller**, generando 1 etiqueta recortable con código QR por cada artículo del pedido (`PIEZA 1 DE 3`, folio, cliente, sucursal de entrega, fecha promesa y servicio) para evitar extravíos en el Taller Central Juriquilla.
- **Filtros Avanzados en Historial de Notificaciones**: filtro por canal (`Todos`, `WhatsApp`, `Correo`) y búsqueda instantánea por folio, cliente o texto dentro de **Alertas & OpenWA**.

## Fase 14 (Completada)
- **Resumen Ejecutivo Diario listo para WhatsApp / Correo**: nuevos botones **Copiar Resumen** y **Enviar WhatsApp** en `ReportsView.jsx` generando un corte gerencial formateado de las 3 sucursales, saldos por cobrar, carga del Taller Juriquilla y alertas de stock Ledernov.
- **Filtros por Sucursal de Origen y Categoría en el Tablero del Taller Central** (`WorkshopBoard.jsx`) para priorizar piezas de Plaza El Puente, Antea o Juriquilla y por tipo de artículo.
- **Optimización de Rendimiento (`React.lazy` + `Suspense`)**: code-splitting de 14 módulos secundarios en `App.jsx`, reduciendo el bundle principal de 504 KB a 376 KB (0 advertencias de Vite).

## Fase 15 (Completada)
- **Middleware de Autorización Backend (`requireAuth` / `requireRole`)**: protección real a nivel API en rutas administrativas (`/api/users`, `/api/settings`, `PATCH /api/branches/:id`, `PATCH /api/products/:id`, `/api/system/backup/*`), respondiendo `401` sin sesión y `403` para roles sin privilegios; enlaces de respaldo autenticados con `?token=`.
- **Gestión Completa de Usuarios y Cambio de Contraseña**: nuevos endpoints `PATCH /api/users/:id` (activar/desactivar cuentas con revocación de sesión) y `POST /api/auth/change-password`, integrados en `SettingsView.jsx`.
- **Pruebas Automatizadas RBAC** (`npm test`: **5/5 pruebas pasando**).

## Fase 16 (Completada)
- **Almacenamiento de Fotos Antes/Después en Disco (`server/uploads/`)**: las imágenes subidas en `POST /api/items/:id/photos` ahora se guardan como archivos físicos en disco servidos vía `/uploads/*` (manteniendo SQLite ligero), con limpieza automática del archivo físico al eliminar fotos o pedidos.
- **Pruebas E2E de Mutación** (`npm test`: **6/6 pruebas pasando**): valida creación de pedido multi-prenda, carga y descarga HTTP 200 de foto en disco, entrega parcial manteniendo el ticket abierto (`entrega_parcial`), entrega final con cierre automático (`cerrado`) y limpieza.

## Fase 17 (Completada)
- **Módulo de Envío de Correo SMTP Real (`nodemailer`)**: integrado en `server/src/notifications.js` con plantilla HTML de marca GILDUX (estética oscura/latón), lectura de configuración desde `settings` o variables `SMTP_*`, diagnóstico administrativo `POST /api/smtp/test` (protegido por RBAC) y respaldo automático en bitácora si el servidor SMTP está sin conexión.
- **Panel SMTP en Frontend (`AlertsNotificationsView.jsx`)**: controles para activar SMTP, host, puerto, usuario, contraseña/App Password y botón **Probar SMTP** con diagnóstico en tiempo real.
- **Respaldos y PDF Maestro Actualizados**: refrescados `backups/gildux_erp_backup.sqlite` y `backups/gildux_erp_backup.json` vía endpoints autenticados, y regenerado `docs/GILDUX_MiniERP_Entrega_Completa.pdf` (1.52 MB) reflejando RBAC, fotos en disco, SMTP real y 6/6 pruebas E2E.

## Fase 18 (Completada)
- **Rediseño Integral del Frontend ("Maison GILDUX Atelier OS")**: eliminación total de estilos genéricos SaaS/zinc en favor de una identidad artesanal a medida: textura sutil tipo piel/algodón, paleta cálida Obsidian/Espresso/Aged Brass (`#080706`, `#110F0D`, `#C8A267`, `#EAD2A8`), marcas de registro arquitectónicas (`.atelier-corners`), divisores de pespunte de talabartería (`.stitch-divider`), tarjetas tipo talón de tintorería de lujo (`.ticket-stub`), tipografía editorial `Cormorant Garamond` + `JetBrains Mono`, rediseño completo de `LoginView`, `DashboardView`, `App` (Atelier Folio Rail), `CustomerPortalView`, `WorkshopBoard` y unificación de los 14 módulos restantes.
- **Escáner QR de Mostrador (`QrScannerModal.jsx`)**: botón en la barra superior (`Alt+Q`) y en el Dashboard para escanear códigos QR de etiquetas de taller o tickets con la cámara (`BarcodeDetector`) o lector USB/manual y abrir el folio al instante.
- **Protección contra Fuerza Bruta en Login y Cabeceras de Seguridad HTTP**: rate-limiting en `POST /api/auth/login` (`429` tras 8 intentos fallidos en 10 min) + cabeceras `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` y `Referrer-Policy` en Express + suite ampliada (`7/7` pruebas pasando).
- **Script de Respaldo Automático Diario (`scripts/backup.mjs` / `npm run backup`)**: genera respaldos SQLite + JSON con rotación automática de los últimos 7 respaldos diarios en `backups/daily/`.

## Fase 19 (Completada)
- **Paleta de Comandos Rápida (`Ctrl+K` / `⌘K`, `CommandPaletteModal.jsx`)**: navegación instantánea por teclado (`↑↓`, `Enter`, `Esc`) entre todos los módulos autorizados, acciones rápidas (*Nuevo Ticket*, *Escáner QR*, *Portal Cliente*) y búsqueda en vivo de folios/clientes directamente desde la barra superior.
- **Gráficas SVG Artesanales en `ReportsView.jsx`**: anillo donut SVG de participación financiera por boutique en Querétaro con total serif central, barra proporcional Servicios vs. Tienda Ledernov y desglose por categoría en estética Maison GILDUX (0 dependencias externas).
- **Rediseño Editorial de `OrderDetailModal.jsx` y `NewOrderModal.jsx`**: encabezados de expediente de taller, franja arquitectónica continua de 4 columnas (`.atelier-corners`), tarjetas tipo talón de tintorería (`.ticket-stub`) y divisores de pespunte (`.stitch-divider`).

## Fase 20 (Completada)
- **Rediseño Editorial de `CustomersCrmView.jsx`, `PreLovedView.jsx` y `LedernovPosView.jsx`**: cabeceras con `.atelier-eyebrow` y tipografía `Cormorant Garamond`, tiras KPI arquitectónicas (`.atelier-corners`), fichas VIP de clientes con monograma de iniciales, divisores de pespunte (`.stitch-divider`), tarjetas tipo talón (`.ticket-stub`) y cifras en `JetBrains Mono`.
- **Comparador Interactivo Antes / Después (`BeforeAfterComparator.jsx`)**: deslizador interactivo (`0–100%`) con accesos rápidos (*Antes*, *50/50*, *Después*) integrado automáticamente en `OrderDetailModal.jsx` y `CustomerPortalView.jsx` cuando una pieza tiene fotos de ingreso y resultado restaurado.
- **Filtros de Rango de Fechas (`from` / `to`) en `ReportsView.jsx` y `CashRegisterView.jsx`**: soporte backend en `GET /api/reports/summary` y `GET /api/cash-register/summary` con selectores de fecha y atajos rápidos (*Histórico*, *Hoy*, *7 días*, *30 días*).

## Fase 21 (Completada)
- **Rediseño Editorial de `ShipmentsView.jsx`, `CalendarView.jsx` y `AuditLogView.jsx`**: encabezados *Maison GILDUX Atelier* con `.atelier-eyebrow`, tipografía `Cormorant Garamond`, divisores `.brass-divider`, tarjetas `.ticket-stub`, alias `.font-mono-folio` unificado en `index.css` y controles `.atelier-input`.
- **Exportación CSV de Cortes de Caja y Bitácora de Auditoría**: botones de descarga CSV en `CashRegisterView.jsx` (movimientos + resumen por método de pago del periodo) y `AuditLogView.jsx` (eventos filtrados por rol y sucursal) para contabilidad mensual de las 3 boutiques en Querétaro.
- **Pruebas Automatizadas de Rango de Fechas (`8/8` pruebas pasando)** en `server/test/api.test.js` validando `/api/reports/summary?from=&to=` y `/api/cash-register/summary?from=&to=`, más respaldo diario actualizado.

## Fase 22 (Completada)
- **Rediseño Editorial de `AlertsNotificationsView.jsx`, `BranchChatView.jsx`, `BranchesView.jsx` y `SettingsView.jsx`**: completada al 100% la unificación visual *Maison GILDUX Atelier* en todos los módulos operativos con `.atelier-eyebrow`, `.brass-divider`, `.atelier-corners` y `animate-atelier-in`.
- **Comprobante de Venta Ledernov / PreLoved Imprimible (`SalesReceiptModal.jsx`)**: recibo físico / PDF de mostrador con certificado de autenticidad para PreLoved y vínculo opcional a folio de ticket, integrado en `LedernovPosView.jsx` y `PreLovedView.jsx`.
- **Refresco de Respaldos y PDF Maestro de Entrega**: ejecutado `npm run backup` (18 tablas, retención 7 días) y regenerado `docs/GILDUX_MiniERP_Entrega_Completa.pdf` reflejando *Maison GILDUX Atelier*, Escáner QR, Paleta `Ctrl+K`, Comparador Antes/Después, Recibos Imprimibles y 8/8 pruebas automatizadas.

## Fase 23 (Completada)
- **Métricas de Control de Calidad (QC 4/4) y Garantías en `ReportsView.jsx` + Backend `/api/reports/summary`**: nuevo bloque `quality` calculado desde SQLite (`qcPassRate`, `qcApprovedCount`, `warrantyRate`, `activeReworks`, `totalWarranties` y lista de retrabajos recientes) renderizado en estética *Maison GILDUX Atelier* dentro de Reportes Ejecutivos.
- **Búsqueda y Filtros Rápidos en `ShipmentsView.jsx` y `PreLovedView.jsx`**: filtrado instantáneo por guía/paquetería/cliente/estatus en Envíos Nacionales y por marca/modelo/código/estatus/sucursal en Boutique PreLoved.
- **Guía Rápida de Atajos de Mostrador (`?`) en `CommandPaletteModal.jsx`**: presionar `?` fuera de campos de texto abre la paleta de comandos con la leyenda completa de atajos (`/`, `Alt+N`, `Alt+Q`, `Ctrl+K`, `?`, `Esc`).

## Fase 24 (Completada)
- **Exportación CSV de Catálogo Ledernov & Clientes CRM**: botones de descarga CSV en `CustomersCrmView.jsx` (nombre, nivel VIP, contacto, sucursal habitual, LTV y saldo) y `LedernovPosView.jsx` (SKU, precio, stock actual, stock mínimo y alerta de stock bajo) para campañas de reactivación VIP y conteo físico de inventario.
- **Tiempo Promedio de Restauración (SLA Real en Días)**: cálculo backend `avgTurnaroundDays` dentro de `/api/reports/summary`, tarjeta **SLA Promedio Taller** en `ReportsView.jsx` e indicador en vivo **SLA Activo Promedio** en el encabezado de `WorkshopBoard.jsx`.
- **Prueba Automatizada #9 (Ciclo de Garantía/Retrabajo + QC 4/4 + SLA)** en `server/test/api.test.js` (`9/9` pruebas pasando).

## Fase 25 (Completada)
- **Exportación CSV de Envíos Nacionales y Boutique PreLoved**: botones de descarga CSV en `ShipmentsView.jsx` (guías filtradas por dirección/estatus/búsqueda) y `PreLovedView.jsx` (vitrina curada con precios, condición, certificado y comprador), completando la exportación CSV en todos los módulos operativos.
- **Filtro Rápido por Estado de Pago (`Con Saldo` / `Liquidado`) e Indicadores de Cobranza**: nuevo filtro de pago en **Pedidos & Tickets** (`App.jsx`) más etiquetas `Resta $X` / `Liquidado` en la tabla editorial de pedidos y en la Mesa de Trabajo del `DashboardView.jsx`.
- **Documentación Técnica de API (`docs/API_REFERENCE.md`)** cubriendo los 7 bloques de endpoints REST, RBAC, métricas de calidad/SLA, rangos de fechas y eventos WebSocket, más respaldo automático refrescado (`npm run backup`).

## Fase 26 (Completada)
- **Acceso Directo de Cobranza Pendiente en `DashboardView.jsx`**: botón dinámico en la barra superior del Dashboard mostrando el total por cobrar y conteo de tickets con saldo pendiente; al hacer clic salta directamente a **Pedidos & Tickets** con `paymentFilter = 'con_saldo'` activado.
- **Impresión de Manifiesto de Valija de Traslado (`TransferManifestModal.jsx`)**: integrado en `WorkshopBoard.jsx` con código de valija, origen/destino, tabla de piezas con casillas de verificación (`[ ]`) y 3 líneas de firma física (*Entrega Sucursal*, *Mensajero* y *Recepción Taller/Sucursal*), más reglas `@media print` limpias en `index.css` para Manifiestos y Recibos.
- **Accesibilidad por Teclado y Prueba Automatizada #10 (`10/10` pasando)**: anillo de foco `:focus-visible` en latón de alto contraste (`#EAD2A8`), etiquetas `aria-label` en acciones clave y nueva prueba E2E #10 en `server/test/api.test.js` cubriendo el flujo completo de Valija de Traslado (`plaza-el-puente` → `juriquilla` → recepción).

## Fase 27 (Completada)
- **Plantilla de Recordatorio de Saldo Pendiente (`recordatorio_saldo`)**: agregada en `server/src/notifications.js` con variable dinámica `{{saldo}}`, cálculo automático de saldo desde el ticket en `POST /api/notifications/send` y botón rápido **"Recordar Saldo ($X)"** en `OrderDetailModal.jsx` cuando el pedido tiene saldo por liquidar.
- **Indicador de Capacidad Diaria del Taller Central Juriquilla**: medidor en vivo de ocupación (`piezas en taller / 25 meta diaria`) con porcentaje y barra de progreso en `DashboardView.jsx` y etiqueta de estado en `WorkshopBoard.jsx`.
- **Prueba Automatizada #11 (`11/11` pruebas pasando)**: valida la plantilla `recordatorio_saldo` en `/api/templates` y el envío con formato de moneda MXN + enlace `wa.me`, más respaldo automático refrescado (`npm run backup`).

## Fase 28 (Completada)
- **Editor de Plantilla `recordatorio_saldo` en `AlertsNotificationsView.jsx`**: nueva pestaña **Recordar Saldo** en el editor visual de mensajes con soporte documentado para la variable `{{saldo}}` (formato moneda MXN).
- **Filtro por Categoría de Restauración en Pedidos & Tickets (`App.jsx`)**: selector `categoryFilter` (`Calzado`, `Bolso`, `Chamarra`, `Prenda`, `Piel`, `Tapicería`) combinado con estatus, sucursal, prioridad y estado de pago.
- **Concurrencia SQLite WAL + Refresco del PDF Maestro de Entrega**: habilitados `PRAGMA busy_timeout = 5000` y `PRAGMA journal_mode = WAL` en `server/src/db.js`, ejecutado `npm run backup` (18 tablas) y regenerado `docs/GILDUX_MiniERP_Entrega_Completa.pdf` reflejando el estado `11/11` pruebas y métricas completas de taller.

## Fase 29 (Completada)
- **Barra de Filtros Activos y Botón "Limpiar Filtros" en Pedidos & Tickets (`App.jsx`)**: cuando hay uno o más filtros activos (estatus, sucursal, prioridad, pago, categoría o búsqueda), se muestra el conteo exacto (`Mostrando X de Y folios`) y un botón de limpieza instantánea en 1 clic.
- **Indicador de Entrega en Boutique Distinta (`Entrega → Sucursal`)**: insignia visual en azul cielo dentro de **Pedidos & Tickets** (`App.jsx`) y **Mesa de Trabajo** (`DashboardView.jsx`) cuando un cliente solicita recoger sus piezas en una sucursal diferente a la de recepción.
- **Telemetría Operativa en `/api/health`**: expone `version`, `uptimeSeconds`, `dbMode` (`wal`), `tablesCount`, `ordersCount` y `branchesCount`, validada en la Prueba Automatizada #1 (`11/11` pruebas pasando) + respaldo diario refrescado.

## Fase 30 (Completada)
- **Panel de Estado del Sistema en `SettingsView.jsx`**: consume `GET /api/health` (`api.getHealth()`) mostrando estatus `ONLINE`, motor SQLite `WAL`, tablas/sucursales, folios registrados, uptime en vivo y botón **Diagnosticar**.
- **Filtro por Sucursal y Exportación CSV en `CalendarView.jsx`**: selector por boutique (`Juriquilla`, `Plaza El Puente`, `Antea` o `Todas`) filtrando entregas y citas en toda la cuadrícula mensual, más botón **CSV** para descargar las citas del periodo.
- **Prueba Automatizada #12 (`12/12` pruebas pasando)** en `server/test/api.test.js` validando el ciclo completo de citas (`POST /api/appointments` → `PATCH /api/appointments/:id` → `completada`).

## Fase 31 (Completada)
- **Confirmación de Eliminación de Fotos y Reapertura Rápida de Tickets en `OrderDetailModal.jsx`**: confirmación en 2 pasos (`¿Borrar?`) antes de eliminar evidencia fotográfica del taller y botón **"Reabrir"** (con confirmación inline y trazabilidad en auditoría) para tickets cerrados o cancelados.
- **Resumen "Agenda de Hoy" en `DashboardView.jsx`**: tarjeta de recepción en vivo con las citas de valoración programadas para hoy en las 3 boutiques de Querétaro y salto directo a `CalendarView.jsx`.
- **Respaldo Diario y Verificación Completa**: ejecutado `npm run build` (0 advertencias), `npm run backup` (18 tablas, retención 7 días) y `npm test` (`12/12` pruebas pasando).

## Fase 32 (Completada)
- **Alerta de Productos con Stock Bajo Ledernov en `DashboardView.jsx`**: franja automática en el Dashboard listando los SKUs en o por debajo de su mínimo con acceso directo en 1 clic a **Tienda Ledernov (`pos`)**.
- **Botón "Copiar Enlace" (`?track=<folio>`) en `OrderDetailModal.jsx`**: permite copiar la URL directa del Portal Público del Cliente para enviarla por WhatsApp o correo al instante.
- **Corrección de Reapertura de Tickets en Backend (`PATCH /api/orders/:id`) + Prueba #13 (`13/13` pasando)**: habilitado cambio explícito de estatus (`cerrado` → `abierto`) con registro automático `pedido_reabierto` en bitácora de auditoría, validado por la nueva Prueba E2E #13; refrescados respaldos (`npm run backup`) y regenerado `docs/GILDUX_MiniERP_Entrega_Completa.pdf` (1.53 MB).

## Fase 33 (Siguiente ciclo 3h)
- **Ordenamiento rápido en Pedidos & Tickets (`App.jsx`)**: permitir ordenar por *Fecha Promesa más próxima*, *Mayor Saldo Pendiente* o *Más Reciente*.
- **Buscador rápido de Mensajes en `BranchChatView.jsx`** para localizar folios o instrucciones pasadas entre Taller Juriquilla, Plaza El Puente y Antea.
- **Prueba Automatizada #14** validando venta en mostrador Ledernov (`POST /api/product-sales`) con descuento automático de stock y registro en corte de caja.
