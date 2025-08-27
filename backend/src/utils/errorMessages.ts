// Hebrew error messages for the appointment scheduling system
export const ErrorMessages = {
  // General errors
  SERVER_ERROR: "שגיאה בשרת. אנא נסו שוב מאוחר יותר",
  VALIDATION_ERROR: "שגיאה בתוקפות הנתונים",
  NOT_FOUND: "לא נמצא",
  REQUIRED_FIELDS_MISSING: "חסרים שדות נדרשים",
  INVALID_FORMAT: "פורמט לא תקין",
  
  // Database errors
  DATABASE_CONNECTION_ERROR: "שגיאה בחיבור למסד הנתונים",
  DUPLICATE_ENTRY: "רשומה כפולה במערכת",
  
  // Doctor related errors
  DOCTOR: {
    NOT_FOUND: "רופא לא נמצא במערכת",
    ALREADY_EXISTS: "רופא עם מספר זהות זה כבר קיים במערכת",
    INVALID_ID: "מספר זהות רופא לא תקין. יש להזין 9 ספרות",
    FIRST_NAME_REQUIRED: "שם פרטי של הרופא נדרש",
    LAST_NAME_REQUIRED: "שם משפחה של הרופא נדרש",
    ID_REQUIRED: "מספר זהות הרופא נדרש",
    FETCH_ERROR: "שגיאה בקבלת נתוני הרופאים",
    CREATE_ERROR: "שגיאה ביצירת רופא חדש",
    UPDATE_ERROR: "שגיאה בעדכון נתוני הרופא",
    DELETE_ERROR: "שגיאה במחיקת הרופא",
  },
  
  // Patient related errors
  PATIENT: {
    NOT_FOUND: "מטופל לא נמצא במערכת",
    ALREADY_EXISTS: "מטופל עם מספר זהות זה כבר קיים במערכת",
    INVALID_ID: "מספר זהות מטופל לא תקין. יש להזין 9 ספרות",
    INVALID_PHONE: "מספר טלפון לא תקין. יש להזין מספר ישראלי תקין המתחיל ב-05",
    FIRST_NAME_REQUIRED: "שם פרטי של המטופל נדרש",
    LAST_NAME_REQUIRED: "שם משפחה של המטופל נדרש",
    ID_REQUIRED: "מספר זהות המטופל נדרש",
    PHONE_REQUIRED: "מספר טלפון נדרש",
    HC_PROVIDER_REQUIRED: "קופת חולים נדרשת",
    INVALID_HC_PROVIDER: "קופת חולים לא תקינה",
    SEARCH_PARAM_REQUIRED: "יש לציין לפחות פרמטר חיפוש אחד",
    FETCH_ERROR: "שגיאה בקבלת נתוני המטופלים",
    SEARCH_ERROR: "שגיאה בחיפוש מטופלים",
    CREATE_ERROR: "שגיאה ביצירת מטופל חדש",
    UPDATE_ERROR: "שגיאה בעדכון נתוני המטופל",
    DELETE_ERROR: "שגיאה במחיקת המטופל",
    INVALID_OPERATION_TYPE: "סוג פעולה לא תקין",
    INVALID_PREPARATION_TYPE: "סוג הכנה לא תקין",
  },
  
  // Operation Day related errors
  OPERATION_DAY: {
    NOT_FOUND: "יום ניתוח לא נמצא במערכת",
    ALREADY_EXISTS: "יום ניתוח כבר קיים עבור התאריך, המיקום והרופא הנבחרים",
    DOCTOR_ID_REQUIRED: "מספר זהות הרופא נדרש",
    DATE_REQUIRED: "תאריך נדרש",
    LOCATION_REQUIRED: "מיקום נדרש",
    START_HOUR_REQUIRED: "שעת התחלה נדרשת",
    END_HOUR_REQUIRED: "שעת סיום נדרשת",
    INVALID_TIME_RANGE: "טווח שעות לא תקין - שעת הסיום חייבת להיות אחרי שעת ההתחלה",
    LOCKED_DAY_UPDATE: "לא ניתן לעדכן יום ניתוח נעול",
    LOCKED_DAY_DELETE: "לא ניתן למחוק יום ניתוח נעול",
    HAS_SCHEDULES: "לא ניתן למחוק יום ניתוח עם ניתוחים מתוכננים. יש לבטל או להעביר את הניתוחים תחילה",
    FETCH_ERROR: "שגיאה בקבלת נתוני ימי הניתוח",
    CREATE_ERROR: "שגיאה ביצירת יום ניתוח חדש",
    UPDATE_ERROR: "שגיאה בעדכון יום הניתוח",
    DELETE_ERROR: "שגיאה במחיקת יום הניתוח",
    LOCK_ERROR: "שגיאה בנעילת יום הניתוח",
    UNLOCK_ERROR: "שגיאה בפתיחת נעילת יום הניתוח",
    LOCK_SUCCESS: "יום הניתוח ננעל בהצלחה",
    UNLOCK_SUCCESS: "נעילת יום הניתוח בוטלה בהצלחה",
    REMOVE_SUCCESS: "יום הניתוח הוסר בהצלחה",
  },
  
  // Scheduler related errors
  SCHEDULER: {
    PATIENT_NOT_FOUND: "מטופל לא נמצא למטרת תיאום",
    OPERATION_DAY_NOT_FOUND: "יום ניתוח לא נמצא למטרת תיאום",
    DOCTOR_NOT_FOUND: "רופא לא נמצא למטרת תיאום",
    ALL_FIELDS_REQUIRED: "כל השדות נדרשים לתיאום הניתוח",
    SCHEDULE_FAILED: "תיאום הניתוח נכשל",
    NO_AVAILABLE_SLOTS: "אין זמנים פנויים ביום הניתוח הנבחר",
    TIME_SLOT_OCCUPIED: "השעה הנבחרת תפוסה",
    PATIENT_ALREADY_SCHEDULED: "המטופל כבר מתוכנן לניתוח",
    INVALID_START_TIME: "שעת התחלה לא תקינה",
    OUTSIDE_OPERATION_HOURS: "השעה הנבחרת מחוץ לשעות הניתוח",
    FETCH_PATIENTS_ERROR: "שגיאה בקבלת רשימת המטופלים הזמינים",
    FETCH_DAYS_ERROR: "שגיאה בקבלת ימי הניתוח הזמינים",
    FETCH_SCHEDULE_ERROR: "שגיאה בקבלת לוח הזמנים",
    FETCH_SLOTS_ERROR: "שגיאה בקבלת השעות הפנויות",
    VALIDATION_ERROR: "שגיאה בבדיקת תקינות יום הניתוח",
    SCHEDULE_SUCCESS: "הניתוח תואם בהצלחה",
  },
  
  // Validation specific errors for models
  VALIDATION: {
    ISRAELI_ID_FORMAT: "מספר זהות חייב להכיל בדיוק 9 ספרות",
    ISRAELI_PHONE_FORMAT: "מספר טלפון חייב להיות מספר ישראלי תקין המתחיל ב-05",
    ENUM_VALUE: "ערך לא תקין נבחר",
    REQUIRED_FIELD: "שדה נדרש",
    STRING_LENGTH: "אורך הטקסט לא תקין",
    DATE_FORMAT: "פורמט תאריך לא תקין",
    NUMBER_FORMAT: "פורמט מספר לא תקין",
  }
};

