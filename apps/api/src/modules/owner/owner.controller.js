import * as ownerService from './owner.service.js';

export async function submitVerification(req, res, next) {
  try {
    const data = await ownerService.submitVerification(req.user.sub, req.body);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getVerification(req, res, next) {
  try {
    const data = await ownerService.getVerification(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateVerification(req, res, next) {
  try {
    const data = await ownerService.updateVerification(req.user.sub, req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getVerificationStatus(req, res, next) {
  try {
    const data = await ownerService.getVerificationStatus(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function verifyPhone(req, res, next) {
  try {
    const data = await ownerService.verifyPhone(
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getBankAccount(req, res, next) {
  try {
    const data = await ownerService.getBankAccount(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function upsertBankAccount(req, res, next) {
  try {
    const data = await ownerService.upsertBankAccount(req.user.sub, req.body);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}
