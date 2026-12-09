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

// Gates map (Leaflet, vendored): pins come from gates.js so they show offline; only the OSM background needs data
function mapHtml() {
  const G = window.GATES || { haram: [], nabawi: [] }
  return `<details open data-text="map gates gate pintu door bab entrance location walk makkah madinah haram nabawi"><summary><span>Find a gate · Makkah / Madinah</span></summary><div class="body">
    <div class="seg"><button type="button" data-m="haram" class="on">Makkah</button><button type="button" data-m="nabawi">Madinah</button><button type="button" id="zi" class="on" aria-pressed="true">Ziarah</button><button type="button" id="to3d">3D</button><button type="button" id="locate">📍 Show me</button></div>
    <div id="gmap" class="map"></div><div id="gmap3" class="map hidden"></div>
    <p id="att3" class="note hidden">3D map: <a href="https://openfreemap.org" target="_blank" rel="noopener">© OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></p>
    <p id="mapoff" class="note hidden">Map background needs data; gates and your location still work.</p>
    <p id="mapmsg" class="note" role="status"></p>
    <p id="zileg" class="note"><b style="color:var(--zi)">● Green</b>: ziarah site, still there today. <b style="color:var(--zia)">● Orange</b>: approximate, the original is gone; the pin is today's site. Tap a pin for the story and directions.</p>
    <p class="note">Zoom in to see gate numbers. Tap a pin for the gate name and <b>Walk here</b> (Google Maps). <b style="color:var(--gold)">Gold pins</b>: Gates 1 and 91, the women's iktikaf spot tip (go to the lower level). <b style="color:#b3402e">🏨 Red pin</b>: your hotel.${G.nabawi.length < 10 ? ` Madinah: OpenStreetMap has only ${G.nabawi.length} numbered door${G.nabawi.length === 1 ? '' : 's'} mapped so far; the door numbers are signed on every door.` : ''}</p>
    <p class="note">Gate and ziarah data from OpenStreetMap (${esc(G.haramDate || '')}${G.nabawiDate ? ', Madinah ' + esc(G.nabawiDate) : ''}${window.ZIARAH ? ', ziarah ' + esc(ZIARAH.date) : ''}); positions may be outdated. Follow the signs and the mutawwif.</p></div></details>`
}

// one gate's pin text, title and popup; shared by the flat and the 3D map
function gateInfo(k, [lat, lon, label, name, level]) {
  const hi = k === 'haram' && (label === '1' || label === '91'), num = /^\d+$/.test(label)
  const title = num ? (k === 'nabawi' ? 'Door ' : 'Gate ') + label : name
  return { lat, lon, label, hi, title, popup: `<b>${esc(title)}</b>${name && name !== title ? '<br>' + esc(name) : ''}${level !== '' ? `<br><span class="note">Level ${esc(level)}</span>` : ''}` +
    (hi ? '<br>⭐ Women\'s iktikaf spot tip: enter here, go down to the lower level.' : '') +
    `<br><a href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking" target="_blank" rel="noopener">Walk here</a>` }
}
// her hotels (from trip.js, so they stay encrypted): a red 🏨 pin that never shrinks to a dot
const hotelInfo = ([lat, lon, name, note]) => ({ lat, lon, label: '🏨', hotel: true, title: 'Hotel: ' + name,
  popup: `<b>🏨 ${esc(name)}</b><br>${note}<br><a href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking" target="_blank" rel="noopener">Walk here</a>` })
