// tests/models/doctor.test.ts - Comprehensive Doctor model and API tests
import request from "supertest";
import mongoose from "mongoose";
import app from "../test-app";
import Doctor from "../../models/Doctors";
import { setupTestDB, teardownTestDB, clearTestDB } from "../test-setup";

describe("Doctor Model and API Tests", () => {
  beforeAll(async () => {
    await setupTestDB();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
  });

  describe("Doctor Model Validation", () => {
    test("should create a valid doctor", async () => {
      const doctorData = {
        doctorId: "123456789",
        firstName: "ד״ר משה",
        lastName: "כהן",
      };

      const doctor = new Doctor(doctorData);
      const savedDoctor = await doctor.save();

      expect(savedDoctor._id).toBeDefined();
      expect(savedDoctor.doctorId).toBe(doctorData.doctorId);
      expect(savedDoctor.firstName).toBe(doctorData.firstName);
      expect(savedDoctor.lastName).toBe(doctorData.lastName);
      expect(savedDoctor.createdAt).toBeDefined();
      expect(savedDoctor.updatedAt).toBeDefined();
    });

    test("should fail validation with invalid Israeli ID", async () => {
      const invalidDoctors = [
        { doctorId: "12345678" }, // 8 digits
        { doctorId: "1234567890" }, // 10 digits
        { doctorId: "abcd12345" }, // contains letters
        { doctorId: "12345-6789" }, // contains dash
        { doctorId: "" }, // empty
        { doctorId: "   12345678   " }, // should be trimmed to 8 digits, which is invalid
      ];

      for (const invalidData of invalidDoctors) {
        const doctor = new Doctor({
          ...invalidData,
          firstName: "Test",
          lastName: "Doctor",
        });

        await expect(doctor.save()).rejects.toThrow();
      }
    });

    test("should require mandatory fields", async () => {
      const requiredFields = ["doctorId", "firstName", "lastName"];

      for (const field of requiredFields) {
        const doctorData: any = {
          doctorId: "123456789",
          firstName: "Test",
          lastName: "Doctor",
        };

        delete doctorData[field];

        const doctor = new Doctor(doctorData);
        await expect(doctor.save()).rejects.toThrow();
      }
    });

    test("should enforce unique doctorId", async () => {
      const doctorData = {
        doctorId: "123456789",
        firstName: "ראשון",
        lastName: "רופא",
      };

      // Create first doctor
      const doctor1 = new Doctor(doctorData);
      await doctor1.save();

      // Try to create second doctor with same doctorId
      const doctor2 = new Doctor({
        ...doctorData,
        firstName: "שני",
        lastName: "רופא",
      });

      await expect(doctor2.save()).rejects.toThrow();
    });

    test("should trim whitespace from fields", async () => {
      const doctorData = {
        doctorId: "  123456789  ",
        firstName: "  משה  ",
        lastName: "  כהן  ",
      };

      const doctor = new Doctor(doctorData);
      const savedDoctor = await doctor.save();

      expect(savedDoctor.doctorId).toBe("123456789");
      expect(savedDoctor.firstName).toBe("משה");
      expect(savedDoctor.lastName).toBe("כהן");
    });
  });

  describe("Doctor API - CRUD Operations", () => {
    let testDoctorId: string;

    const validDoctorData = {
      doctorId: "123456789",
      firstName: "ד״ר יוסף",
      lastName: "לוי",
    };

    test("POST /api/doctors - Create doctor", async () => {
      const response = await request(app)
        .post("/api/doctors")
        .send(validDoctorData);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty("_id");
      expect(response.body.doctorId).toBe(validDoctorData.doctorId);
      expect(response.body.firstName).toBe(validDoctorData.firstName);
      expect(response.body.lastName).toBe(validDoctorData.lastName);

      testDoctorId = response.body._id;
    });

    test("POST /api/doctors - Create doctor with missing fields", async () => {
      const missingFieldsTests = [
        { firstName: "Test", lastName: "Doctor" }, // missing doctorId
        { doctorId: "123456789", lastName: "Doctor" }, // missing firstName
        { doctorId: "123456789", firstName: "Test" }, // missing lastName
        {}, // missing all fields
      ];

      for (const invalidData of missingFieldsTests) {
        const response = await request(app)
          .post("/api/doctors")
          .send(invalidData);

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty("message");
        expect(response.body).toHaveProperty("details");
      }
    });

    test("POST /api/doctors - Create doctor with invalid data", async () => {
      const invalidData = {
        doctorId: "12345", // invalid format
        firstName: "", // empty name
        lastName: "Test",
      };

      const response = await request(app)
        .post("/api/doctors")
        .send(invalidData);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty("message");
    });

    test("POST /api/doctors - Duplicate doctor creation", async () => {
      // Create first doctor
      await request(app).post("/api/doctors").send(validDoctorData);

      // Try to create duplicate
      const response = await request(app)
        .post("/api/doctors")
        .send(validDoctorData);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty("message");
    });

    test("GET /api/doctors - Get all doctors", async () => {
      // Create multiple doctors
      const doctors = [
        { doctorId: "111111111", firstName: "רופא", lastName: "ראשון" },
        { doctorId: "222222222", firstName: "רופא", lastName: "שני" },
        { doctorId: "333333333", firstName: "רופא", lastName: "שלישי" },
      ];

      for (const doctor of doctors) {
        await request(app).post("/api/doctors").send(doctor);
      }

      const response = await request(app).get("/api/doctors");

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(3);

      // Should be sorted by lastName, then firstName
      expect(response.body[0].lastName).toBe("ראשון");
      expect(response.body[1].lastName).toBe("שלישי");
      expect(response.body[2].lastName).toBe("שני");
    });

    test("GET /api/doctors/teudat-zehut/:id - Get doctor by Israeli ID", async () => {
      // Create a doctor first
      await request(app).post("/api/doctors").send(validDoctorData);

      const response = await request(app).get(
        `/api/doctors/teudat-zehut/${validDoctorData.doctorId}`
      );

      expect(response.status).toBe(200);
      expect(response.body.doctorId).toBe(validDoctorData.doctorId);
      expect(response.body.firstName).toBe(validDoctorData.firstName);
      expect(response.body.lastName).toBe(validDoctorData.lastName);
    });

    test("GET /api/doctors/teudat-zehut/:id - Non-existent doctor", async () => {
      const response = await request(app).get(
        "/api/doctors/teudat-zehut/999999999"
      );

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty("message");
    });

    test("PUT /api/doctors/:id - Update doctor", async () => {
      // Create a doctor first
      const createResponse = await request(app)
        .post("/api/doctors")
        .send(validDoctorData);

      const doctorId = createResponse.body._id;

      const updateData = {
        firstName: "ד״ר אברהם",
        lastName: "שמואל",
      };

      const response = await request(app)
        .put(`/api/doctors/${doctorId}`)
        .send(updateData);

      expect(response.status).toBe(200);
      expect(response.body.firstName).toBe(updateData.firstName);
      expect(response.body.lastName).toBe(updateData.lastName);
      expect(response.body.doctorId).toBe(validDoctorData.doctorId); // Should remain unchanged
    });

    test("PUT /api/doctors/:id - Update with invalid data", async () => {
      // Create a doctor first
      const createResponse = await request(app)
        .post("/api/doctors")
        .send(validDoctorData);

      const doctorId = createResponse.body._id;

      const invalidUpdateData = {
        doctorId: "12345", // invalid format
        firstName: "", // empty name
      };

      const response = await request(app)
        .put(`/api/doctors/${doctorId}`)
        .send(invalidUpdateData);

      expect(response.status).toBe(400);
    });

    test("PUT /api/doctors/:id - Update non-existent doctor", async () => {
      const nonExistentId = new mongoose.Types.ObjectId();
      const response = await request(app)
        .put(`/api/doctors/${nonExistentId}`)
        .send({ firstName: "Test" });

      expect(response.status).toBe(404);
    });

    test("DELETE /api/doctors/:id - Delete doctor", async () => {
      // Create a doctor first
      const createResponse = await request(app)
        .post("/api/doctors")
        .send(validDoctorData);

      const doctorId = createResponse.body._id;

      const response = await request(app).delete(`/api/doctors/${doctorId}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty("message");

      // Verify doctor is deleted
      const getResponse = await request(app).get(
        `/api/doctors/teudat-zehut/${validDoctorData.doctorId}`
      );
      expect(getResponse.status).toBe(404);
    });

    test("DELETE /api/doctors/:id - Non-existent doctor", async () => {
      const nonExistentId = new mongoose.Types.ObjectId();
      const response = await request(app).delete(
        `/api/doctors/${nonExistentId}`
      );

      expect(response.status).toBe(404);
    });
  });

  describe("Doctor API - Edge Cases", () => {
    test("should handle Hebrew characters correctly", async () => {
      const hebrewDoctorData = {
        doctorId: "123456789",
        firstName: "ד״ר חיים צבי",
        lastName: "בן־דוד",
      };

      const response = await request(app)
        .post("/api/doctors")
        .send(hebrewDoctorData);

      expect(response.status).toBe(201);
      expect(response.body.firstName).toBe(hebrewDoctorData.firstName);
      expect(response.body.lastName).toBe(hebrewDoctorData.lastName);
    });

    test("should handle special characters in names", async () => {
      const specialCharDoctorData = {
        doctorId: "123456789",
        firstName: "ד״ר",
        lastName: "O'Connor-Smith",
      };

      const response = await request(app)
        .post("/api/doctors")
        .send(specialCharDoctorData);

      expect(response.status).toBe(201);
      expect(response.body.firstName).toBe(specialCharDoctorData.firstName);
      expect(response.body.lastName).toBe(specialCharDoctorData.lastName);
    });

    test("should handle very long names", async () => {
      const longName = "א".repeat(100); // 100 Hebrew characters

      const longNameDoctorData = {
        doctorId: "123456789",
        firstName: longName,
        lastName: longName,
      };

      const response = await request(app)
        .post("/api/doctors")
        .send(longNameDoctorData);

      expect(response.status).toBe(201);
      expect(response.body.firstName).toBe(longName);
      expect(response.body.lastName).toBe(longName);
    });

    test("should handle concurrent creation attempts", async () => {
      const doctorData = {
        doctorId: "123456789",
        firstName: "concurrent",
        lastName: "test",
      };

      // Try to create the same doctor concurrently
      const promises = [
        request(app).post("/api/doctors").send(doctorData),
        request(app).post("/api/doctors").send(doctorData),
        request(app).post("/api/doctors").send(doctorData),
      ];

      const responses = await Promise.all(promises);

      // Only one should succeed
      const successfulResponses = responses.filter((r) => r.status === 201);
      const failedResponses = responses.filter((r) => r.status === 400);

      expect(successfulResponses.length).toBe(1);
      expect(failedResponses.length).toBe(2);
    });
  });

  describe("Doctor API - Performance and Limits", () => {
    test("should handle bulk doctor creation", async () => {
      const doctors = [];
      for (let i = 0; i < 50; i++) {
        doctors.push({
          doctorId: String(100000000 + i),
          firstName: `רופא${i}`,
          lastName: `משפחה${i}`,
        });
      }

      const promises = doctors.map((doctor) =>
        request(app).post("/api/doctors").send(doctor)
      );

      const responses = await Promise.all(promises);

      // All should succeed
      responses.forEach((response) => {
        expect(response.status).toBe(201);
      });

      // Verify all doctors were created
      const getAllResponse = await request(app).get("/api/doctors");
      expect(getAllResponse.status).toBe(200);
      expect(getAllResponse.body.length).toBe(50);
    });

    test("should maintain data integrity under load", async () => {
      const baseDoctor = {
        doctorId: "123456789",
        firstName: "טסט",
        lastName: "רופא",
      };

      // Create doctor
      const createResponse = await request(app)
        .post("/api/doctors")
        .send(baseDoctor);

      const doctorId = createResponse.body._id;

      // Perform multiple concurrent updates
      const updatePromises = [];
      for (let i = 0; i < 10; i++) {
        updatePromises.push(
          request(app)
            .put(`/api/doctors/${doctorId}`)
            .send({ firstName: `עדכון${i}` })
        );
      }

      const updateResponses = await Promise.all(updatePromises);

      // All updates should succeed
      updateResponses.forEach((response) => {
        expect(response.status).toBe(200);
      });

      // Verify final state
      const finalResponse = await request(app).get(
        `/api/doctors/teudat-zehut/${baseDoctor.doctorId}`
      );

      expect(finalResponse.status).toBe(200);
      expect(finalResponse.body.doctorId).toBe(baseDoctor.doctorId);
    });
  });
});
