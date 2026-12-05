// WAPlus CRM - Conector de envío (service worker)
// Con sesión iniciada: lee difusiones y mensajes programados de TU cuenta,
// los envía por WhatsApp Web, registra cada mensaje y genera la siguiente
// repetición de los programados recurrentes.

const DEFAULT_QUEUE_INTERVAL_MIN = 1;
const DEFAULT_MIN_DELAY_SEC = 25;
const DEFAULT_JITTER_SEC = 15;

let cfg = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  queueIntervalMin: DEFAULT_QUEUE_INTERVAL_MIN,
  minDelaySec: DEFAULT_MIN_DELAY_SEC,
  jitterSec: DEFAULT_JITTER_SEC,
};

let session = null; // { access_token, refresh_token, expires_at, user }
let refreshing = null; // promesa compartida para no refrescar en paralelo
let busy = false; // evita ciclos solapados de la cola

async function loadConfig() {
  const stored = await chrome.storage.local.get([
    'supabaseUrl',
    'supabaseAnonKey',
    'queueIntervalMin',
    'minDelaySec',
    'jitterSec',
    'authSession',
  ]);
  cfg = {
    supabaseUrl: stored.supabaseUrl || cfg.supabaseUrl,
    supabaseAnonKey: stored.supabaseAnonKey || cfg.supabaseAnonKey,
    queueIntervalMin: Number(stored.queueIntervalMin) || DEFAULT_QUEUE_INTERVAL_MIN,
    minDelaySec: Number(stored.minDelaySec) || DEFAULT_MIN_DELAY_SEC,
    jitterSec:
      stored.jitterSec === undefined ? DEFAULT_JITTER_SEC : Number(stored.jitterSec) || 0,
  };
  session = stored.authSession || null;
}

chrome.runtime.onInstalled.addListener(async () => {
  await loadConfig();
  await ensureAlarm();
});

chrome.runtime.onStartup.addListener(async () => {
  await loadConfig();
  await ensureAlarm();
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'queue-check') {
    await loadConfig();
    if (!ready()) return;
    if (busy) return;
    busy = true;
    try {
      await dispatchQueue();
    } finally {
      busy = false;
    }
  }
});

chrome.storage.onChanged.addListener(async (_changes, area) => {
  if (area === 'local') {
    await loadConfig();
    await ensureAlarm();
  }
});

function ready() {
  return Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey && session);
}

async function ensureAlarm() {
  await chrome.alarms.create('queue-check', {
    periodInMinutes: cfg.queueIntervalMin,
  });
}

// ---- Sesión (refresh del token antes de que expire) ----

