# Referencia de API — GILDUX Restoration Gallery Mini ERP

Base URL local: `http://localhost:4000`  
WebSocket en tiempo real: `ws://localhost:4000/ws`

Todas las respuestas de la API incluyen cabeceras de seguridad HTTP (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`).

---

## 1. Autenticación, RBAC y Usuarios

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Público (rate-limited: máx. 8 fallos / 10 min → `429`) | Inicia sesión y devuelve `{ token, user }`. |
| `GET` | `/api/auth/me` | `Bearer <token>` | Valida la sesión activa y devuelve el usuario actual. |
| `POST` | `/api/auth/logout` | `Bearer <token>` | Revoca la sesión activa en SQLite. |
| `POST` | `/api/auth/change-password` | `Bearer <token>` | Cambia la contraseña del usuario autenticado. |
| `GET` | `/api/users` | Admin (`requireRole('administrador')`) | Lista todas las cuentas de personal por sucursal. |
| `POST` | `/api/users` | Admin | Crea un nuevo usuario asignado a rol y sucursal. |
| `PATCH` | `/api/users/:id` | Admin | Activa/desactiva usuario (revoca sesiones) o actualiza rol/sucursal. |

---

## 2. Sucursales (Red Querétaro: 2 Recepciones → 1 Taller Central)

| Método | Ruta | Acceso | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/branches` | Público / ERP | Devuelve exactamente las 3 sucursales de Querétaro (`juriquilla` con `has_workshop = true`, `plaza-el-puente`, `antea`) con conteo de piezas activas. |
| `PATCH` | `/api/branches/:id` | Admin | Actualiza dirección, teléfono, horario y encargado. |

---

## 3. Pedidos Multi-Prenda, Taller Central, QC 4/4, Garantías y Fotos

| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/orders` | Lista tickets hidratados con sus artículos, fotos, abonos y métricas (`total_items`, `delivered_items`, `pending_items`). |
| `GET` | `/api/orders/folio/:folio` | Busca un ticket específico por número de folio (ej. `0047`). |
| `GET` | `/api/orders/:id/timeline` | Línea de tiempo cronológica consolidada (creación, pagos, notificaciones y auditoría). |
| `POST` | `/api/orders` | Crea un ticket multi-prenda y transmite `order:created` por WebSocket. |
| `PATCH` | `/api/orders/:id` | Actualiza prioridad, fecha promesa, notas o estatus. |
| `DELETE` | `/api/orders/:id` | Elimina un ticket y limpia sus archivos físicos de foto en `server/uploads/`. |
| `POST` | `/api/orders/:id/items` | Agrega una nueva pieza a un ticket existente. |
| `PATCH` | `/api/items/:id` | Actualiza estatus de una prenda (`recibido_sucursal` → `en_transito_taller` → `en_taller` → `listo_taller` → `listo_entrega` → `entregado`) o checklist `qc_checks` (4 puntos). Al entregar parcialmente mantiene el ticket en `entrega_parcial` abierto hasta la última pieza (`cerrado`). |
| `POST` | `/api/items/:id/warranty` | Reingresa una pieza entregada sin costo al Taller Central Juriquilla incrementando `warranty_count` y reabriendo el ticket. |
| `POST` | `/api/items/:id/photos` | Guarda foto `antes` o `despues` en disco (`server/uploads/*`) servida vía `/uploads/...`. |
| `DELETE` | `/api/photos/:id` | Elimina el registro en SQLite y el archivo físico en disco. |
| `POST` | `/api/orders/:id/payments` | Registra abono parcial o liquidación (`efectivo`, `tarjeta`, `transferencia`). |
| `GET` | `/api/public/track/:folio` | Endpoint público del Portal del Cliente para rastreo sin autenticación. |

---

## 4. Logística de Valijas y Envíos Nacionales

| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/transfers` | Lista manifiestos de valijas de traslado entre boutiques y Taller Central Juriquilla. |
| `POST` | `/api/transfers` | Crea y despacha una valija moviendo sus piezas a tránsito. |
| `POST` | `/api/transfers/:id/receive` | Confirma recepción de valija y actualiza automáticamente el estatus/ubicación de todas sus piezas. |
| `GET` / `POST` / `PATCH` | `/api/shipments` | Gestión de guías de paquetería nacional (`DHL`, `Estafeta`, `FedEx`, `UPS`, `99minutos`) centralizadas en Juriquilla. |

---

## 5. Reportes Ejecutivos, Corte de Caja, CRM, Ledernov y PreLoved

| Método | Ruta | Query Params | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/reports/summary` | `from=YYYY-MM-DD`, `to=YYYY-MM-DD` | Métricas ejecutivas: `totals` (ingresos, cobranza, cumplimiento, `avgTurnaroundDays`), `quality` (`qcPassRate`, `qcApprovedCount`, `warrantyRate`, `activeReworks`, `recentWarranties`), `byBranch`, `byCategory`, `byPaymentMethod` y `lowStockProducts`. |
| `GET` | `/api/cash-register/summary` | `from`, `to`, `branch` | Consolidado de caja por periodo y sucursal (`totals`, `grandTotal`, `movements`, `closings`). |
| `POST` | `/api/cash-register/close` | — | Registra cierre de turno con cálculo de diferencia y auditoría. |
| `GET` | `/api/customers` | — | Directorio CRM consolidado con nivel VIP, gasto acumulado (LTV) y saldo. |
| `GET` / `PATCH` | `/api/products` | — | Catálogo e inventario de productos de cuidado **Ledernov**. |
| `GET` / `POST` | `/api/product-sales` | — | Registro de ventas POS Ledernov vinculables a folios. |
| `GET` / `POST` | `/api/preloved` | — | Vitrina de artículos de lujo **PreLoved**; `POST /api/preloved/:id/sell` registra venta. |
| `GET` / `POST` / `PATCH` | `/api/appointments` | — | Agenda mensual de citas de valoración/recepción por sucursal. |

---

## 6. Alertas, OpenWA, SMTP, Chat, Auditoría y Respaldos

| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/alerts` | Alertas inteligentes activas (vencidos, sin atender >24h, por vencer, listos). |
| `POST` | `/api/alerts/scan` | Ejecuta escaneo manual del monitor y transmite `alerts:refresh`. |
| `GET` | `/api/system/worker-status` | Estado del worker automático de alertas (cada 5 min). |
| `POST` | `/api/openwa/test` | Diagnóstico de conectividad en vivo contra servidor OpenWA. |
| `POST` | `/api/smtp/test` | Diagnóstico SMTP administrativo (`nodemailer`, requiere rol Admin). |
| `GET` / `POST` | `/api/notifications` | Historial y envío de notificaciones WhatsApp / SMTP con plantillas dinámicas (`/api/templates`). |
| `GET` / `POST` | `/api/chat` | Chat interno en tiempo real entre las 3 sucursales. |
| `GET` | `/api/audit` | Bitácora de auditoría en tiempo real. |
| `GET` | `/api/system/backup/json` | Descarga snapshot JSON completo de las 18 tablas (Admin + `?token=`). |
| `GET` | `/api/system/backup/sqlite` | Descarga archivo físico `.sqlite` (Admin + `?token=`). |
| `GET` | `/api/health` | Verificación de salud del servidor (`{ ok: true }`). |

---

## 7. Eventos WebSocket (`/ws`)

`order:created`, `order:updated`, `alerts:refresh`, `notification:sent`, `chat:message`, `branch:updated`, `presence:update`, `settings:updated`, `shipment:created`, `shipment:updated`, `worker:status`, `products:updated`, `sale:created`, `audit:new`, `appointment:created`, `appointment:updated`, `preloved:updated`, `transfers:refresh`.
