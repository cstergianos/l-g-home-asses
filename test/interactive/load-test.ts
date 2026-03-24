import * as readline from 'node:readline';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';

// ─── tryCatch utility ────────────────────────────────────────────────

type Result<T, E = Error> = { data: T; error: null } | { data: null; error: E };

async function tryCatch<T, E = Error>(promise: Promise<T>): Promise<Result<T, E>> {
  try {
    const data = await promise;
    return { data, error: null };
  } catch (error) {
    return { data: null, error: error as E };
  }
}

// ─── Randomisation helpers ───────────────────────────────────────────

function rand(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickN<T>(arr: T[], n: number): T[] {
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, Math.min(n, arr.length));
}

function formatPence(pence: number): string {
  return `£${(pence / 100).toFixed(2)}`;
}

// ─── Product name generator ─────────────────────────────────────────

const PREFIXES = ['Deluxe', 'Mini', 'Pro', 'Ultra', 'Classic', 'Premium', 'Eco', 'Smart', 'Turbo', 'Slim'];
const NOUNS = ['Widget', 'Gadget', 'Tool', 'Device', 'Gizmo', 'Module', 'Sensor', 'Controller', 'Adapter', 'Hub'];
const CATEGORIES = ['electronics', 'tools', 'accessories', 'home', 'garden', 'sports', 'kitchen', 'office'];

function randomProductName(): string {
  return `${pick(PREFIXES)} ${pick(NOUNS)} ${rand(100, 999)}`;
}

// ─── Email generator ────────────────────────────────────────────────

const FIRST_NAMES = ['james', 'sarah', 'oliver', 'emma', 'jack', 'charlotte', 'harry', 'amelia', 'george', 'isla',
  'noah', 'ava', 'leo', 'mia', 'oscar', 'lily', 'charlie', 'sophie', 'thomas', 'grace'];
const LAST_NAMES = ['smith', 'jones', 'taylor', 'brown', 'wilson', 'davies', 'evans', 'thomas', 'roberts', 'johnson',
  'walker', 'wright', 'robinson', 'thompson', 'white', 'hall', 'green', 'harris', 'clark', 'lewis'];
const EXTERNAL_DOMAINS = ['gmail.com', 'outlook.com', 'yahoo.co.uk', 'hotmail.com', 'proton.me', 'icloud.com'];

function randomEmail(isLegalGeneral: boolean): string {
  const first = pick(FIRST_NAMES);
  const last = pick(LAST_NAMES);
  const separator = pick(['.', '_', '']);
  const suffix = Math.random() < 0.4 ? String(rand(1, 99)) : '';
  const domain = isLegalGeneral ? 'legalgeneral.com' : pick(EXTERNAL_DOMAINS);
  return `${first}${separator}${last}${suffix}@${domain}`;
}

// ─── API helpers ─────────────────────────────────────────────────────

async function api(method: string, path: string, body?: unknown): Promise<{ status: number; data: any }> {
  const opts: RequestInit = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (body) opts.body = JSON.stringify(body);

  const { data: res, error: fetchError } = await tryCatch(fetch(`${BASE_URL}${path}`, opts));
  if (fetchError) {
    return { status: 0, data: { message: fetchError.message } };
  }
  const text = await res.text();
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    data = text || null;
  }
  return { status: res.status, data };
}

// ─── Prompt ──────────────────────────────────────────────────────────

let rl: readline.Interface | null = null;
let stdinLines: string[] | null = null;
let stdinIndex = 0;

async function initPrompt(): Promise<void> {
  if (!process.stdin.isTTY) {
    // Piped input: read all lines upfront
    const chunks: string[] = [];
    for await (const chunk of process.stdin) {
      chunks.push(String(chunk));
    }
    stdinLines = chunks.join('').split('\n').map((l) => l.trim()).filter(Boolean);
  }
}

function prompt(question: string): Promise<string> {
  if (stdinLines) {
    // Piped mode
    process.stdout.write(question);
    const answer = stdinLines[stdinIndex] ?? '';
    stdinIndex++;
    console.log(answer);
    return Promise.resolve(answer);
  }

  // Interactive TTY mode
  if (!rl) {
    rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  }
  return new Promise((resolve) => {
    rl!.question(question, (answer) => {
      resolve(answer.trim());
    });
  });
}

