import { jest } from '@jest/globals';
import supertest from 'supertest';

// Setup Mock Complaint Model
const mockFind = jest.fn();
const mockFindByIdAndUpdate = jest.fn();
const mockFindByIdAndDelete = jest.fn();
const mockSave = jest.fn();

class MockComplaint {
  constructor(data) {
    Object.assign(this, data);
    this._id = 'mocked_complaint_id';
  }
  static find = mockFind;
  static findByIdAndUpdate = mockFindByIdAndUpdate;
  static findByIdAndDelete = mockFindByIdAndDelete;
  save = mockSave;
}

// Mock Mongoose before importing app
jest.unstable_mockModule('mongoose', () => {
  return {
    default: {
      connect: jest.fn().mockResolvedValue(null),
      Schema: class {},
      model: jest.fn().mockReturnValue(MockComplaint)
    }
  };
});

// Mock ActiveMQ config relative to the test file path so it resolves on disk
jest.unstable_mockModule('../../complaint-service/config/activemq.js', () => {
  return {
    default: {
      publish: jest.fn().mockResolvedValue(true)
    }
  };
});

// Import the app after mocking
const { default: app } = await import('../../complaint-service/index.js');

describe('Complaint Service Unit Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/complaints', () => {
    it('should create a new complaint successfully', async () => {
      mockSave.mockResolvedValue({
        _id: 'mocked_complaint_id',
        title: 'Banjir Jalan Raya',
        description: 'Banjir setinggi 50cm',
        photo: 'base64data',
        location: { latitude: -6.2, longitude: 106.8 },
        userId: 'user_123'
      });

      const response = await supertest(app)
        .post('/api/complaints')
        .set('x-user-id', 'user_123')
        .send({
          title: 'Banjir Jalan Raya',
          description: 'Banjir setinggi 50cm',
          photo: 'base64data',
          latitude: -6.2,
          longitude: 106.8
        });

      expect(response.status).toBe(201);
      expect(response.body.message).toBe('Pengaduan berhasil dibuat');
      expect(response.body.data).toBeDefined();
    });

    it('should return 401 if x-user-id is missing', async () => {
      const response = await supertest(app)
        .post('/api/complaints')
        .send({
          title: 'Banjir Jalan Raya',
          description: 'Banjir setinggi 50cm',
          latitude: -6.2,
          longitude: 106.8
        });

      expect(response.status).toBe(401);
      expect(response.body.message).toContain('Unauthorized');
    });

    it('should return 400 if required data is missing', async () => {
      const response = await supertest(app)
        .post('/api/complaints')
        .set('x-user-id', 'user_123')
        .send({
          title: 'Banjir Jalan Raya'
          // description, latitude, longitude missing
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Data pengaduan tidak lengkap');
    });
  });

  describe('GET /api/complaints', () => {
    it('should retrieve all complaints', async () => {
      const mockList = [
        { title: 'Laporan 1', description: 'Desc 1', location: { latitude: 0, longitude: 0 } },
        { title: 'Laporan 2', description: 'Desc 2', location: { latitude: 0, longitude: 0 } }
      ];

      // Mock chainable find().sort()
      mockFind.mockReturnValue({
        sort: jest.fn().mockResolvedValue(mockList)
      });

      const response = await supertest(app)
        .get('/api/complaints');

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual(mockList);
    });
  });

  describe('PUT /api/complaints/:id/reply', () => {
    it('should allow admin to reply to a complaint', async () => {
      mockFindByIdAndUpdate.mockResolvedValue({
        _id: 'complaint_id',
        title: 'Banjir',
        adminReply: 'Akan segera ditangani',
        status: 'diterima'
      });

      const response = await supertest(app)
        .put('/api/complaints/complaint_id/reply')
        .set('x-user-role', 'admin')
        .send({ reply: 'Akan segera ditangani' });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Berhasil membalas pengaduan');
      expect(response.body.data.adminReply).toBe('Akan segera ditangani');
    });

    it('should deny non-admin roles', async () => {
      const response = await supertest(app)
        .put('/api/complaints/complaint_id/reply')
        .set('x-user-role', 'masyarakat')
        .send({ reply: 'Akan segera ditangani' });

      expect(response.status).toBe(403);
      expect(response.body.message).toBe('Hanya admin yang dapat membalas laporan');
    });
  });

  describe('DELETE /api/complaints/:id', () => {
    it('should allow admin to delete a complaint', async () => {
      mockFindByIdAndDelete.mockResolvedValue({
        _id: 'complaint_id',
        title: 'Banjir'
      });

      const response = await supertest(app)
        .delete('/api/complaints/complaint_id')
        .set('x-user-role', 'admin');

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Berhasil menghapus pengaduan');
      expect(response.body.data.id).toBe('complaint_id');
    });

    it('should deny non-admin role from deleting a complaint', async () => {
      const response = await supertest(app)
        .delete('/api/complaints/complaint_id')
        .set('x-user-role', 'masyarakat');

      expect(response.status).toBe(403);
      expect(response.body.message).toBe('Hanya admin yang dapat menghapus pengaduan');
    });

    it('should return 404 if complaint does not exist during deletion', async () => {
      mockFindByIdAndDelete.mockResolvedValue(null);

      const response = await supertest(app)
        .delete('/api/complaints/nonexistent_id')
        .set('x-user-role', 'admin');

      expect(response.status).toBe(404);
      expect(response.body.message).toBe('Pengaduan tidak ditemukan');
    });
  });
});
