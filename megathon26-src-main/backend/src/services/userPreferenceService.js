import { userPreferenceRepository } from '../repositories/userPreferenceRepository.js';

export class UserPreferenceService {
  constructor(repository = userPreferenceRepository) {
    this.repo = repository;
  }

  async getPreferences(userId) {
    return this.repo.getPreferences(userId);
  }

  async updatePreferences(userId, { consentGiven, preferences }) {
    return this.repo.updatePreferences(userId, { consentGiven, preferences });
  }

  async clearPreferences(userId) {
    return this.repo.clearPreferences(userId);
  }

  async deletePreferences(userId) {
    return this.repo.deletePreferences(userId);
  }
}

export const userPreferenceService = new UserPreferenceService();

