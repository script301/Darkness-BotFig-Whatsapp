import http from 'node:http'
import { networkInterfaces } from 'node:os'

const PAGE = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Darkness · painel</title>
<style>
:root{--side:#5b3df5;--side2:#7c5cff;--bg:#eef0fb;--card:#fff;--txt:#1f2340;--dim:#7d83a1;--line:#e6e8f5;--pink:#f472b6;--green:#34d399;--yel:#facc15;--blue:#60a5fa;--purp:#8b5cf6;--bad:#ef4444;--shadow:0 8px 24px rgba(40,40,90,.08)}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;font:14px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;background:var(--bg);color:var(--txt);display:flex;min-height:100vh}
aside{width:210px;flex-shrink:0;background:linear-gradient(180deg,var(--side),var(--side2));color:#fff;padding:20px 14px;position:sticky;top:0;height:100vh;display:flex;flex-direction:column;gap:6px}
.logo{display:flex;align-items:center;gap:10px;font-weight:700;font-size:16px;margin-bottom:18px}
.logo b{width:34px;height:34px;border-radius:10px;background:#fff;color:var(--side);display:grid;place-items:center;font-size:17px}
nav a{display:flex;align-items:center;gap:10px;color:#e8e4ff;text-decoration:none;padding:10px 12px;border-radius:12px;font-size:14px}
nav a:hover,nav a.on{background:rgba(255,255,255,.16);color:#fff}
.side-foot{margin-top:auto;font-size:11px;opacity:.75;padding:8px 12px}
main{flex:1;min-width:0;padding:22px 26px 60px}
header{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:18px;flex-wrap:wrap}
h1{margin:0;font-size:20px}
.pill{padding:6px 12px;border-radius:99px;background:var(--card);box-shadow:var(--shadow);font-size:12px;white-space:nowrap}
.pill.ok{color:#059669}.pill.err{color:var(--bad)}
section{margin-bottom:22px;scroll-margin-top:16px}
h2{font-size:13px;color:var(--dim);text-transform:uppercase;letter-spacing:.07em;margin:0 0 10px;font-weight:700}
.grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}
.card{background:var(--card);border-radius:18px;box-shadow:var(--shadow);padding:16px}
.card .lbl{color:var(--dim);font-size:12px;margin-bottom:6px}
.big{font-size:26px;font-weight:700}
.sub{color:var(--dim);font-size:12px;word-break:break-word}
.wide{grid-column:1/-1}
.row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:9px 0;border-bottom:1px solid var(--line);flex-wrap:wrap}
.row:last-child{border:0}
.row .k{color:var(--dim);font-size:13px}.row .v{font-weight:600;text-align:right;word-break:break-word}
.btns{display:flex;flex-wrap:wrap;gap:10px}
button{appearance:none;border:0;background:#f1f2fb;color:var(--txt);padding:10px 14px;border-radius:12px;font:inherit;font-size:13px;font-weight:600;cursor:pointer;transition:transform .08s,opacity .2s}
button:active{transform:scale(.97)}
button.p{background:var(--side);color:#fff}
button.g{background:#dcfce7;color:#166534}
button.y{background:#fef3c7;color:#92400e}
button.r{background:#fee2e2;color:#991b1b}
button:disabled{opacity:.45;cursor:default}
select,input{width:100%;background:#f6f7fd;color:var(--txt);border:1px solid var(--line);border-radius:12px;padding:10px;font:inherit;font-size:13px}
.tag{display:inline-block;padding:3px 9px;border-radius:99px;font-size:11px;font-weight:700}
.t-ok{background:#dcfce7;color:#166534}.t-warn{background:#fef3c7;color:#92400e}.t-err{background:#fee2e2;color:#991b1b}.t-dim{background:#eceefa;color:#5b6180}
.ring{display:flex;align-items:center;gap:14px}
.ring svg{width:74px;height:74px;flex-shrink:0}
.bars{display:flex;align-items:flex-end;gap:10px;height:150px;padding-top:8px}
.bar{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;font-size:11px;color:var(--dim)}
.bar i{display:block;width:100%;max-width:38px;border-radius:10px 10px 4px 4px;background:linear-gradient(180deg,var(--purp),var(--side));min-height:4px}
.bar b{color:var(--txt);font-size:12px;margin-bottom:4px}
pre{margin:0;max-height:340px;overflow:auto;background:#1c1f38;color:#d6d9f2;border-radius:14px;padding:12px;font:11.5px/1.5 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;word-break:break-word}
.toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%) translateY(20px);background:var(--txt);color:#fff;padding:11px 18px;border-radius:99px;font-size:13px;opacity:0;transition:all .25s;pointer-events:none;max-width:92vw;text-align:center;z-index:9}
.toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
.menu-btn{display:none}
@media (max-width:860px){
  body{display:block}
  aside{position:sticky;top:0;height:auto;flex-direction:row;align-items:center;padding:10px 12px;gap:8px;overflow-x:auto;z-index:8}
  .logo{margin:0;font-size:14px}.logo b{width:28px;height:28px;font-size:14px}
  nav{display:flex;gap:4px}
  nav a{padding:8px 10px;font-size:12px;white-space:nowrap}
  .side-foot{display:none}
  main{padding:14px 12px 60px}
  .big{font-size:22px}
}
@media (max-width:420px){.grid{grid-template-columns:1fr 1fr}.card{padding:12px}.big{font-size:19px}}
</style></head>
<body>
<aside>
  <div class="logo"><b>D</b> Darkness</div>
  <nav>
    <a href="#visao" class="on">📊 Visão geral</a>
    <a href="#controles">🎛️ Controles</a>
    <a href="#config">⚙️ Configurações</a>
    <a href="#dispositivo">💻 Dispositivo</a>
    <a href="#semana">📈 Semana</a>
    <a href="#logs">🧾 Logs</a>
  </nav>
  <div class="side-foot" id="ver-side">-</div>
</aside>

<main>
  <header>
    <h1>Painel</h1>
    <div class="pill" id="conn">carregando…</div>
  </header>

  <section id="visao">
    <h2>Visão geral</h2>
    <div class="grid">
      <div class="card"><div class="lbl">Ativo há</div><div class="big" id="uptime">-</div><div class="sub" id="ver">-</div></div>
      <div class="card"><div class="lbl">Hoje</div><div class="big" id="today-total">0</div><div class="sub" id="today-sub">-</div></div>
      <div class="card"><div class="lbl">Fila</div><div class="big" id="queue">0</div><div class="sub" id="paused">-</div></div>
      <div class="card"><div class="lbl">Memória do bot</div><div class="big" id="ram">-</div><div class="sub" id="free">-</div></div>
    </div>
  </section>

  <section id="controles">
    <h2>Controles</h2>
    <div class="card">
      <div class="btns">
        <button class="p" id="b-pausar">⏸️ Pausar</button>
        <button class="g" id="b-retomar">▶️ Retomar</button>
        <button id="b-ping">🏓 Ping</button>
        <button class="y" id="b-reiniciar">🔄 Reiniciar</button>
        <button id="b-atualizar">⬆️ Atualizar <span class="tag t-dim" id="upd-badge"></span></button>
      </div>
    </div>
  </section>

  <section id="config">
    <h2>Configurações</h2>
    <div class="card">
      <div class="row"><span class="k">👑 Dono</span><span class="v" id="owner-val">-</span><button id="b-dono">Definir</button></div>
      <div class="row"><span class="k">🍪 Cookies</span><span class="v" id="cookies-val">-</span><button id="b-cookies">Definir</button></div>
      <div class="row"><span class="k">⭐ Grupo principal</span>
        <div style="display:flex;gap:8px;flex:1;min-width:200px;justify-content:flex-end">
          <select id="group-select" style="max-width:280px"><option>carregando…</option></select>
          <button id="b-grupo">Definir</button>
        </div>
      </div>
    </div>
  </section>

  <section id="dispositivo">
    <h2>Dispositivo</h2>
    <div class="grid">
      <div class="card"><div class="lbl">Aparelho</div><div class="big" id="d-nome">-</div><div class="sub" id="d-host">-</div></div>
      <div class="card"><div class="lbl">Sistema</div><div class="big" id="d-so" style="font-size:17px">-</div><div class="sub" id="d-arch">-</div></div>
      <div class="card ring"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" fill="none" stroke="#eceefa" stroke-width="4"/><circle id="ring-cpu" cx="18" cy="18" r="15.5" fill="none" stroke="#8b5cf6" stroke-width="4" stroke-linecap="round" stroke-dasharray="0 100" transform="rotate(-90 18 18)"/></svg><div><div class="lbl">Processador em uso</div><div class="big" id="d-cpu">-</div><div class="sub" id="d-cpu-sub">-</div></div></div>
      <div class="card ring"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" fill="none" stroke="#eceefa" stroke-width="4"/><circle id="ring-ram" cx="18" cy="18" r="15.5" fill="none" stroke="#34d399" stroke-width="4" stroke-linecap="round" stroke-dasharray="0 100" transform="rotate(-90 18 18)"/></svg><div><div class="lbl">Memória RAM em uso</div><div class="big" id="d-ram">-</div><div class="sub" id="d-ram-sub">-</div></div></div>
      <div class="card ring"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" fill="none" stroke="#eceefa" stroke-width="4"/><circle id="ring-disk" cx="18" cy="18" r="15.5" fill="none" stroke="#60a5fa" stroke-width="4" stroke-linecap="round" stroke-dasharray="0 100" transform="rotate(-90 18 18)"/></svg><div><div class="lbl">Armazenamento em uso</div><div class="big" id="d-disk">-</div><div class="sub" id="d-disk-sub">-</div></div></div>
      <div class="card ring"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.5" fill="none" stroke="#eceefa" stroke-width="4"/><circle id="ring-bat" cx="18" cy="18" r="15.5" fill="none" stroke="#facc15" stroke-width="4" stroke-linecap="round" stroke-dasharray="0 100" transform="rotate(-90 18 18)"/></svg><div><div class="lbl">Bateria</div><div class="big" id="d-bat">-</div><div class="sub" id="d-bat-sub">-</div></div></div>
      <div class="card wide">
        <div class="row"><span class="k">Processador</span><span class="v" id="d-cpu-model">-</span></div>
        <div class="row"><span class="k">Núcleos</span><span class="v" id="d-cores">-</span></div>
        <div class="row"><span class="k">Carga média (1/5/15 min)</span><span class="v" id="d-load">-</span></div>
        <div class="row"><span class="k">Versão Android</span><span class="v" id="d-android">-</span></div>
        <div class="row"><span class="k">Temperatura</span><span class="v" id="d-temp">-</span></div>
        <div class="row"><span class="k">Consumo</span><span class="v" id="d-watts">-</span></div>
        <div class="row"><span class="k">Ligado há</span><span class="v" id="d-uptime">-</span></div>
        <div class="row"><span class="k">Node.js</span><span class="v" id="d-node">-</span></div>
        <div class="row"><span class="k">Bot (PID / RAM)</span><span class="v" id="d-bot">-</span></div>
      </div>
    </div>
  </section>

  <section id="semana">
    <h2>Últimos 7 dias</h2>
    <div class="card"><div class="bars" id="week"></div></div>
  </section>

  <section>
    <h2>Sistema do bot</h2>
    <div class="card">
      <div class="row"><span class="k">yt-dlp</span><span class="v" id="ytdlp">-</span></div>
      <div class="row"><span class="k">Backup</span><span class="v" id="backup">-</span></div>
      <div class="row"><span class="k">Último ping</span><span class="v" id="ping">-</span></div>
      <div class="row"><span class="k">Atualização</span><span class="v" id="upd-state">-</span></div>
    </div>
  </section>

  <section id="logs">
    <h2>Logs</h2>
    <pre id="logs">carregando…</pre>
  </section>
</main>
<div class="toast" id="toast"></div>

<script>
var q=new URLSearchParams(location.search), t=q.get('t')||'';
function withToken(p){return p+(t?((p.indexOf('?')>-1)?'&':'?')+'t='+encodeURIComponent(t):'')}
function api(p){var c=new AbortController();var to=setTimeout(function(){c.abort()},7000);return fetch(withToken(p),{signal:c.signal}).then(function(r){clearTimeout(to);if(!r.ok)throw new Error('HTTP '+r.status+(r.status===401?' (token)':''));return r.json()},function(e){clearTimeout(to);throw e})}
function post(p,body){var c=new AbortController();var to=setTimeout(function(){c.abort()},15000);return fetch(withToken(p),{method:'POST',signal:c.signal,headers:{'content-type':'application/json'},body:JSON.stringify(body||{})}).then(function(r){clearTimeout(to);return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)throw new Error(j.msg||('HTTP '+r.status));return j})},function(e){clearTimeout(to);throw e})}
function $(id){return document.getElementById(id)}
function set(id,v){var el=$(id);if(el)el.textContent=(v===null||v===undefined)?'-':v}
function ring(id,pct){var el=$(id);if(!el)return;var p=Math.max(0,Math.min(100,Number(pct)||0));el.setAttribute('stroke-dasharray',p+' 100')}
var toastTimer=null;
function toast(msg){var el=$('toast');el.textContent=msg;el.className='toast show';clearTimeout(toastTimer);toastTimer=setTimeout(function(){el.className='toast'},3200)}
var LABEL={figurinha:'figurinhas',figurinha_som:'com som',corte:'cortes',audio:'áudios',erro:'erros'};
var UPD={'atualizado':['Em dia','t-ok'],'disponivel':['Disponível','t-warn'],'pendente-local':['Pendente (editado)','t-warn'],'divergente':['Divergente','t-err'],'offline':['Sem conexão','t-dim'],'sem-upstream':['Sem upstream','t-dim'],'sem-git':['Sem git','t-dim']};
function render(s){
  $('conn').textContent=s.conn==='open'?'● online':s.conn;
  $('conn').className='pill '+(s.conn==='open'?'ok':'err');
  set('uptime',s.uptime);set('ver','v'+s.version+' · '+s.commit);set('ver-side','v'+s.version);
  var h=s.stats.today||{};
  set('today-total',(h.figurinha||0)+(h.figurinha_som||0)+(h.corte||0));
  set('today-sub',Object.keys(LABEL).map(function(k){return (h[k]||0)+' '+LABEL[k]}).join(' · '));
  set('queue',s.queued);set('paused',s.paused?'⏸️ pausado':'atendendo');
  set('ram',s.ram);set('free','livre no sistema: '+s.free);
  set('ytdlp',s.ytdlp);set('backup',s.backup);set('ping',s.ping);
  set('owner-val',s.owner||'não definido');set('cookies-val',s.cookies||'não definido');
  $('b-pausar').disabled=!!s.paused;$('b-retomar').disabled=!s.paused;
  var u=s.update||{},ul=UPD[u.state]||['?','t-dim'];
  $('upd-badge').textContent=ul[0];$('upd-badge').className='tag '+ul[1];
  set('upd-state',ul[0]+(u.local?' ('+u.local+' → '+u.remote+')':''));
  $('b-atualizar').disabled=(u.state==='atualizado'||u.state==='sem-git'||u.state==='sem-upstream');
  var max=1;s.stats.week.forEach(function(d){max=Math.max(max,(d.figurinha||0)+(d.figurinha_som||0)+(d.corte||0))});
  $('week').innerHTML=s.stats.week.map(function(d){
    var v=(d.figurinha||0)+(d.figurinha_som||0)+(d.corte||0);
    return '<div class="bar"><b>'+v+'</b><i style="height:'+Math.max(4,Math.round(v/max*100))+'%"></i><span>'+d.day.slice(5)+'</span></div>'
  }).join('');
  window.__mainGroupJid=s.mainGroupJid||'';
}
function renderDevice(d){
  set('d-nome',d.nome);set('d-host',d.hostname);set('d-so',d.sistema);set('d-arch',d.arquitetura+' · '+d.plataforma);
  set('d-cpu',d.cpuUsoPct===null?'calculando…':d.cpuUsoPct+'%');
  set('d-cpu-sub',d.cpuLivrePct===null?'-':'livre: '+d.cpuLivrePct+'%');ring('ring-cpu',d.cpuUsoPct||0);
  set('d-ram',d.ramUsoPct+'%');set('d-ram-sub',d.ramUsadaMB+' MB usados · '+d.ramLivreMB+' MB livres de '+d.ramTotalMB+' MB');ring('ring-ram',d.ramUsoPct);
  var st=d.armazenamento;
  set('d-disk',st?st.usedPct+'%':'-');set('d-disk-sub',st?(st.freeGB.toFixed(1)+' GB livres de '+st.totalGB.toFixed(1)+' GB'):'-');ring('ring-disk',st?st.usedPct:0);
  var b=d.bateria;
  set('d-bat',b&&b.percent!==null?b.percent+'%':'sem bateria');
  set('d-bat-sub',b?((b.status||'')+(b.source?' · '+b.source:'')):'não disponível neste aparelho');
  ring('ring-bat',b&&b.percent!==null?b.percent:0);
  set('d-cpu-model',d.processador);set('d-cores',d.nucleos);
  set('d-load',d.cargaMedia?d.cargaMedia.join(' / '):'não disponível no Windows');
  set('d-android',d.androidVersion?'Android '+d.androidVersion:'-');
  set('d-temp',b&&b.tempC!==null&&b.tempC!==undefined?b.tempC+' °C':'não informado pelo sistema');
  set('d-watts',d.consumoW!==null&&d.consumoW!==undefined?d.consumoW+' W':'não informado pelo sistema');
  var up=d.uptimeDispositivo;set('d-uptime',Math.floor(up/86400)+'d '+Math.floor(up%86400/3600)+'h '+Math.floor(up%3600/60)+'min');
  set('d-node','v'+d.nodeVersion);set('d-bot','PID '+d.botPid+' · '+d.botRamMB+' MB');
}
function logs(lines){
  var pre=$('logs'),atBottom=pre.scrollTop+pre.clientHeight>=pre.scrollHeight-20;
  pre.textContent=lines.map(function(l){return l.m}).join('\\n');
  if(atBottom)pre.scrollTop=pre.scrollHeight;
}
var groupsLoaded=false;
function loadGroups(){
  if(groupsLoaded)return;
  api('/api/groups').then(function(list){
    var sel=$('group-select');
    if(!list.length){sel.innerHTML='<option value="">nenhum grupo encontrado</option>';return}
    sel.innerHTML=list.map(function(g){return '<option value="'+g.jid+'">'+g.name+'</option>'}).join('');
    if(window.__mainGroupJid)sel.value=window.__mainGroupJid;
    groupsLoaded=true;
  }).catch(function(){$('group-select').innerHTML='<option value="">erro ao carregar</option>'})
}
function fail(e){var m=(e&&e.name==='AbortError')?'o servidor demorou demais':(e&&e.message)||'erro';$('conn').textContent='erro: '+m;$('conn').className='pill err'}
function tick(){
  api('/api/status').then(function(s){try{render(s);loadGroups()}catch(e){fail(e)}}).catch(fail);
  api('/api/logs').then(function(l){try{logs(l)}catch(e){}}).catch(function(){});
}
function tickDevice(){
  api('/api/device').then(function(d){try{renderDevice(d)}catch(e){}}).catch(function(){});
}
tick();tickDevice();setInterval(tick,5000);setInterval(tickDevice,8000);

function act(action,payload,label){
  return post('/api/action',{action:action,payload:payload}).then(function(r){
    toast((label?label+': ':'')+(r.msg||'ok'));setTimeout(tick,400);
  }).catch(function(e){toast('Erro: '+e.message)});
}
$('b-pausar').onclick=function(){act('pausar',null,'Pausar')};
$('b-retomar').onclick=function(){act('retomar',null,'Retomar')};
$('b-ping').onclick=function(){act('ping',null,'Ping')};
$('b-reiniciar').onclick=function(){if(confirm('Reiniciar o bot agora?'))act('reiniciar',null,'Reiniciar')};
$('b-atualizar').onclick=function(){act('atualizar',null,'Atualizar')};
$('b-dono').onclick=function(){var v=prompt('Número do dono (DDI+DDD+número), ex: 5511999999999:');if(v)act('dono',{value:v},'Dono')};
$('b-cookies').onclick=function(){var v=prompt('Caminho do arquivo de cookies (ou "off" para remover):');if(v!==null)act('cookies',{value:v},'Cookies')};
$('b-grupo').onclick=function(){var jid=$('group-select').value;if(!jid){toast('Escolha um grupo na lista');return}act('grupo',{jid:jid},'Grupo principal')};

var links=document.querySelectorAll('nav a');
function onScroll(){var y=window.scrollY+80,cur=links[0];links.forEach(function(a){var s=document.querySelector(a.getAttribute('href'));if(s&&s.offsetTop<=y)cur=a});links.forEach(function(a){a.classList.toggle('on',a===cur)})}
window.addEventListener('scroll',onScroll,{passive:true});
</script>
</body></html>`

const LOOPBACK = ['127.0.0.1', '::1', 'localhost']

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

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }

export function startPanel({ host, port, token, getStatus, getLogs, getGroups, getDevice, onAction, log, logErr }) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost')
    const given = url.searchParams.get('t') || req.headers['x-token'] || ''
    if (token && given !== token) {
      res.writeHead(401, JSON_HEADERS)
      return res.end(JSON.stringify({ erro: 'token inválido' }))
    }
    try {
      if (url.pathname === '/api/status') {
        const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('demorou demais')), 8000))
        const body = JSON.stringify(await Promise.race([getStatus(), timeout]))
        res.writeHead(200, JSON_HEADERS)
        return res.end(body)
      }
      if (url.pathname === '/api/device' && getDevice) {
        const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('demorou demais')), 8000))
        const body = JSON.stringify(await Promise.race([getDevice(), timeout]))
        res.writeHead(200, JSON_HEADERS)
        return res.end(body)
      }
      if (url.pathname === '/api/logs') {
        res.writeHead(200, JSON_HEADERS)
        return res.end(JSON.stringify(getLogs()))
      }
      if (url.pathname === '/api/groups') {
        const list = getGroups ? await getGroups() : []
        res.writeHead(200, JSON_HEADERS)
        return res.end(JSON.stringify(list))
      }
      if (url.pathname === '/api/action' && req.method === 'POST') {
        if (!onAction) {
          res.writeHead(501, JSON_HEADERS)
          return res.end(JSON.stringify({ ok: false, msg: 'Ações não disponíveis' }))
        }
        const { action, payload } = await readBody(req)
        const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('demorou demais')), 14000))
        const result = await Promise.race([onAction(action, payload), timeout])
        res.writeHead(200, JSON_HEADERS)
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
        res.writeHead(503, JSON_HEADERS)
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
