const fs = require('fs');
const path = require('path');
const express = require('express');
const multer = require('multer');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

const router = express.Router();

// 🔑 JWT 密钥
const JWT_SECRET = 'your-secret-key';

// 📁 db.json 路径
const DB_PATH = path.join(__dirname, '../db.json');

// 🛠 工具函数：读取用户列表（返回 users 数组）
function readUsers() {
  if (!fs.existsSync(DB_PATH)) {
    return [];
  }
  try {
    const data = fs.readFileSync(DB_PATH, 'utf8');
    const parsed = JSON.parse(data);
    return Array.isArray(parsed.users) ? parsed.users : [];
  } catch (err) {
    console.error('读取 db.json 失败:', err);
    return [];
  }
}

// 🛠 工具函数：写入整个 { users: [...] } 结构
function writeUsers(usersArray) {
  const data = { users: usersArray };
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

// 📤 Multer 配置（移到函数内，避免顶层 file 错误）
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, Date.now() + ext);
  }
});
const upload = multer({ storage });

// 🟢 注册接口
router.post('/register', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ code: 1, message: '用户名或密码不能为空' });
  }
  if (password.length < 6) {
    return res.status(400).json({ code: 2, message: '密码至少6位' });
  }

  const users = readUsers();
  if (users.some(u => u.username === username)) {
    return res.status(409).json({ code: 409, message: '用户名已存在' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const newUser = {
    id: String(Date.now()),
    username,
    password: hashedPassword,
    nickname: username,
    avatar: '/static/icons/user.png',
    likedList: [],
    collectList: [],
    uploadedList: []
  };

  users.push(newUser);
  writeUsers(users);
  res.json({ code: 0, message: '注册成功' });
});

// 🔑 登录接口（支持 db.json 中的用户）
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  const users = readUsers();
  const user = users.find(u => u.username === username);

  if (!user) {
    return res.status(401).json({ code: 401, message: '用户名或密码错误' });
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    return res.status(401).json({ code: 401, message: '用户名或密码错误' });
  }

  const token = jwt.sign({ id: user.id }, JWT_SECRET, { expiresIn: '30d' });
  res.json({
    code: 0,
    data: {
      token,
      user: {
        id: user.id,
        username: user.username,
        nickname: user.nickname,
        avatar: user.avatar
      }
    }
  });
});

// 👤 用户资料
router.get('/user/profile', (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ code: 401, message: '未提供 token' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const users = readUsers();
    const user = users.find(u => u.id === decoded.id);
    if (!user) {
      return res.status(404).json({ code: 404, message: '用户不存在' });
    }
    res.json({ code: 0, data: user });
  } catch (err) {
    res.status(401).json({ code: 401, message: 'token 无效或已过期' });
  }
});

// 🖼 头像上传
router.post('/user/avatar', upload.single('avatar'), (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ code: 401, message: '未提供 token' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const users = readUsers();
    const userIndex = users.findIndex(u => u.id === decoded.id);
    if (userIndex === -1) {
      return res.status(404).json({ code: 404, message: '用户不存在' });
    }

    if (!req.file) {
      return res.status(400).json({ code: 400, message: '未上传文件' });
    }

    const avatarUrl = `http://localhost:3000/uploads/${req.file.filename}`;
    users[userIndex].avatar = avatarUrl;
    writeUsers(users); // 持久化头像

    res.json({ code: 0, data: { avatar: avatarUrl } });
  } catch (err) {
    res.status(401).json({ code: 401, message: 'token 无效' });
  }
});

// ✏️ 更新昵称
router.put('/user/update', (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ code: 401, message: '未提供 token' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const users = readUsers();
    const userIndex = users.findIndex(u => u.id === decoded.id);
    if (userIndex === -1) {
      return res.status(404).json({ code: 404, message: '用户不存在' });
    }

    const { nickname } = req.body;
    if (!nickname || nickname.trim() === '') {
      return res.status(400).json({ code: 400, message: '昵称不能为空' });
    }

    users[userIndex].nickname = nickname.trim();
    writeUsers(users);
    res.json({ code: 0, message: '更新成功' });
  } catch (err) {
    res.status(401).json({ code: 401, message: 'token 无效或已过期' });
  }
});

// ❤️ 点赞
router.post('/user/like', (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ code: 401, message: '未登录' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const users = readUsers();
    const userIndex = users.findIndex(u => u.id === decoded.id);
    if (userIndex === -1) {
      return res.status(404).json({ code: 404, message: '用户不存在' });
    }

    const { recipeName } = req.body;
    if (!recipeName) {
      return res.status(400).json({ code: 400, message: '缺少药膳名称' });
    }

    const user = users[userIndex];
    if (!user.likedList) user.likedList = [];
    if (!user.likedList.includes(recipeName)) {
      user.likedList.push(recipeName);
      writeUsers(users); // 可选：持久化点赞
    }

    res.json({ code: 0, message: '点赞成功' });
  } catch (err) {
    res.status(401).json({ code: 401, message: 'token 无效' });
  }
});

module.exports = router;