const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { 
  findByUsernameAndPassword, 
  getUserGroups 
} = require('../models/user');
const { JWT_SECRET } = require('../config/jwt');

router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  
  try {
    const user = await findByUsernameAndPassword(username, password);
    
    if (!user) {
      return res.status(401).json({ error: 'نام کاربری یا رمز عبور اشتباه است' });
    }
    
    const groups = await getUserGroups(user.id);
    
    const tokenPayload = {
      id: user.id,
      username: user.username,
      role: user.role
    };
    
    const token = jwt.sign(tokenPayload, JWT_SECRET, { expiresIn: '24h' });
    
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        groups: groups.map(g => g.group_id)
      }
    });
    
  } catch (err) {
    console.error('❌ خطا در ورود:', err);
    res.status(500).json({ error: 'خطای سرور' });
  }
});

module.exports = router;