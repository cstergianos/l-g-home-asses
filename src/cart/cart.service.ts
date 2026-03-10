import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type {
  Cart,
  CartItem,
  CartResponse,
  CartItemResponse,
  AddCartItemDto,
  UpdateCartItemDto,
} from '../types/cart.types.js';
import { CartStore } from './cart.store.js';
import { ProductService } from '../product/product.service.js';
import { InventoryConfigService } from '../config/inventory.config.js';
import { ProductStore } from '../product/product.store.js';

@Injectable()
export class CartService {
  constructor(
    private readonly store: CartStore,
    private readonly productService: ProductService,
    private readonly productStore: ProductStore,
    private readonly inventoryConfig: InventoryConfigService,
  ) {}

  create(): Cart {
    const now = new Date();
    const cart: Cart = {
      id: randomUUID(),
      items: [],
      status: 'active',
      lastActivityAt: now,
      createdAt: now,
    };
    return this.store.save(cart);
  }

  findById(id: string): Cart {
    const cart = this.store.findById(id);
    if (!cart) {
      throw new NotFoundException(`Cart ${id} not found`);
    }
    return cart;
  }

  getCartResponse(id: string): CartResponse {
    const cart = this.findById(id);
    this.touchCart(cart);

    const items: CartItemResponse[] = cart.items.map((item) => {
      const product = this.productService.findById(item.productId);
      const lineTotal = product.price * item.quantity;
      return {
        id: item.id,
        productId: item.productId,
        productName: product.name,
        unitPrice: product.price,
        quantity: item.quantity,
        lineTotal,
      };
    });

    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);

    return {
      id: cart.id,
      items,
      subtotal,
      status: cart.status,
      createdAt: cart.createdAt,
      lastActivityAt: cart.lastActivityAt,
    };
  }

  addItem(cartId: string, dto: AddCartItemDto): Cart {
    const cart = this.getActiveCart(cartId);
    const product = this.productService.findById(dto.productId);

    // Check if product already in cart
    const existingItem = cart.items.find((i) => i.productId === dto.productId);
    const totalQuantity = (existingItem?.quantity ?? 0) + dto.quantity;

    // Reserve stock if configured
    if (this.inventoryConfig.reservationMode === 'on_add_to_cart') {
      if (!this.inventoryConfig.backorderingEnabled && product.stock < dto.quantity) {
        throw new BadRequestException(
          `Insufficient stock for ${product.name}. Available: ${product.stock}, requested: ${dto.quantity}`,
        );
      }
      this.productStore.save({ ...product, stock: product.stock - dto.quantity, updatedAt: new Date() });
    }

    if (existingItem) {
      existingItem.quantity = totalQuantity;
    } else {
      cart.items.push({
        id: randomUUID(),
        productId: dto.productId,
        quantity: dto.quantity,
      });
    }

    this.touchCart(cart);
    return this.store.save(cart);
  }

  updateItem(cartId: string, itemId: string, dto: UpdateCartItemDto): Cart {
    const cart = this.getActiveCart(cartId);
    const item = this.findCartItem(cart, itemId);

    if (dto.quantity <= 0) {
      return this.removeItem(cartId, itemId);
    }

    const product = this.productService.findById(item.productId);
    const quantityDiff = dto.quantity - item.quantity;

    if (this.inventoryConfig.reservationMode === 'on_add_to_cart' && quantityDiff !== 0) {
      if (quantityDiff > 0 && !this.inventoryConfig.backorderingEnabled && product.stock < quantityDiff) {
        throw new BadRequestException(
          `Insufficient stock for ${product.name}. Available: ${product.stock}, requested additional: ${quantityDiff}`,
        );
      }
      this.productStore.save({ ...product, stock: product.stock - quantityDiff, updatedAt: new Date() });
    }

    item.quantity = dto.quantity;
    this.touchCart(cart);
    return this.store.save(cart);
  }

  removeItem(cartId: string, itemId: string): Cart {
    const cart = this.getActiveCart(cartId);
    const item = this.findCartItem(cart, itemId);

    // Release reserved stock if applicable
    if (this.inventoryConfig.reservationMode === 'on_add_to_cart') {
      const product = this.productStore.findById(item.productId);
      if (product) {
        this.productStore.save({ ...product, stock: product.stock + item.quantity, updatedAt: new Date() });
      }
    }

    cart.items = cart.items.filter((i) => i.id !== itemId);
    this.touchCart(cart);
    return this.store.save(cart);
  }

  releaseReservedStock(cart: Cart): void {
    if (this.inventoryConfig.reservationMode !== 'on_add_to_cart') return;

    for (const item of cart.items) {
      const product = this.productStore.findById(item.productId);
      if (product) {
        this.productStore.save({ ...product, stock: product.stock + item.quantity, updatedAt: new Date() });
      }
    }
  }

  markCheckedOut(cart: Cart): void {
    cart.status = 'checked_out';
    this.store.save(cart);
  }

  markExpired(cart: Cart): void {
    cart.status = 'expired';
    this.store.save(cart);
  }

  findActiveCarts(): Cart[] {
    return this.store.findAll().filter((c) => c.status === 'active');
  }

  private getActiveCart(cartId: string): Cart {
    const cart = this.findById(cartId);
    if (cart.status !== 'active') {
      throw new BadRequestException(`Cart ${cartId} is ${cart.status} and cannot be modified`);
    }
    return cart;
  }

  private findCartItem(cart: Cart, itemId: string): CartItem {
    const item = cart.items.find((i) => i.id === itemId);
    if (!item) {
      throw new NotFoundException(`Item ${itemId} not found in cart ${cart.id}`);
    }
    return item;
  }

  private touchCart(cart: Cart): void {
    cart.lastActivityAt = new Date();
  }
}
