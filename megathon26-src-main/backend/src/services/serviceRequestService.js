import { serviceRequestRepository } from '../repositories/serviceRequestRepository.js';

export class ServiceRequestService {
  async createRequest(data) {
    return serviceRequestRepository.create(data);
  }

  async getRequestById(id) {
    const req = await serviceRequestRepository.findById(id);
    if (!req) {
      const err = new Error(`Service request '${id}' not found`);
      err.status = 404;
      throw err;
    }
    return req;
  }

  async updateStatus(id, newStatus) {
    const req = await serviceRequestRepository.findById(id);
    if (!req) {
      const err = new Error(`Service request '${id}' not found`);
      err.status = 404;
      throw err;
    }

    try {
      return await serviceRequestRepository.updateStatus(id, newStatus);
    } catch (error) {
      const err = new Error(error.message);
      err.status = 400;
      throw err;
    }
  }
}

export const serviceRequestService = new ServiceRequestService();

