// Sanitization and validation helpers
function sanitizeInput(value) {
  if (typeof value !== 'string') return '';
  // trim, collapse multiple spaces, strip HTML tags
  return value.trim().replace(/\s+/g, ' ').replace(/<[^>]*>/g, '');
}

function isValidEmail(email) {
  // simple but robust email regex
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isStrongPassword(password) {
  // at least 8 chars, one lower, one upper, one digit, one special
  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/.test(password);
}

function sendValidationError(req, res, field, message) {
  const errObj = { field, message };
  // store structured errors so views can parse fields separately
  try {
    // Many flash implementations allow multiple entries for the same key.
    // Store as JSON string to avoid template serialization issues.
    req.flash('validationErrors', JSON.stringify(errObj));
  } catch (e) {
    // ignore flash write errors — keep legacy behavior below
  }

  // If this is an API / AJAX request, return JSON instead of redirecting.
  const isApiRequest = (req.originalUrl && req.originalUrl.startsWith('/api')) || req.xhr || (req.headers && req.headers.accept && req.headers.accept.indexOf('application/json') !== -1);
  if (isApiRequest) {
    return res.status(400).json({ success: false, message, field });
  }

  // keep legacy single-line message for older views
  req.flash('error', `${field}: ${message}`);
  res.redirect('back');
}

module.exports.registerPost = (req, res, next) => {
  // sanitize inputs and write back to req.body so downstream code uses sanitized values
  req.body.fullName = sanitizeInput(req.body.fullName || '');
  req.body.email = sanitizeInput(req.body.email || '');
  req.body.password = sanitizeInput(req.body.password || '');

  if (!req.body.fullName) {
    sendValidationError(req, res, 'fullName', 'Họ tên không được để trống!');
    return;
  }

  if (!req.body.email) {
    sendValidationError(req, res, 'email', 'Email không được để trống!');
    return;
  }

  if (!isValidEmail(req.body.email)) {
    sendValidationError(req, res, 'email', 'Định dạng email không hợp lệ!');
    return;
  }

  if (!req.body.password) {
    sendValidationError(req, res, 'password', 'Mật khẩu không được để trống!');
    return;
  }

  if (!isStrongPassword(req.body.password)) {
    sendValidationError(req, res, 'password', 'Mật khẩu yếu — ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.');
    return;
  }

  next();
}

module.exports.loginPost = (req, res, next) => {
  req.body.email = sanitizeInput(req.body.email || '');
  // sanitize password as well (trim/strip tags) — passwords keep original special chars
  req.body.password = sanitizeInput(req.body.password || '');

  if (!req.body.email) {
    sendValidationError(req, res, 'email', 'Email không được để trống!');
    return;
  }

  if (!isValidEmail(req.body.email)) {
    sendValidationError(req, res, 'email', 'Định dạng email không hợp lệ!');
    return;
  }

  if (!req.body.password) {
    sendValidationError(req, res, 'password', 'Mật khẩu không được để trống!');
    return;
  }

  next();
}

module.exports.forgotPasswordPost = (req, res, next) => {
  req.body.email = sanitizeInput(req.body.email || '');

  if (!req.body.email) {
    sendValidationError(req, res, 'email', 'Email không được để trống!');
    return;
  }

  if (!isValidEmail(req.body.email)) {
    sendValidationError(req, res, 'email', 'Định dạng email không hợp lệ!');
    return;
  }

  next();
}

module.exports.resetPassword = (req, res, next) => {
  // sanitize passwords to remove accidental whitespace / tags
  req.body.password = sanitizeInput(req.body.password || '');
  req.body.confirmPassword = sanitizeInput(req.body.confirmPassword || '');

  if (!req.body.password) {
    sendValidationError(req, res, 'password', 'Mật khẩu không được để trống!');
    return;
  }

  if (!req.body.confirmPassword) {
    sendValidationError(req, res, 'confirmPassword', 'Xác nhận mật khẩu không được để trống!');
    return;
  }

  if (req.body.password !== req.body.confirmPassword) {
    sendValidationError(req, res, 'confirmPassword', 'Mật khẩu xác nhận không khớp!');
    return;
  }

  if (!isStrongPassword(req.body.password)) {
    sendValidationError(req, res, 'password', 'Mật khẩu yếu — ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.');
    return;
  }

  next();
}