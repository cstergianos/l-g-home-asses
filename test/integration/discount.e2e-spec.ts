import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../../src/app.module';

describe('Discount API (e2e)', () => {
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

  it('POST /discounts - should create a discount', async () => {
    const res = await request(app.getHttpServer())
      .post('/discounts')
      .send({
        name: 'Summer Sale',
        type: 'percentage',
        active: true,
        priority: 0,
        rule: { type: 'percentage', percentage: 15, productId: 'p1' },
      })
      .expect(201);

    expect(res.body.id).toBeDefined();
    expect(res.body.name).toBe('Summer Sale');
    expect(res.body.active).toBe(true);
    expect(res.body.priority).toBe(0);
  });

  it('GET /discounts - should list active discounts only', async () => {
    // Create inactive discount
    await request(app.getHttpServer())
      .post('/discounts')
      .send({
        name: 'Expired Deal',
        type: 'flat_amount',
        active: false,
        priority: 0,
        rule: { type: 'flat_amount', amount: 100, minCartTotal: 0 },
      });

    const res = await request(app.getHttpServer())
      .get('/discounts')
      .expect(200);

    // Should only have active discounts
    for (const discount of res.body) {
      expect(discount.active).toBe(true);
    }
  });

  it('GET /discounts/:id - should get discount details', async () => {
    const created = await request(app.getHttpServer())
      .post('/discounts')
      .send({
        name: 'Buy 2 Get 1',
        type: 'buy_x_get_y',
        active: true,
        priority: 0,
        rule: { type: 'buy_x_get_y', productId: 'p1', buyQuantity: 2, freeQuantity: 1 },
      });

    const res = await request(app.getHttpServer())
      .get(`/discounts/${created.body.id}`)
      .expect(200);

    expect(res.body.name).toBe('Buy 2 Get 1');
    expect(res.body.rule.buyQuantity).toBe(2);
  });

  it('PATCH /discounts/:id - should update a discount', async () => {
    const created = await request(app.getHttpServer())
      .post('/discounts')
      .send({
        name: 'Old Deal',
        type: 'percentage',
        active: true,
        priority: 0,
        rule: { type: 'percentage', percentage: 5, productId: 'p1' },
      });

    const res = await request(app.getHttpServer())
      .patch(`/discounts/${created.body.id}`)
      .send({ name: 'New Deal', active: false })
      .expect(200);

    expect(res.body.name).toBe('New Deal');
    expect(res.body.active).toBe(false);
  });

  it('GET /discounts/:id - should return 404 for unknown id', async () => {
    await request(app.getHttpServer())
      .get('/discounts/nonexistent')
      .expect(404);
  });

  it('PUT /discounts/priorities - should bulk-update priorities', async () => {
    const d1 = await request(app.getHttpServer())
      .post('/discounts')
      .send({
        name: 'Priority A',
        type: 'percentage',
        active: true,
        priority: 0,
        rule: { type: 'percentage', percentage: 10, productId: 'p1' },
      });
    const d2 = await request(app.getHttpServer())
      .post('/discounts')
      .send({
        name: 'Priority B',
        type: 'flat_amount',
        active: true,
        priority: 0,
        rule: { type: 'flat_amount', amount: 500, minCartTotal: 0 },
      });

    const res = await request(app.getHttpServer())
      .put('/discounts/priorities')
      .send({
        priorities: [
          { discountId: d1.body.id, priority: 5 },
          { discountId: d2.body.id, priority: 1 },
        ],
      })
      .expect(200);

    expect(res.body).toHaveLength(2);
    expect(res.body[0].priority).toBe(5);
    expect(res.body[1].priority).toBe(1);
  });
});
