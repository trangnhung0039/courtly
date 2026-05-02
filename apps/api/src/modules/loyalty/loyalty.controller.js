import * as loyaltyService from './loyalty.service.js';

export async function getLoyaltyDashboard(req, res, next) {
  try {
    const data = await loyaltyService.getLoyaltyDashboard(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getLoyaltyPointsPage(req, res, next) {
  try {
    const { page, limit } = req.query;
    const result = await loyaltyService.getLoyaltyPointsPage(req.user.sub, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getPointsHistory(req, res, next) {
  try {
    const { page, limit } = req.query;
    const result = await loyaltyService.getPointsHistory(req.user.sub, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getReputation(req, res, next) {
  try {
    const data = await loyaltyService.getReputation(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function redeemPoints(req, res, next) {
  try {
    const data = await loyaltyService.redeemPoints(
      req.user.sub,
      req.params.id,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
