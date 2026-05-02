import * as courtService from './court.service.js';

export async function listCourts(req, res, next) {
  try {
    const data = await courtService.listCourts(req.params.branchId);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function createCourt(req, res, next) {
  try {
    const data = await courtService.createCourt(req.params.branchId, req.user.sub, req.body);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateCourt(req, res, next) {
  try {
    const data = await courtService.updateCourt(
      req.params.branchId,
      req.params.id,
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateCourtStatus(req, res, next) {
  try {
    const data = await courtService.updateCourtStatus(
      req.params.branchId,
      req.params.id,
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getSchedule(req, res, next) {
  try {
    const data = await courtService.getSchedule(
      req.params.branchId,
      req.params.id,
      req.query.date,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function manageMaintenance(req, res, next) {
  try {
    const data = await courtService.manageMaintenance(
      req.params.branchId,
      req.params.id,
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
