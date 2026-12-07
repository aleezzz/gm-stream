// Controle do OBS pelo GM Stream (obs-websocket 5, já incluso no OBS 28 ou mais novo).
// Troca de cena, iniciar/parar live e gravação, silenciar microfone e áudio do desktop.
const EventEmitter = require('events');
const crypto = require('crypto');
const cfg = require('./config');
let WS = null;
try { WS = require('ws'); } catch {}

const sha = s => crypto.createHash('sha256').update(s).digest('base64');
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
// eventos: Geral(1) + Cenas(4) + Entradas(8) + Saídas(64)
const SUBS = 1 | 4 | 8 | 64;
const SPECIAL = [['desktop1', 'Áudio do desktop'], ['desktop2', 'Áudio do desktop 2'], ['mic1', 'Microfone'], ['mic2', 'Microfone 2'], ['mic3', 'Microfone 3']];

class Obs extends EventEmitter {
  constructor() {
    super();
    this.WS = WS; this.ws = null; this.timer = null; this.seq = 1; this.pending = new Map(); this.token = 0;
    this.state = this.blank();
  }
  blank() {
    return { connected: false, error: '', version: '', streaming: false, streamSince: 0, recording: false, paused: false, recSince: 0, scene: '', scenes: [], audio: [] };
  }
  conf() {
    const c = cfg.get();
    return { enabled: !!c.obsEnabled, host: c.obsHost || '127.0.0.1', port: Number(c.obsPort) || 4455, password: c.obsPassword || '' };
  }
  push() { this.emit('state', this.state); }

  // ---- Conexão ----
  start() {
    clearTimeout(this.timer);
    this.token++;
    this.drop();
    const c = this.conf();
    if (!c.enabled) { this.state = this.blank(); this.push(); clearInterval(this.beat); return; }
    this.watch();
    this.connect();
  }
  drop() {
    const ws = this.ws; this.ws = null;
    if (ws) { try { ws.removeAllListeners(); ws.on('error', () => {}); ws.close(); } catch {} }
    for (const p of this.pending.values()) p.reject(new Error('Conexão com o OBS fechada.'));
    this.pending.clear();
  }
  retry(ms) {
    clearTimeout(this.timer); this.waiting = false;
    if (!this.conf().enabled) return;
    this.waiting = true;
    this.timer = setTimeout(() => { this.waiting = false; this.connect(); }, ms);
  }
  // Vigia: se a conexão travar sem avisar (OBS congelado, PC que dormiu, rede caiu), percebe e reconecta sozinho.
  watch() {
    clearInterval(this.beat);
    this.beat = setInterval(() => {
      if (!this.conf().enabled) return;
      if (this.state.connected && this.ws && this.ws.identified) {
        this.request('GetVersion').catch(() => this.lost());
      } else if (!this.ws && !this.timerPending()) {
        this.connect();
      }
    }, 15000);
  }
  timerPending() { return !!this.waiting; }
  lost() {
    if (!this.state.connected) return;
    this.state = { ...this.blank(), error: 'O OBS parou de responder. Tentando reconectar...' }; this.push();
    this.drop(); this.retry(2000);
  }
  // Chamado quando o PC volta da suspensão: reconecta na hora em vez de esperar.
  wake() { if (this.conf().enabled) { this.token++; this.drop(); this.state.connected = false; this.retry(3000); } }
  connect() {
    if (!this.WS) { this.state = { ...this.blank(), error: 'O módulo "ws" não está instalado.' }; this.push(); return; }
    const c = this.conf(), my = this.token;
    let ws;
    try { ws = new this.WS(`ws://${c.host}:${c.port}`, 'obswebsocket.json'); }
    catch (e) { this.fail('Endereço do OBS inválido.', 30000); return; }
    this.ws = ws;
    let opened = false;
    const hang = setTimeout(() => { if (my === this.token && this.ws === ws && !ws.identified) this.fail('O OBS não respondeu à conexão. Tentando de novo...', 5000); }, 12000);
    ws.on('open', () => { opened = true; });
    ws.on('message', raw => { if (my === this.token) { try { this.onMessage(ws, JSON.parse(String(raw)), c); } catch {} } });
    ws.on('error', () => {});
    ws.on('close', code => {
      clearTimeout(hang);
      if (my !== this.token || this.ws !== ws) return;
      this.ws = null;
      for (const p of this.pending.values()) p.reject(new Error('Conexão com o OBS fechada.'));
      this.pending.clear();
      if (code === 4009) return this.fail('Senha do OBS incorreta. Confira em OBS > Ferramentas > Configurações do servidor WebSocket.', 15000);
      if (this.state.connected) { this.state = { ...this.blank(), error: 'O OBS foi fechado ou desconectou. Tentando reconectar...' }; this.push(); }
      else if (!this.state.error || opened) { this.state = { ...this.blank(), error: opened ? 'O OBS recusou a conexão.' : 'Não achei o OBS. Abra o OBS e ative o servidor WebSocket (Ferramentas > Configurações do servidor WebSocket).' }; this.push(); }
      this.retry(5000);
    });
  }
  fail(msg, retryMs) { this.state = { ...this.blank(), error: msg }; this.push(); this.drop(); this.retry(retryMs); }

