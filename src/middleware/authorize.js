import { forbidden, unauthorized } from '../utils/httpError.js';

/** authorize('ADMIN', 'MODERATOR') — дозволяє доступ лише вказаним ролям */
export const authorize =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (roles.length && !roles.includes(req.user.role)) return next(forbidden());
    next();
  };
