import { DiscountEngine } from '../../src/discount/discount.engine';
import type { Discount } from '../../src/types/discount.types';
import type { CheckoutLineItem } from '../../src/types/cart.types';

describe('DiscountEngine', () => {
  let engine: DiscountEngine;

  beforeEach(() => {
    engine = new DiscountEngine();
  });

  const makeItem = (overrides: Partial<CheckoutLineItem> = {}): CheckoutLineItem => ({
    productId: 'p1',
    name: 'Widget',
    quantity: 2,
    unitPrice: 1000,
    lineTotal: 2000,
    ...overrides,
  });

  const makeDiscount = (overrides: Partial<Discount>): Discount => ({
    id: 'd1',
    name: 'Test Discount',
    type: 'percentage',
    active: true,
    priority: 0,
    rule: { type: 'percentage', percentage: 10, productId: 'p1' },
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });

  describe('percentage discount', () => {
    it('should apply percentage off a specific product', () => {
      const items = [makeItem()];
      const discounts = [makeDiscount({
        rule: { type: 'percentage', percentage: 20, productId: 'p1' },
      })];

      const result = engine.evaluate({ items, activeDiscounts: discounts });
      expect(result.totalDiscount).toBe(400); // 20% of 2000
      expect(result.appliedDiscounts).toHaveLength(1);
    });

    it('should not apply if product not in cart', () => {
      const items = [makeItem({ productId: 'p2' })];
      const discounts = [makeDiscount({
        rule: { type: 'percentage', percentage: 20, productId: 'p1' },
      })];

      const result = engine.evaluate({ items, activeDiscounts: discounts });
      expect(result.totalDiscount).toBe(0);
    });
  });

  describe('buy X get Y free', () => {
    it('should apply buy 2 get 1 free', () => {
      const items = [makeItem({ quantity: 3, unitPrice: 1000, lineTotal: 3000 })];
      const discounts = [makeDiscount({
        type: 'buy_x_get_y',
        rule: { type: 'buy_x_get_y', productId: 'p1', buyQuantity: 2, freeQuantity: 1 },
      })];

      const result = engine.evaluate({ items, activeDiscounts: discounts });
      expect(result.totalDiscount).toBe(1000); // 1 free item at 1000
    });

    it('should apply multiple groups', () => {
      const items = [makeItem({ quantity: 6, unitPrice: 1000, lineTotal: 6000 })];
      const discounts = [makeDiscount({
        type: 'buy_x_get_y',
        rule: { type: 'buy_x_get_y', productId: 'p1', buyQuantity: 2, freeQuantity: 1 },
      })];

      const result = engine.evaluate({ items, activeDiscounts: discounts });
      expect(result.totalDiscount).toBe(2000); // 2 groups × 1 free × 1000
    });

    it('should not apply with insufficient quantity', () => {
      const items = [makeItem({ quantity: 1, unitPrice: 1000, lineTotal: 1000 })];
      const discounts = [makeDiscount({
        type: 'buy_x_get_y',
        rule: { type: 'buy_x_get_y', productId: 'p1', buyQuantity: 2, freeQuantity: 1 },
      })];

      const result = engine.evaluate({ items, activeDiscounts: discounts });
      expect(result.totalDiscount).toBe(0);
    });
  });

  describe('flat amount off cart', () => {
    it('should apply flat amount when minimum met', () => {
      const items = [makeItem({ lineTotal: 5000 })];
      const discounts = [makeDiscount({
        type: 'flat_amount',
        rule: { type: 'flat_amount', amount: 500, minCartTotal: 3000 },
      })];

      const result = engine.evaluate({ items, activeDiscounts: discounts });
      expect(result.totalDiscount).toBe(500);
    });

    it('should not apply when minimum not met', () => {
      const items = [makeItem({ lineTotal: 2000 })];
      const discounts = [makeDiscount({
        type: 'flat_amount',
        rule: { type: 'flat_amount', amount: 500, minCartTotal: 3000 },
      })];

      const result = engine.evaluate({ items, activeDiscounts: discounts });
      expect(result.totalDiscount).toBe(0);
    });
  });

  describe('priority-based selection', () => {
    it('should apply only the highest-priority discount (lowest number)', () => {
      const items = [makeItem({ quantity: 3, unitPrice: 1000, lineTotal: 3000 })];
      const discounts = [
        makeDiscount({
          id: 'd1',
          priority: 1,
          rule: { type: 'percentage', percentage: 10, productId: 'p1' },
        }),
        makeDiscount({
          id: 'd2',
          priority: 0,
          type: 'flat_amount',
          rule: { type: 'flat_amount', amount: 200, minCartTotal: 2000 },
        }),
      ];

      const result = engine.evaluate({ items, activeDiscounts: discounts });
      // Priority 0 (flat_amount) wins — only one discount applied
      expect(result.totalDiscount).toBe(200);
      expect(result.appliedDiscounts).toHaveLength(1);
      expect(result.appliedDiscounts[0].type).toBe('flat_amount');
    });

    it('should fall through to next priority when highest does not match', () => {
      const items = [makeItem({ productId: 'p1' })];
      const discounts = [
        makeDiscount({
          id: 'd1',
          priority: 0,
          rule: { type: 'percentage', percentage: 20, productId: 'p999' }, // not in cart
        }),
        makeDiscount({
          id: 'd2',
          priority: 1,
          type: 'flat_amount',
          rule: { type: 'flat_amount', amount: 300, minCartTotal: 0 },
        }),
      ];

      const result = engine.evaluate({ items, activeDiscounts: discounts });
      expect(result.totalDiscount).toBe(300);
      expect(result.appliedDiscounts).toHaveLength(1);
      expect(result.appliedDiscounts[0].type).toBe('flat_amount');
    });

    it('should return no discounts when none match', () => {
      const items = [makeItem({ productId: 'p1' })];
      const discounts = [
        makeDiscount({
          id: 'd1',
          priority: 0,
          rule: { type: 'percentage', percentage: 20, productId: 'p999' },
        }),
      ];

      const result = engine.evaluate({ items, activeDiscounts: discounts });
      expect(result.totalDiscount).toBe(0);
      expect(result.appliedDiscounts).toHaveLength(0);
    });

    it('should cap discount at subtotal', () => {
      const items = [makeItem({ lineTotal: 1000 })];
      const discounts = [
        makeDiscount({
          id: 'd1',
          priority: 0,
          type: 'flat_amount',
          rule: { type: 'flat_amount', amount: 5000, minCartTotal: 0 },
        }),
      ];

      const result = engine.evaluate({ items, activeDiscounts: discounts });
      expect(result.totalDiscount).toBe(1000); // capped at subtotal
    });
  });
});
