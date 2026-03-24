import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Discount, CreateDiscountDto, UpdateDiscountDto, DiscountPriorityItemDto } from '../types/discount.types.js';
import { DiscountStore } from './discount.store.js';

@Injectable()
export class DiscountService {
  constructor(private readonly store: DiscountStore) {}

  findAll(): Discount[] {
    return this.store.findAll();
  }

  findActive(): Discount[] {
    return this.store.findActive();
  }

  findById(id: string): Discount {
    const discount = this.store.findById(id);
    if (!discount) {
      throw new NotFoundException(`Discount ${id} not found`);
    }
    return discount;
  }

  create(dto: CreateDiscountDto): Discount {
    const now = new Date();
    const discount: Discount = {
      id: randomUUID(),
      name: dto.name,
      type: dto.type,
      active: dto.active,
      priority: dto.priority,
      rule: dto.rule,
      createdAt: now,
      updatedAt: now,
    };
    return this.store.save(discount);
  }

  update(id: string, dto: UpdateDiscountDto): Discount {
    const discount = this.findById(id);
    const updated: Discount = {
      ...discount,
      ...dto,
      type: dto.rule ? dto.rule.type : discount.type,
      updatedAt: new Date(),
    };
    return this.store.save(updated);
  }

  updatePriorities(items: DiscountPriorityItemDto[]): Discount[] {
    const now = new Date();
    return items.map((item) => {
      const discount = this.findById(item.discountId);
      const updated: Discount = {
        ...discount,
        priority: item.priority,
        updatedAt: now,
      };
      return this.store.save(updated);
    });
  }
}
