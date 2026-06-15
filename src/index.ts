import 'dotenv/config';
import { getPool, closePool } from './config/database';
import { MySQLSubscriptionRepository } from './layers/infrastructure/MySQLSubscriptionRepository';
import { WebhookNotificationService } from './layers/infrastructure/WebhookNotificationService';
import { CreateSubscriptionUseCase } from './layers/application/CreateSubscriptionUseCase';
import { SubscriptionQueryUseCase } from './layers/application/SubscriptionQueryUseCase';
import { createApp } from './app';
import logger from './config/logger';

const PORT = parseInt(process.env.PORT || '3000');

// ---------- Dependency Injection (manual, no framework needed) ----------
const pool = getPool();
const subscriptionRepo = new MySQLSubscriptionRepository(pool);
const notificationService = new WebhookNotificationService();
const createUseCase = new CreateSubscriptionUseCase(subscriptionRepo, notificationService);
const queryUseCase = new SubscriptionQueryUseCase(subscriptionRepo);

// const app = createApp(createUseCase, queryUseCase);
const { app, server } = createApp(createUseCase, queryUseCase);

// const server = app.listen(PORT, () => {
//   logger.info(`Subscription service running on port ${PORT}`);
// });
server.listen(PORT, () => {
  logger.info(`Subscription service running on port ${PORT}`);
});

// ---------- Graceful shutdown ----------
async function shutdown(signal: string): Promise<void> {
  logger.info(`${signal} received — shutting down gracefully`);
  server.close(async () => {
    await closePool();
    logger.info('Server closed');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000); // force-kill after 10s
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
