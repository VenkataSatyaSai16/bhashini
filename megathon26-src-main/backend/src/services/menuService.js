import { menuRepository } from '../repositories/menuRepository.js';

export class MenuService {
  async getDishes(filters) {
    return menuRepository.findAll(filters);
  }

  async getDishById(id) {
    const dish = await menuRepository.findById(id);
    if (!dish) {
      const err = new Error(`Dish with ID '${id}' not found`);
      err.status = 404;
      throw err;
    }
    return dish;
  }
}

export const menuService = new MenuService();

