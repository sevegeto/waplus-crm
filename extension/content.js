// WAPlus CRM - Conector de envío y recepción (content script)
// Corre dentro de web.whatsapp.com. Abre la conversación por número,
// escribe y envía mensajes, y vigila los chats abiertos para registrar
// los mensajes entrantes y responder con reglas automáticas o el chatbot IA.

// ---- Utilidades comunes ----

async function waitFor(predicate, timeoutMs, label) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const v = predicate();
      if (v) return v;
    } catch {
      /* reintenta */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Tiempo de espera agotado: ${label}`);
}

// Normaliza a formato internacional sin '+' (lo que usa wa.me)
function normalizePhone(raw) {
  const digits = String(raw).replace(/[^\d]/g, '');
  if (digits.length === 10) return '52' + digits; // México como defecto razonable
  return digits;
}

// ---- Envío de mensajes ----

async function openChat(phone) {
  const waId = normalizePhone(phone);
  // WhatsApp Web acepta navegación interna al chat sin recargar la página
  location.hash = '';
  window.location.href = `https://web.whatsapp.com/send?phone=${waId}`;
  // Esperar a que aparezca la caja de mensajes
  const composer = await waitFor(
    () => {
      const el = document.querySelector('footer div[contenteditable="true"][data-tab="10"]');
      return el || null;
    },
    30000,
    'caja de mensajes',
  );
  return composer;
}

async function typeMessage(composer, message) {
  composer.focus();
  const paste = (text) => {
    document.execCommand('insertText', false, text);
  };
  paste(message);
  await new Promise((r) => setTimeout(r, 300));
}

async function clickSend(composer) {
  const sendBtn =
    document.querySelector('footer button[aria-label="Enviar"]') ||
    document.querySelector('footer button[aria-label="Send"]') ||
    document.querySelector('footer span[data-icon="send"]')?.closest('button');
  if (sendBtn) {
    sendBtn.click();
  } else {
    composer.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true }),
    );
  }
}

// ---- Recepción de mensajes entrantes ----

let lastRunAt = 0;
const seenMessageIds = new Set();
const answeredChats = new Set(); // chats ya respondidos en esta sesión
let autoRepliesCache = [];
let autoRepliesLoadedAt = 0;
let chatbotEnabled = null;
let chatbotCheckedAt = 0;

async function getAuth() {
  const { supabaseUrl, supabaseAnonKey, authSession } =
    await chrome.storage.local.get(['supabaseUrl', 'supabaseAnonKey', 'authSession']);
  return { supabaseUrl, supabaseAnonKey, session: authSession };
}

