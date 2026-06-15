import { Request, Response, NextFunction } from 'express';
import { errorHandler } from '../../../src/layers/api/middlewares/errorHandler';
import { AppError, NotFoundError, DatabaseError } from '../../../src/shared/errors/AppErrors';

const mockRes = () => {
  const res = {} as Response;
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

const mockReq = (requestId?: string) =>
  ({ headers: { 'x-request-id': requestId }, path: '/test' } as unknown as Request);

describe('errorHandler middleware', () => {
  const next: NextFunction = jest.fn();

  it('returns correct status and code for AppError subclass', () => {
    const res = mockRes();
    errorHandler(new NotFoundError('Sub not found'), mockReq(), res, next);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, code: 'NOT_FOUND' }),
    );
  });

  it('returns 503 for DatabaseError', () => {
    const res = mockRes();
    errorHandler(new DatabaseError('connection lost'), mockReq(), res, next);
    expect(res.status).toHaveBeenCalledWith(503);
  });

  it('returns 500 for unknown errors', () => {
    const res = mockRes();
    errorHandler(new Error('unexpected'), mockReq(), res, next);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ code: 'INTERNAL_ERROR' }),
    );
  });

  it('includes requestId in response', () => {
    const res = mockRes();
    errorHandler(new NotFoundError('x'), mockReq('req-123'), res, next);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ requestId: 'req-123' }),
    );
  });
});
