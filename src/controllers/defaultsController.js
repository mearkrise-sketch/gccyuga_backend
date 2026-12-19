import { normalizeDefaults } from '../engine/gccModel.js';
import * as defaultsRepository from '../repositories/defaultsRepository.js';

export async function getCurrentDefaults(_req, res, next) {
  try {
    const raw = await defaultsRepository.getCurrent();
    const normalized = normalizeDefaults(raw);
    res.status(200).json({
      version: normalized.version,
      effectiveFrom: normalized.effectiveFrom,
      overheadPct: normalized.overheadPct,
      vendorMarginPct: normalized.vendorMarginPct,
      phVendorFactor: normalized.phVendorFactor,
      thresholdPartner: normalized.thresholdPartner,
      thresholdTwoCities: normalized.thresholdTwoCities,
      thresholdHub: normalized.thresholdHub,
      functions: normalized.functions,
      countries: normalized.countries,
      domainMix: normalized.domainMix,
      shiftRules: normalized.shiftRules,
      coverageAddons: normalized.coverageAddons,
    });
  } catch (err) {
    next(err);
  }
}
