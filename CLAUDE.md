# OCDC Panel Cotizador

Portal web responsivo para cotizaciones en PDF, con clientes, productos y tipo de cambio de Banxico.
Stack: FastAPI (backend) + React JSX / Vite / Tailwind v4 (frontend). Más adelante habrá una app React Native que reutilizará `frontend/src/core/`.

## Estructura
- `backend/app/` — `main.py` (app y routers bajo `/api`), `core/` (config .env, seguridad JWT/bcrypt), `db.py`, `models/` (SQLModel: User (con `role`, `is_superuser` y auditoría), Client, Product, Quote, QuoteItem, QuoteDesign), `schemas/`, `api/routes/`, `services/`.
  - `services/quotes.py` — reglas de cotizaciones: copia de datos, folio, estados, PDF congelado.
  - `services/users.py` — gestión de usuarios: niveles, protecciones, auditoría y `ensure_superuser()` (sincroniza el superusuario del `.env` al arrancar).
  - `services/quote_calc.py` — cálculos con `Decimal` (fuente de verdad de los importes).
  - `services/pdf/` — `renderer.py` (Jinja2 en sandbox → WeasyPrint), `templates/quote.html.j2`, `default_assets/` (logos incluidos), `sample.py` (datos de la vista previa del diseño).
  - `schemas/design.py` — `DesignConfig`: todo lo configurable del PDF y sus valores por defecto (la cotización de referencia OSC-976).
  - `services/assets.py` — imágenes `default:` (del proyecto) y `upload:` (subidas a `STORAGE_DIR/uploads`).
- `backend/storage/` — logos subidos y PDFs congelados (`quotes/<folio>.pdf`). No se versiona.
- `backend/alembic/` — migraciones. Cualquier cambio de modelo → `alembic revision --autogenerate -m "..."`, revisar el archivo y luego `alembic upgrade head`. En SQLite no uses `drop_constraint(None)`; nombra las llaves foráneas.
- `frontend/src/core/` — **lógica reutilizable sin DOM** (cliente API, auth, hooks, utilidades de dinero y fechas). No importar react-dom, react-router, Tailwind ni `window` aquí; el almacenamiento pasa por `core/storage.js`. `hooks/useQuoteDraft.js` tiene el estado del borrador como reducer puro.
- `frontend/src/web/` — UI web: `components/`, `pages/` (Quotes, QuoteEditor, DesignEditor, Clients, Products, Users…), `router.jsx`, `utils/` (descargas).

## Comandos
Backend (desde `backend/`):
```
.venv\Scripts\activate
pip install -r requirements-dev.txt
alembic upgrade head
uvicorn app.main:app --reload          # http://localhost:8000/docs
pytest                                 # pruebas del backend
```
El primer acceso se hace con el superusuario: define `SUPERUSER_EMAIL` y `SUPERUSER_PASSWORD` en `backend/.env` (ver `.env.example`) y arranca el backend; ese usuario crea a los demás desde `/usuarios`.

WeasyPrint necesita Pango/GTK. En Windows usa el "GTK3 Runtime Win64" (ya instalado en esta PC) o MSYS2 (`pacman -S mingw-w64-x86_64-pango` y `WEASYPRINT_DLL_DIRECTORIES=C:\msys64\mingw64\bin`). En Linux/Docker: `apt install libpango-1.0-0 libpangoft2-1.0-0 fonts-liberation`.

Frontend (desde `frontend/`):
```
npm install
npm run dev                            # http://localhost:5173
npm test                               # pruebas de core/ (Vitest)
npm run build
```

