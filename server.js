const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const DIR = process.env.DATA_DIR || __dirname, FILE = path.join(DIR, 'db.json');
let db = { users: {}, games: [] };
if (fs.existsSync(FILE)) db = JSON.parse(fs.readFileSync(FILE));
const save = () => { fs.writeFileSync(FILE + '.tmp', JSON.stringify(db)); fs.renameSync(FILE + '.tmp', FILE); };
const PRICES = { classico: 0, ninja: 3, robo: 6, alien: 10, rei: 20 };
const fail = m => { throw new Error(m); };
const view = u => ({ name: u.name, coins: u.coins, owned: u.owned, skin: u.skin, custom: u.custom });

function auth({ name, pass }) {
  name = String(name || '').trim(); pass = String(pass || '');
  if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) fail('Nome: 3 a 16 letras, números ou _');
  if (pass.length < 6 || pass.length > 100) fail('Senha: pelo menos 6 caracteres');
  const k = 'u:' + name.toLowerCase();
  let u = db.users[k];
  const hash = s => crypto.scryptSync(pass, s, 32).toString('hex');
  if (!u) {
    const salt = crypto.randomBytes(16).toString('hex');
    u = db.users[k] = { name, salt, hash: hash(salt), coins: 0, owned: ['classico'], skin: 'classico', custom: '', won: [] };
  } else if (hash(u.salt) !== u.hash) fail('Senha errada para esse nome');
  u.token = crypto.randomBytes(24).toString('hex');
  return { token: u.token, user: view(u) };
}
const routes = {
  me: (b, u) => ({ user: view(u) }),
  publish(b, u) {
    const title = String(b.title || '').trim().slice(0, 30), map = String(b.map || '');
    if (!title) fail('Dê um nome ao jogo');
    if (!/^[.#o^FS]{240}$/.test(map) || map.split('S').length !== 2 || !map.includes('F'))
      fail('A fase precisa de 1 início e pelo menos 1 bandeira');
    if (db.games.filter(g => g.author === u.name).length >= 20) fail('Limite de 20 jogos por conta');
    db.games.unshift({ id: crypto.randomUUID(), title, map, author: u.name });
    return {};
  },
  win(b, u) {
    const g = db.games.find(g => g.id === b.id) || fail('Jogo não encontrado');
    let gained = 0;
    if (g.author !== u.name && !u.won.includes(g.id)) {
      u.won.push(g.id); gained = 1 + Math.min(4, g.map.split('o').length - 1); u.coins += gained;
    }
    return { gained, user: view(u) };
  },
  skin({ id, pixels }, u) {
    if (id === 'custom') {
      if (pixels !== undefined) {
        if (!/^[0-7]{64}$/.test(pixels)) fail('Desenho inválido');
        u.custom = pixels;
      }
      if (!u.custom) fail('Desenhe sua skin primeiro');
    } else {
      if (!Object.hasOwn(PRICES, id)) fail('Skin não existe');
      if (!u.owned.includes(id)) {
        if (u.coins < PRICES[id]) fail('Moedas insuficientes');
        u.coins -= PRICES[id]; u.owned.push(id);
      }
    }
    u.skin = id;
    return { user: view(u) };
  }
};
const send = (res, code, data, type = 'application/json') => {
  res.writeHead(code, { 'Content-Type': type + '; charset=utf-8' });
  res.end(type === 'application/json' ? JSON.stringify(data) : data);
};
http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/api/games') return send(res, 200, db.games.slice(0, 100));
  if (req.method === 'GET') return send(res, 200, fs.readFileSync(path.join(__dirname, 'public/index.html')), 'text/html');
  let body = '';
  req.on('data', c => { body += c; if (body.length > 5000) req.destroy(); });
  req.on('end', () => {
    try {
      const b = JSON.parse(body || '{}') || {}, name = req.url.replace('/api/', '');
      let out;
      if (name === 'auth') out = auth(b);
      else {
        const t = req.headers.authorization;
        const u = t && Object.values(db.users).find(u => u.token === t);
        if (!u) return send(res, 401, { error: 'Entre na sua conta' });
        if (!Object.hasOwn(routes, name)) return send(res, 404, { error: 'Não encontrado' });
        out = routes[name](b, u);
      }
      save(); send(res, 200, out);
    } catch (e) { send(res, 400, { error: e.message }); }
  });
}).listen(process.env.PORT || 3000, '0.0.0.0');
