import * as reportService from './report.service.js';

export async function createReport(req, res, next) {
  try {
    const data = await reportService.createReport(req.user.sub, req.body);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}
