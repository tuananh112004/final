const levels = { debug: 0, info: 1, warn: 2, error: 3 };
const currentLevel = process.env.LOG_LEVEL ? process.env.LOG_LEVEL.toLowerCase() : 'info';
const threshold = levels[currentLevel] ?? levels.info;

function shouldLog(level) {
  const p = levels[level];
  return p >= threshold;
}

function timestamp() {
  return new Date().toISOString();
}

module.exports = {
  debug: (...args) => { if (shouldLog('debug')) console.debug('[DEBUG]', timestamp(), ...args); },
  info: (...args) => { if (shouldLog('info')) console.log('[INFO]', timestamp(), ...args); },
  warn: (...args) => { if (shouldLog('warn')) console.warn('[WARN]', timestamp(), ...args); },
  error: (...args) => { if (shouldLog('error')) console.error('[ERROR]', timestamp(), ...args); }
};
