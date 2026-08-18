/**
 * Base path for every backend REST call. Same-origin in both dev (proxy.conf.json forwards
 * `/api` to the backend) and production (nginx reverse-proxies `/api/` — see
 * docker/nginx/nginx.conf) — no absolute host is ever hardcoded here.
 */
export const API_BASE_URL = '/api/v1';
