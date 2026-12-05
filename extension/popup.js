const ids = ['supabaseUrl', 'supabaseAnonKey', 'minDelaySec', 'jitterSec'];

async function render() {
  const stored = await chrome.storage.local.get(ids);
  for (const id of ids) {
    document.getElementById(id).value = stored[id] ?? '';
  }
  document.getElementById('minDelaySec').value = stored.minDelaySec ?? 25;
  document.getElementById('jitterSec').value = stored.jitterSec ?? 15;
  const dot = document.getElementById('status-dot');
  dot.classList.toggle('off', !stored.supabaseUrl || !stored.supabaseAnonKey);
}

document.getElementById('save').addEventListener('click', async () => {
  await chrome.storage.local.set({
    supabaseUrl: document.getElementById('supabaseUrl').value.trim().replace(/\/$/, ''),
    supabaseAnonKey: document.getElementById('supabaseAnonKey').value.trim(),
    minDelaySec: Number(document.getElementById('minDelaySec').value) || 25,
    jitterSec: Number(document.getElementById('jitterSec').value) || 0,
  });
  document.getElementById('saved').style.display = 'block';
  setTimeout(() => (document.getElementById('saved').style.display = 'none'), 1500);
  render();
});

render();
