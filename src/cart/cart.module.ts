import { Module } from '@nestjs/common';
import { CartController } from './cart.controller.js';
import { CartService } from './cart.service.js';
import { CartStore } from './cart.store.js';
import { ProductModule } from '../product/product.module.js';

@Module({
  imports: [ProductModule],
  controllers: [CartController],
  providers: [CartService, CartStore],
  exports: [CartService, CartStore],
})
export class CartModule {}
