import { Injectable } from '@nestjs/common';
import type { Discount, PercentageRule, BuyXGetYRule, FlatAmountRule } from '../types/discount.types.js';
import type { AppliedDiscount, CheckoutLineItem } from '../types/cart.types.js';

interface EngineInput {
  items: CheckoutLineItem[];
  activeDiscounts: Discount[];
  email?: string;
}

interface EngineResult {
  appliedDiscounts: AppliedDiscount[];
  totalDiscount: number;
}

@Injectable()
export class DiscountEngine {
  evaluate(input: EngineInput): EngineResult {
    const { items, activeDiscounts } = input;
    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);

    // Sort by priority ascending (lowest number = highest priority)
    const sorted = [...activeDiscounts].sort((a, b) => a.priority - b.priority);

    // Apply only the single highest-priority discount that produces savings
    for (const discount of sorted) {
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
        // Cap savings at subtotal — discount cannot exceed cart value
        savings = Math.min(savings, subtotal);

        return {
          appliedDiscounts: [{
            name: discount.name,
            type: discount.type,
            savings,
          }],
          totalDiscount: savings,
        };
      }
    }

    return { appliedDiscounts: [], totalDiscount: 0 };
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
