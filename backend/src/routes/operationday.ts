// routes/operationday.ts - Updated with additional validation
import express, { Request, Response } from "express";
import OperationDay, { Location } from "../models/OperationDay";
import Schedule from "../models/Schedule";
import SchedulerService from "../services/SchedulerService";
import { ErrorMessages, handleError } from "../utils/errorMessages";

const router = express.Router();

// @route   GET /api/operationday
// @desc    Get all operation days
// @access  Public
router.get("/", async (req: Request, res: Response) => {
  try {
    const operationDays = await OperationDay.find()
      .populate("doctorId", "firstName lastName") // Populate doctor information
      .sort({ date: 1 });
    res.json(operationDays);
  } catch (error) {
    console.error("Error fetching operation days:", error);
    const { status, message } = handleError(error);
    res
      .status(status)
      .json({ message: ErrorMessages.OPERATION_DAY.FETCH_ERROR });
  }
});

// @route   GET /api/operationday/available
// @desc    Get all available (not locked) operation days in the future
// @access  Public
router.get("/available", async (req: Request, res: Response) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const operationDays = await OperationDay.find({
      date: { $gte: today },
      isLocked: { $ne: true },
    })
      .populate("doctorId", "firstName lastName") // Populate doctor information
      .sort({ date: 1 });

    res.json(operationDays);
  } catch (error) {
    console.error("Error fetching available operation days:", error);
    const { status, message } = handleError(error);
    res
      .status(status)
      .json({ message: ErrorMessages.OPERATION_DAY.FETCH_ERROR });
  }
});

// @route   GET /api/operationday/:id
// @desc    Get operation day by ID
// @access  Public
router.get("/:id", async (req: Request, res: Response): Promise<any> => {
  try {
    const operationDay = await OperationDay.findById(req.params.id).populate(
      "doctorId",
      "firstName lastName"
    ); // Populate doctor information

    if (!operationDay) {
      return res
        .status(404)
        .json({ message: ErrorMessages.OPERATION_DAY.NOT_FOUND });
    }

    res.json(operationDay);
  } catch (error) {
    console.error("Error fetching operation day:", error);
    const { status, message } = handleError(error);
    res
      .status(status)
      .json({ message: ErrorMessages.OPERATION_DAY.FETCH_ERROR });
  }
});

// @route   POST /api/operationday
// @desc    Create a new operation day
// @access  Public
router.post("/", async (req: Request, res: Response): Promise<any> => {
  try {
    const { date, location, startHour, endHour, doctorId } = req.body;

    // Validate required fields
    if (!doctorId || !date || !location || !startHour || !endHour) {
      return res.status(400).json({
        message: ErrorMessages.REQUIRED_FIELDS_MISSING,
        details: [
          !doctorId && ErrorMessages.OPERATION_DAY.DOCTOR_ID_REQUIRED,
          !date && ErrorMessages.OPERATION_DAY.DATE_REQUIRED,
          !location && ErrorMessages.OPERATION_DAY.LOCATION_REQUIRED,
          !startHour && ErrorMessages.OPERATION_DAY.START_HOUR_REQUIRED,
          !endHour && ErrorMessages.OPERATION_DAY.END_HOUR_REQUIRED,
        ].filter(Boolean),
      });
    }

    // Check if an operation day already exists for this date, location and doctor
    const existingDay = await OperationDay.findOne({
      date: new Date(date),
      location,
      doctorId,
    });

    if (existingDay) {
      return res.status(400).json({
        message: ErrorMessages.OPERATION_DAY.ALREADY_EXISTS,
      });
    }

    // Create new operation day
    const newOperationDay = new OperationDay({
      date,
      location,
      startHour,
      endHour,
      doctorId,
      isLocked: false,
    });

    const savedOperationDay = await newOperationDay.save();

    // Populate doctor information for the response
    const populatedOperationDay = await OperationDay.findById(
      savedOperationDay._id
    ).populate("doctorId", "firstName lastName");

    res.status(201).json(populatedOperationDay);
  } catch (error: any) {
    console.error("Error creating operation day:", error);

    // Handle duplicate key error (MongoDB error code 11000)
    if (error.code === 11000) {
      return res.status(400).json({
        message: ErrorMessages.OPERATION_DAY.ALREADY_EXISTS,
      });
    }

    const { status, message } = handleError(error);
    res.status(status).json({
      message:
        status === 500 ? ErrorMessages.OPERATION_DAY.CREATE_ERROR : message,
    });
  }
});

