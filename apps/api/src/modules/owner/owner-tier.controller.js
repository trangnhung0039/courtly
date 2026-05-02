import * as tierService from './owner-tier.service.js';

export async function getTierInfo(req, res, next) {
  try {
    const data = await tierService.getTierInfo(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getTierHistory(req, res, next) {
  try {
    const data = await tierService.getTierHistory(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getBranding(req, res, next) {
  try {
    const data = await tierService.getBranding(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateBranding(req, res, next) {
  try {
    const data = await tierService.updateBranding(req.user.sub, req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listPromotions(req, res, next) {
  try {
    const data = await tierService.listPromotions(req.user.sub, req.query);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function createPromotion(req, res, next) {
  try {
    const data = await tierService.createPromotion(req.user.sub, req.body);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updatePromotion(req, res, next) {
  try {
    const data = await tierService.updatePromotion(
      req.user.sub,
      req.params.id,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