function closePrompt(): void {
  if (rl) rl.close();
}

// ─── Types ───────────────────────────────────────────────────────────

interface ProductInfo {
  id: string;
  name: string;
  price: number;
  stock: number;
  hasDiscount?: boolean;
}

interface DiscountInfo {
  id: string;
  name: string;
  type: string;
  priority: number;
}

interface ProductPools {
  discounted: ProductInfo[];   // Products with discounts — for L&G users
  undiscounted: ProductInfo[]; // Products without discounts — for external users
  all: ProductInfo[];
}

interface UserResult {
  userId: number;
  email: string;
  isLegalGeneral: boolean;
  success: boolean;
  orderId?: string;
  total?: number;
  subtotal?: number;
  totalDiscount?: number;
  itemCount?: number;
  discountsApplied?: { name: string; type: string; savings: number }[];
  error?: string;
}

// ─── Seed products ───────────────────────────────────────────────────

async function seedProducts(userCount: number): Promise<ProductInfo[]> {
  const count = rand(10, 20);
  // ~25% of products get dangerously low stock (1-3) so they run out
  const lowStockCount = Math.max(2, Math.ceil(count * 0.25));
  const minStock = Math.max(5, Math.ceil(userCount * 0.5));
  const maxStock = Math.max(100, userCount * 2);
  console.log(`\n🏪 Seeding ${count} random products (${lowStockCount} with low stock ⚠️)...`);

  const products: ProductInfo[] = [];
  for (let i = 0; i < count; i++) {
    const isLowStock = i < lowStockCount;
    const stock = isLowStock ? rand(1, 3) : rand(minStock, maxStock);
    const product = {
      name: randomProductName(),
      description: `Randomly generated product #${i + 1}`,
      price: rand(100, 10000),  // 100-10000 pence (£1-£100)
      stock,
      category: pick(CATEGORIES),
    };
    const { data } = await api('POST', '/products', product);
    products.push({ id: data.id, name: data.name, price: data.price, stock: data.stock });
    const stockLabel = isLowStock ? ' ⚠️ LOW' : '';
    console.log(`   ${data.name} — ${formatPence(data.price)} × ${data.stock} in stock${stockLabel}`);
  }
  return products;
}

// ─── Seed discounts ──────────────────────────────────────────────────
// Only product-specific discounts (percentage, buy_x_get_y) are created.
// This ensures only carts containing those specific products get discounts,
// so external users shopping from non-discounted products pay full price.

async function seedDiscounts(products: ProductInfo[]): Promise<{ discounts: DiscountInfo[]; pools: ProductPools }> {
  const count = rand(3, 6);
  // Pick a subset of products to attach discounts to (~40%)
  const discountedProducts = pickN(products, Math.max(2, Math.ceil(products.length * 0.4)));
  const discountedIds = new Set(discountedProducts.map((p) => p.id));

  console.log(`\n🏷️  Seeding ${count} discounts targeting ${discountedProducts.length} products (L&G exclusive)...`);

  const discounts: DiscountInfo[] = [];

  for (let i = 0; i < count; i++) {
    const discountType = pick(['percentage', 'buy_x_get_y'] as const);
    const priority = i;
    const product = pick(discountedProducts);
    let discount: any;

    switch (discountType) {
      case 'percentage': {
        const pct = rand(5, 50);
        discount = {
          name: `${pct}% off ${product.name}`,
          type: 'percentage',
          active: true,
          priority,
          rule: { type: 'percentage', percentage: pct, productId: product.id },
        };
        break;
      }
      case 'buy_x_get_y': {
        const buyQty = rand(2, 4);
        discount = {
          name: `Buy ${buyQty} Get 1 Free — ${product.name}`,
          type: 'buy_x_get_y',
          active: true,
          priority,
          rule: { type: 'buy_x_get_y', productId: product.id, buyQuantity: buyQty, freeQuantity: 1 },
        };
        break;
      }
    }

    const { data } = await api('POST', '/discounts', discount);
    discounts.push({ id: data.id, name: data.name, type: data.type, priority: data.priority });
    console.log(`   [P${priority}] ${discount.name}`);
  }

  // Mark products and build pools
  for (const p of products) {
    p.hasDiscount = discountedIds.has(p.id);
  }
  const undiscounted = products.filter((p) => !p.hasDiscount);

  const pools: ProductPools = {
    discounted: discountedProducts,
    undiscounted: undiscounted.length > 0 ? undiscounted : products, // fallback if all got discounts
    all: products,
  };

  console.log(`   📦 Discounted products: ${pools.discounted.length} | Undiscounted: ${pools.undiscounted.length}`);

  return { discounts, pools };
}

