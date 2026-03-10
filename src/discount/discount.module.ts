import { Module } from '@nestjs/common';
import { DiscountController } from './discount.controller.js';
import { DiscountService } from './discount.service.js';
import { DiscountStore } from './discount.store.js';
import { DiscountEngine } from './discount.engine.js';

@Module({
  controllers: [DiscountController],
  providers: [DiscountService, DiscountStore, DiscountEngine],
  exports: [DiscountService, DiscountEngine],
})
export class DiscountModule {}
