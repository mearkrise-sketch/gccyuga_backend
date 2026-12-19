import * as adminAuthService from '../services/adminAuthService.js';

export async function signIn(req, res, next) {
  try {
    const result = await adminAuthService.signIn(req, res, req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function signOut(req, res, next) {
  try {
    res.json(await adminAuthService.signOut(req, res));
  } catch (err) {
    next(err);
  }
}

export async function session(req, res, next) {
  try {
    res.json(await adminAuthService.getSession(req));
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    res.json(await adminAuthService.forgotPassword(req, req.body));
  } catch (err) {
    next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    res.json(await adminAuthService.resetPassword(req, req.body));
  } catch (err) {
    next(err);
  }
}

export async function getInvite(req, res, next) {
  try {
    res.json(await adminAuthService.getInvite(req, req.params.token));
  } catch (err) {
    next(err);
  }
}

export async function invitePassword(req, res, next) {
  try {
    res.json(await adminAuthService.inviteSetPassword(req, req.params.token, req.body));
  } catch (err) {
    next(err);
  }
}

export async function inviteTotp(req, res, next) {
  try {
    res.json(await adminAuthService.inviteTotp(req, req.params.token));
  } catch (err) {
    next(err);
  }
}

export async function inviteVerify(req, res, next) {
  try {
    res.json(await adminAuthService.inviteVerifyTotp(req, req.params.token, req.body));
  } catch (err) {
    next(err);
  }
}

export async function inviteRecoveryCodes(req, res, next) {
  try {
    res.json(await adminAuthService.inviteRecoveryCodes(req, req.params.token));
  } catch (err) {
    next(err);
  }
}

export async function inviteFinish(req, res, next) {
  try {
    res.json(await adminAuthService.inviteFinish(req, res, req.params.token));
  } catch (err) {
    next(err);
  }
}
