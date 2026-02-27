const { verifyToken } = require('../config/jwt');

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ error: 'توکن یافت نشد' });
  }
  
  const user = verifyToken(token);
  if (!user) {
    return res.status(403).json({ error: 'توکن نامعتبر است' });
  }
  
  req.user = user;
  next();
};

module.exports = { authenticateToken };
