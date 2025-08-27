import mongoose, { Schema, Document } from "mongoose";

// Interface defining a Doctor document
export interface IDoctor extends Document {
  doctorId: string; // Israeli ID (Teudat Zehut)
  firstName: string;
  lastName: string;
  createdAt: Date;
  updatedAt: Date;
}

// Define the Doctor schema
const DoctorSchema: Schema = new Schema(
  {
    doctorId: {
      type: String,
      required: [true, "מספר זהות הרופא נדרש"],
      unique: true,
      trim: true,
      // Validate Israeli ID format (9 digits)
      validate: {
        validator: function (v: string) {
          return /^\d{9}$/.test(v);
        },
        message: (props) => `${props.value} אינו מספר זהות תקין! יש להזין 9 ספרות`,
      },
    },
    firstName: {
      type: String,
      required: [true, "שם פרטי של הרופא נדרש"],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, "שם משפחה של הרופא נדרש"],
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// Create and export the Doctor model
export default mongoose.model<IDoctor>("Doctor", DoctorSchema);
