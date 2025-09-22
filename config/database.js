const mongoose = require('mongoose');
const logger = require('../helper/logger');

// Connect with retries and exponential backoff
async function connect(options = {}) {
        // Prefer MONGO_URL, then MONGO_URI, then a local fallback for dev
        const mongoUrl = process.env.MONGO_URL || process.env.MONGO_URI || 'mongodb://localhost:27017/products';

    const maxRetries = options.maxRetries || 5;
    const baseDelay = options.baseDelay || 1000; // 1s

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        try {
            await mongoose.connect(mongoUrl, { useNewUrlParser: true, useUnifiedTopology: true });
            logger.info('MongoDB connected');
            return;
        } catch (err) {
            const isLast = attempt === maxRetries;
            logger.error('MongoDB connection attempt failed', { attempt, error: err.message });
            if (isLast) {
                logger.error('MongoDB connection failed after max retries');
                throw err; // surface the error
            }
            const delay = baseDelay * Math.pow(2, attempt);
            logger.info(`Retrying MongoDB connection in ${delay}ms`);
            await new Promise((r) => setTimeout(r, delay));
        }
    }
}

async function connectDB(options = {}) {
    return connect(options);
}

async function disconnectDB() {
    try {
        await mongoose.disconnect();
    } catch (e) {
        // ignore
    }
}

module.exports = { connect, connectDB, disconnectDB };