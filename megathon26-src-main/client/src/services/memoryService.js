const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

export const fetchUserMemories = async (userId = 'guest_user', domain = 'all') => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/memories/${encodeURIComponent(userId)}?domain=${domain}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    return body.data || { memories: [], personalizationEnabled: true };
  } catch (err) {
    console.warn('[MEMORY SERVICE FETCH WARN]:', err.message);
    return { memories: [], personalizationEnabled: true };
  }
};

export const saveUserMemory = async ({ userId = 'guest_user', domain = 'general', key, value, source = 'EXPLICIT_USER', provenance = '' }) => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/memories`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, domain, key, value, source, provenance })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    return body.data;
  } catch (err) {
    console.warn('[MEMORY SERVICE SAVE WARN]:', err.message);
    return null;
  }
};

export const confirmUserMemory = async (id, userId = 'guest_user', confirm = true) => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/memories/${encodeURIComponent(id)}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, confirm })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    return body.data;
  } catch (err) {
    console.warn('[MEMORY SERVICE CONFIRM WARN]:', err.message);
    return null;
  }
};

export const deleteUserMemory = async (id, userId = 'guest_user') => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/memories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    return body.success;
  } catch (err) {
    console.warn('[MEMORY SERVICE DELETE WARN]:', err.message);
    return false;
  }
};

export const clearAllUserMemories = async (userId = 'guest_user', domain = 'all') => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/memories/user/${encodeURIComponent(userId)}?domain=${domain}`, {
      method: 'DELETE'
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    return body.success;
  } catch (err) {
    console.warn('[MEMORY SERVICE CLEAR WARN]:', err.message);
    return false;
  }
};

export const togglePersonalizationStatus = async (userId = 'guest_user', enabled) => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/memories/personalization`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, enabled })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    return body.personalizationEnabled;
  } catch (err) {
    console.warn('[MEMORY SERVICE TOGGLE WARN]:', err.message);
    return enabled;
  }
};

