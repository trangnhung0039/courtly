import * as configService from './admin-config.service.js';
import * as webHomeService from './web-home-config.service.js';

export async function getRevenue(req, res, next) {
  try {
    const data = await configService.getRevenue(req.query);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getLoyaltyConfig(req, res, next) {
  try {
    const data = await configService.getLoyaltyConfig();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateLoyaltyConfig(req, res, next) {
  try {
    const data = await configService.updateLoyaltyConfig(
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getFeeConfig(req, res, next) {
  try {
    const data = await configService.getFeeConfig();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateFeeConfig(req, res, next) {
  try {
    const data = await configService.updateFeeConfig(
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listVouchers(req, res, next) {
  try {
    const result = await configService.listVouchers(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function createVoucher(req, res, next) {
  try {
    const data = await configService.createVoucher(
      req.user.sub,
      req.body,
    );
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function exportRevenue(req, res, next) {
  try {
    const data = await configService.queueRevenueExport(
      req.user.sub,
      req.query,
    );
    res.status(202).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function calculateFees(req, res, next) {
  try {
    const { calculateFees: calc } = await import(
      '../owner/owner-finance.service.js'
    );
    const data = calc(req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getWebHomeConfig(req, res, next) {
  try {
    const data = await webHomeService.getWebHomeConfig();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function putWebHomeConfig(req, res, next) {
  try {
    const data = await webHomeService.saveWebHomeConfig(
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
