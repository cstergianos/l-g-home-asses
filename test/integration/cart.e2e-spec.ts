import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../src/app.module';

describe('Cart API (e2e)', () => {
  let app: INestApplication;
  let productId: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    // Create a product for cart tests
    const res = await request(app.getHttpServer())
      .post('/products')
      .send({ name: 'Widget', description: 'Test', price: 1000, stock: 20, category: 'gadgets' });
    productId = res.body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /carts - should create a cart', async () => {
    const res = await request(app.getHttpServer())
      .post('/carts')
      .expect(201);

    expect(res.body.id).toBeDefined();
    expect(res.body.status).toBe('active');
    expect(res.body.items).toEqual([]);
  });

  it('POST /carts/:id/items - should add item to cart', async () => {
    const cart = await request(app.getHttpServer()).post('/carts').expect(201);

    const res = await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/items`)
      .send({ productId, quantity: 3 })
      .expect(201);

    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].quantity).toBe(3);
  });

  it('GET /carts/:id - should return cart with calculated totals', async () => {
    const cart = await request(app.getHttpServer()).post('/carts').expect(201);
    await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/items`)
      .send({ productId, quantity: 2 });

    const res = await request(app.getHttpServer())
      .get(`/carts/${cart.body.id}`)
      .expect(200);

    expect(res.body.subtotal).toBe(2000);
    expect(res.body.items[0].productName).toBe('Widget');
    expect(res.body.items[0].lineTotal).toBe(2000);
  });

  it('PATCH /carts/:id/items/:itemId - should update item quantity', async () => {
    const cart = await request(app.getHttpServer()).post('/carts').expect(201);
    const added = await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/items`)
      .send({ productId, quantity: 1 });
    const itemId = added.body.items[0].id;

    const res = await request(app.getHttpServer())
      .patch(`/carts/${cart.body.id}/items/${itemId}`)
      .send({ quantity: 5 })
      .expect(200);

    expect(res.body.items[0].quantity).toBe(5);
  });

  it('DELETE /carts/:id/items/:itemId - should remove item', async () => {
    const cart = await request(app.getHttpServer()).post('/carts').expect(201);
    const added = await request(app.getHttpServer())
      .post(`/carts/${cart.body.id}/items`)
      .send({ productId, quantity: 1 });
    const itemId = added.body.items[0].id;

    await request(app.getHttpServer())
      .delete(`/carts/${cart.body.id}/items/${itemId}`)
      .expect(204);

    const res = await request(app.getHttpServer())
      .get(`/carts/${cart.body.id}`)
      .expect(200);

    expect(res.body.items).toHaveLength(0);
  });
});
