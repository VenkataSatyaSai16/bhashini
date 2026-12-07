# 🏗️ Drishti AI — Full-Stack Architecture & API Specification

> **Megathon 2026 (IIIT Hyderabad)** | Problem Statement: *Accessible AI for All*

---

## 📐 Architecture Overview

Drishti AI is organized into a clean client-server architecture:

- **Client (`client/`):** React 18 + Vite 6 + Tailwind CSS v4. Manages voice UI, accessibility profiles, font scaling, audio synthesis (`voiceService.js`), and REST API communication (`apiClient.js`).
- **Server (`server/`):** Node.js + Express. Provides REST APIs (`/api/health`, `/api/menu`, `/api/assistant/message`, `/api/orders`, `/api/service-requests`), Zod payload validation, server-side price calculations, and idempotency protection.

---

## 🔌 API Endpoints Summary

### 1. Health
- `GET /api/health`
  - **Response (200 OK):**
    ```json
    {
      "status": "UP",
      "name": "Drishti Multilingual Accessibility API",
      "version": "1.0.0",
      "environment": "development"
    }
    ```

### 2. Menu
- `GET /api/menu`
  - **Query Params:** `category`, `vegOnly`, `jainOnly`, `nutFree`, `searchQuery`
  - **Response (200 OK):**
    ```json
    {
      "success": true,
      "count": 8,
      "data": [ ... ]
    }
    ```
- `GET /api/menu/:id`
  - **Response (200 OK / 404 Not Found)**

### 3. Assistant
- `POST /api/assistant/message`
  - **Request Body:**
    ```json
    {
      "message": "Find vegetarian dishes",
      "language": "te",
      "profile": "visual"
    }
    ```
  - **Response (200 OK):**
    ```json
    {
      "success": true,
      "data": {
        "text": "8 శాకాహార వంటకాలు ఉన్నాయి...",
        "speakableText": "8 శాకాహార వంటకాలు ఉన్నాయి...",
        "rawLLMText": "[...]",
        "actionType": "FILTER_MENU"
      }
    }
    ```

### 4. Orders
- `POST /api/orders`
  - **Request Body:**
    ```json
    {
      "items": [{ "dishId": "m1", "quantity": 2 }],
      "tableNumber": 4,
      "confirmedExplicitly": true,
      "idempotencyKey": "IDEM-172858189"
    }
    ```
  - **Response (201 Created):**
    ```json
    {
      "success": true,
      "message": "Order placed successfully",
      "data": {
        "id": "DRISHTI-ORD-9684",
        "tableNumber": 4,
        "items": [ ... ],
        "totals": {
          "subtotal": 480,
          "tax": 24,
          "grandTotal": 504,
          "itemCount": 2
        },
        "status": "CONFIRMED_PREPARING"
      }
    }
    ```
- `GET /api/orders/:id`

### 5. Service Requests
- `POST /api/service-requests`
  - **Request Body:** `{ "tableNumber": 4, "requestType": "WAITER_CALL" }`
- `GET /api/service-requests/:id`
- `PATCH /api/service-requests/:id/status`
  - **Request Body:** `{ "status": "ACKNOWLEDGED" }`

---

## 🎙️ Future Bhashini Integration Boundary

All Bhashini integrations are isolated behind server adapters:
- **Server Adapter:** [`server/src/services/bhashiniService.js`](file:///c:/Users/evenk/OneDrive/Desktop/megathon/server/src/services/bhashiniService.js)
- **Client Client:** [`client/src/services/apiClient.js`](file:///c:/Users/evenk/OneDrive/Desktop/megathon/client/src/services/apiClient.js)

Zero UI components contain direct Bhashini API calls or hardcoded API keys.

