import { NotFoundException } from '@nestjs/common';
import { DiscountService } from '../../src/discount/discount.service';
import { DiscountStore } from '../../src/discount/discount.store';

describe('DiscountService', () => {
  let service: DiscountService;
  let store: DiscountStore;

  beforeEach(() => {
    store = new DiscountStore();
    service = new DiscountService(store);
  });

  it('should create a discount with priority', () => {
    const discount = service.create({
      name: '20% off widgets',
      type: 'percentage',
      active: true,
      priority: 0,
      rule: { type: 'percentage', percentage: 20, productId: 'p1' },
    });

    expect(discount.id).toBeDefined();
    expect(discount.name).toBe('20% off widgets');
    expect(discount.active).toBe(true);
    expect(discount.priority).toBe(0);
  });

  it('should list only active discounts', () => {
    service.create({
      name: 'Active',
      type: 'percentage',
      active: true,
      priority: 0,
      rule: { type: 'percentage', percentage: 10, productId: 'p1' },
    });
    service.create({
      name: 'Inactive',
      type: 'flat_amount',
      active: false,
      priority: 1,
      rule: { type: 'flat_amount', amount: 100, minCartTotal: 0 },
    });

    expect(service.findActive()).toHaveLength(1);
    expect(service.findAll()).toHaveLength(2);
  });

  it('should update a discount', () => {
    const created = service.create({
      name: 'Discount',
      type: 'percentage',
      active: true,
      priority: 0,
      rule: { type: 'percentage', percentage: 10, productId: 'p1' },
    });
    const updated = service.update(created.id, { active: false });
    expect(updated.active).toBe(false);
  });

  it('should update priority via update', () => {
    const created = service.create({
      name: 'Discount',
      type: 'percentage',
      active: true,
      priority: 0,
      rule: { type: 'percentage', percentage: 10, productId: 'p1' },
    });
    const updated = service.update(created.id, { priority: 5 });
    expect(updated.priority).toBe(5);
  });

  it('should throw NotFoundException for unknown id', () => {
    expect(() => service.findById('nonexistent')).toThrow(NotFoundException);
  });

  describe('updatePriorities', () => {
    it('should bulk-update priorities for multiple discounts', () => {
      const d1 = service.create({
        name: 'Discount A',
        type: 'percentage',
        active: true,
        priority: 0,
        rule: { type: 'percentage', percentage: 10, productId: 'p1' },
      });
      const d2 = service.create({
        name: 'Discount B',
        type: 'flat_amount',
        active: true,
        priority: 0,
        rule: { type: 'flat_amount', amount: 500, minCartTotal: 0 },
      });

      const result = service.updatePriorities([
        { discountId: d1.id, priority: 5 },
        { discountId: d2.id, priority: 1 },
      ]);

      expect(result).toHaveLength(2);
      expect(service.findById(d1.id).priority).toBe(5);
      expect(service.findById(d2.id).priority).toBe(1);
    });

    it('should throw NotFoundException for unknown discount id', () => {
      expect(() =>
        service.updatePriorities([{ discountId: 'nonexistent', priority: 0 }]),
      ).toThrow(NotFoundException);
    });
  });
});
