import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import 'dotenv/config';
import pool from './src/config/connectionToSql.js';
import { dirname } from 'path';
import { fileURLToPath } from 'url';
import logger from './src/utils/logger.js';
import { requestLogger } from './src/middlewares/request-logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();

const ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'https://herndevs.com',
  'https://www.herndevs.com',
];

// CORS
const corsOptions = {
  origin(origin, cb) {
    if (!origin) return cb(null, true);
    if (ALLOWED_ORIGINS.includes(origin)) return cb(null, true);
    return cb(new Error('Not allowed by CORS: ' + origin));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Content-Type',
    'Authorization',
    'Idempotency-Key',
    'idempotency-key',
    'X-Requested-With',
  ],
};

app.use(cors(corsOptions));
app.options('*any', cors(corsOptions));

app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: true, limit: '20kb' }));
app.use(cookieParser());

app.use(requestLogger);

app.use((req, _res, next) => {
  if (req.headers.origin) {
    logger.debug(
      { method: req.method, path: req.path, origin: req.headers.origin },
      '[CORS]',
    );
  }
  next();
});

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && 'body' in err) {
    logger.warn({ err }, 'JSON inválido en request');
    return res.status(400).json({ error: 'Solicitud inválida (JSON)' });
  }
  return next(err);
});

// Inicio de rutas
app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    return res.status(200).json({ ok: true, db: 'up' });
  } catch {
    return res.status(500).json({ ok: false, db: 'down' });
  }
});

// Fin de rutas

// 404
app.use((req, res) => {
  return res.status(404).json({ error: 'No encontrado' });
});

// Error handler global (último)
app.use((err, req, res, _next) => {
  logger.error(
    { err, url: req.originalUrl, method: req.method },
    'Unhandled error',
  );
  return res.status(500).json({ error: 'Error interno del servidor.' });
});

export default app;
