/* Panda rosso di Echo: modello delle undici pose animate.
 * panda(nome, t, {tema, id}) -> contenuto SVG (viewBox VISTA) al secondo t. Nessuna dipendenza.
 * La coda interpola gli angoli dei suoi segmenti: si piega senza accorciarsi. */
const DATI = {"tails":{"hook":{"x":429.8,"y":675.1,"L":902.5,"a":[0.5476,0.4645,0.3879,0.3157,0.2467,0.1795,0.1133,0.0474,-0.0188,-0.0856,-0.1531,-0.2212,-0.2895,-0.3573,-0.4237,-0.4876,-0.5479,-0.6033,-0.6526,-0.6948,-0.7291,-0.7547,-0.7712,-0.7795,-0.7819,-0.7807,-0.778,-0.7758,-0.7758,-0.7798,-0.7896,-0.807,-0.8342,-0.8732,-0.9258,-0.9911,-1.0671,-1.1521,-1.2453,-1.347,-1.4572,-1.5756,-1.701,-1.8312,-1.9641,-2.0973,-2.2291,-2.3589,-2.4868,-2.614,-2.7425,-2.8748,-3.0141,-3.1614,-3.3147,-3.4707,-3.6265,-3.7802,-3.9318,-4.0829,-4.2364,-4.3969,-4.5699,-4.7606],"r":[[0.27,0.37],[0.48,0.58],[0.69,0.79],[1.0,1.0],[1.0,1.0]],"w0":38,"w1":27},"up":{"x":429.7,"y":653.9,"L":751.3,"a":[0.4657,0.3975,0.3363,0.28,0.227,0.1763,0.1269,0.0782,0.0294,-0.02,-0.0704,-0.1224,-0.1762,-0.2322,-0.2907,-0.3518,-0.4157,-0.4823,-0.5512,-0.6221,-0.6942,-0.7667,-0.8388,-0.9094,-0.9776,-1.0426,-1.1038,-1.1607,-1.213,-1.2606,-1.3036,-1.3421,-1.3767,-1.4078,-1.436,-1.4614,-1.4844,-1.5053,-1.5242,-1.5413,-1.5568,-1.5707,-1.5832,-1.5943,-1.604,-1.6125,-1.6197,-1.6258,-1.6305,-1.6341,-1.6366,-1.6378,-1.6379,-1.6369,-1.6349,-1.6319,-1.628,-1.6234,-1.6181,-1.6124,-1.6063,-1.6001,-1.5939,-1.5878],"r":[[0.27,0.37],[0.48,0.58],[0.69,0.79],[1.0,1.0],[1.0,1.0]],"w0":38,"w1":27},"down":{"x":429.8,"y":654.8,"L":487.3,"a":[0.3427,0.3075,0.2734,0.2408,0.2099,0.1811,0.1545,0.1303,0.1085,0.0892,0.0723,0.0578,0.0456,0.0357,0.0278,0.0218,0.0176,0.0151,0.0141,0.0143,0.0158,0.0182,0.0216,0.0256,0.0302,0.0352,0.0405,0.046,0.0514,0.0567,0.0618,0.0665,0.0707,0.0743,0.0772,0.0792,0.0803,0.0803,0.079,0.0765,0.0724,0.0667,0.0593,0.0498,0.0383,0.0243,0.0078,-0.0115,-0.0339,-0.0597,-0.089,-0.1221,-0.1593,-0.2007,-0.2462,-0.2959,-0.3493,-0.4061,-0.4655,-0.5265,-0.5883,-0.6497,-0.7099,-0.7679],"r":[[0.27,0.37],[0.48,0.58],[0.69,0.79],[1.0,1.0],[1.0,1.0]],"w0":38,"w1":27},"cuscino":{"x":430.1,"y":600.0,"L":956.5,"a":[-0.0689,-0.1865,-0.3242,-0.4598,-0.5595,-0.6001,-0.579,-0.5085,-0.4066,-0.2911,-0.1752,-0.0654,0.0371,0.1341,0.2292,0.3277,0.4354,0.5576,0.7,0.8691,1.0714,1.3106,1.5786,1.8458,2.0798,2.269,2.4237,2.5582,2.6795,2.789,2.8838,2.9624,3.0256,3.0756,3.1144,3.1439,3.1655,3.1806,3.1901,3.195,3.1958,3.1933,3.188,3.1804,3.1711,3.1608,3.1499,3.1394,3.13,3.1226,3.1182,3.118,3.1231,3.1347,3.154,3.1819,3.2191,3.2657,3.3211,3.3837,3.4511,3.5205,3.5891,3.6546],"r":[[0.27,0.37],[0.48,0.58],[0.69,0.79],[1.0,1.0],[1.0,1.0]],"w0":34,"w1":17},"abbraccio":{"x":430.1,"y":672.1,"L":955.7,"a":[0.1692,0.1831,0.1976,0.2093,0.2119,0.2001,0.1733,0.1353,0.0905,0.0414,-0.0119,-0.0706,-0.1375,-0.2164,-0.3136,-0.4332,-0.574,-0.7311,-0.8957,-1.058,-1.2112,-1.3547,-1.4956,-1.6423,-1.8025,-1.9819,-2.181,-2.3903,-2.5914,-2.7663,-2.9062,-3.0132,-3.0953,-3.1594,-3.2103,-3.2513,-3.2845,-3.3112,-3.3325,-3.3488,-3.3605,-3.3675,-3.3697,-3.3667,-3.358,-3.343,-3.3211,-3.2919,-3.2558,-3.214,-3.1686,-3.1227,-3.079,-3.0379,-2.998,-2.9573,-2.9135,-2.8639,-2.8047,-2.7305,-2.6326,-2.4966,-2.3009,-2.0274],"r":[[0.27,0.37],[0.48,0.58],[0.69,0.79],[1.0,1.0],[1.0,1.0]],"w0":34,"w1":17},"mask":{"x":430.2,"y":655.1,"L":898.5,"a":[0.2426,0.2456,0.2484,0.2493,0.2449,0.2315,0.2082,0.178,0.1442,0.108,0.0692,0.0267,-0.0217,-0.0788,-0.1493,-0.2392,-0.352,-0.4888,-0.6469,-0.8182,-0.9906,-1.1528,-1.3021,-1.444,-1.5843,-1.728,-1.8784,-2.0365,-2.1995,-2.3607,-2.5112,-2.6433,-2.7529,-2.8408,-2.9114,-2.9687,-3.0155,-3.0542,-3.0864,-3.1135,-3.1363,-3.1555,-3.1717,-3.1852,-3.1965,-3.2057,-3.2131,-3.2189,-3.2234,-3.2266,-3.2289,-3.2305,-3.232,-3.2335,-3.2357,-3.239,-3.2437,-3.2502,-3.2585,-3.2684,-3.2797,-3.292,-3.3049,-3.3178],"r":[[0.17,0.245],[0.33,0.405],[0.49,0.565],[0.65,0.725],[0.81,0.885]],"w0":34,"w1":17}},"body":[[[176.5,690.8],[168.8,681.9],[162.6,671.8],[158.2,660.9],[155.3,649.5],[153.8,637.8],[153.0,626.1],[152.7,614.3],[152.8,602.5],[153.4,590.7],[154.5,579.0],[156.1,567.3],[158.1,555.7],[160.6,544.1],[163.5,532.7],[166.9,521.4],[170.7,510.3],[175.0,499.3],[179.7,488.5],[184.9,477.9],[190.6,467.5],[196.7,457.5],[203.2,447.7],[210.3,438.2],[217.7,429.1],[225.7,420.3],[237.3,420.0],[249.1,420.0],[260.9,420.0],[272.7,420.0],[284.5,420.0],[296.3,420.0],[308.1,420.0],[319.8,420.0],[331.6,420.0],[343.4,420.0],[355.2,420.0],[367.0,420.0],[378.8,420.0],[390.6,420.0],[402.4,420.0],[414.2,420.0],[426.0,420.0],[436.6,422.7],[444.5,431.5],[452.0,440.6],[459.1,450.0],[465.8,459.7],[472.1,469.7],[478.0,479.9],[483.4,490.3],[488.5,501.0],[493.1,511.9],[497.3,522.9],[501.0,534.1],[504.3,545.4],[507.1,556.8],[509.5,568.4],[511.4,580.0],[512.8,591.7],[513.8,603.5],[514.3,615.3],[514.3,627.0],[513.8,638.8],[512.3,650.5],[509.4,661.9],[504.9,672.8],[498.7,682.8],[490.9,691.7],[481.9,699.3],[471.9,705.5],[461.3,710.6],[450.2,714.7],[438.9,718.0],[427.4,720.6],[415.8,722.7],[404.1,724.3],[392.4,725.5],[380.6,726.5],[368.9,727.2],[357.1,727.6],[345.3,727.9],[333.5,728.0],[321.7,728.0],[309.9,727.7],[298.1,727.3],[286.4,726.6],[274.6,725.6],[262.9,724.3],[251.2,722.6],[239.6,720.5],[228.2,717.7],[216.9,714.3],[205.9,710.0],[195.3,704.8],[185.4,698.5]],[[113.9,722.8],[106.5,713.4],[101.4,702.4],[98.6,690.7],[97.5,678.6],[97.8,666.6],[99.7,654.6],[103.0,643.0],[107.7,631.9],[113.6,621.3],[120.4,611.4],[128.2,602.1],[136.7,593.6],[145.9,585.7],[155.6,578.4],[165.7,571.8],[176.1,565.7],[186.9,560.3],[197.9,555.3],[209.2,550.9],[220.6,546.9],[232.2,543.4],[243.9,540.3],[255.7,537.7],[267.6,535.5],[279.5,533.6],[291.5,532.2],[303.5,531.1],[315.6,530.4],[327.7,530.0],[339.8,530.0],[351.9,530.4],[363.9,531.1],[376.0,532.1],[388.0,533.6],[399.9,535.4],[411.8,537.6],[423.6,540.2],[435.3,543.3],[446.9,546.7],[458.3,550.7],[469.6,555.1],[480.6,560.0],[491.4,565.5],[501.9,571.5],[512.0,578.1],[521.7,585.3],[530.9,593.2],[539.4,601.8],[547.2,611.0],[554.2,620.9],[560.1,631.4],[564.8,642.5],[568.2,654.1],[570.2,666.0],[570.6,678.1],[569.5,690.2],[566.7,701.9],[561.8,712.9],[554.4,722.5],[544.8,729.7],[533.6,734.1],[521.6,735.9],[509.6,736.0],[497.5,736.0],[485.4,736.0],[473.3,736.0],[461.2,736.0],[449.1,736.0],[437.0,736.0],[424.9,736.0],[412.8,736.0],[400.7,736.0],[388.7,736.0],[376.6,736.0],[364.5,736.0],[352.4,736.0],[340.3,736.0],[328.2,736.0],[316.1,736.0],[304.0,736.0],[291.9,736.0],[279.8,736.0],[267.8,736.0],[255.7,736.0],[243.6,736.0],[231.5,736.0],[219.4,736.0],[207.3,736.0],[195.2,736.0],[183.1,736.0],[171.0,736.0],[159.0,736.0],[146.9,735.9],[134.9,734.3],[123.6,730.0]]],"leg":[[[-42.1,730.2],[-46.5,724.2],[-48.7,717.1],[-49.2,709.7],[-48.1,702.3],[-45.6,695.3],[-41.6,689.0],[-36.1,684.0],[-32.0,679.1],[-32.5,671.6],[-33.5,664.2],[-34.7,656.9],[-36.1,649.5],[-37.5,642.2],[-38.9,634.9],[-40.1,627.5],[-41.1,620.1],[-41.7,612.7],[-42.0,605.2],[-42.0,597.8],[-40.0,590.6],[-35.7,584.5],[-29.8,579.9],[-23.1,576.6],[-16.0,574.4],[-8.7,573.0],[-1.2,572.5],[6.2,572.8],[13.6,573.8],[20.8,575.7],[27.7,578.7],[33.8,582.8],[38.7,588.4],[41.6,595.3],[42.1,602.7],[41.9,610.2],[41.3,617.6],[40.4,625.0],[39.3,632.4],[38.0,639.8],[36.6,647.1],[35.1,654.4],[33.8,661.8],[32.8,669.2],[32.2,676.6],[33.9,682.8],[39.9,687.2],[44.4,693.1],[47.4,699.9],[49.0,707.2],[49.1,714.6],[47.4,721.9],[43.8,728.4],[38.1,733.1],[31.1,735.6],[23.6,736.0],[16.2,736.0],[8.7,736.0],[1.2,736.0],[-6.2,736.0],[-13.7,736.0],[-21.2,736.0],[-28.6,735.9],[-35.9,734.2]],[[-46.0,728.5],[-49.1,724.2],[-51.0,719.1],[-52.0,713.8],[-52.4,708.3],[-52.2,702.7],[-51.7,697.3],[-50.6,691.9],[-49.2,686.6],[-47.6,681.4],[-45.8,676.2],[-43.8,671.2],[-41.9,666.1],[-40.0,661.0],[-38.1,655.9],[-36.3,650.8],[-31.8,650.0],[-26.8,650.0],[-21.9,650.0],[-16.9,650.0],[-12.0,650.0],[-6.9,650.0],[-2.0,650.0],[3.0,650.0],[7.9,650.0],[12.9,650.0],[17.8,650.0],[22.8,650.0],[27.8,650.0],[32.8,650.0],[36.6,651.8],[38.4,656.9],[40.3,662.0],[42.3,667.0],[44.3,672.1],[46.2,677.2],[47.9,682.4],[49.5,687.6],[50.9,692.9],[51.8,698.3],[52.3,703.8],[52.4,709.3],[51.9,714.8],[50.8,720.1],[48.6,725.1],[45.3,729.2],[41.2,732.3],[36.6,734.3],[31.8,735.5],[26.8,736.0],[21.9,736.0],[16.9,736.0],[12.0,736.0],[6.9,736.0],[2.0,736.0],[-3.0,736.0],[-7.9,736.0],[-12.9,736.0],[-17.8,736.0],[-22.8,736.0],[-27.7,735.9],[-32.7,735.3],[-37.5,734.0],[-42.0,731.8]]],"foot":[[[448.2,724.6],[445.7,720.7],[444.3,716.2],[443.8,711.6],[443.8,707.0],[444.4,702.4],[446.0,698.1],[448.5,694.1],[451.6,690.7],[455.3,688.0],[459.5,685.9],[463.8,684.2],[468.3,683.1],[472.8,682.3],[477.5,682.0],[482.2,682.0],[486.8,682.2],[491.4,682.8],[496.0,683.5],[500.5,684.5],[505.0,685.9],[509.3,687.6],[513.4,689.6],[517.4,692.0],[521.1,694.8],[524.4,698.1],[527.1,701.9],[529.0,706.1],[529.9,710.6],[529.7,715.2],[528.2,719.6],[525.2,723.2],[521.2,725.5],[516.8,727.0],[512.3,727.7],[507.7,727.9],[503.0,727.9],[498.4,727.9],[493.7,727.9],[489.1,727.9],[484.5,727.9],[479.8,727.9],[475.1,727.9],[470.6,727.9],[465.9,727.9],[461.2,727.9],[456.6,727.9],[452.1,727.0]],[[-47.2,729.5],[-50.7,724.9],[-52.9,719.5],[-53.8,713.7],[-53.9,707.9],[-52.9,702.1],[-50.7,696.7],[-47.2,692.0],[-42.8,688.2],[-37.9,685.1],[-32.5,682.8],[-26.9,681.1],[-21.2,679.8],[-15.5,678.9],[-9.6,678.3],[-3.8,678.1],[2.0,678.0],[7.9,678.2],[13.7,678.7],[19.5,679.5],[25.2,680.6],[30.9,682.2],[36.3,684.4],[41.4,687.2],[46.0,690.8],[49.8,695.3],[52.4,700.5],[53.8,706.1],[54.0,712.0],[53.3,717.8],[51.5,723.3],[48.4,728.3],[44.0,732.1],[38.7,734.5],[33.0,735.7],[27.2,736.0],[21.3,736.0],[15.5,736.0],[9.6,736.0],[3.8,736.0],[-2.0,736.0],[-7.9,736.0],[-13.7,736.0],[-19.6,736.0],[-25.4,736.0],[-31.3,735.9],[-37.0,735.0],[-42.5,732.9]]]};
const VISTA = '-14 10 990 768';
const DURATA = { vittoria: 1.9, 'vittoria-assoluta': 2.3, sconfitta: 4.1, 'sconfitta-assoluta': 4.4, saluto: 3, studio: 6.8, 'cosi-cosi': 1.6, dorme: 3, aspetta: 5.6, cerca: 1.4, 'serie-a-rischio': 1.9 };
// istante da mostrare quando l'immagine e' ferma (riduci movimento, grafica leggera)
const FERMO = { vittoria: 1.7, 'vittoria-assoluta': 2.15, sconfitta: 4.1, 'sconfitta-assoluta': 4.6, saluto: 1.35, studio: 1.2, 'cosi-cosi': 1.6, dorme: 4.6, aspetta: 3.2, cerca: 1.1, 'serie-a-rischio': 3 };
const TEMI = {
  chiaro: { fur: '#0A8A5F', coda: '#0CA271', mint: '#BCEFD3', limb: '#003B34', ink: '#003B34', cream: '#F4FCF3' },
  scuro: { fur: '#0F9A6B', coda: '#14B781', mint: '#BCEFD3', limb: '#106454', ink: '#00302A', cream: '#F4FCF3' },
};
const ROSA = '#FF7A85', ORO = '#F2B84B';

