// Password lock for the public copy: trip.js + content.js are published only encrypted (data.enc, AES-GCM, key from
// the password via PBKDF2). The key is kept on the phone after the first unlock, so it opens offline without asking again.
const KEY = 'umrah-key'
const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const enc = fetch('data.enc', { cache: 'no-cache' }).catch(() => caches.match('data.enc')).then((r) => r.json())

async function derive(pw, salt, iter) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base,
    { name: 'AES-GCM', length: 256 }, true, ['decrypt'])
}

async function open(key) {
  const d = await enc
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(d.iv) }, key, b64(d.ct))
  new Function(new TextDecoder().decode(plain))()  // defines window.TRIP and window.CONTENT
  const s = document.createElement('script'); s.src = 'app.js'; document.body.appendChild(s)
}

async function start() {
  const saved = localStorage.getItem(KEY)
  if (saved) {
    try {
      return await open(await crypto.subtle.importKey('raw', b64(saved), 'AES-GCM', true, ['decrypt']))
    } catch { localStorage.removeItem(KEY) }  // content re-encrypted with a new password: ask again
  }
  const form = document.getElementById('lock')
  form.classList.remove('hidden'); form.pw.focus()
  form.addEventListener('submit', async (e) => {
    e.preventDefault()
    const msg = document.getElementById('lockmsg'); msg.textContent = 'Checking…'
    try {
      const d = await enc
      const key = await derive(form.pw.value.trim().toLowerCase(), b64(d.salt), d.iter)
      await open(key)
      const raw = new Uint8Array(await crypto.subtle.exportKey('raw', key))
      localStorage.setItem(KEY, btoa(String.fromCharCode(...raw)))
      form.classList.add('hidden')
    } catch { msg.textContent = 'Wrong password. Try again.' }
  })
}
start()
