import express, { Request, Response } from "express";
import Patient, { IPatient } from "../models/Patient";
import mongoose from "mongoose";
import { ErrorMessages, handleError } from "../utils/errorMessages";

const router = express.Router();

// @route   GET /api/patients
// @desc    Get all patients
// @access  Public
router.get("/", async (req: Request, res: Response) => {
  try {
    const patients = await Patient.find().sort({ lastName: 1, firstName: 1 });
    res.json(patients);
  } catch (error) {
    console.error("Error fetching patients:", error);
    const { status, message } = handleError(error);
    res.status(status).json({ message: ErrorMessages.PATIENT.FETCH_ERROR });
  }
});

// @route   GET /api/patients/search
// @desc    Search patients by name, ID or phone
// @access  Public
router.get("/search", async (req: Request, res: Response): Promise<any> => {
  try {
    const { patientId, firstName, lastName, phone } = req.query;

    // Log the incoming request parameters for debugging
    console.log("Search parameters:", {
      patientId,
      firstName,
      lastName,
      phone,
    });

    if (!patientId && !firstName && !lastName && !phone) {
      return res
        .status(400)
        .json({ message: ErrorMessages.PATIENT.SEARCH_PARAM_REQUIRED });
    }

    // Build the query conditions
    const filter: any = {
      isSetForOp: false,
      doesntWantSurgery: false, // Only show patients who want surgery and haven't been scheduled yet
    };

    if (patientId) {
      const cleanId = String(patientId).replace(/\D/g, "");
      filter.patientId = String(patientId);

      // Debug: Find this patient regardless of other flags
      const patientExists = await Patient.find({ patientId: cleanId });
      console.log(
        `Patient with ID ${cleanId} exists in database? ${
          patientExists.length > 0 ? "YES" : "NO"
        }`
      );

      if (patientExists.length > 0) {
        console.log(
          `Patient flags: isSetForOp=${patientExists[0].isSetForOp}, doesntWantSurgery=${patientExists[0].doesntWantSurgery}`
        );
      }
    }

    if (firstName) {
      filter.firstName = new RegExp(String(firstName), "i");
    }

    if (lastName) {
      filter.lastName = new RegExp(String(lastName), "i");
    }

    if (phone) {
      filter.phone = new RegExp(String(phone), "i");
    }

    // Log the final filter for debugging
    console.log("MongoDB filter:", JSON.stringify(filter));

    // Execute the query - get all matching records
    const allPatients = await Patient.find(filter).sort({ visitDate: -1 });

    // Group by patientId and take the most recent visit for each patient
    const patientMap = new Map();

    allPatients.forEach((patient) => {
      const id = patient.patientId;
      if (
        !patientMap.has(id) ||
        new Date(patient.visitDate ?? 0) >
          new Date(patientMap.get(id)?.visitDate ?? 0)
      ) {
        patientMap.set(id, patient);
      }
    });

    // Convert the map values to an array
    const uniquePatients = Array.from(patientMap.values());

    // Log the result count
    console.log(
      `Found ${uniquePatients.length} unique patients from ${allPatients.length} matching records`
    );

    res.json(uniquePatients);
  } catch (error) {
    console.error("Error searching patients:", error);
    const { status, message } = handleError(error);
    res.status(status).json({ message: ErrorMessages.PATIENT.SEARCH_ERROR });
  }
});

// @route   GET /api/patients/:id
// @desc    Get patient by ID
// @access  Public
router.get("/:id", async (req: Request, res: Response): Promise<any> => {
  try {
    const id = req.params.id;
    console.log("Looking for patient with ID:", id);

    // Check if ID is a valid MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      // If not valid, try to find the patient by patientId (Israeli ID)
      const patientByTeudatZehut = await Patient.findOne({ patientId: id });
      if (patientByTeudatZehut) {
        return res.json(patientByTeudatZehut);
      }

      return res.status(400).json({
        message: ErrorMessages.PATIENT.NOT_FOUND,
      });
    }

    // Get the requested patient
    const patient = await Patient.findById(id);

    if (!patient) {
      return res.status(404).json({ message: ErrorMessages.PATIENT.NOT_FOUND });
    }

    // Find all visits of this patient by patientId
    const allVisits = await Patient.find({
      patientId: patient.patientId,
    }).sort({ visitDate: -1 });

    // Return the patient details and all visits
    res.json({
      patient,
      allVisits,
    });
  } catch (error) {
    console.error("Error fetching patient:", error);
    const { status, message } = handleError(error);
    res.status(status).json({ message: ErrorMessages.PATIENT.FETCH_ERROR });
  }
});

// Update search by ID to include the new filter
router.get(
  "/search/id/:id",
  async (req: Request, res: Response): Promise<any> => {
    try {
      const patientId = req.params.id;

      if (!patientId) {
        return res
          .status(400)
          .json({ message: ErrorMessages.PATIENT.ID_REQUIRED });
      }

      const patients = await Patient.find({
        isSetForOp: false,
        doesntWantSurgery: false,
        patientId: patientId,
      }).sort({ visitDate: -1 });

      res.json(patients);
    } catch (error) {
      console.error("Error searching patients by ID:", error);
      const { status, message } = handleError(error);
      res.status(status).json({ message: ErrorMessages.PATIENT.SEARCH_ERROR });
    }
  }
);

