const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api').replace(/\/$/, '');

class ApiClient {
  async request(endpoint, options = {}) {
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, config);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || `API Error: ${response.status}`);
      }

      return data;
    } catch (error) {
      console.warn(`[API Client Error] ${endpoint}:`, error.message);
      throw error;
    }
  }

  // Health
  async getHealth() {
    return this.request('/health');
  }

  // Menu
  async getMenu(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/menu${query ? `?${query}` : ''}`);
  }

  async getDishById(id) {
    return this.request(`/menu/${id}`);
  }

  // Assistant
  async sendAssistantMessage({ message, language, profile, context }) {
    return this.request('/assistant/message', {
      method: 'POST',
      body: JSON.stringify({ message, language, profile, context }),
    });
  }

  // Document OCR & Grounded AI
  async uploadOCR(file, language = 'en') {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('language', language);

    const response = await fetch(`${API_BASE}/document/ocr`, {
      method: 'POST',
      body: formData,
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || `OCR Upload Error: ${response.status}`);
    }
    return data;
  }

  async askDocumentQuestion({ question, documentText, language, profile }) {
    return this.request('/document/ask', {
      method: 'POST',
      body: JSON.stringify({ question, documentText, language, profile }),
    });
  }

  async parseVoiceIntent({ commandText, language }) {
    return this.request('/assistant/intent', {
      method: 'POST',
      body: JSON.stringify({ commandText, language }),
    });
  }

  async onboardUser({ transcript, language, currentRole, userId, isExplicitLanguageSelection }) {
    return this.request('/assistant/onboard', {
      method: 'POST',
      body: JSON.stringify({ transcript, language, currentRole, userId, isExplicitLanguageSelection }),
    });
  }

  // Goal-Oriented AI Agent Endpoints
  async startAgentGoal({ goal, userId, documentId }) {
    return this.request('/agent/goal', {
      method: 'POST',
      body: JSON.stringify({ goal, userId, documentId }),
    });
  }

  async getAgentRun(runId) {
    return this.request(`/agent/runs/${runId}`);
  }

  async retryAgentRun(runId) {
    return this.request(`/agent/runs/${runId}/retry`, {
      method: 'POST',
    });
  }

  // AnuvaadHub / Bhashini API Models (TTS, NMT, ASR, OCR)
  async testBhashiniTTS({ text, gender = 'female' }) {
    return this.request('/bhashini/test-tts', {
      method: 'POST',
      body: JSON.stringify({ text, gender }),
    });
  }

  async testBhashiniNMT({ inputText }) {
    return this.request('/bhashini/test-nmt', {
      method: 'POST',
      body: JSON.stringify({ inputText }),
    });
  }

  // Orders
  async createOrder({ items, tableNumber = 4, confirmedExplicitly = true, idempotencyKey }) {
    return this.request('/orders', {
      method: 'POST',
      body: JSON.stringify({ items, tableNumber, confirmedExplicitly, idempotencyKey }),
    });
  }

  async getOrderById(id) {
    return this.request(`/orders/${id}`);
  }

  // Service Requests
  async createServiceRequest({ tableNumber = 4, requestType = 'WAITER_CALL', details }) {
    return this.request('/service-requests', {
      method: 'POST',
      body: JSON.stringify({ tableNumber, requestType, details }),
    });
  }

  async getServiceRequestById(id) {
    return this.request(`/service-requests/${id}`);
  }

  async updateServiceRequestStatus(id, status) {
    return this.request(`/service-requests/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }
}

export const apiClient = new ApiClient();
