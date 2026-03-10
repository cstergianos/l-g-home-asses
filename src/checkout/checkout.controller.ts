import { Controller, Post, Param } from '@nestjs/common';
import { CheckoutService } from './checkout.service.js';

@Controller('carts')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post(':id/checkout')
  checkout(@Param('id') id: string) {
    return this.checkoutService.checkout(id);
  }
}
