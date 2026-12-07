import { orderService } from '../services/orderService.js';
import { createOrderSchema } from '../validators/orderValidator.js';

export const createOrder = async (req, res, next) => {
  try {
    const validatedData = createOrderSchema.parse(req.body);
    const order = await orderService.createOrder(validatedData);

    res.status(201).json({
      success: true,
      message: "Order placed successfully",
      data: order
    });
  } catch (error) {
    next(error);
  }
};

export const getOrderById = async (req, res, next) => {
  try {
    const order = await orderService.getOrderById(req.params.id);
    res.json({
      success: true,
      data: order
    });
  } catch (error) {
    next(error);
  }
};

