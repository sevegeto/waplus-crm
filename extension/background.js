// WAPlus CRM - Conector de envío (service worker)
// Lee mensajes pendientes de Supabase y los pone en cola para que
// content.js los escriba y envíe dentro de WhatsApp Web.

const DEFAULT_QUEUE_INTERVAL_MIN = 1; // cada cuánto revisa la cola
const DEFAULT_MIN_DELAY_SEC = 25; // espera entre envíos (anti-spam)
const DEFAULT_JITTER_SEC = 15; // variación aleatoria extra

let cfg = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  queueIntervalMin: DEFAULT_QUEUE_INTERVAL_MIN,
  minDelaySec: DEFAULT_MIN_DELAY_SEC,
  jitterSec: DEFAULT_JITTER_SEC,
};

async function loadConfig() {
  const stored = await chrome.storage.local.get([
    'supabaseUrl',
    'supabaseAnonKey',
    'queueIntervalMin',
    'minDelaySec',
    'jitterSec',
  ]);
  cfg = {
    supabaseUrl: stored.supabaseUrl || cfg.supabaseUrl,
    supabaseAnonKey: stored.supabaseAnonKey || cfg.supabaseAnonKey,
    queueIntervalMin: Number(stored.queueIntervalMin) || DEFAULT_QUEUE_INTERVAL_MIN,
    minDelaySec: Number(stored.minDelaySec) || DEFAULT_MIN_DELAY_SEC,
    jitterSec:
      stored.jitterSec === undefined ? DEFAULT_JITTER_SEC : Number(stored.jitterSec) || 0,
  };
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
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) return;
    await dispatchQueue();
  }
});

chrome.storage.onChanged.addListener(async (_changes, area) => {
  if (area === 'local') {
    await loadConfig();
    await ensureAlarm();
  }
});

async function ensureAlarm() {
  await chrome.alarms.create('queue-check', {
    periodInMinutes: cfg.queueIntervalMin,
  });
}

// Consulta a Supabase (PostgREST) los mensajes pendientes y los envía a la pestaña
async function dispatchQueue() {
  // 1. Difusiones en estado "lista"
  let broadcasts = [];
  try {
    const res = await fetch(
      `${cfg.supabaseUrl}/rest/v1/broadcasts?select=id,name,message,broadcast_recipients!inner(contact_id,status,contacts(id,name,phone))&status=eq.lista`,
      {
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`,
        },
      },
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
      `${cfg.supabaseUrl}/rest/v1/scheduled_messages?select=id,content,scheduled_at,contacts(name,phone)&status=eq.pendiente&scheduled_at=lte.${encodeURIComponent(nowIso)}`,
      {
        headers: {
          apikey: cfg.supabaseAnonKey,
          Authorization: `Bearer ${cfg.supabaseAnonKey}`,
        },
      },
    );
    scheduled = res.ok ? await res.json() : [];
  } catch (e) {
    console.error('Error consultando programados', e);
  }

  // Aplanar difusiones: un trabajo por destinatario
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
    });
  }

  if (jobs.length === 0) return;

  // Mandar cada trabajo a la pestaña de WhatsApp Web, respetando la espera
  for (const job of jobs) {
    try {
      await sendToTab(job);
      if (job.type === 'broadcast') {
        await markBroadcastSent(job.broadcastId, job.contactId);
      } else {
        await markScheduledSent(job.scheduledId);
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

async function sendToTab(job) {
  // Buscar o crear la pestaña de WhatsApp Web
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
    `${cfg.supabaseUrl}/rest/v1/broadcast_recipients?broadcast_id=eq.${broadcastId}&contact_id=eq.${contactId}`,
    {
      method: 'PATCH',
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${cfg.supabaseAnonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ status: 'enviado', sent_at: new Date().toISOString() }),
    },
  );
  if (!res.ok) throw new Error('No se pudo marcar destinatario como enviado');
}

async function markScheduledSent(id) {
  const res = await fetch(
    `${cfg.supabaseUrl}/rest/v1/scheduled_messages?id=eq.${id}`,
    {
      method: 'PATCH',
      headers: {
        apikey: cfg.supabaseAnonKey,
        Authorization: `Bearer ${cfg.supabaseAnonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({ status: 'enviado' }),
    },
  );
  if (!res.ok) throw new Error('No se pudo marcar programado como enviado');
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
