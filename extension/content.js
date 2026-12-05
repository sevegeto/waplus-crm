// WAPlus CRM - Conector de envío (content script)
// Corre dentro de web.whatsapp.com. Abre la conversación por número,
// escribe el mensaje y hace clic en enviar, igual que lo haría una persona.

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

async function openChat(phone) {
  const waId = normalizePhone(phone);
  // WhatsApp Web acepta navegación interna al chat sin recargar la página
  location.hash = '';
  window.location.href = `https://web.whatsapp.com/send?phone=${waId}`;
  // Esperar a que aparezca la caja de mensajes (spoofable si hay error de número)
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
  // Escribir como usuario: evento InputEvent para que React/WhatsApp lo capte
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
