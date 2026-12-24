//! 두 사진(회색조)의 닮음 변환(이동·회전·배율)을 찾습니다. 외부 라이브러리 없음.
//! 1) 축소본에서 ORB 방식 특징점 → RANSAC  2) 큰 그림에서 NCC로 미세 조정
use std::alloc::{alloc, dealloc as free, Layout};

struct Img { w: usize, h: usize, d: Vec<f32> }
impl Img {
    fn at(&self, x: usize, y: usize) -> f32 { self.d[y * self.w + x] }
    fn sample(&self, x: f32, y: f32) -> f32 {
        let (x, y) = (x.clamp(0., self.w as f32 - 1.001), y.clamp(0., self.h as f32 - 1.001));
        let (i, j) = (x as usize, y as usize);
        let (a, b) = (x - i as f32, y - j as f32);
        let p = j * self.w + i;
        (self.d[p] * (1. - a) + self.d[p + 1] * a) * (1. - b) + (self.d[p + self.w] * (1. - a) + self.d[p + self.w + 1] * a) * b
    }
    fn blur(&self) -> Img { // 5탭 가우시안
        const K: [f32; 5] = [0.0625, 0.25, 0.375, 0.25, 0.0625];
        let (w, h) = (self.w, self.h);
        let mut t = vec![0f32; w * h];
        for y in 0..h { for x in 0..w {
            let mut s = 0.;
            for k in 0..5 { s += K[k] * self.d[y * w + (x + k).saturating_sub(2).min(w - 1)]; }
            t[y * w + x] = s;
        } }
        let mut o = vec![0f32; w * h];
        for y in 0..h { for k in 0..5 {
            let r = (y + k).saturating_sub(2).min(h - 1) * w;
            for x in 0..w { o[y * w + x] += K[k] * t[r + x]; }
        } }
        Img { w, h, d: o }
    }
    /// 가로·세로를 1/f로. 픽셀 중심을 맞춥니다.
    fn shrink(&self, f: f32) -> Img {
        if f <= 1.001 { return Img { w: self.w, h: self.h, d: self.d.clone() }; }
        if f > 1.9 { let half = self.half(); return half.shrink(f / 2.); }
        let b = self.blur();
        let (w, h) = ((self.w as f32 / f) as usize, (self.h as f32 / f) as usize);
        let mut d = Vec::with_capacity(w * h);
        for y in 0..h { for x in 0..w { d.push(b.sample((x as f32 + 0.5) * f - 0.5, (y as f32 + 0.5) * f - 0.5)); } }
        Img { w, h, d }
    }
    fn half(&self) -> Img {
        let (w, h) = (self.w / 2, self.h / 2);
        let mut d = Vec::with_capacity(w * h);
        for y in 0..h { for x in 0..w {
            let p = y * 2 * self.w + x * 2;
            d.push((self.d[p] + self.d[p + 1] + self.d[p + self.w] + self.d[p + self.w + 1]) * 0.25);
        } }
        Img { w, h, d }
    }
}

/// Harris 모서리를 칸마다 고르게 뽑습니다.
fn corners(im: &Img, cell: usize, per: usize, edge: usize) -> Vec<(usize, usize, f32)> {
    let (w, h) = (im.w, im.h);
    if w < 2 * edge + 3 || h < 2 * edge + 3 { return vec![]; }
    let mut xx = vec![0f32; w * h]; let mut yy = xx.clone(); let mut xy = xx.clone();
    for y in 1..h - 1 { for x in 1..w - 1 {
        let gx = im.at(x + 1, y) - im.at(x - 1, y); let gy = im.at(x, y + 1) - im.at(x, y - 1);
        let p = y * w + x; xx[p] = gx * gx; yy[p] = gy * gy; xy[p] = gx * gy;
    } }
    let (xx, yy, xy) = (Img { w, h, d: xx }.blur(), Img { w, h, d: yy }.blur(), Img { w, h, d: xy }.blur());
    let r: Vec<f32> = (0..w * h).map(|p| { let (a, b, c) = (xx.d[p], yy.d[p], xy.d[p]); (a * b - c * c) / (a + b + 1.) }).collect();
    let mut out = vec![];
    let mut y0 = edge;
    while y0 < h - edge {
        let mut x0 = edge;
        while x0 < w - edge {
            let mut c = vec![];
            for y in y0..(y0 + cell).min(h - edge) { for x in x0..(x0 + cell).min(w - edge) {
                let v = r[y * w + x];
                if v > 2. && (0..9).all(|k| k == 4 || r[(y + k / 3 - 1) * w + x + k % 3 - 1] <= v) { c.push((x, y, v)); }
            } }
            c.sort_by(|a, b| b.2.total_cmp(&a.2)); c.truncate(per); out.extend(c);
            x0 += cell;
        }
        y0 += cell;
    }
    out
}

