import assert from "node:assert/strict";
import { before, test } from "node:test";

import { handleLengthConverter } from "../build/lengthconverter.js";
import { handleTemperatureConverter } from "../build/temperatureconverter.js";
import { handleVolumeConverter } from "../build/volumeconverter.js";
import { handleWeightConverter } from "../build/weightconverter.js";

const VALUE = 100;

// Size of each unit in meters, grams and liters
const LENGTHS = {
  mm: 0.001,
  cm: 0.01,
  dm: 0.1,
  m: 1,
  km: 1000,
  in: 0.0254,
  ft: 0.3048,
  mi: 1609.344,
  yd: 0.9144,
};
const WEIGHTS = { g: 1, kg: 1000, oz: 28.349523, lb: 453.59237 };
const VOLUMES = { ml: 0.001, l: 1, gal: 3.785412 };

// kelvin = value * factor + offset
const TEMPERATURES = {
  c: { symbol: "°C", factor: 1, offset: 273.15 },
  f: { symbol: "°F", factor: 5 / 9, offset: (459.67 * 5) / 9 },
  k: { symbol: "K", factor: 1, offset: 0 },
  r: { symbol: "°R", factor: 5 / 9, offset: 0 },
  é: { symbol: "°Ré", factor: 5 / 4, offset: 273.15 },
};

before(() => {
  console.log = () => {};
});

async function convert(handler, commandName, source, target) {
  let response;
  const strings = { source, target };
  await handler({
    commandName,
    isChatInputCommand: () => true,
    deferReply: async () => {},
    editReply: async ({ content }) => {
      response = content;
    },
    options: {
      getBoolean: () => null,
      getNumber: () => VALUE,
      getString: (name) => strings[name],
    },
  });
  return response;
}

function assertConversion(response, sourceUnit, targetUnit, expected) {
  const match = response.match(
    /^(-?[\d.]+) ?(\S+) = (-?[\d.]+(?:e[-+]\d+)?) ?(\S+)$/,
  );
  assert.ok(match, `Unexpected response: ${response}`);
  const [, value, source, result, target] = match;
  assert.equal(Number(value), VALUE);
  assert.equal(source, sourceUnit);
  assert.equal(target, targetUnit);
  assert.ok(
    Math.abs(Number(result) - expected) <= Math.abs(expected) * 0.001,
    `${response} (expected about ${expected})`,
  );
}

for (const [commandName, handler, units] of [
  ["lengths", handleLengthConverter, LENGTHS],
  ["weights", handleWeightConverter, WEIGHTS],
  ["volumes", handleVolumeConverter, VOLUMES],
]) {
  for (const source of Object.keys(units)) {
    for (const target of Object.keys(units)) {
      test(`/${commandName} converts ${source} to ${target}`, async () => {
        assertConversion(
          await convert(handler, commandName, source, target),
          source,
          target,
          (VALUE * units[source]) / units[target],
        );
      });
    }
  }
}

for (const [source, from] of Object.entries(TEMPERATURES)) {
  for (const [target, to] of Object.entries(TEMPERATURES)) {
    test(`/temperature converts ${from.symbol} to ${to.symbol}`, async () => {
      const kelvin = VALUE * from.factor + from.offset;
      assertConversion(
        await convert(
          handleTemperatureConverter,
          "temperature",
          source,
          target,
        ),
        from.symbol,
        to.symbol,
        (kelvin - to.offset) / to.factor,
      );
    });
  }
}
