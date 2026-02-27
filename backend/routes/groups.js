const express = require('express');
const router = express.Router();
const { getAllGroups, createGroup } = require('../models/group');
const { authenticateToken } = require('../middleware/auth');

router.get('/', authenticateToken, async (req, res) => {
  try {
    const groups = await getAllGroups();
    res.json(groups);
  } catch (err) {
    console.error('❌ خطا در دریافت گروه‌ها:', err);
    res.status(500).json({ error: 'خطای سرور' });
  }
});

router.post('/', authenticateToken, async (req, res) => {
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'دسترسی غیرمجاز' });
  }
  
  const { name } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'نام گروه الزامی است' });
  }
  
  try {
    const newGroup = await createGroup(name, req.user.id);
    res.json(newGroup);
  } catch (err) {
    console.error('❌ خطا در ایجاد گروه:', err);
    res.status(500).json({ error: 'خطای سرور' });
  }
});

module.exports = router;
// حذف گروه (فقط سوپر ادمین)
router.delete('/:groupId', authenticateToken, async (req, res) => {
  if (req.user.role !== 'super_admin') {
    return res.status(403).json({ error: 'فقط سوپر ادمین می‌تواند گروه را حذف کند' });
  }
  
  try {
    // اول همه عضویت‌های این گروه رو پاک کن
    await query('DELETE FROM group_members WHERE group_id = ?', [req.params.groupId]);
    
    // بعد خود گروه رو پاک کن
    await query('DELETE FROM `groups` WHERE id = ?', [req.params.groupId]);
    
    res.json({ success: true, message: '✅ گروه حذف شد' });
  } catch (err) {
    console.error('❌ خطا در حذف گروه:', err);
    res.status(500).json({ error: 'خطای سرور' });
  }
});