struct Rng(u32);
impl Rng {
    fn next(&mut self) -> u32 { self.0 ^= self.0 << 13; self.0 ^= self.0 >> 17; self.0 ^= self.0 << 5; self.0 }
    fn unit(&mut self) -> f32 { (self.next() >> 8) as f32 / 16777216. }
}

struct Feat { x: f32, y: f32, d: [u64; 4] }

fn features(im: &Img, pat: &[[f32; 4]]) -> Vec<Feat> {
    let mut out = vec![]; let mut f = 1f32;
    for _ in 0..6 {
        let l = im.shrink(f); let (fx, fy) = (im.w as f32 / l.w as f32, im.h as f32 / l.h as f32);
        let b = l.blur();
        for (x, y, _) in corners(&b, 32, 4, 20) {
            let (mut mx, mut my) = (0f32, 0f32);
            for v in -15i32..=15 { for u in -15i32..=15 { if u * u + v * v <= 225 {
                let g = b.at((x as i32 + u) as usize, (y as i32 + v) as usize); mx += u as f32 * g; my += v as f32 * g;
            } } }
            let n = (mx * mx + my * my).sqrt().max(1e-6); let (c, s) = (mx / n, my / n);
            let mut d = [0u64; 4];
            for (i, p) in pat.iter().enumerate() {
                let g = |u: f32, v: f32| b.at((x as f32 + c * u - s * v + 0.5) as usize, (y as f32 + s * u + c * v + 0.5) as usize);
                if g(p[0], p[1]) < g(p[2], p[3]) { d[i / 64] |= 1 << (i % 64); }
            }
            out.push(Feat { x: (x as f32 + 0.5) * fx, y: (y as f32 + 0.5) * fy, d });
        }
        f *= 1.2;
    }
    out
}

type Pair = (f32, f32, f32, f32); // A의 x,y → B의 x,y (픽셀 중심 +0.5 좌표)

fn matches(a: &[Feat], b: &[Feat]) -> Vec<Pair> {
    let mut back = vec![(999u32, usize::MAX); b.len()]; let mut fwd = vec![];
    for (i, p) in a.iter().enumerate() {
        let (mut d1, mut d2, mut j1) = (999u32, 999u32, 0);
        for (j, q) in b.iter().enumerate() {
            let d = (0..4).map(|k| (p.d[k] ^ q.d[k]).count_ones()).sum::<u32>();
            if d < back[j].0 { back[j] = (d, i); }
            // 옆 단계에서 다시 잡힌 같은 점은 경쟁 후보로 보지 않습니다
            if d < d1 { if (q.x - b[j1].x).abs() + (q.y - b[j1].y).abs() > 6. { d2 = d1; } d1 = d; j1 = j; }
            else if d < d2 && (q.x - b[j1].x).abs() + (q.y - b[j1].y).abs() > 6. { d2 = d; }
        }
        fwd.push((d1, d2, j1));
    }
    fwd.iter().enumerate().filter(|(i, m)| m.0 < 70 && (m.0 as f32) < 0.85 * m.1 as f32 && back[m.2].1 == *i)
        .map(|(i, m)| (a[i].x, a[i].y, b[m.2].x, b[m.2].y)).collect()
}