const hotels = (k) => ((window.TRIP && window.TRIP.hotels && window.TRIP.hotels[k]) || []).map(hotelInfo)
// ziarah sites (ziarah.js, public OSM data); the day she visits comes from trip.js, so it stays encrypted
function ziInfo(k, [lat, lon, key, en, ms, status, desc, url, why]) {
  const day = window.TRIP && TRIP.ziarah && TRIP.ziarah[key], g0 = (window.GATES[k] || [])[0]
  const near = g0 && Math.hypot((g0[0] - lat) * 111, (g0[1] - lon) * 104) < 2  // km: walkable from the mosque
  return { lat, lon, label: '', zi: status, near, title: en, popup: `<b>${esc(en)}</b>${ms !== en ? `<br><span class="note">${esc(ms)}</span>` : ''}<br>${esc(desc)}` +
    (why ? `<br><span class="note">🟠 Approximate: the original is gone. ${srcHtml([why]).replace(/^<div class="src">Source: |<\/div>$/g, '')}</span>` : '') +
    (day ? `<br><b>On your trip: ${esc(day)}</b>` : '') +
    `<br><a href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=${near ? 'walking' : 'driving'}" target="_blank" rel="noopener">${near ? 'Walk' : 'Drive'} here</a> · <a class="note" href="${esc(url)}" target="_blank" rel="noopener">map source</a>` }
}
const zis = (k) => ((window.ZIARAH && ZIARAH[k]) || []).map((row) => ziInfo(k, row))
const cls = (g) => 'gate' + (g.hi ? ' hi' : '') + (g.hotel ? ' hotel' : '') + (g.zi ? ' zi' + (g.zi === 'approx' ? ' approx' : '') : '')
const pinEl = (g) => Object.assign(document.createElement('div'), { className: cls(g), textContent: g.label, title: g.title })

