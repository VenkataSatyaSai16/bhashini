import { serviceRequestService } from '../services/serviceRequestService.js';
import { createServiceRequestSchema, updateServiceRequestStatusSchema } from '../validators/serviceRequestValidator.js';

export const createServiceRequest = async (req, res, next) => {
  try {
    const validatedData = createServiceRequestSchema.parse(req.body);
    const serviceReq = await serviceRequestService.createRequest(validatedData);

    res.status(201).json({
      success: true,
      message: "Simulated service request submitted",
      data: serviceReq
    });
  } catch (error) {
    next(error);
  }
};

export const getServiceRequestById = async (req, res, next) => {
  try {
    const serviceReq = await serviceRequestService.getRequestById(req.params.id);
    res.json({
      success: true,
      data: serviceReq
    });
  } catch (error) {
    next(error);
  }
};

export const updateStatus = async (req, res, next) => {
  try {
    const { status } = updateServiceRequestStatusSchema.parse(req.body);
    const updated = await serviceRequestService.updateStatus(req.params.id, status);

    res.json({
      success: true,
      message: `Status updated to ${status}`,
      data: updated
    });
  } catch (error) {
    next(error);
  }
};

