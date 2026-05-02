import * as financeService from './owner-finance.service.js';

export async function getFinanceReport(req, res, next) {
  try {
    const data = await financeService.getFinanceReport(
      req.user.sub,
      req.query,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getFeePlans(req, res, next) {
  try {
    const data = await financeService.getFeePlans(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function calculateFees(req, res, next) {
  try {
    const data = financeService.calculateFees(req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function upgradePlan(req, res, next) {
  try {
    const data = await financeService.upgradePlan(
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getFeeHistory(req, res, next) {
  try {
    const data = await financeService.getFeeHistory(
      req.user.sub,
      req.query,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function upgradePlanWithWallet(req, res, next) {
  try {
    const data = await financeService.upgradePlanWithWallet(
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getWallet(req, res, next) {
  try {
    const data = await financeService.getWallet(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listWithdrawals(req, res, next) {
  try {
    const data = await financeService.listWithdrawals(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function createWithdrawalRequest(req, res, next) {
  try {
    const data = await financeService.createWithdrawalRequest(
      req.user.sub,
      req.body,
    );
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}
