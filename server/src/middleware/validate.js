import { AppError } from '../utils/errors.js';

export const validateBody = (schema) => (req, _res, next) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return next(new AppError(400, 'VALIDATION_ERROR', details[0]?.message || 'Invalid request body.', details));
  }
  req.body = parsed.data;
  next();
};
