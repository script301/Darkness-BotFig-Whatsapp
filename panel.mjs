import http from 'node:http'
import { networkInterfaces } from 'node:os'
import { readFileSync } from 'node:fs'

let logoPngBuffer = null
try {
  const b64 = readFileSync('./logo-base64.txt', 'utf8').trim()
  logoPngBuffer = Buffer.from(b64, 'base64')
} catch {}

const PAGE = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Darkness · Bot de Figurinhas</title>
  <link rel="icon" type="image/png" href="/logo.png">
  <link rel="shortcut icon" href="/logo.png">
  <link rel="apple-touch-icon" href="/logo.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
  <style>
    :root {
      --bg: #080D18;
      --sidebar: #0D1525;
      --card: #121E30;
      --border: #23344A;
      --cyan: #22D3EE;
      --cyan-hover: #06b6d4;
      --blue: #2685F5;
      --text: #E5EDF8;
      --text-dim: #91A4BD;
      --success: #34D399;
      --warning: #FBBF24;
      --error: #F87171;
      --radius: 10px;
      --shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Inter', system-ui, -apple-system, sans-serif;
      background-color: var(--bg);
      color: var(--text);
      display: flex;
      min-height: 100vh;
      overflow-x: hidden;
    }
    aside {
      width: 260px;
      background-color: var(--sidebar);
      border-right: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      position: fixed;
      top: 0; bottom: 0; left: 0;
      z-index: 100;
      transition: transform 0.3s ease;
    }
    .logo-area {
      padding: 24px 20px;
      display: flex;
      align-items: center;
      gap: 12px;
      border-bottom: 1px solid var(--border);
    }
    .logo-img {
      width: 40px; height: 40px;
      border-radius: 10px;
      object-fit: cover;
      box-shadow: 0 0 16px rgba(34, 211, 238, 0.4);
      border: 1px solid rgba(34, 211, 238, 0.35);
      background: rgba(34, 211, 238, 0.05);
      flex-shrink: 0;
    }
    .logo-icon {
      width: 40px; height: 40px;
      background: rgba(34, 211, 238, 0.1);
      border: 1px solid rgba(34, 211, 238, 0.3);
      border-radius: 10px;
      display: grid; place-items: center;
      color: var(--cyan);
      font-weight: 700;
      font-size: 20px;
    }
    .logo-text {
      font-size: 18px; font-weight: 700;
      letter-spacing: -0.5px;
      color: var(--text);
    }
    .logo-text span { color: var(--cyan); }
    .nav-container { flex: 1; padding: 20px 12px; overflow-y: auto; }
    .nav-category {
      font-size: 11px; text-transform: uppercase;
      letter-spacing: 0.1em; color: var(--text-dim);
      padding: 10px 12px; margin-top: 10px; font-weight: 600;
    }
    .nav-item {
      display: flex; align-items: center; gap: 12px;
      padding: 12px; color: var(--text-dim); text-decoration: none;
      border-radius: var(--radius); font-size: 14px; font-weight: 500;
      transition: all 0.2s ease; margin-bottom: 4px; cursor: pointer;
    }
    .nav-item:hover { background: rgba(255, 255, 255, 0.03); color: var(--text); }
    .nav-item.active {
      background: rgba(34, 211, 238, 0.1);
      color: var(--cyan);
      border: 1px solid rgba(34, 211, 238, 0.2);
    }
    .nav-item svg { width: 18px; height: 18px; flex-shrink: 0; }
    .sidebar-footer {
      padding: 16px; border-top: 1px solid var(--border);
      background: rgba(0,0,0,0.2);
    }
    .system-status { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--text-dim); }
    .status-dot {
      width: 8px; height: 8px; border-radius: 50%;
      background: var(--success); box-shadow: 0 0 8px rgba(52, 211, 153, 0.6);
    }
    .status-dot.offline { background: var(--error); box-shadow: 0 0 8px rgba(248, 113, 113, 0.6); }

    main { flex: 1; margin-left: 260px; padding: 24px 32px; min-width: 0; }
    header {
      display: flex; justify-content: space-between; align-items: center;
      margin-bottom: 28px; flex-wrap: wrap; gap: 16px;
    }
    .breadcrumb { font-size: 13px; color: var(--text-dim); display: flex; align-items: center; gap: 8px; }
    .breadcrumb span { color: var(--text); font-weight: 500; }
    .header-right { display: flex; align-items: center; gap: 16px; }
    .search-box {
      background: var(--card); border: 1px solid var(--border);
      border-radius: var(--radius); padding: 8px 12px 8px 16px;
      color: var(--text); font-size: 13px; width: 220px;
    }
    .search-box:focus { outline: none; border-color: var(--cyan); }
    .user-avatar {
      width: 36px; height: 36px; border-radius: var(--radius);
      background: linear-gradient(135deg, var(--cyan), var(--blue));
      display: grid; place-items: center; font-weight: 700; color: #080D18; font-size: 14px;
    }

    .page-header { margin-bottom: 24px; }
    .page-title { font-size: 24px; font-weight: 700; margin: 0 0 6px 0; }
    .page-desc { font-size: 14px; color: var(--text-dim); margin: 0; }

    .dashboard-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 24px; }
    .card {
      background: var(--card); border: 1px solid var(--border);
      border-radius: 12px; padding: 20px; box-shadow: var(--shadow);
    }
    .card-label { font-size: 13px; color: var(--text-dim); margin-bottom: 8px; }
    .card-value { font-size: 26px; font-weight: 700; letter-spacing: -0.5px; margin-bottom: 6px; }
    .card-sub { font-size: 12px; color: var(--text-dim); }

    .main-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 20px; margin-bottom: 24px; }
    .bottom-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }

    .chart-container { position: relative; height: 240px; width: 100%; }

    .btn {
      background: var(--cyan); color: #080D18; border: none;
      padding: 10px 18px; border-radius: var(--radius);
      font-weight: 600; font-size: 13px; cursor: pointer;
      display: inline-flex; align-items: center; gap: 8px;
      transition: background 0.2s, transform 0.1s; text-decoration: none;
    }
    .btn:hover { background: var(--cyan-hover); }
    .btn:active { transform: scale(0.98); }
    .btn.secondary { background: transparent; border: 1px solid var(--border); color: var(--text); }
    .btn.secondary:hover { border-color: var(--cyan); color: var(--cyan); }
    .btn.danger { background: var(--error); color: #fff; }
    .btn.warning { background: var(--warning); color: #080D18; }

    .progress-group { margin-bottom: 16px; }
    .progress-group:last-child { margin-bottom: 0; }
    .progress-info { display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 6px; }
    .progress-bar-bg { height: 8px; background: rgba(255,255,255,0.05); border-radius: 99px; overflow: hidden; }
    .progress-bar-fill { height: 100%; background: var(--cyan); border-radius: 99px; transition: width 0.4s ease; }

    table { width: 100%; border-collapse: collapse; text-align: left; font-size: 13px; }
    th { color: var(--text-dim); font-weight: 600; padding: 12px 16px; border-bottom: 1px solid var(--border); }
    td { padding: 14px 16px; border-bottom: 1px solid rgba(35, 52, 74, 0.4); }

    .view-section { display: none; }
    .view-section.active { display: block; }

    .form-group { margin-bottom: 16px; }
    label { display: block; font-size: 13px; color: var(--text-dim); margin-bottom: 6px; }
    input[type="text"], select {
      width: 100%; background: var(--bg); border: 1px solid var(--border);
      color: var(--text); padding: 10px 14px; border-radius: var(--radius);
      font-family: inherit; font-size: 13px;
    }
    input[type="text"]:focus, select:focus { outline: none; border-color: var(--cyan); }

    .toggle-row {
      display: flex; justify-content: space-between; align-items: center;
      padding: 14px 0; border-bottom: 1px solid var(--border);
      gap: 12px;
    }
    .toggle-row:last-child { border-bottom: none; }
    .toggle-info { display: flex; flex-direction: column; }
    .toggle-title { font-size: 14px; font-weight: 600; }
    .toggle-desc { font-size: 12px; color: var(--text-dim); }

    .toast {
      position: fixed; bottom: 24px; right: 24px;
      background: var(--card); border: 1px solid var(--border);
      color: var(--text); padding: 12px 20px; border-radius: var(--radius);
      box-shadow: 0 10px 30px rgba(0,0,0,0.5); font-size: 13px;
      display: flex; align-items: center; gap: 10px; z-index: 1000;
      opacity: 0; transform: translateY(20px); transition: all 0.3s ease; pointer-events: none;
    }
    .toast.show { opacity: 1; transform: translateY(0); pointer-events: auto; }

    @media (max-width: 1024px) {
      .dashboard-grid { grid-template-columns: repeat(2, 1fr); }
      .main-grid, .bottom-grid { grid-template-columns: 1fr; }
    }
    @media (max-width: 768px) {
      aside { transform: translateX(-100%); }
      aside.open { transform: translateX(0); }
      main { margin-left: 0; padding: 16px; }
      .dashboard-grid { grid-template-columns: 1fr; }
    }
    .logs-pre {
      background: #000; color: #0f0; padding: 15px; border-radius: 8px;
      font-family: 'Courier New', monospace; font-size: 12px; height: 350px;
      overflow-y: auto; white-space: pre-wrap; margin: 0;
    }
  </style>
</head>

<body>
  <aside id="sidebar">
    <div class="logo-area">
      <div class="logo-img" id="logo-img"><img src="/logo.png" alt="Darkness Logo" style="width:100%;height:100%;border-radius:10px;"></div>
      <div class="logo-text">Darkness <span>Bot</span></div>
    </div>
    <div class="nav-container">
      <div class="nav-category">Gerenciamento</div>
      <a class="nav-item active" href="#visao" onclick="switchView('visao', this); return false;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
        Visão geral
      </a>
      <a class="nav-item" href="#whatsapp" onclick="switchView('whatsapp', this); return false;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
        WhatsApp & Controles
      </a>
      <a class="nav-item" href="#controles-dono" onclick="switchView('controles-dono', this); return false;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
        Comandos do Dono
      </a>
      <a class="nav-item" href="#conversas" onclick="switchView('conversas', this); return false;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        Conversas
      </a>

      <div class="nav-category">Sistema</div>
      <a class="nav-item" href="#dispositivo" onclick="switchView('dispositivo', this); return false;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
        Dispositivo Detalhado
      </a>
      <a class="nav-item" href="#logs" onclick="switchView('logs', this); return false;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
        Logs
      </a>
      <a class="nav-item" href="#configuracoes" onclick="switchView('configuracoes', this); return false;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
        Configurações
      </a>
      <a class="nav-item" href="javascript:void(0)" onclick="limparAuth(); return false;">🧹 Limpar pasta auth</a>
      <a class="nav-item" href="#pareamento" onclick="switchView('pareamento', this); return false;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M2 8v4a2 2 0 0 0 2 2h4"/><path d="m22 8-4 4-4-4"/><path d="m12 20-8-4-8 4"/></svg>
        Emparelhamento
      </a>
    </div>
    <div class="sidebar-footer">
      <div class="system-status">
        <div class="status-dot" id="sidebar-status-dot"></div>
        <span id="sidebar-status-text">Sistema online</span>
      </div>
    </div>
  </aside>

  <main>
    <header>
      <div class="breadcrumb">
        <span>Darkness Bot</span> / <span id="current-crumb">Visão geral</span>
      </div>
      <div class="header-right">
        <input type="text" class="search-box" placeholder="Buscar no Darkness...">
        <div class="user-avatar">D</div>
      </div>
    </header>

    <!-- 1. VISÃO GERAL -->
    <div id="view-visao" class="view-section active">
      <div class="page-header">
        <h1 class="page-title">📊 Visão geral do Darkness</h1>
        <p class="page-desc">Estatísticas em tempo real de figurinhas produzidas e status do bot.</p>
      </div>

      <div class="dashboard-grid">
        <div class="card">
          <div class="card-label">Figurinhas Simples Hoje</div>
          <div class="card-value" id="stat-fig-simples">0</div>
          <div class="card-sub">Comando !s</div>
        </div>
        <div class="card">
          <div class="card-label">Figurinhas com Som Hoje</div>
          <div class="card-value" id="stat-fig-som">0</div>
          <div class="card-sub">Comandos !sa / !sf</div>
        </div>
        <div class="card">
          <div class="card-label">Cortes de Vídeo Hoje</div>
          <div class="card-value" id="stat-cortes">0</div>
          <div class="card-sub">YouTube / IG / TikTok</div>
        </div>
        <div class="card">
          <div class="card-label">Fila / Erros Hoje</div>
          <div class="card-value" id="stat-fila-erros">0 / 0</div>
          <div class="card-sub" id="stat-status-fila">Atendendo normalmente</div>
        </div>
      </div>

      <div class="main-grid">
        <div class="card">
          <div style="font-weight: 600; font-size: 15px; margin-bottom: 16px;">Produção dos últimos 7 dias</div>
          <div class="chart-container">
            <canvas id="weekChart"></canvas>
          </div>
        </div>

        <div class="card">
          <div style="font-weight: 600; font-size: 15px; margin-bottom: 16px;">Conexão & Bot</div>
          <div style="padding: 12px 0;">
            <div style="margin-bottom: 8px;">Status: <b id="conn-text-simple">Online</b></div>
            <div style="margin-bottom: 8px; font-size: 13px; color: var(--text-dim);" id="conn-ver">Darkness v2.11.2</div>
            <div style="margin-bottom: 8px; font-size: 13px; color: var(--text-dim);" id="conn-uptime-simple">Uptime: -</div>
            <div style="margin-bottom: 16px; font-size: 13px; color: var(--text-dim);" id="conn-ping-simple">Ping: -</div>
            <button class="btn secondary" onclick="switchView('whatsapp', document.querySelector('[onclick*=\\'whatsapp\\']'))">Controles rápidos</button>
          </div>
        </div>
      </div>

      <div class="bottom-grid">
        <div class="card">
          <div style="font-weight: 600; font-size: 15px; margin-bottom: 20px;">Recursos do Sistema</div>
          <div class="progress-group">
            <div class="progress-info"><span>CPU (Uso)</span> <span id="cpu-pct">0%</span></div>
            <div class="progress-bar-bg"><div class="progress-bar-fill" id="cpu-bar" style="width: 0%"></div></div>
          </div>
          <div class="progress-group">
            <div class="progress-info"><span>Memória RAM (Uso)</span> <span id="ram-pct">0%</span></div>
            <div class="progress-bar-bg"><div class="progress-bar-fill" id="ram-bar" style="width: 0%"></div></div>
          </div>
          <div class="progress-group">
            <div class="progress-info"><span>Armazenamento (Disco)</span> <span id="disk-pct">0%</span></div>
            <div class="progress-bar-bg"><div class="progress-bar-fill" id="disk-bar" style="width: 0%"></div></div>
          </div>
        </div>

        <div class="card">
          <div style="font-weight: 600; font-size: 15px; margin-bottom: 20px;">Resumo do Aparelho</div>
          <div style="display: grid; gap: 10px; font-size: 13px;">
            <div>📱 <b>Dispositivo:</b> <span id="summary-device">-</span></div>
            <div>💻 <b>Sistema:</b> <span id="summary-so">-</span></div>
            <div>🔋 <b>Bateria:</b> <span id="summary-bat">-</span></div>
            <div>⚡ <b>Temperatura:</b> <span id="summary-temp">-</span></div>
          </div>
        </div>
      </div>
    </div>

    <!-- 2. WHATSAPP & CONTROLES -->
    <div id="view-whatsapp" class="view-section">
      <div class="page-header">
        <h1 class="page-title">📱 WhatsApp & Ações do Bot</h1>
        <p class="page-desc">Reiniciar, pausar, atualizar e checar estado da sessão Baileys.</p>
      </div>
      <div class="card" style="max-width: 650px;">
        <div style="font-size: 16px; font-weight: 600; margin-bottom: 16px;">Sessão Baileys</div>
        <div style="display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 24px;">
          <button class="btn" id="btn-pausar" onclick="doAction('pausar')">⏸️ Pausar bot</button>
          <button class="btn secondary" id="btn-retomar" onclick="doAction('retomar')">▶️ Retomar</button>
          <button class="btn warning" onclick="doAction('reiniciar')">🔄 Reiniciar bot</button>
          <button class="btn secondary" onclick="doAction('ping')">🏓 Ping</button>
          <button class="btn secondary" onclick="doAction('atualizar')">⬆️ Atualizar (Git)</button>
        </div>
        <div style="font-size: 13px; color: var(--text-dim);" id="wa-card-info">
          Estado da conexão e ferramentais ativos.
        </div>
      </div>
    </div>

    <!-- 3. COMANDOS DO DONO -->
    <div id="view-controles-dono" class="view-section">
      <div class="page-header">
        <h1 class="page-title">⭐ Comandos do Dono</h1>
        <p class="page-desc">Ative ou altere instantaneamente as configurações de administrador do bot.</p>
      </div>
      <div class="card" style="max-width: 750px;">
        <div class="toggle-row">
          <div class="toggle-info">
            <span class="toggle-title">Modo Pausado (!pausar / !retomar)</span>
            <span class="toggle-desc">Pausa o processamento de novas figurinhas e comandos</span>
          </div>
          <button class="btn secondary" id="toggle-pause-btn" onclick="togglePause()">Pausado: NÃO</button>
        </div>
        <div class="toggle-row">
          <div class="toggle-info">
            <span class="toggle-title">Modo Silencioso (!silencio on|off)</span>
            <span class="toggle-desc">O bot só reage com emojis, sem respostas de texto de erro</span>
          </div>
          <button class="btn secondary" id="toggle-silence-btn" onclick="toggleSilence()">Carregando...</button>
        </div>
        <div class="toggle-row">
          <div class="toggle-info">
            <span class="toggle-title">Fila Persistente (!fila on|off)</span>
            <span class="toggle-desc">Salva pedidos no disco para recuperar se reiniciar</span>
          </div>
          <button class="btn secondary" id="toggle-fila-btn" onclick="toggleFila()">Carregando...</button>
        </div>
        <div class="toggle-row">
          <div class="toggle-info">
            <span class="toggle-title">Avisos de Hardware no Grupo (!avisos on|off)</span>
            <span class="toggle-desc">Envia alerta no grupo principal se CPU/RAM passarem de 90%</span>
          </div>
          <button class="btn secondary" id="toggle-avisos-btn" onclick="toggleAvisos()">Carregando...</button>
        </div>
        <div class="toggle-row">
          <div class="toggle-info">
            <span class="toggle-title">Limite de Cortes por Pessoa (!limite on|off)</span>
            <span class="toggle-desc">Limita 3 cortes de vídeo a cada 10 minutos por usuário</span>
          </div>
          <button class="btn secondary" id="toggle-limite-btn" onclick="toggleLimite()">Carregando...</button>
        </div>
        <div class="toggle-row">
          <div class="toggle-info">
            <span class="toggle-title">Só o Dono no Privado (!privado on|off)</span>
            <span class="toggle-desc">No privado, o bot só responde ao dono; outros recebem a mensagem diária</span>
          </div>
          <button class="btn secondary" id="toggle-privado-btn" onclick="togglePrivado()">Carregando...</button>
        </div>
        <div class="form-group" style="margin-top: 16px;">
          <label>Mensagem Automática do Privado (1x por dia por pessoa)</label>
          <div style="display: flex; gap: 10px;">
            <input type="text" id="cfg-daily-message" placeholder="O bot só responde em grupos...">
            <button class="btn" onclick="saveConfigDaily()">Salvar</button>
          </div>
          <div style="font-size: 11px; color: var(--text-dim); margin-top: 4px;">Enviada uma única vez por dia para cada pessoa que chamar no privado.</div>
        </div>
      </div>
    </div>

    <!-- 4. CONVERSAS -->
    <div id="view-conversas" class="view-section">
      <div class="page-header">
        <h1 class="page-title">💬 Conversas recentes</h1>
        <p class="page-desc">Histórico simplificado de interações do bot.</p>
      </div>
      <div class="card">
        <table>
          <thead>
            <tr><th>Chat</th><th>Última ação</th><th>Horário</th></tr>
          </thead>
          <tbody>
            <tr><td>Grupo Principal (#Darkness)</td><td>Comando executado</td><td>Ativo</td></tr>
            <tr><td>Chat Privado do Dono</td><td>Comandos de Admin</td><td>Ativo</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 5. DISPOSITIVO DETALHADO -->
    <div id="view-dispositivo" class="view-section">
      <div class="page-header">
        <h1 class="page-title">💻 Dispositivo Detalhado</h1>
        <p class="page-desc">Diagnóstico completo de hardware, memória, bateria e temperatura.</p>
      </div>
      <div class="dashboard-grid">
        <div class="card">
          <div class="card-label">Aparelho</div>
          <div class="card-value" id="dev-nome" style="font-size: 20px;">-</div>
          <div class="card-sub" id="dev-host">-</div>
        </div>
        <div class="card">
          <div class="card-label">Sistema Operacional</div>
          <div class="card-value" id="dev-so" style="font-size: 18px;">-</div>
          <div class="card-sub" id="dev-arch">-</div>
        </div>
        <div class="card">
          <div class="card-label">Processador (CPU)</div>
          <div class="card-value" id="dev-cpu">-</div>
          <div class="card-sub" id="dev-cpu-sub">-</div>
        </div>
        <div class="card">
          <div class="card-label">Memória RAM</div>
          <div class="card-value" id="dev-ram">-</div>
          <div class="card-sub" id="dev-ram-sub">-</div>
        </div>
      </div>

      <div class="card" style="margin-bottom: 24px;">
        <div style="font-weight: 600; font-size: 15px; margin-bottom: 16px;">Especificações Avançadas & Sensores</div>
        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; font-size: 13px;">
          <div><b>Modelo do Processador:</b> <span id="d-cpu-model">-</span></div>
          <div><b>Número de Núcleos:</b> <span id="d-cores">-</span></div>
          <div><b>Carga Média (1/5/15 min):</b> <span id="d-load">-</span></div>
          <div><b>Versão Android:</b> <span id="d-android">-</span></div>
          <div><b>Bateria:</b> <span id="d-bat-full">-</span></div>
          <div><b>Temperatura da Bateria:</b> <span id="d-temp">-</span></div>
          <div><b>Consumo Elétrico:</b> <span id="d-watts">-</span></div>
          <div><b>Uptime do Aparelho:</b> <span id="d-uptime-sys">-</span></div>
          <div><b>Versão do Node.js:</b> <span id="d-node">-</span></div>
          <div><b>Processo do Bot (PID / RAM):</b> <span id="d-bot">-</span></div>
        </div>
      </div>
    </div>

    <!-- 6. LOGS -->
    <div id="view-logs" class="view-section">
      <div class="page-header">
        <h1 class="page-title">🧾 Logs do Console</h1>
        <p class="page-desc">Visualização em tempo real das mensagens e erros do bot.</p>
      </div>
      <div class="card">
        <pre class="logs-pre" id="logs-box">Carregando logs...</pre>
      </div>
      <div class="card" style="margin-top: 20px; max-height: 400px; overflow: auto;">
        <div style="font-size: 12px; color: var(--text-dim); margin-bottom: 8px;">Comando do Console</div>
        <div style="display: flex; gap: 10px; margin-bottom: 8px;">
          <input type="text" id="console-cmd-logs" placeholder="Digite um comando" style="flex: 1; padding: 8px; border: 1px solid var(--border); border-radius: var(--radius); color: var(--text); background: var(--bg);">
          <button class="btn" onclick="runConsoleCmdLogs()" style="padding: 8px 16px;">Enviar</button>
        </div>
      </div>
    </div>

    <!-- 7. CONFIGURAÇÕES -->
    <div id="view-configuracoes" class="view-section">
      <div class="page-header">
        <h1 class="page-title">⚙️ Configurações & Console</h1>
        <p class="page-desc">Ajuste o número do dono, arquivo de cookies, grupo principal e envie comandos ao console.</p>
      </div>
      <div class="card" style="max-width: 700px; margin-bottom: 24px;">
        <div class="form-group">
          <label>Número do Dono</label>
          <div style="display: flex; gap: 10px;">
            <input type="text" id="cfg-owner" placeholder="5511999999999">
            <button class="btn" onclick="saveConfigOwner()">Salvar</button>
          </div>
        </div>
        <div class="form-group">
          <label>Arquivo de Cookies</label>
          <div style="display: flex; gap: 10px;">
            <input type="text" id="cfg-cookies" placeholder="cookies.txt ou off">
            <button class="btn" onclick="saveConfigCookies()">Salvar</button>
          </div>
        </div>
        <div class="form-group">
          <label>Grupo Principal</label>
          <div style="display: flex; gap: 10px;">
            <select id="group-select"><option>Carregando grupos...</option></select>
            <button class="btn" onclick="saveConfigGroup()">Salvar</button>
          </div>
        </div>
      </div>

      <div class="card" style="max-width: 700px;">
        <div class="form-group">
          <label>Console do Bot</label>
          <div style="display: flex; gap: 10px;">
            <input type="text" id="console-cmd" placeholder="Digite um comando (ex: status, ajuda)">
            <button class="btn" onclick="runConsoleCmd()">Enviar</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 8. PAREAMENTO DE DISPOSITIVO -->
    <div id="view-pareamento" class="view-section">
      <div class="page-header">
        <h1 class="page-title">📱 Emparelhamento WhatsApp</h1>
        <p class="page-desc">Conecte seu WhatsApp digitando seu número e recebendo o código de pareamento.</p>
      </div>
      <div class="card" style="max-width: 500px;">
        <div style="font-size: 14px; color: var(--text-dim); margin-bottom: 20px;">Não há sessão WhatsApp ativa no aparelho.</div>
        <div style="margin-bottom: 20px; padding: 12px; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: var(--radius); font-size: 13px; color: #fca5a5;">
          ⚠️ <b>Problemas para conectar?</b> Se você já tentou colocar o número e o código não funcionou ou ficou travado, é recomendável limpar a pasta auth.
          <div style="margin-top: 10px;">
            <button class="btn secondary" style="background: #dc2626; color: white;" onclick="limparAuth()">🧹 Apagar Pasta Auth & Reiniciar</button>
          </div>
        </div>
        <div class="form-group">
          <label>Número com DDI+DDD</label>
          <input type="text" id="pairing-number" placeholder="5511999999999">
        </div>
        <div style="margin-top: 20px;">
          <button class="btn" onclick="requestPairingCode()">Solicitar Código de Pareamento</button>
        </div>
        <div id="pairing-code-display" style="margin-top: 20px; padding: 16px; background: var(--card); border: 1px solid var(--border); border-radius: var(--radius); display: none;">
          <div style="font-weight: 600; color: var(--cyan); font-size: 18px;">Código de Pareamento</div>
          <div style="margin-top: 8px; word-break: break-all; color: var(--text);" id="pairing-code-text"></div>
          <div style="margin-top: 12px;">
            <button class="btn secondary" onclick="copyPairingCode()">Copiar Código</button>
          </div>
        </div>
      </div>
    </div>

    <div class="toast" id="toast">
      <span id="toast-msg">Operação realizada</span>
    </div>

    <script>
    const urlParams = new URLSearchParams(location.search);
    const token = urlParams.get('t') || '';

    function withToken(p) {
      return p + (token ? ((p.indexOf('?') > -1 ? '&' : '?') + 't=' + encodeURIComponent(token)) : '');
    }

    function api(path) {
      return fetch(withToken(path)).then(r => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      });
    }

    function post(path, body) {
      return fetch(withToken(path), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body || {})
      }).then(r => r.json().then(j => {
        if (!r.ok) throw new Error(j.msg || ('HTTP ' + r.status));
        return j;
      }));
    }

    function showToast(msg) {
      const t = document.getElementById('toast');
      document.getElementById('toast-msg').textContent = msg;
      t.classList.add('show');
      setTimeout(() => t.classList.remove('show'), 3500);
    }

    function switchView(id, el, skipHash) {
      console.log('Switching to view:', id);
      const sections = document.querySelectorAll('.view-section');
      const navItems = document.querySelectorAll('.nav-item');

      sections.forEach(v => v.classList.remove('active'));
      navItems.forEach(n => n.classList.remove('active'));

      const target = document.getElementById('view-' + id);
      if (target) {
        target.classList.add('active');
      } else {
        console.error('View target not found:', 'view-' + id);
      }

      // Se não passou o elemento, busca pelo href
      const navItem = el || document.querySelector('.nav-item[href="#' + id + '"]');
      if (navItem) {
        navItem.classList.add('active');
      }

      const titles = {
        'visao': 'Visão geral',
        'whatsapp': 'WhatsApp & Controles',
        'controles-dono': 'Comandos do Dono',
        'conversas': 'Conversas',
        'dispositivo': 'Dispositivo Detalhado',
        'logs': 'Logs',
        'configuracoes': 'Configurações',
        'pareamento': 'Emparelhamento'
      };

      const crumb = document.getElementById('current-crumb');
      if (crumb) crumb.textContent = titles[id] || id;

      if (!skipHash && window.location.hash !== '#' + id) {
        history.pushState(null, null, '#' + id);
      }
      window.scrollTo(0, 0);
    }

    let weekChart = null;
    function initWeekChart(weekData) {
      const ctx = document.getElementById('weekChart');
      if (!ctx) return;

      const labels = (weekData || []).map(d => (d.day || '').slice(5));
      const simples = (weekData || []).map(d => (d.figurinha || 0));
      const comSom = (weekData || []).map(d => (d.figurinha_som || 0));
      const cortes = (weekData || []).map(d => (d.corte || 0));

      if (weekChart) {
        weekChart.data.labels = labels;
        weekChart.data.datasets[0].data = simples;
        weekChart.data.datasets[1].data = comSom;
        weekChart.data.datasets[2].data = cortes;
        weekChart.update();
        return;
      }

      weekChart = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [
            { label: 'Simples (!s)', data: simples, backgroundColor: '#22D3EE', borderRadius: 4 },
            { label: 'Com som (!sa/!sf)', data: comSom, backgroundColor: '#2685F5', borderRadius: 4 },
            { label: 'Cortes', data: cortes, backgroundColor: '#34D399', borderRadius: 4 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { labels: { color: '#E5EDF8', font: { family: 'Inter' } } } },
          scales: {
            x: { stacked: true, grid: { color: '#23344A' }, ticks: { color: '#91A4BD' } },
            y: { stacked: true, grid: { color: '#23344A' }, ticks: { color: '#91A4BD' } }
          }
        }
      });
    }

    let currentStatus = {};
    let estavaPareando = false;
    let connAnterior = null;

    function updateData() {
      api("/api/status").then(s => {
        currentStatus = s;
        const today = s.stats?.today || {};

        if (s.pairingCode || (s.conn && s.conn !== "open" && s.conn !== "close")) {
          estavaPareando = true;
        }

        document.getElementById("stat-fig-simples").textContent = today.figurinha || 0;
        document.getElementById("stat-fig-som").textContent = today.figurinha_som || 0;
        document.getElementById("stat-cortes").textContent = today.corte || 0;
        document.getElementById("stat-fila-erros").textContent = (s.queued || 0) + " / " + (today.erro || 0);
        document.getElementById("stat-status-fila").textContent = s.paused ? "⏸️ Bot Pausado" : "Atendendo normalmente";

        document.getElementById("conn-text-simple").textContent = s.conn === "open" ? "Online" : s.conn;
        document.getElementById("conn-ver").textContent = "Darkness v" + s.version;
        document.getElementById("conn-uptime-simple").textContent = "Uptime: " + (s.uptime || "-");
        document.getElementById("conn-ping-simple").textContent = "Ping: " + (s.ping || "-");

        document.getElementById("toggle-pause-btn").textContent = s.paused ? "Pausado: SIM" : "Pausado: NÃO";
        document.getElementById("toggle-silence-btn").textContent = s.config?.silent ? "Silencioso: LIGADO" : "Silencioso: DESLIGADO";
        document.getElementById("toggle-fila-btn").textContent = s.config?.persistQueue !== false ? "Fila Persistente: LIGADA" : "Fila Persistente: DESLIGADA";
        document.getElementById("toggle-avisos-btn").textContent = s.config?.hwAlerts !== false ? "Avisos Hardware: LIGADO" : "Avisos Hardware: DESLIGADO";
        document.getElementById("toggle-limite-btn").textContent = s.config?.noCutLimit ? "Limite Cortes: DESLIGADO" : "Limite Cortes: LIGADO";
        document.getElementById("toggle-privado-btn").textContent = s.config?.privadoOnly ? "Privado só Dono: LIGADO" : "Privado só Dono: DESLIGADO";

        if (s.owner) document.getElementById("cfg-owner").value = s.owner;
        if (s.cookies) document.getElementById("cfg-cookies").value = s.cookies;
        if (s.pairingNumber) document.getElementById("pairing-number").value = s.pairingNumber;
        if (s.config?.dailyMessage) document.getElementById("cfg-daily-message").value = s.config.dailyMessage;

        if (s.conn === "open") {
          document.getElementById("pairing-code-text").textContent = "";
          document.getElementById("pairing-code-display").style.display = "none";
          if (estavaPareando || (connAnterior && connAnterior !== "open")) {
            estavaPareando = false;
            connAnterior = s.conn;
            abrirModalSucesso();
            return;
          }
        } else {
          if (s.pairingCode) {
            document.getElementById("pairing-code-text").textContent = s.pairingCode;
            document.getElementById("pairing-code-display").style.display = "block";
          } else {
            document.getElementById("pairing-code-text").textContent = "";
            document.getElementById("pairing-code-display").style.display = "none";
          }
        }
        connAnterior = s.conn;
        if (s.stats?.week) initWeekChart(s.stats.week);
      }).catch(e => console.log("status error", e));

      api('/api/device').then(d => {
        if (!d) return;
        document.getElementById('cpu-pct').textContent = (d.cpuUsoPct || 0) + '%';
        document.getElementById('cpu-bar').style.width = (d.cpuUsoPct || 0) + '%';
        document.getElementById('ram-pct').textContent = (d.ramUsoPct || 0) + '%';
        document.getElementById('ram-bar').style.width = (d.ramUsoPct || 0) + '%';
        if (d.armazenamento) {
          document.getElementById('disk-pct').textContent = d.armazenamento.usedPct + '%';
          document.getElementById('disk-bar').style.width = d.armazenamento.usedPct + '%';
        }
        document.getElementById('summary-device').textContent = d.nome + ' (' + d.arquitetura + ')';
        document.getElementById('dev-host').textContent = d.hostname;
        document.getElementById('dev-so').textContent = d.sistema;
        document.getElementById('summary-so').textContent = d.sistema;
        document.getElementById('dev-arch').textContent = d.arquitetura + ' · ' + d.plataforma;
        document.getElementById('dev-cpu').textContent = (d.cpuUsoPct || 0) + '%';
        document.getElementById('dev-cpu-sub').textContent = 'Livre: ' + (d.cpuLivrePct || 0) + '%';
        document.getElementById('dev-ram').textContent = d.ramUsoPct + '%';
        document.getElementById('dev-ram-sub').textContent = d.ramUsadaMB + ' MB / ' + d.ramTotalMB + ' MB';
        document.getElementById('d-cpu-model').textContent = d.processador;
        document.getElementById('d-cores').textContent = d.nucleos;
        document.getElementById('d-load').textContent = d.cargaMedia ? d.cargaMedia.join(' / ') : 'N/A';
        document.getElementById('d-android').textContent = d.androidVersion ? 'Android ' + d.androidVersion : '-';

        const b = d.bateria;
        const batText = b ? (b.percent + '% · ' + b.status) : 'Sem bateria';
        document.getElementById('d-bat-full').textContent = b ? (b.percent + '% · ' + b.status + ' (' + b.source + ')') : 'Sem bateria';
        document.getElementById('summary-bat').textContent = batText;
        document.getElementById('d-temp').textContent = b && b.tempC !== null ? b.tempC + ' °C' : 'Não informado';
        document.getElementById('summary-temp').textContent = b && b.tempC !== null ? b.tempC + ' °C' : 'Não informado';

        document.getElementById('d-watts').textContent = d.consumoW !== null ? d.consumoW + ' W' : 'Não informado';
        const up = d.uptimeDispositivo || 0;
        document.getElementById('d-uptime-sys').textContent = Math.floor(up/86400) + 'd ' + Math.floor(up%86400/3600) + 'h ' + Math.floor(up%3600/60) + 'm';
        document.getElementById('d-node').textContent = 'v' + d.nodeVersion;
        document.getElementById('d-bot').textContent = 'PID ' + d.botPid + ' · ' + d.botRamMB + ' MB';
      }).catch(e => console.log('device error', e));

      api('/api/logs').then(l => {
        if (Array.isArray(l)) {
          document.getElementById('logs-box').textContent = l.map(x => x.m).join('\\n');
        }
      }).catch(e => {});

      api('/api/groups').then(list => {
        const sel = document.getElementById('group-select');
        if (list && list.length) {
          sel.innerHTML = list.map(g => '<option value="' + g.jid + '">' + g.name + '</option>').join('');
        }
      }).catch(e => {});
    }

    function doAction(action, payload) {
      post('/api/action', { action, payload }).then(r => {
        showToast(r.msg || 'Ação executada!');
        setTimeout(updateData, 500);
      }).catch(e => showToast('Erro: ' + e.message));
    }

    function togglePause() { doAction(currentStatus.paused ? 'retomar' : 'pausar'); }
    function toggleSilence() { doAction('silencio', { value: !currentStatus.config?.silent }); }
    function toggleFila() { doAction('fila', { value: currentStatus.config?.persistQueue === false }); }
    function toggleAvisos() { doAction('avisos', { value: currentStatus.config?.hwAlerts === false }); }
    function toggleLimite() { doAction('limite', { value: !currentStatus.config?.noCutLimit }); }

    function saveConfigOwner() {
      const val = document.getElementById('cfg-owner').value;
      if (val) doAction('dono', { value: val });
    }
    function saveConfigCookies() {
      const val = document.getElementById('cfg-cookies').value;
      if (val) doAction('cookies', { value: val });
    }
    function saveConfigGroup() {
      const jid = document.getElementById('group-select').value;
      if (jid) doAction('grupo', { jid });
    }
    function runConsoleCmd() {
      const cmd = document.getElementById('console-cmd').value;
      if (cmd) doAction('exec', { value: cmd });
    }

    function requestPairingCode() {
      const num = document.getElementById('pairing-number').value;
      if (!num) { showToast('Digite um número primeiro'); return; }
      doAction('numero', { value: num }).then(r => {
        if (r.ok && r.code) {
          document.getElementById('pairing-code-text').textContent = r.code;
          document.getElementById('pairing-code-display').style.display = 'block';
        } else {
          showToast(r.msg || 'Erro ao solicitar código');
        }
      }).catch(e => showToast('Erro: ' + e.message));
    }

    function copyPairingCode() {
      const codeEl = document.getElementById('pairing-code-text');
      const range = document.createRange();
      range.selectNode(codeEl);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
      document.execCommand('copy');
      window.getSelection().removeAllRanges();
      showToast('Código copiado!');
    }

    function runConsoleCmdLogs() {
      const cmd = document.getElementById('console-cmd-logs').value;
      if (cmd) doAction('exec', { value: cmd });
    }

    function togglePrivado() { doAction('privado', { value: !currentStatus.config?.privadoOnly }); }
    function saveConfigDaily() {
      const val = document.getElementById('cfg-daily-message').value;
      if (val) doAction('dailyMessage', { value: val });
    }

    function limparAuth() {
      if (confirm('Tem certeza que deseja apagar a pasta auth e reiniciar o pareamento?')) {
        doAction('limparAuth', {});
      }
    }

    function abrirModalSucesso() {
      document.getElementById('modal-sucesso-title').textContent = 'Conexão Estabelecida!';
      document.getElementById('modal-sucesso-desc').textContent = 'Seu WhatsApp foi pareado e conectado ao bot Darkness.';
      document.getElementById('modal-sucesso-conn').style.display = 'flex';
      switchView('visao', document.querySelector('.nav-item'));
    }

    function fecharModalSucesso() {
      document.getElementById('modal-sucesso-conn').style.display = 'none';
      updateData();
    }

    window.onload = function() {
      const hash = location.hash.replace('#', '');
      if (hash && document.getElementById('view-' + hash)) {
        switchView(hash, null, true);
      }
      updateData();
      setInterval(updateData, 5000);
    };

    window.onhashchange = function() {
      const hash = location.hash.replace('#', '');
      if (hash && document.getElementById('view-' + hash)) {
        switchView(hash, null, true);
      }
    };
    </script>

  <div id="modal-sucesso-conn" style="display:none; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.75); z-index:99999; align-items:center; justify-content:center; backdrop-filter: blur(4px);">
    <div style="background:var(--card); border:1px solid var(--border); border-radius:16px; padding:32px 24px; max-width:440px; width:90%; text-align:center; box-shadow:0 20px 40px rgba(0,0,0,0.6);">
      <div style="font-size:56px; margin-bottom:16px; line-height:1;">🎉</div>
      <h2 style="font-size:22px; font-weight:700; color:var(--cyan); margin-bottom:10px;" id="modal-sucesso-title">Conexão Estabelecida!</h2>
      <p style="font-size:14px; color:var(--text-dim); margin-bottom:24px; line-height:1.5;" id="modal-sucesso-desc">Seu WhatsApp foi pareado e conectado ao bot Darkness.</p>
      <button class="btn" style="width:100%; padding:12px; font-size:15px; font-weight:600;" onclick="fecharModalSucesso()">OK / Voltar ao Início</button>
    </div>
  </div>