## Convenciones
- Textos de UI y mensajes de error en español.
- Dinero: `Decimal` en el backend; moneda `MXN` | `USD`; el tipo de cambio es MXN por 1 USD; IVA en `QUOTE_TAX_RATE` (16 %).
- Redondeo (igual en `quote_calc.py` y `core/utils/money.js`, con pruebas espejo): línea = redondeo half-up a 2 decimales de cant × precio; subtotal = suma de líneas; IVA = redondeo de subtotal × tasa. El backend recalcula siempre; lo que manda el frontend es solo cantidad y precio.
- Las partidas se guardan en la moneda de la cotización. `source_price`/`source_currency` guardan el precio del catálogo para reconvertir si cambia la moneda o el tipo de cambio; si el usuario escribe el precio a mano se vuelven null.
- Cliente, agente y partidas pueden venir del catálogo (`client_id`, `agent_id`, `product_id`) o ser texto libre. Sus datos se copian siempre en la cotización: editar o borrar el catálogo no cambia cotizaciones existentes.
- Folio `FOLIO_PREFIX-0001` consecutivo e inmutable (`folio_number` único; reintento si choca).
- Estados: solo `borrador` se edita o elimina. Al salir de borrador se congela el PDF en `storage/quotes/`; regresar a borrador lo borra. Cambiar el diseño no afecta cotizaciones congeladas.
- Plantilla PDF: solo presentación, lee `q` (datos ya calculados) y `cfg` (`DesignConfig`). Nada de lógica de negocio ni cálculos.
- Seguridad del PDF, sin excepciones: Jinja en `SandboxedEnvironment` con autoescape; WeasyPrint solo carga imágenes con el esquema `asset:` vía `AssetOnlyFetcher` (nunca http/file/data); colores y referencias de imagen se validan con regex en `DesignConfig`; los SVG subidos se rechazan si traen scripts o enlaces externos.
- La tabla del PDF imprime solo partidas reales (sin renglones vacíos de relleno); la nota de una partida es un sub-renglón sin precio.
- Banxico: serie SF43718 (FIX), header `Bmx-Token`, token en `backend/.env` → `BANXICO_TOKEN` (solo backend, nunca en el frontend). `services/banxico.py` consulta el último dato con caché en memoria de 1 h; `GET /api/exchange-rate` (`?refresh=true` ignora la caché) devuelve 503 con mensaje en español si falla. El editor de cotizaciones nuevas lo usa como tipo de cambio por defecto y tiene botón para actualizarlo; si Banxico falla, se captura a mano. Las cotizaciones existentes nunca se actualizan solas. También se muestra en el Dashboard.
- Usuarios y niveles: `gerencia` y `user` (`Role`, guardado como texto, sin ENUM de BD). Gerencia tiene los mismos privilegios que el superusuario (`User.is_manager`). El superusuario vive en el `.env` (`SUPERUSER_EMAIL`, `SUPERUSER_PASSWORD`): `ensure_superuser()` lo crea o sincroniza al arrancar (reactiva, resetea contraseña, solo uno) y la API no puede crearlo, editarlo, desactivarlo ni borrarlo. Gestión en `/api/users` con `ManagerUser`; `GET /api/users` (agentes activos) y `PATCH /api/auth/me/password` son para cualquier usuario. Reglas en `services/users.py`: nadie cambia su propio nivel, se desactiva ni se elimina (así nunca se queda el sistema sin gerencia); correo único en minúsculas; contraseña mínima `MIN_PASSWORD_LENGTH` (8) y máx. 72 bytes; borrado real solo si no tiene cotizaciones (`created_by_id`/`agent_id`), si no 409 y hay que desactivarlo. Auditoría: `created_by_id`, `updated_by_id`, `updated_at`. Hoy un `user` conserva el acceso al resto de módulos (cotizaciones, clientes, productos, diseño); solo la gestión de usuarios es de gerencia. En el frontend `useAuth().isManager` solo oculta pantallas; la barrera real es la API. Las pruebas usan `make_client(usuario)` y desactivan el superusuario del `.env`.
- Todas las rutas, salvo `/api/health` y `/api/auth/login`, requieren `CurrentUser` (`app/api/deps.py`; las de gestión de usuarios, además `ManagerUser`), incluidas las imágenes (`/api/assets/...`): el frontend las descarga como Blob.

## Despliegue (monolito en Docker / Easypanel)
- `Dockerfile` en la raíz: construye el frontend (`VITE_API_URL` vacío → mismo origen) y lo copia a la imagen del backend; FastAPI sirve `frontend/dist` en `/` con fallback de SPA (`FRONTEND_DIST`, ver `main.py`). `/api/*` sigue siendo la API.
- Al arrancar corre `alembic upgrade head` y luego uvicorn en el puerto 8000.
- Persistencia: monta un volumen en `/data` (SQLite `/data/cotizador.db` y `/data/storage`). Sin volumen se pierden los datos al redesplegar.
- Variables en Easypanel: `SECRET_KEY` (larga y aleatoria), `SUPERUSER_EMAIL`, `SUPERUSER_PASSWORD`, `BANXICO_TOKEN`, `FOLIO_PREFIX`, `CORS_ORIGINS` (el dominio público; no es necesario al ser mismo origen).
- Construcción local de prueba: `docker build -t ocdc-cotizador .` y `docker run -p 8000:8000 -v ocdc_data:/data -e SUPERUSER_EMAIL=... -e SUPERUSER_PASSWORD=... ocdc-cotizador`.
