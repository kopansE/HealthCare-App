// tests/models/operationday.test.ts - Comprehensive OperationDay model and API tests
import request from "supertest";
import mongoose from "mongoose";
import app from "../test-app";
import OperationDay, { Location } from "../../models/OperationDay";
import Doctor from "../../models/Doctors";
import Schedule from "../../models/Schedule";
import Patient, { OpType } from "../../models/Patient";
import { clearTestDB } from "../test-setup";

describe("OperationDay Model and API Tests", () => {
  let testDoctorId: string;
  let testDoctor2Id: string;

  beforeEach(async () => {
    await clearTestDB();

    // Create test doctors for operation days
    const doctor1 = await request(app).post("/api/doctors").send({
      doctorId: "123456789",
      firstName: "ד״ר יוסף",
      lastName: "כהן",
    });
    testDoctorId = doctor1.body._id;

    const doctor2 = await request(app).post("/api/doctors").send({
      doctorId: "987654321",
      firstName: "ד״ר שרה",
      lastName: "לוי",
    });
    testDoctor2Id = doctor2.body._id;
  });

  describe("OperationDay Model Validation", () => {
    test("should create a valid operation day", async () => {
      const operationDayData = {
        date: new Date("2024-12-25"),
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      };

      const operationDay = new OperationDay(operationDayData);
      const savedOperationDay = await operationDay.save();

      expect(savedOperationDay._id).toBeDefined();
      expect(savedOperationDay.location).toBe(operationDayData.location);
      expect(savedOperationDay.startHour).toBe(operationDayData.startHour);
      expect(savedOperationDay.endHour).toBe(operationDayData.endHour);
      expect(savedOperationDay.isLocked).toBe(false); // default value
    });

    test("should fail validation with invalid time format", async () => {
      const invalidTimes = [
        "25:00", // invalid hour
        "09:60", // invalid minute
        "9:00", // missing leading zero
        "09:0", // missing trailing zero
        "abc", // non-numeric
        "09-00", // wrong separator
        "", // empty string
      ];

      for (const time of invalidTimes) {
        const operationDay = new OperationDay({
          date: new Date("2024-12-25"),
          location: Location.ASOTA_HOLON,
          startHour: time,
          endHour: "17:00",
          doctorId: testDoctorId,
        });

        await expect(operationDay.save()).rejects.toThrow();
      }
    });

    test("should require mandatory fields", async () => {
      const requiredFields = [
        "date",
        "location",
        "startHour",
        "endHour",
        "doctorId",
      ];

      for (const field of requiredFields) {
        const operationDayData: any = {
          date: new Date("2024-12-25"),
          location: Location.ASOTA_HOLON,
          startHour: "09:00",
          endHour: "17:00",
          doctorId: testDoctorId,
        };

        delete operationDayData[field];

        const operationDay = new OperationDay(operationDayData);
        await expect(operationDay.save()).rejects.toThrow();
      }
    });

    test("should validate location enum", async () => {
      // Valid location should work
      const validOperationDay = new OperationDay({
        date: new Date("2024-12-25"),
        location: Location.BEST_MEDICAL,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      await expect(validOperationDay.save()).resolves.toBeDefined();

      // Invalid location should fail
      const invalidOperationDay = new OperationDay({
        date: new Date("2024-12-25"),
        location: "invalid_location" as any,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      await expect(invalidOperationDay.save()).rejects.toThrow();
    });

    test("should validate doctor reference", async () => {
      const invalidDoctorId = new mongoose.Types.ObjectId();

      const operationDay = new OperationDay({
        date: new Date("2024-12-25"),
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: invalidDoctorId,
      });

      // Should save but doctor reference will be invalid
      const savedOperationDay = await operationDay.save();
      expect(savedOperationDay).toBeDefined();
    });
  });

  describe("OperationDay API - CRUD Operations", () => {
    test("POST /api/operationday - Create operation day", async () => {
      const operationDayData = {
        date: "2024-12-25",
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      };

      const response = await request(app)
        .post("/api/operationday")
        .send(operationDayData);

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty("_id");
      expect(response.body.location).toBe(operationDayData.location);
      expect(response.body.startHour).toBe(operationDayData.startHour);
      expect(response.body.endHour).toBe(operationDayData.endHour);
      expect(response.body).toHaveProperty("doctorId");
    });

    test("POST /api/operationday - Create with missing fields", async () => {
      const missingFieldsTests = [
        {
          location: Location.ASOTA_HOLON,
          startHour: "09:00",
          endHour: "17:00",
          doctorId: testDoctorId,
        }, // missing date
        {
          date: "2024-12-25",
          startHour: "09:00",
          endHour: "17:00",
          doctorId: testDoctorId,
        }, // missing location
        {
          date: "2024-12-25",
          location: Location.ASOTA_HOLON,
          endHour: "17:00",
          doctorId: testDoctorId,
        }, // missing startHour
        {
          date: "2024-12-25",
          location: Location.ASOTA_HOLON,
          startHour: "09:00",
          doctorId: testDoctorId,
        }, // missing endHour
        {
          date: "2024-12-25",
          location: Location.ASOTA_HOLON,
          startHour: "09:00",
          endHour: "17:00",
        }, // missing doctorId
      ];

      for (const invalidData of missingFieldsTests) {
        const response = await request(app)
          .post("/api/operationday")
          .send(invalidData);

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty("message");
        expect(response.body).toHaveProperty("details");
      }
    });

    test("POST /api/operationday - Duplicate operation day", async () => {
      const operationDayData = {
        date: "2024-12-25",
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      };

      // Create first operation day
      await request(app).post("/api/operationday").send(operationDayData);

      // Try to create duplicate
      const response = await request(app)
        .post("/api/operationday")
        .send(operationDayData);

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty("message");
    });

    test("GET /api/operationday - Get all operation days", async () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const dayAfter = new Date();
      dayAfter.setDate(dayAfter.getDate() + 2);

      // Create multiple operation days
      const operationDays = [
        {
          date: tomorrow.toISOString(),
          location: Location.ASOTA_HOLON,
          startHour: "09:00",
          endHour: "17:00",
          doctorId: testDoctorId,
        },
        {
          date: dayAfter.toISOString(),
          location: Location.BEST_MEDICAL,
          startHour: "10:00",
          endHour: "18:00",
          doctorId: testDoctor2Id,
        },
      ];

      for (const opDay of operationDays) {
        await request(app).post("/api/operationday").send(opDay);
      }

      const response = await request(app).get("/api/operationday");

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(2);

      // Should be sorted by date
      expect(new Date(response.body[0].date).getTime()).toBeLessThan(
        new Date(response.body[1].date).getTime()
      );
    });

    test("GET /api/operationday/available - Get available operation days", async () => {
      const today = new Date();
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);

      // Create past operation day (should not appear)
      await request(app).post("/api/operationday").send({
        date: yesterday.toISOString(),
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      // Create future available operation day
      await request(app).post("/api/operationday").send({
        date: tomorrow.toISOString(),
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      const response = await request(app).get("/api/operationday/available");

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(1);
      expect(new Date(response.body[0].date).getTime()).toBeGreaterThanOrEqual(
        today.getTime()
      );
    });

    test("GET /api/operationday/:id - Get operation day by ID", async () => {
      const createResponse = await request(app).post("/api/operationday").send({
        date: "2024-12-25",
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      const operationDayId = createResponse.body._id;

      const response = await request(app).get(
        `/api/operationday/${operationDayId}`
      );

      expect(response.status).toBe(200);
      expect(response.body._id).toBe(operationDayId);
      expect(response.body).toHaveProperty("doctorId");
    });

    test("GET /api/operationday/date/:date - Get operation days by date", async () => {
      const targetDate = "2024-12-25";

      // Create operation days on same date
      await request(app).post("/api/operationday").send({
        date: targetDate,
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      await request(app).post("/api/operationday").send({
        date: targetDate,
        location: Location.BEST_MEDICAL,
        startHour: "10:00",
        endHour: "18:00",
        doctorId: testDoctor2Id,
      });

      // Create operation day on different date
      await request(app).post("/api/operationday").send({
        date: "2024-12-26",
        location: Location.ASOTA_CALANIOT,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      const response = await request(app).get(
        `/api/operationday/date/${targetDate}`
      );

      expect(response.status).toBe(200);
      expect(Array.isArray(response.body)).toBe(true);
      expect(response.body.length).toBe(2);
    });

    test("PUT /api/operationday/:id - Update operation day", async () => {
      const createResponse = await request(app).post("/api/operationday").send({
        date: "2024-12-25",
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      const operationDayId = createResponse.body._id;

      const updateData = {
        startHour: "10:00",
        endHour: "18:00",
      };

      const response = await request(app)
        .put(`/api/operationday/${operationDayId}`)
        .send(updateData);

      expect(response.status).toBe(200);
      expect(response.body.operationDay.startHour).toBe(updateData.startHour);
      expect(response.body.operationDay.endHour).toBe(updateData.endHour);
      expect(response.body).toHaveProperty("validation");
    });

    test("PUT /api/operationday/:id - Cannot update locked operation day", async () => {
      // Create and lock operation day
      const createResponse = await request(app).post("/api/operationday").send({
        date: "2024-12-25",
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      const operationDayId = createResponse.body._id;

      // Lock the operation day
      await request(app).post(`/api/operationday/${operationDayId}/lock`);

      // Try to update locked operation day
      const response = await request(app)
        .put(`/api/operationday/${operationDayId}`)
        .send({ startHour: "10:00" });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty("message");
    });

    test("DELETE /api/operationday/:id - Delete operation day", async () => {
      const createResponse = await request(app).post("/api/operationday").send({
        date: "2024-12-25",
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      const operationDayId = createResponse.body._id;

      const response = await request(app).delete(
        `/api/operationday/${operationDayId}`
      );

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty("message");

      // Verify operation day is deleted
      const getResponse = await request(app).get(
        `/api/operationday/${operationDayId}`
      );
      expect(getResponse.status).toBe(404);
    });

    test("DELETE /api/operationday/:id - Cannot delete locked operation day", async () => {
      const createResponse = await request(app).post("/api/operationday").send({
        date: "2024-12-25",
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      const operationDayId = createResponse.body._id;

      // Lock the operation day
      await request(app).post(`/api/operationday/${operationDayId}/lock`);

      const response = await request(app).delete(
        `/api/operationday/${operationDayId}`
      );

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty("message");
    });

    test("DELETE /api/operationday/:id - Cannot delete operation day with schedules", async () => {
      // Create operation day
      const createOpDayResponse = await request(app)
        .post("/api/operationday")
        .send({
          date: "2024-12-25",
          location: Location.ASOTA_HOLON,
          startHour: "09:00",
          endHour: "17:00",
          doctorId: testDoctorId,
        });

      const operationDayId = createOpDayResponse.body._id;

      // Create patient and schedule
      const createPatientResponse = await request(app)
        .post("/api/patients")
        .send({
          patientId: "123456789",
          firstName: "Test",
          lastName: "Patient",
          HCProvider: "maccabi",
          phone: "0501234567",
          operationType: OpType.COLONO,
        });

      const patientId = createPatientResponse.body._id;

      // Create schedule
      const schedule = new Schedule({
        patientId,
        doctorId: testDoctorId,
        operationDayId,
        operationType: OpType.COLONO,
        startTime: "10:00",
        endTime: "11:00",
      });
      await schedule.save();

      // Try to delete operation day with schedules
      const response = await request(app).delete(
        `/api/operationday/${operationDayId}`
      );

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty("message");
    });
  });

  describe("OperationDay Lock/Unlock Operations", () => {
    let operationDayId: string;

    beforeEach(async () => {
      const createResponse = await request(app).post("/api/operationday").send({
        date: "2024-12-25",
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      operationDayId = createResponse.body._id;
    });

    test("POST /api/operationday/:id/lock - Lock operation day", async () => {
      const response = await request(app).post(
        `/api/operationday/${operationDayId}/lock`
      );

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty("message");
      expect(response.body.operationDay.isLocked).toBe(true);
    });

    test("POST /api/operationday/:id/unlock - Unlock operation day", async () => {
      // First lock it
      await request(app).post(`/api/operationday/${operationDayId}/lock`);

      // Then unlock it
      const response = await request(app).post(
        `/api/operationday/${operationDayId}/unlock`
      );

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty("message");
      expect(response.body.operationDay.isLocked).toBe(false);
    });

    test("Lock/unlock non-existent operation day", async () => {
      const nonExistentId = new mongoose.Types.ObjectId();

      const lockResponse = await request(app).post(
        `/api/operationday/${nonExistentId}/lock`
      );
      expect(lockResponse.status).toBe(404);

      const unlockResponse = await request(app).post(
        `/api/operationday/${nonExistentId}/unlock`
      );
      expect(unlockResponse.status).toBe(404);
    });
  });

  describe("OperationDay Conflict Detection", () => {
    test("should allow same doctor in different locations on same date", async () => {
      const sameDate = "2024-12-25";

      // Create operation day in first location
      const response1 = await request(app).post("/api/operationday").send({
        date: sameDate,
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      expect(response1.status).toBe(201);

      // Create operation day in different location on same date - should fail
      const response2 = await request(app).post("/api/operationday").send({
        date: sameDate,
        location: Location.BEST_MEDICAL,
        startHour: "10:00",
        endHour: "18:00",
        doctorId: testDoctorId,
      });

      // This should actually be allowed - doctor can work in multiple locations
      // But only one operation day per doctor per date per location
      expect(response2.status).toBe(201);
    });

    test("should prevent duplicate operation day for same doctor, date, and location", async () => {
      const operationDayData = {
        date: "2024-12-25",
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      };

      // Create first operation day
      const response1 = await request(app)
        .post("/api/operationday")
        .send(operationDayData);

      expect(response1.status).toBe(201);

      // Try to create duplicate
      const response2 = await request(app)
        .post("/api/operationday")
        .send(operationDayData);

      expect(response2.status).toBe(400);
    });

    test("should allow different doctors in same location on same date", async () => {
      const sameDate = "2024-12-25";
      const sameLocation = Location.ASOTA_HOLON;

      // Create operation day for first doctor
      const response1 = await request(app).post("/api/operationday").send({
        date: sameDate,
        location: sameLocation,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      expect(response1.status).toBe(201);

      // Create operation day for second doctor
      const response2 = await request(app).post("/api/operationday").send({
        date: sameDate,
        location: sameLocation,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctor2Id,
      });

      expect(response2.status).toBe(201);
    });
  });

  describe("OperationDay Edge Cases", () => {
    test("should handle timezone differences correctly", async () => {
      const utcDate = new Date("2024-12-25T00:00:00.000Z");
      const localDate = new Date("2024-12-25T22:00:00.000Z");

      const response1 = await request(app).post("/api/operationday").send({
        date: utcDate.toISOString(),
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      const response2 = await request(app).post("/api/operationday").send({
        date: localDate.toISOString(),
        location: Location.BEST_MEDICAL,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      });

      expect(response1.status).toBe(201);
      expect(response2.status).toBe(201);
    });

    test("should handle concurrent operation day creation", async () => {
      const operationDayData = {
        date: "2024-12-25",
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: testDoctorId,
      };

      // Try to create the same operation day concurrently
      const promises = [
        request(app).post("/api/operationday").send(operationDayData),
        request(app).post("/api/operationday").send(operationDayData),
        request(app).post("/api/operationday").send(operationDayData),
      ];

      const responses = await Promise.all(promises);

      // Only one should succeed
      const successfulResponses = responses.filter((r) => r.status === 201);
      const failedResponses = responses.filter((r) => r.status === 400);

      expect(successfulResponses.length).toBe(1);
      expect(failedResponses.length).toBe(2);
    });

    test("should handle bulk operation day creation", async () => {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const operationDays = [];
      for (let i = 0; i < 30; i++) {
        const date = new Date(tomorrow);
        date.setDate(date.getDate() + i);

        operationDays.push({
          date: date.toISOString(),
          location: i % 2 === 0 ? Location.ASOTA_HOLON : Location.BEST_MEDICAL,
          startHour: "09:00",
          endHour: "17:00",
          doctorId: i % 2 === 0 ? testDoctorId : testDoctor2Id,
        });
      }

      const promises = operationDays.map((opDay) =>
        request(app).post("/api/operationday").send(opDay)
      );

      const responses = await Promise.all(promises);

      // All should succeed since they're on different dates
      responses.forEach((response) => {
        expect(response.status).toBe(201);
      });

      // Verify all operation days were created
      const getAllResponse = await request(app).get("/api/operationday");
      expect(getAllResponse.status).toBe(200);
      expect(getAllResponse.body.length).toBe(30);
    });
  });
});
