import { Injectable } from '@nestjs/common';
import { Product } from '../types/product.types.js';

@Injectable()
export class ProductStore {
  private readonly products = new Map<string, Product>();

  findAll(): Product[] {
    return Array.from(this.products.values());
  }

  findById(id: string): Product | undefined {
    return this.products.get(id);
  }

  save(product: Product): Product {
    this.products.set(product.id, product);
    return product;
  }

  delete(id: string): boolean {
    return this.products.delete(id);
  }
}
