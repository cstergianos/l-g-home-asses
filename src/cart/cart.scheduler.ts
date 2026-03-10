import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { CartService } from './cart.service.js';

const CART_EXPIRY_MS = 2 * 60 * 1000; // 2 minutes
const CHECK_INTERVAL_MS = 30 * 1000; // 30 seconds

@Injectable()
export class CartScheduler {
  private readonly logger = new Logger(CartScheduler.name);

  constructor(private readonly cartService: CartService) {}

  @Interval(CHECK_INTERVAL_MS)
  handleCartExpiry(): void {
    const activeCarts = this.cartService.findActiveCarts();
    const now = Date.now();

    for (const cart of activeCarts) {
      const inactiveMs = now - cart.lastActivityAt.getTime();
      if (inactiveMs >= CART_EXPIRY_MS) {
        this.logger.log(`Expiring cart ${cart.id} (inactive for ${Math.round(inactiveMs / 1000)}s)`);
        this.cartService.releaseReservedStock(cart);
        this.cartService.markExpired(cart);
      }
    }
  }
}
