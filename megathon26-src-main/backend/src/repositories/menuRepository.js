import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const menuSeedData = require('../data/menuSeed.json');

/**
 * Menu Repository Interface (MongoDB Ready)
 * Swap this class with MongoMenuRepository when connecting MongoDB later.
 */
export class IMenuRepository {
  async findAll(filters) { throw new Error("Method 'findAll' must be implemented"); }
  async findById(id) { throw new Error("Method 'findById' must be implemented"); }
}

export class InMemoryMenuRepository extends IMenuRepository {
  constructor(seedData = menuSeedData) {
    super();
    this.dishes = seedData;
  }

  async findAll({ category, vegOnly, jainOnly, nutFree, searchQuery }) {
    return this.dishes.filter(item => {
      if (category && category !== 'all' && item.category !== category) return false;
      if (vegOnly && !item.isVeg) return false;
      if (jainOnly && !item.isJain) return false;
      if (nutFree && !item.isNutFree) return false;

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const enMatch = item.name.en.toLowerCase().includes(q) || item.description.en.toLowerCase().includes(q);
        const teMatch = item.name.te.toLowerCase().includes(q) || item.description.te.toLowerCase().includes(q);
        const hiMatch = item.name.hi.toLowerCase().includes(q) || item.description.hi.toLowerCase().includes(q);
        const ingMatch = item.ingredients.some(ing => ing.toLowerCase().includes(q));
        return enMatch || teMatch || hiMatch || ingMatch;
      }

      return true;
    });
  }

  async findById(id) {
    return this.dishes.find(item => item.id === id) || null;
  }
}

export const menuRepository = new InMemoryMenuRepository();
