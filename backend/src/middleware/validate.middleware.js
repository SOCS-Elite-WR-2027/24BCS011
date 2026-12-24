import { ApiError } from '../utils/apiError.js';

/**
 * Validates request body/params/query using Zod schemas.
 * Stores sanitized output on `req.validated` (Express 5-safe for req.query).
 */
export function validate({ body, params, query } = {}) {
  return (req, _res, next) => {
    const errors = [];
    req.validated = req.validated ?? {};

    if (body) {
      const result = body.safeParse(req.body);
      if (!result.success) {
        errors.push(...formatIssues('body', result.error.issues));
      } else {
        req.body = result.data;
        req.validated.body = result.data;
      }
    }

    if (params) {
      const result = params.safeParse(req.params);
      if (!result.success) {
        errors.push(...formatIssues('params', result.error.issues));
      } else {
        req.validated.params = result.data;
      }
    }

    if (query) {
      const result = query.safeParse(req.query);
      if (!result.success) {
        errors.push(...formatIssues('query', result.error.issues));
      } else {
        req.validated.query = result.data;
      }
    }

    if (errors.length > 0) {
      return next(
        ApiError.badRequest('Validation failed.', 'VALIDATION_ERROR', errors),
      );
    }

    return next();
  };
}

function formatIssues(location, issues) {
  return issues.map((issue) => ({
    location,
    field: issue.path.join('.'),
    message: issue.message,
  }));
}
