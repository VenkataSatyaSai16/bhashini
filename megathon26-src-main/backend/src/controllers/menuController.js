import { menuService } from '../services/menuService.js';

export const getDishes = async (req, res, next) => {
  try {
    const { category, vegOnly, jainOnly, nutFree, searchQuery } = req.query;
    const dishes = await menuService.getDishes({
      category,
      vegOnly: vegOnly === 'true',
      jainOnly: jainOnly === 'true',
      nutFree: nutFree === 'true',
      searchQuery
    });

    res.json({
      success: true,
      count: dishes.length,
      data: dishes
    });
  } catch (error) {
    next(error);
  }
};

export const getDishById = async (req, res, next) => {
  try {
    const dish = await menuService.getDishById(req.params.id);
    res.json({
      success: true,
      data: dish
    });
  } catch (error) {
    next(error);
  }
};