  onMessage(ws, m, c) {
    if (m.op === 0) {   // Hello: responde com a identificação (e a senha, se o OBS pedir)
      const d = { rpcVersion: 1, eventSubscriptions: SUBS };
      const a = m.d && m.d.authentication;
      if (a) {
        if (!c.password) return this.fail('O OBS pede senha. Informe a senha do WebSocket do OBS (painel Controle do OBS > Configurar).', 15000);
        d.authentication = sha(sha(c.password + a.salt) + a.challenge);
      }
      ws.send(JSON.stringify({ op: 1, d }));
    } else if (m.op === 2) {
      if (ws.identified) return;   // resposta a um "Reidentify" (ligar/desligar o medidor): não é uma conexão nova
      ws.identified = true;
      this.state = { ...this.blank(), connected: true };
      this.refresh().catch(() => {}).then(() => { this.push(); this.emit('ready'); if (this.metersOn) this.meters(true); });
    } else if (m.op === 5) {
      this.onEvent(m.d || {});
    } else if (m.op === 7) {
      const p = this.pending.get(m.d.requestId);
      if (!p) return;
      this.pending.delete(m.d.requestId);
      clearTimeout(p.t);
      if (m.d.requestStatus && m.d.requestStatus.result) p.resolve(m.d.responseData || {});
      else p.reject(new Error((m.d.requestStatus && m.d.requestStatus.comment) || 'O OBS recusou o comando.'));
    }
  }

  request(type, data) {
    return new Promise((resolve, reject) => {
      if (!this.ws || !this.state.connected) return reject(new Error('OBS não está conectado. Abra o painel OBS e configure a conexão.'));
      const id = 'r' + this.seq++;
      const t = setTimeout(() => { this.pending.delete(id); reject(new Error('O OBS não respondeu.')); }, 8000);
      this.pending.set(id, { resolve, reject, t });
      this.ws.send(JSON.stringify({ op: 6, d: { requestType: type, requestId: id, requestData: data || {} } }));
    });
  }

  async refresh() {
    const s = this.state;
    const [ver, scenes, st, rec, spec] = await Promise.all([
      this.request('GetVersion').catch(() => ({})), this.request('GetSceneList').catch(() => ({})),
      this.request('GetStreamStatus').catch(() => ({})), this.request('GetRecordStatus').catch(() => ({})),
      this.request('GetSpecialInputs').catch(() => ({}))
    ]);
    s.version = ver.obsVersion || '';
    s.scene = scenes.currentProgramSceneName || '';
    s.scenes = (scenes.scenes || []).map(x => x.sceneName).reverse();   // o OBS devolve de baixo para cima
    s.streaming = !!st.outputActive; s.streamSince = st.outputActive ? Date.now() - (st.outputDuration || 0) : 0;
    s.recording = !!rec.outputActive; s.paused = !!rec.outputPaused; s.recSince = rec.outputActive ? Date.now() - (rec.outputDuration || 0) : 0;
    s.audio = [];
    for (const [key, label] of SPECIAL) {
      const name = spec[key];
      if (!name) continue;
      const m = await this.request('GetInputMute', { inputName: name }).catch(() => null);
      if (m) s.audio.push({ key, label, name, muted: !!m.inputMuted });
    }
  }

