// Gerador de QR code (modo byte, correção M, versões 1 a 10), sem biblioteca externa.
(() => {
  // [bytes de correção por bloco, blocos do grupo 1, dados por bloco do grupo 1, blocos do grupo 2, dados por bloco do grupo 2]
  const EC = [null, [10,1,16,0,0],[16,1,28,0,0],[26,1,44,0,0],[18,2,32,0,0],[24,2,43,0,0],[16,4,27,0,0],[18,4,31,0,0],[22,2,38,2,39],[22,3,36,2,37],[26,4,43,1,44]];
  const ALIGN = [null, [], [6,18], [6,22], [6,26], [6,30], [6,34], [6,22,38], [6,24,42], [6,26,46], [6,28,50]];
  const EXP = new Array(512), LOG = new Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  function rs(data, n) {   // bytes de correção de erro (Reed-Solomon)
    let g = [1];
    for (let i = 0; i < n; i++) { const ng = new Array(g.length + 1).fill(0); g.forEach((c, j) => { ng[j] ^= c; ng[j + 1] ^= mul(c, EXP[i]); }); g = ng; }
    const r = new Array(n).fill(0);
    for (const b of data) { const f = b ^ r[0]; r.shift(); r.push(0); if (f) g.slice(1).forEach((c, j) => { r[j] ^= mul(c, f); }); }
    return r;
  }
  const bch = (v, poly, bits) => { let d = v << bits; const top = poly.toString(2).length; for (let i = d.toString(2).length; i >= top; i--) if (d >> (i - 1) & 1) d ^= poly << (i - top); return (v << bits) | d; };

  function encode(text) {
    const bytes = [...new TextEncoder().encode(text)];
    let ver = 0;
    for (let v = 1; v <= 10; v++) { const e = EC[v], cap = e[1] * e[2] + e[3] * e[4]; if (bytes.length + 2 + (v > 9 ? 1 : 0) <= cap) { ver = v; break; } }
    if (!ver) throw new Error('Texto grande demais para o QR code.');
    const e = EC[ver], total = e[1] * e[2] + e[3] * e[4];
    const bits = [];
    const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >> i & 1); };
    put(4, 4); put(bytes.length, ver > 9 ? 16 : 8); bytes.forEach(b => put(b, 8));
    put(0, Math.min(4, total * 8 - bits.length));
    while (bits.length % 8) bits.push(0);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
    for (let p = 0; data.length < total; p ^= 1) data.push(p ? 0x11 : 0xec);
    const blocks = []; let off = 0;
    for (let i = 0; i < e[1] + e[3]; i++) { const n = i < e[1] ? e[2] : e[4]; blocks.push(data.slice(off, off + n)); off += n; }
    const ecs = blocks.map(b => rs(b, e[0]));
    const out = [];
    for (let i = 0; i < Math.max(e[2], e[4]); i++) blocks.forEach(b => { if (i < b.length) out.push(b[i]); });
    for (let i = 0; i < e[0]; i++) ecs.forEach(b => out.push(b[i]));
    return { ver, codewords: out };
  }

  function build(text) {
    const { ver, codewords } = encode(text), N = 17 + ver * 4;
    const M = Array.from({ length: N }, () => new Array(N).fill(null));   // null = livre; 0/1 = módulo
    const fixed = Array.from({ length: N }, () => new Array(N).fill(false));
    const set = (r, c, v) => { if (r >= 0 && c >= 0 && r < N && c < N) { M[r][c] = v ? 1 : 0; fixed[r][c] = true; } };
    const finder = (r, c) => { for (let i = -1; i <= 7; i++) for (let j = -1; j <= 7; j++) set(r + i, c + j, i >= 0 && i <= 6 && j >= 0 && j <= 6 && (i === 0 || i === 6 || j === 0 || j === 6 || (i >= 2 && i <= 4 && j >= 2 && j <= 4))); };
    finder(0, 0); finder(0, N - 7); finder(N - 7, 0);
    for (let i = 8; i < N - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    const al = ALIGN[ver];
    for (const r of al) for (const c of al) {
      if ((r === 6 && c === 6) || (r === 6 && c === al[al.length - 1]) || (c === 6 && r === al[al.length - 1])) continue;
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) set(r + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
    }
    set(N - 8, 8, 1);   // módulo escuro fixo
    for (let i = 0; i < 9; i++) { if (!fixed[8][i]) set(8, i, 0); if (!fixed[i][8]) set(i, 8, 0); }   // reserva a área de formato
    for (let i = 0; i < 8; i++) { if (!fixed[8][N - 1 - i]) set(8, N - 1 - i, 0); if (!fixed[N - 1 - i][8]) set(N - 1 - i, 8, 0); }
    if (ver >= 7) { const vb = bch(ver, 0x1f25, 12); for (let i = 0; i < 18; i++) { const v = vb >> i & 1, a = Math.floor(i / 3), b = i % 3 + N - 11; set(a, b, v); set(b, a, v); } }
    // dados em zigue-zague
    const bitsOut = []; codewords.forEach(b => { for (let i = 7; i >= 0; i--) bitsOut.push(b >> i & 1); });
    const cells = []; let up = true;
    for (let c = N - 1; c > 0; c -= 2) {
      if (c === 6) c--;
      for (let k = 0; k < N; k++) { const r = up ? N - 1 - k : k; for (const cc of [c, c - 1]) if (!fixed[r][cc]) cells.push([r, cc]); }
      up = !up;
    }
    const masks = [(r, c) => (r + c) % 2 === 0, r => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => (r * c) % 2 + (r * c) % 3 === 0, (r, c) => ((r * c) % 2 + (r * c) % 3) % 2 === 0, (r, c) => ((r + c) % 2 + (r * c) % 3) % 2 === 0];
    const render = mask => {
      const G = M.map(row => row.slice());
      cells.forEach(([r, c], i) => { G[r][c] = (bitsOut[i] || 0) ^ (masks[mask](r, c) ? 1 : 0); });
      const f = bch((0 << 3) | mask, 0x537, 10) ^ 0x5412;   // correção M = 00
      for (let i = 0; i < 15; i++) {
        const v = f >> i & 1;
        if (i < 6) G[i][8] = v; else if (i < 8) G[i + 1][8] = v; else G[N - 15 + i][8] = v;
        if (i < 8) G[8][N - 1 - i] = v; else if (i < 9) G[8][7] = v; else G[8][14 - i] = v;
      }
      G[N - 8][8] = 1;
      return G;
    };
    const penalty = G => {
      let p = 0;
      for (let pass = 0; pass < 2; pass++) for (let a = 0; a < N; a++) {
        let run = 1;
        for (let b = 1; b < N; b++) { const x = pass ? G[b][a] : G[a][b], y = pass ? G[b - 1][a] : G[a][b - 1]; if (x === y) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; }
      }
      for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) if (G[r][c] === G[r][c + 1] && G[r][c] === G[r + 1][c] && G[r][c] === G[r + 1][c + 1]) p += 3;
      const pat = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], rev = [...pat].reverse();
      for (let a = 0; a < N; a++) for (let b = 0; b <= N - 11; b++) for (const q of [pat, rev]) {
        if (q.every((v, i) => G[a][b + i] === v)) p += 40;
        if (q.every((v, i) => G[b + i][a] === v)) p += 40;
      }
      let dark = 0; G.forEach(r => r.forEach(v => { dark += v; }));
      p += Math.floor(Math.abs(dark * 100 / (N * N) - 50) / 5) * 10;
      return p;
    };
    let best = null, bp = 1e9;
    for (let m = 0; m < 8; m++) { const G = render(m), p = penalty(G); if (p < bp) { bp = p; best = G; } }
    return best;
  }

  window.gmQR = {
    matrix: build,
    draw(canvas, text, size = 220) {
      const G = build(text), q = 4, n = G.length + q * 2, s = Math.floor(size / n);
      canvas.width = canvas.height = n * s;
      const c = canvas.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, n * s, n * s); c.fillStyle = '#000';
      G.forEach((row, r) => row.forEach((v, cc) => { if (v) c.fillRect((cc + q) * s, (r + q) * s, s, s); }));
    }
  };
})();