// --- tempo
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, k) => a + (b - a) * k;
const fase = (t, a, b) => cl((t - a) / (b - a));
const io = k => k * k * (3 - 2 * k);
const molla = (k, s = 1.9) => k >= 1 ? 1 : 1 + (s + 1) * (k - 1) ** 3 + s * (k - 1) ** 2;
const rimbalzo = k => { if (k < .55) return (k / .55) ** 2; const u = (k - .55) / .45; return 1 - .14 * Math.sin(u * Math.PI); };
const gobba = (t, a, b) => Math.sin(fase(t, a, b) * Math.PI);
const ogni = (t, da, periodo) => t < da ? 1e3 : (t - da) % periodo;

// --- disegno
const n1 = v => Math.round(v * 10) / 10;
const n3 = v => Math.round(v * 1000) / 1000;
const st = (d, c, w = 8, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const pieno = (d, c, x = '') => `<path d="${d}" fill="${c}" ${x}/>`;
const poli = p => 'M' + p.map(q => n1(q[0]) + ' ' + n1(q[1])).join('L') + 'Z';
const fondi = ([a, b], k) => a.map((p, i) => [mix(p[0], b[i][0], k), mix(p[1], b[i][1], k)]);
const tinta = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), cl(k))).toString(16).padStart(2, '0')).join('');
const LARGA = 'matrix(1.08 0 0 1 -26.4 0)', SPECCHIO = 'matrix(-1 0 0 1 660 0)';
const CRANIO = 'M330 154C436 154 514 210 516 297C484 307 458 336 447 376C440 402 426 430 404 442C380 451 356 454 330 454C304 454 280 451 256 442C234 430 220 402 213 376C202 336 176 307 144 297C146 210 224 154 330 154Z';
const GUANCIA = 'M508 290C518 322 538 342 564 353C547 365 531 369 516 368C520 387 530 399 542 407C516 419 490 419 470 412C446 434 410 446 366 450L366 300Z';
const PETTO = 'M230 430C222 492 252 552 324 568C398 552 436 492 428 430Z';
const BL = 'M190 263C195 241 232 234 268 254C277 260 270 271 259 268C238 260 220 261 205 270C196 275 187 272 190 263Z';
const BR = 'M364 226C376 194 420 190 442 222C446 233 438 239 429 234C412 221 393 221 379 234C371 240 361 236 364 226Z';

