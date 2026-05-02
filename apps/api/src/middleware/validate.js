export function validate(schemas) {
  return (req, res, next) => {
    const errors = [];

    for (const [key, schema] of Object.entries(schemas)) {
      const result = schema.safeParse(req[key]);
      if (!result.success) {
        errors.push(
          ...result.error.issues.map((issue) => ({
            field: issue.path.join('.'),
            message: issue.message,
          })),
        );
      } else if (key === 'params') {
        // Giữ param từ router cha (vd. branchId khi mount courts dưới /:branchId/courts)
        req.params = { ...req.params, ...result.data };
      } else {
        req[key] = result.data;
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: errors[0].message,
          details: errors,
        },
      });
    }

    next();
  };
}
