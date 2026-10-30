// Mede o Recortar (foto da citação) num Edge/Chrome sem janela, tela de celular com toque, CPU 4x mais lenta.
// Foto de 12 MP gerada na página; mede abrir o Recortar, arrastar um canto (sem e com Realçar) e o Pronto.
// Como rodar: o mesmo preparo do nav-bench (PERF.md) e então: node scripts/perf/crop-bench.mjs <rótulo> [repetições]
import puppeteer from 'puppeteer-core'

const label = process.argv[2] ?? 'run'
const REPS = Number(process.argv[3] ?? 5)
const BASE = 'http://localhost:4173'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9333' })
const ctx = await browser.createBrowserContext()
const page = await ctx.newPage()
await page.emulate({ viewport: { width: 412, height: 915, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true }, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' })
await page.setRequestInterception(true)
page.on('request', (r) => (r.url().startsWith(BASE) ? r.continue() : r.abort()))
const cdp = await page.createCDPSession()
await cdp.send('Network.setBypassServiceWorker', { bypass: true })

await page.goto(`${BASE}/bem-vinda`)
await page.evaluate(() => {
  const exp = Math.floor(Date.now() / 1000) + 30 * 864e2
  localStorage.setItem('sb-csjhambucfblrfwntchi-auth-token', JSON.stringify({ access_token: 'a.b.c', refresh_token: 'r', expires_in: 9e5, expires_at: exp, token_type: 'bearer', user: { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 't@t.t', app_metadata: {}, user_metadata: {} } }))
})
await page.goto(`${BASE}/`)
await sleep(1500)
await page.evaluate(async () => {
  const idb = await new Promise((res, rej) => { const r = indexedDB.open('booklie'); r.onsuccess = () => res(r.result); r.onerror = rej })
  const now = new Date().toISOString(), U = 'u1'
  const tx = idb.transaction(['profiles', 'books', 'readings', 'meta'], 'readwrite')
  tx.objectStore('profiles').put({ id: U, user_id: U, nickname: 'Poquela', timezone: 'America/Sao_Paulo', reminder_enabled: false, reminder_time: '21:00:00', onboarded: true, year_goal: 24, updated_at: now, deleted_at: null })
  tx.objectStore('books').put({ id: 'b0', user_id: U, title: 'Livro de teste', authors: ['Autora'], page_count: 300, subjects: [], source: 'manual', source_id: null, isbn13: null, publisher: 'Editora', published_year: 2020, synopsis: 'Sinopse', cover_url: null, cover_path: null, spine_path: null, spine_color: '#5B2333', created_at: now, updated_at: now, deleted_at: null })
  tx.objectStore('readings').put({ id: 'r0', user_id: U, book_id: 'b0', reading_number: 1, status: 'reading', started_on: '2026-10-01', target_end_on: null, finished_on: null, rating: null, review: null, created_at: now, updated_at: now, deleted_at: null })
  tx.objectStore('meta').put({ key: 'conquistas:inicio', value: '1' })
  await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = rej })
  idb.close()
})

// gravador de quadros: intervalo entre rAFs; > 25 ms = quadro perdido (a 60 Hz)
const rec = {
  start: () => page.evaluate(() => {
    const w = (window.__rec = { frames: [], on: true, last: performance.now() })
    const tick = (t) => { w.frames.push(t - w.last); w.last = t; if (w.on) requestAnimationFrame(tick) }
    requestAnimationFrame((t) => { w.last = t; requestAnimationFrame(tick) })
  }),
  stop: () => page.evaluate(() => {
    const w = window.__rec
    w.on = false
    return { dropped: w.frames.filter((f) => f > 25).reduce((n, f) => n + Math.round(f / 16.7) - 1, 0), worst: Math.round(Math.max(0, ...w.frames)) }
  }),
}

async function drag() {
  const r = await page.$eval('[aria-label="Canto superior esquerdo"]', (b) => { const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: r.x, y: r.y }] })
  for (let i = 1; i <= 45; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: r.x + i * 2, y: r.y + i * 3 }] })
    await sleep(16)
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

