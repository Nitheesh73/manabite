export const COMMON_DISHES = [
  'Chicken Dum Biryani', 'Gongura Chicken Biryani', 'Mutton Biryani', 'Veg Biryani', 'Paneer Butter Masala', 'Butter Chicken', 'Chicken 65',
  'Apollo Fish', 'Andhra Chicken Fry', 'Gongura Mutton', 'Pesarattu', 'Masala Dosa', 'Plain Dosa', 'Ghee Karam Dosa', 'Idli', 'Medu Vada',
  'Upma', 'Pongal', 'Uttapam', 'Chole Bhature', 'Puri Bhaji', 'Garlic Naan', 'Butter Naan', 'Tandoori Chicken', 'Chicken Tikka', 'Dal Tadka',
  'Palak Paneer', 'Gobi Manchurian', 'Chilli Chicken', 'Veg Fried Rice', 'Egg Fried Rice', 'Pulihora', 'Curd Rice', 'Gulab Jamun', 'Rasmalai',
  'Double Ka Meetha', 'Qubani Ka Meetha', 'Mirchi Bajji', 'Samosa', 'Pani Puri', 'Pav Bhaji', 'Haleem', 'Filter Coffee', 'Masala Chai', 'Mango Lassi',
  'Thali', 'Andhra Meals', 'Tiffin Combo', 'Kheer', 'Jalebi',
];

export function suggestDishes(query: string, limit = 5): string[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  return COMMON_DISHES.filter((d) => d.toLowerCase().includes(q) && d.toLowerCase() !== q).slice(0, limit);
}
