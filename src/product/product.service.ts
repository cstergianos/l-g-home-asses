import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Product, CreateProductDto, UpdateProductDto } from '../types/product.types.js';
import { ProductStore } from './product.store.js';

@Injectable()
export class ProductService {
  constructor(private readonly store: ProductStore) {}

  findAll(): Product[] {
    return this.store.findAll();
  }

  findById(id: string): Product {
    const product = this.store.findById(id);
    if (!product) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    return product;
  }

  create(dto: CreateProductDto): Product {
    const now = new Date();
    const product: Product = {
      id: randomUUID(),
      name: dto.name,
      description: dto.description,
      price: dto.price,
      stock: dto.stock,
      category: dto.category,
      createdAt: now,
      updatedAt: now,
    };
    return this.store.save(product);
  }

  update(id: string, dto: UpdateProductDto): Product {
    const product = this.findById(id);
    const updated: Product = {
      ...product,
      ...dto,
      updatedAt: new Date(),
    };
    return this.store.save(updated);
  }
}
