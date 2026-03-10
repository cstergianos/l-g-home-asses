import { NotFoundException, BadRequestException } from '@nestjs/common';
import { CartService } from '../../src/cart/cart.service';
import { CartStore } from '../../src/cart/cart.store';
import { ProductService } from '../../src/product/product.service';
import { ProductStore } from '../../src/product/product.store';
import { InventoryConfigService } from '../../src/config/inventory.config';

describe('CartService', () => {
  let cartService: CartService;
  let cartStore: CartStore;
  let productService: ProductService;
  let productStore: ProductStore;
  let inventoryConfig: InventoryConfigService;

  beforeEach(() => {
    cartStore = new CartStore();
    productStore = new ProductStore();
    productService = new ProductService(productStore);
    inventoryConfig = new InventoryConfigService();
    cartService = new CartService(cartStore, productService, productStore, inventoryConfig);
  });

  describe('create', () => {
    it('should create an active cart', () => {
      const cart = cartService.create();
      expect(cart.id).toBeDefined();
      expect(cart.status).toBe('active');
      expect(cart.items).toEqual([]);
    });
  });

  describe('addItem', () => {
    it('should add an item to the cart', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 10, category: 'x' });
      const cart = cartService.create();

      const updated = cartService.addItem(cart.id, { productId: product.id, quantity: 2 });
      expect(updated.items).toHaveLength(1);
      expect(updated.items[0].quantity).toBe(2);
    });

    it('should merge quantities when adding same product', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 10, category: 'x' });
      const cart = cartService.create();

      cartService.addItem(cart.id, { productId: product.id, quantity: 2 });
      const updated = cartService.addItem(cart.id, { productId: product.id, quantity: 3 });
      expect(updated.items).toHaveLength(1);
      expect(updated.items[0].quantity).toBe(5);
    });

    it('should throw for non-existent product', () => {
      const cart = cartService.create();
      expect(() => cartService.addItem(cart.id, { productId: 'fake', quantity: 1 })).toThrow(NotFoundException);
    });
  });

  describe('addItem with on_add_to_cart reservation', () => {
    beforeEach(() => {
      inventoryConfig.update({ reservationMode: 'on_add_to_cart' });
    });

    it('should reserve stock on add', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 10, category: 'x' });
      const cart = cartService.create();
      cartService.addItem(cart.id, { productId: product.id, quantity: 3 });

      expect(productService.findById(product.id).stock).toBe(7);
    });

    it('should reject when insufficient stock', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 2, category: 'x' });
      const cart = cartService.create();

      expect(() => cartService.addItem(cart.id, { productId: product.id, quantity: 5 })).toThrow(BadRequestException);
    });

    it('should allow with backordering enabled', () => {
      inventoryConfig.update({ backorderingEnabled: true });
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 0, category: 'x' });
      const cart = cartService.create();

      cartService.addItem(cart.id, { productId: product.id, quantity: 5 });
      expect(productService.findById(product.id).stock).toBe(-5);
    });
  });

  describe('updateItem', () => {
    it('should update item quantity', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 10, category: 'x' });
      const cart = cartService.create();
      const added = cartService.addItem(cart.id, { productId: product.id, quantity: 2 });
      const itemId = added.items[0].id;

      const updated = cartService.updateItem(cart.id, itemId, { quantity: 5 });
      expect(updated.items[0].quantity).toBe(5);
    });

    it('should remove item when quantity is 0', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 10, category: 'x' });
      const cart = cartService.create();
      const added = cartService.addItem(cart.id, { productId: product.id, quantity: 2 });
      const itemId = added.items[0].id;

      const updated = cartService.updateItem(cart.id, itemId, { quantity: 0 });
      expect(updated.items).toHaveLength(0);
    });
  });

  describe('removeItem', () => {
    it('should remove item from cart', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 10, category: 'x' });
      const cart = cartService.create();
      const added = cartService.addItem(cart.id, { productId: product.id, quantity: 2 });
      const itemId = added.items[0].id;

      const updated = cartService.removeItem(cart.id, itemId);
      expect(updated.items).toHaveLength(0);
    });

    it('should release reserved stock on remove (on_add_to_cart mode)', () => {
      inventoryConfig.update({ reservationMode: 'on_add_to_cart' });
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 10, category: 'x' });
      const cart = cartService.create();
      const added = cartService.addItem(cart.id, { productId: product.id, quantity: 3 });

      expect(productService.findById(product.id).stock).toBe(7);
      cartService.removeItem(cart.id, added.items[0].id);
      expect(productService.findById(product.id).stock).toBe(10);
    });
  });

  describe('getCartResponse', () => {
    it('should return cart with calculated totals', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 10, category: 'x' });
      const cart = cartService.create();
      cartService.addItem(cart.id, { productId: product.id, quantity: 3 });

      const response = cartService.getCartResponse(cart.id);
      expect(response.subtotal).toBe(3000);
      expect(response.items[0].productName).toBe('Widget');
      expect(response.items[0].lineTotal).toBe(3000);
    });
  });

  describe('expired cart', () => {
    it('should reject operations on expired carts', () => {
      const product = productService.create({ name: 'Widget', description: '', price: 1000, stock: 10, category: 'x' });
      const cart = cartService.create();
      cartService.markExpired(cart);

      expect(() => cartService.addItem(cart.id, { productId: product.id, quantity: 1 })).toThrow(BadRequestException);
    });
  });
});
