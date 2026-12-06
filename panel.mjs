import http from 'node:http'
import { networkInterfaces } from 'node:os'

const PAGE = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Darkness · painel</title>
<style>
:root{color-scheme:dark;--bg:#0b0d12;--card:#151923;--line:#232a38;--txt:#e6e9f0;--dim:#8a93a6;--acc:#7c3aed;--ok:#22c55e;--bad:#ef4444;--warn:#f59e0b}
*{box-sizing:border-box}body{margin:0;font:14px/1.45 system-ui,sans-serif;background:var(--bg);color:var(--txt)}
header{padding:16px 18px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;position:sticky;top:0;background:var(--bg);z-index:5}
h1{font-size:17px;margin:0}h1 span{color:var(--acc)}
.pill{padding:4px 10px;border-radius:99px;background:var(--card);border:1px solid var(--line);font-size:12px;white-space:nowrap}
main{padding:16px 18px;display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));max-width:1100px;margin:0 auto}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:13px}
.card h2{margin:0 0 8px;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--dim);font-weight:600}
.big{font-size:24px;font-weight:700}.sub{color:var(--dim);font-size:12px;word-break:break-word}
.row{display:flex;justify-content:space-between;gap:10px;padding:4px 0;border-bottom:1px dashed var(--line);align-items:center}.row:last-child{border:0}
.wide{grid-column:1/-1}
.bars{display:flex;align-items:flex-end;gap:6px;height:100px}
.bar{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;font-size:10px;color:var(--dim)}
.bar i{display:block;width:100%;background:linear-gradient(var(--acc),#3b82f6);border-radius:5px 5px 2px 2px;min-height:2px}
pre{margin:0;max-height:300px;overflow:auto;background:#0a0c11;border-radius:8px;padding:10px;font:11px/1.5 ui-monospace,Menlo,Consolas,monospace;color:#c9d1e0;white-space:pre-wrap;word-break:break-word}
.err{color:var(--bad)}.ok{color:var(--ok)}.warn{color:var(--warn)}
.btns{display:flex;flex-wrap:wrap;gap:8px}
button{appearance:none;border:1px solid var(--line);background:#1b212e;color:var(--txt);padding:8px 12px;border-radius:8px;font:inherit;font-size:13px;cursor:pointer}
button:active{transform:scale(.97)}
button.acc{background:var(--acc);border-color:var(--acc);color:#fff}
button.warnb{background:#5a3b0c;border-color:#8a5a12}
button:disabled{opacity:.5;cursor:default}
select{width:100%;background:#1b212e;color:var(--txt);border:1px solid var(--line);border-radius:8px;padding:8px;font:inherit;font-size:13px}
.badge{display:inline-block;padding:2px 8px;border-radius:99px;font-size:11px;margin-left:6px}
.toast{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);background:#1b212e;border:1px solid var(--line);padding:9px 16px;border-radius:99px;font-size:13px;opacity:0;transition:opacity .25s;pointer-events:none;max-width:90vw;text-align:center}
.toast.show{opacity:1}
@media (max-width:420px){.big{font-size:20px}header{padding:12px}main{padding:12px}}
</style></head>
<body>
<header><h1>🌑 <span>Darkness</span></h1><div class="pill" id="conn">carregando…</div></header>
<main>
  <div class="card"><h2>Ativo há</h2><div class="big" id="uptime">-</div><div class="sub" id="ver">-</div></div>
  <div class="card"><h2>Hoje</h2><div class="big" id="today-total">0</div><div class="sub" id="today-sub">figurinhas e cortes</div></div>
  <div class="card"><h2>Fila</h2><div class="big" id="queue">0</div><div class="sub" id="paused">-</div></div>
  <div class="card"><h2>Memória</h2><div class="big" id="ram">-</div><div class="sub" id="free">-</div></div>

  <div class="card wide">
    <h2>Controles</h2>
    <div class="btns">
      <button class="acc" id="b-pausar">⏸️ Pausar</button>
      <button class="acc" id="b-retomar">▶️ Retomar</button>
      <button id="b-ping">🏓 Ping</button>
      <button class="warnb" id="b-reiniciar">🔄 Reiniciar</button>
      <button id="b-atualizar">⬆️ Atualizar <span class="badge" id="upd-badge"></span></button>
    </div>
  </div>

  <div class="card wide">
    <h2>Configurações</h2>
    <div class="row"><span>👑 Dono</span><span class="sub" id="owner-val">-</span><button id="b-dono">Definir</button></div>
    <div class="row"><span>🍪 Cookies</span><span class="sub" id="cookies-val">-</span><button id="b-cookies">Definir</button></div>
    <div class="row" style="flex-wrap:wrap">
      <span>⭐ Grupo principal</span>
      <select id="group-select" style="flex:1;min-width:140px"><option>carregando…</option></select>
      <button id="b-grupo">Definir</button>
    </div>
  </div>

  <div class="card wide"><h2>Últimos 7 dias</h2><div class="bars" id="week"></div></div>
  <div class="card"><h2>Sistema</h2>
    <div class="row"><span>yt-dlp</span><span id="ytdlp">-</span></div>
    <div class="row"><span>Backup</span><span id="backup">-</span></div>
    <div class="row"><span>Último ping</span><span id="ping">-</span></div>
  </div>
  <div class="card wide"><h2>Logs</h2><pre id="logs">carregando…</pre></div>
</main>
<div class="toast" id="toast"></div>
<script>
var q=new URLSearchParams(location.search), t=q.get('t')||'';
function withToken(p){return p+(t?((p.indexOf('?')>-1)?'&':'?')+'t='+encodeURIComponent(t):'')}
function api(p){var c=new AbortController();var to=setTimeout(function(){c.abort()},6000);return fetch(withToken(p),{signal:c.signal}).then(function(r){clearTimeout(to);if(!r.ok)throw new Error('HTTP '+r.status+(r.status===401?' (token)':''));return r.json()},function(e){clearTimeout(to);throw e})}
function post(p,body){var c=new AbortController();var to=setTimeout(function(){c.abort()},15000);return fetch(withToken(p),{method:'POST',signal:c.signal,headers:{'content-type':'application/json'},body:JSON.stringify(body||{})}).then(function(r){clearTimeout(to);return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)throw new Error(j.msg||('HTTP '+r.status));return j})},function(e){clearTimeout(to);throw e})}
function set(id,v){var el=document.getElementById(id);if(el)el.textContent=v}
var toastTimer=null;
function toast(msg){var el=document.getElementById('toast');el.textContent=msg;el.className='toast show';clearTimeout(toastTimer);toastTimer=setTimeout(function(){el.className='toast'},3200)}
var LABEL={figurinha:'figurinhas',figurinha_som:'com som',corte:'cortes',audio:'áudios',erro:'erros'};
var UPD_LABEL={'atualizado':['Em dia','ok'],'disponivel':['Disponível','warn'],'pendente-local':['Pendente (editado)','warn'],'divergente':['Divergente','err'],'offline':['Sem conexão','dim'],'sem-upstream':['Sem upstream','dim'],'sem-git':['Sem git','dim']};
function render(s){
  set('conn',s.conn==='open'?'● online':s.conn);
  document.getElementById('conn').className='pill '+(s.conn==='open'?'ok':'err');
  set('uptime',s.uptime);set('ver','v'+s.version+' · '+s.commit);
  var h=s.stats.today||{};
  var tot=(h.figurinha||0)+(h.figurinha_som||0)+(h.corte||0);
  set('today-total',tot);
  set('today-sub',Object.keys(LABEL).map(function(k){return (h[k]||0)+' '+LABEL[k]}).join(' · '));
  set('queue',s.queued);set('paused',s.paused?'⏸️ pausado':'atendendo');
  set('ram',s.ram);set('free','livre no sistema: '+s.free);
  set('ytdlp',s.ytdlp);set('backup',s.backup);set('ping',s.ping);
  set('owner-val',s.owner||'não definido');
  set('cookies-val',s.cookies||'não definido');
  document.getElementById('b-pausar').disabled=!!s.paused;
  document.getElementById('b-retomar').disabled=!s.paused;
  var u=s.update||{},ul=UPD_LABEL[u.state]||['?','dim'],badge=document.getElementById('upd-badge');
  badge.textContent=ul[0];badge.className='badge '+ul[1];
  document.getElementById('b-atualizar').disabled=(u.state==='atualizado'||u.state==='sem-git'||u.state==='sem-upstream');
  var max=1;s.stats.week.forEach(function(d){max=Math.max(max,(d.figurinha||0)+(d.figurinha_som||0)+(d.corte||0))});
  document.getElementById('week').innerHTML=s.stats.week.map(function(d){
    var v=(d.figurinha||0)+(d.figurinha_som||0)+(d.corte||0);
    return '<div class="bar" title="'+v+'"><span>'+v+'</span><i style="height:'+Math.max(2,Math.round(v/max*100))+'%"></i><span>'+d.day.slice(5)+'</span></div>'
  }).join('');
  window.__mainGroupJid=s.mainGroupJid||'';
}
function logs(lines){
  var pre=document.getElementById('logs'), atBottom=pre.scrollTop+pre.clientHeight>=pre.scrollHeight-20;
  pre.textContent=lines.map(function(l){return l.m}).join('\\n');
  if(atBottom)pre.scrollTop=pre.scrollHeight;
}
var groupsLoaded=false;
function loadGroups(){
  if(groupsLoaded)return;
  api('/api/groups').then(function(list){
    var sel=document.getElementById('group-select');
    if(!list.length){sel.innerHTML='<option value="">nenhum grupo encontrado</option>';return}
    sel.innerHTML=list.map(function(g){return '<option value="'+g.jid+'">'+g.name+'</option>'}).join('');
    if(window.__mainGroupJid)sel.value=window.__mainGroupJid;
    groupsLoaded=true;
  }).catch(function(){document.getElementById('group-select').innerHTML='<option value="">erro ao carregar</option>'})
}
function fail(e){var m=(e&&e.name==='AbortError')?'o servidor demorou demais':(e&&e.message)||'erro';set('conn','erro: '+m);document.getElementById('conn').className='pill err'}
function tick(){
  api('/api/status').then(function(s){try{render(s);loadGroups()}catch(e){fail(e)}}).catch(fail);
  api('/api/logs').then(function(l){try{logs(l)}catch(e){}}).catch(function(){});
}
tick();setInterval(tick,5000);

function act(action,payload,label){
  return post('/api/action',{action:action,payload:payload}).then(function(r){
    toast((label?label+': ':'')+(r.msg||'ok'));
    setTimeout(tick,400);
  }).catch(function(e){toast('Erro: '+e.message)});
}
document.getElementById('b-pausar').onclick=function(){act('pausar',null,'Pausar')};
document.getElementById('b-retomar').onclick=function(){act('retomar',null,'Retomar')};
document.getElementById('b-ping').onclick=function(){act('ping',null,'Ping')};
document.getElementById('b-reiniciar').onclick=function(){if(confirm('Reiniciar o bot agora?'))act('reiniciar',null,'Reiniciar')};
document.getElementById('b-atualizar').onclick=function(){act('atualizar',null,'Atualizar')};
document.getElementById('b-dono').onclick=function(){
  var v=prompt('Número do dono (DDI+DDD+número), ex: 5511999999999:');
  if(v)act('dono',{value:v},'Dono')
};
document.getElementById('b-cookies').onclick=function(){
  var v=prompt('Caminho do arquivo de cookies (deixe em branco para ver o atual, ou "off" para remover):');
  if(v!==null)act('cookies',{value:v},'Cookies')
};
document.getElementById('b-grupo').onclick=function(){
  var sel=document.getElementById('group-select'),jid=sel.value;
  if(!jid){toast('Escolha um grupo na lista');return}
  act('grupo',{jid:jid},'Grupo principal')
};
</script>
</body></html>`

function lanIp() {
  for (const list of Object.values(networkInterfaces())) {
    for (const i of list || []) {
      if (i.family === 'IPv4' && !i.internal) return i.address
    }
  }
  return null
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (c) => {
      data += c
      if (data.length > 100_000) req.destroy()
    })
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {})
      } catch {
        reject(new Error('JSON inválido'))
      }
    })
    req.on('error', reject)
  })
}

export function startPanel({ host, port, token, getStatus, getLogs, getGroups, onAction, log, logErr }) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost')
    const given = url.searchParams.get('t') || req.headers['x-token'] || ''
    if (token && given !== token) {
      res.writeHead(401, { 'content-type': 'application/json; charset=utf-8' })
      return res.end(JSON.stringify({ erro: 'token inválido' }))
    }
    try {
      if (url.pathname === '/api/status') {
        const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('demorou demais')), 8000))
        const body = JSON.stringify(await Promise.race([getStatus(), timeout]))
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        return res.end(body)
      }
      if (url.pathname === '/api/logs') {
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        return res.end(JSON.stringify(getLogs()))
      }
      if (url.pathname === '/api/groups') {
        const list = getGroups ? await getGroups() : []
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        return res.end(JSON.stringify(list))
      }
      if (url.pathname === '/api/action' && req.method === 'POST') {
        if (!onAction) {
          res.writeHead(501, { 'content-type': 'application/json; charset=utf-8' })
          return res.end(JSON.stringify({ ok: false, msg: 'Ações não disponíveis' }))
        }
        const { action, payload } = await readBody(req)
        const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('demorou demais')), 14000))
        const result = await Promise.race([onAction(action, payload), timeout])
        res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        return res.end(JSON.stringify(result))
      }
      if (url.pathname === '/' || url.pathname === '/index.html') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' })
        return res.end(PAGE)
      }
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('não encontrado')
    } catch (e) {
      logErr('Painel:', e.message)
      if (!res.headersSent) {
        res.writeHead(503, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
        res.end(JSON.stringify({ erro: e.message }))
      } else {
        res.end()
      }
    }
  })
  server.on('error', (e) => logErr(`Painel não abriu em ${host}:${port}: ${e.message}`))
  server.listen(port, host, () => {
    const suffix = token ? `/?t=${token}` : '/'
    log(`🖥️  Painel no PC: http://${lanIp() || 'IP-DO-CELULAR'}:${port}${suffix}`)
    log(`   Painel no celular: http://localhost:${port}${suffix}`)
    if (token) log('   (acesso pela rede exige o token no link)')
  })
  return server
}
