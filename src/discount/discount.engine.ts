import { Injectable } from '@nestjs/common';
import type { Discount, PercentageRule, BuyXGetYRule, FlatAmountRule } from '../types/discount.types.js';
import type { AppliedDiscount, CheckoutLineItem } from '../types/cart.types.js';

interface EngineInput {
  items: CheckoutLineItem[];
  activeDiscounts: Discount[];
}

interface EngineResult {
  appliedDiscounts: AppliedDiscount[];
  totalDiscount: number;
}

@Injectable()
export class DiscountEngine {
  evaluate(input: EngineInput): EngineResult {
    const { items, activeDiscounts } = input;
    const appliedDiscounts: AppliedDiscount[] = [];
    let totalDiscount = 0;

    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);

    for (const discount of activeDiscounts) {
      let savings = 0;

      switch (discount.rule.type) {
        case 'percentage':
          savings = this.applyPercentage(discount.rule, items);
          break;
        case 'buy_x_get_y':
          savings = this.applyBuyXGetY(discount.rule, items);
          break;
        case 'flat_amount':
          savings = this.applyFlatAmount(discount.rule, subtotal);
          break;
      }

      if (savings > 0) {
        appliedDiscounts.push({
          name: discount.name,
          type: discount.type,
          savings,
        });
        totalDiscount += savings;
      }
    }

    // Discount cannot reduce total below zero
    if (totalDiscount > subtotal) {
      const scale = subtotal / totalDiscount;
      totalDiscount = subtotal;
      for (const d of appliedDiscounts) {
        d.savings = Math.round(d.savings * scale);
      }
    }

    return { appliedDiscounts, totalDiscount };
  }

  private applyPercentage(rule: PercentageRule, items: CheckoutLineItem[]): number {
    const item = items.find((i) => i.productId === rule.productId);
    if (!item) return 0;
    return Math.round(item.lineTotal * (rule.percentage / 100));
  }

  private applyBuyXGetY(rule: BuyXGetYRule, items: CheckoutLineItem[]): number {
    const item = items.find((i) => i.productId === rule.productId);
    if (!item) return 0;

    const groupSize = rule.buyQuantity + rule.freeQuantity;
    const fullGroups = Math.floor(item.quantity / groupSize);
    const freeItems = fullGroups * rule.freeQuantity;

    return freeItems * item.unitPrice;
  }

  private applyFlatAmount(rule: FlatAmountRule, subtotal: number): number {
    if (subtotal >= rule.minCartTotal) {
      return rule.amount;
    }
    return 0;
  }
}
