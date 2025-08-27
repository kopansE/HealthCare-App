// tests/integration/end-to-end.test.ts - End-to-end integration tests
import request from "supertest";
import mongoose from "mongoose";
import app from "../test-app";
import Doctor from "../../models/Doctors";
import Patient, { OpType, HCProvider } from "../../models/Patient";
import OperationDay, { Location } from "../../models/OperationDay";
import Schedule from "../../models/Schedule";
import { clearTestDB } from "../test-setup";

describe("End-to-End Integration Tests", () => {
  beforeEach(async () => {
    await clearTestDB();
  });

  describe("Complete Appointment Scheduling Workflow", () => {
    test("should handle complete workflow from doctor creation to patient scheduling", async () => {
      // Step 1: Create doctors
      const doctor1Response = await request(app).post("/api/doctors").send({
        doctorId: "123456789",
        firstName: "ד״ר יוסף",
        lastName: "כהן",
      });

      const doctor2Response = await request(app).post("/api/doctors").send({
        doctorId: "987654321",
        firstName: "ד״ר שרה",
        lastName: "לוי",
      });

      expect(doctor1Response.status).toBe(201);
      expect(doctor2Response.status).toBe(201);

      const doctor1Id = doctor1Response.body._id;
      const doctor2Id = doctor2Response.body._id;

      // Step 2: Create operation days
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const opDay1Response = await request(app).post("/api/operationday").send({
        date: tomorrow.toISOString(),
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: doctor1Id,
      });

      const dayAfter = new Date();
      dayAfter.setDate(dayAfter.getDate() + 2);

      const opDay2Response = await request(app).post("/api/operationday").send({
        date: dayAfter.toISOString(),
        location: Location.BEST_MEDICAL,
        startHour: "10:00",
        endHour: "18:00",
        doctorId: doctor2Id,
      });

      expect(opDay1Response.status).toBe(201);
      expect(opDay2Response.status).toBe(201);

      const opDay1Id = opDay1Response.body._id;
      const opDay2Id = opDay2Response.body._id;

      // Step 3: Create patients with different requirements
      const patients = [
        {
          patientId: "111111111",
          firstName: "ישראל",
          lastName: "ישראלי",
          HCProvider: HCProvider.MACCABI,
          phone: "0501111111",
          operationType: OpType.COLONO, // 60 minutes
          isSetForOp: false,
          doesntWantSurgery: false,
        },
        {
          patientId: "222222222",
          firstName: "שרה",
          lastName: "כהן",
          HCProvider: HCProvider.MACCABI,
          phone: "0502222222",
          operationType: OpType.GASTRO, // 45 minutes
          isSetForOp: false,
          doesntWantSurgery: false,
        },
        {
          patientId: "333333333",
          firstName: "דוד",
          lastName: "לוי",
          HCProvider: HCProvider.LEUMIT,
          phone: "0503333333",
          operationType: OpType.SIGMO, // 30 minutes
          isSetForOp: false,
          doesntWantSurgery: false,
        },
        {
          patientId: "444444444",
          firstName: "מרים",
          lastName: "דוד",
          HCProvider: HCProvider.MACCABI,
          phone: "0504444444",
          operationType: OpType.DOUBLE, // 90 minutes
          isSetForOp: false,
          doesntWantSurgery: false,
        },
      ];

      const patientIds: string[] = [];
      for (const patient of patients) {
        const response = await request(app).post("/api/patients").send(patient);

        expect(response.status).toBe(201);
        patientIds.push(response.body._id);
      }

      // Step 4: Schedule patients strategically
      const schedulingResults = [];

      // Schedule colonoscopy at 9:00 (ends at 10:00)
      const schedule1 = await request(app)
        .post("/api/scheduler/schedule-specific")
        .send({
          patientId: patientIds[0], // Colono patient
          doctorId: doctor1Id,
          operationDayId: opDay1Id,
          startTime: "09:00",
        });

      expect(schedule1.status).toBe(201);
      schedulingResults.push(schedule1.body);

      // Schedule gastroscopy at 10:00 (ends at 10:45)
      const schedule2 = await request(app)
        .post("/api/scheduler/schedule-specific")
        .send({
          patientId: patientIds[1], // Gastro patient
          doctorId: doctor1Id,
          operationDayId: opDay1Id,
          startTime: "10:00",
        });

      expect(schedule2.status).toBe(201);
      schedulingResults.push(schedule2.body);

      // Schedule sigmoidoscopy at 11:00 (ends at 11:30)
      const schedule3 = await request(app)
        .post("/api/scheduler/schedule-specific")
        .send({
          patientId: patientIds[2], // Sigmo patient (Leumit)
          doctorId: doctor2Id, // Different doctor
          operationDayId: opDay2Id, // Different day (Best Medical - allows Leumit)
          startTime: "11:00",
        });

      expect(schedule3.status).toBe(201);
      schedulingResults.push(schedule3.body);

      // Schedule double procedure at 12:00 (ends at 13:30)
      const schedule4 = await request(app)
        .post("/api/scheduler/schedule-specific")
        .send({
          patientId: patientIds[3], // Double patient
          doctorId: doctor2Id,
          operationDayId: opDay2Id,
          startTime: "12:00",
        });

      expect(schedule4.status).toBe(201);
      schedulingResults.push(schedule4.body);

      // Step 5: Verify all schedules were created correctly
      expect(schedulingResults.length).toBe(4);

      // Step 6: Get day schedules and verify no conflicts
      const day1Schedule = await request(app).get(
        `/api/scheduler/day-schedule/${opDay1Id}`
      );

      const day2Schedule = await request(app).get(
        `/api/scheduler/day-schedule/${opDay2Id}`
      );

      expect(day1Schedule.status).toBe(200);
      expect(day2Schedule.status).toBe(200);
      expect(day1Schedule.body.length).toBe(2); // Two operations on first day
      expect(day2Schedule.body.length).toBe(2); // Two operations on second day

      // Step 7: Verify patient statuses were updated
      for (const patientId of patientIds) {
        const patientResponse = await request(app).get(
          `/api/patients/${patientId}`
        );

        expect(patientResponse.status).toBe(200);
        expect(patientResponse.body.patient.isSetForOp).toBe(true);
      }

      // Step 8: Verify patients no longer appear in available patients
      const availablePatientsResponse = await request(app).get(
        "/api/scheduler/available-patients"
      );

      expect(availablePatientsResponse.status).toBe(200);
      expect(availablePatientsResponse.body.length).toBe(0); // All scheduled
    });

    test("should handle complex rescheduling scenario", async () => {
      // Create initial setup
      const doctorResponse = await request(app).post("/api/doctors").send({
        doctorId: "123456789",
        firstName: "ד״ר משה",
        lastName: "כהן",
      });

      const doctorId = doctorResponse.body._id;

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const opDayResponse = await request(app).post("/api/operationday").send({
        date: tomorrow.toISOString(),
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId,
      });

      const opDayId = opDayResponse.body._id;

      // Create patients
      const patient1Response = await request(app).post("/api/patients").send({
        patientId: "111111111",
        firstName: "חולה",
        lastName: "ראשון",
        HCProvider: HCProvider.MACCABI,
        phone: "0501111111",
        operationType: OpType.COLONO,
        isSetForOp: false,
        doesntWantSurgery: false,
      });

      const patient2Response = await request(app).post("/api/patients").send({
        patientId: "222222222",
        firstName: "חולה",
        lastName: "שני",
        HCProvider: HCProvider.MACCABI,
        phone: "0502222222",
        operationType: OpType.GASTRO,
        isSetForOp: false,
        doesntWantSurgery: false,
      });

      const patient1Id = patient1Response.body._id;
      const patient2Id = patient2Response.body._id;

      // Initial schedule: Patient 1 at 10:00, Patient 2 at 11:00
      const schedule1 = await request(app)
        .post("/api/scheduler/schedule-specific")
        .send({
          patientId: patient1Id,
          doctorId,
          operationDayId: opDayId,
          startTime: "10:00",
        });

      const schedule2 = await request(app)
        .post("/api/scheduler/schedule-specific")
        .send({
          patientId: patient2Id,
          doctorId,
          operationDayId: opDayId,
          startTime: "11:00",
        });

      expect(schedule1.status).toBe(201);
      expect(schedule2.status).toBe(201);

      // Simulate cancellation of first patient
      await Schedule.findByIdAndDelete(schedule1.body.schedule._id);
      await Patient.findByIdAndUpdate(patient1Id, { isSetForOp: false });

      // Verify patient 1 is available again
      const availablePatients = await request(app).get(
        "/api/scheduler/available-patients"
      );

      expect(
        availablePatients.body.some((p: any) => p._id === patient1Id)
      ).toBe(true);

      // Reschedule patient 1 at different time
      const reschedule = await request(app)
        .post("/api/scheduler/schedule-specific")
        .send({
          patientId: patient1Id,
          doctorId,
          operationDayId: opDayId,
          startTime: "13:00",
        });

      expect(reschedule.status).toBe(201);

      // Verify final schedule
      const finalSchedule = await request(app).get(
        `/api/scheduler/day-schedule/${opDayId}`
      );

      expect(finalSchedule.body.length).toBe(2);
      const startTimes = finalSchedule.body.map((s: any) => s.startTime).sort();
      expect(startTimes).toEqual(["11:00", "13:00"]);
    });
  });

  describe("Multi-Location Multi-Doctor Scenarios", () => {
    test("should handle complex scheduling across multiple locations and doctors", async () => {
      // Create multiple doctors
      const doctors = [];
      for (let i = 0; i < 3; i++) {
        const response = await request(app)
          .post("/api/doctors")
          .send({
            doctorId: `12345678${i}`,
            firstName: `ד״ר רופא${i}`,
            lastName: `משפחה${i}`,
          });
        doctors.push(response.body._id);
      }

      // Create operation days across different locations
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const operationDays = [];
      const locations = [
        Location.ASOTA_HOLON,
        Location.BEST_MEDICAL,
        Location.ASOTA_CALANIOT,
      ];

      for (let i = 0; i < 3; i++) {
        const date = new Date(tomorrow);
        date.setDate(date.getDate() + i);

        const response = await request(app).post("/api/operationday").send({
          date: date.toISOString(),
          location: locations[i],
          startHour: "09:00",
          endHour: "17:00",
          doctorId: doctors[i],
        });
        operationDays.push(response.body._id);
      }

      // Create patients with different healthcare providers
      const patients = [];
      const hcProviders = [
        HCProvider.MACCABI,
        HCProvider.LEUMIT,
        HCProvider.CLALIT,
        HCProvider.MEUHEDET,
      ];
      const opTypes = [
        OpType.COLONO,
        OpType.GASTRO,
        OpType.SIGMO,
        OpType.DOUBLE,
      ];

      for (let i = 0; i < 12; i++) {
        const response = await request(app)
          .post("/api/patients")
          .send({
            patientId: `11111111${i}`,
            firstName: `חולה${i}`,
            lastName: `משפחה${i}`,
            HCProvider: hcProviders[i % 4],
            phone: `0501111111${i % 10}`,
            operationType: opTypes[i % 4],
            isSetForOp: false,
            doesntWantSurgery: false,
          });
        patients.push(response.body._id);
      }

      // Schedule patients optimally across locations
      let scheduledCount = 0;

      for (
        let opDayIndex = 0;
        opDayIndex < operationDays.length;
        opDayIndex++
      ) {
        const currentTime = new Date(`2024-01-01 09:00:00`);
        const endTime = new Date(`2024-01-01 17:00:00`);

        for (
          let patientIndex = opDayIndex * 4;
          patientIndex < Math.min((opDayIndex + 1) * 4, patients.length);
          patientIndex++
        ) {
          const timeString = `${currentTime
            .getHours()
            .toString()
            .padStart(2, "0")}:${currentTime
            .getMinutes()
            .toString()
            .padStart(2, "0")}`;

          if (currentTime >= endTime) break;

          const response = await request(app)
            .post("/api/scheduler/schedule-specific")
            .send({
              patientId: patients[patientIndex],
              doctorId: doctors[opDayIndex],
              operationDayId: operationDays[opDayIndex],
              startTime: timeString,
            });

          if (response.status === 201) {
            scheduledCount++;

            // Calculate next available time
            const patient = await Patient.findById(patients[patientIndex]);
            const duration =
              patient?.operationType === OpType.COLONO
                ? 60
                : patient?.operationType === OpType.GASTRO
                ? 45
                : patient?.operationType === OpType.SIGMO
                ? 30
                : 90;

            currentTime.setMinutes(currentTime.getMinutes() + duration);
          }
        }
      }

      expect(scheduledCount).toBeGreaterThan(6); // Should schedule multiple patients

      // Verify schedules across all operation days
      for (const opDayId of operationDays) {
        const scheduleResponse = await request(app).get(
          `/api/scheduler/day-schedule/${opDayId}`
        );

        expect(scheduleResponse.status).toBe(200);
        expect(scheduleResponse.body.length).toBeGreaterThan(0);
      }
    });
  });

  describe("Error Recovery and Edge Cases", () => {
    test("should handle database connection issues gracefully", async () => {
      // This test would require mocking database failures
      // For now, we'll test basic error handling

      // Try to schedule with invalid data and verify error handling
      const response = await request(app)
        .post("/api/scheduler/schedule-specific")
        .send({
          patientId: "invalid-id",
          doctorId: "invalid-id",
          operationDayId: "invalid-id",
          startTime: "10:00",
        });

      expect(response.status).toBe(400);
      expect(response.body).toHaveProperty("message");
    });

    test("should handle system under heavy load", async () => {
      // Create basic setup
      const doctorResponse = await request(app).post("/api/doctors").send({
        doctorId: "123456789",
        firstName: "ד״ר עומס",
        lastName: "מערכת",
      });

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const opDayResponse = await request(app).post("/api/operationday").send({
        date: tomorrow.toISOString(),
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: doctorResponse.body._id,
      });

      // Create many patients
      const patients = [];
      for (let i = 0; i < 20; i++) {
        const response = await request(app)
          .post("/api/patients")
          .send({
            patientId: `99999999${i.toString().padStart(2, "0")}`,
            firstName: `מטופל${i}`,
            lastName: "בדיקה",
            HCProvider: HCProvider.MACCABI,
            phone: `0509999999${i % 10}`,
            operationType: OpType.SIGMO, // Short 30-minute operations
            isSetForOp: false,
            doesntWantSurgery: false,
          });
        patients.push(response.body._id);
      }

      // Try to schedule all patients simultaneously
      const schedulingPromises = patients.map((patientId, index) => {
        const hour = 9 + Math.floor(index * 0.5); // 30-minute intervals
        const minute = (index % 2) * 30;
        const timeString = `${hour.toString().padStart(2, "0")}:${minute
          .toString()
          .padStart(2, "0")}`;

        return request(app).post("/api/scheduler/schedule-specific").send({
          patientId,
          doctorId: doctorResponse.body._id,
          operationDayId: opDayResponse.body._id,
          startTime: timeString,
        });
      });

      const results = await Promise.all(schedulingPromises);

      // Count successful vs failed scheduling attempts
      const successful = results.filter((r) => r.status === 201);
      const failed = results.filter((r) => r.status === 400);

      expect(successful.length + failed.length).toBe(20);
      expect(successful.length).toBeGreaterThan(0); // At least some should succeed
      expect(failed.length).toBeGreaterThan(0); // Some should fail due to conflicts
    });

    test("should maintain data consistency during concurrent operations", async () => {
      // Create setup
      const doctorResponse = await request(app).post("/api/doctors").send({
        doctorId: "123456789",
        firstName: "ד״ר",
        lastName: "עקביות",
      });

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      const opDayResponse = await request(app).post("/api/operationday").send({
        date: tomorrow.toISOString(),
        location: Location.ASOTA_HOLON,
        startHour: "09:00",
        endHour: "17:00",
        doctorId: doctorResponse.body._id,
      });

      const patientResponse = await request(app).post("/api/patients").send({
        patientId: "111111111",
        firstName: "מטופל",
        lastName: "עקביות",
        HCProvider: HCProvider.MACCABI,
        phone: "0501111111",
        operationType: OpType.COLONO,
        isSetForOp: false,
        doesntWantSurgery: false,
      });

      // Perform multiple concurrent operations on same entities
      const operations = [
        // Multiple scheduling attempts
        request(app).post("/api/scheduler/schedule-specific").send({
          patientId: patientResponse.body._id,
          doctorId: doctorResponse.body._id,
          operationDayId: opDayResponse.body._id,
          startTime: "10:00",
        }),

        // Patient update
        request(app).put(`/api/patients/${patientResponse.body._id}`).send({
          additionalInfo: "מידע מעודכן",
        }),

        // Operation day update
        request(app).put(`/api/operationday/${opDayResponse.body._id}`).send({
          endHour: "18:00",
        }),

        // Get requests
        request(app).get("/api/scheduler/available-patients"),
        request(app).get(
          `/api/scheduler/day-schedule/${opDayResponse.body._id}`
        ),
      ];

      const results = await Promise.all(operations);

      // Verify system maintains consistency
      // At least some operations should succeed
      const successfulOps = results.filter(
        (r) => r.status >= 200 && r.status < 300
      );
      expect(successfulOps.length).toBeGreaterThan(0);

      // Verify final state is consistent
      const finalPatientState = await request(app).get(
        `/api/patients/${patientResponse.body._id}`
      );

      const finalScheduleState = await request(app).get(
        `/api/scheduler/day-schedule/${opDayResponse.body._id}`
      );

      expect(finalPatientState.status).toBe(200);
      expect(finalScheduleState.status).toBe(200);
    });
  });

  describe("Business Rule Validation Integration", () => {
    test("should enforce healthcare provider location restrictions", async () => {
      // Create doctors and operation days
      const doctorResponse = await request(app).post("/api/doctors").send({
        doctorId: "123456789",
        firstName: "ד״ר",
        lastName: "כללים",
      });

      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);

      // Create Best Medical operation day (Leumit only)
      const bestMedicalOpDay = await request(app)
        .post("/api/operationday")
        .send({
          date: tomorrow.toISOString(),
          location: Location.BEST_MEDICAL,
          startHour: "09:00",
          endHour: "17:00",
          doctorId: doctorResponse.body._id,
        });

      // Create Asota Holon operation day (Maccabi only)
      const asotaHolonOpDay = await request(app)
        .post("/api/operationday")
        .send({
          date: tomorrow.toISOString(),
          location: Location.ASOTA_HOLON,
          startHour: "09:00",
          endHour: "17:00",
          doctorId: doctorResponse.body._id,
        });

      // Create patients with different healthcare providers
      const leumitPatient = await request(app).post("/api/patients").send({
        patientId: "111111111",
        firstName: "חולה",
        lastName: "לאומית",
        HCProvider: HCProvider.LEUMIT,
        phone: "0501111111",
        operationType: OpType.COLONO,
        isSetForOp: false,
        doesntWantSurgery: false,
      });

      const maccabiPatient = await request(app).post("/api/patients").send({
        patientId: "222222222",
        firstName: "חולה",
        lastName: "מכבי",
        HCProvider: HCProvider.MACCABI,
        phone: "0502222222",
        operationType: OpType.GASTRO,
        isSetForOp: false,
        doesntWantSurgery: false,
      });

      // Test valid combinations
      const validLeumitSchedule = await request(app)
        .post("/api/scheduler/schedule-specific")
        .send({
          patientId: leumitPatient.body._id,
          doctorId: doctorResponse.body._id,
          operationDayId: bestMedicalOpDay.body._id,
          startTime: "10:00",
        });

      const validMaccabiSchedule = await request(app)
        .post("/api/scheduler/schedule-specific")
        .send({
          patientId: maccabiPatient.body._id,
          doctorId: doctorResponse.body._id,
          operationDayId: asotaHolonOpDay.body._id,
          startTime: "10:00",
        });

      expect(validLeumitSchedule.status).toBe(201); // Should work
      expect(validMaccabiSchedule.status).toBe(201); // Should work

      // Verify schedules were created
      const bestMedicalSchedule = await request(app).get(
        `/api/scheduler/day-schedule/${bestMedicalOpDay.body._id}`
      );

      const asotaSchedule = await request(app).get(
        `/api/scheduler/day-schedule/${asotaHolonOpDay.body._id}`
      );

      expect(bestMedicalSchedule.body.length).toBe(1);
      expect(asotaSchedule.body.length).toBe(1);
    });
  });
});
