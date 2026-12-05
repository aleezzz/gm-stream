// Comandos "/" digitados no campo de chat do painel (a API de envio da Twitch não executa esses comandos sozinha).
const COLORS = { announce: 'primary', announceblue: 'blue', announcegreen: 'green', announceorange: 'orange', announcepurple: 'purple' };
const UNITS = { '': 1, s: 1, m: 60, h: 3600, d: 86400, w: 604800 };

function dur(s, def) {
  if (!s) return def;
  const m = /^(\d+)([smhdw]?)$/i.exec(s);
  if (!m) throw new Error(`Duração inválida: "${s}". Use por exemplo 30, 10m, 1h ou 1d.`);
  return Number(m[1]) * UNITS[m[2].toLowerCase()];
}
const need = (v, msg) => { if (!v) throw new Error(msg); return v; };

async function run(tw, text) {
  const [cmd, ...a] = text.slice(1).trim().split(/\s+/);
  const c = cmd.toLowerCase();
  const rest = a.join(' ');
  const set = s => tw.mod('settings', { settings: s });
  switch (c) {
    case 'ban': return tw.mod('ban', { user: need(a[0], 'Uso: /ban usuário [motivo]'), reason: a.slice(1).join(' ') });
    case 'unban': case 'untimeout': return tw.mod('unban', { user: need(a[0], 'Uso: /unban usuário') });
    case 'timeout': return tw.mod('timeout', { user: need(a[0], 'Uso: /timeout usuário [tempo] [motivo]'), seconds: dur(a[1], 600), reason: a.slice(2).join(' ') });
    case 'warn': return tw.mod('warn', { user: need(a[0], 'Uso: /warn usuário motivo'), reason: a.slice(1).join(' ') });
    case 'delete': return tw.mod('delete', { messageId: need(a[0], 'Uso: /delete id-da-mensagem') });
    case 'clear': return tw.mod('clear');
    case 'slow': return set({ slow_mode: true, slow_mode_wait_time: Math.min(120, Math.max(3, Number(a[0]) || 30)) });
    case 'slowoff': return set({ slow_mode: false });
    case 'followers': return set({ follower_mode: true, follower_mode_duration: Math.floor(dur(a[0], 0) / 60) });
    case 'followersoff': return set({ follower_mode: false });
    case 'subscribers': return set({ subscriber_mode: true });
    case 'subscribersoff': return set({ subscriber_mode: false });
    case 'emoteonly': return set({ emote_mode: true });
    case 'emoteonlyoff': return set({ emote_mode: false });
    case 'uniquechat': return set({ unique_chat_mode: true });
    case 'uniquechatoff': return set({ unique_chat_mode: false });
    case 'shield': return tw.mod('shield', { active: true });
    case 'shieldoff': return tw.mod('shield', { active: false });
    case 'mod': case 'unmod': case 'vip': case 'unvip': case 'raid':
      return tw.mod(c, { user: need(a[0], `Uso: /${c} usuário`) });
    case 'unraid': return tw.mod('unraid');
    case 'shoutout': case 'so': return tw.mod('shoutout', { user: need(a[0], 'Uso: /shoutout usuário') });
    case 'commercial': return tw.mod('commercial', { seconds: Number(a[0]) || 30 });
    default:
      if (COLORS[c]) return tw.mod('announce', { message: need(rest, `Uso: /${c} mensagem`), color: COLORS[c] });
      throw new Error(`Comando desconhecido: /${c}. Veja a lista em Moderação, botão "Dicas e comandos".`);
  }
}
module.exports = { run };
