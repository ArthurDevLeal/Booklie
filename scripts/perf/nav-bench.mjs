// Mede a troca de telas (abrir livro e voltar) num Edge/Chrome sem janela, com CPU 4x mais lenta e Supabase bloqueado.
// Como rodar (ver PERF.md): npm run build, preview na 4173, navegador com --remote-debugging-port=9333,
// npm i --no-save puppeteer-core@23.11.1 e então: node scripts/perf/nav-bench.mjs <rótulo> [repetições]
import puppeteer from 'puppeteer-core'

const label = process.argv[2] ?? 'run'
const REPS = Number(process.argv[3] ?? 8)
const BASE = 'http://localhost:4173'

// o Edge sem janela já está aberto na porta 9333; cada rodada usa um contexto limpo (banco e localStorage zerados)
const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9333' })
const ctx = await browser.createBrowserContext()
const page = await ctx.newPage()
await page.emulate({ viewport: { width: 390, height: 844, deviceScaleFactor: 3, isMobile: true, hasTouch: true }, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' })
// nada sai para a internet: Supabase e capas de fora caem na hora
await page.setRequestInterception(true)
page.on('request', (r) => (r.url().startsWith(BASE) ? r.continue() : r.abort()))
// sem service worker: sempre o dist atual
const cdp = await page.createCDPSession()
await cdp.send('Network.setBypassServiceWorker', { bypass: true })

await page.goto(`${BASE}/bem-vinda`)
await page.evaluate(() => {
  const exp = Math.floor(Date.now() / 1000) + 30 * 864e2
  localStorage.setItem('sb-csjhambucfblrfwntchi-auth-token', JSON.stringify({ access_token: 'a.b.c', refresh_token: 'r', expires_in: 9e5, expires_at: exp, token_type: 'bearer', user: { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 't@t.t', app_metadata: {}, user_metadata: {} } }))
})
await page.goto(`${BASE}/`)
await new Promise((r) => setTimeout(r, 1500))
// estante cheia: 40 livros, ~240 registros, 12 citações, 3 coleções
await page.evaluate(async () => {
  const idb = await new Promise((res, rej) => { const r = indexedDB.open('booklie'); r.onsuccess = () => res(r.result); r.onerror = rej })
  const now = new Date().toISOString(), U = 'u1'
  const colors = ['#2E4057', '#B5651D', '#5B2333', '#1F1F1F', '#E8A0B4', '#D98E04', '#3B6E4F', '#7A5C99']
  const day = (d) => new Date(Date.UTC(2026, 0, 1) + d * 864e5).toISOString().slice(0, 10)
  const tx = idb.transaction(['profiles', 'books', 'readings', 'reading_logs', 'quotes', 'collections', 'meta'], 'readwrite')
  tx.objectStore('profiles').put({ id: U, user_id: U, nickname: 'Poquela', timezone: 'America/Sao_Paulo', reminder_enabled: false, reminder_time: '21:00:00', onboarded: true, year_goal: 24, updated_at: now, deleted_at: null })
  for (let i = 0; i < 40; i++) {
    tx.objectStore('books').put({ id: 'b' + i, user_id: U, title: 'Livro de teste número ' + (i + 1), authors: ['Autora ' + (i % 7)], page_count: 180 + (i * 37) % 500, subjects: [], source: 'manual', source_id: null, isbn13: null, publisher: 'Editora', published_year: 2020, synopsis: 'Sinopse '.repeat(60), cover_url: null, cover_path: null, spine_path: null, spine_color: colors[i % 8], created_at: now, updated_at: now, deleted_at: null })
    const status = i < 22 ? 'finished' : i < 25 ? 'reading' : i < 38 ? 'want' : 'abandoned'
    tx.objectStore('readings').put({ id: 'r' + i, user_id: U, book_id: 'b' + i, reading_number: 1, status, started_on: day(i * 12), target_end_on: null, finished_on: status === 'finished' ? day(i * 12 + 10) : null, rating: status === 'finished' ? 3 + (i % 5) / 2 : null, review: status === 'finished' ? 'Gostei muito.' : null, created_at: now, updated_at: now, deleted_at: null })
  }
  let n = 0
  for (let d = 0; d < 300; d++) if (d % 5 !== 3) tx.objectStore('reading_logs').put({ id: 'l' + n++, user_id: U, reading_id: 'r' + Math.min(Math.floor(d / 12), 24), logged_on: day(d), pages: 15 + (d * 7) % 40, created_at: now, updated_at: now, deleted_at: null })
  for (let i = 0; i < 12; i++) tx.objectStore('quotes').put({ id: 'q' + i, user_id: U, book_id: 'b' + i, text: 'Um trecho bonito do livro. '.repeat(4), page: 10 + i, photo_path: null, created_at: now, updated_at: now, deleted_at: null })
  for (let i = 0; i < 3; i++) tx.objectStore('collections').put({ id: 'c' + i, user_id: U, name: ['Terror', 'Romance', 'Favoritos'][i], book_ids: Array.from({ length: 8 }, (_, k) => 'b' + (i * 6 + k)), created_at: now, updated_at: now, deleted_at: null })
  tx.objectStore('meta').put({ key: 'conquistas:inicio', value: '1' })
  await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = rej })
  idb.close()
})
await page.goto(`${BASE}/estante`)
await new Promise((r) => setTimeout(r, 2500))
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
await new Promise((r) => setTimeout(r, 1500))

// quadros de 1,2 s depois da ação: intervalo entre rAFs; > 25 ms = quadro perdido (a 60 Hz)
const measure = (action) =>
  page.evaluate(async (action) => {
    const frames = []
    let last = performance.now(), on = true
    let t0 = 0
    const tick = (t) => { frames.push([t - last, t - t0]); last = t; if (on) requestAnimationFrame(tick) }
    requestAnimationFrame((t) => { last = t; requestAnimationFrame(tick) })
    await new Promise((r) => setTimeout(r, 50))
    t0 = performance.now()
    if (action === 'open') document.querySelector('.swiper-slide-active a[href^="/livro/"]').click()
    else history.back()
    await new Promise((r) => setTimeout(r, 1200))
    on = false
    const lost = (list) => list.filter((f) => f > 25).reduce((n, f) => n + Math.round(f / 16.7) - 1, 0)
    // em movimento = quadros que terminam até 550 ms depois do toque (a animação leva ~400 ms + a largada)
    const moving = frames.filter(([, at]) => at <= 550).map(([f]) => f)
    const after = frames.filter(([, at]) => at > 550).map(([f]) => f)
    return { dropped: lost(moving), worst: Math.round(Math.max(0, ...moving)), droppedAfter: lost(after), path: location.pathname }
  }, action)

const runs = []
for (let i = 0; i < REPS; i++) {
  const open = await measure('open')
  const back = await measure('back')
  runs.push({ open, back })
}
const med = (k, f) => { const v = runs.map((r) => r[k][f]).sort((a, b) => a - b); return v[Math.floor(v.length / 2)] }
const range = (k, f) => { const v = runs.map((r) => r[k][f]); return `${Math.min(...v)}–${Math.max(...v)}` }
console.log(JSON.stringify({ label, cpu: '4x', reps: REPS, open: { moving: med('open', 'dropped'), range: range('open', 'dropped'), worst: med('open', 'worst'), after: med('open', 'droppedAfter') }, back: { moving: med('back', 'dropped'), range: range('back', 'dropped'), worst: med('back', 'worst'), after: med('back', 'droppedAfter') }, paths: [runs[0].open.path, runs[0].back.path] }))
await ctx.close()
await browser.disconnect()
