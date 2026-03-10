import { Injectable } from '@nestjs/common';
import { Discount } from '../types/discount.types.js';

@Injectable()
export class DiscountStore {
  private readonly discounts = new Map<string, Discount>();

  findAll(): Discount[] {
    return Array.from(this.discounts.values());
  }

  findActive(): Discount[] {
    return this.findAll().filter((d) => d.active);
  }

  findById(id: string): Discount | undefined {
    return this.discounts.get(id);
  }

  save(discount: Discount): Discount {
    this.discounts.set(discount.id, discount);
    return discount;
  }

  delete(id: string): boolean {
    return this.discounts.delete(id);
  }
}
