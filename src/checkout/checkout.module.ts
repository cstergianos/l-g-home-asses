import { Module } from '@nestjs/common';
import { CheckoutController } from './checkout.controller.js';
import { CheckoutService } from './checkout.service.js';
import { CartModule } from '../cart/cart.module.js';
import { ProductModule } from '../product/product.module.js';
import { DiscountModule } from '../discount/discount.module.js';

@Module({
  imports: [CartModule, ProductModule, DiscountModule],
  controllers: [CheckoutController],
  providers: [CheckoutService],
})
export class CheckoutModule {}