// ─── Simulate a single user ─────────────────────────────────────────

async function simulateUser(userId: number, pools: ProductPools, budgetPence: number, email: string, isLegalGeneral: boolean): Promise<UserResult> {
  const tag = isLegalGeneral ? '🏢' : '👤';
  const log = (msg: string) => console.log(`   ${tag} [User ${userId}] ${msg}`);

  // L&G users shop from discounted products, external users from undiscounted
  const availableProducts = isLegalGeneral ? pools.discounted : pools.undiscounted;

  log(`${email} (shopping from ${availableProducts.length} ${isLegalGeneral ? 'discounted' : 'undiscounted'} products)`);

  // Create cart
  const { data: cart } = await api('POST', '/carts');
  log(`Created cart ${cart.id}`);

  // Add random products to cart
  const numItems = rand(1, Math.min(5, availableProducts.length));
  const chosenProducts = pickN(availableProducts, numItems);
  const addedItems: { itemId: string; productId: string; productName: string }[] = [];

  for (const product of chosenProducts) {
    const maxAffordable = Math.max(1, Math.floor(budgetPence / product.price));
    const quantity = rand(1, Math.min(10, maxAffordable));

    const { status, data } = await api('POST', `/carts/${cart.id}/items`, {
      productId: product.id,
      quantity,
    });

    if (status === 201) {
      const addedItem = data.items[data.items.length - 1];
      addedItems.push({ itemId: addedItem.id, productId: product.id, productName: product.name });
      log(`Added ${quantity}× ${product.name} (${formatPence(product.price)} each)`);
    } else {
      log(`Failed to add ${product.name}: ${typeof data === 'object' ? data.message : data}`);
    }
  }

  if (addedItems.length === 0) {
    return { userId, email, isLegalGeneral, success: false, error: 'Could not add any items to cart' };
  }

  // Randomly update 0-2 item quantities
  const updatesToMake = rand(0, Math.min(2, addedItems.length));
  for (let i = 0; i < updatesToMake; i++) {
    const item = pick(addedItems);
    const newQty = rand(1, 8);
    const { status } = await api('PATCH', `/carts/${cart.id}/items/${item.itemId}`, { quantity: newQty });
    if (status === 200) {
      log(`Updated ${item.productName} quantity to ${newQty}`);
    }
  }

  // Randomly remove 0-1 items
  if (addedItems.length > 1 && Math.random() < 0.3) {
    const idx = rand(0, addedItems.length - 1);
    const item = addedItems[idx];
    const { status } = await api('DELETE', `/carts/${cart.id}/items/${item.itemId}`);
    if (status === 204) {
      log(`Removed ${item.productName} from cart`);
      addedItems.splice(idx, 1);
    }
  }

  // View cart before checkout
  const { data: cartView } = await api('GET', `/carts/${cart.id}`);
  log(`Cart subtotal: ${formatPence(cartView.subtotal)} (${cartView.items.length} line items)`);

  // Checkout with email
  const { status: checkoutStatus, data: checkoutData } = await api('POST', `/carts/${cart.id}/checkout`, { email });

  if (checkoutStatus === 201) {
    log(`✅ Checkout success! Order ${checkoutData.orderId}`);
    log(`   Subtotal: ${formatPence(checkoutData.subtotal)} | Discount: ${formatPence(checkoutData.totalDiscount)} | Total: ${formatPence(checkoutData.total)}`);
    if (checkoutData.email) {
      log(`   📧 Email: ${checkoutData.email}`);
    }
    if (checkoutData.discountsApplied.length > 0) {
      for (const d of checkoutData.discountsApplied) {
        log(`   💰 ${d.name}: -${formatPence(d.savings)}`);
      }
    } else {
      log(`   No applicable discounts`);
    }
    return {
      userId,
      email,
      isLegalGeneral,
      success: true,
      orderId: checkoutData.orderId,
      total: checkoutData.total,
      subtotal: checkoutData.subtotal,
      totalDiscount: checkoutData.totalDiscount,
      itemCount: checkoutData.items.length,
      discountsApplied: checkoutData.discountsApplied,
    };
  } else {
    const errorMsg = typeof checkoutData === 'object'
      ? checkoutData.message ?? JSON.stringify(checkoutData)
      : checkoutData;
    log(`❌ Checkout failed: ${errorMsg}`);
    return { userId, email, isLegalGeneral, success: false, error: errorMsg };
  }
}

