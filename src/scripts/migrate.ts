import 'dotenv/config';
import { getPool, closePool } from '../config/database';
import logger from '../config/logger';

const CREATE_TABLE = `
CREATE TABLE IF NOT EXISTS subscriptions (
  id              VARCHAR(36)   NOT NULL PRIMARY KEY,
  user_id         VARCHAR(255)  NOT NULL,
  email           VARCHAR(255)  NOT NULL,
  plan            VARCHAR(50)   NOT NULL,
  status          ENUM('ACTIVE','EXPIRED','CANCELLED') NOT NULL DEFAULT 'ACTIVE',
  payment_method  VARCHAR(50)   NOT NULL,
  masked_identifier VARCHAR(50) NOT NULL,
  created_at      DATETIME      NOT NULL,
  expires_at      DATETIME      NOT NULL,
  updated_at      DATETIME      NOT NULL,
  INDEX idx_user_id (user_id),
  INDEX idx_status  (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
`;

async function migrate(): Promise<void> {
  const pool = getPool();
  try {
    await pool.execute(CREATE_TABLE);
    logger.info('Migration completed: subscriptions table ready');
  } finally {
    await closePool();
  }
}

migrate().catch((err) => {
  logger.error('Migration failed:', err);
  process.exit(1);
});
