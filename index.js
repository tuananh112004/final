const express = require('express');
const bodyParser = require("body-parser");
const methodOverride = require('method-override');
require('dotenv').config();
const path = require('path');
const moment = require('moment');
const http = require("http");
const { Server } = require("socket.io");
const Joi = require("joi"); // for env validation

const AdminRoute = require("./routes/admin/index.route.js");
const apiRoute = require("./api/routes/index.route.js");
const database = require("./config/database.js");
const systemConfig = require("./config/system.js");

const flash = require("express-flash");
const cookieParser = require("cookie-parser");
const session = require("express-session");

const app = express();
const port = process.env.PORT || 3000;

// ================== ENV VALIDATION ==================
// During tests we may use an in-memory MongoDB (set by jest.setup.js),
// so MONGO_URL shouldn't be required when NODE_ENV === 'test'.
const envSchema = Joi.object({
  PORT: Joi.number().default(3000),
  MONGO_URL: Joi.when('$isTest', { is: true, then: Joi.string().optional(), otherwise: Joi.string().uri().required() }),
  JWT_SECRET: Joi.string().min(6).required()
}).unknown();

const { error, value: env } = envSchema.validate(process.env, { context: { isTest: process.env.NODE_ENV === 'test' } });
if (error) {
  console.error('❌ Invalid environment variables:', error.details.map(e => e.message).join(', '));
  process.exit(1);
}

// ================== CORS CONFIG ==================
const cors = require("cors");

const allowedOrigins = [
  "http://localhost:3001", // React client (dev)
  "http://localhost:3000", // Admin panel (dev)
            // Admin panel (prod)
].filter(Boolean); // remove undefined

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true); // allow server-to-server / curl
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Not allowed by CORS"));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  credentials: true
}));

// ================== DATABASE ==================
// Only connect automatically when not running tests. Tests will start an in-memory DB in jest.setup.js
if (process.env.NODE_ENV !== 'test') {
  database.connect().catch(err => {
    console.error('Failed to connect to DB during startup', err);
    process.exit(1);
  });
}

// ================== VIEW ENGINE ==================
app.set("views", `${__dirname}/views`);
app.set("view engine", "pug");

// ================== STATIC FILES ==================
app.use('/tinymce', express.static(path.join(__dirname, 'node_modules', 'tinymce')));
app.use(express.static(`${__dirname}/public`));

// ================== MIDDLEWARE ==================
app.use(methodOverride('_method'));
app.use(express.json());
app.use(bodyParser.urlencoded({ extended: false }));

// Flash + session
app.use(cookieParser(env.JWT_SECRET));
app.use(session({
  secret: env.JWT_SECRET,
  resave: false,
  saveUninitialized: true,
  cookie: { maxAge: 60000 }
}));
app.use(flash());

// ================== ROUTES ==================
AdminRoute(app);
app.use('/api', apiRoute);

// ================== SOCKET.IO ==================
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true
  }
});
global._io = io;

require("./sockets/client/chat.socket")(io);
require("./sockets/admin/chat.socket")(io);

// ================== GLOBAL VARIABLES ==================
app.locals.prefixAdmin = systemConfig.prefixAdmin;
app.locals.moment = moment;

const logger = require('./helper/logger');

// ================== START SERVER ==================
if (process.env.NODE_ENV !== 'test') {
  server.listen(port, () => {
    logger.info(`Server running at http://localhost:${port}`);
  });
} else {
  // export server handle for tests if needed
  global.__SERVER__ = server;
}

// ================== PROCESS HANDLERS ==================
process.on("unhandledRejection", (reason, promise) => {
  logger.error('Unhandled Rejection at', { promise, reason });
});

process.on("uncaughtException", (err) => {
  logger.error('Uncaught Exception', err);
});

process.on("SIGTERM", () => {
  logger.info('SIGTERM received. Shutting down gracefully...');
  server.close(() => process.exit(0));
});

process.on("SIGINT", () => {
  logger.info('SIGINT received (Ctrl+C). Shutting down gracefully...');
  server.close(() => process.exit(0));
});
module.exports = app; // for testing