async function api(path, options = {}, extraHeaders = {}) {
  const { supabaseUrl, supabaseAnonKey, session } = await getAuth();
  if (!supabaseUrl || !supabaseAnonKey || !session) return null;
  const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${session.access_token}`,
      ...extraHeaders,
      ...(options.headers || {}),
    },
  });
  return res;
}

// Cargar reglas de respuesta automática (refresco cada 2 minutos)
async function getAutoReplies() {
  if (Date.now() - autoRepliesLoadedAt < 2 * 60 * 1000) return autoRepliesCache;
  try {
    const res = await api('auto_replies?select=keywords,response,is_active&is_active=eq.true');
    autoRepliesCache = res && res.ok ? await res.json() : [];
    autoRepliesLoadedAt = Date.now();
  } catch {
    autoRepliesCache = [];
  }
  return autoRepliesCache;
}

// Consultar si el chatbot IA está habilitado (refresco cada 2 minutos)
async function isChatbotEnabled() {
  if (chatbotEnabled !== null && Date.now() - chatbotCheckedAt < 2 * 60 * 1000) {
    return chatbotEnabled;
  }
  try {
    const res = await api('ai_chatbot_settings?select=enabled');
    const rows = res && res.ok ? await res.json() : [];
    chatbotEnabled = rows[0]?.enabled === true;
    chatbotCheckedAt = Date.now();
  } catch {
    chatbotEnabled = false;
  }
  return chatbotEnabled;
}

async function callChatbot(message) {
  const { supabaseUrl, session } = await getAuth();
  if (!supabaseUrl || !session) return null;
  try {
    const res = await fetch(`${supabaseUrl}/functions/v1/ai-chatbot`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
        apikey: session.access_token,
      },
      body: JSON.stringify({ message }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.reply || null;
  } catch {
    return null;
  }
}

// Buscar la primera regla que coincida con el texto entrante
async function matchAutoReply(text) {
  const rules = await getAutoReplies();
  const lower = text.toLowerCase();
  for (const rule of rules) {
    // keywords puede venir como lista de Postgres o como texto separado por comas
    const keywords = Array.isArray(rule.keywords)
      ? rule.keywords.map((k) => String(k).trim().toLowerCase())
      : String(rule.keywords || '')
          .split(',')
          .map((k) => k.trim().toLowerCase());
    const clean = keywords.filter(Boolean);
    if (clean.some((k) => lower.includes(k))) {
      return rule.response || null;
    }
  }
  return null;
}

// Insertar un mensaje en el historial del CRM
async function recordHistory(phone, content, direction, contactId, source, waId) {
  try {
    const body = {
      phone: normalizePhone(phone),
      direction,
      content,
      source,
    };
    if (contactId) body.contact_id = contactId;
    if (waId) body.wa_message_id = waId;
    await api('whatsapp_messages', {
      method: 'POST',
      body: JSON.stringify(body),
    }, { 'Content-Type': 'application/json', Prefer: 'return=minimal' });
  } catch (e) {
    console.error('WAPlus: error registrando mensaje', e);
  }
}

// Enviar una respuesta dentro del chat abierto
async function sendReplyNow(text) {
  const composer = document.querySelector('footer div[contenteditable="true"][data-tab="10"]');
  if (!composer) return false;
  await typeMessage(composer, text);
  await clickSend(composer);
  await new Promise((r) => setTimeout(r, 500));
  return true;
}

// Buscar el contacto por teléfono en el CRM
async function findContact(phone) {
  try {
    const waId = normalizePhone(phone);
    const res = await api(`contacts?select=id&phone=eq.${encodeURIComponent(waId)}`);
    const rows = res && res.ok ? await res.json() : [];
    return rows[0]?.id || null;
  } catch {
    return null;
  }
}

// Leer el chat visible y detectar mensajes nuevos del contacto
async function scanOpenChat() {
  const chatPanel = document.querySelector('#main');
  if (!chatPanel) return;

  // Teléfono del contacto desde el encabezado del chat
  const headerBtn = chatPanel.querySelector('header [title], header button[title]');
  const title = headerBtn?.getAttribute('title') || headerBtn?.textContent || '';
  const phoneMatch = title.replace(/[^\d+]/g, '');
  if (!phoneMatch) return;

  // Burbujas entrantes (mensajes recibidos)
  const bubbles = chatPanel.querySelectorAll(
    '.message-in .copyable-text, .message-in span[title]',
  );
  if (bubbles.length === 0) return;

  // Solo analizar el último mensaje entrante
  const last = bubbles[bubbles.length - 1];
  const wrapper = last.closest('[data-id]') || last;
  const msgId = wrapper.getAttribute('data-id') || `${Date.now()}`;
  if (seenMessageIds.has(msgId)) return;
  seenMessageIds.add(msgId);
  if (seenMessageIds.size > 500) {
    // Mantener la memoria acotada
    const it = seenMessageIds.values();
    for (let i = 0; i < 250; i++) seenMessageIds.delete(it.next().value);
  }

  const text = (last.getAttribute('title') || last.textContent || '').trim();
  if (!text) return;

  // No responder el mismo chat dos veces en esta sesión
  if (answeredChats.has(phoneMatch)) return;
  answeredChats.add(phoneMatch);

  const contactId = await findContact(phoneMatch);
  await recordHistory(phoneMatch, text, 'entrante', contactId, 'extension', msgId);

  // 1. Reglas automáticas por palabra clave
  const ruleReply = await matchAutoReply(text);
  if (ruleReply) {
    await sendReplyNow(ruleReply);
    await recordHistory(phoneMatch, ruleReply, 'saliente', contactId, 'auto_reply');
    return;
  }

  // 2. Chatbot IA (si está habilitado y no hay regla que aplique)
  const chatbot = await isChatbotEnabled();
  if (chatbot) {
    const aiReply = await callChatbot(text);
    if (aiReply) {
      await sendReplyNow(aiReply);
      await recordHistory(phoneMatch, aiReply, 'saliente', contactId, 'chatbot');
    }
  }
}

// Vigilar el panel del chat para detectar mensajes nuevos
function startInboundWatcher() {
  setInterval(() => {
    const now = Date.now();
    if (now - lastRunAt < 4000) return; // como máximo cada 4 segundos
    lastRunAt = now;
    scanOpenChat().catch(() => {});
  }, 4000);
}

startInboundWatcher();

// ---- Mensajes del service worker ----

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === 'PING') {
    sendResponse({ ok: true });
    return;
  }
  if (msg?.type === 'SEND_MESSAGE') {
    (async () => {
      try {
        const { phone, message } = msg.job;
        const composer = await openChat(phone);
        await typeMessage(composer, message);
        await clickSend(composer);
        // Esperar un poco para que WhatsApp registre el envío
        await new Promise((r) => setTimeout(r, 800));
        sendResponse({ ok: true });
      } catch (e) {
        sendResponse({ ok: false, error: e?.message || 'Error desconocido' });
      }
    })();
    return true; // respuesta asíncrona
  }
});
