// tests/run-all-tests.test.ts - Master test runner for comprehensive test suite
import './models/patient.test';
import './models/doctor.test';
import './models/operationday.test';
import './services/scheduler.test';
import './integration/end-to-end.test';

// This file ensures all test files are discovered and run by Jest
// The imports above will cause Jest to execute all the test suites
