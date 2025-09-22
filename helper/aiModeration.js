const axios = require('axios');

// Structured JSON logger
const logger = {
  log(level, message, meta = {}) {
    try {
      const entry = {
        ts: new Date().toISOString(),
        level,
        message,
        ...meta
      };
      const payload = JSON.stringify(entry);
      if (level === 'error' || level === 'warn') console.error(payload);
      else console.info(payload);
    } catch (err) {
      console.error(JSON.stringify({
        ts: new Date().toISOString(),
        level: 'error',
        message: 'logger failure',
        err: (err && err.message) || err
      }));
    }
  },
  info(msg, meta) { this.log('info', msg, meta); },
  warn(msg, meta) { this.log('warn', msg, meta); },
  error(msg, meta) { this.log('error', msg, meta); }
};

// TTL cache with periodic cleanup
const moderationCache = new Map();
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 giờ
const CACHE_CLEANUP_INTERVAL = 60 * 60 * 1000; // 1 giờ

function setCache(key, value, ttl = CACHE_TTL) {
  moderationCache.set(key, { value, expiresAt: Date.now() + ttl });
  logger.info('cache.set', { key, ttl });
}

function getCache(key) {
  const entry = moderationCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    moderationCache.delete(key);
    logger.info('cache.expired', { key });
    return null;
  }
  logger.info('cache.hit', { key });
  return entry.value;
}

function cleanupCache() {
  const now = Date.now();
  for (const [key, entry] of moderationCache.entries()) {
    if (entry.expiresAt <= now) {
      moderationCache.delete(key);
      logger.info('cache.cleanup.removed', { key });
    }
  }
  logger.info('cache.cleanup.completed', { size: moderationCache.size });
}

const _cleanup = setInterval(cleanupCache, CACHE_CLEANUP_INTERVAL);
if (typeof _cleanup.unref === 'function') _cleanup.unref();

// Thống kê API usage
let apiStats = {
  totalCalls: 0,
  successfulCalls: 0,
  rateLimitHits: 0,
  fallbackUsage: 0,
  cacheHits: 0
};

