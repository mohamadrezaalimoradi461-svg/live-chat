const express = require('express');
const mysql = require('mysql2');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

app.use(cors());
app.use(express.json());

// اتصال به MySQL (محلی)
const db = mysql.createConnection({
    host: 'localhost',
    user: 'chatuser',
    password: 'chatpass123',
    database: 'chatdb'
});

db.connect(err => {
    if (err) {
        console.error('❌ خطا در اتصال به دیتابیس:', err);
        process.exit(1);
    } else {
        console.log('✅ متصل به دیتابیس');
        createTables();
    }
});

// ایجاد جداول
function createTables() {
    const usersTable = `
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(50) UNIQUE NOT NULL,
            password VARCHAR(255),
            temp_code VARCHAR(10),
            role ENUM('user', 'admin', 'super_admin') DEFAULT 'user',
            has_password BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `;
    
    const groupsTable = `
        CREATE TABLE IF NOT EXISTS groups (
            id INT AUTO_INCREMENT PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    `;
    
    const userGroupsTable = `
        CREATE TABLE IF NOT EXISTS user_groups (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT,
            group_id INT,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE,
            UNIQUE KEY unique_user_group (user_id, group_id)
        )
    `;
    
    const messagesTable = `
        CREATE TABLE IF NOT EXISTS messages (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT,
            group_id INT,
            message TEXT,
            message_type ENUM('text', 'image', 'file') DEFAULT 'text',
            is_edited BOOLEAN DEFAULT FALSE,
            is_deleted BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (group_id) REFERENCES groups(id) ON DELETE CASCADE
        )
    `;
    
    const logsTable = `
        CREATE TABLE IF NOT EXISTS logs (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT,
            action VARCHAR(50),
            ip_address VARCHAR(45),
            details TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    `;

    // اجرای کوئری‌های ایجاد جدول
    db.query(usersTable, (err) => {
        if (err) console.error('❌ خطا در ایجاد جدول users:', err);
    });
    
    db.query(groupsTable, (err) => {
        if (err) console.error('❌ خطا در ایجاد جدول groups:', err);
    });
    
    db.query(userGroupsTable, (err) => {
        if (err) console.error('❌ خطا در ایجاد جدول user_groups:', err);
    });
    
    db.query(messagesTable, (err) => {
        if (err) console.error('❌ خطا در ایجاد جدول messages:', err);
    });
    
    db.query(logsTable, (err) => {
        if (err) console.error('❌ خطا در ایجاد جدول logs:', err);
    });
    
    // اضافه کردن کاربرهای پیش‌فرض
    const defaultUsers = ['Narges', 'Toba', 'Setayesh', 'Amin', 'Yasin', 'Alireza'];
    defaultUsers.forEach(username => {
        db.query('INSERT IGNORE INTO users (username) VALUES (?)', [username]);
    });
    
    // اضافه کردن سوپر ادمین (رمز: 123456)
    const adminHash = bcrypt.hashSync('123456', 10);
    db.query(
        'INSERT IGNORE INTO users (username, password, role, has_password) VALUES (?, ?, ?, ?)',
        ['admin', adminHash, 'super_admin', true]
    );
    
    // اضافه کردن گروه‌ها
    const groups = ['مهندسی برق', 'مهندسی پزشکی'];
    groups.forEach(group => {
        db.query('INSERT IGNORE INTO groups (name) VALUES (?)', [group]);
    });

    console.log('✅ جداول ایجاد شدند');
}

// WebSocket برای چت زنده
const onlineUsers = new Map(); // userId -> socketId

io.on('connection', (socket) => {
    console.log('🟢 کاربر متصل شد:', socket.id);

    // کاربر لاگین کرد
    socket.on('user_login', (userId) => {
        onlineUsers.set(userId, socket.id);
        socket.userId = userId;
        io.emit('users_online', Array.from(onlineUsers.keys()));
        console.log('📱 کاربر آنلاین:', userId);
    });

    // ارسال پیام
    socket.on('send_message', (data) => {
        const { userId, groupId, message, messageType = 'text' } = data;
        
        db.query(
            'INSERT INTO messages (user_id, group_id, message, message_type) VALUES (?, ?, ?, ?)',
            [userId, groupId, message, messageType],
            (err, result) => {
                if (err) {
                    console.error('❌ خطا در ذخیره پیام:', err);
                    return;
                }
                
                db.query(
                    `SELECT m.*, u.username 
                     FROM messages m
                     JOIN users u ON m.user_id = u.id
                     WHERE m.id = ?`,
                    [result.insertId],
                    (err, rows) => {
                        if (!err && rows.length > 0) {
                            io.to(`group_${groupId}`).emit('new_message', rows[0]);
                        }
                    }
                );
            }
        );
    });

    // تایپ کردن
    socket.on('typing', (data) => {
        socket.to(`group_${data.groupId}`).emit('user_typing', {
            userId: data.userId,
            username: data.username
        });
    });

    // عضویت در گروه
    socket.on('join_group', (groupId) => {
        socket.join(`group_${groupId}`);
        console.log(`👥 کاربر ${socket.userId} به گروه ${groupId} پیوست`);
    });

    // خروج از گروه
    socket.on('leave_group', (groupId) => {
        socket.leave(`group_${groupId}`);
    });

    // قطع اتصال
    socket.on('disconnect', () => {
        if (socket.userId) {
            onlineUsers.delete(socket.userId);
            io.emit('users_online', Array.from(onlineUsers.keys()));
            console.log('🔴 کاربر قطع شد:', socket.userId);
        }
    });
});

