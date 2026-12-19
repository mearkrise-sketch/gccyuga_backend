import { setAssessmentCookie } from '../auth/assessmentCookie.js';
import * as assessmentService from '../services/assessmentService.js';
import * as modelService from '../services/modelService.js';
import * as leadService from '../services/leadService.js';
import * as reportService from '../services/reportService.js';
import * as progressService from '../services/progressService.js';

export async function create(req, res, next) {
  try {
    const result = await assessmentService.createAssessment({
      website: req.body.website,
      ip: req.ip,
      userAgent: req.get('user-agent'),
    });
    setAssessmentCookie(res, result.id);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getOne(req, res, next) {
  try {
    res.json(await assessmentService.getAssessmentSummary(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function getProfile(req, res, next) {
  try {
    res.json(await assessmentService.getProfile(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function putProfile(req, res, next) {
  try {
    res.json(await assessmentService.updateProfile(req.params.id, req.body));
  } catch (err) {
    next(err);
  }
}

export async function putInterests(req, res, next) {
  try {
    res.json(await assessmentService.setInterests(req.params.id, req.body.interests));
  } catch (err) {
    next(err);
  }
}

export async function getModel(req, res, next) {
  try {
    res.json(await modelService.getModel(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function putModel(req, res, next) {
  try {
    const result = await modelService.saveModel(req.params.id, req.body);
    res.json({
      rows: result.rows,
      totals: result.totals,
      defaultsVersion: result.defaultsVersion,
    });
  } catch (err) {
    next(err);
  }
}

export async function resetModel(req, res, next) {
  try {
    const result = await modelService.resetModel(req.params.id);
    res.json({
      rows: result.rows,
      totals: result.totals,
      defaultsVersion: result.defaultsVersion,
    });
  } catch (err) {
    next(err);
  }
}

export async function generate(req, res, next) {
  try {
    const result = await reportService.startGenerate(req.params.id);
    res.status(202).json({ reportId: result.reportId });
  } catch (err) {
    next(err);
  }
}

export async function getSummary(req, res, next) {
  try {
    res.json(await reportService.getSummary(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function searchProgress(req, res, next) {
  try {
    await progressService.streamSearchProgress(req, res, req.params.id);
  } catch (err) {
    next(err);
  }
}

export async function generateProgress(req, res, next) {
  try {
    await progressService.streamReportProgress(req, res, req.params.id);
  } catch (err) {
    next(err);
  }
}

export async function createLead(req, res, next) {
  try {
    res.status(201).json(await leadService.createLead(req.params.id, req.body));
  } catch (err) {
    next(err);
  }
}

export async function setCall(req, res, next) {
  try {
    res.json(await leadService.setCall(req.params.leadId, req.body));
  } catch (err) {
    next(err);
  }
}

export async function requestReport(req, res, next) {
  try {
    res.json(await leadService.requestReport(req.params.leadId));
  } catch (err) {
    next(err);
  }
}
