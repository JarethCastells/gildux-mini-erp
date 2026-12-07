# Referencia de API REST — GILDUX Mini ERP

Base URL local: `http://localhost:4000`
Headers estándar enviados por el cliente (`client/src/lib/api.js`):
- `Content-Type: application/json`
- `Authorization: Bearer <token>` (sesión iniciada)
- `x-actor-role`, `x-actor-branch`, `x-actor-name` (trazabilidad en `audit_logs`)

---

## 1. Autenticación y Usuarios
| Método | Ruta | Descripción | Body / Params |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | Inicia sesión y crea token (7 días) | `{ email, password }` |
| `GET` | `/api/auth/me` | Valida token Bearer actual | Header `Authorization` |
| `POST` | `/api/auth/logout` | Invalida sesión actual | Header `Authorization` |
| `GET` | `/api/users` | Lista cuentas de personal | — |
| `POST` | `/api/users` | Crea nuevo usuario | `{ email, name, password, role, branch_id }` |

## 2. Sucursales
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/branches` | Lista las 3 sucursales con conteo de piezas activas y sesiones en línea |
| `PATCH` | `/api/branches/:id` | Edita datos de una sucursal (`name`, `address`, `phone`, `hours`, `manager_name`) |

## 3. Pedidos, Prendas, Fotos, QC, Garantías y Pagos
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/orders` | Lista pedidos hidratados con `items`, `payments`, `photos` y `metrics`. Filtros: `?status=&branch=&q=` |
| `GET` | `/api/orders/folio/:folio` | Obtiene un pedido por folio (ej. `0047`) |
| `GET` | `/api/orders/:id/timeline` | Cronología unificada del ticket (creación, pagos, notificaciones, auditoría, cierre) |
| `POST` | `/api/orders` | Crea ticket multi-prenda (`customer_name`, `customer_phone`, `origin_branch_id`, `pickup_branch_id`, `due_date`, `items[]`) |
| `PATCH` | `/api/orders/:id` | Actualiza fecha promesa, prioridad, sucursal de entrega o notas |
| `POST` | `/api/orders/:id/items` | Agrega una prenda adicional a un ticket abierto |
| `PATCH` | `/api/items/:id` | Actualiza `status`, `current_branch_id`, `notes` o `qc_checks` (recalcula cierre automático del ticket) |
| `POST` | `/api/items/:id/warranty` | Reingresa una prenda entregada como garantía sin costo al Taller Central Juriquilla (`{ reason }`) |
| `POST` | `/api/items/:id/photos` | Sube foto Antes/Después (`{ stage: 'antes'|'despues', data_url, caption }`) |
| `DELETE` | `/api/photos/:id` | Elimina una fotografía |
| `POST` | `/api/orders/:id/payments` | Registra abono o liquidación (`{ amount, method, reference, received_branch_id, note }`) |

## 4. Logística de Valijas y Envíos Nacionales
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/transfers` | Lista valijas de traslado entre sucursales y Taller Juriquilla |
| `POST` | `/api/transfers` | Despacha nueva valija (`{ from_branch_id, to_branch_id, courier_name, item_ids[], notes }`) |
| `POST` | `/api/transfers/:id/receive` | Confirma recepción en destino y actualiza estatus/sucursal de todas sus piezas |
| `GET` | `/api/shipments` | Lista guías nacionales (`DHL`, `Estafeta`, `FedEx`, `UPS`, `99minutos`) |
| `POST` | `/api/shipments` | Registra guía nacional entrante o de retorno |
| `PATCH` | `/api/shipments/:id` | Actualiza etapa del envío nacional |

## 5. Alertas, Notificaciones, OpenWA y Plantillas
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/alerts` | Calcula alertas activas (vencidos, sin atender >24h, por vencer, listos) |
| `GET` | `/api/system/worker-status` | Estado del monitor automático en segundo plano |
| `POST` | `/api/alerts/scan` | Ejecuta escaneo inmediato y transmite por WebSocket |
| `POST` | `/api/openwa/test` | Prueba conexión y latencia contra servidor OpenWA (`{ openwa_url, openwa_api_key }`) |
| `GET` | `/api/notifications` | Historial de notificaciones enviadas |
| `POST` | `/api/notifications/send` | Envía/registra notificación por WhatsApp (OpenWA + enlace `wa.me`) o Correo |
| `GET` | `/api/templates` | Devuelve las 5 plantillas activas y sus valores predeterminados |
| `GET` / `PATCH` | `/api/settings` | Lee o actualiza configuración OpenWA, umbrales y plantillas `tpl_*` |

## 6. Tienda Ledernov, Boutique PreLoved, Corte de Caja y Reportes
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` / `PATCH` | `/api/products`, `/api/products/:id` | Catálogo Ledernov y ajuste de stock/precio |
| `GET` / `POST` | `/api/product-sales` | Historial y registro de ventas en mostrador (descuenta stock) |
| `GET` / `POST` | `/api/preloved`, `/api/preloved/:id/sell` | Vitrina PreLoved, alta y registro de venta |
| `GET` | `/api/cash-register/summary` | Consolidado diario de caja (`?date=YYYY-MM-DD&branch=`) |
| `POST` | `/api/cash-register/close` | Cierra turno de caja y guarda diferencia |
| `GET` | `/api/reports/summary` | Métricas ejecutivas por sucursal, categoría, método de pago y stock bajo |

## 7. CRM, Citas, Chat, Auditoría, Respaldos y Portal Público
| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/customers` | Directorio CRM consolidado con valor acumulado y nivel VIP |
| `GET` / `POST` / `PATCH` | `/api/appointments`, `/api/appointments/:id` | Agenda de citas en sucursales |
| `GET` / `POST` | `/api/chat` | Mensajes del chat interno entre las 3 sucursales |
| `GET` | `/api/audit` | Bitácora de auditoría (`?role=&branch=`) |
| `GET` | `/api/system/backup/json` | Descarga snapshot JSON completo de la base de datos |
| `GET` | `/api/system/backup/sqlite` | Descarga archivo binario `gildux_erp.sqlite` |
| `GET` | `/api/public/track/:folio` | Rastreo público sin login para el Portal del Cliente (incluye fotos Antes/Después) |
| `GET` | `/api/health` | Verificación de salud del servicio |
