const logger = require('../helper/logger');

// Attach a router-level error handler to an Express Router
// Usage: app.use('/path', authMiddleware, routeErrorHandler(router))
module.exports = function(router){
  // ensure router is an express router
  if (!router || typeof router.use !== 'function') return router;

  // final error handler for this router
  router.use((err, req, res, next) => {
    logger.error('Router-level error', err);
    if (req.xhr || (req.headers.accept && req.headers.accept.indexOf('application/json') !== -1)) {
      return res.status(500).json({ success: false, message: 'Internal Server Error' });
    }
    // try rendering admin error page if exists, otherwise send plain text
    try {
      return res.status(500).render('admin/pages/error/page500', { pageTitle: 'Lỗi máy chủ' });
    } catch (e) {
      return res.status(500).send('Internal Server Error');
    }
  });

  return router;
};
