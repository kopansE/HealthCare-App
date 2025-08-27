// test-setup.ts - Enhanced test setup with MongoDB Memory Server
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";

let mongoServer: MongoMemoryServer;

// Setup MongoDB Memory Server for tests
export const setupTestDB = async () => {
  try {
    // Close any existing connections first
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }

    // Start MongoDB Memory Server with explicit options
    mongoServer = await MongoMemoryServer.create({
      binary: {
        version: "6.0.0",
      },
      instance: {
        dbName: "test-appointment-system",
      },
    });

    const mongoUri = mongoServer.getUri();

    // Override the MongoDB URI for tests
    process.env.MONGODB_URI = mongoUri;

    // Connect to the in-memory database with proper options for testing
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });

    // Wait for connection to be ready
    await mongoose.connection.db.admin().ping();

    console.log("Connected to MongoDB Memory Server for testing");
  } catch (error) {
    console.error("Error setting up test database:", error);
    throw error;
  }
};

// Cleanup function
export const teardownTestDB = async () => {
  try {
    // Close the database connection
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }

    // Stop MongoDB Memory Server
    if (mongoServer) {
      await mongoServer.stop();
    }
    console.log("Test database cleaned up");
  } catch (error) {
    console.error("Error tearing down test database:", error);
  }
};

// Clear all collections between tests
export const clearTestDB = async () => {
  try {
    // Ensure we have an active connection
    if (mongoose.connection.readyState !== 1) {
      console.warn("Database not connected, skipping clear");
      return;
    }

    const db = mongoose.connection.db;
    if (!db) {
      console.warn("No database instance available");
      return;
    }

    // Get all collections and clear them
    const collections = await db.collections();

    const promises = collections.map(async (collection) => {
      try {
        await collection.deleteMany({});
      } catch (error) {
        console.warn(
          `Failed to clear collection ${collection.collectionName}:`,
          error
        );
      }
    });

    await Promise.all(promises);
  } catch (error) {
    console.error("Error clearing test database:", error);
  }
};
