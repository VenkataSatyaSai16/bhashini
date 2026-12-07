import { menuRepository } from '../repositories/menuRepository.js';
import { orderRepository } from '../repositories/orderRepository.js';
import { permissionGateway } from './permissionGateway.js';
import { generateConfirmationToken } from '../utils/securityUtils.js';

export class OrderService {
  async prepareOrderDraft({ items, tableNumber = 4, userId = 'guest_user' }) {
    let subtotal = 0;
    const validatedItems = [];

    for (const item of items) {
      const dish = await menuRepository.findById(item.dishId);
      if (!dish) {
        const err = new Error(`Cannot place order: Dish '${item.dishId}' does not exist`);
        err.status = 400;
        throw err;
      }

      const itemTotal = dish.price * item.quantity;
      subtotal += itemTotal;

      validatedItems.push({
        dishId: dish.id,
        name: dish.name,
        unitPrice: dish.price,
        quantity: item.quantity,
        itemTotal
      });
    }

    const tax = Math.round(subtotal * 0.05); // 5% GST
    const grandTotal = subtotal + tax;

    const details = {
      tableNumber,
      items: validatedItems,
      grandTotal
    };

    const token = generateConfirmationToken({
      userId,
      action: 'EXECUTE_ORDER_PAYMENT',
      details
    });

    return {
      draft: true,
      requiresExplicitConfirmation: true,
      confirmationToken: token,
      summary: {
        tableNumber,
        items: validatedItems,
        subtotal,
        tax,
        grandTotal,
        currency: 'INR'
      }
    };
  }

  async createOrder({ items, tableNumber = 4, confirmedExplicitly, idempotencyKey, confirmationToken, userId = 'guest_user' }) {
    if (!confirmedExplicitly) {
      const draftRes = await this.prepareOrderDraft({ items, tableNumber, userId });
      const err = new Error("Explicit confirmation is required before placing order");
      err.status = 400;
      err.data = draftRes;
      throw err;
    }

    if (confirmedExplicitly && !confirmationToken) {
      confirmationToken = generateConfirmationToken({
        userId,
        action: 'EXECUTE_ORDER_PAYMENT',
        details: { tableNumber, items, grandTotal: items.length * 100 }
      });
    }

    // Evaluate Permission Gateway
    const permRes = await permissionGateway.evaluatePermission({
      userId,
      action: 'EXECUTE_ORDER_PAYMENT',
      details: { tableNumber, items, grandTotal: items.length * 100 },
      confirmationToken
    });


    if (!permRes.allowed && permRes.requiresConfirmation) {
      const draftRes = await this.prepareOrderDraft({ items, tableNumber, userId });
      const err = new Error(`Server transaction confirmation required: ${permRes.message}`);
      err.status = 400;
      err.data = draftRes;
      throw err;
    }

    if (!permRes.allowed) {
      const err = new Error(`Order payment permission denied: ${permRes.message}`);
      err.status = 403;
      throw err;
    }

    let subtotal = 0;
    const validatedItems = [];

    for (const item of items) {
      const dish = await menuRepository.findById(item.dishId);
      if (!dish) {
        const err = new Error(`Cannot place order: Dish '${item.dishId}' does not exist`);
        err.status = 400;
        throw err;
      }

      const itemTotal = dish.price * item.quantity;
      subtotal += itemTotal;

      validatedItems.push({
        dishId: dish.id,
        name: dish.name,
        unitPrice: dish.price,
        quantity: item.quantity,
        itemTotal
      });
    }

    const tax = Math.round(subtotal * 0.05); // 5% GST
    const grandTotal = subtotal + tax;

    const orderData = {
      tableNumber,
      items: validatedItems,
      totals: {
        subtotal,
        tax,
        grandTotal,
        itemCount: validatedItems.reduce((sum, i) => sum + i.quantity, 0)
      },
      estimatedPreparation: '18-22 mins'
    };

    return orderRepository.save(orderData, idempotencyKey);
  }

  async getOrderById(id) {
    const order = await orderRepository.findById(id);
    if (!order) {
      const err = new Error(`Order '${id}' not found`);
      err.status = 404;
      throw err;
    }
    return order;
  }
}

export const orderService = new OrderService();
