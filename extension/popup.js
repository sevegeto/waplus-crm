const ids = ['supabaseUrl', 'supabaseAnonKey', 'minDelaySec', 'jitterSec'];

async function render() {
  const stored = await chrome.storage.local.get([...ids, 'authSession']);
  for (const id of ids) {
    document.getElementById(id).value = stored[id] ?? '';
  }
  document.getElementById('minDelaySec').value = stored.minDelaySec ?? 25;
  document.getElementById('jitterSec').value = stored.jitterSec ?? 15;
  const dot = document.getElementById('status-dot');
  const session = stored.authSession;
  const connected = stored.supabaseUrl && stored.supabaseAnonKey;
  dot.classList.toggle('off', !connected || !session);
  renderSession(session);
}

function renderSession(session) {
  const loggedOut = document.getElementById('auth-form');
  const loggedIn = document.getElementById('session-view');
  if (session?.user?.email) {
    loggedOut.style.display = 'none';
    loggedIn.style.display = 'block';
    document.getElementById('session-email').textContent = session.user.email;
  } else {
    loggedOut.style.display = 'block';
    loggedIn.style.display = 'none';
  }
}

document.getElementById('save').addEventListener('click', async () => {
  await chrome.storage.local.set({
    supabaseUrl: document.getElementById('supabaseUrl').value.trim().replace(/\/$/, ''),
    supabaseAnonKey: document.getElementById('supabaseAnonKey').value.trim(),
  });
  document.getElementById('saved').style.display = 'block';
  setTimeout(() => (document.getElementById('saved').style.display = 'none'), 1500);
  render();
});

document.getElementById('save-timing').addEventListener('click', async () => {
  await chrome.storage.local.set({
    minDelaySec: Number(document.getElementById('minDelaySec').value) || 25,
    jitterSec: Number(document.getElementById('jitterSec').value) || 0,
  });
  document.getElementById('saved').style.display = 'block';
  setTimeout(() => (document.getElementById('saved').style.display = 'none'), 1500);
});

// ---- Inicio de sesión con la misma cuenta del CRM web ----

async function supabaseAuthCall(path, body) {
  const { supabaseUrl, supabaseAnonKey } = await chrome.storage.local.get([
    'supabaseUrl',
    'supabaseAnonKey',
  ]);
  if (!supabaseUrl || !supabaseAnonKey) throw new Error('Guarda primero la URL y la clave de Supabase');
  const res = await fetch(`${supabaseUrl}/auth/v1/${path}`, {
    method: 'POST',
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${supabaseAnonKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.msg || data?.error_description || data?.error || 'Error de autenticación';
    throw new Error(msg);
  }
  return data;
}

document.getElementById('login').addEventListener('click', async () => {
  const err = document.getElementById('auth-error');
  err.style.display = 'none';
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  if (!email || !password) {
    err.textContent = 'Escribe tu correo y contraseña del CRM.';
    err.style.display = 'block';
    return;
  }
  try {
    const data = await supabaseAuthCall('token?grant_type=password', {
      email,
      password,
    });
    await chrome.storage.local.set({
      authSession: {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
        user: data.user,
      },
    });
    render();
  } catch (e) {
    err.textContent = e.message || 'No se pudo iniciar sesión';
    err.style.display = 'block';
  }
});

document.getElementById('logout').addEventListener('click', async () => {
  await chrome.storage.local.remove('authSession');
  render();
});

render();
