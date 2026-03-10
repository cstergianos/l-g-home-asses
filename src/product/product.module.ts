import { Module } from '@nestjs/common';
import { ProductController } from './product.controller.js';
import { ProductService } from './product.service.js';
import { ProductStore } from './product.store.js';

@Module({
  controllers: [ProductController],
  providers: [ProductService, ProductStore],
  exports: [ProductService, ProductStore],
})
export class ProductModule {}
