const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '');

export const fetchUserPermissions = async (userId = 'guest_user') => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/security/permissions/${encodeURIComponent(userId)}`, {
      headers: { 'x-user-id': userId }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    return body.data?.permissions || { allowMemoryPersonalization: true, allowOrderExecution: true, allowDataExport: true };
  } catch (err) {
    console.warn('[SECURITY SERVICE FETCH PERMISSIONS WARN]:', err.message);
    return { allowMemoryPersonalization: true, allowOrderExecution: true, allowDataExport: true };
  }
};

export const updateUserPermissions = async (userId = 'guest_user', permissions = {}) => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/security/permissions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId
      },
      body: JSON.stringify({ userId, permissions })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    return body.data?.permissions;
  } catch (err) {
    console.warn('[SECURITY SERVICE UPDATE PERMISSIONS WARN]:', err.message);
    return permissions;
  }
};

export const fetchAuditLogs = async (userId = 'guest_user', limit = 20) => {
  try {
    const res = await fetch(`${API_BASE_URL}/api/security/audit-logs/${encodeURIComponent(userId)}?limit=${limit}`, {
      headers: { 'x-user-id': userId }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    return body.data?.auditLogs || [];
  } catch (err) {
    console.warn('[SECURITY SERVICE FETCH AUDIT LOGS WARN]:', err.message);
    return [];
  }
};

