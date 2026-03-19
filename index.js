import { env } from './config/env.js';
import { startRabbitConsumer } from './consumer/rabbitConsumer.js';
import { DatabaseService } from './services/DatabaseService.js';
import { MailService } from './services/MailService.js';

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

const start = async () => {
  const databaseService = new DatabaseService(env.postgres);
  const mailService = new MailService(env.mail);

  try {
    await mailService.verifyConnection();
    console.log('[READY] Mail transporter connected');
  } catch (error) {
    throw new Error(
      `SMTP connection failed (${env.mail.host}:${env.mail.port}): ${formatError(error)}`,
    );
  }

  await startRabbitConsumer({
    rabbitmqConfig: env.rabbitmq,
    databaseService,
    mailService,
  });
};

start().catch((error) => {
  console.error('[FATAL]', formatError(error));
  process.exit(1);
});