async function refreshSession() {
  if (!refreshing) {
    refreshing = (async () => {
      try {
        if (!session?.refresh_token) throw new Error('Sin sesión');
        const res = await fetch(
          `${cfg.supabaseUrl}/auth/v1/token?grant_type=refresh_token`,
          {
            method: 'POST',
            headers: {
              apikey: cfg.supabaseAnonKey,
              Authorization: `Bearer ${cfg.supabaseAnonKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ refresh_token: session.refresh_token }),
          },
        );
        if (!res.ok) throw new Error('Sesión expirada, vuelve a iniciar sesión');
        const data = await res.json();
        session = {
          access_token: data.access_token,
          refresh_token: data.refresh_token,
          expires_at: Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
          user: data.user || session.user,
        };
        await chrome.storage.local.set({ authSession: session });
        return session;
      } finally {
        refreshing = null;
      }
    })();
  }
  return refreshing;
}

async function authHeaders(extra = {}) {
  // Refrescar si el token vence en menos de 1 minuto
  if (session && session.expires_at && session.expires_at < Date.now() / 1000 + 60) {
    await refreshSession().catch(() => {});
  }
  return {
    apikey: cfg.supabaseAnonKey,
    Authorization: `Bearer ${session?.access_token || cfg.supabaseAnonKey}`,
    ...extra,
  };
}

// ---- Registro de mensajes en el historial ----

async function recordMessage(job, direction, source) {
  try {
    const res = await fetch(`${cfg.supabaseUrl}/rest/v1/whatsapp_messages`, {
      method: 'POST',
      headers: await authHeaders({
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      }),
      body: JSON.stringify({
        contact_id: job.contactId || null,
        phone: job.phone,
        direction,
        content: job.message,
        source,
      }),
    });
    if (!res.ok) console.error('No se pudo registrar el mensaje', await res.text());
  } catch (e) {
    console.error('Error registrando mensaje', e);
  }
}

// ---- Recurrencia del programador ----

function nextOccurrence(isoDate, frequency) {
  const base = new Date(isoDate);
  if (Number.isNaN(base.getTime())) return null;
  const next = new Date(base);
  if (frequency === 'diaria') next.setDate(next.getDate() + 1);
  else if (frequency === 'semanal') next.setDate(next.getDate() + 7);
  else if (frequency === 'mensual') next.setMonth(next.getMonth() + 1);
  else return null;
  return next.toISOString();
}

async function scheduleNextOccurrence(job) {
  if (job.frequency === 'una_vez') return;
  const nextAt = nextOccurrence(job.scheduledAt, job.frequency);
  if (!nextAt) return;
  try {
    // Buscar datos completos del mensaje para clonarlo
    const res = await fetch(
      `${cfg.supabaseUrl}/rest/v1/scheduled_messages?id=eq.${job.scheduledId}&select=*`,
      { headers: await authHeaders() },
    );
    const rows = res.ok ? await res.json() : [];
    const original = rows[0];
    if (!original) return;
    const insertRes = await fetch(`${cfg.supabaseUrl}/rest/v1/scheduled_messages`, {
      method: 'POST',
      headers: await authHeaders({
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      }),
      body: JSON.stringify({
        contact_id: original.contact_id,
        content: original.content,
        scheduled_at: nextAt,
        frequency: original.frequency,
        status: 'pendiente',
      }),
    });
    if (!insertRes.ok) console.error('No se pudo programar la siguiente repetición');
  } catch (e) {
    console.error('Error programando la siguiente repetición', e);
  }
}

// ---- Cola de envío ----

async function dispatchQueue() {
  // 1. Difusiones listas: solo destinatarios pendientes (evita envíos duplicados)
  let broadcasts = [];
  try {
    const res = await fetch(
      `${cfg.supabaseUrl}/rest/v1/broadcasts?select=id,message,broadcast_recipients!inner(status,contact_id,contacts(id,name,phone))&status=eq.lista&broadcast_recipients.status=eq.pendiente`,
      { headers: await authHeaders() },
    );
    broadcasts = res.ok ? await res.json() : [];
  } catch (e) {
    console.error('Error consultando difusiones', e);
  }

  // 2. Mensajes programados cuya hora ya llegó
  let scheduled = [];
  try {
    const nowIso = new Date().toISOString();
    const res = await fetch(
      `${cfg.supabaseUrl}/rest/v1/scheduled_messages?select=id,content,frequency,scheduled_at,contacts(name,phone)&status=eq.pendiente&scheduled_at=lte.${encodeURIComponent(nowIso)}`,
      { headers: await authHeaders() },
    );
    scheduled = res.ok ? await res.json() : [];
  } catch (e) {
    console.error('Error consultando programados', e);
  }

  // Aplanar difusiones: un trabajo por destinatario pendiente
  const jobs = [];
  for (const b of broadcasts) {
    for (const rec of b.broadcast_recipients || []) {
      const phone = rec.contacts?.phone;
      if (!phone) continue;
      jobs.push({
        type: 'broadcast',
        broadcastId: b.id,
        contactId: rec.contacts.id,
        phone,
        message: b.message,
      });
    }
  }
  for (const s of scheduled) {
    const phone = s.contacts?.phone;
    if (!phone) continue;
    jobs.push({
      type: 'scheduled',
      scheduledId: s.id,
      phone,
      message: s.content,
      frequency: s.frequency || 'una_vez',
      scheduledAt: s.scheduled_at,
    });
  }

  if (jobs.length === 0) return;

  // Mandar cada trabajo a la pestaña de WhatsApp Web, respetando la espera
  for (const job of jobs) {
    try {
      await sendToTab(job);
      if (job.type === 'broadcast') {
        await markBroadcastSent(job.broadcastId, job.contactId);
        await recordMessage(job, 'saliente', 'crm');
      } else {
        await markScheduledSent(job.scheduledId);
        await scheduleNextOccurrence(job);
        await recordMessage(job, 'saliente', 'crm');
      }
    } catch (e) {
      console.error('Error enviando trabajo', e);
      // Dejar el trabajo pendiente para el siguiente ciclo
    }
    const wait =
      (cfg.minDelaySec + Math.floor(Math.random() * cfg.jitterSec)) * 1000;
    await sleep(wait);
  }
}

// ---- Envío por WhatsApp Web ----

async function sendToTab(job) {
  let tabs = await chrome.tabs.query({ url: 'https://web.whatsapp.com/*' });
  let tab = tabs[0];
  if (!tab) {
    tab = await chrome.tabs.create({
      url: 'https://web.whatsapp.com/',
      active: false,
    });
    await waitForTabLoad(tab.id);
    await sleep(8000); // WhatsApp Web tarda en iniciar sesión / cargar
  } else {
    await chrome.tabs.update(tab.id, { active: false });
  }
  await ensureContentScript(tab.id);
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tab.id, { type: 'SEND_MESSAGE', job }, (res) => {
      if (chrome.runtime.lastError) return reject(new Error(chrome.runtime.lastError.message));
      if (!res || !res.ok) return reject(new Error(res?.error || 'No enviado'));
      resolve(res);
    });
  });
}

async function ensureContentScript(tabId) {
  try {
    await chrome.tabs.sendMessage(tabId, { type: 'PING' });
  } catch {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
  }
}

function waitForTabLoad(tabId) {
  return new Promise((resolve) => {
    const listener = (id, info) => {
      if (id === tabId && info.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(listener);
  });
}

async function markBroadcastSent(broadcastId, contactId) {
  const res = await fetch(
    `${cfg.supabaseUrl}/rest/v1/broadcast_recipients?broadcast_id=eq.${broadcastId}&contact_id=eq.${contactId}&status=eq.pendiente`,
    {
      method: 'PATCH',
      headers: await authHeaders({
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      }),
      body: JSON.stringify({ status: 'enviado', sent_at: new Date().toISOString() }),
    },
  );
  if (!res.ok) throw new Error('No se pudo marcar destinatario como enviado');
  // Si ya no quedan destinatarios pendientes, marcar la difusión como enviada
  const check = await fetch(
    `${cfg.supabaseUrl}/rest/v1/broadcast_recipients?select=id&broadcast_id=eq.${broadcastId}&status=eq.pendiente`,
    { headers: await authHeaders() },
  );
  const pending = check.ok ? await check.json() : [];
  if (pending.length === 0) {
    await fetch(
      `${cfg.supabaseUrl}/rest/v1/broadcasts?id=eq.${broadcastId}&status=eq.lista`,
      {
        method: 'PATCH',
        headers: await authHeaders({
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        }),
        body: JSON.stringify({ status: 'enviada' }),
      },
    );
  }
}

async function markScheduledSent(id) {
  const res = await fetch(
    `${cfg.supabaseUrl}/rest/v1/scheduled_messages?id=eq.${id}&status=eq.pendiente`,
    {
      method: 'PATCH',
      headers: await authHeaders({
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      }),
      body: JSON.stringify({ status: 'enviado' }),
    },
  );
  if (!res.ok) throw new Error('No se pudo marcar programado como enviado');
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
