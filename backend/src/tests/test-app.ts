// test-app.ts - Test application setup without starting server
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// Routes
import patientRoutes from '../routes/patients';
import doctorRoutes from '../routes/doctors';
import operationDayRoutes from '../routes/operationday';
import schedulerRoutes from '../routes/scheduler';

// Load environment variables
dotenv.config();

// Create Express app
const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/patients', patientRoutes);
app.use('/api/doctors', doctorRoutes);
app.use('/api/operationday', operationDayRoutes);
app.use('/api/scheduler', schedulerRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'OK', 
    message: 'Test server is running',
    timestamp: new Date().toISOString()
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ 
    message: `Route ${req.originalUrl} not found in test environment` 
  });
});

// Export app without starting server
export default app;