const CODA = 902, ANELLO = 78, ANELLI = [130, 295, 460, 625];
// --- coda: da A a B (k puo' superare 1 per l'effetto molla)
function coda(A, B, k, c, { onda = 0, t = 0, vel = 2, solo = false, parti = false, pende = 0, punta: colpo = 0 } = {}) {
  const a = DATI.tails[A], b = DATI.tails[B], N = a.a.length, T = mix(a.L, b.L, k), h = T / N;
    let x = mix(a.x, b.x, k), y = mix(a.y, b.y, k);
  const P = [[x, y]], ang = [];
  for (let i = 0; i < N; i++) {
    const g = mix(a.a[i], b.a[i], k) + onda * (i / N) ** 1.3 * Math.sin(t * vel - i * .045) + pende * (i / N) ** 1.1 + colpo * cl((i / N - .55) / .45) ** 1.4;
    ang.push(g); x += Math.cos(g) * h; y += Math.sin(g) * h; P.push([x, y]);
  }
  // d = distanza dalla punta: spessore e anelli dipendono solo da d, come in una coda vera lunga CODA
  const W = l => { const d = T - l, e = cl(1 - d / 146); return 38 + 27 * io(cl((CODA - d) / 244)) - 9 * e * e; };
  const pt = (l, v) => {
    const f = Math.min(N - 1e-6, cl(l, 0, T) / h), i = Math.floor(f), u = f - i, p = P[i], q = P[i + 1];
    const g0 = i ? (ang[i - 1] + ang[i]) / 2 : ang[0], g1 = i < N - 1 ? (ang[i] + ang[i + 1]) / 2 : ang[i], g = mix(g0, g1, u), r = W(l) * v;
    return [mix(p[0], q[0], u) - Math.sin(g) * r, mix(p[1], q[1], u) + Math.cos(g) * r];
  };
  const S = Array.from({ length: 97 }, (_, i) => T * i / 96), e = P[N], r = W(T), g = ang[N - 1];
  const punta = Array.from({ length: 25 }, (_, i) => { const m = Math.PI * i / 24, q = Math.cos(m), s = Math.sin(m); return [e[0] + r * (-Math.sin(g) * q + Math.cos(g) * s), e[1] + r * (Math.cos(g) * q + Math.sin(g) * s)]; });
  const forma = poli([...S.map(l => pt(l, 1)), ...punta, ...S.slice().reverse().map(l => pt(l, -1))]);
  if (solo) return forma;
  const vs = Array.from({ length: 13 }, (_, i) => -1 + i / 6);
  const bordo = l => vs.map(z => pt(l + 18 * (1 - z * z), z * 1.02)), lato = (z, m, o) => [0, .2, .4, .6, .8, 1].map(f => pt(mix(m, o, f), z));
  // il tratto oltre l'inizio del percorso e' dietro al corpo e non si disegna
  const anelli = ANELLI.filter(d => d < T).map(d => { const v = T - d, u = Math.max(0, v - ANELLO); return pieno(poli([...bordo(u), ...lato(1.02, u, v), ...bordo(v).reverse(), ...lato(-1.02, v, u)]), c.mint); }).join('');
  const base = pieno(forma, c.coda);
  return parti ? [base, anelli] : `<g>${base}${anelli}</g>`;
}

// --- corpo e zampe
const corpo = c => pieno('M226 420C174 474 146 558 154 640C160 706 220 728 330 728C444 728 510 710 514 636C518 552 486 474 434 420Z', c.fur) + pieno(PETTO, c.cream);
const piega = (d, o = 1) => o < .05 ? '' : st(d, '#003B34', 7, `stroke-opacity="${n3(o * .3)}"`);
const unghie = (d, c, w = 5) => st(d, c.fur, w);
const zampa = (c, x) => `<g transform="translate(${x} 0)">${pieno('M-42 598C-39 564 39 564 42 598C43 632 32 656 32 682C54 690 58 736 26 736L-26 736C-58 736 -54 690 -32 682C-32 656 -43 632 -42 598Z', c.limb)}${unghie('M-14 730Q-17 721 -14 712M14 730Q17 721 14 712', c)}</g>`;
const piede = (c, o = 1) => piega('M449 674C437 634 450 602 484 592', o) + `<g transform="translate(53 82) scale(.88)">${pieno('M444 712C444 690 466 680 492 682C520 684 542 698 542 716C542 730 530 734 516 734L460 734C448 734 444 726 444 712Z', c.limb)}${unghie('M496 728Q500 721 496 712M519 728Q522 721 517 713', c, 5.5)}</g>`;
const piedi = (c, sx = 1, dx = 1) => piede(c, dx) + `<g transform="matrix(-1 0 0 1 668 0)">${piede(c, sx)}</g>`;

