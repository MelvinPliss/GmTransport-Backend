import { Router, Request, Response, NextFunction } from 'express';
import { body, param } from 'express-validator';
import { CreateSubscriptionUseCase } from '../../application/CreateSubscriptionUseCase';
import { SubscriptionQueryUseCase } from '../../application/SubscriptionQueryUseCase';
import { validate } from '../middlewares/validate';
import { PaymentMethod } from '../../domain/Subscription';
import { Server } from "socket.io";

const VALID_PAYMENT_METHODS = Object.values(PaymentMethod);
const VALID_PLANS = ['monthly', 'quarterly', 'annual'];

export function createSubscriptionRouter(
  createUseCase: CreateSubscriptionUseCase,
  queryUseCase: SubscriptionQueryUseCase,
  io: Server
): Router {
  const router = Router();

  /**
   * POST /api/subscriptions
   * Subscribe a user with a payment method
   */
  router.post(
    '/',
    validate([
      body('userId').isString().notEmpty().withMessage('userId is required'),
      body('email').isEmail().withMessage('Valid email is required'),
      body('plan').isIn(VALID_PLANS).withMessage(`plan must be one of: ${VALID_PLANS.join(', ')}`),
      body('paymentMethod')
        .isIn(VALID_PAYMENT_METHODS)
        .withMessage(`paymentMethod must be one of: ${VALID_PAYMENT_METHODS.join(', ')}`),
      body('cardNumber')
        .if(body('paymentMethod').isIn(['CREDIT_CARD', 'DEBIT_CARD']))
        .isString()
        .matches(/^\d{13,19}$/)
        .withMessage('cardNumber must be 13-19 digits'),
    ]),
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const result = await createUseCase.execute({
          userId: req.body.userId,
          email: req.body.email,
          plan: req.body.plan,
          paymentMethod: req.body.paymentMethod,
          cardNumber: req.body.cardNumber,
          paymentToken: req.body.paymentToken,
        });

        // Emitir evento en tiempo real
        // io.emit("PAYMENT_SUCCESS", { id: result.subscriptionId, status: "paid" });
        io.emit("PAYMENT_SUCCESS", { id: result.subscriptionId, type: "PAYMENT_SUCCESS" });

        res.status(201).json({ success: true, data: result });
      } catch (err) {
        io.emit("PAYMENT_FAILED", { id: req.body.userId, type: "PAYMENT_FAILED" });
        next(err);
      }
    },
  );

  /**
   * GET /api/subscriptions/user/:userId
   * NOTE: must be registered BEFORE /:id to avoid Express matching "user" as an id
   */
  router.get(
    '/user/:userId',
    validate([param('userId').isString().notEmpty()]),
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const subscriptions = await queryUseCase.getByUserId(req.params.userId);
        res.json({ success: true, data: subscriptions });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * GET /api/subscriptions
   */
  router.get(
    '/',
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const subscription = await queryUseCase.getAll();
        res.json({ success: true, data: subscription });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * GET /api/subscriptions/:id
   */
  router.get(
    '/:id',
    validate([param('id').isUUID().withMessage('id must be a valid UUID')]),
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        const subscription = await queryUseCase.getById(req.params.id);
        res.json({ success: true, data: subscription });
      } catch (err) {
        next(err);
      }
    },
  );

  /**
   * PATCH /api/subscriptions/:id/cancel
   */
  router.patch(
    '/:id/cancel',
    validate([param('id').isUUID().withMessage('id must be a valid UUID')]),
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        await queryUseCase.cancel(req.params.id);

         // Emitir evento en tiempo real
        io.emit("SUBSCRIPTION_CANCELLED", { id: req.params.id, type: "SUBSCRIPTION_CANCELLED" });

        res.json({ success: true, message: 'Subscription cancelled successfully' });
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
