import 'dotenv/config';

const requiredEnv = [
  'RABBITMQ_HOST',
  'RABBITMQ_PORT',
  'RABBITMQ_USER',
  'RABBITMQ_PASSWORD',
  'PGHOST',
  'PGPORT',
  'PGUSER',
  'PGPASSWORD',
  'PGDATABASE',
  'MAIL_HOST',
  'MAIL_PORT',
  'MAIL_USER',
  'MAIL_PASSWORD',
];

const missingEnv = requiredEnv.filter((name) => !process.env[name]);
if (missingEnv.length > 0) {
  throw new Error(`Missing required environment variables: ${missingEnv.join(', ')}`);
}

const parseNumber = (value, fallback) => {
  const parsed = Number(value ?? fallback);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const rabbitmq = {
  host: process.env.RABBITMQ_HOST,
  port: parseNumber(process.env.RABBITMQ_PORT, 5672),
  user: process.env.RABBITMQ_USER,
  password: process.env.RABBITMQ_PASSWORD,
  queueName: process.env.RABBITMQ_QUEUE ?? 'job_applications',
  prefetchCount: parseNumber(process.env.RABBITMQ_PREFETCH, 5),
};

rabbitmq.amqpUrl =
  process.env.AMQP_URL ??
  `amqp://${encodeURIComponent(rabbitmq.user)}:${encodeURIComponent(rabbitmq.password)}@${rabbitmq.host}:${rabbitmq.port}`;

const postgres = {
  host: process.env.PGHOST,
  port: parseNumber(process.env.PGPORT, 5432),
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE,
};

const mail = {
  host: process.env.MAIL_HOST,
  port: parseNumber(process.env.MAIL_PORT, 587),
  secure: process.env.MAIL_SECURE === 'true',
  user: process.env.MAIL_USER,
  password: process.env.MAIL_PASSWORD,
  from: process.env.MAIL_FROM ?? process.env.MAIL_USER,
};

export const env = {
  rabbitmq,
  postgres,
  mail,
};

