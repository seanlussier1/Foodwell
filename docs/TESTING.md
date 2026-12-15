# Testing Foodwell

GitHub Actions runs the test workflow on pushes to `main` and pull requests targeting `main`. See the [Actions runs](https://github.com/seanlussier1/Foodwell/actions/workflows/ci.yml) for results and logs for each commit. Both the PHP 8.0 and PHP 8.2 checks and an approving review are required to merge into `main`.

## Run locally

Install the locked dependencies with `composer install` and `npm ci`. Run the independent checks with:

```sh
composer test:unit
node --test tests/client/*.test.js
```

For the integration suite, use a **dedicated disposable MariaDB server** and a test account permitted to create and drop databases. Set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, `SCHEMA_TEST_HOST`, `SCHEMA_TEST_PORT`, `SCHEMA_TEST_USER`, and `SCHEMA_TEST_PASS` to the test server. Then set `FOODWELL_DISPOSABLE_TESTS=1` and run `composer test:integration`.

The original product regression resets the database named by `DB_NAME` and `foodwell_empty`. Never point the suite at shared, personal, or production data. The remaining integration scripts create their own temporary databases. See [database setup and migrations](../database/README.md).

The integration runner includes Newman collections (customer, orders, catalog, inventory and the security-first `Foodwell_Security_Full` collection, also runnable alone with `composer test:security`), and checks for schema and upgrade paths, product reads and writes, authentication, authorization, registration, cart, delivery, slots, catalog integrity, concurrent orders, representations, favorites, inventory adjustments, and the independent address/review checks. Run an individual `scripts/check-*.php` script for a focused check; most use the `SCHEMA_TEST_*` settings above.

## Postman collections

All collections are in `requests/`. In Postman, choose **Import** and select the collection files, plus the environment for your setup:

| Environment file | `baseUrl` |
|---|---|
| `Foodwell_Wamp.postman_environment.json` | `http://localhost/foodwell-api/api/v1` |
| `Foodwell_Local_8080.postman_environment.json` | `http://localhost:8080/api/v1` (`composer start`) |
| `Foodwell_MAMP.postman_environment.json` | `http://localhost:8888/api/v1` (MAMP on macOS) |

Select the environment at the top right of Postman before sending requests; it overrides each collection's default address. Every collection signs in its own accounts, so run its requests in order, from the top of a folder. Use a local database loaded with the synthetic seed (`composer db:setup`), never shared data.

| Collection | What it covers | Requests run | Run automatically by |
|---|---|---|---|
| `Foodwell_Security_Full` | The whole API, security first: Class Demo folders (error cases, who can see which orders, every checkout outcome including the empty cart); then 0–9 sign-in, authentication and throttling, 401 without a login on all 38 protected operations, 403 for the wrong role or owner, tampering, staff powers, injection and bounds, CORS, and a customer's full journey; then 10–14: 400/415/422 on bad input, 404 on missing ids, 406 for an unsupported `Accept` on every route, owner checks and conflicts, and 403 on every route for a page from another website | 475 | `composer test:security` |
| `Foodwell_Catalog_Slots` | Products, categories and delivery slots: filters, paging links, XML, permissions, conflicts, a slot used at checkout | 44 | `composer test:catalog` |
| `Foodwell_Inventory_Adjustments` | Stock adjustments: permissions, validation, stock limits, history paging | 24 | `composer test:inventory` |
| `Foodwell_Orders_Checkout` | Checkout from a saved address, stock and history updates, order ownership | 14 | `composer test:orders` |
| `Foodwell_Customer_Auth_Cart` | Registration, login errors, ownership, cart changes, logout and revocation | 12 | `composer test:api` |
| `Foodwell_Cart` | Step-by-step cart walkthrough on a new account: add, change, refused changes (409, 422), remove | 12 | manual |
| `Foodwell_Build2_Demo` | The Build 2 demonstration: original GETs, filters and `next` links, create/update/delete, formats, the composite delivery lookup | 23 | manual (folder 5 calls the live postal provider; 5b needs the demo-timeout setting) |
| `Foodwell_Empty_Cart_Checkout` | Two requests: sign in as Sam, then checkout with his empty cart (409) | 2 | manual |

Folders 10–14 of the security collection were built by checking every response code the OpenAPI contract documents against the running API, and the contract lists only codes the API can actually return. At least one request asserts each of them, except two that need a broken server: 500 (a forced database failure; `check-catalog-integrity.php`, `tests/orders/CheckoutIntegrityTest.php` and the other PHP checks cover 500 and rollback with test triggers) and 503 at login (no `AUTH_LIMITER_SECRET`).

## QA plan and report

The [Build 3 QA plan](BUILD3_QA_PLAN.md) records what was planned for Build 3 and who reran each area. The submitted QA report is [`Foodwell_QA_Report.pdf`](Foodwell_QA_Report.pdf) (Word version: `Foodwell_QA_Report.docx`). These record results at the commits they name; rerun the suites above for the current state.

## Outside CI

The delivery tests use labeled provider doubles. A live-provider lookup, browser walkthrough, deployment verification, and manual demonstrations require separate checks. Do not record passwords, tokens, or personal data in test reports.
