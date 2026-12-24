/**
 * Standard TyreTrack API response envelope matching Flutter's ApiResponse<T>.
 */
export function sendSuccess(
  res,
  data = null,
  { statusCode = 200, message, meta } = {},
) {
  const payload = { success: true, data };
  if (message) payload.message = message;
  if (meta) payload.meta = meta;
  return res.status(statusCode).json(payload);
}

export function sendError(
  res,
  { statusCode = 500, code = 'INTERNAL_ERROR', message = 'Internal server error', details = [] },
) {
  return res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(details.length ? { details } : {}),
    },
    ...(res.req?.requestId ? { requestId: res.req.requestId } : {}),
  });
}
