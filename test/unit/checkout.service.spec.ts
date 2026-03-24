import { BadRequestException } from '@nestjs/common';
import { CheckoutService } from '../../src/checkout/checkout.service';
import { CartService } from '../../src/cart/cart.service';
import { CartStore } from '../../src/cart/cart.store';
import { ProductService } from '../../src/product/product.service';
import { ProductStore } from '../../src/product/product.store';
import { DiscountService } from '../../src/discount/discount.service';
import { DiscountStore } from '../../src/discount/discount.store';
import { DiscountEngine } from '../../src/discount/discount.engine';
import { InventoryConfigService } from '../../src/config/inventory.config';

describe('CheckoutService', () => {
  let checkoutService: CheckoutService;
  let cartService: CartService;
  let productService: ProductService;
  let productStore: ProductStore;
  let discountService: DiscountService;
  let inventoryConfig: InventoryConfigService;

  beforeEach(() => {
    const cartStore = new CartStore();
    productStore = new ProductStore();
    productService = new ProductService(productStore);
    inventoryConfig = new InventoryConfigService();
    cartService = new CartService(cartStore, productService, productStore, inventoryConfig);
    const discountStore = new DiscountStore();
    discountService = new DiscountService(discountStore);
    const discountEngine = new DiscountEngine();
    checkoutService = new CheckoutService(
      cartService,
      productService,
      productStore,
      discountService,
      discountEngine,
      inventoryConfig,
    );
  });

  describe('successful checkout', () => {
    it('should complete checkout and decrement stock', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 10, category: 'x' });
      const cart = cartService.create();
      cartService.addItem(cart.id, { productId: product.id, quantity: 3 });

      const result = checkoutService.checkout(cart.id);

      expect(result.orderId).toBeDefined();
      expect(result.items).toHaveLength(1);
      expect(result.subtotal).toBe(3000);
      expect(result.total).toBe(3000);
      expect(productService.findById(product.id).stock).toBe(7);
    });

    it('should apply discounts', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 10, category: 'x' });
      discountService.create({
        name: '10% off Widgets',
        type: 'percentage',
        active: true,
        priority: 0,
        rule: { type: 'percentage', percentage: 10, productId: product.id },
      });

      const cart = cartService.create();
      cartService.addItem(cart.id, { productId: product.id, quantity: 2 });

      const result = checkoutService.checkout(cart.id);
      expect(result.subtotal).toBe(2000);
      expect(result.totalDiscount).toBe(200);
      expect(result.total).toBe(1800);
      expect(result.discountsApplied).toHaveLength(1);
    });

    it('should mark cart as checked_out', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 10, category: 'x' });
      const cart = cartService.create();
      cartService.addItem(cart.id, { productId: product.id, quantity: 1 });

      checkoutService.checkout(cart.id);
      expect(cartService.findById(cart.id).status).toBe('checked_out');
    });
  });

  describe('failed checkout', () => {
    it('should fail when stock is insufficient', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 2, category: 'x' });
      const cart = cartService.create();
      cartService.addItem(cart.id, { productId: product.id, quantity: 5 });

      expect(() => checkoutService.checkout(cart.id)).toThrow(BadRequestException);
      // Stock should not be decremented
      expect(productService.findById(product.id).stock).toBe(2);
    });

    it('should fail on empty cart', () => {
      const cart = cartService.create();
      expect(() => checkoutService.checkout(cart.id)).toThrow(BadRequestException);
    });

    it('should fail on already checked-out cart', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 10, category: 'x' });
      const cart = cartService.create();
      cartService.addItem(cart.id, { productId: product.id, quantity: 1 });
      checkoutService.checkout(cart.id);

      expect(() => checkoutService.checkout(cart.id)).toThrow(BadRequestException);
    });
  });

  describe('concurrency', () => {
    it('should handle two carts competing for limited stock', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 3, category: 'x' });

      const cart1 = cartService.create();
      const cart2 = cartService.create();
      cartService.addItem(cart1.id, { productId: product.id, quantity: 2 });
      cartService.addItem(cart2.id, { productId: product.id, quantity: 2 });

      // First checkout succeeds
      const result1 = checkoutService.checkout(cart1.id);
      expect(result1.total).toBe(2000);
      expect(productService.findById(product.id).stock).toBe(1);

      // Second checkout fails - only 1 left
      expect(() => checkoutService.checkout(cart2.id)).toThrow(BadRequestException);
    });
  });

  describe('backordering', () => {
    it('should allow checkout with zero stock when backordering enabled', () => {
      inventoryConfig.update({ backorderingEnabled: true });
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 0, category: 'x' });

      const cart = cartService.create();
      cartService.addItem(cart.id, { productId: product.id, quantity: 2 });

      const result = checkoutService.checkout(cart.id);
      expect(result.total).toBe(2000);
      expect(productService.findById(product.id).stock).toBe(-2);
    });
  });

  describe('email at checkout', () => {
    it('should include email in response when provided', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 10, category: 'x' });
      const cart = cartService.create();
      cartService.addItem(cart.id, { productId: product.id, quantity: 1 });

      const result = checkoutService.checkout(cart.id, 'user@legalgeneral.com');
      expect(result.email).toBe('user@legalgeneral.com');
    });

    it('should not include email when not provided', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 10, category: 'x' });
      const cart = cartService.create();
      cartService.addItem(cart.id, { productId: product.id, quantity: 1 });

      const result = checkoutService.checkout(cart.id);
      expect(result.email).toBeUndefined();
    });
  });
});