// ============== API ==============

// لاگین
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    
    db.query(
        'SELECT * FROM users WHERE username = ? AND has_password = TRUE',
        [username],
        (err, results) => {
            if (err || results.length === 0) {
                return res.status(401).json({ error: 'کاربر یافت نشد' });
            }
            
            const user = results[0];
            bcrypt.compare(password, user.password, (err, match) => {
                if (!match) {
                    return res.status(401).json({ error: 'رمز اشتباه است' });
                }
                
                const token = jwt.sign(
                    { id: user.id, username: user.username, role: user.role },
                    'your-secret-key',
                    { expiresIn: '24h' }
                );
                
                res.json({ 
                    message: 'ورود موفق', 
                    token,
                    user: { 
                        id: user.id,
                        username: user.username, 
                        role: user.role 
                    }
                });
            });
        }
    );
});

// لاگین با کد موقت
app.post('/api/login-temp', (req, res) => {
    const { username, tempCode } = req.body;
    
    db.query(
        'SELECT * FROM users WHERE username = ? AND temp_code = ?',
        [username, tempCode],
        (err, results) => {
            if (err || results.length === 0) {
                return res.status(401).json({ error: 'کد موقت اشتباه است' });
            }
            
            const user = results[0];
            const token = jwt.sign(
                { id: user.id, username: user.username, role: user.role },
                'your-secret-key',
                { expiresIn: '24h' }
            );
            
            res.json({ 
                message: 'ورود موقت موفق', 
                token,
                user: { 
                    id: user.id,
                    username: user.username, 
                    role: user.role,
                    tempLogin: true
                }
            });
        }
    );
});

// تنظیم رمز شخصی
app.post('/api/set-password', (req, res) => {
    const { username, tempCode, newPassword } = req.body;
    
    bcrypt.hash(newPassword, 10, (err, hash) => {
        if (err) return res.status(500).json({ error: 'خطای سرور' });
        
        db.query(
            'UPDATE users SET password = ?, has_password = TRUE, temp_code = NULL WHERE username = ? AND temp_code = ?',
            [hash, username, tempCode],
            (err, result) => {
                if (err || result.affectedRows === 0) {
                    return res.status(401).json({ error: 'خطا در تنظیم رمز' });
                }
                
                res.json({ message: 'رمز با موفقیت تنظیم شد' });
            }
        );
    });
});

// تخصیص کد موقت
app.post('/api/assign-code', (req, res) => {
    const { username } = req.body;
    const tempCode = Math.floor(1000 + Math.random() * 9000).toString();
    
    db.query(
        'UPDATE users SET temp_code = ? WHERE username = ? AND has_password = FALSE',
        [tempCode, username],
        (err, result) => {
            if (err || result.affectedRows === 0) {
                return res.status(404).json({ error: 'کاربر یافت نشد یا قبلاً رمز تنظیم کرده' });
            }
            res.json({ message: 'کد موقت صادر شد', tempCode });
        }
    );
});

// لیست کاربران
app.get('/api/users', (req, res) => {
    db.query(
        'SELECT id, username, role, has_password, temp_code, created_at FROM users',
        (err, results) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ error: 'خطای سرور' });
            }
            res.json(results);
        }
    );
});

// لیست گروه‌ها
app.get('/api/groups', (req, res) => {
    db.query('SELECT * FROM groups', (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: 'خطای سرور' });
        }
        res.json(results);
    });
});

// پیام‌های گروه
app.get('/api/messages/:groupId', (req, res) => {
    const groupId = req.params.groupId;
    
    db.query(
        `SELECT m.*, u.username 
         FROM messages m
         JOIN users u ON m.user_id = u.id
         WHERE m.group_id = ? AND m.is_deleted = FALSE
         ORDER BY m.created_at ASC
         LIMIT 100`,
        [groupId],
        (err, results) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ error: 'خطای سرور' });
            }
            res.json(results);
        }
    );
});

// ارتقا به ادمین
app.post('/api/make-admin', (req, res) => {
    const { username, role = 'admin' } = req.body;
    
    db.query(
        'UPDATE users SET role = ? WHERE username = ?',
        [role, username],
        (err, result) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ error: 'خطای سرور' });
            }
            res.json({ message: 'نقش کاربر تغییر یافت' });
        }
    );
});

// ایجاد گروه جدید
app.post('/api/groups', (req, res) => {
    const { name } = req.body;
    
    db.query('INSERT INTO groups (name) VALUES (?)', [name], (err, result) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ error: 'خطای سرور' });
        }
        res.json({ message: 'گروه ایجاد شد', id: result.insertId });
    });
});

// ============== راه‌اندازی سرور ==============
const PORT = 3000;
server.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ سرور روی پورت ${PORT} در حال اجراست`);
    console.log(`📍 لینک محلی: http://localhost:${PORT}`);
    console.log(`📅 ${new Date().toLocaleString('fa-IR')}`);
});