</body>
</html>`;

export function startPanel({ host, port, token, getStatus, getLogs, getGroups, getDevice, onAction, log, logErr }) {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`)

    if (url.pathname === '/logo.png') {
      if (!logoPngBuffer) {
        res.writeHead(404, JSON_HEADERS)
        return res.end(JSON.stringify({ erro: 'logo não encontrado' }))
      }
      res.writeHead(200, { 'content-type': 'image/png', 'cache-control': 'no-store' })
      return res.end(logoPngBuffer)
    }

    const given = url.searchParams.get('t') || req.headers['x-token'] || ''
    if (token && given !== token) {
      res.writeHead(401, JSON_HEADERS)
      return res.end(JSON.stringify({ erro: 'token inválido' }))
    }

    try {
      if (url.pathname === '/api/status') {
        const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000))
        const body = JSON.stringify(await Promise.race([getStatus(), timeout]))
        res.writeHead(200, JSON_HEADERS)
        return res.end(body)
      }
      if (url.pathname === '/api/device' && getDevice) {
        const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 8000))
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
        const { action, payload } = await readBody(req)
        const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 14000))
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
      logErr('Painel API:', e.message)
      if (!res.headersSent) {
        res.writeHead(503, JSON_HEADERS)
        res.end(JSON.stringify({ erro: e.message }))
      } else {
        res.end()
      }
    }
  })

  server.on('error', (e) => logErr(`Erro Painel: ${e.message}`))
  server.listen(port, host, () => {
    const suffix = token ? `/?t=${token}` : '/'
    log(`🖥️  Painel: http://${lanIp() || 'localhost'}:${port}${suffix}`)
  })
  return server
}

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }

function lanIp() {
  const nets = networkInterfaces()
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) return net.address
    }
  }
  return null
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (c) => {
      data += c
      if (data.length > 100000) req.destroy()
    })
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}) } catch { reject(new Error('JSON inválido')) }
    })
    req.on('error', reject)
  })
}
