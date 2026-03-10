# Shopping Cart API - Solution

## Implementation Approach

A modular NestJS application with four domain modules (product, cart, checkout, discount), strict TypeScript typing, in-memory data storage, and a configurable inventory system.

### Architecture

```
src/
├── config/          # Inventory configuration (reservation mode, backordering)
├── middleware/       # Global middleware (CORS, auth placeholder)
├── types/           # All TypeScript interfaces and DTOs (strict typing)
├── product/         # Product CRUD + in-memory store
├── cart/            # Cart management + scheduled expiry
├── checkout/        # Checkout logic, stock validation, discount application
└── discount/        # Discount CRUD + rule evaluation engine
```

### Key Design Decisions

**Configurable Stock Reservation** (`src/config/inventory.config.ts`)
- Two modes: `on_checkout` (default) or `on_add_to_cart`
- `on_checkout`: stock is validated and decremented atomically at checkout time
- `on_add_to_cart`: stock is reserved immediately when items are added, released on removal or cart expiry
- Backordering toggle: when enabled, bypasses stock checks entirely (stock can go negative)

**Concurrency Handling**
- Node.js single-threaded event loop ensures in-memory operations are atomic within a tick
- Checkout validates and decrements stock synchronously to prevent race conditions
- Multiple parallel cart sessions are fully supported
- **Note:** If migrating to a database, stock validation and decrement would need to be wrapped in a transaction with optimistic locking (e.g. `UPDATE ... WHERE stock >= quantity`) to prevent overselling under concurrent checkouts

**Cart Lifecycle**
- Carts expire after 2 minutes of inactivity
- A scheduled task (`@Interval(30s)`) scans for and expires inactive carts
- If using `on_add_to_cart` mode, reserved stock is released on expiry
- Expired carts reject all further operations

**Discount Engine** (`src/discount/discount.engine.ts`)
Three discount types:
1. **Percentage off product** - X% off a specific product's line total (e.g., 20% off Widget)
2. **Buy X Get Y free** - Buy X units of a product, get Y free (e.g., buy 2 get 1 free). Applied per complete group.
3. **Flat amount off cart** - Fixed amount off when cart subtotal exceeds a minimum (e.g., £10 off orders over £50)

All qualifying discounts stack. Total discount is capped at the subtotal (cannot go below zero).

**Data Persistence**
- All data stored in-memory using `Map<string, T>` in dedicated store classes
- Each domain module has its own store (ProductStore, CartStore, DiscountStore)
- Data resets on application restart

**Prices**
- All monetary values are stored in pence (integer) to avoid floating-point precision issues (e.g., £9.99 = 999 pence)

## How to Run the Application

```bash
# Install dependencies
npm install

# Run in development mode (with hot reload)
npm run start:dev

# Run in standard mode
npm start
```

The API will be available at `http://localhost:3000`.

## How to Run the Tests

```bash
# Run all tests (unit + integration)
npm run test

# Run unit tests only
npm run test:unit

# Run integration tests only
npm run test:integration

# Run with coverage
npm run test:cov

# Run interactive load test (server must be running)
npm run test:interactive
```

## API Endpoints

### Products
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/products` | List all products |
| GET | `/products/:id` | Get product details + stock |
| POST | `/products` | Create a product |
| PATCH | `/products/:id` | Update a product |

### Carts
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/carts` | Create a new cart |
| GET | `/carts/:id` | Get cart with calculated totals |
| POST | `/carts/:id/items` | Add item to cart |
| PATCH | `/carts/:id/items/:itemId` | Update item quantity |
| DELETE | `/carts/:id/items/:itemId` | Remove item from cart |
| POST | `/carts/:id/checkout` | Checkout the cart |

### Discounts
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/discounts` | List active discounts |
| GET | `/discounts/:id` | Get discount details |
| POST | `/discounts` | Create a discount |
| PATCH | `/discounts/:id` | Update a discount |

### Config
| Method | Route | Description |
|--------|-------|-------------|
| GET | `/config` | Get current inventory config |
| PATCH | `/config` | Update inventory config (reservationMode, backorderingEnabled) |

## Example Usage

```bash
# Create a product
curl -X POST http://localhost:3000/products \
  -H "Content-Type: application/json" \
  -d '{"name":"Widget","description":"A fine widget","price":999,"stock":50,"category":"gadgets"}'  # price in pence (£9.99)

