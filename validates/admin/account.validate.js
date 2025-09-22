// Basic account validation (password strength, email format)
function isStrongPassword(p){
  if(!p || typeof p !== 'string') return false;
  if(p.length < 8) return false;
  if(!/[A-Za-z]/.test(p)) return false;
  if(!/[0-9]/.test(p)) return false;
  return true;
}

module.exports.create = (req,res,next) => {
  const password = req.body.password;
  const email = (req.body.email || '').toString().trim();
  if(!email){
    req.flash('error','Email không được để trống');
    return res.redirect('back');
  }
  // basic email regex
  const re = /^(([^<>()[\]\\.,;:\s@\"]+(\.[^<>()[\]\\.,;:\s@\"]+)*)|(\".+\"))@(([^<>()[\]\\.,;:\s@\"]+\.)+[^<>()[\]\\.,;:\s@\"]{2,})$/i;
  if(!re.test(email)){
    req.flash('error','Email không hợp lệ');
    return res.redirect('back');
  }

  if(!isStrongPassword(password)){
    req.flash('error','Mật khẩu phải >=8 ký tự, chứa chữ và số');
    return res.redirect('back');
  }
  next();
};

module.exports.update = (req,res,next) => {
  const password = req.body.password;
  if(password){
    if(!isStrongPassword(password)){
      req.flash('error','Mật khẩu phải >=8 ký tự, chứa chữ và số');
      return res.redirect('back');
    }
  }
  next();
};
