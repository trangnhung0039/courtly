import * as manageService from './admin-manage.service.js';

// ─── Rankings ──────────────────────────────────────────

export async function getCustomerRankings(req, res, next) {
  try {
    const result = await manageService.getCustomerRankings(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function adjustCustomerPoints(req, res, next) {
  try {
    const data = await manageService.adjustCustomerPoints(
      req.params.userId,
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getOwnerRankings(req, res, next) {
  try {
    const result = await manageService.getOwnerRankings(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

// ─── Reports ───────────────────────────────────────────

export async function listReports(req, res, next) {
  try {
    const result = await manageService.listReports(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function handleReport(req, res, next) {
  try {
    const data = await manageService.handleReport(
      req.params.id,
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

// ─── Courts ────────────────────────────────────────────

export async function listCourtsAdmin(req, res, next) {
  try {
    const result = await manageService.listCourtsAdmin(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function toggleCourtLock(req, res, next) {
  try {
    const data = await manageService.toggleCourtLock(
      req.params.id,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

// ─── Reviews ───────────────────────────────────────────

export async function listReviewsAdmin(req, res, next) {
  try {
    const result = await manageService.listReviewsAdmin(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function toggleReviewHidden(req, res, next) {
  try {
    const data = await manageService.toggleReviewHidden(
      req.params.id,
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

// ─── Income Stats ──────────────────────────────────────

export async function getIncomeStats(req, res, next) {
  try {
    const result = await manageService.getIncomeStats(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

// ─── Payments ──────────────────────────────────────────

export async function listPaymentsAdmin(req, res, next) {
  try {
    const result = await manageService.listPaymentsAdmin(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function approvePaymentAdmin(req, res, next) {
  try {
    const result = await manageService.approvePaymentAdmin(req.params.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function cancelPaymentAdmin(req, res, next) {
  try {
    const result = await manageService.cancelPaymentAdmin(req.params.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}


