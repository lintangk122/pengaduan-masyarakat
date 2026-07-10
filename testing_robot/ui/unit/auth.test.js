import { jest } from '@jest/globals';
import supertest from 'supertest';

// Setup Mock User Model
const mockFindOne = jest.fn();
const mockSave = jest.fn();

class MockUser {
  constructor(data) {
    Object.assign(this, data);
  }
  static findOne = mockFindOne;
  save = mockSave;
}

// Mock mongoose before importing app
jest.unstable_mockModule('mongoose', () => {
  return {
    default: {
      connect: jest.fn().mockResolvedValue(null),
      Schema: class {},
      model: jest.fn().mockReturnValue(MockUser)
    }
  };
});

// Import app and bcrypt to verify password
const { default: app } = await import('../../auth-service/index.js');
const { default: bcrypt } = await import('bcryptjs');

describe('Auth Service Unit Tests', () => {
  beforeAll(() => {
    process.env.JWT_SECRET = 'secret';
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user successfully', async () => {
      // Mock: user does not exist
      mockFindOne.mockResolvedValue(null);
      mockSave.mockResolvedValue({
        nama: 'Asep',
        email: 'asep@example.com',
        role: 'masyarakat'
      });

      const response = await supertest(app)
        .post('/api/auth/register')
        .send({
          nama: 'Asep',
          email: 'asep@example.com',
          password: 'password123',
          role: 'masyarakat'
        });

      expect(response.status).toBe(201);
      expect(response.body.message).toBe('User berhasil didaftarkan');
      expect(mockFindOne).toHaveBeenCalledWith({ email: 'asep@example.com' });
    });

    it('should return 400 if email is already registered', async () => {
      // Mock: user already exists
      mockFindOne.mockResolvedValue({ email: 'asep@example.com' });

      const response = await supertest(app)
        .post('/api/auth/register')
        .send({
          nama: 'Asep',
          email: 'asep@example.com',
          password: 'password123'
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Email sudah terdaftar');
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login successfully with correct credentials', async () => {
      const hashedPassword = await bcrypt.hash('password123', 10);
      
      // Mock: user found
      mockFindOne.mockResolvedValue({
        _id: 'user_123',
        nama: 'Asep',
        email: 'asep@example.com',
        password: hashedPassword,
        role: 'masyarakat'
      });

      const response = await supertest(app)
        .post('/api/auth/login')
        .send({
          email: 'asep@example.com',
          password: 'password123'
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Login berhasil');
      expect(response.body.token).toBeDefined();
      expect(response.body.user).toEqual({
        id: 'user_123',
        nama: 'Asep',
        email: 'asep@example.com',
        role: 'masyarakat'
      });
    });

    it('should return 400 if user is not found', async () => {
      // Mock: user not found
      mockFindOne.mockResolvedValue(null);

      const response = await supertest(app)
        .post('/api/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'password123'
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Kredensial tidak valid');
    });

    it('should return 400 if password does not match', async () => {
      const hashedPassword = await bcrypt.hash('password123', 10);
      
      // Mock: user found
      mockFindOne.mockResolvedValue({
        email: 'asep@example.com',
        password: hashedPassword
      });

      const response = await supertest(app)
        .post('/api/auth/login')
        .send({
          email: 'asep@example.com',
          password: 'wrongpassword'
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Kredensial tidak valid');
    });
  });
});
