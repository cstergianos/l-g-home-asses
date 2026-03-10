import { NotFoundException } from '@nestjs/common';
import { ProductService } from '../../src/product/product.service';
import { ProductStore } from '../../src/product/product.store';

describe('ProductService', () => {
  let service: ProductService;
  let store: ProductStore;

  beforeEach(() => {
    store = new ProductStore();
    service = new ProductService(store);
  });

  describe('create', () => {
    it('should create a product with generated id and timestamps', () => {
      const product = service.create({
        name: 'Widget',
        description: 'A fine widget',
        price: 999,
        stock: 10,
        category: 'gadgets',
      });

      expect(product.id).toBeDefined();
      expect(product.name).toBe('Widget');
      expect(product.price).toBe(999);
      expect(product.stock).toBe(10);
      expect(product.createdAt).toBeInstanceOf(Date);
    });
  });

  describe('findAll', () => {
    it('should return all products', () => {
      service.create({ name: 'A', description: '', price: 100, stock: 5, category: 'x' });
      service.create({ name: 'B', description: '', price: 200, stock: 3, category: 'y' });

      expect(service.findAll()).toHaveLength(2);
    });
  });

  describe('findById', () => {
    it('should return product by id', () => {
      const created = service.create({ name: 'A', description: '', price: 100, stock: 5, category: 'x' });
      expect(service.findById(created.id).name).toBe('A');
    });

    it('should throw NotFoundException for unknown id', () => {
      expect(() => service.findById('nonexistent')).toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update product fields', () => {
      const created = service.create({ name: 'A', description: '', price: 100, stock: 5, category: 'x' });
      const updated = service.update(created.id, { price: 150, stock: 20 });

      expect(updated.price).toBe(150);
      expect(updated.stock).toBe(20);
      expect(updated.name).toBe('A');
      expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(created.updatedAt.getTime());
    });

    it('should throw NotFoundException for unknown id', () => {
      expect(() => service.update('nonexistent', { price: 100 })).toThrow(NotFoundException);
    });
  });
});
