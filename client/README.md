# Foodwell browser client

Use **Shop** and **Delivery** to shop and check delivery windows. After you sign in, use **Account** to manage your session. Staff and administrators also see **Customers**, **Products**, and **Orders**. Reloading the page signs you out.

## Shopping and checkout

New customers can choose **Sign in → Create an account**, enter their name, email and password, and then sign in. Registration uses the public customer endpoint and does not accept role or activation fields. The form checks matching passwords and displays API validation or duplicate-email errors. Use synthetic accounts when testing locally.

Signed-in customers can save products to favorites from the shop, browse their saved products across pages and remove them. Favorites are private to the owning customer; staff and administrator accounts cannot access another customer's list.

The checkout page is at `/client/shop.html` (or `shop.html` on the separate client server). Sign in as an active customer to use that account's cart. Browse products, add or update cart lines, and optionally check a postal area and select a delivery window. In **Saved addresses**, add, edit or delete an address. The postal code must be a Canadian one such as H3N 1X1; the API refuses anything else with 422 and saves the code as `A1A 1A1`. At checkout, choose a saved address or enter one manually. Checkout rechecks window capacity and records a copy of the address on the order. The confirmation reads back the saved order.

Choose **View reviews** on a product to read its reviews. Signed-in customers can submit one review per product and edit or delete their own reviews. Administrators can delete reviews for moderation.

See [checkout demonstration and evidence](../docs/CHECKOUT_DEMO.md) for the PHP consumer, concurrent booking check and manifest contribution.

## Manage orders

1. Sign in with a staff or administrator account and open **Orders**.
2. **All orders** lists every customer's orders, newest first, 10 per page (`GET /api/v1/orders`). It starts on **Current orders** (pending, packed or out for delivery); the **Show** menu switches to all orders or one status. Select **Open** on a row, or type an order number under **Find order**. The customer also sees the number on the checkout confirmation.
3. To move an order forward, pick the next status under **Change status to** and select **Update status**. Orders only move forward one step: pending → packed → out for delivery → delivered. The menu offers only that next step, and the server refuses any other change with 409.
4. To cancel a **pending** or **packed** order, select **Cancel order**, then **Confirm cancellation** to finish or **Keep order** to leave it as it is.

After a cancellation, the status changes to **cancelled** and the items go back into stock. If the order had a delivery window, one space opens up in that window. Once an order is out for delivery it can no longer be cancelled, and delivered or cancelled orders have no further status change. Each change is recorded in the order's status history with the account that made it.

To try this locally, use the [demo accounts](../README.md#4-choose-a-fresh-installation-or-an-upgrade). As a customer, note the product's stock count and the number of spaces in a delivery window, then place a sample order using that window. Sign out, sign in as staff, and cancel the order. Finally, sign back in as a customer and check **Shop** and **Check delivery windows** to see that both counts are back to their starting values.

## Products and delivery

The Products page (`products.html`, Will) is visible to staff and administrators. It lists, filters and pages the catalog, creates and edits products, deactivates and deletes them, and previews a product as JSON, XML or YAML. Its **Stock** button opens the inventory-adjustment panel: choose restock, damage or correction, enter the quantity (and an optional note), check the live "before → after" preview, then record it. The panel shows the product's history newest first, five changes per page. Browser checks mirror the API rules; tick **Skip browser checks** to send the values as typed and show the server's 422 or 409.

The separate `delivery.html` page provides the #37 public delivery-area checker. Open it through the dashboard's **Check delivery area** link or directly at `http://localhost/foodwell-api/client/delivery.html`. With the separate client server, use `http://localhost:8081/delivery.html`. It combines Zippopotam.us/GeoNames postal-area details with Foodwell delivery windows and handles partial provider failures. See [integration documentation](../docs/DELIVERY_AREA_INTEGRATION.md) for configuration, attribution, limitations, PHP consumption and controlled demo modes.

## Start with Wamp

1. Keep Wamp running and use an updated development database with synthetic data.
2. In the application's `.env`, use the intended database settings and set `AUTH_LIMITER_SECRET` (needed for sign-in).
3. Open `http://localhost/foodwell-api/client/`. The dashboard infers the API base `http://localhost/foodwell-api/api/v1`.

Alternatively, to demonstrate cross-origin browser consumption, run from the repository root:

```powershell
php -d xdebug.mode=off -S localhost:8081 -t client
```

Leave that terminal open and visit `http://localhost:8081`. Its default API is the Wamp Apache URL above. For a separate API started with `composer start`, open **Sign in → API connection** and enter `http://localhost:8080/api/v1` before signing in or choosing **Create an account**. The client keeps this selection in memory, so check it again after a reload. For a single-server setup, open `http://localhost:8080/client/` directly.

`CORS_ALLOWED_ORIGINS` defaults to `http://localhost:8081,http://127.0.0.1:8081`. Add a different intentional client origin if using a different port. Same-origin calls also work. Do not open index.html using file://.

## Workflow

- Search first/last names, filter active status and navigate pages.
- Create a synthetic customer. Successful creation resets filters and opens the final page so the new account is visible.
- Edit a row to load its profile; save uses PUT and never sends a password.
- Deactivate a synthetic customer with PATCH. Confirm the action, then select Inactive to see it. The account/history remain in the database and existing sessions are revoked. Reactivation is not provided.
- Blank required fields are caught in JavaScript without a request. Detailed rules remain server-side: a nonempty invalid email or a short nonempty password produces the backend's structured 422 feedback. Forms use novalidate deliberately so the lab can demonstrate both layers.

The collection and deactivation routes require a staff or administrator sign-in; profile routes allow the customer themself or an administrator. The session token is kept in memory and sent as a bearer header; browser fetches do not send cross-origin cookies.

## Verification

```powershell
$env:SCHEMA_TEST_PORT = '3307'
php -d xdebug.mode=off scripts/check-registration.php
```

Run from the repository root; adjust the test port/credentials for your machine. Expected: 124 checks passed, using temporary databases only.

Browser verification covered cross-origin list/create/update/PATCH, previous/next, filters, client-side blank validation, server 422 rendering, successful save/reset and inactive status. All browser checks used disposable fixture data, not the application database. Manual use of this dashboard writes to your configured local database.
