import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import mongoose from 'mongoose';

import {
  AiAnalysis,
  MaintenanceLog,
  Notification,
  PressureLog,
  TreadRecord,
  Tyre,
  User,
  Vehicle,
} from '../src/models/index.js';
import { assertOwnership, scopedFilter } from '../src/utils/accessGuard.js';
import { computeVehicleTyreSummary } from '../src/services/vehicle.service.js';

const uid = new mongoose.Types.ObjectId();
const otherUid = new mongoose.Types.ObjectId();
const vid = new mongoose.Types.ObjectId();
const tid = new mongoose.Types.ObjectId();

describe('Mongoose schema validation', () => {
  it('validates User phone, email, profileImage URL, and hides passwordHash', () => {
    const valid = new User({
      name: 'Gokul Kumar',
      email: 'gokul@example.com',
      passwordHash: '$2a$12$hashed',
      phoneNumber: '+919876543210',
      profileImage: { url: 'https://example.com/avatar.png' },
    });
    assert.equal(valid.validateSync(), undefined);
    assert.equal(valid.toJSON().passwordHash, undefined);

    const invalid = new User({
      name: 'G',
      email: 'not-email',
      passwordHash: 'x',
      phoneNumber: 'abc',
      profileImage: { url: 'ftp://invalid.example/pic.png' },
    });
    const err = invalid.validateSync();
    assert.ok(err.errors.name);
    assert.ok(err.errors.email);
    assert.ok(err.errors.phoneNumber);
    assert.ok(err.errors['profileImage.url']);
  });

  it('validates Vehicle virtual aliases, fuelType, image URL, and mileage bounds', () => {
    const vehicle = new Vehicle({
      userId: uid,
      name: 'Highway Sedan',
      make: 'Honda',
      model: 'Civic',
      year: 2023,
      plate: 'TN37AB1234',
      vehicleType: 'sedan',
      fuelType: 'hybrid',
      image: { url: 'https://res.cloudinary.com/demo/image/upload/civic.webp' },
      odometerKm: 24850,
    });
    assert.equal(vehicle.validateSync(), undefined);
    assert.equal(String(vehicle.ownerId), String(uid));
    assert.equal(vehicle.registrationNumber, 'TN37AB1234');
    assert.equal(vehicle.currentMileage, 24850);
    assert.equal(vehicle.fuelType, 'hybrid');

    const badVehicle = new Vehicle({
      userId: uid,
      name: 'Bad Car',
      make: 'Test',
      model: 'X',
      year: 2023,
      fuelType: 'nuclear',
      image: { url: 'ftp://invalid.example/car.jpg' },
    });
    const err = badVehicle.validateSync();
    assert.ok(err.errors.fuelType);
    assert.ok(err.errors['image.url']);
  });

  it('supports 4+ tyres including multi-axle, category, lifespan, and spare positions', () => {
    for (const pos of ['FL', 'FR', 'RL', 'RR', 'RL_OUTER', 'SPARE', 'SPARE_2']) {
      const tyre = new Tyre({
        userId: uid,
        vehicleId: vid,
        position: pos,
        brand: 'Michelin',
        category: pos.startsWith('SPARE') ? 'spare_compact' : 'all_season',
        expectedLifespanKm: 60000,
        serialNumber: `SN-${pos}`,
      });
      assert.equal(tyre.validateSync(), undefined);
    }

    const badCategory = new Tyre({
      userId: uid,
      vehicleId: vid,
      position: 'FL',
      brand: 'Michelin',
      category: 'invalid_category',
    });
    assert.ok(badCategory.validateSync().errors.category);
  });

  it('validates PressureLog measurement units and defaults pressureValue', () => {
    const log = new PressureLog({
      userId: uid,
      vehicleId: vid,
      tyreId: tid,
      pressurePsi: 32,
      measurementUnit: 'PSI',
      targetPsiSnapshot: 33,
      deviationPct: -3.0,
      odometerKm: 24850,
      status: 'safe',
    });
    assert.equal(log.validateSync(), undefined);
    assert.equal(log.pressureValue, 32);
    assert.equal(log.pressureStatus, 'safe');
  });

  it('validates TreadRecord bounds and URL format', () => {
    const valid = new TreadRecord({
      userId: uid,
      vehicleId: vid,
      tyreId: tid,
      treadDepthMm: 5.8,
      wearPercentage: 34.4,
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/tread.webp',
    });
    assert.equal(valid.validateSync(), undefined);

    const invalid = new TreadRecord({
      userId: uid,
      vehicleId: vid,
      tyreId: tid,
      treadDepthMm: -1,
      wearPercentage: 120,
      imageUrl: 'javascript:alert(1)',
    });
    const err = invalid.validateSync();
    assert.ok(err.errors.treadDepthMm);
    assert.ok(err.errors.wearPercentage);
    assert.ok(err.errors.imageUrl);
  });

  it('validates AiAnalysis confidenceScore, damage bbox, and condition enum', () => {
    const valid = new AiAnalysis({
      userId: uid,
      vehicleId: vid,
      tyreId: tid,
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/scan.webp',
      detectedDamage: [
        { type: 'uneven_wear', severity: 'low', confidence: 0.76, bbox: [10, 20, 100, 80] },
      ],
      treadCondition: 'good',
      confidenceScore: 0.87,
    });
    assert.equal(valid.validateSync(), undefined);

    const invalid = new AiAnalysis({
      userId: uid,
      vehicleId: vid,
      tyreId: tid,
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/scan.webp',
      detectedDamage: [{ type: 'crack', confidence: 0.9, bbox: [1, 2] }],
      confidenceScore: 1.5,
    });
    const err = invalid.validateSync();
    assert.ok(err.errors.confidenceScore);
    assert.ok(err.errors['detectedDamage.0.bbox']);
  });

  it('validates MaintenanceLog and Notification schemas', () => {
    const maint = new MaintenanceLog({
      userId: uid,
      vehicleId: vid,
      type: 'rotation',
      odometerKm: 20000,
      cost: 1200,
    });
    assert.equal(maint.validateSync(), undefined);
    assert.equal(maint.serviceCost, 1200);

    const notif = new Notification({
      userId: uid,
      type: 'pressure_alert',
      title: 'Low pressure on FL',
      description: 'Inflate to 33 PSI before driving.',
      severity: 'warning',
    });
    assert.equal(notif.validateSync(), undefined);
    assert.equal(notif.isRead, false);
  });
});

