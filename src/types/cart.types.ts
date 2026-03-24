import type { DiscountType } from './discount.types.js';
import { IsUUID, IsInt, Min, IsOptional, IsEmail } from 'class-validator';

export type CartStatus = 'active' | 'checked_out' | 'expired';

export interface CartItem {
  id: string;
  productId: string;
  quantity: number;
}

export interface Cart {
  id: string;
  items: CartItem[];
  status: CartStatus;
  lastActivityAt: Date;
  createdAt: Date;
}

export class AddCartItemDto {
  @IsUUID()
  productId!: string;

  @IsInt()
  @Min(1)
  quantity!: number;
}

export class UpdateCartItemDto {
  @IsInt()
  @Min(0)
  quantity!: number;
}

export interface CartItemResponse {
  id: string;
  productId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface CartResponse {
  id: string;
  items: CartItemResponse[];
  subtotal: number;
  status: CartStatus;
  createdAt: Date;
  lastActivityAt: Date;
}

export interface CheckoutLineItem {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface AppliedDiscount {
  name: string;
  type: DiscountType;
  savings: number;
}

export class CheckoutDto {
  @IsOptional()
  @IsEmail()
  email?: string;
}

export interface CheckoutResponse {
  orderId: string;
  email?: string;
  items: CheckoutLineItem[];
  subtotal: number;
  discountsApplied: AppliedDiscount[];
  totalDiscount: number;
  total: number;
}
