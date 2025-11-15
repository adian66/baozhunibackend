// test-hash.js
const bcrypt = require('bcryptjs');

const password = '123456'; // 你登录时输入的密码
const hash = '$2b$10$IHtjWR4hdYWpBunR989EB..NJOVzPvyNPhTwb17qAo1HYtVf64Jce'; // admin 的 hash

console.log('输入密码:', password);
console.log('存储的 hash:', hash);
console.log('bcryptjs 验证结果:', bcrypt.compareSync(password, hash));