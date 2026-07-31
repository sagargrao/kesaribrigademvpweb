const NodeCache = require('node-cache');

// Create cache instances
const cache = new NodeCache({ stdTTL: 300, checkperiod: 120 }); // 5 minutes
const staticCache = new NodeCache({ stdTTL: 3600, checkperiod: 600 }); // 1 hour

// Cache middleware for GET requests
const cacheMiddleware = (duration = 300) => {
  return (req, res, next) => {
    // Only cache GET requests
    if (req.method !== 'GET') {
      return next();
    }

    // Generate cache key from URL and query params
    const key = `${req.originalUrl}`;

    // Check if data is in cache
    const cachedData = cache.get(key);
    if (cachedData) {
      return res.json(cachedData);
    }

    // Store original json method
    const originalJson = res.json.bind(res);

    // Override json method to cache response
    res.json = (data) => {
      // Only cache successful responses
      if (data && data.success !== false) {
        cache.set(key, data, duration);
      }
      return originalJson(data);
    };

    next();
  };
};

// Cache middleware for static data (longer TTL)
const staticCacheMiddleware = (duration = 3600) => {
  return (req, res, next) => {
    if (req.method !== 'GET') {
      return next();
    }

    const key = `static:${req.originalUrl}`;
    const cachedData = staticCache.get(key);

    if (cachedData) {
      return res.json(cachedData);
    }

    const originalJson = res.json.bind(res);
    res.json = (data) => {
      if (data && data.success !== false) {
        staticCache.set(key, data, duration);
      }
      return originalJson(data);
    };

    next();
  };
};

// Clear cache by pattern
const clearCache = (pattern) => {
  const keys = cache.keys();
  keys.forEach(key => {
    if (key.includes(pattern)) {
      cache.del(key);
    }
  });
};

// Clear static cache by pattern
const clearStaticCache = (pattern) => {
  const keys = staticCache.keys();
  keys.forEach(key => {
    if (key.includes(pattern)) {
      staticCache.del(key);
    }
  });
};

// Clear all cache
const clearAllCache = () => {
  cache.flushAll();
  staticCache.flushAll();
};

// Get cache stats
const getCacheStats = () => {
  return {
    cache: cache.getStats(),
    staticCache: staticCache.getStats()
  };
};

module.exports = {
  cache,
  staticCache,
  cacheMiddleware,
  staticCacheMiddleware,
  clearCache,
  clearStaticCache,
  clearAllCache,
  getCacheStats
};
