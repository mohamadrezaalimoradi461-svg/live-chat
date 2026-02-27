const checkPasswordChange = (req, res, next) => {
    if (req.user && req.user.mustChangePassword) {
        
        const allowedPaths = [
            '/api/auth/change-password',
            '/change-password.html',
            '/api/auth/logout',
            '/api/users/me'
        ];
        
        if (!allowedPaths.includes(req.path) && !req.path.startsWith('/change-password')) {
            
            if (req.path.startsWith('/api/')) {
                return res.status(403).json({
                    error: 'شما باید ابتدا رمز عبور خود را تغییر دهید',
                    requirePasswordChange: true,
                    redirectTo: '/change-password.html'
                });
            }
            
            if (!req.path.includes('.')) {
                return res.redirect('/change-password.html');
            }
        }
    }
    
    next();
};

module.exports = checkPasswordChange;