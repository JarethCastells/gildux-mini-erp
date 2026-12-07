# Arquitectura Técnica y Base de Datos — GILDUX Mini ERP

## 1. Diagrama de Arquitectura

```text
┌─────────────────────────────────────────────────────────────┐
│  FRONTEND (React 19 + Vite 6 + Tailwind CSS v4)             │
│  - Estética Atelier Luxury (Obsidiana #0B0A09 + Latón)      │
│  - Login por Token Bearer + Matriz ROLE_PERMISSIONS         │
│  - Cliente WebSocket (/ws) con reconexión automática        │
└───────────────────────────┬─────────────────────────────────┘
                            │ HTTP REST (/api/*) + WS (/ws)
┌───────────────────────────▼─────────────────────────────────┐
│  BACKEND (Node.js v24 + Express 5 + ws)                     │
│  - API REST unificada + archivos estáticos (client/dist)    │
│  - Broadcast WebSocket en tiempo real a todas las sucursales│
│  - Worker automático de alertas cada 5 minutos              │
│  - Capa de notificaciones OpenWA + fallback wa.me           │
└───────────────────────────┬─────────────────────────────────┘
                            │ node:sqlite (DatabaseSync)
┌───────────────────────────▼─────────────────────────────────┐
│  SQLite (server/data/gildux_erp.sqlite)                     │
│  17 tablas relacionales con Foreign Keys activas            │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Esquema de Base de Datos (17 Tablas SQLite)

Definido e inicializado automáticamente en `server/src/db.js`:

| Tabla | Propósito | Campos Clave |
| :--- | :--- | :--- |
| `branches` | Las 3 sucursales de Querétaro | `id`, `code`, `name`, `short_name`, `has_workshop` (1 solo en Juriquilla), `receives_shipments`, `manager_name` |
| `users` | Cuentas autenticadas del personal | `id`, `email`, `name`, `role` (`administrador`/`taller`/`recepcion`), `branch_id`, `password_hash` (`salt:scrypt`) |
| `sessions` | Tokens de sesión activos (7 días) | `token`, `user_id`, `created_at`, `expires_at` |
| `orders` | Tickets principales (ej. `#0047`) | `id`, `folio`, `customer_*`, `origin_branch_id`, `pickup_branch_id`, `due_date`, `status` (`abierto`/`entrega_parcial`/`cerrado`), `priority`, `total_amount`, `paid_amount`, `closed_at` |
| `order_items` | Prendas individuales dentro de un ticket | `id`, `order_id`, `category`, `item_name`, `brand`, `service_type`, `status`, `current_branch_id`, `price`, `delivered_at`, `warranty_count`, `warranty_reason`, `qc_checks_json` |
| `item_photos` | Galería Antes/Después por prenda | `id`, `item_id`, `order_id`, `stage` (`antes`/`despues`), `data_url`, `caption`, `uploaded_by_branch` |
| `payments` | Abonos y liquidaciones por ticket | `id`, `order_id`, `amount`, `method` (`tarjeta`/`efectivo`/`transferencia`), `reference`, `received_branch_id` |
| `transfer_bags` | Valijas de traslado Sucursales ↔ Taller | `id`, `code`, `from_branch_id`, `to_branch_id`, `courier_name`, `status` (`en_transito`/`recibida`), `item_ids_json` |
| `shipments` | Envíos nacionales por paquetería | `id`, `order_id`, `direction` (`entrante`/`retorno`), `carrier`, `tracking_number`, `origin_city`, `destination_city`, `status` |
| `products` | Catálogo e inventario Ledernov | `id`, `sku`, `name`, `category`, `price`, `stock`, `min_stock` |
| `product_sales` | Ventas en mostrador Ledernov | `id`, `product_id`, `quantity`, `total_amount`, `branch_id`, `order_folio`, `payment_method` |
| `preloved_items` | Vitrina de piezas de lujo PreLoved | `id`, `code`, `title`, `brand`, `condition_grade`, `price`, `branch_id`, `status`, `authenticity_cert`, `buyer_name` |
| `appointments` | Citas de valoración en sucursales | `id`, `customer_name`, `customer_phone`, `branch_id`, `date`, `time_slot`, `service_interest`, `status` |
| `cash_closings` | Cortes de caja diarios cerrados | `id`, `branch_id`, `closing_date`, `expected_cash`, `counted_cash`, `difference`, `card_total`, `transfer_total`, `grand_total` |
| `chat_messages` | Chat interno en tiempo real | `id`, `channel`, `from_branch_id`, `sender_name`, `order_folio`, `message` |
| `notifications` | Historial WhatsApp/OpenWA y Correo | `id`, `order_id`, `order_folio`, `channel`, `destination`, `template_key`, `message`, `status`, `provider` |
| `audit_logs` | Bitácora de trazabilidad | `id`, `actor_role`, `actor_name`, `branch_id`, `action`, `entity_type`, `entity_ref`, `summary` |
| `settings` | Configuración clave-valor | `openwa_enabled`, `openwa_url`, `openwa_api_key`, `stale_hours_threshold`, `tpl_*` (plantillas editables) |

---

## 3. Ciclo de Vida de Prendas y Cierre Automático de Tickets

Cada artículo en `order_items` sigue 6 etapas:
1. `recibido_sucursal` (Recepción en Plaza El Puente o Antea)
2. `en_transito_taller` (En valija hacia Juriquilla)
3. `en_taller` (Automáticamente mueve `current_branch_id = 'juriquilla'`)
4. `listo_taller` (Terminado en Taller Juriquilla, listo para retorno)
5. `listo_entrega` (Automáticamente mueve `current_branch_id = order.pickup_branch_id`)
6. `entregado` (Registra `delivered_at`)

Tras cada cambio, `recalcOrderStatus(orderId)` recalcula el estatus del ticket padre:
- `delivered === total` → `cerrado` (asigna `closed_at`)
- `0 < delivered < total` → `entrega_parcial` (ticket permanece **abierto**)
- `delivered === 0` → `abierto`

---

## 4. Eventos WebSocket en Tiempo Real (`/ws`)

Al conectar, el cliente envía `{ type: 'presence:branch', branchId }` y escucha:
- `order:created`, `order:updated`
- `alerts:refresh`, `worker:status`
- `notification:sent`, `chat:message`
- `branch:updated`, `presence:update`, `settings:updated`
- `shipment:created`, `shipment:updated`
- `products:updated`, `sale:created`
- `preloved:updated`, `transfers:refresh`
- `appointment:created`, `appointment:updated`
- `cash:closed`, `audit:new`

---

## 5. Matriz de Permisos por Rol (`client/src/lib/permissions.js`)

| Capacidad | `administrador` | `taller` | `recepcion` |
| :--- | :---: | :---: | :---: |
| Cambiar libremente entre las 3 sucursales | Sí | No *(fija en Juriquilla)* | No *(fija en su sucursal)* |
| Crear nuevos pedidos | Sí | No | Sí |
| Registrar pagos / liquidaciones | Sí | No | Sí *(tope <= saldo)* |
| Entregar piezas al cliente | Sí | No | Sí |
| Tablero Taller, QC 4 puntos y Valijas | Sí | Sí | No |
| Garantías / Retrabajos | Sí | Sí | Sí |
| Tienda Ledernov (Vender / Ajustar stock) | Sí / Sí | No / No | Sí / No |
| Reportes, Auditoría, Respaldos, Usuarios y OpenWA | Sí | No | No |
| Configuración personal (Sonido / Toasts / Logout) | Sí | Sí | Sí |
