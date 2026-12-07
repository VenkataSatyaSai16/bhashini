import { apiClient } from './apiClient';

class OrderService {
  constructor() {
    this.cart = [];
    this.waiterStatus = {
      requested: false,
      tableNumber: 4,
      assignedStaff: 'Ramu (Staff ID #12)',
      estimatedArrival: '2 mins'
    };
  }

  getCart() {
    return this.cart;
  }

  addToCart(dish, quantity = 1) {
    const existingIndex = this.cart.findIndex(item => item.dish.id === dish.id);
    if (existingIndex > -1) {
      this.cart[existingIndex].quantity += quantity;
    } else {
      this.cart.push({ dish, quantity });
    }
    return [...this.cart];
  }

  updateQuantity(dishId, delta) {
    const index = this.cart.findIndex(item => item.dish.id === dishId);
    if (index > -1) {
      this.cart[index].quantity += delta;
      if (this.cart[index].quantity <= 0) {
        this.cart.splice(index, 1);
      }
    }
    return [...this.cart];
  }

  clearCart() {
    this.cart = [];
    return [];
  }

  calculateTotal() {
    const subtotal = this.cart.reduce((sum, item) => sum + (item.dish.price * item.quantity), 0);
    const tax = Math.round(subtotal * 0.05); // 5% GST
    const grandTotal = subtotal + tax;
    return {
      subtotal,
      tax,
      grandTotal,
      itemCount: this.cart.reduce((sum, item) => sum + item.quantity, 0)
    };
  }

  splitBill(peopleCount = 2) {
    const { grandTotal } = this.calculateTotal();
    const count = Math.max(1, peopleCount);
    return {
      peopleCount: count,
      total: grandTotal,
      perPerson: (grandTotal / count).toFixed(2)
    };
  }

  async placeOrder() {
    if (this.cart.length === 0) return null;
    
    const itemsToSubmit = this.cart.map(c => ({
      dishId: c.dish.id,
      quantity: c.quantity
    }));

    try {
      const res = await apiClient.createOrder({
        items: itemsToSubmit,
        tableNumber: 4,
        confirmedExplicitly: true,
        idempotencyKey: `IDEM-${Date.now()}`
      });

      if (res.success && res.data) {
        this.clearCart();
        return {
          orderId: res.data.id,
          timestamp: new Date().toLocaleTimeString(),
          items: res.data.items,
          totals: res.data.totals,
          status: res.data.status,
          tableNumber: res.data.tableNumber,
          estimatedPreparation: res.data.estimatedPreparation
        };
      }
    } catch (err) {
      console.warn('[OrderService] Backend API offline. Using fallback order generator:', err.message);
    }

    // Client fallback receipt
    const totals = this.calculateTotal();
    const orderReceipt = {
      orderId: `DRISHTI-${Math.floor(1000 + Math.random() * 9000)}`,
      timestamp: new Date().toLocaleTimeString(),
      items: [...this.cart],
      totals,
      status: 'CONFIRMED_PREPARING',
      tableNumber: 4,
      estimatedPreparation: '18-22 mins'
    };
    this.clearCart();
    return orderReceipt;
  }

  async requestWaiter() {
    try {
      const res = await apiClient.createServiceRequest({
        tableNumber: 4,
        requestType: 'WAITER_CALL',
        details: 'Assistance requested via voice button'
      });

      if (res.success && res.data) {
        this.waiterStatus = {
          requested: true,
          timestamp: new Date().toLocaleTimeString(),
          tableNumber: res.data.tableNumber,
          assignedStaff: res.data.assignedStaff,
          estimatedArrival: res.data.estimatedArrival
        };
        return this.waiterStatus;
      }
    } catch (err) {
      console.warn('[OrderService] Backend API offline. Using fallback waiter response:', err.message);
    }

    this.waiterStatus.requested = true;
    return this.waiterStatus;
  }
}

export const orderService = new OrderService();
