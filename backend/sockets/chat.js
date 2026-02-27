const { query } = require('../config/db');

let onlineUsers = {};

module.exports = (io) => {
  io.on('connection', (socket) => {
    console.log('✅ کاربر متصل شد:', socket.id);
    
    socket.on('user_login', (userId) => {
      socket.userId = userId;
      onlineUsers[userId] = socket.id;
      console.log(`✅ کاربر ${userId} وارد شد`);
      
      query('UPDATE users SET status = "online" WHERE id = ?', [userId])
        .catch(err => console.error('❌ خطا:', err));
      
      io.emit('users_online', Object.keys(onlineUsers).map(id => parseInt(id)));
    });
    
    socket.on('join_group', (groupId) => {
      socket.join(`group_${groupId}`);
      socket.currentGroup = groupId;
      console.log(`👥 کاربر ${socket.userId} به گروه ${groupId} پیوست`);
    });
    
    socket.on('send_message', async (data) => {
      try {
        if (!socket.userId || !socket.currentGroup) {
          console.log('⚠️ userId یا groupId تعریف نشده');
          return;
        }
        
        // دریافت نام کاربر
        const users = await query('SELECT username FROM users WHERE id = ?', [socket.userId]);
        if (!users || users.length === 0) {
          console.log('⚠️ کاربر یافت نشد');
          return;
        }
        
        // ذخیره پیام
        const result = await query(
          'INSERT INTO messages (user_id, group_id, message) VALUES (?, ?, ?)',
          [socket.userId, socket.currentGroup, data.text]
        );
        
        const message = {
          id: result.insertId,
          user_id: socket.userId,
          group_id: socket.currentGroup,
          message: data.text,
          time: new Date().toLocaleTimeString('fa-IR'),
          sender: users[0].username
        };
        
        io.to(`group_${socket.currentGroup}`).emit('new_message', message);
        console.log(`📨 پیام از ${users[0].username}: ${data.text}`);
        
      } catch (err) {
        console.error('❌ خطا در ارسال پیام:', err);
      }
    });
    
    socket.on('send_sticker', async (data) => {
      try {
        if (!socket.userId || !socket.currentGroup) return;
        
        const users = await query('SELECT username FROM users WHERE id = ?', [socket.userId]);
        if (!users || users.length === 0) return;
        
        const result = await query(
          'INSERT INTO messages (user_id, group_id, message, message_type) VALUES (?, ?, ?, ?)',
          [socket.userId, socket.currentGroup, `[استیکر] ${data.sticker}`, 'sticker']
        );
        
        const stickerData = {
          id: result.insertId,
          user_id: socket.userId,
          group_id: socket.currentGroup,
          sticker: data.sticker,
          time: new Date().toLocaleTimeString('fa-IR'),
          sender: users[0].username
        };
        
        io.to(`group_${socket.currentGroup}`).emit('new_sticker', stickerData);
        console.log(`🎨 استیکر از ${users[0].username}`);
        
      } catch (err) {
        console.error('❌ خطا در ارسال استیکر:', err);
      }
    });
    
    socket.on('disconnect', () => {
      if (socket.userId) {
        delete onlineUsers[socket.userId];
        query('UPDATE users SET status = "offline" WHERE id = ?', [socket.userId])
          .catch(err => console.error('❌ خطا:', err));
        io.emit('users_online', Object.keys(onlineUsers).map(id => parseInt(id)));
      }
      console.log('🔴 کاربر قطع شد:', socket.id);
    });
  });
};