import { z } from '../openapi/zod.js';

export const DefaultsFunctionSchema = z
  .object({
    functionId: z.string(),
    name: z.string(),
    description: z.string(),
    costFactor: z.number(),
    indiaCostK: z.number(),
    liveShare: z.number(),
    sortOrder: z.number(),
  })
  .openapi('DefaultsFunction');

export const DefaultsCountrySchema = z
  .object({
    countryCode: z.string(),
    name: z.string(),
    tzName: z.string(),
    avgCostK: z.number(),
    isVendorLocation: z.boolean(),
  })
  .openapi('DefaultsCountry');

export const DefaultsDomainMixSchema = z
  .object({
    domain: z.string(),
    functionId: z.string(),
    shareOfEmployeesPct: z.number(),
    gccSharePct: z.number(),
  })
  .openapi('DefaultsDomainMix');

export const DefaultsShiftRuleSchema = z
  .object({
    gapMinHours: z.number(),
    gapMaxHours: z.number().nullable(),
    basePct: z.number(),
  })
  .openapi('DefaultsShiftRule');

export const DefaultsCoverageAddonSchema = z
  .object({
    coverage: z.enum(['biz', 'ext', '247']),
    addonPct: z.number(),
  })
  .openapi('DefaultsCoverageAddon');

export const DefaultsCurrentResponseSchema = z
  .object({
    version: z.number().int().openapi({ example: 1 }),
    effectiveFrom: z.string().openapi({ example: '2026-12-11' }),
    overheadPct: z.number().openapi({ example: 12 }),
    vendorMarginPct: z.number().openapi({ example: 30 }),
    phVendorFactor: z.number().openapi({ example: 1.5 }),
    thresholdPartner: z.number().int().openapi({ example: 25 }),
    thresholdTwoCities: z.number().int().openapi({ example: 75 }),
    thresholdHub: z.number().int().openapi({ example: 300 }),
    functions: z.array(DefaultsFunctionSchema),
    countries: z.array(DefaultsCountrySchema),
    domainMix: z.array(DefaultsDomainMixSchema),
    shiftRules: z.array(DefaultsShiftRuleSchema),
    coverageAddons: z.array(DefaultsCoverageAddonSchema),
  })
  .openapi('DefaultsCurrentResponse');
