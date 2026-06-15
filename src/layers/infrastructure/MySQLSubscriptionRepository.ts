import { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { ISubscriptionRepository } from '../domain/ISubscriptionRepository';
import { Subscription, SubscriptionStatus, PaymentMethod } from '../domain/Subscription';
import { DatabaseError } from '../../shared/errors/AppErrors';
import logger from '../../config/logger';

interface SubscriptionRow extends RowDataPacket {
  id: string;
  user_id: string;
  email: string;
  plan: string;
  status: string;
  payment_method: string;
  masked_identifier: string;
  created_at: Date;
  expires_at: Date;
  updated_at: Date;
}

export class MySQLSubscriptionRepository implements ISubscriptionRepository {
  constructor(private readonly pool: Pool) {}

  async save(subscription: Subscription): Promise<void> {
    const sql = `
      INSERT INTO subscriptions
        (id, user_id, email, plan, status, payment_method, masked_identifier, created_at, expires_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const values = [
      subscription.id,
      subscription.userId,
      subscription.email,
      subscription.plan,
      subscription.status,
      subscription.payment.method,
      subscription.payment.maskedIdentifier,
      subscription.createdAt,
      subscription.expiresAt,
      subscription.updatedAt,
    ];

    let conn;
    try {
      conn = await this.pool.getConnection();
      await conn.beginTransaction();
      await conn.execute<ResultSetHeader>(sql, values);
      await conn.commit();
      logger.debug(`Subscription saved: ${subscription.id}`);
    } catch (err: any) {
      if (conn) {
        try { await conn.rollback(); } catch (_) { /* ignore rollback error */ }
      }
      logger.error('DB error saving subscription:', err);
      throw new DatabaseError(`Failed to save subscription: ${err.message}`);
    } finally {
      if (conn) conn.release();
    }
  }

  async findAll(): Promise<Subscription[]> {
    try {
      const [rows] = await this.pool.execute<SubscriptionRow[]>(
        'SELECT * FROM subscriptions ORDER BY created_at DESC'
      );
      return rows.map(this.mapRow);
    } catch (err: any) {
      logger.error('DB error findAll:', err);
      throw new DatabaseError(`Failed to fetch subscriptions: ${err.message}`);
    }
  }

  async findById(id: string): Promise<Subscription | null> {
    try {
      const [rows] = await this.pool.execute<SubscriptionRow[]>(
        'SELECT * FROM subscriptions WHERE id = ?',
        [id],
      );
      return rows.length ? this.mapRow(rows[0]) : null;
    } catch (err: any) {
      logger.error('DB error findById:', err);
      throw new DatabaseError(`Failed to fetch subscription: ${err.message}`);
    }
  }

  async findByUserId(userId: string): Promise<Subscription[]> {
    try {
      const [rows] = await this.pool.execute<SubscriptionRow[]>(
        'SELECT * FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC',
        [userId],
      );
      return rows.map(this.mapRow);
    } catch (err: any) {
      logger.error('DB error findByUserId:', err);
      throw new DatabaseError(`Failed to fetch subscriptions: ${err.message}`);
    }
  }

  async updateStatus(id: string, status: SubscriptionStatus): Promise<void> {
    let conn;
    try {
      conn = await this.pool.getConnection();
      await conn.beginTransaction();
      const [result] = await conn.execute<ResultSetHeader>(
        'UPDATE subscriptions SET status = ?, updated_at = NOW() WHERE id = ?',
        [status, id],
      );
      if (result.affectedRows === 0) {
        await conn.rollback();
        throw new DatabaseError(`Subscription ${id} not found for update`);
      }
      await conn.commit();
    } catch (err: any) {
      if (conn) {
        try { await conn.rollback(); } catch (_) { /* ignore */ }
      }
      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError(`Failed to update status: ${err.message}`);
    } finally {
      if (conn) conn.release();
    }
  }

  private mapRow(row: SubscriptionRow): Subscription {
    return {
      id: row.id,
      userId: row.user_id,
      email: row.email,
      plan: row.plan,
      status: row.status as SubscriptionStatus,
      payment: {
        method: row.payment_method as PaymentMethod,
        maskedIdentifier: row.masked_identifier,
      },
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      updatedAt: row.updated_at,
    };
  }
}