#[derive(Clone, Copy)]
struct Sim { a: f64, b: f64, tx: f64, ty: f64 } // x' = a x - b y + tx, y' = b x + a y + ty
impl Sim {
    fn ap(&self, x: f32, y: f32) -> (f32, f32) {
        let (x, y) = (x as f64, y as f64);
        ((self.a * x - self.b * y + self.tx) as f32, (self.b * x + self.a * y + self.ty) as f32)
    }
    fn err(&self, p: &Pair) -> f32 { let q = self.ap(p.0, p.1); (q.0 - p.2).hypot(q.1 - p.3) }
    fn fit(ps: &[Pair]) -> Option<Sim> {
        let n = ps.len() as f64; if ps.len() < 2 { return None; }
        let (mut mx, mut my, mut ux, mut uy) = (0f64, 0f64, 0f64, 0f64);
        for p in ps { mx += p.0 as f64; my += p.1 as f64; ux += p.2 as f64; uy += p.3 as f64; }
        mx /= n; my /= n; ux /= n; uy /= n;
        let (mut c, mut s, mut v) = (0f64, 0f64, 0f64);
        for p in ps {
            let (x, y, u, w) = (p.0 as f64 - mx, p.1 as f64 - my, p.2 as f64 - ux, p.3 as f64 - uy);
            c += x * u + y * w; s += x * w - y * u; v += x * x + y * y;
        }
        if v < 1. { return None; }
        let (a, b) = (c / v, s / v);
        Some(Sim { a, b, tx: ux - a * mx + b * my, ty: uy - b * mx - a * my })
    }
}

fn ransac(ps: &[Pair], th: f32, it: usize, rng: &mut Rng) -> Option<(Sim, Vec<Pair>)> {
    if ps.len() < 8 { return None; }
    let mut best = (0f32, None);
    for _ in 0..it {
        let (i, j) = (rng.next() as usize % ps.len(), rng.next() as usize % ps.len());
        if (ps[i].0 - ps[j].0).hypot(ps[i].1 - ps[j].1) < 40. { continue; }
        let Some(m) = Sim::fit(&[ps[i], ps[j]]) else { continue };
        let z = m.a.hypot(m.b); if !(0.3..3.4).contains(&z) { continue; }
        let s: f32 = ps.iter().map(|p| { let e = m.err(p) / th; (1. - e * e).max(0.) }).sum();
        if s > best.0 { best = (s, Some(m)); }
    }
    let mut m = best.1?; let mut inl = vec![];
    for _ in 0..6 { inl = ps.iter().filter(|p| m.err(p) < th).copied().collect::<Vec<_>>(); m = Sim::fit(&inl)?; }
    Some((m, inl))
}

/// 예상 위치 주변 ±r을 NCC로 훑어 소수점 단위로 맞춥니다.
fn refine(a: &Img, b: &Img, pts: &[(usize, usize, f32)], m: &Sim, r: i32) -> Vec<Pair> {
    const H: i32 = 8; const N: usize = 17 * 17; let mut out = vec![];
    let norm = |t: &mut [f32; N]| { let u = t.iter().sum::<f32>() / N as f32; let mut e = 0.; for v in t.iter_mut() { *v -= u; e += *v * *v; } e.sqrt() };
    for &(x, y, _) in pts {
        let (px, py) = (x as f32 + 0.5, y as f32 + 0.5); let c = m.ap(px, py);
        let mg = (H + r + 2) as f32 * 1.3;
        if c.0 < mg || c.1 < mg || c.0 > b.w as f32 - mg || c.1 > b.h as f32 - mg { continue; }
        let mut t = [0f32; N]; let mut pos = [(0f32, 0f32); N]; let mut k = 0;
        for v in -H..=H { for u in -H..=H {
            t[k] = a.at((x as i32 + u) as usize, (y as i32 + v) as usize);
            let q = m.ap(px + u as f32, py + v as f32); pos[k] = (q.0 - 0.5, q.1 - 0.5); k += 1;
        } }
        let e = norm(&mut t); if e < 30. { continue; }
        let score = |dx: f32, dy: f32| { let mut s = [0f32; N]; for k in 0..N { s[k] = b.sample(pos[k].0 + dx, pos[k].1 + dy); }
            let f = norm(&mut s); if f < 10. { 0. } else { (0..N).map(|k| t[k] * s[k]).sum::<f32>() / (e * f) } };
        let mut best = (0f32, 0, 0);
        for dy in -r..=r { for dx in -r..=r { let s = score(dx as f32, dy as f32); if s > best.0 { best = (s, dx, dy); } } }
        if best.0 < 0.8 || best.1.abs() == r || best.2.abs() == r { continue; }
        let (dx, dy) = (best.1 as f32, best.2 as f32);
        let sub = |l: f32, r: f32| { let q = l + r - 2. * best.0; if q > -1e-6 { 0. } else { (0.5 * (l - r) / q).clamp(-0.5, 0.5) } };
        let (sx, sy) = (sub(score(dx - 1., dy), score(dx + 1., dy)), sub(score(dx, dy - 1.), score(dx, dy + 1.)));
        out.push((px, py, c.0 + dx + sx, c.1 + dy + sy));
    }
    out
}

