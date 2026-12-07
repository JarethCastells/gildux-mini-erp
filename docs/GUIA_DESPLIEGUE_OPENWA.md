# Guía de Despliegue en Producción y Conexión OpenWA

## 1. Despliegue en Servidor / VPS (Windows o Linux)

El servidor Express (`server/src/index.js`) sirve automáticamente el build compilado del frontend (`client/dist`) en el mismo puerto, por lo que solo necesitas **un proceso Node.js**.

```bash
# En el servidor de destino:
git clone <url-del-repo>
cd Proyecto_minierp
npm run install:all
npm run build

# Arrancar en producción (puerto configurable con PORT)
PORT=4000 npm start
```

### Recomendado con PM2 (mantener vivo 24/7)
```bash
npm install -g pm2
pm2 start server/src/index.js --name gildux-erp
pm2 save
pm2 startup
```

### Proxy Inverso (Nginx / Caddy) para HTTPS y WebSockets
Asegúrate de habilitar el upgrade de WebSockets en `/ws`:
```nginx
location /ws {
    proxy_pass http://127.0.0.1:4000/ws;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
}
```

---

## 2. Conexión Real con OpenWA (`@open-wa/wa-automate`)

1. Levanta el servidor de OpenWA en el mismo equipo o en tu red privada:
   ```bash
   npx @open-wa/wa-automate --port 8002 --api-key TU_CLAVE_SEGURA --session-id gildux-qro-main
   ```
2. Escanea el código QR que aparece en consola con el WhatsApp oficial de **GILDUX Querétaro**.
3. Inicia sesión en el Mini ERP como **Administrador General** (`admin@gildux.mx`).
4. Ve a **Alertas & OpenWA**:
   - Activa la casilla **Activar envío automático vía OpenWA API**.
   - Coloca la URL (ej. `http://localhost:8002`) y tu `API Key`.
   - Haz clic en **Probar OpenWA** para verificar latencia y estado de sesión.
   - Guarda la configuración.
5. Si en algún momento OpenWA se desconecta, el ERP **no falla**: registra el envío y genera un enlace directo de WhatsApp Web (`wa.me`) para enviar el mensaje manualmente en 1 clic.

---

## 3. Respaldos y Seguridad Operativa

- Toda la información persistente vive en un solo archivo: `server/data/gildux_erp.sqlite`.
- Desde el ERP (rol **Administrador General**):
  - **Configuración** o **Auditoría** → botones **Backup JSON** y **Respaldo SQLite**.
- Se recomienda programar una copia diaria de `server/data/gildux_erp.sqlite` hacia Google Drive o almacenamiento en la nube.
- Cambia las contraseñas por defecto antes de salir a producción real creando nuevas cuentas en **Configuración → Cuentas del Personal**.

---

## 4. Verificación y Pruebas Automatizadas

Después de cada cambio importante, ejecuta:
```bash
npm run build
npm test
```
La suite `server/test/api.test.js` valida automáticamente:
1. Salud del servidor (`/api/health`).
2. Configuración de las 3 sucursales en Querétaro y unicidad del Taller Central en Juriquilla.
3. Regla de negocio de entregas parciales y línea de tiempo en el ticket `#0047`.
4. Disponibilidad de todos los módulos REST (alertas, OpenWA, envíos, Ledernov, reportes, CRM, citas, corte de caja, PreLoved, valijas, plantillas, respaldos y auditoría).
