import { config } from '../config/env.js';

export class GroqService {
  constructor() {
    this.apiKey = config.groq?.apiKey || process.env.GROQ_API_KEY || process.env.groq_api_key || '';
    this.modelName = config.groq?.model || 'llama-3.3-70b-versatile';
    this.apiUrl = 'https://api.groq.com/openai/v1/chat/completions';
  }

  isConfigured() {
    const key = this.getApiKey();
    return Boolean(key && key.startsWith('gsk_') && key.length > 20 && !key.toLowerCase().includes('placeholder') && !key.toLowerCase().includes('your_groq_api_key'));
  }

  getApiKey() {
    return (this.apiKey || config.groq?.apiKey || process.env.GROQ_API_KEY || process.env.groq_api_key || '').trim();
  }

  async generateChatCompletion({ systemInstruction = '', userQuery = '', messages = [], jsonMode = false }) {
    if (!this.isConfigured()) return null;

    const apiKey = this.getApiKey();
    try {
      console.log(`[GROQ AI] Executing query on model '${this.modelName}'...`);
      const payloadMessages = [];

      if (systemInstruction) {
        payloadMessages.push({ role: 'system', content: systemInstruction });
      }

      if (messages && messages.length > 0) {
        for (const msg of messages) {
          payloadMessages.push({
            role: msg.role === 'assistant' ? 'assistant' : 'user',
            content: msg.text || msg.content || String(msg)
          });
        }
      }

      if (userQuery) {
        payloadMessages.push({ role: 'user', content: userQuery });
      }

      const bodyData = {
        model: this.modelName,
        messages: payloadMessages,
        temperature: 0.2
      };

      if (jsonMode) {
        bodyData.response_format = { type: 'json_object' };
      }

      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(bodyData)
      });

      if (!response.ok) {
        const errText = await response.text();
        console.warn(`[GROQ API WARN] (${response.status}):`, errText);
        if (this.modelName !== 'llama3-8b-8192') {
          return this.retryWithFallbackModel(bodyData);
        }
        return null;
      }

      const resData = await response.json();
      const content = resData?.choices?.[0]?.message?.content || '';
      return content.trim();

    } catch (err) {
      console.error(`[GROQ API EXCEPTION]:`, err.message);
      return null;
    }
  }

  async retryWithFallbackModel(bodyData) {
    const apiKey = this.getApiKey();
    try {
      bodyData.model = 'llama3-8b-8192';
      console.log(`[GROQ AI RETRY] Retrying request with model 'llama3-8b-8192'...`);
      const response = await fetch(this.apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(bodyData)
      });

      if (!response.ok) return null;
      const resData = await response.json();
      return resData?.choices?.[0]?.message?.content?.trim() || null;
    } catch (e) {
      return null;
    }
  }
}

export const groqService = new GroqService();

