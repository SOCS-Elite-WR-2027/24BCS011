import * as vehicleService from '../services/vehicle.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listVehicles = asyncHandler(async (req, res) => {
  const vehicles = await vehicleService.listVehicles(req.user.id);
  sendSuccess(res, vehicles);
});

export const getVehicle = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.getVehicleById(
    req.user.id,
    req.params.vehicleId,
  );
  sendSuccess(res, vehicle);
});

export const createVehicle = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.createVehicle(req.user.id, req.body);
  sendSuccess(res, vehicle, { statusCode: 201, message: 'Vehicle added.' });
});

export const updateVehicle = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.updateVehicle(
    req.user.id,
    req.params.vehicleId,
    req.body,
  );
  sendSuccess(res, vehicle, { message: 'Vehicle updated.' });
});

export const deleteVehicle = asyncHandler(async (req, res) => {
  const result = await vehicleService.archiveVehicle(
    req.user.id,
    req.params.vehicleId,
  );
  sendSuccess(res, result, { message: 'Vehicle archived.' });
});

export const uploadVehicleImage = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.uploadVehicleImage(
    req.user.id,
    req.params.vehicleId,
    req.file,
  );
  sendSuccess(res, vehicle, { message: 'Vehicle image uploaded.' });
});

export const setPrimaryVehicle = asyncHandler(async (req, res) => {
  const vehicle = await vehicleService.setPrimaryVehicle(
    req.user.id,
    req.params.vehicleId,
  );
  sendSuccess(res, vehicle, { message: 'Primary vehicle updated.' });
});