// ─── Summary report ──────────────────────────────────────────────────

async function printSummary(results: UserResult[], products: ProductInfo[], discounts: DiscountInfo[], config: { reservationMode: string; backorderingEnabled: boolean }): Promise<void> {
  const successful = results.filter((r) => r.success);
  const failed = results.filter((r) => !r.success);
  const lgUsers = results.filter((r) => r.isLegalGeneral);
  const externalUsers = results.filter((r) => !r.isLegalGeneral);
  const lgSuccessful = successful.filter((r) => r.isLegalGeneral);
  const externalSuccessful = successful.filter((r) => !r.isLegalGeneral);

  console.log('\n' + '═'.repeat(60));
  console.log('  SUMMARY REPORT');
  console.log('═'.repeat(60));

  console.log(`\n  Settings: reservation=${config.reservationMode}, backorders=${config.backorderingEnabled ? 'on' : 'off'}`);
  console.log(`  Users: ${results.length} total | ${successful.length} successful | ${failed.length} failed`);
  console.log(`  🏢 Legal & General: ${lgUsers.length} users (${lgSuccessful.length} checked out)`);
  console.log(`  👤 External:        ${externalUsers.length} users (${externalSuccessful.length} checked out)`);

  // Discount priorities
  if (discounts.length > 0) {
    console.log('\n  Discount priorities (lower = higher priority):');
    const sorted = [...discounts].sort((a, b) => a.priority - b.priority);
    for (const d of sorted) {
      console.log(`    [P${d.priority}] ${d.name} (${d.type})`);
    }
  }

  if (successful.length > 0) {
    const totalRevenue = successful.reduce((sum, r) => sum + (r.total ?? 0), 0);
    const totalSubtotal = successful.reduce((sum, r) => sum + (r.subtotal ?? 0), 0);
    const totalDiscounts = successful.reduce((sum, r) => sum + (r.totalDiscount ?? 0), 0);

    console.log(`\n  Revenue:    ${formatPence(totalRevenue)}`);
    console.log(`  Subtotals:  ${formatPence(totalSubtotal)}`);
    console.log(`  Discounts:  -${formatPence(totalDiscounts)}`);

    // Revenue by user type
    const lgRevenue = lgSuccessful.reduce((sum, r) => sum + (r.total ?? 0), 0);
    const lgDiscounts = lgSuccessful.reduce((sum, r) => sum + (r.totalDiscount ?? 0), 0);
    const extRevenue = externalSuccessful.reduce((sum, r) => sum + (r.total ?? 0), 0);
    const extDiscounts = externalSuccessful.reduce((sum, r) => sum + (r.totalDiscount ?? 0), 0);

    console.log('\n  Revenue by user type:');
    console.log(`    🏢 L&G:      ${formatPence(lgRevenue)} (discounts: -${formatPence(lgDiscounts)})`);
    console.log(`    👤 External:  ${formatPence(extRevenue)} (discounts: -${formatPence(extDiscounts)})`);

    // Discount breakdown
    const discountMap = new Map<string, { count: number; savings: number }>();
    for (const r of successful) {
      for (const d of r.discountsApplied ?? []) {
        const entry = discountMap.get(d.name) ?? { count: 0, savings: 0 };
        entry.count++;
        entry.savings += d.savings;
        discountMap.set(d.name, entry);
      }
    }
    if (discountMap.size > 0) {
      console.log('\n  Discount usage:');
      for (const [name, { count, savings }] of discountMap) {
        console.log(`    ${name}: applied ${count}× for -${formatPence(savings)} total`);
      }
    }

    // Users who got no discount
    const noDiscount = successful.filter((r) => (r.totalDiscount ?? 0) === 0);
    if (noDiscount.length > 0) {
      console.log(`\n  ${noDiscount.length} user(s) checked out with no applicable discount`);
    }
  }

  // Failed checkouts
  if (failed.length > 0) {
    console.log('\n  Failed checkouts:');
    for (const r of failed) {
      const tag = r.isLegalGeneral ? '🏢' : '👤';
      console.log(`    ${tag} User ${r.userId} (${r.email}): ${r.error}`);
    }
  }

  // Final stock levels
  console.log('\n  Final stock levels:');
  const { data: finalProducts } = await api('GET', '/products');
  for (const p of finalProducts) {
    const original = products.find((op) => op.id === p.id);
    const diff = original ? original.stock - p.stock : 0;
    const diffStr = diff > 0 ? ` (${diff} sold)` : '';
    console.log(`    ${p.name}: ${p.stock} remaining${diffStr}`);
  }

  console.log('\n' + '═'.repeat(60));
}

