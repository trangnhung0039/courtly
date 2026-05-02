import * as adminService from './admin.service.js';

export async function getDashboard(req, res, next) {
  try {
    const data = await adminService.getDashboard();
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listOwnerVerifications(req, res, next) {
  try {
    const { page, limit, status, search } = req.query;
    const result = await adminService.listOwnerVerifications({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      status,
      search,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getOwnerVerification(req, res, next) {
  try {
    const data = await adminService.getOwnerVerification(req.params.id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function reviewOwnerVerification(req, res, next) {
  try {
    const data = await adminService.reviewOwnerVerification(
      req.params.id,
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

// ─── Branch Approval ────────────────────────────────────

export async function listBranches(req, res, next) {
  try {
    const { page, limit, status, search } = req.query;
    const result = await adminService.listBranches({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      status,
      search,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getBranch(req, res, next) {
  try {
    const data = await adminService.getBranch(req.params.id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function reviewBranch(req, res, next) {
  try {
    const data = await adminService.reviewBranch(
      req.params.id,
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

// ─── Bank Account Verification ──────────────────────────

export async function listBankAccounts(req, res, next) {
  try {
    const { page, limit, status, search } = req.query;
    const result = await adminService.listBankAccounts({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      status,
      search,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getBankAccount(req, res, next) {
  try {
    const data = await adminService.getBankAccount(req.params.id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function reviewBankAccount(req, res, next) {
  try {
    const data = await adminService.reviewBankAccount(
      req.params.id,
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listOwnerWithdrawals(req, res, next) {
  try {
    const { page, limit, status, search } = req.query;
    const result = await adminService.listOwnerWithdrawals({
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      status,
      search,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getOwnerWithdrawal(req, res, next) {
  try {
    const data = await adminService.getOwnerWithdrawal(req.params.id);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function reviewOwnerWithdrawal(req, res, next) {
  try {
    const data = await adminService.reviewOwnerWithdrawal(
      req.params.id,
      req.user.sub,
      req.body,
    );
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listCustomers(req, res, next) {
  try {
    const { page, limit, search, status } = req.query;
    const result = await adminService.listUsers({
      role: 'CUSTOMER',
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search,
      status,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getCustomer(req, res, next) {
  try {
    const data = await adminService.getUser(req.params.id, 'CUSTOMER');
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function lockCustomer(req, res, next) {
  try {
    const data = await adminService.lockUser(req.params.id, 'CUSTOMER', req.body);
    res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function listOwners(req, res, next) {
  try {
    const { page, limit, search, status } = req.query;
    const result = await adminService.listUsers({
      role: 'OWNER',
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      search,
      status,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getOwner(req, res, next) {
  try {
    const data = await adminService.getUser(req.params.id, 'OWNER');
    res.json({ data });
  } catch (err) {
    next(err);
  }
}
