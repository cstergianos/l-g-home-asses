import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../src/app.module';

describe('Product API (e2e)', () => {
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

  it('POST /products - should create a product', async () => {
    const res = await request(app.getHttpServer())
      .post('/products')
      .send({
        name: 'Widget',
        description: 'A test widget',
        price: 999,
        stock: 50,
        category: 'gadgets',
      })
      .expect(201);

    expect(res.body.id).toBeDefined();
    expect(res.body.name).toBe('Widget');
    expect(res.body.price).toBe(999);
    expect(res.body.stock).toBe(50);
  });

  it('GET /products - should list products', async () => {
    const res = await request(app.getHttpServer())
      .get('/products')
      .expect(200);

    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThan(0);
  });

  it('GET /products/:id - should get product details', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/products')
      .send({ name: 'Gizmo', description: 'Test', price: 500, stock: 10, category: 'tech' })
      .expect(201);

    const res = await request(app.getHttpServer())
      .get(`/products/${createRes.body.id}`)
      .expect(200);

    expect(res.body.name).toBe('Gizmo');
    expect(res.body.stock).toBe(10);
  });

  it('GET /products/:id - should return 404 for unknown id', async () => {
    await request(app.getHttpServer())
      .get('/products/nonexistent')
      .expect(404);
  });

  it('PATCH /products/:id - should update a product', async () => {
    const createRes = await request(app.getHttpServer())
      .post('/products')
      .send({ name: 'Doohickey', description: 'Test', price: 100, stock: 5, category: 'misc' })
      .expect(201);

    const res = await request(app.getHttpServer())
      .patch(`/products/${createRes.body.id}`)
      .send({ price: 200, stock: 20 })
      .expect(200);

    expect(res.body.price).toBe(200);
    expect(res.body.stock).toBe(20);
    expect(res.body.name).toBe('Doohickey');
  });
});
