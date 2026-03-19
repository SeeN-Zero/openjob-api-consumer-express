import 'dotenv/config';
import amqp from 'amqplib';
import nodemailer from 'nodemailer';
import pg from 'pg';

const { Pool } = pg;

const QUEUE_NAME = process.env.RABBITMQ_QUEUE ?? 'job_applications';
const PREFETCH_COUNT = Number(process.env.RABBITMQ_PREFETCH ?? 5);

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

const formatError = (error) => {
  if (error instanceof Error) {
    return error.stack || error.message;
  }

  if (typeof error === 'string') {
    return error;
  }

  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
};

const amqpUrl =
  process.env.AMQP_URL ??
  `amqp://${encodeURIComponent(process.env.RABBITMQ_USER)}:${encodeURIComponent(
    process.env.RABBITMQ_PASSWORD,
  )}@${process.env.RABBITMQ_HOST}:${process.env.RABBITMQ_PORT}`;

const dbPool = new Pool({
  host: process.env.PGHOST,
  port: Number(process.env.PGPORT),
  user: process.env.PGUSER,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE,
});

const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port: Number(process.env.MAIL_PORT),
  secure: process.env.MAIL_SECURE === 'true',
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASSWORD,
  },
});

const detailQueries = [
  `
    SELECT
      ja.id AS application_id,
      ja.created_at AS applied_at,
      applicant.name AS applicant_name,
      applicant.email AS applicant_email,
      owner.email AS owner_email
    FROM job_applications ja
    JOIN users applicant ON applicant.id = ja.applicant_id
    JOIN jobs j ON j.id = ja.job_id
    JOIN users owner ON owner.id = j.user_id
    WHERE ja.id = $1
    LIMIT 1
  `,
  `
    SELECT
      ja.id AS application_id,
      ja.applied_at AS applied_at,
      applicant.full_name AS applicant_name,
      applicant.email AS applicant_email,
      owner.email AS owner_email
    FROM applications ja
    JOIN users applicant ON applicant.id = ja.user_id
    JOIN jobs j ON j.id = ja.job_id
    JOIN users owner ON owner.id = j.created_by
    WHERE ja.id = $1
    LIMIT 1
  `,
  `
    SELECT
      a.id AS application_id,
      a.created_at AS applied_at,
      applicant.full_name AS applicant_name,
      applicant.email AS applicant_email,
      owner.email AS owner_email
    FROM applications a
    JOIN users applicant ON applicant.id = a.user_id
    JOIN jobs j ON j.id = a.job_id
    JOIN users owner ON owner.id = j.created_by
    WHERE a.id = $1
    LIMIT 1
  `,
];

const fetchApplicationDetails = async (applicationId) => {
  for (const query of detailQueries) {
    try {
      const result = await dbPool.query(query, [applicationId]);

      if (result.rowCount > 0) {
        return result.rows[0];
      }
    } catch {
      // Try next known schema variant.
    }
  }

  return null;
};

const buildEmailContent = ({ applicant_email, applicant_name, applied_at }) => {
  const appliedAtValue = applied_at ? new Date(applied_at) : new Date();
  const appliedAt = Number.isNaN(appliedAtValue.valueOf())
    ? String(applied_at)
    : appliedAtValue.toLocaleString('id-ID', {
        dateStyle: 'long',
        timeStyle: 'short',
      });

  return {
    subject: 'Kandidat baru melamar pekerjaan Anda',
    text: [
      'Ada kandidat baru yang melamar pekerjaan Anda.',
      '',
      `Nama pelamar: ${applicant_name}`,
      `Email pelamar: ${applicant_email}`,
      `Tanggal lamaran: ${appliedAt}`,
    ].join('\n'),
    html: `
      <p>Ada kandidat baru yang melamar pekerjaan Anda.</p>
      <ul>
        <li><strong>Nama pelamar:</strong> ${applicant_name}</li>
        <li><strong>Email pelamar:</strong> ${applicant_email}</li>
        <li><strong>Tanggal lamaran:</strong> ${appliedAt}</li>
      </ul>
    `,
  };
};

const processMessage = async (msg) => {
  const payloadText = msg.content.toString('utf8');
  let payload;

  try {
    payload = JSON.parse(payloadText);
  } catch {
    throw new Error(`Invalid JSON message payload: ${payloadText}`);
  }

  const applicationId = payload?.application_id;
  if (!applicationId) {
    throw new Error('Message payload must contain application_id');
  }

  const details = await fetchApplicationDetails(applicationId);
  if (!details) {
    throw new Error(`Application not found or schema mismatch for id: ${applicationId}`);
  }

  const emailContent = buildEmailContent(details);

  await transporter.sendMail({
    from: process.env.MAIL_FROM ?? process.env.MAIL_USER,
    to: details.owner_email,
    subject: emailContent.subject,
    text: emailContent.text,
    html: emailContent.html,
  });

  console.log(
    `[CONSUMED] application_id=${applicationId}, notification sent to owner=${details.owner_email}`,
  );
};

const start = async () => {
  try {
    await transporter.verify();
    console.log('[READY] Mail transporter connected');
  } catch (error) {
    throw new Error(
      `SMTP connection failed (${process.env.MAIL_HOST}:${process.env.MAIL_PORT}): ${formatError(error)}`,
    );
  }

  let rabbitConnection;
  try {
    rabbitConnection = await amqp.connect(amqpUrl);
  } catch (error) {
    throw new Error(
      `RabbitMQ connection failed (${process.env.RABBITMQ_HOST}:${process.env.RABBITMQ_PORT}): ${formatError(
        error,
      )}`,
    );
  }

  const rabbitChannel = await rabbitConnection.createChannel();
  await rabbitChannel.assertQueue(QUEUE_NAME, { durable: true });
  await rabbitChannel.prefetch(PREFETCH_COUNT);

  rabbitConnection.on('error', (err) => {
    console.error('[RABBITMQ] connection error:', err.message);
  });
  rabbitConnection.on('close', () => {
    console.error('[RABBITMQ] connection closed');
    process.exit(1);
  });

  console.log(`[READY] Waiting for messages in queue "${QUEUE_NAME}"`);

  await rabbitChannel.consume(QUEUE_NAME, async (msg) => {
    if (!msg) {
      return;
    }

    try {
      await processMessage(msg);
      rabbitChannel.ack(msg);
    } catch (error) {
      console.error('[FAILED] processing message:', formatError(error));
      rabbitChannel.nack(msg, false, false);
    }
  });
};

start().catch((error) => {
  console.error('[FATAL]', formatError(error));
  process.exit(1);
});
