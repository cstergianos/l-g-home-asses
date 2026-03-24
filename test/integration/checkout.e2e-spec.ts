import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../src/app.module';

describe('Checkout API (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /carts/:id/checkout - should checkout successfully and update stock', async () => {
    // Create product
    const product = await request(app.getHttpServer())
      .post('/products')
      .send({ name: 'Checkout Widget', description: 'Test', price: 1500, stock: 10, category: 'gadgets' });

    // Create cart and add item
    const cart = await request(app.getHttpServer()).post('/carts');
    await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/items`)
      .send({ productId: product.body.id, quantity: 3 });

    // Checkout
    const res = await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/checkout`)
      .expect(201);

    expect(res.body.orderId).toBeDefined();
    expect(res.body.subtotal).toBe(4500);
    expect(res.body.total).toBe(4500);
    expect(res.body.items).toHaveLength(1);

    // Verify stock decremented
    const updatedProduct = await request(app.getHttpServer())
      .get(`/products/${product.body.id}`);
    expect(updatedProduct.body.stock).toBe(7);
  });

  it('POST /carts/:id/checkout - should fail with insufficient stock', async () => {
    const product = await request(app.getHttpServer())
      .post('/products')
      .send({ name: 'Limited Widget', description: 'Test', price: 1000, stock: 2, category: 'gadgets' });

    const cart = await request(app.getHttpServer()).post('/carts');
    await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/items`)
      .send({ productId: product.body.id, quantity: 5 });

    await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/checkout`)
      .expect(400);

    // Stock unchanged
    const updatedProduct = await request(app.getHttpServer())
      .get(`/products/${product.body.id}`);
    expect(updatedProduct.body.stock).toBe(2);
  });

  it('should handle concurrent carts competing for limited stock', async () => {
    const product = await request(app.getHttpServer())
      .post('/products')
      .send({ name: 'Scarce Widget', description: 'Test', price: 1000, stock: 3, category: 'gadgets' });

    const cart1 = await request(app.getHttpServer()).post('/carts');
    const cart2 = await request(app.getHttpServer()).post('/carts');

    await request(app.getHttpServer())
      .post(`/carts/${cart1.body.id}/items`)
      .send({ productId: product.body.id, quantity: 2 });
    await request(app.getHttpServer())
      .post(`/carts/${cart2.body.id}/items`)
      .send({ productId: product.body.id, quantity: 2 });

    // First checkout succeeds
    await request(app.getHttpServer())
      .post(`/carts/${cart1.body.id}/checkout`)
      .expect(201);

    // Second checkout fails
    await request(app.getHttpServer())
      .post(`/carts/${cart2.body.id}/checkout`)
      .expect(400);
  });

  it('should apply discounts during checkout', async () => {
    const product = await request(app.getHttpServer())
      .post('/products')
      .send({ name: 'Discount Widget', description: 'Test', price: 1000, stock: 10, category: 'gadgets' });

    // Create a discount
    await request(app.getHttpServer())
      .post('/discounts')
      .send({
        name: '10% off Discount Widget',
        type: 'percentage',
        active: true,
        priority: 0,
        rule: { type: 'percentage', percentage: 10, productId: product.body.id },
      });

    const cart = await request(app.getHttpServer()).post('/carts');
    await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/items`)
      .send({ productId: product.body.id, quantity: 2 });

    const res = await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/checkout`)
      .expect(201);

    expect(res.body.subtotal).toBe(2000);
    expect(res.body.totalDiscount).toBe(200);
    expect(res.body.total).toBe(1800);
    expect(res.body.discountsApplied).toHaveLength(1);
  });

  it('should reject checkout on empty cart', async () => {
    const cart = await request(app.getHttpServer()).post('/carts');

    await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/checkout`)
      .expect(400);
  });

  it('should reject checkout on already checked-out cart', async () => {
    const product = await request(app.getHttpServer())
      .post('/products')
      .send({ name: 'One-time Widget', description: 'Test', price: 500, stock: 100, category: 'gadgets' });

    const cart = await request(app.getHttpServer()).post('/carts');
    await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/items`)
      .send({ productId: product.body.id, quantity: 1 });

    await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/checkout`)
      .expect(201);

    await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/checkout`)
      .expect(400);
  });

  it('should include email in checkout response when provided', async () => {
    const product = await request(app.getHttpServer())
      .post('/products')
      .send({ name: 'Email Widget', description: 'Test', price: 1000, stock: 10, category: 'gadgets' });

    const cart = await request(app.getHttpServer()).post('/carts');
    await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/items`)
      .send({ productId: product.body.id, quantity: 1 });

    const res = await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/checkout`)
      .send({ email: 'user@legalgeneral.com' })
      .expect(201);

    expect(res.body.email).toBe('user@legalgeneral.com');
  });

  it('should not include email when not provided', async () => {
    const product = await request(app.getHttpServer())
      .post('/products')
      .send({ name: 'No-email Widget', description: 'Test', price: 1000, stock: 10, category: 'gadgets' });

    const cart = await request(app.getHttpServer()).post('/carts');
    await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/items`)
      .send({ productId: product.body.id, quantity: 1 });

    const res = await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/checkout`)
      .expect(201);

    expect(res.body.email).toBeUndefined();
  });
});
