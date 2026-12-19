import * as adminLeadsService from '../services/adminLeadsService.js';

export async function list(req, res, next) {
  try {
    res.json(await adminLeadsService.listLeads(req.query));
  } catch (err) {
    next(err);
  }
}

export async function kpis(req, res, next) {
  try {
    res.json(await adminLeadsService.kpis());
  } catch (err) {
    next(err);
  }
}

export async function get(req, res, next) {
  try {
    res.json(await adminLeadsService.getLead(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function remove(req, res, next) {
  try {
    res.json(await adminLeadsService.deleteLead(req, req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function listUpdates(req, res, next) {
  try {
    res.json({ updates: await adminLeadsService.listUpdates(req.params.id) });
  } catch (err) {
    next(err);
  }
}

export async function addUpdate(req, res, next) {
  try {
    res.status(201).json(await adminLeadsService.addUpdate(req, req.params.id, req.body));
  } catch (err) {
    next(err);
  }
}

export async function reportSummary(req, res, next) {
  try {
    res.json(await adminLeadsService.getReportSummary(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function reportDetail(req, res, next) {
  try {
    res.json(await adminLeadsService.getReportDetail(req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function download(req, res, next) {
  try {
    await adminLeadsService.downloadReport(req, res, req.params.id, req.query.format);
  } catch (err) {
    next(err);
  }
}

export async function markEmailed(req, res, next) {
  try {
    res.json(await adminLeadsService.markEmailed(req, req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function unmarkEmailed(req, res, next) {
  try {
    res.json(await adminLeadsService.unmarkEmailed(req, req.params.id));
  } catch (err) {
    next(err);
  }
}