// custo de desenho no arraste: tempo dos rasterizadores (a CPU 4x não pega isso; o PC rasteriza rápido).
// No PC os números são pequenos; servem para comparar antes e depois, porque no Android é a GPU que trava.
async function traced(fn) {
  await page.tracing.start({ categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'cc', 'gpu', 'viz'] })
  const frames = await fn()
  const events = JSON.parse(Buffer.from(await page.tracing.stop()).toString()).traceEvents
  return { ...frames, raster: Math.round(events.filter((e) => e.name === 'RendererRasterWorker' && e.dur).reduce((n, e) => n + e.dur, 0) / 1000) }
}

const runs = []
for (let i = 0; i < REPS; i++) {
  await page.goto(`${BASE}/livro/b0?painel=nova-citacao`)
  await page.waitForSelector('input[type=file]')
  await sleep(800)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  // foto de câmera: 4000×3000 com textura (JPEG pesado como o de verdade)
  await page.evaluate(async () => {
    const c = Object.assign(document.createElement('canvas'), { width: 4000, height: 3000 })
    const g = c.getContext('2d')
    g.fillStyle = '#8a7f70'; g.fillRect(0, 0, 4000, 3000)
    g.fillStyle = '#f4efe4'; g.fillRect(700, 400, 2600, 2200)
    g.fillStyle = '#222'; g.font = '48px Georgia'
    for (let y = 520; y < 2550; y += 70) g.fillText('Não é o que você olha que importa, é o que você vê de verdade.', 760, y)
    for (let k = 0; k < 40000; k++) { g.fillStyle = `rgba(${(k * 37) % 255},${(k * 91) % 255},${(k * 13) % 255},0.15)`; g.fillRect((k * 7919) % 4000, (k * 104729) % 3000, 6, 6) }
    window.__photo = new File([await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92))], 'foto.jpg', { type: 'image/jpeg' })
  })
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await sleep(500)

  await rec.start()
  const t0 = Date.now()
  await page.evaluate(() => {
    const input = document.querySelector('input[type=file]')
    const dt = new DataTransfer(); dt.items.add(window.__photo)
    input.files = dt.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await page.waitForSelector('[aria-label="Canto superior esquerdo"]', { timeout: 60000 })
  const openMs = Date.now() - t0
  await sleep(1200) // a subida do painel termina
  const open = await rec.stop()

  const dragPlain = await traced(async () => { await rec.start(); await drag(); await sleep(100); return rec.stop() })

  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Realçar').click())
  await sleep(400)
  const dragBoost = await traced(async () => { await rec.start(); await drag(); await sleep(100); return rec.stop() })

  await rec.start()
  const t1 = Date.now()
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Pronto' && !b.closest('[aria-hidden]')).click())
  await page.waitForFunction(() => !document.querySelector('[aria-label="Canto superior esquerdo"]'), { timeout: 60000 })
  const doneMs = Date.now() - t1
  const done = await rec.stop()
  runs.push({ openMs, open, dragPlain, dragBoost, doneMs, done })
}
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })

const med = (f) => { const v = runs.map(f).sort((a, b) => a - b); return v[Math.floor(v.length / 2)] }
console.log(JSON.stringify({
  label, cpu: '4x', reps: REPS,
  abrir: { ms: med((r) => r.openMs), pior: med((r) => r.open.worst) },
  arrastar: { perdidos: med((r) => r.dragPlain.dropped), pior: med((r) => r.dragPlain.worst), rasterMs: med((r) => r.dragPlain.raster) },
  arrastarRealce: { perdidos: med((r) => r.dragBoost.dropped), pior: med((r) => r.dragBoost.worst), rasterMs: med((r) => r.dragBoost.raster) },
  pronto: { ms: med((r) => r.doneMs), pior: med((r) => r.done.worst) },
}))
await ctx.close()
await browser.disconnect()