// ─── Main ────────────────────────────────────────────────────────────

async function main() {
  console.log('╔════════════════════════════════════════════════════════╗');
  console.log('║     Shopping Cart API — Interactive Load Test         ║');
  console.log('╚════════════════════════════════════════════════════════╝');

  await initPrompt();

  // Check server is running
  const { error: serverError } = await tryCatch(fetch(`${BASE_URL}/products`));
  if (serverError) {
    console.error(`\n❌ Cannot reach server at ${BASE_URL}. Make sure it's running with: npm run start:dev\n`);
    process.exit(1);
  }

  // Inventory settings
  const backorderStr = await prompt('\nAllow backorders (order even if stock is 0)? (y/n) ');
  const backorderingEnabled = backorderStr.toLowerCase() === 'y';

  const reserveStr = await prompt('Reserve stock on add-to-cart or on checkout? (cart/checkout) ');
  const reservationMode = reserveStr.toLowerCase() === 'cart' ? 'on_add_to_cart' : 'on_checkout';

  const { data: configResult, error: configError } = await tryCatch(
    api('PATCH', '/config', { backorderingEnabled, reservationMode }),
  );
  if (configError) {
    console.error('Failed to update inventory config:', configError);
    process.exit(1);
  }
  console.log(`\n⚙️  Inventory config applied:`, configResult?.data);

  const userCountStr = await prompt('\nHow many users do you want to simulate? ');
  const userCount = parseInt(userCountStr, 10);
  if (isNaN(userCount) || userCount < 1) {
    console.error('Invalid number of users');
    process.exit(1);
  }

  const budgetStr = await prompt('Budget per user in pounds (e.g. 1000)? £');
  const budgetPounds = parseFloat(budgetStr);
  if (isNaN(budgetPounds) || budgetPounds <= 0) {
    console.error('Invalid budget');
    process.exit(1);
  }
  const budgetPence = Math.round(budgetPounds * 100);

  console.log(`\nSimulating ${userCount} users with £${budgetPounds.toFixed(2)} budget each...`);

  // Seed data
  const products = await seedProducts(userCount);
  const { discounts, pools } = await seedDiscounts(products);

  // Generate user emails — roughly 40% L&G, 60% external, randomised
  const users = Array.from({ length: userCount }, (_, i) => {
    const isLG = Math.random() < 0.4;
    return { userId: i + 1, email: randomEmail(isLG), isLegalGeneral: isLG };
  });

  const lgCount = users.filter((u) => u.isLegalGeneral).length;
  console.log(`\n👥 Running ${userCount} users concurrently (${lgCount} L&G 🏢, ${userCount - lgCount} external 👤)...\n`);

  const results = await Promise.all(
    users.map(async (user) => {
      const { data, error } = await tryCatch(
        simulateUser(user.userId, pools, budgetPence, user.email, user.isLegalGeneral),
      );
      if (error) {
        console.log(`   [User ${user.userId}] ❌ Crashed: ${error.message}`);
        return { userId: user.userId, email: user.email, isLegalGeneral: user.isLegalGeneral, success: false, error: error.message } as UserResult;
      }
      return data;
    }),
  );

  // Summary
  await printSummary(results, products, discounts, { reservationMode, backorderingEnabled });

  closePrompt();
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
