import * as adminUsersService from '../services/adminUsersService.js';

export async function list(req, res, next) {
  try {
    res.json(await adminUsersService.listUsers(req));
  } catch (err) {
    next(err);
  }
}

export async function create(req, res, next) {
  try {
    res.status(201).json(await adminUsersService.createUser(req, req.body));
  } catch (err) {
    next(err);
  }
}

export async function patch(req, res, next) {
  try {
    res.json(await adminUsersService.patchUser(req, req.params.id, req.body));
  } catch (err) {
    next(err);
  }
}

export async function resendInvite(req, res, next) {
  try {
    res.json(await adminUsersService.resendInvite(req, req.params.id));
  } catch (err) {
    next(err);
  }
}

export async function resetAuthenticator(req, res, next) {
  try {
    res.json(await adminUsersService.resetAuthenticator(req, req.params.id));
  } catch (err) {
    next(err);
  }
}
