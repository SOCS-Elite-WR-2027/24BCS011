import * as tyreService from '../services/tyre.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listVehicleTyres = asyncHandler(async (req, res) => {
  const includeRetired = req.query.includeRetired === 'true';
  const tyres = await tyreService.listVehicleTyres(
    req.user.id,
    req.params.vehicleId,
    { includeRetired },
  );
  sendSuccess(res, tyres);
});

export const getTyre = asyncHandler(async (req, res) => {
  const tyre = await tyreService.getTyreById(req.user.id, req.params.tyreId);
  sendSuccess(res, tyre);
});

export const createTyre = asyncHandler(async (req, res) => {
  const tyre = await tyreService.createTyre(
    req.user.id,
    req.params.vehicleId,
    req.body,
  );
  sendSuccess(res, tyre, { statusCode: 201, message: 'Tyre registered.' });
});

export const updateTyre = asyncHandler(async (req, res) => {
  const tyre = await tyreService.updateTyre(
    req.user.id,
    req.params.tyreId,
    req.body,
  );
  sendSuccess(res, tyre, { message: 'Tyre updated.' });
});

export const retireTyre = asyncHandler(async (req, res) => {
  const tyre = await tyreService.retireTyre(
    req.user.id,
    req.params.tyreId,
    req.body,
  );
  sendSuccess(res, tyre, { message: 'Tyre retired.' });
});
