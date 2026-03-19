import amqp from 'amqplib';
import { buildApplicationNotificationTemplate } from '../templates/applicationNotificationTemplate.js';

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

const parseMessage = (msg) => {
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

  return applicationId;
};

export const startRabbitConsumer = async ({ rabbitmqConfig, databaseService, mailService }) => {
  let rabbitConnection;
  try {
    rabbitConnection = await amqp.connect(rabbitmqConfig.amqpUrl);
  } catch (error) {
    throw new Error(
      `RabbitMQ connection failed (${rabbitmqConfig.host}:${rabbitmqConfig.port}): ${formatError(error)}`,
    );
  }

  const rabbitChannel = await rabbitConnection.createChannel();
  await rabbitChannel.assertQueue(rabbitmqConfig.queueName, { durable: true });
  await rabbitChannel.prefetch(rabbitmqConfig.prefetchCount);

  rabbitConnection.on('error', (err) => {
    console.error('[RABBITMQ] connection error:', err.message);
  });
  rabbitConnection.on('close', () => {
    console.error('[RABBITMQ] connection closed');
    process.exit(1);
  });

  console.log(`[READY] Waiting for messages in queue "${rabbitmqConfig.queueName}"`);

  await rabbitChannel.consume(rabbitmqConfig.queueName, async (msg) => {
    if (!msg) {
      return;
    }

    try {
      const applicationId = parseMessage(msg);
      const details = await databaseService.findApplicationDetailsById(applicationId);

      if (!details) {
        console.error('[FAILED] processing message:', `Application not found for id: ${applicationId}`);
        rabbitChannel.nack(msg, false, false);
        return;
      }

      const emailContent = buildApplicationNotificationTemplate(details);
      await mailService.sendNotification(details.owner_email, emailContent);

      console.log(
        `[CONSUMED] application_id=${applicationId}, notification sent to owner=${details.owner_email}`,
      );

      rabbitChannel.ack(msg);
    } catch (error) {
      console.error('[FAILED] processing message:', formatError(error));
      rabbitChannel.nack(msg, false, false);
    }
  });
};
