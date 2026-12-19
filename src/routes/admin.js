import { Router } from 'express';
import multer from 'multer';
import * as auth from '../controllers/adminAuthController.js';
import * as leads from '../controllers/adminLeadsController.js';
import * as users from '../controllers/adminUsersController.js';
import * as settings from '../controllers/adminSettingsController.js';
import {
  requireAdminSession,
  requireCsrf,
  requireRole,
} from '../middleware/adminAuth.js';
import { authLimiter, inviteAuthLimiter } from '../middleware/rateLimit.js';

const ALLOWED_TEMPLATE_EXT = new Set(['.pptx', '.potx']);
const ALLOWED_TEMPLATE_MIME = new Set([
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.presentationml.template',
  'application/octet-stream', // some browsers send this for pptx/potx
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    const name = String(file.originalname || '').toLowerCase();
    const ext = name.includes('.') ? name.slice(name.lastIndexOf('.')) : '';
    const mime = String(file.mimetype || '').toLowerCase();
    if (!ALLOWED_TEMPLATE_EXT.has(ext)) {
      cb(new Error('TEMPLATE_TYPE: Upload a PowerPoint master (.pptx or .potx)'));
      return;
    }
    if (mime && !ALLOWED_TEMPLATE_MIME.has(mime)) {
      cb(new Error('TEMPLATE_TYPE: Upload a PowerPoint master (.pptx or .potx)'));
      return;
    }
    cb(null, true);
  },
});

const router = Router();

// --- Admin Auth (public) ---
router.post('/auth/sign-in', authLimiter, auth.signIn);
router.post('/auth/forgot-password', authLimiter, auth.forgotPassword);
router.post('/auth/reset-password', authLimiter, auth.resetPassword);
router.get('/auth/invite/:token', inviteAuthLimiter, auth.getInvite);
router.post('/auth/invite/:token/password', inviteAuthLimiter, auth.invitePassword);
router.post('/auth/invite/:token/totp', inviteAuthLimiter, auth.inviteTotp);
router.post('/auth/invite/:token/verify', inviteAuthLimiter, auth.inviteVerify);
router.post('/auth/invite/:token/recovery-codes', inviteAuthLimiter, auth.inviteRecoveryCodes);
router.post('/auth/invite/:token/finish', inviteAuthLimiter, auth.inviteFinish);

// --- Admin Auth (session) ---
router.get('/auth/session', requireAdminSession, auth.session);
router.post('/auth/sign-out', requireAdminSession, requireCsrf, auth.signOut);

const authed = [requireAdminSession, requireCsrf];
const adminOnly = [...authed, requireRole('admin')];
const staff = [...authed, requireRole('admin', 'member')];

// --- Leads (Member + Admin) ---
router.get('/leads', ...staff, leads.list);
router.get('/leads/kpis', ...staff, leads.kpis);
router.get('/leads/:id', ...staff, leads.get);
router.delete('/leads/:id', ...adminOnly, leads.remove);
router.get('/leads/:id/updates', ...staff, leads.listUpdates);
router.post('/leads/:id/updates', ...staff, leads.addUpdate);

router.get('/reports/:id/summary', ...staff, leads.reportSummary);
router.get('/reports/:id/detail', ...staff, leads.reportDetail);
router.get('/reports/:id/download', ...staff, leads.download);
router.post('/reports/:id/mark-emailed', ...staff, leads.markEmailed);
router.delete('/reports/:id/mark-emailed', ...staff, leads.unmarkEmailed);

// --- Users (Admin) ---
router.get('/users', ...adminOnly, users.list);
router.post('/users', ...adminOnly, users.create);
router.patch('/users/:id', ...adminOnly, users.patch);
router.post('/users/:id/resend-invite', ...adminOnly, users.resendInvite);
router.post('/users/:id/reset-authenticator', ...adminOnly, users.resetAuthenticator);

// --- Settings (Admin) ---
router.get('/settings', ...adminOnly, settings.get);
router.put('/settings', ...adminOnly, settings.put);
router.post('/settings/test-ai', ...adminOnly, settings.testAi);
router.get('/defaults', ...adminOnly, settings.getDefaults);
router.post('/defaults', ...adminOnly, settings.postDefaults);
router.post(
  '/settings/report-template',
  ...adminOnly,
  upload.single('file'),
  settings.uploadTemplate,
);

export default router;