// Helper function to create detailed validation error message
export const createValidationErrorMessage = (errors: any[]): string => {
  const errorMessages = errors.map(error => {
    // Extract field name and error type to provide specific Hebrew message
    const field = error.path || error.field;
    const kind = error.kind;
    
    switch (kind) {
      case 'required':
        return `${getFieldNameInHebrew(field)} נדרש`;
      case 'enum':
        return `ערך לא תקין נבחר עבור ${getFieldNameInHebrew(field)}`;
      case 'user defined':
        // For custom validators like ID and phone validation
        return error.message;
      default:
        return `שגיאה בשדה ${getFieldNameInHebrew(field)}`;
    }
  });
  
  return errorMessages.join(', ');
};

// Helper function to translate field names to Hebrew
const getFieldNameInHebrew = (fieldName: string): string => {
  const fieldTranslations: { [key: string]: string } = {
    // Doctor fields
    'doctorId': 'מספר זהות הרופא',
    'firstName': 'שם פרטי',
    'lastName': 'שם משפחה',
    
    // Patient fields
    'patientId': 'מספר זהות המטופל',
    'phone': 'מספר טלפון',
    'additionalPhone': 'מספר טלפון נוסף',
    'HCProvider': 'קופת חולים',
    'visitDate': 'תאריך ביקור',
    'operationType': 'סוג פעולה',
    'preparationType': 'סוג הכנה',
    'additionalInfo': 'מידע נוסף',
    
    // Operation Day fields
    'date': 'תאריך',
    'location': 'מיקום',
    'startHour': 'שעת התחלה',
    'endHour': 'שעת סיום',
    
    // Schedule fields
    'startTime': 'שעת התחלה',
    'endTime': 'שעת סיום',
    'operationDayId': 'יום ניתוח',
  };
  
  return fieldTranslations[fieldName] || fieldName;
};

// Helper function to handle different types of errors
export const handleError = (error: any): { status: number; message: string } => {
  console.error('Error details:', error);
  
  // Validation errors
  if (error.name === 'ValidationError') {
    return {
      status: 400,
      message: createValidationErrorMessage(Object.values(error.errors))
    };
  }
  
  // Duplicate key errors (MongoDB error code 11000)
  if (error.code === 11000) {
    return {
      status: 400,
      message: ErrorMessages.DUPLICATE_ENTRY
    };
  }
  
  // Cast errors (invalid ObjectId)
  if (error.name === 'CastError') {
    return {
      status: 400,
      message: ErrorMessages.INVALID_FORMAT
    };
  }
  
  // Default server error
  return {
    status: 500,
    message: ErrorMessages.SERVER_ERROR
  };
};
