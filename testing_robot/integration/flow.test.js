import { jest } from '@jest/globals';
import supertest from 'supertest';
import jwt from 'jsonwebtoken';

// Mock http-proxy-middleware to intercept proxied requests and return request headers
jest.unstable_mockModule('http-proxy-middleware', () => {
  return {
    createProxyMiddleware: jest.fn().mockReturnValue((req, res, next) => {
      res.status(200).json({
        proxied: true,
        userId: req.headers['x-user-id'],
        role: req.headers['x-user-role']
      });
    })
  };
});

// Import app after mocking
const { default: app } = await import('../../api-gateway/index.js');

describe('Gateway Token Integration & Propagation Tests', () => {
  const jwtSecret = process.env.JWT_SECRET || 'secret';

  beforeAll(() => {
    process.env.JWT_SECRET = jwtSecret;
  });

  it('should return 401 Unauthorized if no authorization header is provided', async () => {
    const response = await supertest(app)
      .get('/api/complaints');

    expect(response.status).toBe(401);
    expect(response.body.message).toBe('Unauthorized: No token provided');
  });

  it('should return 403 Forbidden if an invalid token is provided', async () => {
    const response = await supertest(app)
      .get('/api/complaints')
      .set('Authorization', 'Bearer invalidtokenhere');

    expect(response.status).toBe(403);
    expect(response.body.message).toBe('Forbidden: Invalid token');
  });

  it('should verify valid token and propagate user headers to downstream services', async () => {
    const payload = {
      id: 'user_987',
      nama: 'Testing User',
      email: 'tester@example.com',
      role: 'admin'
    };

    const token = jwt.sign(payload, jwtSecret, { expiresIn: '1h' });

    const response = await supertest(app)
      .get('/api/complaints')
      .set('Authorization', `Bearer ${token}`);

    console.log('DEBUG INTEGRATION TEST RESPONSE:', {
      status: response.status,
      body: response.body,
      text: response.text
    });

    expect(response.status).toBe(200);
    expect(response.body.proxied).toBe(true);
    expect(response.body.userId).toBe('user_987');
    expect(response.body.role).toBe('admin');
  });
});
