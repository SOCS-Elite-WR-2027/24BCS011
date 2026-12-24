import * as pressureService from '../services/pressure.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const logPressure = asyncHandler(async (req, res) => {
  const log = await pressureService.logPressure(
    req.user.id,
    req.params.tyreId,
    req.body,
  );
  sendSuccess(res, log, { statusCode: 201, message: 'Pressure recorded.' });
});

export const logBulkPressure = asyncHandler(async (req, res) => {
  const logs = await pressureService.logBulkPressure(
    req.user.id,
    req.params.vehicleId,
    req.body,
  );
  sendSuccess(res, logs, {
    statusCode: 201,
    message: 'Bulk pressure check recorded.',
  });
});

export const listPressureLogs = asyncHandler(async (req, res) => {
  const { items, meta } = await pressureService.listPressureLogs(
    req.user.id,
    req.params.tyreId,
    req.query,
  );
  sendSuccess(res, items, { meta });
});

export const deletePressureLog = asyncHandler(async (req, res) => {
  const result = await pressureService.deletePressureLog(
    req.user.id,
    req.params.id,
  );
  sendSuccess(res, result, { message: 'Pressure log deleted.' });
});
