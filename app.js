// Renders CONTENT (content.js) into sections of collapsible answers, with search and the trip timeline.
const $ = (id) => document.getElementById(id)
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const TAG = { ok: 'Allowed', no: 'Not allowed', warn: 'Take care' }

function srcHtml(src) {
  if (!src || !src.length) return ''
  // "Label: https://…" shows the label as the link; a bare URL shows its site and path, shortened
  const one = (u) => {
    const m = u.match(/^(.*?):?\s*(https?:\/\/\S+)(.*)$/)
    if (!m) return esc(u)
    const label = m[1].trim() || m[2].replace(/^https?:\/\/(www\.)?/, '').slice(0, 60) + '…'
    return `<a href="${esc(m[2])}" target="_blank" rel="noopener">${esc(label)}</a>${esc(m[3])}`
  }
  return '<div class="src">Source: ' + src.map(one).join(' · ') + '</div>'
}

function itemHtml(it) {
  const tag = it.tag ? `<span class="tag ${it.tag}">${TAG[it.tag]}</span>` : ''
  return `<details data-text="${esc((it.q + ' ' + it.html.replace(/<[^>]+>/g, ' ')).toLowerCase())}">
    <summary><span>${tag}${esc(it.q)}</span></summary>
    <div class="body">${it.html}${it.ask ? `<p class="ask">${it.ask}</p>` : ''}${srcHtml(it.src)}</div></details>`
}

function tripHtml(trip) {
  const today = new Date().toLocaleDateString('en-CA')  // YYYY-MM-DD in the phone's own time zone
  return trip.days.map((d) => `<div class="day${d.date === today ? ' today' : ''}" data-text="${esc((d.title + ' ' + d.notes.join(' ')).toLowerCase())}">
      <div class="d">${esc(d.label)}<small>${esc(d.dow)}</small></div>
      <div><b>${d.title}</b>${d.notes.length ? '<ul>' + d.notes.map((n) => `<li>${n}</li>`).join('') + '</ul>' : ''}</div></div>`).join('') +
    (trip.practical ? '<h3 style="margin:18px 0 4px;font-size:16px">Practical info</h3><table>' +
      trip.practical.map(([k, v]) => `<tr><th style="width:34%">${k}</th><td>${v}</td></tr>`).join('') + '</table>' : '')
}

// Her trip at a glance, by the phone's own date: a countdown before, "Day N of 12" with today's plan (and tomorrow's
// first line) during, a welcome home after.
function todayHtml(trip, now = new Date()) {
  const ymd = (d) => d.toLocaleDateString('en-CA')
  const days = trip.days, first = days[0].date, last = days[days.length - 1].date, today = ymd(now)
  const card = (inner) => `<section class="today-card">${inner}</section>`
  const list = (notes) => notes.length ? `<ul>${notes.map((x) => `<li>${x}</li>`).join('')}</ul>` : '<p class="note">No group programme today.</p>'
  if (today < first) {
    const n = Math.round((new Date(first + 'T00:00') - new Date(today + 'T00:00')) / 864e5)
    return card(`<div class="k">${n === 1 ? 'Tomorrow' : `${n} days to go`} · ${days[0].label}</div><b>${days[0].title}</b>${list(days[0].notes)}`)
  }
  if (today > last) return card('<div class="k">Welcome home</div><b>Umrah mabrurah, in sha Allah.</b>')
  const i = days.findIndex((d) => d.date === today)
  const d = days[i], nx = days[i + 1]
  return card(`<div class="k">Day ${i + 1} of ${days.length} · ${d.city}</div><b>${d.title}</b>${list(d.notes)}` +
    (nx ? `<p class="note">Tomorrow: <b>${nx.title}</b>${nx.notes[0] ? ' · ' + nx.notes[0] : ''}</p>` : ''))
}

function render() {
  const C = window.CONTENT
  let h = (window.TRIP ? todayHtml(window.TRIP) : '') + '<nav class="quick">' + C.quick.map((q) => `<a href="#${q.href}"><span class="em">${q.em}</span><b>${esc(q.title)}</b><span>${esc(q.sub)}</span></a>`).join('') + '</nav>'
  for (const s of C.sections) {
    h += `<section id="${s.id}" class="sec"><h2>${esc(s.title)}</h2>`
    h += s.trip ? `<details open data-text="trip schedule itinerary"><summary><span>Schedule &amp; daily reminders</span></summary><div class="body">${tripHtml(s.trip)}${srcHtml(s.trip.src)}</div></details>` : ''
    h += (s.items || []).map(itemHtml).join('') + '</section>'
  }
  h += '<p id="none" class="empty hidden">Nothing found. Try another word, or ask the mutawwif / ustazah.</p>'
  $('main').innerHTML = h
  $('foot').innerHTML = C.footer
}

function search() {
  const q = $('q').value.trim().toLowerCase()
  let any = false
  for (const sec of document.querySelectorAll('.sec')) {
    let hit = false
    for (const el of sec.querySelectorAll('details[data-text], .day[data-text]')) {
      const m = !q || el.dataset.text.includes(q) || el.closest('details')?.dataset.text?.includes(q)
      el.classList.toggle('hidden', !m)
      if (q && m && el.tagName === 'DETAILS') el.open = true
      hit = hit || m
    }
    sec.classList.toggle('hidden', !hit)
    any = any || hit
  }
  $('none').classList.toggle('hidden', any)
}

render()
$('q').addEventListener('input', search)
const net = () => $('off').classList.toggle('hidden', navigator.onLine)
addEventListener('online', net); addEventListener('offline', net); net()
// back to top: shows once she has scrolled about a screen down
const toTop = () => $('top').classList.toggle('hidden', scrollY < innerHeight)
addEventListener('scroll', toTop, { passive: true }); toTop()
$('top').addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }))
if ('serviceWorker' in navigator) {
  // a new version took over (after an upload): reload once so it shows now, not on the next open (Khai 8 Dec: "No button")
  const had = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !sessionStorage.reloaded) { sessionStorage.reloaded = 1; location.reload() } })
  navigator.serviceWorker.register('sw.js').catch(() => {})
}