// Rest of the code remains the same...
router.put("/:id", async (req: Request, res: Response): Promise<any> => {
  try {
    // First check if the operation day is locked
    const existingDay = await OperationDay.findById(req.params.id);
    if (existingDay && existingDay.isLocked) {
      return res.status(400).json({
        message: ErrorMessages.OPERATION_DAY.LOCKED_DAY_UPDATE,
      });
    }

    const updatedOperationDay = await OperationDay.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    ).populate("doctorId", "firstName lastName");

    if (!updatedOperationDay) {
      return res
        .status(404)
        .json({ message: ErrorMessages.OPERATION_DAY.NOT_FOUND });
    }

    // Validate the operation day against business rules
    const validationResult = await SchedulerService.validateOperationDay(
      req.params.id
    );

    res.json({
      operationDay: updatedOperationDay,
      validation: validationResult,
    });
  } catch (error: any) {
    console.error("Error updating operation day:", error);

    // Handle duplicate key error (MongoDB error code 11000)
    if (error.code === 11000) {
      return res.status(400).json({
        message: ErrorMessages.OPERATION_DAY.ALREADY_EXISTS,
      });
    }

    const { status, message } = handleError(error);
    res.status(status).json({
      message:
        status === 500 ? ErrorMessages.OPERATION_DAY.UPDATE_ERROR : message,
    });
  }
});

// The remaining routes stay the same...
router.delete("/:id", async (req: Request, res: Response): Promise<any> => {
  try {
    // Check if the operation day is locked
    const existingDay = await OperationDay.findById(req.params.id);
    if (existingDay && existingDay.isLocked) {
      return res.status(400).json({
        message: ErrorMessages.OPERATION_DAY.LOCKED_DAY_DELETE,
      });
    }

    // Check if there are any schedules for this operation day
    const scheduleCount = await Schedule.countDocuments({
      operationDayId: req.params.id,
    });

    if (scheduleCount > 0) {
      return res.status(400).json({
        message: ErrorMessages.OPERATION_DAY.HAS_SCHEDULES,
      });
    }

    const operationDay = await OperationDay.findByIdAndDelete(req.params.id);

    if (!operationDay) {
      return res
        .status(404)
        .json({ message: ErrorMessages.OPERATION_DAY.NOT_FOUND });
    }

    res.json({ message: ErrorMessages.OPERATION_DAY.REMOVE_SUCCESS });
  } catch (error) {
    console.error("Error deleting operation day:", error);
    const { status, message } = handleError(error);
    res
      .status(status)
      .json({ message: ErrorMessages.OPERATION_DAY.DELETE_ERROR });
  }
});

router.get("/date/:date", async (req: Request, res: Response): Promise<any> => {
  try {
    const date = new Date(req.params.date);

    // Set time to start of day
    const startDate = new Date(date);
    startDate.setHours(0, 0, 0, 0);

    // Set time to end of day
    const endDate = new Date(date);
    endDate.setHours(23, 59, 59, 999);

    const operationDays = await OperationDay.find({
      date: { $gte: startDate, $lte: endDate },
    }).populate("doctorId", "firstName lastName");

    res.json(operationDays);
  } catch (error) {
    console.error("Error fetching operation days by date:", error);
    const { status, message } = handleError(error);
    res
      .status(status)
      .json({ message: ErrorMessages.OPERATION_DAY.FETCH_ERROR });
  }
});

router.post("/:id/lock", async (req: Request, res: Response): Promise<any> => {
  try {
    const operationDay = await OperationDay.findById(req.params.id);

    if (!operationDay) {
      return res
        .status(404)
        .json({ message: ErrorMessages.OPERATION_DAY.NOT_FOUND });
    }

    operationDay.isLocked = true;
    await operationDay.save();

    const populatedOperationDay = await OperationDay.findById(
      operationDay._id
    ).populate("doctorId", "firstName lastName");

    res.json({
      message: ErrorMessages.OPERATION_DAY.LOCK_SUCCESS,
      operationDay: populatedOperationDay,
    });
  } catch (error) {
    console.error("Error locking operation day:", error);
    const { status, message } = handleError(error);
    res
      .status(status)
      .json({ message: ErrorMessages.OPERATION_DAY.LOCK_ERROR });
  }
});

router.post(
  "/:id/unlock",
  async (req: Request, res: Response): Promise<any> => {
    try {
      const operationDay = await OperationDay.findById(req.params.id);

      if (!operationDay) {
        return res
          .status(404)
          .json({ message: ErrorMessages.OPERATION_DAY.NOT_FOUND });
      }

      operationDay.isLocked = false;
      await operationDay.save();

      const populatedOperationDay = await OperationDay.findById(
        operationDay._id
      ).populate("doctorId", "firstName lastName");

      res.json({
        message: ErrorMessages.OPERATION_DAY.UNLOCK_SUCCESS,
        operationDay: populatedOperationDay,
      });
    } catch (error) {
      console.error("Error unlocking operation day:", error);
      const { status, message } = handleError(error);
      res
        .status(status)
        .json({ message: ErrorMessages.OPERATION_DAY.UNLOCK_ERROR });
    }
  }
);

export default router;
