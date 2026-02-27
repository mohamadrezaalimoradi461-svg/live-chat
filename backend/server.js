const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

require('./config/db');

const { authenticateToken } = require('./middleware/auth');
const checkPasswordChange = require('./middleware/check-password-change');

const authRouter = require('./routes/auth');
const usersRouter = require('./routes/users');
const groupsRouter = require('./routes/groups');
const messagesRouter = require('./routes/messages');

app.use('/api/auth', authRouter);

app.use('/api/users', authenticateToken, checkPasswordChange, usersRouter);
app.use('/api/groups', authenticateToken, checkPasswordChange, groupsRouter);
app.use('/api/messages', authenticateToken, checkPasswordChange, messagesRouter);

require('./sockets/chat')(io);

app.use((req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

const PORT = 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀 سرور با موفقیت راه‌اندازی شد!`);
  console.log(`📡 آدرس: http://localhost:${PORT}`);
  console.log(`📦 دیتابیس: MySQL (chatdb)`);
  console.log(`📁 ساختار: ماژولار + امنیت`);
  console.log(`🔐 قابلیت جدید: تغییر رمز در اولین ورود`);
  console.log(`====================================\n`);
});