// zampa che si alza: parte appoggiata (k=0) e arriva al pollice in su (k=1)
const PALMO = 'M-42 8C-54 -4 -58 -28 -46 -36C-36 -42 -27 -32 -23 -22C-23 -42 -16 -60 0 -60C16 -60 23 -42 23 -22C27 -32 36 -42 46 -36C58 -28 54 -4 42 8C36 34 20 40 0 40C-20 40 -36 34 -42 8Z';
function pollice(c, k, spinta = 0, gesto = 'ok', alto = 113) {
  const x = mix(282, 230, k), y = mix(604, 590, k), a = mix(0, alto, k) + spinta, cresce = n3(mix(.6, 1, io(fase(k, .4, .9))));
  const palmo = `<g transform="translate(0 124) rotate(${gesto === 'ciao' ? -140 : -180}) scale(${n3(cresce * 1.2)})">${pieno(PALMO, c.limb)}${gesto === 'ciao' ? `<g fill="${c.mint}"><ellipse cx="0" cy="8" rx="22" ry="16"/><circle cx="-39" cy="-20" r="8"/><circle cx="0" cy="-41" r="9"/><circle cx="39" cy="-20" r="8"/></g>` : ''}</g>`;
  const pugno = `<g transform="translate(0 112) rotate(${n1(-a)}) scale(${cresce})"><ellipse rx="47" ry="43" fill="${c.limb}"/>${unghie('M-13 -36Q-15 -26 -12 -17M13 -36Q15 -26 12 -17', c)}</g>`;
  const mano = gesto === 'ciao' ? palmo : gesto === 'lente' ? pugno : `<g transform="translate(-3.8 118.9) rotate(-118) scale(${cresce})">${pieno('M46 -26C36 -36 31 -48 30 -62C29 -88 -11 -89 -13 -64C-14 -52 -14 -46 -21 -41C-36 -42 -50 -34 -51 -21C-52 -16 -51 -13 -49 -10C-57 -3 -57 9 -49 15C-53 29 -44 42 -29 44C-10 48 18 48 36 42C52 34 56 -10 46 -26Z', c.limb)}${unghie('M-46 -10C-38 -8 -30 -8 -22 -10M-46 15C-38 17 -30 17 -22 15', c)}</g>`;
  const braccio = k < .45 ? `<g transform="translate(0 -604)">${zampa(c, 0)}</g>` : pieno('M-42 -4C-41 -34 41 -34 42 -4C43 26 34 48 33 92L-33 92C-34 48 -43 26 -42 -4Z', c.limb) + mano;
  return piega('M274 566C286 588 284 612 268 632', fase(k, .7, 1)) + `<g transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(a)})">${braccio}</g>`;
}

const ARTO = 'M-42 -4C-41 -34 41 -34 42 -4C43 26 34 48 33 92L-33 92C-34 48 -43 26 -42 -4Z';
// --- testa
function testa(c, o) {
  const { rot = 0, dx = 0, dy = 0, ear = 0, earSx = ear, fx = 0, sy = 1, occhi = '', ciglia = '', bocca = '', extra = '' } = o;
  const T = `translate(${n1(dx)} ${n1(dy)}) rotate(${n3(rot)} 330 440) translate(330 456) scale(${n3(2 - sy)} ${n3(sy)}) translate(-330 -456)`;
  const or = a => `<g transform="rotate(${n1(a)} 446 214)">${pieno('M502 262C540 214 552 164 542 134C533 108 504 104 478 116C442 131 408 156 390 188L420 262Z', c.limb)}${pieno('M490 228C511 198 519 168 512 151C482 156 452 173 434 195Z', c.mint)}</g>`;
  const svg = `<g transform="${T}"><g transform="${LARGA}"><g transform="${SPECCHIO}">${or(earSx)}</g>${or(ear)}<g transform="${SPECCHIO}">${pieno(GUANCIA, c.mint)}</g>${pieno(GUANCIA, c.mint)}${pieno(CRANIO, c.fur)}</g><g transform="translate(${n1(fx)} 0)">`
    + pieno('M320 340C370 340 406 364 406 397C406 432 368 456 320 456C272 456 234 432 234 397C234 364 270 340 320 340Z', c.cream) + occhi + ciglia + bocca
    + pieno('M287 359C291 344 349 344 353 359C355 378 337 390 320 390C303 390 285 378 287 359Z', c.ink) + extra + '</g></g>';
  return { T, svg };
}
// chiude 0..1 = palpebra dall'alto; piatta = palpebra dritta con la linea visibile;
// batti 0..1 = battito: le palpebre si incontrano nell'arco dell'occhio chiuso, senza salti (lieto = arco all'insu', da occhiolino)
function occhio(c, id, x, y, { px = 0, py = 0, chiude = 0, batti = 0, r = 1, piatta = false, lieto = false, rx = 44, ry = 46, curva = 14 } = {}) {
  const [fineY, arcoY] = lieto ? [14, -17] : [-4, 24], ox = n1(x + px), oy = n1(y + py);
  const pupilla = `<ellipse cx="${ox}" cy="${oy}" rx="${n1(23 * r)}" ry="${n1(29 * r)}" fill="${c.ink}"/><circle cx="${n1(ox - 8 * r)}" cy="${n1(oy - (piatta ? -11 : 10 * r))}" r="${n1(7.5 * r)}" fill="#fff"/>`;
  if (piatta || batti > .001) {
    const b = cl(batti), L = n1(x - mix(rx, 43, b)), D = n1(x + mix(rx, 43, b)), e = n1(y + fineY * b), l = n1(x - mix(piatta ? 30 : rx, 28, b)), d = n1(x + mix(piatta ? 30 : rx, 28, b)), sl = n1(x - mix(rx, 28, b)), sd = n1(x + mix(rx, 28, b));
    const su = n1(y + mix(piatta ? 0 : -1.33 * ry * (1 - 2 * chiude), arcoY, b)), giu = n1(y + mix(1.33 * ry, arcoY, b));
    const palpebra = `M${L} ${e}C${l} ${su} ${d} ${su} ${D} ${e}`, forma = `${palpebra}C${sd} ${giu} ${sl} ${giu} ${L} ${e}Z`;
    return `<clipPath id="${id}"><path d="${forma}"/></clipPath>${pieno(forma, '#fff')}<g clip-path="url(#${id})">${pupilla}</g>` + st(palpebra, c.ink, n1(mix(piatta ? 9 : 0, 10, piatta ? b : cl(b * 2))));
  }
  const top = y - ry + 2 * ry * chiude;
  return `<clipPath id="${id}"><path d="M${x - 50} ${n1(top + curva)}Q${x} ${n1(top - curva)} ${x + 50} ${n1(top + curva)}L${x + 52} ${y + 60}L${x - 52} ${y + 60}Z"/></clipPath><g clip-path="url(#${id})"><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff"/>${pupilla}</g>`;
}
const cig = (c, d, dx, dy) => pieno(d, c.mint, `transform="translate(${n1(dx)} ${n1(dy)})"`);
const apre = (k, s) => `<g transform="translate(325 404) scale(${n3(mix(.8, 1, k))} ${n3(mix(.25, 1, k))}) translate(-325 -404)">${s}</g>`;
const furbo = c => st('M320 388L320 402C309 414 290 415 278 408M320 402C336 422 370 416 384 386M376 382Q386 380 392 388', c.ink);
const risata = (c, id) => { const d = 'M270 402C300 414 346 410 390 382C396 424 370 448 332 448C298 448 274 430 270 402Z'; return `<clipPath id="${id}"><path d="${d}"/></clipPath>${pieno(d, c.ink)}<g clip-path="url(#${id})"><ellipse cx="338" cy="450" rx="38" ry="22" fill="${ROSA}"/><path d="M352 402L374 390L369 416Z" fill="#fff"/></g>${st('M382 378Q392 376 398 385', c.ink)}`; };
const denti = c => `<path d="M272 402C304 414 350 410 394 380C398 420 374 442 334 442C300 442 278 428 272 402Z" fill="#fff" stroke="${c.ink}" stroke-width="8" stroke-linejoin="round"/>${st('M284 422C320 432 362 426 392 402', c.ink, 5)}${st('M386 376Q396 374 402 383', c.ink)}`;
function occhiali(c, y, rot, luce) {
  const r = 27 * luce, q = r * .16, X = 462, Y = 262, p = (a, b) => n1(X + a) + ' ' + n1(Y + b);
  const stella = luce < .03 ? '' : `<g transform="rotate(${n1(luce * 90)} ${X} ${Y})">${pieno(`M${p(0, -r)}Q${p(q, -q)} ${p(r, 0)}Q${p(q, q)} ${p(0, r)}Q${p(-q, q)} ${p(-r, 0)}Q${p(-q, -q)} ${p(0, -r)}Z`, '#fff')}</g>`;
  return `<g transform="translate(0 ${n1(y)}) rotate(${n1(rot)} 322 290)">${st('M294 280Q321 264 350 280M180 266L132 256M466 264L522 250', c.ink, 13)}${pieno('M176 268C176 258 184 254 196 254L284 260C296 261 302 268 300 280C296 320 276 344 238 343C198 342 178 316 176 268ZM344 280C342 268 348 261 360 260L450 252C462 252 470 257 470 267C469 314 446 342 406 343C368 344 348 320 344 280Z', c.ink)}${pieno('M206 270L232 272L208 318C196 306 190 294 189 282ZM244 273L255 274L226 329L217 325ZM376 272L402 270L374 318C364 308 359 296 358 284ZM414 269L425 268L392 329L383 325Z', c.mint)}${stella}</g>`;
}
// respiro e saltello di tutto il corpo, ancorati a terra
const terra = (sy, y, s) => `<g transform="translate(334 ${n1(736 + y)}) scale(${n3(2 - sy)} ${n3(sy)}) translate(-334 -736)">${s}</g>`;