function initMap() {
  const G = window.GATES, el = $('gmap')
  if (!el || !window.L || !G) return
  const map = L.map(el)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map)
  const layers = {}, zl = {}, zi3 = []
  let city = 'haram', m3 = null, me3 = null, zOn = true
  const pin = (g) => L.marker([g.lat, g.lon], { title: g.title, zIndexOffset: g.hotel ? 2000 : 0, icon: L.divIcon({ className: cls(g), html: esc(g.label), iconSize: null }) }).bindPopup(g.popup)
  const show = (k) => {
    city = k
    for (const x in layers) { map.removeLayer(layers[x]); map.removeLayer(zl[x]) }
    layers[k] ||= L.featureGroup([...G[k].map((row) => gateInfo(k, row)), ...hotels(k)].map(pin))
    zl[k] ||= L.featureGroup(zis(k).map(pin))
    layers[k].addTo(map); if (zOn) zl[k].addTo(map)
    // fit the mosque plus the sites within walking distance; the far ones (Quba', Uhud, Arafah…) are a zoom-out away
    const b = layers[k].getBounds()
    if (zOn) for (const z of zis(k)) if (z.near) b.extend([z.lat, z.lon])
    map.fitBounds(b, { padding: [12, 12] })
    if (m3) m3.jumpTo({ center: layers[k].getBounds().getCenter(), zoom: 17 })
    for (const b of document.querySelectorAll('.seg [data-m]')) b.classList.toggle('on', b.dataset.m === k)
  }
  document.querySelectorAll('.seg [data-m]').forEach((b) => b.addEventListener('click', () => show(b.dataset.m)))
  $('zi').addEventListener('click', () => {
    zOn = !zOn
    $('zi').classList.toggle('on', zOn); $('zi').setAttribute('aria-pressed', zOn); $('zileg').classList.toggle('hidden', !zOn)
    if (zOn) zl[city].addTo(map); else map.removeLayer(zl[city])
    for (const e of zi3) e.style.display = zOn ? '' : 'none'
  })
  show('haram')
  const msg = (t) => { $('mapmsg').textContent = t }
  let me
  $('locate').addEventListener('click', () => {
    if (!navigator.geolocation) return msg('Location is not available on this phone.')
    msg('Finding you…')
    navigator.geolocation.getCurrentPosition((p) => {
      const ll = [p.coords.latitude, p.coords.longitude]
      if (me) me.setLatLng(ll)
      else me = L.circleMarker(ll, { radius: 9, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1 }).bindPopup('You are here').addTo(map)
      map.setView(ll, 18)
      if (m3) {
        me3 ||= new maplibregl.Marker({ element: Object.assign(document.createElement('div'), { className: 'me' }) }).setPopup(new maplibregl.Popup({ offset: 12 }).setText('You are here')).addTo(m3)
        me3.setLngLat([ll[1], ll[0]]); m3.flyTo({ center: [ll[1], ll[0]], zoom: 18 })
      }
      msg('')
    }, (e) => msg(e.code === 1 ? 'Location is switched off for this site. Allow it in Settings › Privacy › Location Services › Safari, then try again.' : 'Could not find your location. Try again in a minute, near a door or window.'),
    { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 })
  })
  const far = () => el.classList.toggle('far', map.getZoom() < 17)  // overview: numbered pins would pile up, show dots
  map.on('zoomend', far); far()
  new ResizeObserver(() => map.invalidateSize()).observe(el)  // opened / hidden by search: re-measure

  // 3D view (MapLibre + OpenFreeMap buildings): needs data, so it falls back to the flat map when tiles don't come
  const el3 = $('gmap3'), b3 = $('to3d')
  const flat = (why) => {
    if (m3) { m3.remove(); m3 = me3 = null }
    el3.classList.add('hidden'); el.classList.remove('hidden'); $('att3').classList.add('hidden'); b3.classList.remove('on')
    msg(why || ''); map.invalidateSize()
  }
  const load = (tag, attrs) => new Promise((ok, no) => document.head.appendChild(Object.assign(document.createElement(tag), attrs, { onload: ok, onerror: no })))
  const libs = () => window.maplibregl ? Promise.resolve() : Promise.all([
    load('link', { rel: 'stylesheet', href: 'vendor/maplibre/maplibre-gl.css' }), load('script', { src: 'vendor/maplibre/maplibre-gl.js' })])
  const NODATA = '3D needs data. Switched back to the flat map.'
  b3.addEventListener('click', async () => {
    if (m3) return flat()
    if (b3.classList.contains('on')) return  // still loading
    if (!navigator.onLine) return msg(NODATA)
    msg('Loading 3D…'); b3.classList.add('on')
    try { await libs() } catch { return flat(NODATA) }
    el.classList.add('hidden'); el3.classList.remove('hidden'); $('att3').classList.remove('hidden')
    const m = m3 = new maplibregl.Map({ container: el3, style: 'https://tiles.openfreemap.org/styles/liberty', center: layers[city].getBounds().getCenter(), zoom: 17,
      pitch: 60, maxPitch: 75, attributionControl: false })
    let ready = false
    const fail = () => { if (!ready && m3 === m) flat(NODATA) }
    const timer = setTimeout(fail, 8000)
    m.on('error', fail)
    m.on('load', () => {
      ready = true; clearTimeout(timer); msg('Two fingers: twist to turn, slide up or down to tilt.')
      if (m.getLayer('building-3d')) m.removeLayer('building-3d')  // replaced by ours: sand colour, taller = lighter
      m.addLayer({ id: 'buildings-3d', type: 'fill-extrusion', source: 'openmaptiles', 'source-layer': 'building', minzoom: 14, filter: ['!', ['has', 'hide_3d']],
        paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['get', 'render_height'], 0, '#d8cdb8', 60, '#efe6d2'],
          'fill-extrusion-height': ['get', 'render_height'], 'fill-extrusion-base': ['get', 'render_min_height'], 'fill-extrusion-opacity': 0.9 } })
    })
    zi3.length = 0
    for (const k of ['haram', 'nabawi']) for (const g of [...G[k].map((row) => gateInfo(k, row)), ...hotels(k), ...zis(k)]) {
      const e = pinEl(g)
      if (g.zi) { zi3.push(e); if (!zOn) e.style.display = 'none' }
      new maplibregl.Marker({ element: e }).setLngLat([g.lon, g.lat]).setPopup(new maplibregl.Popup({ offset: 14 }).setHTML(g.popup)).addTo(m)
    }
    m.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right')
    const far3 = () => el3.classList.toggle('far', m.getZoom() < 17)
    m.on('zoomend', far3); far3()
  })
}

function render() {
  const C = window.CONTENT
  let h = (window.TRIP ? todayHtml(window.TRIP) : '') + '<nav class="quick">' + C.quick.map((q) => `<a href="#${q.href}"><span class="em">${q.em}</span><b>${esc(q.title)}</b><span>${esc(q.sub)}</span></a>`).join('') + '</nav>'
  for (const s of C.sections) {
    h += `<section id="${s.id}" class="sec"><h2>${esc(s.title)}</h2>`
    h += s.trip ? `<details open data-text="trip schedule itinerary"><summary><span>Schedule &amp; daily reminders</span></summary><div class="body">${tripHtml(s.trip)}${srcHtml(s.trip.src)}</div></details>` : ''
    h += s.map ? mapHtml() : ''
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
initMap()
$('q').addEventListener('input', search)
const net = () => { $('off').classList.toggle('hidden', navigator.onLine); $('mapoff')?.classList.toggle('hidden', navigator.onLine) }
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
