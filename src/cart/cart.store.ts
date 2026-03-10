import { Injectable } from '@nestjs/common';
import { Cart } from '../types/cart.types.js';

@Injectable()
export class CartStore {
  private readonly carts = new Map<string, Cart>();

  findAll(): Cart[] {
    return Array.from(this.carts.values());
  }

  findById(id: string): Cart | undefined {
    return this.carts.get(id);
  }

  save(cart: Cart): Cart {
    this.carts.set(cart.id, cart);
    return cart;
  }

  delete(id: string): boolean {
    return this.carts.delete(id);
  }
}
