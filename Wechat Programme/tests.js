"use strict";

const assert = require("node:assert/strict");
const Engine = require("./utils/calculator.js");

function close(actual, expected, tolerance = 0.001) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} should be close to ${expected}`);
}

const greenTier = Engine.tieredPoints(20050, [5, 4.5, 4]);
assert.equal(greenTier.units, 200);
assert.deepEqual(greenTier.unitParts, [150, 50, 0]);
assert.equal(greenTier.total, 975);

assert.equal(Engine.tieredPoints(999, [4, 3.5, 3]).units, 9);
assert.equal(Engine.vehicleCoefficient("passenger", 60), 1.15);
assert.equal(Engine.vehicleCoefficient("passenger", 61), 1.15);
assert.equal(Engine.vehicleCoefficient("heavy_31_plus", 281), 4);

const cap = Engine.applyCap(900, 2500, 4100, 3000, 4500);
assert.equal(cap.finalPoints, 400);
assert.equal(cap.deducted, 500);

const vehicle = Engine.calculate("vehicle", {
  year: 1, vehicleType: "heavy_31_plus", vehicleCount: 120, stackPower: 240, motorPower: 400,
  rangeKm: 650, coldChain: false, hydrogenConsumption: 9.2, stackDensity: 4.1,
  systemDensity: 460, coldStartTemp: -35, warrantyYears: 5, warrantyKm: 240000,
  hydrogenQuality: true, domestic: true, totalHydrogen: 1850, renewableHydrogen: 1100,
  highwayHydrogen: 600, cityHistory: 450
});
assert.equal(vehicle.eligible, true);
close(vehicle.metrics.coefficient, 3.47);
close(vehicle.calculatedBeforeEligibility, 532.29);
close(vehicle.finalPoints, 532.29);
assert.equal(vehicle.subsidy, 42583200);

const chemicals = Engine.calculate("green_chemicals", {
  year: 1, productType: "ammonia", renewableHydrogen: 20050, cityHydrogen: 28500,
  domestic: true, designCapacity: 120000, hydrogenCapacity: 24000, actualProduction: 80000,
  actualSales: 76000, hydrogenPrice: 23.5, supplyAgreement: true, electrolyserType: "alkaline",
  electrolyserEnergy: 4.8, rampRate: 1.5, minLoad: 28, maxLoad: 112, cityHistory: 300,
  nationalHistory: 600
});
assert.equal(chemicals.eligible, true);
assert.equal(chemicals.rawPoints, 975);
assert.equal(chemicals.finalPoints, 975);
assert.equal(chemicals.subsidy, 78000000);

const replacementFail = Engine.calculate("chemical_replacement", {
  year: 4, renewableHydrogen: 1000, totalHydrogen: 10000, cityHydrogen: 5000,
  domestic: true, completedProject: true, hydrogenCapacity: 10000, stableChannels: true,
  electrolyserType: "pem", electrolyserEnergy: 4.7, rampRate: 12
});
assert.equal(replacementFail.metrics.requiredRatio, 12);
assert.equal(replacementFail.eligible, false);
assert.equal(replacementFail.finalPoints, 0);

const metallurgy = Engine.calculate("metallurgy", {
  year: 1, cleanHydrogen: 18000, renewableHydrogen: 7500, cityHydrogen: 26000,
  recognizedHydrogen: true, domestic: true, hydrogenContent: 62, oreType: "general",
  metallizationRate: 93.5, designCapacity: 500000, hydrogenCapacity: 18000,
  actualProduction: 380000, projectReady: true, supplyAgreement: true,
  renewablePrice: 24.5, byproductPrice: 14
});
assert.equal(metallurgy.eligible, true);
assert.equal(metallurgy.metrics.renewableUnits, 75);
assert.equal(metallurgy.metrics.renewableBonus, 112.5);
assert.equal(metallurgy.rawPoints, 547.5);

const customReward = Engine.calculate("vehicle", {
  year: 1, vehicleType: "passenger", vehicleCount: 1, stackPower: 60, motorPower: 100,
  rangeKm: 350, coldChain: false, hydrogenConsumption: 1.5, stackDensity: 3.5,
  systemDensity: 400, coldStartTemp: -30, warrantyYears: 8, warrantyKm: 120000,
  hydrogenQuality: true, domestic: true, totalHydrogen: 0, renewableHydrogen: 0,
  highwayHydrogen: 0, cityHistory: 0, rewardPerPointWan: 10
});
assert.equal(customReward.finalPoints, 1.15);
assert.equal(customReward.rewardPerPointWan, 10);
assert.equal(customReward.subsidy, 115000);

const innovationPower = Engine.calculate("innovation", {
  year: 1, innovationMode: "power", innovationType: "rail", powerSystemType: "fuel_cell",
  quantity: 3, systemPower: 2000, drivePower: 6000, coldStartTemp: -35, degradation: 8,
  powerProjectReady: true, powerHydrogenResources: true, domestic: true, rewardPerPointWan: 10
});
assert.equal(innovationPower.eligible, true);
assert.equal(innovationPower.metrics.unitCap, 10);
assert.equal(innovationPower.metrics.pointsPerUnit, 10);
assert.equal(innovationPower.finalPoints, 30);
assert.equal(innovationPower.subsidy, 3000000);

const innovationIndustry = Engine.calculate("innovation", {
  year: 1, innovationMode: "hydrogen", industryType: "electronics",
  renewableHydrogen: 20050, cityHydrogen: 30000, hydrogenPurity: 99.9999,
  hydrogenPrice: 24, renewableSource: true, industryProjectReady: true,
  industryHydrogenResources: true, salesMatched: true, domestic: true,
  cityHistory: 300, nationalHistory: 500, rewardPerPointWan: 6.5
});
assert.equal(innovationIndustry.eligible, true);
assert.equal(innovationIndustry.calculatedBeforeEligibility, 775);
assert.equal(innovationIndustry.finalPoints, 700);
assert.equal(innovationIndustry.rewardPerPointWan, 6.5);
assert.equal(innovationIndustry.subsidy, 45500000);

console.log("All policy engine tests passed.");
