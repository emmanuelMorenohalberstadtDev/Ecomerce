# HALBERSTADT — Ecommerce

**🛒 Tienda en vivo: <https://halberstadt-store.onrender.com>**

Tienda online con Spring Boot 3 (Java 21), Angular 21 y PostgreSQL 16.

## Ejecutar en local

```bash
cp .env.example .env      # rellena los valores
cd frontend && npm ci && npm run build:prod && cd ..
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

Abre <http://localhost>.

## Despliegue

Hosting gratuito 24/7 (Render + Neon), declarado en [`render.yaml`](render.yaml):
ver [docs/deployment/render-free-hosting.md](docs/deployment/render-free-hosting.md).

## Documentación

- Arquitectura: [docs/architecture](docs/architecture)
- Decisiones (ADR): [docs/adr](docs/adr)
- Producto (épicas e historias): [docs/product](docs/product)
