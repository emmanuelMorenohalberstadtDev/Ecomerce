# Despliegue gratis 24/7 — Render + Neon

Publica la tienda HALBERSTADT en una URL pública sin coste:

| Pieza | Servicio | Plan | Notas |
|---|---|---|---|
| Frontend (Angular) | Render Static Site `halberstadt-store` | Free | CDN, no duerme nunca |
| API (Spring Boot) | Render Web Service `halberstadt-api` (Docker) | Free | 512 MB RAM; duerme tras 15 min sin tráfico |
| Base de datos | Neon Postgres | Free | 0.5 GB; se suspende sola sin tráfico y despierta en ~1 s |
| Mantener despierta la API | UptimeRobot | Free | ping cada 5 min |

URL final: **https://halberstadt-store.onrender.com**

Todo está declarado en [`render.yaml`](../../render.yaml) (Blueprint). Cada `git push` a `main`
redespliega automáticamente.

---

## 1. Base de datos en Neon (5 min)

1. Crea una cuenta en <https://neon.tech> (con GitHub, sin tarjeta).
2. **New project** → nombre `halberstadt`, Postgres 16, región **AWS US West 2 (Oregon)**
   (la misma región que Render, para baja latencia).
3. En **Connect**, desactiva *Connection pooling* (Flyway necesita conexión directa) y copia la
   cadena. Tendrá esta forma:

   ```
   postgresql://neondb_owner:AbC123xyz@ep-cool-name-123456.us-west-2.aws.neon.tech/neondb?sslmode=require
   ```

4. Sepárala en tres valores para Render:

   | Variable | Valor (del ejemplo) |
   |---|---|
   | `DB_URL` | `jdbc:postgresql://ep-cool-name-123456.us-west-2.aws.neon.tech/neondb?sslmode=require` |
   | `DB_USER` | `neondb_owner` |
   | `DB_PASSWORD` | `AbC123xyz` |

   Fíjate en que `DB_URL` empieza por `jdbc:postgresql://` y **no** lleva usuario ni contraseña.

5. **Crea el rol `ecommerce_app` antes del primer arranque** (Neon → *Roles* → *New role*, o
   `npx neonctl roles create --name ecommerce_app`). `V001` lo crea con una contraseña
   provisional (`'SET_VIA_ENV'`) que Neon rechaza por insegura (`insecure password`), y la
   migración falla. Si el rol ya existe, `V001` se lo salta. La app no lo usa para conectar:
   solo recibe los `GRANT`.

No hace falta crear tablas: Flyway aplica todas las migraciones al arrancar la API.

## 2. Render (5 min + ~10 min de build)

1. Crea una cuenta en <https://render.com> con GitHub (sin tarjeta).
2. **New → Blueprint** → elige el repo `Ecomerce` → Render lee `render.yaml`.
3. Te pedirá los valores `sync: false`: pega `DB_URL`, `DB_USER`, `DB_PASSWORD` del paso 1.
4. **Apply**. Se crean los dos servicios. El primer build de la API (Maven + Docker) tarda
   ~8–10 min; el arranque de Spring Boot en el plan gratis, ~1–2 min.
5. Comprueba:
   - `https://halberstadt-api.onrender.com/actuator/health` → `{"status":"UP"}`
   - `https://halberstadt-store.onrender.com` → la tienda con el catálogo.

> **Si Render asigna otro subdominio** (porque el nombre ya estaba cogido, p. ej.
> `halberstadt-api-x7k2.onrender.com`), edita en `render.yaml` el destino del rewrite `/api/*`
> y `FRONTEND_ORIGIN` con las URLs reales, haz commit y push.

## 3. Mantenerla 24/7 con UptimeRobot (2 min)

Render apaga la API gratuita tras 15 min sin peticiones; la siguiente visita esperaría ~1–2 min.
Para evitarlo:

1. Cuenta gratis en <https://uptimerobot.com>.
2. **Add New Monitor** → tipo **HTTP(s)** → URL
   `https://halberstadt-api.onrender.com/actuator/health` → intervalo **5 minutes**.

Además, el repo incluye `.github/workflows/keep-alive.yml`, que hace el mismo ping cada 5 min
desde GitHub Actions sin crear ninguna cuenta. GitHub puede retrasar unos minutos las ejecuciones
programadas, así que UptimeRobot sigue siendo la opción más puntual; pueden convivir.

El plan gratis de Render da 750 h/mes de instancia: suficiente para un servicio encendido todo
el mes (744 h). El health check no toca la base de datos (`MANAGEMENT_HEALTH_DB_ENABLED=false`),
así que Neon sigue suspendiéndose cuando nadie compra y no gasta horas de cómputo de más.

## Cuentas demo

El perfil `seed` carga el catálogo y estas cuentas de comprador (idempotente, sin admin):

- `shopper@example.test` / `ShopperDemoPass123!`
- `existing@example.com` / `ExistingDemoPass123!`

Para una tienda real, quita `seed` de `SPRING_PROFILES_ACTIVE` en `render.yaml`.

## Límites del plan gratis

- **RAM 512 MB**: la JVM va ajustada con `JAVA_TOOL_OPTIONS` (heap 256 MB, SerialGC). Si ves
  reinicios por memoria en los logs de Render, este es el sitio que hay que revisar.
- **Neon 0.5 GB** de almacenamiento: de sobra para el catálogo demo.
- Si el ping falla o se pausa, la primera visita tras un rato tarda ~1–2 min (arranque en frío).
  No se pierden datos: están en Neon.
- El pago es la pasarela simulada del proyecto; no hay cobros reales.

## Problemas típicos

| Síntoma | Causa probable |
|---|---|
| La API no arranca: `insecure password ... from control plane` | Falta crear el rol `ecommerce_app` en Neon (paso 1.5) |
| La API no arranca: `FlywayException` / `Connection refused` | `DB_URL` sin `jdbc:` o con usuario/contraseña dentro, o host *pooler* de Neon |
| Login funciona pero la sesión no se restaura al recargar | `FRONTEND_ORIGIN` no coincide exactamente con la URL del frontend |
| La tienda carga pero sin productos / errores 404 en `/api` | El rewrite `/api/*` apunta a un subdominio de API distinto del real |
| `OOMKilled` / reinicios en bucle | Memoria: baja `-Xmx` a `224m` en `JAVA_TOOL_OPTIONS` |
