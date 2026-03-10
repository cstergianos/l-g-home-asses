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
}

interface UserResult {
  userId: number;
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
  // Scale stock to user count so there's enough for a meaningful test
  const minStock = Math.max(5, Math.ceil(userCount * 0.5));
  const maxStock = Math.max(100, userCount * 2);
  console.log(`\n🏪 Seeding ${count} random products (stock range: ${minStock}-${maxStock})...`);

  const products: ProductInfo[] = [];
  for (let i = 0; i < count; i++) {
    const product = {
      name: randomProductName(),
      description: `Randomly generated product #${i + 1}`,
      price: rand(100, 10000),  // 100-10000 pence (£1-£100)
      stock: rand(minStock, maxStock),
      category: pick(CATEGORIES),
    };
    const { data } = await api('POST', '/products', product);
    products.push({ id: data.id, name: data.name, price: data.price, stock: data.stock });
    console.log(`   ${data.name} — ${formatPence(data.price)} × ${data.stock} in stock`);
  }
  return products;
}

// ─── Seed discounts ──────────────────────────────────────────────────

async function seedDiscounts(products: ProductInfo[]): Promise<void> {
  const count = rand(3, 6);
  console.log(`\n🏷️  Seeding ${count} random discounts...`);

  for (let i = 0; i < count; i++) {
    const discountType = pick(['percentage', 'buy_x_get_y', 'flat_amount'] as const);
    let discount: any;

    switch (discountType) {
      case 'percentage': {
        const product = pick(products);
        const pct = rand(5, 50);
        discount = {
          name: `${pct}% off ${product.name}`,
          type: 'percentage',
          active: true,
          rule: { type: 'percentage', percentage: pct, productId: product.id },
        };
        console.log(`   ${discount.name}`);
        break;
      }
      case 'buy_x_get_y': {
        const product = pick(products);
        const buyQty = rand(2, 4);
        discount = {
          name: `Buy ${buyQty} Get 1 Free — ${product.name}`,
          type: 'buy_x_get_y',
          active: true,
          rule: { type: 'buy_x_get_y', productId: product.id, buyQuantity: buyQty, freeQuantity: 1 },
        };
        console.log(`   ${discount.name}`);
        break;
      }
      case 'flat_amount': {
        const amount = rand(200, 2000);   // £2-£20 off
        const minCart = rand(2000, 10000); // min cart £20-£100
        discount = {
          name: `${formatPence(amount)} off orders over ${formatPence(minCart)}`,
          type: 'flat_amount',
          active: true,
          rule: { type: 'flat_amount', amount, minCartTotal: minCart },
        };
        console.log(`   ${discount.name}`);
        break;
      }
    }

    await api('POST', '/discounts', discount);
  }
}

// ─── Simulate a single user ─────────────────────────────────────────

async function simulateUser(userId: number, products: ProductInfo[], budgetPence: number): Promise<UserResult> {
  const log = (msg: string) => console.log(`   [User ${userId}] ${msg}`);

  // Create cart
  const { data: cart } = await api('POST', '/carts');
  log(`Created cart ${cart.id}`);

  // Add random products to cart
  const numItems = rand(1, Math.min(5, products.length));
  const chosenProducts = pickN(products, numItems);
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
    return { userId, success: false, error: 'Could not add any items to cart' };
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

  // Checkout
  const { status: checkoutStatus, data: checkoutData } = await api('POST', `/carts/${cart.id}/checkout`);

  if (checkoutStatus === 201) {
    log(`✅ Checkout success! Order ${checkoutData.orderId}`);
    log(`   Subtotal: ${formatPence(checkoutData.subtotal)} | Discount: ${formatPence(checkoutData.totalDiscount)} | Total: ${formatPence(checkoutData.total)}`);
    if (checkoutData.discountsApplied.length > 0) {
      for (const d of checkoutData.discountsApplied) {
        log(`   💰 ${d.name}: -${formatPence(d.savings)}`);
      }
    }
    return {
      userId,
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
    return { userId, success: false, error: errorMsg };
  }
}

// ─── Summary report ──────────────────────────────────────────────────

async function printSummary(results: UserResult[], products: ProductInfo[], config: { reservationMode: string; backorderingEnabled: boolean }): Promise<void> {
  const successful = results.filter((r) => r.success);
  const failed = results.filter((r) => !r.success);

  console.log('\n' + '═'.repeat(60));
  console.log('  SUMMARY REPORT');
  console.log('═'.repeat(60));

  console.log(`\n  Settings: reservation=${config.reservationMode}, backorders=${config.backorderingEnabled ? 'on' : 'off'}`);
  console.log(`  Users: ${results.length} total | ${successful.length} successful | ${failed.length} failed`);

  if (successful.length > 0) {
    const totalRevenue = successful.reduce((sum, r) => sum + (r.total ?? 0), 0);
    const totalSubtotal = successful.reduce((sum, r) => sum + (r.subtotal ?? 0), 0);
    const totalDiscounts = successful.reduce((sum, r) => sum + (r.totalDiscount ?? 0), 0);

    console.log(`\n  Revenue:    ${formatPence(totalRevenue)}`);
    console.log(`  Subtotals:  ${formatPence(totalSubtotal)}`);
    console.log(`  Discounts:  -${formatPence(totalDiscounts)}`);

    // Discount breakdown
    const discountMap = new Map<string, number>();
    for (const r of successful) {
      for (const d of r.discountsApplied ?? []) {
        discountMap.set(d.name, (discountMap.get(d.name) ?? 0) + d.savings);
      }
    }
    if (discountMap.size > 0) {
      console.log('\n  Discounts breakdown:');
      for (const [name, savings] of discountMap) {
        console.log(`    ${name}: -${formatPence(savings)}`);
      }
    }
  }

  // Failed checkouts
  if (failed.length > 0) {
    console.log('\n  Failed checkouts:');
    for (const r of failed) {
      console.log(`    User ${r.userId}: ${r.error}`);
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
  await seedDiscounts(products);

  // Run users concurrently
  console.log(`\n👥 Running ${userCount} users concurrently...\n`);

  const results = await Promise.all(
    Array.from({ length: userCount }, async (_, i) => {
      const { data, error } = await tryCatch(simulateUser(i + 1, products, budgetPence));
      if (error) {
        console.log(`   [User ${i + 1}] ❌ Crashed: ${error.message}`);
        return { userId: i + 1, success: false, error: error.message } as UserResult;
      }
      return data;
    }),
  );

  // Summary
  await printSummary(results, products, { reservationMode, backorderingEnabled });

  closePrompt();
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