const SCENE = {
  // zampa su, saltello, occhiolino; poi ogni tanto "pompa" il pollice e rifa' l'occhiolino
  vittoria(t, c, id) {
    const su = molla(fase(t, .3, .75)), salto = gobba(t, .35, .8), giu = gobba(t, .1, .35) * .045 + gobba(t, .8, 1.02) * .035, idle = fase(t, 1.9, 2.6);
    const u = ogni(t, 2.8, 4.2), pompa = u > 1 ? 0 : gobba(u, 0, .3) + gobba(u, .34, .64);
    const w = ogni(t, 4.4, 5), ch = w > 4 ? fase(t, 1.05, 1.25) : 1 - fase(w, 0, .2) + fase(w, .9, 1.1), k = fase(t, .5, .72);
    const h = testa(c, {
      rot: mix(0, -8, molla(fase(t, .45, .95))) - pompa * 1.5, dy: -4 * salto, ear: -4 + 6 * gobba(t, .8, 1.05),
      occhi: occhio(c, id + 'a', 243, 306, { batti: io(ch), lieto: true, py: 2 }) + occhio(c, id + 'b', 402, 300, { px: -3, py: 2, r: 1.08, rx: 43, ry: 47, curva: 0 }),
      ciglia: cig(c, BL, 0, mix(-12, 6, io(ch))) + cig(c, BR, 0, -4 - 10 * k - 6 * gobba(t, 1.05, 1.5)),
      bocca: k <= 0 ? furbo(c) : st('M320 388L320 406', c.ink) + apre(molla(k), risata(c, id + 'm')),
    });
    return terra((1 - giu + salto * .03) * (1 + .008 * Math.sin(t * 2.4) * idle), -26 * salto,
      coda('hook', 'hook', 0, c, { onda: .06 + .1 * gobba(t, .3, 1.6), t, vel: 2.4 }) + corpo(c) + piedi(c, 1 - fase(su, .3, .9)) + zampa(c, 386) + h.svg + pollice(c, su, pompa * 9));
  },
  // gli occhiali cadono sul naso, la coda scatta dritta, pollice, luccichio
  'vittoria-assoluta'(t, c, id) {
    const cade = rimbalzo(fase(t, .35, .95)), posa = t >= .68, su = molla(fase(t, .95, 1.35)), dritta = molla(fase(t, .8, 1.35), 2.3), urto = gobba(t, .66, .92), idle = fase(t, 2.3, 3);
    const luce = Math.sqrt(Math.max(0, gobba(ogni(t, 1.55, 3.4), 0, 1.2))), k = fase(t, .74, .92), alza = fase(t, .3, .5);
    const h = testa(c, {
      rot: mix(0, -10, molla(fase(t, .9, 1.4))) + idle * Math.sin(t * 2.6) * 1.6, dy: 7 * urto, ear: -6 + 16 * urto,
      occhi: posa ? '' : occhio(c, id + 'a', 241, 304, { chiude: .2, py: -7 * alza }) + occhio(c, id + 'b', 402, 298, { chiude: .12, py: -9 * alza }),
      ciglia: cig(c, BL, 0, mix(-4, -26, k)) + cig(c, BR, 0, mix(-6, -34, k) - 5 * gobba(t, 1.5, 2)),
      bocca: k <= 0 ? furbo(c) : st('M320 388L320 406', c.ink) + apre(molla(k), denti(c)),
      extra: t < .35 ? '' : occhiali(c, mix(-330, 0, cade), mix(-14, 0, fase(t, .35, .7)), luce),
    });
    return terra((1 - .03 * urto) * (1 + .008 * Math.sin(t * 2.4) * idle), -12 * gobba(t, .95, 1.3),
      coda('hook', 'up', dritta, c, { onda: .05 + .03 * idle, t, vel: 2.6 }) + corpo(c) + piedi(c, 1 - fase(su, .3, .9)) + zampa(c, 386) + h.svg + pollice(c, su));
  },
  // la coda crolla, scuote la testa, alza gli occhi al cielo e sbuffa
  sconfitta(t, c, id) {
    const giu = rimbalzo(fase(t, .35, .95)), a = fase(t, 1.05, 2.65), scuote = Math.sin(a * Math.PI * 6) * Math.sqrt(Math.sin(a * Math.PI) + 1e-9);
    const chiusi = fase(t, .95, 1.1) - fase(t, 2.6, 2.75), g = io(fase(t, 2.8, 3.3)), sbuffo = gobba(t, 3.25, 3.7), sgonfia = io(fase(t, 3.6, 4)), idle = fase(t, 4.1, 5);
    const bl = gobba(ogni(t, 6, 4.3), 0, .45), k = fase(t, .7, .95), orec = mix(-2, 20, giu);
    const oc = (n, x, y) => occhio(c, id + n, x, y, { chiude: .09 * g, batti: Math.max(chiusi, bl), px: t < 2.7 ? 0 : mix(-15, 15, g), py: mix(2, -24, Math.sin(g * Math.PI / 2)), r: mix(1, .86, g), curva: 7 });
    const h = testa(c, {
      rot: mix(0, 7, giu) + scuote * 3, dx: scuote * 12, dy: mix(0, 10, giu) - 5 * sbuffo + 2 * sgonfia, ear: orec, earSx: orec - 7 * gobba(ogni(t, 7, 6), 0, .3), fx: scuote * 17,
      occhi: oc('a', 241, 310) + oc('b', 402, 304), ciglia: cig(c, BL, 4 * g, mix(0, -10, g) + 8 * chiusi) + cig(c, BR, 0, mix(0, -4, g) + 10 * chiusi),
      bocca: k <= 0 ? furbo(c) : st('M320 388L320 402', c.ink) + apre(k, st('M286 426C304 412 330 410 362 420', c.ink, 9)),
    });
    return terra(1 + .022 * sbuffo - .008 * sgonfia * (1 - idle) + .007 * Math.sin(t * 1.8) * idle, 0,
      coda('hook', 'down', giu, c, { onda: .05 * (1 - cl(giu)) + .025 * idle, t, vel: 1.5 }) + corpo(c) + piedi(c) + zampa(c, 282) + zampa(c, 386) + h.svg);
  },
  // "sei serio?", si accuccia sul posto (i piedi non si spostano), la coda sale e cala sugli occhi; ogni tanto sbircia
  'sconfitta-assoluta'(t0, c, id) {
    // battito lento e annoiato all'inizio; tutto il resto parte .3 s dopo
    const t = Math.max(0, t0 - .3), batte = io(fase(t0, .5, .72)) - io(fase(t0, .8, 1.08));
    const prende = gobba(t, 1.25, 1.6), m = io(fase(t, 1.5, 2.2)), mt = io(fase(t, 1.56, 2.3)), tonfo = gobba(t, 2.2, 2.55), v = ogni(t, 7.4, 7.5);
    const sbircia = v > 2 ? 0 : io(fase(v, 0, .45)) - io(fase(v, 1.5, 1.85));
    const k = molla(fase(t, 2.25, 3.35), .8) - .1 * sbircia, posata = gobba(t, 3.25, 3.55), r = Math.sin(t * 1.7) * fase(t, 3.8, 4.8);
    const lid = cl(batte + io(fase(t, 1.75, 2.3))), f = io(fase(t, 2.3, 2.8)), q = (a, b) => n1(mix(a, b, f));
    const stira = .06 * tonfo - .014 * r - .025 * prende, pf = poli(fondi(DATI.body, m).map(p => [334 + (p[0] - 334) * (1 + .03 * tonfo), p[1] + (736 - p[1]) * stira]));
    const s = io(fase(t, .95, 1.2)) * (1 - io(fase(t, 2.1, 2.5))), orec = mix(8, 22, mt) + 14 * tonfo - 7 * gobba(t, 1.6, 2.2), op = { batti: lid, piatta: true, rx: 46, ry: 42 };
    const h = testa(c, {
      rot: mix(4 * s, 0, mt), dy: mix(6 - 8 * prende, 228, mt) + 9 * tonfo + 4 * posata - 2.6 * r, sy: 1 - .04 * tonfo - .03 * posata, ear: orec, earSx: orec - 9 * gobba(ogni(t, 5.2, 5.2), 0, .28),
      occhi: occhio(c, id + 'a', 239, 302, { ...op, px: 4, batti: lid * (1 - io(fase(sbircia, .35, .9))) }) + occhio(c, id + 'b', 404, 300, { ...op, px: -5 }),
      ciglia: `<g transform="translate(0 ${n1(5 * batte)})">` + st(`M${q(200, 196)} ${q(252, 188)}Q${q(236, 232)} ${q(248, 192)} ${q(274, 268)} ${q(256, 197)}M${q(374, 364)} ${q(238, 196)}Q${q(411, 400)} ${n1(mix(230 - 30 * s, 191, f))} ${q(448, 434)} ${q(238, 187)}`, c.mint, 19) + '</g>',
      bocca: st('M320 388L320 402', c.ink) + st(`M${q(290, 286)} ${q(424, 426)}C${q(312, 304)} ${q(422, 414)} ${q(340, 332)} ${q(420, 412)} ${q(364, 356)} ${q(418, 422)}`, c.ink, 9),
    });
    const gambe = poli(fondi(DATI.leg, m)), gamba = x => `<g transform="translate(${x} 0)">${pieno(gambe, c.limb)}${unghie('M-14 730Q-17 721 -14 712M14 730Q17 721 14 712', c)}</g>`;
    const oc = { onda: mix(.05, .01, cl(k)), t, vel: 1.8 }, [base, anelli] = coda('hook', 'mask', k, c, { ...oc, parti: true });
    const petto = pieno(PETTO, c.cream, `transform="translate(0 ${n1(88 * m)})"`), zam = `<g transform="translate(0 ${n1(736 * .22 * m)}) scale(1 ${n3(1 - .22 * m)})">${piega('M449 674C437 634 450 602 484 592', 1 - m)}<g transform="matrix(-1 0 0 1 668 0)">${piega('M449 674C437 634 450 602 484 592', 1 - m)}</g></g>${piede(c, 0)}<g transform="matrix(-1 0 0 1 668 0)">${piede(c, 0)}</g>`;
    // la coda passa davanti alla testa; il taglio cade dove lo stelo e' fuori dalla sagoma del corpo
    const Y = n1(mix(470, 612, io(fase(t, 2.45, 2.85)))), H = `${h.T} ${LARGA}`;
    const taglio = (n, y) => `<clipPath id="${id}${n}"><rect x="-50" y="-400" width="1200" height="${y + 400}"/></clipPath>`;
    const davanti = t < 2.3 ? '' : `<clipPath id="${id}t"><path d="${CRANIO}" transform="${H}"/><path d="${GUANCIA}" transform="${H}"/><path d="${GUANCIA}" transform="${H} ${SPECCHIO}"/><path d="${pf}"/></clipPath>${taglio('y', Y)}${taglio('z', Y + 10)}<g clip-path="url(#${id}y)"><g clip-path="url(#${id}t)"><path d="${coda('hook', 'mask', k, c, { ...oc, solo: true })}" transform="translate(0 ${n1(13 + 40 * (1 - fase(k, .6, 1)))})" fill="${tinta(c.fur, '#003B34', .35)}" fill-opacity="${n3(.55 * fase(k, .55, 1))}"/></g>${base}</g><g clip-path="url(#${id}z)">${anelli}</g>`;
    return base + anelli + pieno(pf, c.fur) + petto + zam + gamba(282) + gamba(386) + h.svg + davanti;
  },
  // --- pose fuori dalla fine partita
  // alza la zampa e saluta, poi resta tranquillo; ogni tanto risaluta
  saluto(t, c, id) {
    const u = ogni(t, 9, 8), v = u > 8 ? t : u, k = molla(fase(v, .25, .65)) * (1 - io(fase(v, 2.3, 2.75))), agita = fase(v, .6, .8) * (1 - fase(v, 2.1, 2.3));
    const o = Math.sin((v - .65) * 11) * agita, felice = fase(v, .3, .5) * (1 - fase(v, 2.4, 2.6)), bl = Math.max(gobba(ogni(t, 3.6, 4), 0, .3), 0), idle = 1 - felice;
    const oc = (n, x, y) => occhio(c, id + n, x, y, { px: mix(0, -4, felice), py: 2, batti: bl, r: 1.05, curva: 8, chiude: .06 * idle });
    const h = testa(c, { rot: mix(0, -7, io(felice)) + o * 1.2 + Math.sin(t * 1.1) * idle, ear: -3 - 4 * felice + 3 * gobba(ogni(t, 5, 5.3), 0, .25),
      occhi: oc('a', 241, 306) + oc('b', 402, 300), ciglia: cig(c, BL, 0, mix(-4, -16, felice)) + cig(c, BR, 0, mix(-6, -16, felice)),
      bocca: felice <= .02 ? furbo(c) : st('M320 388L320 406', c.ink) + apre(felice, risata(c, id + 'm')) });
    return terra(1 + .007 * Math.sin(t * 2), -8 * gobba(v, .3, .7), coda('hook', 'hook', 0, c, { onda: .06 + .08 * felice, t, vel: 2.2 }) + corpo(c) + piedi(c, 1 - fase(k, .3, .9)) + zampa(c, 386) + h.svg + pollice(c, k, o * 13, 'ciao', 118));
  },
  // legge; quando capisce, la coda passa da "?" a dritta
  studio(t, c, id) {
    const P = 6.8, u = t % P, idea = io(fase(u, 3.5, 3.72)) - io(fase(u, 5.3, 5.75)), kd = molla(fase(u, 3.5, 3.95), 2) * (1 - io(fase(u, 5.3, 6)));
    const riga = (u * .85) % 1, x = mix(-15, 15, riga < .82 ? riga / .82 : 1 - (riga - .82) / .18) * (1 - idea), bl = gobba(ogni(t, 2.1, P), 0, .3), salta = gobba(u, 3.5, 3.95), gira = fase(u, 6.1, 6.6);
    const oc = (n, X, y) => occhio(c, id + n, X, y, { px: x * .9, py: mix(20, -4, idea), batti: bl, chiude: mix(.34, 0, idea), r: mix(.95, 1.05, idea), curva: 8 });
    const h = testa(c, { rot: x * .14 + mix(2, -5, idea), dy: mix(24, 4, idea) - 8 * salta, ear: mix(4, -8, idea), occhi: oc('a', 241, 306) + oc('b', 402, 302),
      ciglia: cig(c, BL, 0, mix(8, -20, idea)) + cig(c, BR, 0, mix(12, -20, idea)),
      bocca: idea < .05 ? st('M320 388L320 402M296 416C308 422 330 422 342 414', c.ink) : st('M320 388L320 406', c.ink) + apre(idea, risata(c, id + 'm')) });
    const lato = (sx) => `<g transform="${sx ? SPECCHIO.replace('660', '668') : ''}">${pieno('M334 602C372 582 420 578 462 584L462 704C420 698 372 704 334 724Z', c.cream)}${pieno('M334 616C372 598 424 594 468 600Q476 601 476 610L476 716Q476 724 468 723C424 717 372 722 334 740Z', ORO)}</g>`;
    const pagina = gira > 0 && gira < 1 ? pieno(`M334 604Q${n1(334 + 70 * Math.cos(gira * Math.PI))} ${n1(560 - 80 * Math.sin(gira * Math.PI))} ${n1(334 + 126 * Math.cos(gira * Math.PI))} ${n1(584 - 90 * Math.sin(gira * Math.PI))}L334 640Z`, '#DDF3E6') : '';
    const libro = pagina + lato(0) + lato(1) + st('M334 618L334 738', '#C98A1E', 6) + `<g transform="rotate(-3 405 660)">${pieno('M372 634L440 630L440 684L372 690Z', c.cream)}${st('M384 650L428 647M384 668L414 666', '#C98A1E', 6)}</g>`;
    const presa = (X, a) => `<g transform="translate(${X} 664) rotate(${a})"><ellipse rx="33" ry="37" fill="${c.limb}"/>${unghie(`M${a > 0 ? 8 : -8} -13L${a > 0 ? 25 : -25} -14M${a > 0 ? 8 : -8} 6L${a > 0 ? 27 : -27} 6`, c)}</g>`;
    const g = 12 * gobba(u, 6.1, 6.6), braccia = `<g transform="translate(238 572) rotate(17)">${pieno(ARTO, c.limb)}</g><g transform="translate(430 572) rotate(-17)">${pieno(ARTO, c.limb)}</g>`;
    return terra(1 + .006 * Math.sin(t * 2), -7 * salta, coda('hook', 'up', kd, c, { onda: .06, t, vel: 1.9 }) + corpo(c) + piedi(c, 0, 0) + braccia + h.svg + libro + presa(206, 5) + presa(462 - g, -5));
  },
  // "insomma": la coda oscilla come un ago, testa inclinata, un sopracciglio su
  'cosi-cosi'(t, c, id) {
    const e = io(fase(t, .3, 1)), o = Math.sin((t - .3) * 2.6), a = o * e, bl = gobba(ogni(t, 3.4, 4.6), 0, .32), guarda = io(fase(Math.sin(t * .8 - 1), -.2, .5));
    const oc = (n, x, y, l) => occhio(c, id + n, x, y, { px: mix(0, mix(13, -4, guarda), e), py: 3, batti: bl, chiude: mix(.05, l, e), curva: 6 });
    const h = testa(c, { rot: mix(0, 9, molla(fase(t, .3, .8))) + a * 2.4, dx: a * 5, dy: 4 * e, ear: 4 + 5 * a, earSx: 4 - 5 * a, occhi: oc('a', 241, 308, .3) + oc('b', 402, 302, .16),
      ciglia: cig(c, BL, 0, 6 * e) + cig(c, BR, 0, -18 * e), bocca: e < .1 ? furbo(c) : st('M320 388L320 402', c.ink) + apre(fase(t, .35, .55), st('M280 420C294 408 308 426 324 418C338 410 350 426 366 412', c.ink, 9)) });
    return terra(1, 0, coda('hook', 'up', e, c, { pende: a * .34, onda: .03, t, vel: 2 }) + corpo(c) + piedi(c) + zampa(c, 282) + zampa(c, 386) + h.svg);
  },
  // testa sulla coda come cuscino; sbadiglia, si addormenta, ogni tanto apre un occhio
  dorme(t, c, id) {
    const sba = io(fase(t, .5, .85)) - io(fase(t, 1.5, 1.85)), sonno = io(fase(t, 1.9, 2.5)), v = ogni(t, 8, 8), apri = v > 3 ? 0 : io(fase(v, 0, .35)) - io(fase(v, 1.3, 1.7)), r = Math.sin(t * 1.35 - .6);
    const lid = cl(mix(.42 + .5 * sba, 1, sonno)), Y = 636, pf = poli(DATI.body[1].map(p => [p[0], Math.min(690, p[1] - (736 - p[1]) * .022 * r)]));
    const h = testa(c, { rot: mix(0, 5, sonno) - 5 * sba, dy: mix(182, 196, sonno) - 10 * sba - 3.4 * r, ear: mix(6, 16, sonno) + 6 * sba, earSx: mix(6, 16, sonno) + 6 * sba - 8 * gobba(ogni(t, 5, 5.7), 0, .28),
      occhi: occhio(c, id + 'a', 241, 306, { batti: lid * (1 - .55 * apri), px: 6, py: 6 }) + occhio(c, id + 'b', 402, 300, { batti: lid, px: 6, py: 6 }),
      ciglia: cig(c, BL, 0, 4 - 8 * apri - 6 * sba) + cig(c, BR, 0, 6 - 6 * sba),
      bocca: sba > .03 ? st('M320 388L320 400', c.ink) + `<g transform="translate(322 422) scale(1 ${n3(.3 + .7 * sba)})"><ellipse rx="${n1(20 + 8 * sba)}" ry="26" fill="${c.ink}"/><ellipse cy="14" rx="15" ry="9" fill="${ROSA}"/></g>` : st('M320 388L320 402C310 413 294 414 282 408M320 402C332 415 350 414 362 404', c.ink) });
    const [base, anelli] = coda('cuscino', 'cuscino', 0, c, { onda: .012, t, vel: 1.35, parti: true });
    const taglio = (n, y) => `<clipPath id="${id}${n}"><rect x="-50" y="${y}" width="1200" height="400"/></clipPath>`;
    const zeta = [0, 1, 2].map(i => { const q = ((t - 2.6) / 3.3 + i / 3) % 1; if (t < 2.6 + i * 1.1 || apri > .05) return ''; const z = 11 + 15 * q; return `<g transform="translate(${n1(560 + 70 * q + 9 * Math.sin(q * 9))} ${n1(400 - 170 * q)}) rotate(${n1(-12 + 14 * q)})">${st(`M${n1(-z)} ${n1(-z)}L${n1(z)} ${n1(-z)}L${n1(-z)} ${n1(z)}L${n1(z)} ${n1(z)}`, c.coda, 9, `stroke-opacity="${n3(Math.sin(q * Math.PI))}"`)}</g>`; }).join('');
    return base + anelli + pieno(pf, c.fur) + `<ellipse cx="566" cy="${n1(648 - r)}" rx="96" ry="${n1(84 + r)}" fill="${c.fur}"/>` + h.svg + taglio('y', Y) + taglio('z', Y - 8) + `<g clip-path="url(#${id}y)">${base}</g><g clip-path="url(#${id}z)">${anelli}</g>` + zeta;
  },
  // tamburella con la zampa e con la punta della coda, guarda altrove, sbuffa
  aspetta(t, c, id) {
    const P = 5.6, u = t % P, giu = rimbalzo(fase(t, .2, .8)), batte = u < 2.5 ? Math.max(0, Math.sin(u * Math.PI * 3.2)) : 0, lato = io(fase(u, 2.5, 2.8)) - io(fase(u, 4.9, 5.3)), sbuffo = gobba(u, 3.5, 4.5), bl = gobba(ogni(t, 2.45, P), 0, .3);
    const oc = (n, x, y) => occhio(c, id + n, x, y, { px: mix(-3, 17, lato), py: mix(3, -7, lato), batti: bl, chiude: .36, curva: 3 });
    const h = testa(c, { rot: mix(-4, 7, lato), dx: 6 * lato, dy: 6 - 7 * sbuffo + 6 * gobba(u, 4.4, 4.9), ear: 8 + 5 * lato, occhi: oc('a', 241, 308) + oc('b', 402, 302), ciglia: cig(c, BL, 0, 12) + cig(c, BR, 0, mix(14, -6, lato)),
      bocca: st('M320 388L320 402', c.ink) + (sbuffo > .05 ? `<ellipse cx="352" cy="418" rx="${n1(8 + 5 * sbuffo)}" ry="${n1(5 + 5 * sbuffo)}" fill="${c.ink}"/>` : st('M290 420L356 416', c.ink, 9)) });
    const q = fase(u, 3.6, 4.6), aria = q > 0 && q < 1 ? st(`M${n1(590 + 50 * q)} 432q20 -13 38 0t38 0M${n1(584 + 40 * q)} 464q15 -10 28 0t28 0`, c.coda, 9, `stroke-opacity="${n3(Math.sin(q * Math.PI))}"`) : '';
    const tocca = `<g transform="translate(0 ${n1(-13 * batte)}) rotate(${n1(-5 * batte)} 386 600)">${zampa(c, 386)}</g>`;
    return terra(1 + .014 * sbuffo, 0, coda('hook', 'down', giu, c, { punta: -.75 * batte * giu, onda: .02, t, vel: 1.6 }) + corpo(c) + piedi(c) + zampa(c, 282) + tocca + h.svg + aria);
  },
  // esplora con la lente: l'occhio dietro il vetro e' ingrandito
  cerca(t, c, id) {
    const k = molla(fase(t, .25, .75)), u = ogni(t, 1.1, 5.2), v = u > 9 ? 0 : io(fase(u, 0, .6)) - 2 * io(fase(u, 1.5, 2.3)) + io(fase(u, 3.6, 4.4)), chin = io(fase(t, .35, .85)), bl = gobba(ogni(t, 3, 5.2), 0, .28), boh = gobba(u, 4.4, 5);
    const alto = 143, sp = -v * 9, A = (mix(0, alto, k) + sp) * Math.PI / 180, bx = mix(282, 230, k), by = mix(604, 590, k), mx = bx - 112 * Math.sin(A), my = by + 112 * Math.cos(A), dx = -v * 17, dy = 44 * chin + 9 * v * chin;
    const lx = mx + 70, ly = my - 126;
    const h = testa(c, { rot: -4 * chin + v * -3, dx, dy, ear: -4 + 8 * v, earSx: -4 - 8 * v, occhi: occhio(c, id + 'a', 241, 306, { batti: bl, px: -v * 14, py: 6 }) + occhio(c, id + 'b', 402, 300, { batti: bl, px: -v * 14, py: 6, chiude: .3 * chin, curva: 6 }),
      ciglia: cig(c, BL, 0, -14 * chin) + cig(c, BR, 0, mix(-6, 12, chin)), bocca: chin < .3 ? furbo(c) : st('M320 388L320 402M300 418C312 412 334 412 346 420', c.ink, 9) });
    const vetro = `<clipPath id="${id}v"><circle cx="${n1(lx)}" cy="${n1(ly)}" r="66"/></clipPath><g clip-path="url(#${id}v)">${pieno(`M${n1(lx - 70)} ${n1(ly - 70)}h140v140h-140Z`, c.fur)}<g transform="translate(${n1(lx)} ${n1(ly)}) scale(1.42) translate(-241 -306)">${occhio(c, id + 'g', 241, 306, { batti: bl, px: -v * 12, py: 3, r: 1.05 })}</g><path d="M${n1(lx - 60)} ${n1(ly + 14)}L${n1(lx + 14)} ${n1(ly - 60)}L${n1(lx + 34)} ${n1(ly - 60)}L${n1(lx - 60)} ${n1(ly + 34)}Z" fill="#fff" fill-opacity=".28"/></g>`;
    const lente = k < .45 ? '' : `<g opacity="${n3(fase(k, .45, .6))}">${st(`M${n1(mx - 8)} ${n1(my + 14)}L${n1(lx - 34)} ${n1(ly + 61)}`, '#C98A1E', 20)}${vetro}<circle cx="${n1(lx)}" cy="${n1(ly)}" r="68" fill="none" stroke="${ORO}" stroke-width="13"/></g>`;
    return terra(1 + .006 * Math.sin(t * 2), 0, coda('hook', 'hook', 0, c, { onda: .09 + .1 * boh, t, vel: 2.4 }) + corpo(c) + piedi(c, 1 - fase(k, .3, .9)) + zampa(c, 386) + h.svg + lente + pollice(c, k, sp, 'lente', alto));
  },
  // si accorge che la serie e' in pericolo e si stringe alla coda
  'serie-a-rischio'(t, c, id) {
    const sca = gobba(t, .25, .55), k = molla(fase(t, .55, 1.35), .9), m = io(fase(t, .7, 1.2)), trema = fase(t, 1.2, 1.5), x = Math.sin(t * 38) * 1.5 * trema * (.55 + .45 * Math.sin(t * 1.9)), g = Math.sin(t * 1.5), sguardo = fase(t, 1.6, 2) * Math.sign(g) * io(cl(Math.abs(g) * 3)), bl = gobba(ogni(t, 3.4, 3.7), 0, .24), w = fase(t, .25, .4);
    const oc = (n, X, y) => occhio(c, id + n, X, y, { px: sguardo * 12, py: 2, batti: bl, r: mix(1.05, .66, w), rx: mix(44, 47, w), ry: mix(46, 51, w), curva: 0 });
    const h = testa(c, { rot: sguardo * 2, dx: x, dy: 12 * m - 14 * sca, ear: mix(-3, 24, w) - 8 * sca, occhi: oc('a', 241, 306) + oc('b', 402, 302),
      ciglia: `<g transform="translate(0 ${n1(-6 - 6 * sca)})">` + st(`M196 ${n1(mix(252, 262, w))}Q226 ${n1(mix(232, 236, w))} 272 ${n1(mix(252, 226, w))}M372 ${n1(mix(246, 222, w))}Q420 ${n1(mix(220, 230, w))} 450 ${n1(mix(246, 254, w))}`, c.mint, 19) + '</g>',
      bocca: st('M320 388L320 402', c.ink) + st(`M284 ${n1(424 + x)}C294 412 304 412 312 ${n1(422 - x)}C320 432 328 412 338 ${n1(420 + x)}C346 428 354 416 362 ${n1(420 - x)}`, c.ink, 8) });
    const [base, anelli] = coda('hook', 'abbraccio', k, c, { onda: .02 * (1 - cl(k)), t, vel: 2, parti: true }), Y = 632, su = 122 * m;
    const taglio = (n, y) => `<clipPath id="${id}${n}"><rect x="-50" y="-400" width="1200" height="${y + 400}"/></clipPath>`;
    const goccia = t < 1.5 ? '' : (() => { const q = ((t - 1.5) / 2.4) % 1; return `<g transform="translate(${n1(152 + x)} ${n1(232 + 66 * q * q)})" opacity="${n3(cl(q * 8) * cl((1 - q) * 5))}">${pieno('M0 -24C10 -8 16 0 16 9C16 19 9 25 0 25C-9 25 -16 19 -16 9C-16 0 -10 -8 0 -24Z', '#6CC5F0')}</g>`; })();
    const zam = `<g transform="translate(${n1(x)} ${n1(-su)})">${zampa(c, 278)}${zampa(c, 388)}</g>`;
    return terra(1 + .02 * sca, -10 * sca, base + anelli + corpo(c) + piedi(c) + taglio('y', Y) + taglio('z', Y + 9) + `<g transform="translate(${n1(x)} 0)"><g clip-path="url(#${id}y)">${base}</g><g clip-path="url(#${id}z)">${anelli}</g></g>` + zam + h.svg + goccia);
  },
};
function panda(nome, t, { tema = 'chiaro', id = 'p' } = {}) { return SCENE[nome](Math.max(0, t), TEMI[tema], id + '-'); }
export { DURATA, FERMO, VISTA, panda };

