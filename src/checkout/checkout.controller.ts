import { Controller, Post, Param, Body } from '@nestjs/common';
import { CheckoutService } from './checkout.service.js';
import { CheckoutDto } from '../types/cart.types.js';

@Controller('carts')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post(':id/checkout')
  checkout(@Param('id') id: string, @Body() dto: CheckoutDto) {
    return this.checkoutService.checkout(id, dto?.email);
  }
}