  // Medidor de volume (evento de alta frequência do OBS): só ligado enquanto a janela Som e imagem está aberta
  meters(on) {
    this.metersOn = !!on;
    if (this.ws && this.state.connected) { try { this.ws.send(JSON.stringify({ op: 3, d: { eventSubscriptions: SUBS | (on ? 1 << 16 : 0) } })); } catch {} }
  }

  onEvent(e) {
    const d = e.eventData || {}, s = this.state;
    if (e.eventType === 'InputVolumeMeters') { this.emit('meters', d.inputs || []); return; }
    switch (e.eventType) {
      case 'CurrentProgramSceneChanged': s.scene = d.sceneName; this.emit('program', d.sceneName); break;
      case 'SceneListChanged': this.refresh().then(() => this.push()).catch(() => {}); return;
      case 'StreamStateChanged': s.streaming = !!d.outputActive; s.streamSince = d.outputActive ? Date.now() : 0; break;
      case 'RecordStateChanged': s.recording = !!d.outputActive; s.paused = d.outputState === 'OBS_WEBSOCKET_OUTPUT_PAUSED'; s.recSince = d.outputActive ? (s.recSince || Date.now()) : 0; break;
      case 'InputMuteStateChanged': { const a = s.audio.find(x => x.name === d.inputName); if (a) a.muted = !!d.inputMuted; break; }
      case 'ExitStarted': s.connected = false; s.error = 'O OBS está fechando.'; break;
      default: return;
    }
    this.push();
  }

  // ---- Ações (usadas pelo painel, Stream Deck e bot) ----
  async setScene(name) {
    const q = norm(name);
    const hit = this.state.scenes.find(x => norm(x) === q) || this.state.scenes.find(x => q && norm(x).includes(q));
    if (!hit) throw new Error(`Cena do OBS não encontrada: ${name || ''}`);
    await this.request('SetCurrentProgramScene', { sceneName: hit });
    this.state.scene = hit; this.push();
    return `OBS na cena: ${hit}`;
  }
  async stream(on) {   // on: true liga, false desliga, undefined alterna
    const want = on === undefined ? !this.state.streaming : !!on;
    if (want === this.state.streaming) return want ? 'A live do OBS já está no ar.' : 'A live do OBS já está parada.';
    await this.request(want ? 'StartStream' : 'StopStream');
    return want ? 'Iniciando a live no OBS...' : 'Live do OBS encerrada.';
  }
  async record(on) {
    const want = on === undefined ? !this.state.recording : !!on;
    if (want === this.state.recording) return want ? 'O OBS já está gravando.' : 'O OBS já está parado.';
    if (want) { await this.request('StartRecord'); return 'Gravação iniciada.'; }
    const r = await this.request('StopRecord');
    return 'Gravação parada.' + (r.outputPath ? ' Arquivo: ' + r.outputPath : '');
  }
  async pauseRecord() {
    if (!this.state.recording) throw new Error('O OBS não está gravando.');
    await this.request('ToggleRecordPause');
    return this.state.paused ? 'Gravação retomada.' : 'Gravação pausada.';
  }
  async mute(which, on) {   // which: "mic", "desktop", chave (mic1...) ou nome da entrada
    const q = norm(which || 'mic');
    const a = this.state.audio;
    let item = a.find(x => x.key === q || norm(x.name) === q || norm(x.label) === q);
    if (!item && /^(mic|microfone)$/.test(q)) item = a.find(x => x.key.startsWith('mic'));
    if (!item && /^(desktop|audio|som|jogo)$/.test(q)) item = a.find(x => x.key.startsWith('desktop'));
    const name = item ? item.name : which;
    if (!name) throw new Error('Informe qual áudio (mic ou desktop).');
    const cur = item ? item.muted : !!(await this.request('GetInputMute', { inputName: name })).inputMuted;
    const want = on === undefined ? !cur : !!on;
    await this.request('SetInputMute', { inputName: name, inputMuted: want });
    if (item) { item.muted = want; this.push(); }
    return `${item ? item.label : name} ${want ? 'silenciado' : 'ligado'}.`;
  }
  async saveReplay() {
    try { await this.request('SaveReplayBuffer'); } catch (e) { throw new Error('Não consegui salvar o replay. Ligue o "Replay Buffer" no OBS (Configurações > Saída > Buffer de replay). ' + e.message); }
    return 'Replay salvo no OBS.';
  }
}

module.exports = new Obs();
module.exports.Obs = Obs;
module.exports.sha = sha;
