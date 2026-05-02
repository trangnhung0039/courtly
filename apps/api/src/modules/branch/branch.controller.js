import * as branchService from './branch.service.js';
import { getWebHomeConfig } from '../admin/web-home-config.service.js';

export async function createDraft(req, res, next) {
  try {
    const data = await branchService.createDraft(req.user.sub, req.body);
    res.status(201).json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateBranch(req, res, next) {
  try {
    const step = req.query.step;
    const data = await branchService.updateBranch(req.params.id, req.user.sub, req.body, step);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function submitBranch(req, res, next) {
  try {
    const data = await branchService.submitBranch(req.params.id, req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getDraft(req, res, next) {
  try {
    const data = await branchService.getDraft(req.params.id, req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getOwnerBranches(req, res, next) {
  try {
    const data = await branchService.getOwnerBranches(req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getBranchById(req, res, next) {
  try {
    const data = await branchService.getBranchById(req.params.id, req.user);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function searchBranches(req, res, next) {
  try {
    const result = await branchService.searchBranches(req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getWebHomeContent(req, res, next) {
  try {
    const data = await getWebHomeConfig();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getMapBranches(req, res, next) {
  try {
    const data = await branchService.getMapBranches(req.query);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function getLocations(req, res, next) {
  try {
    const data = await branchService.getLocations();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function deleteBranch(req, res, next) {
  try {
    const data = await branchService.deleteBranch(req.params.id, req.user.sub);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function updateOwnerBranchStatus(req, res, next) {
  try {
    const data = await branchService.updateOwnerBranchStatus(
      req.params.id,
      req.user.sub,
      req.body.status,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function geocodeSearch(req, res, next) {
  try {
    const data = await branchService.geocodeSearch(req.query.q);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function uploadImages(req, res, next) {
  try {
    if (!req.files?.length) {
      return res.status(400).json({
        error: { code: 'NO_FILES', message: 'Vui lòng chọn ít nhất một ảnh để upload' },
      });
    }
    const data = await branchService.uploadBranchImages(req.params.id, req.user.sub, req.files);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
