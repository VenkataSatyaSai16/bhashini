import { apiClient } from './apiClient';
import { menuData } from '../data/menuData';

class MenuService {
  async getDishes(filters = {}) {
    try {
      const res = await apiClient.getMenu(filters);
      if (res.success && Array.isArray(res.data)) {
        return res.data;
      }
    } catch (err) {
      console.warn('[MenuService] Backend API offline. Using fallback dataset:', err.message);
    }

    // Client fallback
    const { category = 'all', vegOnly = false, jainOnly = false, nutFree = false, searchQuery = '' } = filters;
    return menuData.filter(item => {
      if (category !== 'all' && item.category !== category) return false;
      if (vegOnly && !item.isVeg) return false;
      if (jainOnly && !item.isJain) return false;
      if (nutFree && !item.isNutFree) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const enMatch = item.name.en.toLowerCase().includes(q) || item.description.en.toLowerCase().includes(q);
        const teMatch = item.name.te.toLowerCase().includes(q) || item.description.te.toLowerCase().includes(q);
        const hiMatch = item.name.hi.toLowerCase().includes(q) || item.description.hi.toLowerCase().includes(q);
        return enMatch || teMatch || hiMatch;
      }
      return true;
    });
  }

  async getDishById(id) {
    try {
      const res = await apiClient.getDishById(id);
      if (res.success && res.data) {
        return res.data;
      }
    } catch (err) {
      console.warn('[MenuService] Backend API offline. Using fallback:', err.message);
    }
    return menuData.find(item => item.id === id) || null;
  }
}

export const menuService = new MenuService();
