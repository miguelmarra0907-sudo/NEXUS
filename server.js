const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const DIR = process.env.DATA_DIR || __dirname, FILE = path.join(DIR, 'db.json');
let db = { users: {}, games: [] };
if (fs.existsSync(FILE)) db = JSON.parse(fs.readFileSync(FILE));
const save = () => { fs.writeFileSync(FILE + '.tmp', JSON.stringify(db)); fs.renameSync(FILE + '.tmp', FILE); };
const PAGE = "<!doctype html><html lang=\"pt-BR\"><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>Nexus</title>\n<link href=\"https://fonts.googleapis.com/css2?family=Press+Start+2P&family=VT323&display=swap\" rel=\"stylesheet\">\n<style>\nbody{margin:0 auto;max-width:680px;padding:12px;background:#1d2b53;color:#fff1e8;font:21px VT323,monospace}\nh1{font:36px 'Press Start 2P',monospace;color:#ffec27;text-shadow:5px 5px #ff004d}\nh2{font:15px 'Press Start 2P',monospace}\nbutton,input{font:inherit;padding:6px 12px;margin:3px;border:3px solid #000;box-shadow:3px 3px #000}\nbutton{background:#ffa300;cursor:pointer}button.on{background:#00e436}\ncanvas{width:100%;image-rendering:pixelated;border:4px solid #000;box-sizing:border-box;touch-action:none}\n.row{display:flex;justify-content:space-between;align-items:center;border-bottom:3px dashed #5f574f;padding:6px 0}\n</style>\n<h1>NEXUS</h1><nav id=\"nav\"></nav><p id=\"msg\" role=\"status\"></p><main id=\"app\"></main>\n<script>\nconst C=['','#000000','#fff1e8','#ff004d','#ffa300','#00e436','#29adff','#ffccaa'];\nconst SKINS={classico:[0,'0077770000717100007777000066660007666670006666000010010000100100'],\nninja:[3,'0011110001111110013737100111111003333330001111000010010000100100'],\nrobo:[6,'0004400002222220021221200222222006666660606666060020020002200220'],\nalien:[10,'0500005000500500055555500515515005555550005555000005500000500500'],\nrei:[20,'0404404004444440007171000077770003333330033443300033330000400400']};\nlet token=null,user=null,loop=null,timer=null,keys={};\ntry{token=localStorage.t}catch(e){}\nconst $=id=>document.getElementById(id), say=t=>$('msg').textContent=t;\nfunction el(tag,text,click,parent=$('app')){const e=document.createElement(tag);e.textContent=text;if(click)e.onclick=click;parent.append(e);return e}\nasync function api(p,body){\n  const r=await fetch('/api/'+p,body&&{method:'POST',headers:{authorization:token||''},body:JSON.stringify(body)});\n  const d=await r.json();\n  if(!r.ok){say(d.error);if(r.status==401)login();throw d}\n  return d}\nfunction clear(title){clearTimeout(timer);timer=null;cancelAnimationFrame(loop);loop=null;keys={};say('');$('app').textContent='';el('h2',title)}\nfunction canvas(w,h){const c=el('canvas','');c.width=w;c.height=h;return c.getContext('2d')}\nfunction sprite(g,p,x,y,s){[...p].forEach((v,i)=>{if(+v){g.fillStyle=C[v];g.fillRect(x+i%8*s,y+(i/8|0)*s,s,s)}})}\nconst skinPixels=()=>user.skin=='custom'?user.custom:SKINS[user.skin][1];\nfunction tile(g,t,x,y){const r=(c,a,b,w,h)=>{g.fillStyle=c;g.fillRect(x+a,y+b,w,h)};\n  r('#000',0,0,32,32);\n  if(t=='#'){r('#ab5236',1,1,30,30);r('#008751',0,0,32,8)}\n  if(t=='o'){r('#ffec27',10,6,12,20);r('#ffa300',14,10,4,12)}\n  if(t=='^'){r('#ff004d',0,14,32,18);r('#ffa300',4,10,8,8);r('#ffa300',20,12,8,6)}\n  if(t=='F'){r('#fff1e8',8,2,4,30);r('#00e436',12,4,16,12)}\n  if(t=='S'){r('#29adff',4,26,24,6)}}\nfunction nav(){const n=$('nav');n.textContent='';if(!user)return;\n  el('button','Jogos',home,n);el('button','Criar jogo',()=>editor(),n);el('button','Skins',shop,n);el('button','Chat',chatRoom,n);\n  el('button','Sair',()=>{token=user=null;login()},n);el('span',` ${user.name}: ${user.coins} moedas`,0,n)}\nfunction login(){user=null;nav();clear('Entrar ou criar conta');\n  const n=el('input','');n.placeholder='Nome';const s=el('input','');s.type='password';s.placeholder='Senha';\n  el('button','Entrar',async()=>{const d=await api('auth',{name:n.value,pass:s.value});token=d.token;user=d.user;try{localStorage.t=token}catch(e){}home()})}\nasync function home(){nav();clear('Jogos');const list=await api('games');\n  if(!list.length)el('p','Nenhum jogo ainda. Toque em \"Criar jogo\" e publique o primeiro.');\n  list.forEach(g=>{const d=el('div','');d.className='row';el('span',`${g.title} (de ${g.author})`,0,d);el('button','Jogar',()=>play(g),d)})}\nfunction play(game,back){clear(game.title);const g=canvas(640,384);let map,p,coins,done=false;\n  const reset=()=>{map=[...game.map];const s=map.indexOf('S');p={x:s%20*32+4,y:(s/20|0)*32+4,vy:0,floor:false};coins=0};\n  const at=(x,y)=>x<0||x>=640?'#':map[(y/32|0)*20+(x/32|0)]||'.';\n  const hit=(x,y)=>[[0,0],[23,0],[0,27],[23,27]].some(([a,b])=>at(x+a,y+b)=='#');\n  const pad=el('div','');\n  [['\u25c0','ArrowLeft'],['\u25b6','ArrowRight'],['Pular','ArrowUp']].forEach(([t,k])=>{const b=el('button',t,0,pad);b.style.cssText='padding:16px 28px;touch-action:none;user-select:none';\n    b.onpointerdown=()=>keys[k]=1;b.onpointerup=b.onpointerleave=b.onpointercancel=()=>keys[k]=0});\n  el('p','Teclado: setas. Chegue na bandeira verde e fuja da lava.');\n  el('button','Voltar',back||home);\n  reset();let last=0,acc=0;\n  function step(){\n    const x=p.x+(keys.ArrowRight?4:0)-(keys.ArrowLeft?4:0);if(!hit(x,p.y))p.x=x;\n    if(keys.ArrowUp&&p.floor)p.vy=-12;\n    p.vy=Math.min(p.vy+.7,12);p.floor=false;\n    for(let i=0,d=Math.sign(p.vy);i<Math.abs(p.vy);i++){if(hit(p.x,p.y+d)){p.floor=d>0;p.vy=0;break}p.y+=d}\n    for(const[a,b]of[[4,4],[20,4],[4,24],[20,24]]){const t=at(p.x+a,p.y+b);\n      if(t=='o'){map[((p.y+b)/32|0)*20+((p.x+a)/32|0)]='.';coins++}\n      if(t=='^')return reset();\n      if(t=='F')return win()}\n    if(p.y>384)reset()}\n  async function win(){done=true;\n    if(back)return say('Voc\u00ea venceu o teste. Volte e publique.');\n    const d=await api('win',{id:game.id});user=d.user;nav();say(`Voc\u00ea venceu! +${d.gained} moedas`)}\n  function frame(t){acc+=Math.min(t-(last||t),100);last=t;\n    while(acc>=16.6&&!done){step();acc-=16.6}\n    map.forEach((v,i)=>tile(g,v,i%20*32,(i/20|0)*32));sprite(g,skinPixels(),p.x,p.y-4,3+(0));\n    g.fillStyle='#fff1e8';g.font='20px VT323';g.fillText('Moedas: '+coins,8,20);\n    if(!done)loop=requestAnimationFrame(frame)}\n  loop=requestAnimationFrame(frame)}\nlet draft={title:'',map:[...'.'.repeat(200)+'.S...............F..'+'#'.repeat(20)]};\nfunction editor(){nav();clear('Criar jogo');let brush='#';\n  const name=el('input','');name.placeholder='Nome do jogo';name.value=draft.title;name.oninput=()=>draft.title=name.value;\n  const bar=el('div','');\n  [['#','Bloco'],['o','Moeda'],['^','Lava'],['F','Bandeira'],['S','In\u00edcio'],['.','Apagar']].forEach(([t,n])=>{\n    const b=el('button',n,()=>{brush=t;[...bar.children].forEach(c=>c.className='');b.className='on'},bar);if(t==brush)b.className='on'});\n  const g=canvas(640,384),c=g.canvas,draw=()=>draft.map.forEach((v,i)=>tile(g,v,i%20*32,(i/20|0)*32));\n  const paint=e=>{const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*20|0,y=(e.clientY-r.top)/r.height*12|0;\n    if(x<0||x>19||y<0||y>11)return;if(brush=='S')draft.map=draft.map.map(v=>v=='S'?'.':v);draft.map[y*20+x]=brush;draw()};\n  c.onpointerdown=paint;c.onpointermove=e=>e.buttons&&paint(e);draw();\n  const data=()=>({title:draft.title,map:draft.map.join('')});\n  el('button','Testar',()=>{const m=data().map;if(!m.includes('S'))return say('Coloque o in\u00edcio antes de testar');play({title:'Teste',map:m},editor)});\n  el('button','Publicar',async()=>{await api('publish',data());await home();say('Publicado')})}\nfunction shop(){nav();clear('Skins');\n  const use=async(id,pixels)=>{user=(await api('skin',{id,pixels})).user;shop();say('Skin equipada')};\n  Object.entries(SKINS).forEach(([id,[price,px]])=>{const d=el('div','');d.className='row';\n    const c=el('canvas','',0,d);c.width=c.height=8;c.style.width='56px';sprite(c.getContext('2d'),px,0,0,1);el('span',id,0,d);\n    el('button',user.skin==id?'Em uso':user.owned.includes(id)?'Usar':`Comprar (${price})`,()=>use(id),d)});\n  el('h2','Desenhe a sua');let color=3;const px=[...(user.custom||'0'.repeat(64))],bar=el('div','');\n  C.forEach((col,i)=>{const b=el('button',i?' ':'X',()=>color=i,bar);if(i)b.style.cssText=`background:${col};width:36px;height:36px`});\n  const g=canvas(8,8),c=g.canvas;c.style.width='256px';\n  const draw=()=>{g.clearRect(0,0,8,8);sprite(g,px.join(''),0,0,1)};\n  const paint=e=>{const r=c.getBoundingClientRect(),x=(e.clientX-r.left-4)/(r.width-8)*8|0,y=(e.clientY-r.top-4)/(r.height-8)*8|0;\n    if(x>=0&&x<8&&y>=0&&y<8){px[y*8+x]=color;draw()}};\n  c.onpointerdown=paint;c.onpointermove=e=>e.buttons&&paint(e);draw();\n  el('div','');el('button','Salvar e usar',()=>use('custom',px.join('')))}\nfunction chatRoom(){nav();clear('Chat');\n  const box=el('div','');box.style.cssText='height:300px;overflow-y:auto;border:4px solid #000;background:#000;padding:8px;overflow-wrap:anywhere';\n  const input=el('input','');input.placeholder='Mensagem';input.maxLength=200;\n  let seen='';\n  const load=async()=>{const list=await api('chat'),now=JSON.stringify(list);\n    if(now==seen||!box.isConnected)return;seen=now;box.textContent='';\n    list.forEach(m=>el('div',`${m.name}: ${m.text}`,0,box));box.scrollTop=box.scrollHeight};\n  const submit=async()=>{if(!input.value.trim())return;await api('say',{text:input.value});input.value='';say('');load()};\n  input.onkeydown=e=>{if(e.key=='Enter')submit()};\n  el('button','Enviar',submit);\n  const poll=async()=>{try{await load()}catch(e){}if(box.isConnected)timer=setTimeout(poll,2000)};poll()}\nonkeydown=e=>{if(loop&&e.key.startsWith('Arrow')){keys[e.key]=1;e.preventDefault()}};\nonkeyup=e=>keys[e.key]=0;\ntoken?api('me',{}).then(d=>{user=d.user;home()}):login();\n</script></html>\n";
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
const chat = [];
const routes = {
  say(b, u) {
    const text = String(b.text || '').trim().slice(0, 200);
    if (!text) fail('Escreva uma mensagem');
    if (Date.now() - (u.lastSay || 0) < 1000) fail('Espere um segundo');
    u.lastSay = Date.now();
    chat.push({ name: u.name, text });
    if (chat.length > 50) chat.shift();
    return {};
  },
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
  if (req.method === 'GET' && req.url === '/api/chat') return send(res, 200, chat);
  if (req.method === 'GET') return send(res, 200, PAGE, 'text/html');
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