describe('Access control helpers', () => {
  it('scopes queries to userId and blocks cross-user record access', () => {
    const user = { id: String(uid), role: 'user' };
    const admin = { id: String(otherUid), role: 'admin' };

    assert.deepEqual(scopedFilter(user, { isArchived: false }), {
      isArchived: false,
      userId: String(uid),
    });
    assert.deepEqual(scopedFilter(admin, { isArchived: false }), {
      isArchived: false,
    });

    assert.throws(
      () => assertOwnership({ userId: otherUid }, user, 'Vehicle'),
      (err) => err.statusCode === 403,
    );
    assert.doesNotThrow(() =>
      assertOwnership({ userId: otherUid }, admin, 'Vehicle'),
    );
  });

  it('computes per-vehicle health percentage and tyres needing attention', () => {
    const summary = computeVehicleTyreSummary([
      { position: 'FL', currentTreadMm: 6.0, lastPressurePsi: 33, targetPressurePsi: 33 },
      { position: 'FR', currentTreadMm: 2.5, lastPressurePsi: 29, targetPressurePsi: 33 },
      { position: 'RL', currentTreadMm: 1.5, lastPressurePsi: 32, targetPressurePsi: 32 },
      { position: 'SPARE', currentTreadMm: 1.0, lastPressurePsi: 20, targetPressurePsi: 60 },
    ]);
    assert.equal(summary.activeTyreCount, 4);
    assert.equal(summary.tyresNeedingAttention, 2); // FR + RL (SPARE excluded)
    assert.equal(summary.healthScore, 48); // 100 - 12 - 10 - 30
  });
});
