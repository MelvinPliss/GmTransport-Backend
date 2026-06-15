import express from 'express';
import { CreateSubscriptionUseCase } from './layers/application/CreateSubscriptionUseCase';
import { SubscriptionQueryUseCase } from './layers/application/SubscriptionQueryUseCase';
import { createSubscriptionRouter } from './layers/api/routes/subscriptionRoutes';
import { errorHandler } from './layers/api/middlewares/errorHandler';
import cors from "cors";
import { Server } from 'socket.io';
import http from "http";
import { initWebSocket } from './layers/infrastructure/Websocket';

export function createApp(
  createUseCase: CreateSubscriptionUseCase,
  queryUseCase: SubscriptionQueryUseCase,
) {
  const app = express();

  const server = http.createServer(app);
  const io = initWebSocket(server);

  app.use(express.json());

  // Configuración básica: habilitar CORS para todas las rutas
  app.use(cors());

  // // Configuración avanzada: permitir solo ciertos orígenes
  // app.use(cors({
  //   origin: ['http://localhost:3000', 'https://mi-frontend.com'],
  //   methods: ['GET', 'POST'],
  //   allowedHeaders: ['Content-Type', 'Authorization']
  // }));

  // Request ID propagation
  app.use((req, _res, next) => {
    if (!req.headers['x-request-id']) {
      req.headers['x-request-id'] = `req-${Date.now()}`;
    }
    next();
  });

  // Health check
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Routes
  app.use('/api/subscriptions', createSubscriptionRouter(createUseCase, queryUseCase, io));

  // 404
  app.use((_req, res) => {
    res.status(404).json({ success: false, code: 'NOT_FOUND', message: 'Route not found' });
  });

  // Centralised error handler (must be last)
  app.use(errorHandler);

  // return app;
  return { app, server };
}