fn solve(a: Img, b: Img) -> Option<(Sim, usize, f32)> {
    let mut rng = Rng(0x9E3779B9);
    let pat: Vec<[f32; 4]> = (0..256).map(|_| { let mut p = [0f32; 4]; loop {
        for v in p.iter_mut() { *v = (0..4).map(|_| rng.unit()).sum::<f32>() * 13. - 26.; }
        if p[0].hypot(p[1]) < 14. && p[2].hypot(p[3]) < 14. { return p; }
    } }).collect();
    let f = (a.w.max(a.h) as f32 / 800.).max(1.); let g = (b.w.max(b.h) as f32 / 800.).max(1.);
    let (sa, sb) = (a.shrink(f), b.shrink(g));
    let (ax, bx) = (a.w as f32 / sa.w as f32, b.w as f32 / sb.w as f32); let (ay, by) = (a.h as f32 / sa.h as f32, b.h as f32 / sb.h as f32);
    let ps: Vec<Pair> = matches(&features(&sa, &pat), &features(&sb, &pat)).iter().map(|p| (p.0 * ax, p.1 * ay, p.2 * bx, p.3 * by)).collect();
    // 배경과 인물이 따로 움직였을 수 있어 후보를 여럿 두고, 실제로 가장 잘 겹치는 것을 고릅니다
    let th = 2. * bx; let mut cand: Vec<Sim> = vec![]; let mut rest = ps;
    for _ in 0..4 {
        let Some((m, inl)) = ransac(&rest, th, 1500, &mut rng) else { break };
        if inl.len() < 12 { break; }
        cand.push(m); rest.retain(|p| m.err(p) >= th);
    }
    if cand.is_empty() { return None; }
    let k = b.w as f64 / a.w as f64;
    if (a.h as f64 * k - b.h as f64).abs() < 3. { cand.push(Sim { a: k, b: 0., tx: 0., ty: 0. }); }
    let (ab, bb) = (a.blur(), b.blur());
    let pts = corners(&ab, a.w.max(a.h) / 22, 1, 12);
    let far = |p: &Sim, q: &Sim| [(0., 0.), (a.w as f32, 0.), (0., a.h as f32), (a.w as f32, a.h as f32)].iter()
        .map(|c| { let (u, v) = (p.ap(c.0, c.1), q.ap(c.0, c.1)); (u.0 - v.0).hypot(u.1 - v.1) }).fold(0., f32::max);
    let mut best: Option<(f32, Sim, usize)> = None; let mut seen: Vec<Sim> = vec![];
    for c in cand {
        if seen.iter().any(|s| far(s, &c) < 1.5) { continue; }
        seen.push(c); let mut m = c;
        for (r, ths) in [(5, &[2.5f32][..]), (3, &[1., 3.][..])] {
            let ps = refine(&ab, &bb, &pts, &m, r); let base = m;
            for &t in ths {
                let Some((k, i)) = ransac(&ps, t, 600, &mut rng) else { continue };
                if i.len() < 12 { continue; }
                let s = overlap(&ab, &bb, &k);
                if best.map_or(true, |b| s > b.0) { best = Some((s, k, i.len())); }
                if t == ths[0] { m = k; }
            }
            if far(&base, &m) == 0. { break; }
        }
        seen.push(m);
    }
    let (mut s, mut m, n) = best?;
    // 렌즈 왜곡 등으로 한 부분에만 맞았을 수 있어, 전체 윤곽이 가장 잘 겹치도록 조금씩 움직입니다
    let (cx, cy, half) = (a.w as f64 / 2., a.h as f64 / 2., (a.w as f64).hypot(a.h as f64) / 2.);
    for step in [3., 1.5, 0.75, 0.35] {
        for _ in 0..3 {
            let before = s;
            for ax in 0..4 { for sg in [step, -step] { loop {
                let mut d = [0f64; 4]; d[ax] = sg;
                let (da, db) = (d[0] / half, d[1] / half);
                let t = Sim { a: m.a + da, b: m.b + db, tx: m.tx + d[2] - da * cx + db * cy, ty: m.ty + d[3] - db * cx - da * cy };
                let v = overlap(&ab, &bb, &t);
                if v > s + 1e-5 { s = v; m = t; } else { break; }
            } } }
            if s - before < 1e-4 { break; }
        }
    }
    if s < 0.2 { return None; } // 다른 사진끼리 짝지어진 경우
    Some((m, n, s))
}

