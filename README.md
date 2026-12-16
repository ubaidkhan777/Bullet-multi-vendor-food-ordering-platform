# Bullet — Multi-Vendor Food Ordering and Management System
React + Node/Express + MongoDB (JWT, role-based access). All 12 modules from the FYP proposal.

## Run
Requires Node 18+ and MongoDB running locally (or an Atlas URI in `server/.env`).
```
cd server && npm install && npm run seed && npm run dev     # API on :5000
cd client && npm install && npm run dev                     # UI on :5173 (proxies /api)
```
Seed logins: admin@bullet.com/admin123 · ali@bullet.com, sara@bullet.com (customers) ·
owner1@bullet.com, staff1@bullet.com (Campus Café) · owner2@bullet.com, staff2@bullet.com (Spice Garden) ·
rider1@bullet.com, rider2@bullet.com — all other passwords: pass123

## Collections (8)
Vendors, Users (customer/delivery/admin), Categories, MenuItems (embedded reviews), Carts (one per customer, multi-vendor),
Orders (embedded vendor-grouped items, embedded delivery + group participants), Payments, Staff (owner/staff per vendor).

## Module map
1 Auth/RBAC `controllers/auth.js, middleware/auth.js` · 2 Vendors `vendors.js` · 3 Menu `menu.js` · 4 Order placement `orders.js#checkout`
5 Processing/tracking `orders.js#vendor*` · 6 Payment `payments.js, services/payment.js` · 7 Pre-order `orders.js, services/scheduler.js`
8 Cart `cart.js` · 9 Bullet Train `bulletTrain.js` · 10 Admin `admin.js` · 11 Reports `reports.js` · 12 Delivery `delivery.js`

## Flow
Customer fills ONE cart across vendors → checkout (instant / pre-order) → one Order with vendor groups.
Each vendor's staff advances only its own group: Received → Preparing → Ready → Served (pre-orders start as Scheduled and are
released to the kitchen automatically near the clearing time). When every vendor has served, a rider is auto-assigned
(or assigned manually), picks up, delivers → Payment record is stored.
Bullet Train: leader creates group (code) → friends join with their carts → leader confirms → ONE order, ONE rider,
ONE address, delivery fee discounted (env `BULLET_TRAIN_DISCOUNT`, default 40%).

## Pictures (uploads)
One endpoint, `POST /api/uploads` (multipart field `image`, JPG/PNG/WebP/GIF, max 6 MB, 40 per user per 10 min), returns `{ url: "/uploads/<uuid>.<ext>" }`.
The URL is then saved on the thing it belongs to. Files are checked by real signature (not just the declared type), renamed to random UUIDs,
served from `/uploads` with `nosniff`, and only URLs we issued are accepted anywhere (`utils/uploads.js`). The browser shrinks photos
before upload. Replaced/deleted pictures are removed from disk.

| Who | What | Where |
|---|---|---|
| Vendor owner | logo + cover picture | Vendor dashboard → **Logo & cover** (`PATCH /vendors/me`) |
| Vendor owner/staff | dish photo per menu item | Vendor dashboard → **Menu** (`image` on `/menu/items`) |
| Customer | optional photos (up to 3) with a review | Order page after delivery (`photos` on `/menu/items/:id/reviews`) |
| Admin | logo/cover of any vendor | Admin → Vendors → **Pictures** (`PATCH /admin/vendors/:id/images`) |
| Admin | homepage banners | Admin → **Banners**: picture + title + optional link to a store (`/admin/banners`, public `GET /banners`); shown in a swipeable row under the home hero |
| Admin | review moderation (remove photos / delete review) | Admin → **Reviews** (`/admin/reviews`) |

Set `UPLOAD_DIR` to a persistent disk/volume in production (hosts with ephemeral disks lose files on redeploy); the Vite dev server proxies `/uploads`.

## Maps (Leaflet + OpenStreetMap)
No API key or billing. Leaflet loads only on screens that show a map (own 150 KB chunk). Tiles come from `tile.openstreetmap.org`;
for heavy production traffic set `VITE_TILE_URL` (client `.env`) to another provider, per the OSM tile usage policy.

