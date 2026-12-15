# Foodwell API

Foodwell is an online grocery service: a PHP/MariaDB REST API with a browser client. Customers browse the catalog, keep a cart, save addresses and favorites, check whether Foodwell delivers to their area and place delivery orders. Staff manage the catalog, stock and delivery windows, see every customer's orders and move them through their delivery statuses. Staff and administrators manage customer accounts; administrators also moderate reviews.

Team project for 420-511-VA Web Services, Vanier College, Fall 2026. The submitted version is the tagged release on `main`; the final report records its tag and commit.

**Contents:** [Documentation](#documentation) · [Team](#team) · [Requirements](#requirements) · [Install and run locally](#install-and-run-locally) · [Deployment](#deployment) · [Using the API](#using-the-api) · [Features](#features) · [Clients](#browser-client-and-other-consumers) · [Testing](#testing) · [Database](#database) · [Troubleshooting](#troubleshooting) · [Known limitations](#known-limitations) · [Attribution and licences](#attribution-and-licences) · [AI-use disclosure](#ai-use-disclosure)

## Documentation

| Document | What it covers |
|---|---|
| [OpenAPI contract](docs/openapi.yaml) | All 49 operations: parameters, bodies, responses and every error code they can return |
| [Permission matrix](docs/SECURITY_ROUTE_MATRIX.md) | Who may call each operation: public, the owning customer, staff or administrator |
| [Security design](docs/SECURITY_DESIGN.md) | Roles, sessions, login limits, ownership rules and logging |
| [Representation matrix](docs/REPRESENTATION_MATRIX.md) | Which routes answer in JSON, XML and YAML, and how `Accept` and `Content-Type` are handled |
| [Database guide](database/README.md) | Tables, keys, relationships, migrations and upgrade paths |
| [Testing guide](docs/TESTING.md) | Every automated suite, the Postman collections and their environments |
| [Browser client guide](client/README.md) | The client's pages and walkthroughs to try with sample data |
| [Delivery-area integration](docs/DELIVERY_AREA_INTEGRATION.md) | The composite delivery lookup: provider, caching, demo modes and failure behavior |
| [Checkout demo](docs/CHECKOUT_DEMO.md), [cart and checkout handoff](docs/CART_CHECKOUT_HANDOFF.md), [checkout integrity](docs/ORDER_CHECKOUT_INTEGRITY.md) | Checkout transaction, locking and stock rules |
| [Catalog integrity](docs/CATALOG_INTEGRITY.md) | Catalog failure cases and the bugs they found |
| [QA plan](docs/BUILD3_QA_PLAN.md) and [QA report](docs/Foodwell_QA_Report.pdf) | What was tested for Build 3, the defects found, their corrections and retests |

## Team

| Member | Features | Shared work |
|---|---|---|
| Will (@Wlszn) | Products, inventory adjustments, delivery slots | Response formats and documentation review |
| Sean (@seanlussier1) | Customers, sessions, carts, favorites | Authentication helpers and external integration |
| Mohamed Amine (@MohAmine2006) | Categories, checkout, orders, addresses, reviews, order history | Errors, logging and transactions |

Each owner supplied the database changes, validation, permissions, tests, OpenAPI and client pages for their features. Reviews rotate: Will reviews Sean, Sean reviews Mohamed, Mohamed reviews Will. Work is tracked on the [project board](https://github.com/users/seanlussier1/projects/5) (views: All work, Bugs, Build 2 and Build 3).

## Requirements

| Tool | Version |
|---|---|
| PHP | 8.0 or newer, with PDO, `pdo_mysql`, cURL, `mbstring` and `xmlwriter` (and `pdo_sqlite` for the unit tests). CI runs PHP 8.0 and 8.2. |
| MariaDB | The version bundled with WampServer or MAMP works. CI runs MariaDB 11.4. |
| Composer | 2.x |
| Node.js and npm | Only for the Newman and client tests. CI runs Node 22. |
| Git | Any recent version |

Enable the PHP extensions in the configuration used by both your web server and the command line. Use WampServer on Windows, MAMP on macOS, or any equivalent PHP/MariaDB installation; Apache is optional when you use the PHP development server.

Run every command from the Foodwell folder. Check that `php --version` and `composer --version` work in your terminal, and start WampServer (or MAMP) before you begin.

## Install and run locally

### 1. Get the code and dependencies

```powershell
git clone https://github.com/seanlussier1/Foodwell.git
cd Foodwell
composer install
npm ci          # only needed to run the Newman and client tests
```

If you already have the project, open its folder and run `composer install`. These instructions describe `main`.

### 2. Create a local database account

Open phpMyAdmin, sign in as a MariaDB administrator, and import `database/create-user.sql`. Review/change its development password before importing. The script grants access to `foodwell` and the isolated `foodwell_empty` fixture.

If the `foodwell` account already exists, `CREATE USER IF NOT EXISTS` does not reset its password. Use the account's actual password in the next step.

### 3. Configure the connection

```powershell
Copy-Item .env.example .env
```

Edit `.env` to match your machine:

```dotenv
DB_HOST=127.0.0.1
DB_PORT=3307
DB_NAME=foodwell
DB_USER=foodwell
DB_PASS=change_me
APP_BASE_PATH=
```

This Wamp installation uses MariaDB port **3307**. Other machines may use **3306**; check your MariaDB settings. `change_me` matches the unedited development account script; replace it if you changed the password. Never commit `.env`.

Leave `APP_BASE_PATH` empty for `composer start`. Under Apache in a subfolder, set it to that URL prefix, such as `/foodwell-api`.

Login requires a private `AUTH_LIMITER_SECRET` of at least 32 characters. Generate one locally and paste the output after `AUTH_LIMITER_SECRET=` in `.env`. Keep the same value across workers.

```powershell
php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"
```

The other settings in [`.env.example`](.env.example) have working defaults:

| Setting | Purpose |
|---|---|
| `CORS_ALLOWED_ORIGINS` | Browser origins allowed to call the API from another site (default: the separate client on port 8081) |
| `DELIVERY_AREA_PREFIXES` | Postal prefixes Foodwell delivers to (classroom demo: H3N, H3S, H3R) |
| `POSTAL_LOOKUP_MODE`, `APP_POSTAL_DEMO` | Live postal lookup (normal) or labeled demo modes for local testing |
| `POSTAL_CA_BUNDLE` | Trusted CA bundle for PHP cURL on Windows, if PHP lacks one |
| `DELIVERY_API_BASE_URL` | API address used by the PHP consumer scripts |
| `CHECKOUT_DEMO_EMAIL`, `CHECKOUT_DEMO_PASSWORD` | A synthetic customer account for the PHP checkout consumer (empty by default) |

### 4. Choose a fresh installation or an upgrade

**Fresh or disposable development database:**

```powershell
composer db:setup
```

**This deletes all project tables in DB_NAME and reloads synthetic data.** Confirm the database name and back up any records you need before running it. Run it again at any time to reset the demo data.

The seed creates 4 categories, 10 products, 4 demo accounts, 2 inactive sessions, 2 carts, 2 cart items, 4 delivery slots, 5 orders, 6 order items, 2 addresses, 3 favorites, 2 reviews, 1 inventory adjustment and 5 order baseline events. All demo accounts use `FoodwellDemo!2026`, stored as a password hash: `alex@example.com` and `sam@example.com` (customers), `staff@example.com` (staff) and `admin@example.com` (administrator). These accounts are only for local demonstrations.

**Existing database with records to preserve:** back up first, select that database in phpMyAdmin, then use its Import tab:

| Existing schema | Import in order |
|---|---|
| Original two-table Build 1 | `002_full_project.sql`, then `003_project_expansion.sql`, then `004_auth_login_limits.sql` |
| Nine-table foundation | `003_project_expansion.sql`, then `004_auth_login_limits.sql` |
| Expanded 14-table schema without `auth_login_limits` | `004_auth_login_limits.sql` only |
| Current 15-table schema including `auth_login_limits` | No migration needed |

All migration files are in [database/migrations](database/migrations/). Run each migration once. Do not import `schema.sql` or the full seed over existing data. MariaDB schema changes commit automatically; restore your backup if an upgrade fails partway. Migration 003 adds baseline events for existing order states without inventing their earlier history.

### 5. Start and check the application

```powershell
composer start
```

Open [the Foodwell client](http://localhost:8080/client/) and sign in with a demo account. Check [product 101](http://localhost:8080/api/v1/products/101) for Whole Milk 2L. In phpMyAdmin, select `foodwell` to see the 15 tables and seeded records. Press **Ctrl+C** in the terminal to stop the server.

For Apache instead, set the site DocumentRoot to `public/`, enable `mod_rewrite`, and allow the supplied `.htaccess`. If you use a subfolder URL, set `APP_BASE_PATH` (step 3).

| Setup | API base URL | Browser client |
|---|---|---|
| `composer start` | `http://localhost:8080/api/v1` | `http://localhost:8080/client/` |
| Wamp, Apache subfolder `foodwell-api` | `http://localhost/foodwell-api/api/v1` | `http://localhost/foodwell-api/client/` |
| MAMP | `http://localhost:8888/api/v1` | `http://localhost:8888/client/` |

## Deployment

Foodwell is **not deployed** to a public server. It runs locally only: the demonstrations and all manual testing used the setups above (Wamp, MAMP or the PHP development server) with a local MariaDB database, over plain HTTP on localhost. GitHub Actions installs and tests every push to `main` on a temporary MariaDB server, which shows a clean install works, but it is not a deployment.

A real deployment would need:

- PHP 8 with the extensions above, and Apache serving `public/` with `mod_rewrite` and the supplied `.htaccess`;
- a MariaDB database loaded with `database/schema.sql` (and the seed only for a demo), or upgraded with the migrations;
- a private `.env` (or server environment variables) with the database settings, a unique `AUTH_LIMITER_SECRET`, the real client origin in `CORS_ALLOWED_ORIGINS`, and `APP_BASE_PATH` if the API lives in a subfolder;
- **HTTPS**, because sessions are bearer tokens sent with every request;
- a writable `var/postal-cache/` folder for the delivery lookup cache;
- a scheduled task that clears old login counters, for example `DELETE FROM auth_login_limits WHERE window_start < UTC_TIMESTAMP() - INTERVAL 7 DAY`.

## Using the API

### Base URL and signing in

Every route is under `/api/v1` (see the base URLs above). Products, categories, delivery slots, reviews and the delivery lookup are public to read. Everything else needs a session:

1. Sign in with `POST /api/v1/auth/sessions` and a JSON body `{"email": "alex@example.com", "password": "FoodwellDemo!2026"}`. The 201 response contains `accessToken`, `expiresAt` and the account.
2. Send `Authorization: Bearer <accessToken>` with each request. Sessions last 2 hours.
3. `GET /api/v1/auth/sessions/current` shows who is signed in; `DELETE` on the same route signs out.

Without a working session a protected route returns **401**; with the wrong account or role it returns **403** and changes nothing. The [permission matrix](docs/SECURITY_ROUTE_MATRIX.md) lists the rule for every route.

Login is limited to 5 failed attempts per account and 30 attempts per network address in 15 minutes; past that it returns **429** with `Retry-After`. Without `AUTH_LIMITER_SECRET` it returns **503**. Login uses the connection's address (`REMOTE_ADDR`), not forwarded headers.

### Response formats

Product, category and delivery slot routes answer in JSON, XML or YAML, chosen with the `Accept` header (`application/json`, `application/xml`, `application/yaml`); other types get 406. Customer, cart, order, session and delivery-option routes answer in JSON only and give 406 for XML or YAML. Request bodies are JSON on every route; another `Content-Type` gets 415. Checkout can return 422 before checking the `Content-Type`, because its permission check reads `customerId` from the body first. The [representation matrix](docs/REPRESENTATION_MATRIX.md) has the route-by-route rules.

### Errors

Every error uses the same body: `{"error": {"status": 422, "message": "...", "details": {...}, "requestId": "..."}}`. `details` names the fields that failed, when there are any. Each response carries an `X-Request-ID` header with the same request ID, and the server writes JSON log lines with that ID to PHP's error log, so a failed request can be matched to its log entry. Error bodies do not contain SQL, stack traces, file paths or passwords.

| Status | Meaning |
|---|---|
| 400 | Malformed JSON, a body that is not a JSON object, or an invalid or unknown query parameter |
| 401 | No session, or an expired, revoked or invalid one |
| 403 | Signed in, but not allowed (wrong role or another customer's data), or a browser page from an origin that is not allowed |
| 404 | No such record |
| 406 / 415 | Unsupported `Accept` / unsupported request `Content-Type` |
| 409 | Conflict with the current data: duplicate, out of stock, full delivery window, or an order status change that is not allowed |
| 422 | The body was readable but a field is invalid |
| 429 / 503 | Login limit reached / login not configured |
| 500 | Unexpected server or database error, logged with the request ID |

### Collections

Most list routes take `page` and `limit` (maximum 100). Extra filters:

| Route | Filters and sorting |
|---|---|
| `GET /products` | `category` (ID), `search` (name contains), `sort` = `name`, `-name`, `price` or `-price`; `limit` defaults to 10 |
| `GET /customers` (staff/admin) | `search` (first or last name), `isActive` = `true` or `false` |
| `GET /orders` (staff/admin) and `GET /customers/{id}/orders` | `status`: one exact status, or `active` for pending, packed and out-for-delivery |
| `GET /delivery-slots` | `date` (`YYYY-MM-DD`, UTC), `available` = `true` or `false` |

Product, customer and order lists end with the ID as a tie-breaker, so pages never overlap. Unknown, repeated or invalid query parameters return 400. Product and customer lists return `next` and `previous` links that keep the filters; an empty result, or a page past the end, is still 200 with an empty `data` list.

### Calling the API from another site (CORS)

Same-origin requests always work. Pages on another origin must be listed in `CORS_ALLOWED_ORIGINS` (default `http://localhost:8081,http://127.0.0.1:8081`); other origins get 403 on every route. Preflight `OPTIONS` requests return 204 before the database is touched and allow GET, POST, PUT, PATCH, DELETE and OPTIONS with the `Accept`, `Content-Type` and `Authorization` headers. CORS is browser policy, not identity: it does not replace signing in.

## Features

### Catalog: products, categories, delivery slots and stock

- **Products and categories** are public to read. Creating, updating or deleting them needs a staff or administrator session; the permission check runs before the body is read, and a refused request changes nothing. A category with products cannot be deleted (409), and a product with stock history is deactivated instead of deleted.
- **Delivery slots** (`/delivery-slots`) are delivery windows with `startsAt`/`endsAt` in UTC, `capacity`, `bookedCount`, `availableCapacity`, `isActive` and `isAvailable` (active, in the future and not full, the same rule checkout uses). Staff create and change them with a body such as `{"startsAt": "2026-11-20T19:00:00Z", "endsAt": "2026-11-20T21:00:00Z", "capacity": 4, "isActive": true}`. Times need `Z` or `+hh:mm`; windows are at most 12 hours, start in the future and at most 365 days ahead; capacity is 1–1000. Once orders are booked, a window cannot move and its capacity cannot drop below the bookings (409). Deactivate a slot to stop new bookings; a slot any order has used cannot be deleted (409).
- **Inventory adjustments** let staff change stock by hand: `POST /products/{id}/inventory-adjustments` with `{"quantityChange": 12, "reason": "restock", "note": "Tuesday delivery"}`. A restock must be positive, damage negative, and a correction can go either way. The product row is locked while the stock changes and the audit row is written in the same transaction, so two adjustments at the same moment never overwrite each other. The acting account and the before/after balances come from the server. A change that would take stock below 0 or above 1,000,000 returns 409 and saves nothing. History is read newest first with `GET /products/{id}/inventory-adjustments` and `GET /inventory-adjustments/{adjustmentId}`. Adjustments cannot be edited or deleted; fix a mistake with a new `correction`. Checkout and cancellation update stock automatically.

### Customer accounts and sessions

- **Registration** (`POST /customers`) accepts `firstName`, `lastName`, `email`, `password`, and optional nullable `address`/`phone`. Names are trimmed (1–100 characters); email is trimmed and lowercased (at most 254 characters). Passwords are 8–72 bytes, are not trimmed, and are stored with bcrypt. Registration always creates an active customer; roles, activation and unknown fields sent by the client are rejected. Responses never include passwords or hashes. A duplicate email returns 409.
- **Profiles**: `GET` and `PUT /customers/{id}` need a session as that customer or an administrator. `PUT` requires `firstName`, `lastName` and `email` and clears omitted optional fields; the password, role and activation cannot be changed through it.
- **Administration** (staff or administrator): `GET /customers` lists customer accounts by ID with the filters above and a `metadata` block (`page`, `limit`, `total`, `totalPages`, `next`, `previous`). `PATCH /customers/{id}` with exactly `{"isActive": false}` deactivates a customer, keeps their history and revokes their sessions in the same step. Staff and administrator accounts cannot be deactivated (403).

### Carts, checkout and orders

- **Carts** need a session as that customer or an administrator. `GET /customers/{id}/cart` reads the cart; `POST .../cart/items` adds `{productId, quantity}` (200 when it increases an existing line, 201 for a new one, so do not blindly retry it); `PUT .../cart/items/{itemId}` sets `{quantity}`; `DELETE` removes the line. Quantities are 1–1,000,000. Inactive or out-of-stock products and too-large combined quantities return 409 without partial changes. Totals use current prices and are not checkout guarantees; cart edits do not change stock.
- **Checkout** (`POST /orders`) takes the customer's ID and either an owned saved `addressId` or a typed `deliveryAddress`, plus an optional `deliverySlotId`. In one transaction it locks the products and the slot, checks stock and capacity, copies the address onto the order, creates the order, lowers stock and empties the cart. An empty cart, missing stock, or an inactive, past or full slot returns 409 and saves nothing.
- **Orders**: a customer reads their own orders (`GET /customers/{id}/orders`, `GET /orders/{id}`) and their status history (`GET /orders/{id}/status-events`). Staff and administrators list every order with `GET /orders`, move an order forward one step at a time with `PATCH /orders/{id}` (pending → packed → out for delivery → delivered; anything else returns 409) and cancel pending or packed orders. Cancellation returns the items to stock once and frees the delivery window. Every change is recorded in the status history. The full order at `GET /orders/{id}` is only for its customer or an administrator; staff work from the list, the history and the status change.

### Saved addresses, favorites and reviews

- **Saved addresses** (`/customers/{id}/addresses`) belong to one customer; only that customer can read or change them. The postal code must be a Canadian one such as H3N 1X1 and is saved as `A1A 1A1`; only `CA` is supported as the country. An order keeps a copy of the address, so later edits do not change past orders.
- **Favorites** (`/customers/{id}/favorites`) are owner-only and paginated (limit 20 by default). `PUT` and `DELETE /customers/{id}/favorites/{productId}` are idempotent: saving an unknown product returns 404, removing a product that is not a favorite returns 204. Unavailable products stay in the list until removed.
- **Reviews** are public to read (`GET /products/{id}/reviews`, `GET /reviews/{reviewId}`). A customer writes one review per product (a second returns 409) and edits or deletes their own; administrators can delete any review.

### Delivery-area lookup (composite service)

`GET /api/v1/delivery-options?postalCode=H3N%201X1` is public. It combines external area data from Zippopotam.us/GeoNames with Foodwell's own data: the configured delivery prefixes and the open delivery windows with their remaining capacity. It sends only the first three characters of the postal code to the provider, does not verify a full address and does not reserve a slot. Results are labeled live, cached or demo. If the provider fails or times out, the response is clearly marked partial with unknown eligibility instead of inventing data. The H3N/H3S/H3R prefixes are classroom demo rules, not a real delivery promise. Details, caching and the demo modes are in the [delivery-area guide](docs/DELIVERY_AREA_INTEGRATION.md).

## Browser client and other consumers

The browser client in `client/` uses the API for every page: **Shop** (cart, saved addresses, delivery windows and checkout), **Products** (the catalog; staff also create, edit and delete products and change stock), **Orders** (order history, and for staff every order, status changes and cancellation), **Customers** (staff and administrators), **Delivery** (area lookup), **Register** and **Account** (sign in). It keeps the session token in memory only and never stores it in the browser. See the [client guide](client/README.md) for walkthroughs.

To show cross-origin use, serve the client separately with `php -S localhost:8081 -t client`, open `http://localhost:8081` and set the API address under **API connection**.

Two PHP command-line consumers call the same API with cURL:

- `php scripts/delivery-client.php "H3N 1X1"` runs the delivery lookup (`DELIVERY_API_BASE_URL` sets the API address).
- `php scripts/checkout-client.php CUSTOMER_ID PRODUCT_ID 'SYNTHETIC ADDRESS'` signs in with `CHECKOUT_DEMO_EMAIL` and `CHECKOUT_DEMO_PASSWORD` and places a real order in the local database. It only calls a localhost API.

## Testing

GitHub Actions runs the whole suite on every push and pull request to `main`, on PHP 8.0 and 8.2 with a temporary MariaDB 11.4 server. The [testing guide](docs/TESTING.md) explains every suite and the Postman collections.

To run it locally, use a **dedicated disposable MariaDB server** whose account can create and drop databases. Set `SCHEMA_TEST_HOST`, `SCHEMA_TEST_PORT`, `SCHEMA_TEST_USER` and `SCHEMA_TEST_PASS` for that server (and `DB_*` for the API checks), set `FOODWELL_DISPOSABLE_TESTS=1`, then run:

```powershell
composer test:unit                  # 88 PHPUnit tests, no database
node --test tests/client/*.test.js  # browser session tests
composer test:integration           # every check script and Newman collection
```

Each script creates a randomly named database and deletes it afterwards. The exception is `composer check` (also part of `composer test:integration`), which resets `DB_NAME` and `foodwell_empty` to the seed. Never point the suites at data you need.

| Command | What it checks |
|---|---|
| `composer check` | Build 1 checks: product 200 and 404, a populated list and an empty list |
| `composer test:api` / `test:orders` / `test:catalog` / `test:inventory` / `test:security` | The Postman collections with Newman on a fresh database: 12, 14, 44, 24 and 475 requests |
| `php scripts/check-schema.php`, `check-upgrade-paths.php` | Fresh schema (72 checks) and every upgrade path compared with a fresh install |
| `php scripts/check-auth.php`, `check-authorization.php` | Login, sessions, throttling, roles and ownership |
| `php scripts/check-registration.php` | Registration, profiles, the customer list, deactivation and CORS (124 checks) |
| `php scripts/check-products.php`, `check-catalog-authorization.php`, `check-catalog-integrity.php` | Products (81), catalog permissions (251) and catalog failure cases, including a forced server error matched to its log line (236) |
| `php scripts/check-delivery-slots.php`, `check-inventory-adjustments.php` | Delivery slots (71) and stock changes, including 10 parallel requests (66) |
| `php scripts/check-cart.php`, `check-order-concurrency.php` | Carts (79) and competing checkouts |
| `php scripts/check-favorites.php`, `check-address-review-peer.php` | Favorites (27), addresses and reviews (28) |
| `php scripts/check-delivery.php` | Delivery lookup with labeled provider doubles (62); add `--live` for real provider calls (69) |
| `php scripts/check-representations.php` | JSON, XML and YAML responses compared value by value (457) |

To rehearse the catalog, delivery slot and inventory demo, run `php scripts/demo-catalog-rehearsal.php`: it plays the demo in order on a disposable database and prints each status and the database state.

## Database

The database has 15 tables. The [database guide](database/README.md) explains the keys, relationships and migrations, and [`database/ERD.png`](database/ERD.png) shows every table with its columns, keys and relationships (drawn from `database/schema.sql`).

- The database enforces keys, foreign keys and uniqueness. The application enforces roles, ownership, stock and capacity, inside transactions.
- Address selection verifies ownership and copies the delivery address into the order.
- Cart and checkout totals and stock are calculated server-side in a transaction.
- Manual stock changes write an audit record with the actor and before/after balances.
- Order changes append status events in the same transaction; cancellation restores stock only once.

Request path: browser → `public/index.php` → router → controller → repository → MariaDB → response.

## Troubleshooting

| Problem | What to check |
|---|---|
| The API cannot connect to the database | `DB_PORT` (Wamp often uses 3307, others 3306), `DB_USER` and `DB_PASS` in `.env` |
| Login returns 503 | `AUTH_LIMITER_SECRET` is missing or shorter than 32 characters |
| Login returns 429 | Too many attempts; wait the number of seconds in `Retry-After` (at most 15 minutes) |
| Protected routes return 401 | Sign in again: sessions last 2 hours, and the browser client forgets the session when the page reloads |
| Every route returns 403 "This browser origin is not allowed." | Add the page's origin to `CORS_ALLOWED_ORIGINS`, or open the client from the API's own address |
| Routes are not found under Apache | Set `APP_BASE_PATH` to the subfolder (such as `/foodwell-api`) and enable `mod_rewrite` |
| The delivery lookup says eligibility is unknown | The postal provider could not be reached. On Windows, set `POSTAL_CA_BUNDLE`; never turn off TLS verification |
| A route returns 406 | That route does not support the requested format; ask for `application/json` |

## Known limitations

**Process**

- **Time.** Three builds had to fit in one semester alongside other courses, so some features stayed small: there is no password change or reset, a deactivated customer cannot be reactivated, categories cannot be renamed (no update route), and the browser client is functional rather than polished.
- **Review.** Every change was meant to be reviewed by a teammate before merging. Near the final deadline nobody was available to review every last change, so the final fixes rely on the automated suites and CI rather than a full teammate review.

**Environment**

- **Local only.** The service is not deployed, and it runs over plain HTTP on localhost. See [Deployment](#deployment) for what a real deployment would need.
- **External provider.** The delivery lookup depends on Zippopotam.us being reachable, checks only the three-character postal area, and uses classroom demo delivery prefixes.
- **Logs** go to PHP's error log. The application does not rotate or expire them, and old login counters must be cleared by a scheduled task.

**Behavior**

- There are no payments: an order is placed without paying.
- The browser client keeps the session in memory only, so reloading or opening a new tab signs you out.
- The login limit counts attempts per network address, so people sharing one address share the 30 attempts.
- XML and YAML are available only for product, category and delivery slot responses. All request bodies are JSON.
- List responses are not uniform: products and orders use `meta`, customers, favorites and stock history use `metadata`, other lists return only `data`, and a customer's order history is a plain array.
- A typed delivery address at checkout is free text (up to 500 characters) and is not checked. The postal-code rule applies to saved addresses, and only to addresses saved or edited after it was added.
- Staff cannot open a single order's full details; only its customer or an administrator can.
- Server errors (500) are tested by the PHP check scripts with forced database failures, not by the Postman collections.

## Attribution and licences

- **Postal-area data:** [Zippopotam.us](https://www.zippopotam.us/), built on [GeoNames](https://www.geonames.org/) data. GeoNames asks for credit and a link ([terms](https://www.geonames.org/export/)) and provides the data as-is. The client and every delivery-lookup response name both sources with links.
- **Development tools:** [PHPUnit](https://phpunit.de/) 9.6 (BSD-3-Clause) and its dependencies (MIT and BSD-3-Clause), and [Newman](https://github.com/postmanlabs/newman) 6.2 (Apache-2.0). They are installed only for testing; the API itself has no third-party runtime packages.
- **Continuous integration** uses the GitHub Actions `actions/checkout`, `actions/setup-node` and `shivammathur/setup-php`.
- **Course material:** the deliverable structure follows the 420-511-VA project guide and templates by Pravish Sainath (2026).
- **Data:** all accounts, products, orders and addresses are synthetic. Product image URLs point to `example.com` placeholders; no real images are included.
- **Foodwell's own code** was written by the team for this course. No open-source licence has been applied to it.

## AI-use disclosure

| Member | Tool | Purpose and affected work | What the member verified |
|---|---|---|---|
| Will | Claude (Anthropic) | Explanations and debugging help; drafting code, tests and Postman requests for Will's assigned issues, including the staff order list and status-change screens; running the QA suites and drafting the QA report; final documentation review, the API contract cleanup and the postal-code validation | Reviewed every change before committing it himself, and ran the automated suites and CI |
| Sean | *To be completed by Sean: tool(s), or "no generative AI used"* | | |
| Mohamed Amine | *To be completed by Mohamed: tool(s), or "no generative AI used"* | | |

The team is responsible for the submission and can explain and reproduce every part of it.