// Update all other search routes to include the new filter
router.get(
  "/search/firstname/:name",
  async (req: Request, res: Response): Promise<any> => {
    try {
      const firstName = req.params.name;

      if (!firstName) {
        return res
          .status(400)
          .json({ message: ErrorMessages.PATIENT.FIRST_NAME_REQUIRED });
      }

      const searchPattern = new RegExp(String(firstName), "i");

      const patients = await Patient.find({
        isSetForOp: false,
        doesntWantSurgery: false,
        firstName: searchPattern,
      }).sort({ visitDate: -1 });

      res.json(patients);
    } catch (error) {
      console.error("Error searching patients by first name:", error);
      const { status, message } = handleError(error);
      res.status(status).json({ message: ErrorMessages.PATIENT.SEARCH_ERROR });
    }
  }
);

router.get(
  "/search/lastname/:name",
  async (req: Request, res: Response): Promise<any> => {
    try {
      const lastName = req.params.name;

      if (!lastName) {
        return res
          .status(400)
          .json({ message: ErrorMessages.PATIENT.LAST_NAME_REQUIRED });
      }

      const searchPattern = new RegExp(String(lastName), "i");

      const patients = await Patient.find({
        isSetForOp: false,
        doesntWantSurgery: false,
        lastName: searchPattern,
      }).sort({ visitDate: -1 });

      res.json(patients);
    } catch (error) {
      console.error("Error searching patients by last name:", error);
      const { status, message } = handleError(error);
      res.status(status).json({ message: ErrorMessages.PATIENT.SEARCH_ERROR });
    }
  }
);

router.get(
  "/search/phone/:phone",
  async (req: Request, res: Response): Promise<any> => {
    try {
      const phone = req.params.phone;

      if (!phone) {
        return res
          .status(400)
          .json({ message: ErrorMessages.PATIENT.PHONE_REQUIRED });
      }

      const searchPattern = new RegExp(String(phone), "i");

      const patients = await Patient.find({
        isSetForOp: false,
        doesntWantSurgery: false,
        phone: searchPattern,
      }).sort({ visitDate: -1 });

      res.json(patients);
    } catch (error) {
      console.error("Error searching patients by phone:", error);
      const { status, message } = handleError(error);
      res.status(status).json({ message: ErrorMessages.PATIENT.SEARCH_ERROR });
    }
  }
);

// @route   POST /api/patients
// @desc    Create a new patient
// @access  Public
router.post("/", async (req: Request, res: Response): Promise<any> => {
  try {
    const {
      patientId,
      firstName,
      lastName,
      HCProvider,
      visitDate,
      operationType,
      preparationType,
      phone,
      additionalPhone,
      additionalInfo,
      isSetForOp,
      doesntWantSurgery,
    } = req.body;

    // Create new patient - no need to check for existing patients anymore
    // as we allow multiple records for the same patient
    const newPatient = new Patient({
      patientId,
      firstName,
      lastName,
      HCProvider,
      visitDate,
      operationType,
      preparationType,
      phone,
      additionalPhone,
      additionalInfo,
      isSetForOp: isSetForOp || false,
      doesntWantSurgery: doesntWantSurgery || false,
    });

    const savedPatient = await newPatient.save();
    res.status(201).json(savedPatient);
  } catch (error: any) {
    console.error("Error creating patient:", error);
    const { status, message } = handleError(error);
    res.status(status).json({
      message: status === 500 ? ErrorMessages.PATIENT.CREATE_ERROR : message,
    });
  }
});

// @route   PUT /api/patients/:id
// @desc    Update a patient
// @access  Public
router.put("/:id", async (req: Request, res: Response): Promise<any> => {
  try {
    const updatedPatient = await Patient.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );

    if (!updatedPatient) {
      return res.status(404).json({ message: ErrorMessages.PATIENT.NOT_FOUND });
    }

    res.json(updatedPatient);
  } catch (error: any) {
    console.error("Error updating patient:", error);
    const { status, message } = handleError(error);
    res.status(status).json({
      message: status === 500 ? ErrorMessages.PATIENT.UPDATE_ERROR : message,
    });
  }
});

// @route   DELETE /api/patients/:id
// @desc    Delete a patient
// @access  Public
router.delete("/:id", async (req: Request, res: Response): Promise<any> => {
  try {
    const patient = await Patient.findByIdAndDelete(req.params.id);

    if (!patient) {
      return res.status(404).json({ message: ErrorMessages.PATIENT.NOT_FOUND });
    }

    res.json({ message: "המטופל הוסר בהצלחה" });
  } catch (error) {
    console.error("Error deleting patient:", error);
    const { status, message } = handleError(error);
    res.status(status).json({ message: ErrorMessages.PATIENT.DELETE_ERROR });
  }
});

export default router;
