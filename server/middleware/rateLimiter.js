/**
 * In-Memory Sliding Window Rate Limiter Middleware
 * Free, lightweight, zero external dependencies
 */

export function createRateLimiter({
  windowMs = 15 * 60 * 1000, // 15 minutes
  max = 100, // Limit each IP to 100 requests per window
  message = 'Too many requests from this IP, please try again later.'
} = {}) {
  const requests = new Map();

  // Periodic cleanup of stale IP records every 5 minutes
  setInterval(() => {
    const now = Date.now();
    for (const [ip, data] of requests.entries()) {
      if (now - data.startTime > windowMs) {
        requests.delete(ip);
      }
    }
  }, 5 * 60 * 1000).unref();

  return (req, res, next) => {
    const ip = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress || '127.0.0.1';
    const now = Date.now();

    let clientData = requests.get(ip);

    if (!clientData || now - clientData.startTime > windowMs) {
      clientData = {
        count: 1,
        startTime: now
      };
      requests.set(ip, clientData);
    } else {
      clientData.count++;
    }

    const remaining = Math.max(0, max - clientData.count);
    const resetTime = Math.ceil((clientData.startTime + windowMs - now) / 1000);

    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', remaining);
    res.setHeader('X-RateLimit-Reset', resetTime);

    if (clientData.count > max) {
      return res.status(429).json({
        success: false,
        message,
        retryAfter: resetTime
      });
    }

    next();
  };
}

// Preset rate limiters for different application endpoints
export const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many authentication attempts. Please try again in 15 minutes.'
});

export const orderLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: 'Order submission limit reached. Please wait a few minutes before placing another order.'
});

export const trackingLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: 'Tracking request limit exceeded. Please wait a moment before querying again.'
});

export const generalLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 400,
  message: 'Too many requests. Please slow down.'
});

