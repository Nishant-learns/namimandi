const HISTORY_KEY = 'namimandi_batch_history_v1';
const QUEUE_KEY = 'namimandi_offline_queue_v1';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues safely
  }
}

export function loadBatchHistory() {
  return readJson(HISTORY_KEY, []);
}

export function saveBatchToHistory(entry) {
  const existing = loadBatchHistory();
  const next = [{ ...entry, id: `${Date.now()}`, savedAt: new Date().toISOString() }, ...existing].slice(0, 12);
  writeJson(HISTORY_KEY, next);
  return next;
}

export function clearBatchHistory() {
  writeJson(HISTORY_KEY, []);
  return [];
}

export function loadOfflineQueue() {
  return readJson(QUEUE_KEY, []);
}

export function enqueueOfflineOffer(item) {
  const existing = loadOfflineQueue();
  const next = [{ ...item, id: `${Date.now()}`, queuedAt: new Date().toISOString() }, ...existing].slice(0, 8);
  writeJson(QUEUE_KEY, next);
  return next;
}

export function removeQueuedOffer(id) {
  const next = loadOfflineQueue().filter((item) => item.id !== id);
  writeJson(QUEUE_KEY, next);
  return next;
}
