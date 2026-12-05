// Leitura em voz alta (TTS) com as vozes que já vêm no sistema: nada para baixar.
// Windows: vozes do Windows (as novas "OneCore", como Maria/Daniel/Francisca, e as antigas SAPI), pelo PowerShell que já vem no Windows.
// Linux: espeak-ng, se estiver instalado.
// O texto vai por variável de ambiente (nunca na linha de comando), então mensagem de espectador não vira comando.
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { app } = require('electron');

const dir = () => path.join(app.getPath('userData'), 'tts');

const PS = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$mode = $args[0]
$winrt = $null
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime
  $null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
  $winrt = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices
} catch { $winrt = $null }
function Sapi { Add-Type -AssemblyName System.Speech; New-Object System.Speech.Synthesis.SpeechSynthesizer }
if ($mode -eq 'list') {
  if ($winrt) { foreach ($v in $winrt) { "w:" + $v.DisplayName + "|" + $v.Language + "|" + $v.Gender } }
  try { $s = Sapi; foreach ($v in $s.GetInstalledVoices()) { if ($v.Enabled) { $i = $v.VoiceInfo; "s:" + $i.Name + "|" + $i.Culture.Name + "|" + $i.Gender } }; $s.Dispose() } catch {}
  exit 0
}
$id = [string]$env:GM_TTS_VOICE
$text = [string]$env:GM_TTS_TEXT
$out = [string]$env:GM_TTS_OUT
$rate = [double]$env:GM_TTS_RATE
$useW = $winrt -and -not $id.StartsWith('s:')
if ($useW) {
  try {
    $name = if ($id.StartsWith('w:')) { $id.Substring(2) } else { '' }
    $w = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
    $v = $winrt | Where-Object { $_.DisplayName -eq $name } | Select-Object -First 1
    if (-not $v) { $v = $winrt | Where-Object { $_.Language -like 'pt*' } | Select-Object -First 1 }
    if ($v) { $w.Voice = $v }
    try { $w.Options.SpeakingRate = [Math]::Pow(2, $rate / 5) } catch {}
    $asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation` + '`' + String.raw`1' })[0]
    $task = $asTask.MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream]).Invoke($null, @($w.SynthesizeTextToStreamAsync($text)))
    $null = $task.Wait(-1)
    $st = $task.Result
    $rs = [System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($st)
    $fs = [System.IO.File]::Create($out)
    $rs.CopyTo($fs); $fs.Close(); $rs.Close()
    exit 0
  } catch { if ($id.StartsWith('w:')) { $id = '' } }
}
$s = Sapi
$name = if ($id.StartsWith('s:')) { $id.Substring(2) } else { '' }
$ok = $false
if ($name) { try { $s.SelectVoice($name); $ok = $true } catch {} }
if (-not $ok) { foreach ($v in $s.GetInstalledVoices()) { if ($v.Enabled -and $v.VoiceInfo.Culture.Name -like 'pt*') { $s.SelectVoice($v.VoiceInfo.Name); break } } }
$s.Rate = [int][Math]::Max(-10, [Math]::Min(10, $rate * 2))
$s.Volume = 100
$s.SetOutputToWaveFile($out)
$s.Speak($text)
$s.Dispose()
`;

function script() {
  fs.mkdirSync(dir(), { recursive: true });
  const f = path.join(dir(), 'falar.ps1');
  const body = '\ufeff' + PS;   // BOM: o PowerShell 5 lê o arquivo como UTF-8
  try { if (fs.readFileSync(f, 'utf8') === body) return f; } catch {}
  fs.writeFileSync(f, body, 'utf8');
  return f;
}
function run(cmd, args, env, input) {
  return new Promise((resolve, reject) => {
    const p = execFile(cmd, args, { env: { ...process.env, ...env }, windowsHide: true, timeout: 25000, maxBuffer: 1 << 20 }, (err, out, errOut) => {
      if (err) return reject(new Error((String(errOut || '').trim().split('\n').pop() || err.message).slice(0, 300)));
      resolve(String(out || ''));
    });
    if (input != null) { p.stdin.end(input); }
  });
}
const psArgs = mode => ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script(), mode];

let voiceCache = null;
async function voices(refresh) {
  if (voiceCache && !refresh) return voiceCache;
  let list = [];
  if (process.platform === 'win32') {
    const out = await run('powershell.exe', psArgs('list'), {});
    const seen = new Set();
    for (const line of out.split(/\r?\n/)) {
      const m = /^([ws]):([^|]+)\|([^|]*)\|(.*)$/.exec(line.trim());
      if (!m) continue;
      const name = m[2].trim(), key = name.replace(/\s+desktop$/i, '').toLowerCase();
      if (seen.has(key)) continue;   // a mesma voz nas duas listas: fica só a mais nova
      seen.add(key);
      list.push({ id: `${m[1]}:${name}`, name: name.replace(/^Microsoft\s+/i, ''), lang: m[3], gender: /female|feminin/i.test(m[4]) ? 'f' : /male|mascul/i.test(m[4]) ? 'm' : '' });
    }
  } else {
    try {
      await run('espeak-ng', ['--version'], {});
      list = [{ id: 'e:pt-br', name: 'eSpeak português (Brasil)', lang: 'pt-BR', gender: '' }, { id: 'e:pt-br+f3', name: 'eSpeak português (voz feminina)', lang: 'pt-BR', gender: 'f' }, { id: 'e:en-us', name: 'eSpeak inglês', lang: 'en-US', gender: '' }];
    } catch { list = []; }
  }
  list.sort((a, b) => (/^pt/i.test(b.lang) - /^pt/i.test(a.lang)) || a.name.localeCompare(b.name));
  voiceCache = list;
  return list;
}

// Duração de um .wav (lendo os blocos "fmt " e "data").
function wavMs(file) {
  try {
    const b = fs.readFileSync(file);
    if (b.toString('ascii', 0, 4) !== 'RIFF') return 0;
    let p = 12, byteRate = 0;
    while (p + 8 <= b.length) {
      const id = b.toString('ascii', p, p + 4), size = b.readUInt32LE(p + 4);
      if (id === 'fmt ') byteRate = b.readUInt32LE(p + 16);
      if (id === 'data') return byteRate ? Math.round(Math.min(size, b.length - p - 8) / byteRate * 1000) : 0;
      p += 8 + size + (size & 1);
    }
  } catch {}
  return 0;
}

function cleanup() {   // apaga falas com mais de 15 minutos
  try {
    const now = Date.now();
    for (const f of fs.readdirSync(dir())) if (/\.wav$/i.test(f)) { const p = path.join(dir(), f); if (now - fs.statSync(p).mtimeMs > 15 * 60000) fs.unlinkSync(p); }
  } catch {}
}

let seq = 0, chain = Promise.resolve();
// Gera a fala num .wav e devolve { file, ms }. Uma de cada vez (o PowerShell é pesado).
function speak(text, opt = {}) {
  const job = chain.then(async () => {
    text = String(text || '').trim().slice(0, 600);
    if (!text) throw new Error('Nada para ler.');
    fs.mkdirSync(dir(), { recursive: true });
    cleanup();
    const file = `fala-${Date.now()}-${++seq}.wav`, out = path.join(dir(), file);
    const rate = Math.max(-5, Math.min(5, Number(opt.rate) || 0));
    if (process.platform === 'win32') {
      await run('powershell.exe', psArgs('speak'), { GM_TTS_TEXT: text, GM_TTS_VOICE: String(opt.voice || ''), GM_TTS_OUT: out, GM_TTS_RATE: String(rate) });
    } else {
      const v = String(opt.voice || '').replace(/^e:/, '') || 'pt-br';
      if (!/^[\w+-]+$/.test(v)) throw new Error('Voz inválida.');
      await run('espeak-ng', ['-v', v, '-s', String(Math.round(165 * Math.pow(2, rate / 5))), '-w', out, '--stdin'], {}, text);
    }
    const ms = wavMs(out);
    if (!ms) throw new Error('A voz não gerou áudio.');
    return { file, ms };
  });
  chain = job.catch(() => {});
  return job;
}

module.exports = { voices, speak, dir, wavMs };
