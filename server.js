// server.js
const express = require('express')
const cors = require('cors')
const authRoutes = require('./routes/auth')
const path = require('path')

const app = express()

app.use(cors())
app.use(express.json()) // ← 必须有！用于解析 JSON 请求体

// 静态资源
app.use('/uploads', express.static(path.join(__dirname, 'uploads')))

// 挂载 /api 路由
app.use('/api', authRoutes) // 所有 /api/* 转发到 authRoutes

app.listen(3000, () => {
  console.log('🚀 服务器运行在 http://localhost:3000')
})