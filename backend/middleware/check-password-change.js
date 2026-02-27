const checkPasswordChange = (req, res, next) => {
    if (req.user && req.user.mustChangePassword) {
        
        // مسیرهای مجاز برای کاربرانی که باید رمز عوض کنن
        if (req.originalUrl === '/api/auth/change-password' || 
            req.originalUrl === '/change-password.html' ||
            req.originalUrl === '/api/auth/logout') {
            return next();
        }
        
        if (req.originalUrl.startsWith('/api/')) {
            return res.status(403).json({
                error: 'شما باید ابتدا رمز عبور خود را تغییر دهید',
                requirePasswordChange: true,
                redirectTo: '/change-password.html'
            });
        }
        
        if (req.originalUrl !== '/change-password.html') {
            return res.redirect('/change-password.html');
        }
    }
    
    next();
};

module.exports = checkPasswordChange;