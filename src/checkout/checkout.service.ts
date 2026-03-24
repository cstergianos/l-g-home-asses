import {
  Injectable,
  BadRequestException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { CheckoutResponse, CheckoutLineItem } from '../types/cart.types.js';
import { CartService } from '../cart/cart.service.js';
import { ProductService } from '../product/product.service.js';
import { ProductStore } from '../product/product.store.js';
import { DiscountService } from '../discount/discount.service.js';
import { DiscountEngine } from '../discount/discount.engine.js';
import { InventoryConfigService } from '../config/inventory.config.js';

@Injectable()
export class CheckoutService {
  constructor(
    private readonly cartService: CartService,
    private readonly productService: ProductService,
    private readonly productStore: ProductStore,
    private readonly discountService: DiscountService,
    private readonly discountEngine: DiscountEngine,
    private readonly inventoryConfig: InventoryConfigService,
  ) {}

  checkout(cartId: string, email?: string): CheckoutResponse {
    const cart = this.cartService.findById(cartId);

    if (cart.status !== 'active') {
      throw new BadRequestException(`Cart ${cartId} is ${cart.status} and cannot be checked out`);
    }

    if (cart.items.length === 0) {
      throw new BadRequestException('Cannot checkout an empty cart');
    }

    // Build line items and validate stock
    const lineItems: CheckoutLineItem[] = [];
    const insufficientStock: string[] = [];

    for (const item of cart.items) {
      const product = this.productService.findById(item.productId);
      lineItems.push({
        productId: product.id,
        name: product.name,
        quantity: item.quantity,
        unitPrice: product.price,
        lineTotal: product.price * item.quantity,
      });

      // When reserving on_add_to_cart, stock was already reserved
      if (this.inventoryConfig.reservationMode === 'on_checkout') {
        if (!this.inventoryConfig.backorderingEnabled && product.stock < item.quantity) {
          insufficientStock.push(
            `${product.name}: available ${product.stock}, requested ${item.quantity}`,
          );
        }
      }
    }

    if (insufficientStock.length > 0) {
      throw new BadRequestException({
        message: 'Insufficient stock for checkout',
        details: insufficientStock,
      });
    }

    // Decrement stock (only if not already reserved on_add_to_cart)
    if (this.inventoryConfig.reservationMode === 'on_checkout') {
      for (const item of cart.items) {
        const product = this.productService.findById(item.productId);
        this.productStore.save({
          ...product,
          stock: product.stock - item.quantity,
          updatedAt: new Date(),
        });
      }
    }

    // Apply discounts
    const activeDiscounts = this.discountService.findActive();
    const { appliedDiscounts, totalDiscount } = this.discountEngine.evaluate({
      items: lineItems,
      activeDiscounts,
      email,
    });

    const subtotal = lineItems.reduce((sum, item) => sum + item.lineTotal, 0);
    const total = Math.max(0, subtotal - totalDiscount);

    // Mark cart as checked out
    this.cartService.markCheckedOut(cart);

    return {
      orderId: randomUUID(),
      ...(email && { email }),
      items: lineItems,
      subtotal,
      discountsApplied: appliedDiscounts,
      totalDiscount,
      total,
    };
  }
}
