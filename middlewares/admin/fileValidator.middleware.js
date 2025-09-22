// file validation middleware for admin uploads
module.exports = function(options = {}){
  const { allowedTypes = ['image/jpeg','image/png','image/webp'], maxSize = 1024 * 1024 * 5 } = options; // default 5MB
  return (req, res, next) => {
    if (!req.file) return next();
    const { mimetype, size } = req.file;
    if (!allowedTypes.includes(mimetype)){
      req.flash('error', 'File type không hợp lệ');
      return res.redirect('back');
    }
    if (size > maxSize){
      req.flash('error', 'Kích thước file quá lớn');
      return res.redirect('back');
    }
    next();
  }
};
