// generate-admin-hash.js
const bcrypt = require('bcryptjs');

const password = '123456'; // 这是你想设置的 admin 密码
const salt = bcrypt.genSaltSync(10);
const hash = bcrypt.hashSync(password, salt);

console.log('✅ 为密码 "' + password + '" 生成的正确 bcrypt hash:');
console.log(hash);
console.log('\n请将此 hash 复制到 db.json 中 admin 用户的 password 字段');