import { User } from '../models/user.model.js';
import { ApiError } from '../utils/apiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/jwt.js';

/**
 * Verifies the Bearer JWT access token and attaches `req.user`.
 */
export const authenticate = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    throw ApiError.unauthorized('Missing or malformed Authorization header.');
  }

  const token = header.slice(7).trim();
  if (!token) {
    throw ApiError.unauthorized('Access token is empty.');
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Access token has expired.', 'TOKEN_EXPIRED');
    }
    throw ApiError.unauthorized('Invalid access token.', 'INVALID_TOKEN');
  }

  if (payload.tokenType !== 'access' || !payload.sub) {
    throw ApiError.unauthorized('Invalid token type.', 'INVALID_TOKEN');
  }

  const user = await User.findById(payload.sub).lean();
  if (!user) {
    throw ApiError.unauthorized('User account no longer exists.');
  }

  req.user = {
    id: String(user._id),
    email: user.email,
    role: user.role,
    name: user.name,
  };
  next();
});

/**
 * Role-based access control guard.
 * Usage: router.get('/stats', authenticate, authorize('admin'), controller)
 */
export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized());
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(
          `Role '${req.user.role}' is not authorized to perform this action.`,
        ),
      );
    }
    return next();
  };
}
