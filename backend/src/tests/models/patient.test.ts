// tests/models/patient.test.ts - Comprehensive Patient model and API tests
import request from 'supertest';
import mongoose from 'mongoose';
import app from '../test-app';
import Patient, { OpType, PrepType, HCProvider } from '../../models/Patient';
import { setupTestDB, teardownTestDB, clearTestDB } from '../test-setup';

describe('Patient Model and API Tests', () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  describe('Patient Model Validation', () => {
    test('should create a valid patient', async () => {
      const patientData = {
        patientId: '123456789',
        firstName: 'ישראל',
        lastName: 'ישראלי',
        HCProvider: HCProvider.MACCABI,
        phone: '0501234567',
        operationType: OpType.COLONO,
        preparationType: PrepType.PIKO
      };

      const patient = new Patient(patientData);
      const savedPatient = await patient.save();

      expect(savedPatient._id).toBeDefined();
      expect(savedPatient.patientId).toBe(patientData.patientId);
      expect(savedPatient.firstName).toBe(patientData.firstName);
      expect(savedPatient.isSetForOp).toBe(false); // default value
      expect(savedPatient.doesntWantSurgery).toBe(false); // default value
    });

    test('should fail validation with invalid Israeli ID', async () => {
      const invalidPatients = [
        { patientId: '12345678' }, // 8 digits
        { patientId: '1234567890' }, // 10 digits  
        { patientId: 'abcd12345' }, // contains letters
        { patientId: '12345-6789' }, // contains dash
      ];

      for (const invalidData of invalidPatients) {
        const patient = new Patient({
          ...invalidData,
          firstName: 'Test',
          lastName: 'Patient',
          HCProvider: HCProvider.MACCABI,
          phone: '0501234567'
        });

        await expect(patient.save()).rejects.toThrow();
      }
    });

    test('should fail validation with invalid phone number', async () => {
      const invalidPhones = [
        '0401234567', // doesn't start with 05
        '05123456', // too short
        '051234567890', // too long
        '05-123-4567', // contains dashes
        'abcd123456', // contains letters
      ];

      for (const phone of invalidPhones) {
        const patient = new Patient({
          patientId: '123456789',
          firstName: 'Test',
          lastName: 'Patient',
          HCProvider: HCProvider.MACCABI,
          phone
        });

        await expect(patient.save()).rejects.toThrow();
      }
    });

    test('should validate enum values', async () => {
      // Valid enum values should work
      const validPatient = new Patient({
        patientId: '123456789',
        firstName: 'Test',
        lastName: 'Patient',
        HCProvider: HCProvider.CLALIT,
        phone: '0501234567',
        operationType: OpType.GASTRO,
        preparationType: PrepType.MEROKEN
      });

      await expect(validPatient.save()).resolves.toBeDefined();

      // Invalid enum values should fail
      const invalidEnumPatient = new Patient({
        patientId: '987654321',
        firstName: 'Test',
        lastName: 'Patient',
        HCProvider: 'invalid_provider' as any,
        phone: '0501234567'
      });

      await expect(invalidEnumPatient.save()).rejects.toThrow();
    });

    test('should require mandatory fields', async () => {
      const requiredFields = ['patientId', 'firstName', 'lastName', 'HCProvider', 'phone'];
      
      for (const field of requiredFields) {
        const patientData: any = {
          patientId: '123456789',
          firstName: 'Test',
          lastName: 'Patient',
          HCProvider: HCProvider.MACCABI,
          phone: '0501234567'
        };
        
        delete patientData[field];
        
        const patient = new Patient(patientData);
        await expect(patient.save()).rejects.toThrow();
      }
    });
  });

  describe('Patient API - CRUD Operations', () => {
    let testPatientId: string;

    const validPatientData = {
      patientId: '123456789',
      firstName: 'דוד',
      lastName: 'כהן',
      HCProvider: HCProvider.MACCABI,
      phone: '0501234567',
      additionalPhone: '0507654321',
      operationType: OpType.COLONO,
      preparationType: PrepType.PIKO,
      additionalInfo: 'חולה סוכרת',
      isSetForOp: false,
      doesntWantSurgery: false
    };

    test('POST /api/patients - Create patient', async () => {
      const response = await request(app)
        .post('/api/patients')
        .send(validPatientData);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('_id');
      expect(response.body.patientId).toBe(validPatientData.patientId);
      expect(response.body.firstName).toBe(validPatientData.firstName);
      expect(response.body.HCProvider).toBe(validPatientData.HCProvider);
      
      testPatientId = response.body._id;
    });

    test('POST /api/patients - Create patient with invalid data', async () => {
      const invalidData = {
        patientId: '12345', // invalid ID
        firstName: '',      // empty name
        lastName: 'Test',
        HCProvider: 'invalid',
        phone: '123'        // invalid phone
      };

      const response = await request(app)
        .post('/api/patients')
        .send(invalidData);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('message');
    });

    test('GET /api/patients - Get all patients', async () => {
      // Create multiple patients
      await request(app).post('/api/patients').send(validPatientData);
      await request(app).post('/api/patients').send({
        ...validPatientData,
        patientId: '987654321',
        firstName: 'רחל'
      });

      const response = await request(app).get('/api/patients');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBeGreaterThanOrEqual(2);
    });

    test('GET /api/patients/:id - Get patient by MongoDB ID', async () => {
      // First create a patient
      const createResponse = await request(app)
        .post('/api/patients')
        .send(validPatientData);
      
      const patientId = createResponse.body._id;

      const response = await request(app).get(`/api/patients/${patientId}`);

      expect(response.status).toBe(200);
      expect(response.body.patient._id).toBe(patientId);
      expect(response.body).toHaveProperty('allVisits');
      expect(Array.isArray(response.body.allVisits)).toBe(true);
    });

    test('GET /api/patients/:id - Get patient by Israeli ID', async () => {
      // Create a patient
      await request(app).post('/api/patients').send(validPatientData);

      const response = await request(app).get(`/api/patients/${validPatientData.patientId}`);

      expect(response.status).toBe(200);
      expect(response.body.patientId).toBe(validPatientData.patientId);
    });

    test('GET /api/patients/:id - Non-existent patient', async () => {
      const nonExistentId = new mongoose.Types.ObjectId();
      const response = await request(app).get(`/api/patients/${nonExistentId}`);

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('message');
    });

    test('PUT /api/patients/:id - Update patient', async () => {
      // Create a patient first
      const createResponse = await request(app)
        .post('/api/patients')
        .send(validPatientData);
      
      const patientId = createResponse.body._id;

      const updateData = {
        firstName: 'שרה',
        additionalInfo: 'מידע מעודכן',
        isSetForOp: true
      };

      const response = await request(app)
        .put(`/api/patients/${patientId}`)
        .send(updateData);

      expect(response.status).toBe(200);
      expect(response.body.firstName).toBe(updateData.firstName);
      expect(response.body.additionalInfo).toBe(updateData.additionalInfo);
      expect(response.body.isSetForOp).toBe(updateData.isSetForOp);
    });

    test('PUT /api/patients/:id - Update with invalid data', async () => {
      // Create a patient first
      const createResponse = await request(app)
        .post('/api/patients')
        .send(validPatientData);
      
      const patientId = createResponse.body._id;

      const invalidUpdateData = {
        patientId: '12345', // invalid format
        phone: '123',       // invalid phone
        HCProvider: 'invalid'
      };

      const response = await request(app)
        .put(`/api/patients/${patientId}`)
        .send(invalidUpdateData);

      expect(response.status).toBe(400);
    });

    test('DELETE /api/patients/:id - Delete patient', async () => {
      // Create a patient first
      const createResponse = await request(app)
        .post('/api/patients')
        .send(validPatientData);
      
      const patientId = createResponse.body._id;

      const response = await request(app).delete(`/api/patients/${patientId}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('message');

      // Verify patient is deleted
      const getResponse = await request(app).get(`/api/patients/${patientId}`);
      expect(getResponse.status).toBe(404);
    });

    test('DELETE /api/patients/:id - Non-existent patient', async () => {
      const nonExistentId = new mongoose.Types.ObjectId();
      const response = await request(app).delete(`/api/patients/${nonExistentId}`);

      expect(response.status).toBe(404);
    });
  });

  describe('Patient Search API', () => {
    beforeEach(async () => {
      // Create test patients for search
      const patients = [
        {
          patientId: '111111111',
          firstName: 'ישראל',
          lastName: 'ישראלי',
          HCProvider: HCProvider.MACCABI,
          phone: '0501111111',
          isSetForOp: false,
          doesntWantSurgery: false
        },
        {
          patientId: '222222222',
          firstName: 'שרה',
          lastName: 'כהן',
          HCProvider: HCProvider.CLALIT,
          phone: '0502222222',
          isSetForOp: true, // Already scheduled
          doesntWantSurgery: false
        },
        {
          patientId: '333333333',
          firstName: 'דוד',
          lastName: 'לוי',
          HCProvider: HCProvider.MEUHEDET,
          phone: '0503333333',
          isSetForOp: false,
          doesntWantSurgery: true // Doesn't want surgery
        },
        {
          patientId: '444444444',
          firstName: 'רחל',
          lastName: 'ישראלי',
          HCProvider: HCProvider.LEUMIT,
          phone: '0504444444',
          isSetForOp: false,
          doesntWantSurgery: false
        }
      ];

      for (const patient of patients) {
        await request(app).post('/api/patients').send(patient);
      }
    });

    test('GET /api/patients/search - Search by patientId', async () => {
      const response = await request(app)
        .get('/api/patients/search')
        .query({ patientId: '111111111' });

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(1);
      expect(response.body[0].patientId).toBe('111111111');
    });

    test('GET /api/patients/search - Search by firstName', async () => {
      const response = await request(app)
        .get('/api/patients/search')
        .query({ firstName: 'ישראל' });

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(1); // Only available patient
      expect(response.body[0].firstName).toBe('ישראל');
    });

    test('GET /api/patients/search - Search by lastName', async () => {
      const response = await request(app)
        .get('/api/patients/search')
        .query({ lastName: 'ישראלי' });

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(2); // Two patients with lastName "ישראלי", but only available ones
    });

    test('GET /api/patients/search - Search by phone', async () => {
      const response = await request(app)
        .get('/api/patients/search')
        .query({ phone: '0501111111' });

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(1);
      expect(response.body[0].phone).toBe('0501111111');
    });

    test('GET /api/patients/search - Partial search', async () => {
      const response = await request(app)
        .get('/api/patients/search')
        .query({ firstName: 'יש' }); // Partial match

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(1);
    });

    test('GET /api/patients/search - No parameters', async () => {
      const response = await request(app)
        .get('/api/patients/search');

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty('message');
    });

    test('GET /api/patients/search - No results', async () => {
      const response = await request(app)
        .get('/api/patients/search')
        .query({ firstName: 'NonExistent' });

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(0);
    });

    test('GET /api/patients/search/id/:id - Search by ID route', async () => {
      const response = await request(app)
        .get('/api/patients/search/id/111111111');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(1);
    });

    test('GET /api/patients/search/firstname/:name - Search by first name route', async () => {
      const response = await request(app)
        .get('/api/patients/search/firstname/ישראל');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(1);
    });

    test('GET /api/patients/search/lastname/:name - Search by last name route', async () => {
      const response = await request(app)
        .get('/api/patients/search/lastname/כהן');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      // Should not return patients who are already scheduled or don't want surgery
      expect(response.body.length).toBe(0);
    });

    test('GET /api/patients/search/phone/:phone - Search by phone route', async () => {
      const response = await request(app)
        .get('/api/patients/search/phone/0504444444');

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(1);
    });
  });

  describe('Patient Multiple Visits', () => {
    test('should handle multiple visits for same patient', async () => {
      const basePatientData = {
        patientId: '555555555',
        firstName: 'מרים',
        lastName: 'דוד',
        HCProvider: HCProvider.MACCABI,
        phone: '0505555555'
      };

      // Create first visit
      const visit1 = await request(app)
        .post('/api/patients')
        .send({
          ...basePatientData,
          visitDate: '2024-01-15',
          operationType: OpType.COLONO
        });

      // Create second visit
      const visit2 = await request(app)
        .post('/api/patients')
        .send({
          ...basePatientData,
          visitDate: '2024-02-15',
          operationType: OpType.GASTRO
        });

      expect(visit1.status).toBe(201);
      expect(visit2.status).toBe(201);

      // Search should return only the most recent available visit
      const searchResponse = await request(app)
        .get('/api/patients/search')
        .query({ patientId: '555555555' });

      expect(searchResponse.status).toBe(200);
      expect(searchResponse.body.length).toBe(1);
      expect(new Date(searchResponse.body[0].visitDate).getTime())
        .toBeGreaterThan(new Date(visit1.body.visitDate).getTime());
    });

    test('should get all visits when requesting specific patient', async () => {
      const basePatientData = {
        patientId: '666666666',
        firstName: 'אברהם',
        lastName: 'גולדברג',
        HCProvider: HCProvider.CLALIT,
        phone: '0506666666'
      };

      // Create multiple visits
      await request(app).post('/api/patients').send({
        ...basePatientData,
        visitDate: '2024-01-10',
        operationType: OpType.SIGMO
      });

      const latestVisit = await request(app).post('/api/patients').send({
        ...basePatientData,
        visitDate: '2024-03-10',
        operationType: OpType.DOUBLE
      });

      // Get patient by ID should return all visits
      const response = await request(app)
        .get(`/api/patients/${latestVisit.body._id}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('patient');
      expect(response.body).toHaveProperty('allVisits');
      expect(Array.isArray(response.body.allVisits)).toBe(true);
      expect(response.body.allVisits.length).toBe(2);
    });
  });
});
