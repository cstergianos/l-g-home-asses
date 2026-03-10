# Bruno API Collection - Shopping Cart API

## What is Bruno?

Bruno is an open-source API client for testing and exploring APIs. It stores collections as plain files on your filesystem using a simple markup language (.bru files), making them easy to version control with Git.

**Download Bruno:** https://www.usebruno.com/downloads

## Importing the Collection

1. Open Bruno
2. Click **"Open Collection"** (not "Import")
3. Navigate to this project's root directory
4. Select the `bruno-collection` folder
5. The collection will load with all requests organized by folder

## Environment Setup

The collection includes a **Local** environment pre-configured with `baseUrl: http://localhost:3000`.

To activate it:
1. Click the environment dropdown in the top-right corner of Bruno
2. Select **"Local"**

## Testing the APIs

**Prerequisites:** Make sure the API server is running first:
```bash
npm install
npm run start:dev
```

### Recommended Test Flow

Follow this order to test all APIs end-to-end:

#### 1. Products (Back-office)
1. **Create Product** - Creates a sample product (copy the `id` from the response)
2. **List Products** - Verify the product appears
3. **Get Product By ID** - Set `productId` variable to the ID from step 1, then run
4. **Update Product** - Updates price and stock for the product

#### 2. Discounts (Back-office)
5. **Create Discount - Percentage** - Creates a 20% off discount (set `productId` first)
6. **Create Discount - Buy X Get Y** - Creates a buy-2-get-1-free discount
7. **Create Discount - Flat Amount** - Creates a $10 off orders over $50 discount
8. **List Discounts** - View all active discounts
9. **Get Discount By ID** - Set `discountId` to view a specific discount

#### 3. Cart (Customer)
10. **Create Cart** - Creates a new shopping cart (copy the `id`)
11. **Add Item to Cart** - Set `cartId` and `productId`, then add items
12. **Get Cart** - View cart with calculated totals
13. **Update Cart Item** - Set `cartItemId` to change quantity
14. **Remove Cart Item** - Remove an item from the cart

#### 4. Config (Back-office)
15. **Get Config** - View current inventory settings (reservationMode, backorderingEnabled)
16. **Update Config** - Change reservation mode or toggle backordering

#### 5. Checkout (Customer)
17. **Checkout Cart** - Completes the purchase, returns order summary with discounts applied

### Setting Variables

For requests that use path parameters (`:id`, `:itemId`), set the variables in Bruno:
1. Click on the request
2. Go to the **Params** tab
3. Update the path parameter values with actual IDs from previous responses

Alternatively, set collection-level variables:
1. Right-click the collection name
2. Select **"Settings"**
3. Go to **"Vars"** tab
4. Add: `productId`, `cartId`, `cartItemId`, `discountId`

### Verifying Key Scenarios

| Scenario | How to Test |
|----------|-------------|
| Stock updates after checkout | Run "Get Product By ID" after checkout - stock should be reduced |
| Insufficient stock | Add more items than available stock, then checkout - should get 400 error |
| Parallel carts | Create two carts, add items to both, checkout one - second should fail if stock is depleted |
| Cart expiry | Create a cart, wait 2 minutes, try to add items - should get 400 error |
| Discount application | Create a discount, add qualifying items to cart, checkout - response shows applied discounts |

## Collection Structure

```
bruno-collection/
├── bruno.json              # Collection config
├── collection.bru          # Collection-level settings
├── BRUNO.md                # This file
├── environments/
│   └── Local.bru           # Local dev environment (localhost:3000)
├── Products/               # Product catalogue APIs
│   ├── List Products.bru
│   ├── Get Product By ID.bru
│   ├── Create Product.bru
│   └── Update Product.bru
├── Carts/                  # Shopping cart APIs
│   ├── Create Cart.bru
│   ├── Get Cart.bru
│   ├── Add Item to Cart.bru
│   ├── Update Cart Item.bru
│   └── Remove Cart Item.bru
├── Checkout/               # Checkout API
│   └── Checkout Cart.bru
├── Discounts/              # Discount catalogue APIs
│   ├── List Discounts.bru
│   ├── Get Discount By ID.bru
│   ├── Create Discount - Percentage.bru
│   ├── Create Discount - Buy X Get Y.bru
│   ├── Create Discount - Flat Amount.bru
│   └── Update Discount.bru
├── Config/                 # Inventory configuration APIs
│   ├── Get Config.bru
│   └── Update Config.bru
└── E2E Flow/               # Full purchasing flow (run in sequence)
    ├── 01 - Set Config.bru
    ├── 02 - Create Product A.bru
    ├── 03 - Create Product B.bru
    ├── 04 - Create Product C.bru
    ├── 05 - Create Discount - 20pct off Keyboard.bru
    ├── 06 - Create Discount - Buy 2 Get 1 Mouse.bru
    ├── 07 - Create Discount - £5 off over £100.bru
    ├── 08 - List Active Discounts.bru
    ├── 09 - Create Cart.bru
    ├── 10 - Add Keyboard to Cart (x2).bru
    ├── 11 - Add USB-C Hub to Cart (x1).bru
    ├── 12 - Add Wireless Mouse to Cart (x3).bru
    ├── 13 - Update Keyboard Quantity to 3.bru
    ├── 14 - Remove USB-C Hub from Cart.bru
    ├── 15 - View Cart Before Checkout.bru
    ├── 16 - Checkout Cart.bru
    ├── 17 - Verify Stock Updated - Keyboard.bru
    ├── 18 - Verify Stock Updated - Mouse.bru
    ├── 19 - Verify Stock Unchanged - USB-C Hub.bru
    ├── 20 - Verify Cart is Checked Out.bru
    └── 21 - Verify Cannot Checkout Again.bru
```

## E2E Flow

The **E2E Flow** folder contains a complete purchasing scenario that can be run sequentially using Bruno's **"Run Folder"** feature. Each request auto-captures IDs via post-response scripts, so no manual variable setup is needed.

**Flow summary:**
1. Configure inventory settings
2. Create 3 products (Keyboard £89.99, USB-C Hub £34.99, Mouse £24.99)
3. Create 3 discounts (20% off keyboard, buy-2-get-1 mouse, £5 off orders over £100)
4. Verify discounts are active
5. Create a cart and add all 3 products
6. Update keyboard quantity (2 → 3), remove USB-C Hub
7. View cart totals before checkout
8. Checkout — all 3 discount types should apply
9. Verify stock levels are correct (keyboard -3, mouse -3, hub unchanged)
10. Verify cart is marked as checked_out and cannot be checked out again

**Expected discounts at checkout:**
- 20% off 3× Keyboard (£89.99 each) = £53.99 saved
- Buy 2 Get 1 Free on 3× Mouse (£24.99 each) = £24.99 saved
- £5 off cart (subtotal > £100) = £5.00 saved
