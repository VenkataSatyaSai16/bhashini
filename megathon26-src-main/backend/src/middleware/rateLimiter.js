const requestCounts = new Map();

/**
 * Basic in-memory rate limiting middleware
 */
export const rateLimiter = ({ windowMs = 15 * 60 * 1000, maxRequests = 200 } = {}) => {
  return (req, res, next) => {
    const key = req.ip || req.headers['x-forwarded-for'] || 'client_ip';
    const now = Date.now();

    let record = requestCounts.get(key);
    if (!record || now > record.resetTime) {
      record = { count: 1, resetTime: now + windowMs };
    } else {
      record.count += 1;
    }

    requestCounts.set(key, record);

    if (record.count > maxRequests) {
      return res.status(429).json({
        success: false,
        error: 'TOO_MANY_REQUESTS',
        message: 'Rate limit exceeded. Please wait before sending more requests.'
      });
    }

    next();
  };
};