// Hàm kiểm tra nội dung comment bằng AI (Gemini)
async function moderateComment(content) {
  apiStats.totalCalls++;

  // Tạo key cache từ nội dung
  const cacheKey = content.toLowerCase().trim();

  // Kiểm tra cache
  if (moderationCache.has(cacheKey)) {
    const cached = moderationCache.get(cacheKey);
    if (Date.now() - cached.timestamp < CACHE_TTL) {
      console.log("Using cached moderation result");
      apiStats.cacheHits++;
      return cached.result;
    }
  }

  const maxRetries = 3;
  const baseDelay = 1000; // 1 giây

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      console.log(`Attempt ${attempt} to call Gemini moderation API...`);

      if (!process.env.GOOGLE_API_KEY) {
        console.log('No Google API key configured. Skipping external moderation.');
        break; // fallback luôn
      }

      const apiKey = process.env.GOOGLE_API_KEY;

      // Payload chuẩn cho Gemini moderation API
      const payload = {
        input: [{ text: content }]
      };

      const response = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:moderateText?key=${apiKey}`,
        payload,
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 15000
        }
      );

      // Chuẩn hoá kết quả response
      const moderation = response.data.moderationResponse || {};
      const categories = moderation.categories || {};
      const scores = moderation.scores || {};
      const flagged = moderation.blocked || false;

      // Tìm loại vi phạm (nếu có)
      let violationType = null;
      for (const [key, value] of Object.entries(categories)) {
        if (value === true) {
          violationType = key;
          break;
        }
      }

      const moderationResult = {
        isViolation: flagged || !!violationType,
        violationType: violationType,
        flagged: flagged,
        categories,
        scores,
        source: 'google'
      };

      moderationCache.set(cacheKey, { result: moderationResult, timestamp: Date.now() });
      apiStats.successfulCalls++;
      console.log('Gemini moderation call successful');
      return moderationResult;

    } catch (error) {
      console.error(`Attempt ${attempt} failed:`, error.response?.status, error.response?.data || error.message);

      // Nếu bị rate limit
      if (error.response?.status === 429) {
        apiStats.rateLimitHits++;
        const retryAfter = parseInt(error.response.headers['retry-after']) || baseDelay * attempt;
        console.log(`Rate limit hit (429). Retrying after ${retryAfter}ms...`);
        if (attempt < maxRetries) {
          await new Promise(resolve => setTimeout(resolve, retryAfter));
          continue;
        } else {
          console.log('Max retries reached. Using fallback moderation.');
          break;
        }
      }

      if (attempt === maxRetries) {
        console.error('All attempts failed. Using fallback moderation.');
        break;
      }

      const delay = baseDelay * Math.pow(2, attempt - 1);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }

  // Fallback nếu tất cả đều thất bại
  console.log("Using fallback moderation");
  apiStats.fallbackUsage++;
  return fallbackModeration(content);
}

// Fallback moderation khi không có API key hoặc lỗi
function fallbackModeration(content) {
  console.log("Using fallback moderation for:", content.substring(0, 50) + "...");

  const bannedWords = [
    // 🔞 Chửi tục tiếng Việt
    'địt', 'đụ', 'lồn', 'cặc', 'đéo', 'đcm', 'vãi l*n', 'vãi lồn', 'vcl', 'loz', 'clgt',
    'má mày', 'mẹ mày', 'đồ ngu', 'óc chó', 'não chó', 'ngu vãi', 'ngu như bò', 'ngu như lợn',
    // 🔞 Không dấu
    'dit', 'du', 'lon', 'cac', 'deo', 'dcm', 'vl', 'loz', 'oc cho', 'dm', 'cl',
    // 🔞 Tiếng Anh
    'fuck', 'shit', 'bitch', 'asshole', 'dick', 'pussy', 'bastard', 'slut', 'faggot', 'moron',
    // 🚫 Spam, lừa đảo
    'spam', 'scam', 'lừa đảo', 'lừa gạt', 'hàng fake', 'hàng giả',
    // 👎 Chê bai sản phẩm
    'rác', 'rác rưởi', 'đồ bỏ đi', 'tệ', 'quá tệ', 'cực kỳ tệ',
    'kém chất lượng', 'không đáng tiền', 'phí tiền', 'dở ẹc', 'chán',
    'vớ vẩn', 'xấu vãi', 'xấu như chó', 'thất vọng', 'cực kỳ thất vọng'
  ];

  const lowerContent = content.toLowerCase();
  let hasViolation = false;
  let violationType = null;

  for (const word of bannedWords) {
    if (lowerContent.includes(word)) {
      hasViolation = true;
      violationType = 'inappropriate_language';
      break;
    }
  }

  if (lowerContent.length > 500 || lowerContent.split(' ').length > 100) {
    hasViolation = true;
    violationType = 'spam';
  }

  if (/(.)\1{5,}/.test(content)) {
    hasViolation = true;
    violationType = 'spam';
  }

  const urlPattern = /(https?:\/\/[^\s]+)/g;
  const urls = content.match(urlPattern);
  if (urls && urls.length > 3) {
    hasViolation = true;
    violationType = 'spam';
  }

  return {
    isViolation: hasViolation,
    violationType,
    flagged: hasViolation,
    categories: {},
    scores: {},
    source: 'fallback'
  };
}

// Hàm reset stats
function resetStats() {
  apiStats = {
    totalCalls: 0,
    successfulCalls: 0,
    rateLimitHits: 0,
    fallbackUsage: 0,
    cacheHits: 0
  };
}

module.exports = {
  moderateComment,
  getStats: () => ({ ...apiStats }),
  resetStats,
  cleanupCache
};