/// 겹친 상태에서 윤곽선(기울기)이 얼마나 일치하는지. 1에 가까울수록 잘 맞습니다.
fn overlap(a: &Img, b: &Img, m: &Sim) -> f32 {
    let (mut xy, mut xx, mut yy) = (0f32, 1f32, 1f32);
    let mut y = 4; while y < a.h - 4 { let mut x = 4; while x < a.w - 4 {
        let q = m.ap(x as f32 + 0.5, y as f32 + 0.5); let (u, v) = (q.0 - 0.5, q.1 - 0.5);
        if u > 2. && v > 2. && u < b.w as f32 - 3. && v < b.h as f32 - 3. {
            let (p, r) = (a.at(x + 1, y) - a.at(x - 1, y), a.at(x, y + 1) - a.at(x, y - 1));
            let (s, t) = (b.sample(u + 1., v) - b.sample(u - 1., v), b.sample(u, v + 1.) - b.sample(u, v - 1.));
            xy += p * s + r * t; xx += p * p + r * r; yy += s * s + t * t;
        }
        x += 4; } y += 4; }
    xy / (xx * yy).sqrt()
}

#[no_mangle] pub extern "C" fn buf(n: usize) -> *mut u8 { unsafe { alloc(Layout::from_size_align_unchecked(n.max(1), 8)) } }
#[no_mangle] pub extern "C" fn drop_buf(p: *mut u8, n: usize) { unsafe { free(p, Layout::from_size_align_unchecked(n.max(1), 8)) } }
/// 결과 7칸: 0~1로 정규화한 2x3 행렬과 겹침 점수. 돌려주는 값은 근거가 된 점의 수(0이면 실패).
#[no_mangle] pub extern "C" fn align(a: *const u8, aw: usize, ah: usize, b: *const u8, bw: usize, bh: usize, out: *mut f64) -> u32 {
    let im = |p: *const u8, w: usize, h: usize| Img { w, h, d: unsafe { std::slice::from_raw_parts(p, w * h) }.iter().map(|&v| v as f32).collect() };
    if aw.min(ah).min(bw).min(bh) < 64 { return 0; }
    let Some((m, n, s)) = solve(im(a, aw, ah), im(b, bw, bh)) else { return 0 };
    let (w, h, bw, bh) = (aw as f64, ah as f64, bw as f64, bh as f64);
    let o = unsafe { std::slice::from_raw_parts_mut(out, 7) };
    o.copy_from_slice(&[m.a * w / bw, -m.b * h / bw, m.tx / bw, m.b * w / bh, m.a * h / bh, m.ty / bh, s as f64]);
    n as u32
}
