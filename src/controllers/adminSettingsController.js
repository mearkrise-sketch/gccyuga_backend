import * as adminSettingsService from '../services/adminSettingsService.js';

export async function get(req, res, next) {
  try {
    res.json(await adminSettingsService.getSettings());
  } catch (err) {
    next(err);
  }
}

export async function put(req, res, next) {
  try {
    res.json(await adminSettingsService.putSettings(req, req.body));
  } catch (err) {
    next(err);
  }
}

export async function testAi(req, res, next) {
  try {
    res.json(await adminSettingsService.testAi(req));
  } catch (err) {
    next(err);
  }
}

export async function getDefaults(req, res, next) {
  try {
    res.json(await adminSettingsService.getDefaults());
  } catch (err) {
    next(err);
  }
}

export async function postDefaults(req, res, next) {
  try {
    res.status(201).json(await adminSettingsService.createDefaults(req, req.body));
  } catch (err) {
    next(err);
  }
}

export async function uploadTemplate(req, res, next) {
  try {
    res.json(await adminSettingsService.uploadReportTemplate(req, req.file));
  } catch (err) {
    next(err);
  }
}