# Create a discount (10% off the product)
curl -X POST http://localhost:3000/discounts \
  -H "Content-Type: application/json" \
  -d '{"name":"10% off Widget","type":"percentage","active":true,"rule":{"type":"percentage","percentage":10,"productId":"<PRODUCT_ID>"}}'

# Create a cart
curl -X POST http://localhost:3000/carts

# Add item to cart
curl -X POST http://localhost:3000/carts/<CART_ID>/items \
  -H "Content-Type: application/json" \
  -d '{"productId":"<PRODUCT_ID>","quantity":3}'

# View cart with totals
curl http://localhost:3000/carts/<CART_ID>

# Checkout
curl -X POST http://localhost:3000/carts/<CART_ID>/checkout
```

## Security

**Input Validation** — All DTOs use `class-validator` decorators with a global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`). This enforces:
- Non-negative integer prices and stock values
- Positive integer quantities (min 1 for add, min 0 for update)
- UUID format for product/cart IDs
- String length limits on names and descriptions
- Discount percentages between 1-100, positive amounts for flat discounts
- Valid enum values for discount types and reservation modes
- Unknown/extra properties are stripped and rejected

**Rate Limiting** — `@nestjs/throttler` configured globally (100 requests per 60 seconds per client) to prevent abuse and DoS.

**Security Headers** — `helmet` middleware adds standard HTTP security headers (X-Frame-Options, X-Content-Type-Options, Strict-Transport-Security, etc.).

**Request Body Size Limit** — Express JSON body parser limited to 100KB to prevent memory exhaustion from oversized payloads.

**Known Trade-offs** (intentional for this exercise):
- CORS is open (all origins allowed) — in production, restrict to specific domains
- No authentication/authorization — all endpoints are publicly accessible (see Roles section below)
- Config endpoint (`PATCH /config`) is unprotected — in production, restrict to admin role

## Roles & Authentication

The system has two actors as defined in the spec:

| Actor | Endpoints |
|-------|-----------|
| **Back-office operative** | `POST/PATCH /products`, `POST/PATCH /discounts`, `PATCH /config` |
| **Customer** | `GET /products`, `POST/GET /carts`, cart item operations, `POST /carts/:id/checkout` |
| **Both** | `GET /products/:id`, `GET /discounts`, `GET /discounts/:id`, `GET /config` |

Per the spec, no authentication or authorization is required for this exercise. All endpoints are publicly accessible so reviewers can interact with the APIs using curl or Postman without any setup.

**Why no role guard was added:** A header-based approach (e.g. `X-Role: back-office`) was considered but intentionally rejected — HTTP headers are trivially spoofable by any client, so this would create a false sense of security rather than real protection. Adding it would introduce a security vulnerability by implying access control exists when it can be bypassed with a single header change.

**Production approach:** In a real system, role-based access would be enforced via:
- **JWT/OAuth2 tokens** with role claims embedded in cryptographically signed tokens — the server verifies the signature, preventing clients from forging roles
- **Separate API surfaces** (e.g. `/admin/products` vs `/products`) with authentication middleware on admin routes
- **API key scoping** with different keys for back-office (secret) and customer (public/session) access

## Assumptions

- All prices are in pence (integer values) to avoid floating-point issues (e.g., £9.99 = 999)
- No authentication is required - any request can act as either customer or back-office operative
- Product IDs are UUIDs generated server-side
- Cart item IDs are UUIDs generated server-side
- The `GET /discounts` endpoint returns only active discounts; inactive ones are accessible by ID
- Discounts stack (multiple qualifying discounts are all applied)
- Buy X Get Y free applies per complete group (3 items with buy-2-get-1 = 1 free; 5 items = 1 free)
- Cart expiry is 2 minutes of inactivity (as per spec, configurable in code)
- Default inventory config: reserve on checkout, backordering disabled
- **Stock validation depends on reservation mode:**
  - `on_checkout` mode: stock is checked and decremented at checkout time. The backordering toggle controls whether this check is enforced — when enabled, stock can go negative and all checkouts succeed
  - `on_add_to_cart` mode: stock is reserved (decremented) when items are added to the cart and released on removal or cart expiry. Since stock is already reserved by the time checkout runs, checkout skips the stock check entirely. The backordering toggle only affects whether items can be added to a cart when stock is low
