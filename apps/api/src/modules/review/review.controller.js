import * as reviewService from './review.service.js';

export async function createReview(req, res, next) {
  try {
    const data = await reviewService.createReview(req.user.sub, req.body);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listBranchReviews(req, res, next) {
  try {
    const result = await reviewService.listBranchReviews(
      req.params.branchId,
      req.query,
    );
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function listMyReviews(req, res, next) {
  try {
    const { page, limit } = req.query;
    const result = await reviewService.listMyReviews(req.user.sub, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}