| Who | What | Where |
|---|---|---|
| Vendor owner | drops a pin for the store | Vendor dashboard -> **Store profile** (`PATCH /vendors/me` with `lat`, `lng`; both `null` removes it) |
| Customer | "Find us" map on each store page | store page (uses the vendor's `lat/lng`) |
| Customer | drops a pin (tap, drag, or device location) | **Cart** and **Bullet Train** (`deliveryLocation: {lat,lng}`, optional) |
| Rider | location shared while on a job; map with stores + drop-off + Navigate button | **My deliveries** (`POST /delivery/location`) |
| Customer | live rider position, distance, "updated Ns ago" | order page, refreshed every 6 s |

Privacy: the rider's position is stored only while an order is `Served` / `Out for Delivery` and is erased when the order is marked delivered.
Device location needs HTTPS (localhost is fine). Positions are sent every 6 s while moving and every 15 s while still.

### Default delivery location (sign-up)
Customers drop a pin (tap, drag, or "Use my location") when creating an account; the street address is filled in from the pin using
OpenStreetMap Nominatim reverse geocoding (free, no key, called only after the pin settles). A typed address is never overwritten.
`POST /auth/register` accepts `location: {lat,lng}`; `PATCH /auth/me` updates `address` + `location` (null removes the pin).
Checkout and Bullet Train start from the saved default, and checkout offers "Save this as my default delivery location".

## Using MongoDB Atlas
1. **Cluster** - at cloud.mongodb.com create a free **M0** cluster (512 MB is plenty for this project).
2. **Database user** - *Security > Database Access > Add New Database User*. Choose "Password", use a password of letters and digits
   (avoids URL-encoding problems), and give it the **Read and write to any database** role (or `readWrite` on `bullet`).
3. **Network access** - *Security > Network Access > Add IP Address > Add Current IP Address*. (`0.0.0.0/0` allows every IP; fine for a
   short demo, not for real data. A host without a fixed IP, such as Render or Railway, needs it.)
4. **Connection string** - *Database > Connect > Drivers > Node.js*, copy the `mongodb+srv://...` string, replace `<db_password>` and add the
   database name before the `?`:  `mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/bullet?retryWrites=true&w=majority`
5. **Configure** - copy `server/.env.example` to `server/.env` and paste it as `MONGO_URI`. Also set a long random `JWT_SECRET`
   (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`). `.env` is git-ignored: never commit or share it.
6. **Check it** - from `server/`:  `npm run db:check`. It prints the target (password hidden), pings the cluster, does a harmless write/delete
   test and lists collections. Any failure comes with the exact fix.
7. **Load demo data (first time only)** - `SEED_ADMIN_PASSWORD=<choose one> npm run seed -- --force`
   (PowerShell: `$env:SEED_ADMIN_PASSWORD="<choose one>"; npm run seed -- --force`). The seed **deletes every collection** in that database,
   so it refuses to run against a remote database without `--force`. It also creates demo accounts with the password `pass123`: remove them
   (Atlas > Browse Collections > users) before sharing the app publicly.
8. **Run** - `npm run dev`. In Atlas > *Browse Collections* you will see `users`, `vendors`, `menuitems`, `orders`, `banners`, ...
   `GET /api/health` now reports `"db": "connected"`.

| Symptom | Fix |
|---|---|
| `bad auth` / authentication failed | wrong user or password; reset it in Database Access; URL-encode special characters (`@` = `%40`) |
| server selection timeout / "IP isn't whitelisted" | add your IP in Network Access; check the cluster is not paused |
| `querySrv ENOTFOUND` | typo in the cluster hostname, no internet, or a network that blocks SRV: use Atlas's older `mongodb://` string |
| MongoDB uses database `test` | the URI has no `/bullet` before the `?` |
| `not authorized` on write | give the user the readWrite role |

Production (`NODE_ENV=production`) refuses to start without `MONGO_URI` and a `JWT_SECRET` of 24+ random characters. Uploaded pictures live on the
server disk (`UPLOAD_DIR`), not in Atlas, so use a persistent disk on your host.

## Landing page (portfolio style)
Palette from the portfolio: ink `#0b0b0b`, cream `#f1e9dc`, gold `#c9b06b` (dark and light themes; the hero stays cream in both). Type: Anton for display
headings, Manrope for text (bundled with `@fontsource`, no external font requests). Motion: count-up loader with a bullet riding the bar, a bullet
that fires through the headline, ripple-on-hover headline, spinning "ORDER - TRACK - ENJOY" badge, dot cursor, marquee, and sticky stacked
"How Bullet works" cards (all GSAP + Lenis).

The public pages show **photos, not illustrations or emojis**. Each photo spot (6 in the hero, the All / Cafés / Restaurants buttons and the three promo
cards) takes: 1) the picture the admin uploads under **Admin > Site photos** (stored in the `sitephotos` collection, files in `/uploads`),
2) otherwise a real dish photo a vendor uploaded (a café dish for Cafés, a restaurant dish for Restaurants), 3) otherwise an illustration.
Endpoints: `GET /api/site-photos` (public), `PUT /api/admin/site-photos/:slot` with `{ image }` (admin; `''` clears it).

### Forgot the admin password
`npm run admin:password -- NewPassword123` (or `node src/resetAdmin.js NewPassword123 [admin-email]`) from `server/`. It changes only that account's password.
The seed's default admin password is `admin123` unless `SEED_ADMIN_PASSWORD` was set when seeding.

## Bullet Train distance rules and pickup pre-orders
**Distance algorithms** (`server/src/services/routing.js`, used by `controllers/bulletTrain.js`):
- **Haversine** great-circle distance between stores (needs each store's map pin, set under *Vendor dashboard > Store profile*).
- **Spread check**: a group is refused if any two pickup stores are further apart than `BULLET_MAX_SPREAD_KM` (default 3) when someone creates, joins or the leader confirms. A refused cart is left untouched.
- **Pickup order**: the shortest trip (store, store, ..., drop-off) is an open travelling-salesman path: exact search for up to 8 stores (all 8! orders), nearest-neighbour + 2-opt beyond that.
- **Distance fee**: `DELIVERY_FEE + max(0, routeKm - BULLET_INCLUDED_KM) x BULLET_EXTRA_PER_KM` (defaults 150, 3 km, Rs 30/km), then the 40% group discount. Rider time = km / `RIDER_SPEED_KMH` + `PICKUP_STOP_MIN` per store.
- `GET /api/bullet-train/:code/preview` returns the live plan; the confirmed order stores it in `order.route` (stops, legs, km, ETA) and the map draws it. Stores without a pin skip the rules and use the flat fee.
- Demo data: `npm run demo:coords` (in `server/`) gives the two seeded vendors nearby pins without touching other data. To see a refusal, move one store's pin far away, or start the server with `BULLET_MAX_SPREAD_KM=0.3`.

**Pre-order pickup**: a pre-order can be `delivery` (as before) or `pickup` (`fulfilment` on `POST /orders/checkout`). Pickup needs no address, has no rider and no delivery fee, and works with one vendor at a time.
When the kitchen marks it Served, staff press **Mark collected** (`PATCH /orders/vendor/:id/collect`): status `Collected`, payment recorded, and the customer can review.
"# Bullet-multi-vendor-food-ordering-platform" 
