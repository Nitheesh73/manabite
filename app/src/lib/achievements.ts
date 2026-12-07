export interface AchievementStats {
  restaurantsVisited: number; restaurantsDiscovered: number; dishesReviewed: number; statesExplored: string[]; citiesExplored: number;
}
export interface Achievement { id: string; emoji: string; title: string; hint: string; progress: number; goal: number; earned: boolean }

const def = (id: string, emoji: string, title: string, hint: string, progress: number, goal: number): Achievement =>
  ({ id, emoji, title, hint, progress: Math.min(progress, goal), goal, earned: progress >= goal });

/** Earned and in-progress badges, all derived from real counts (nothing stored, nothing to cheat). */
export function achievements(s: AchievementStats): Achievement[] {
  return [
    def('first_bite', '🍽️', 'First Bite', 'Visit your first restaurant', s.restaurantsVisited, 1),
    def('regular', '🔁', 'Regular', 'Visit 10 different restaurants', s.restaurantsVisited, 10),
    def('foodie', '🧭', 'Food Explorer', 'Visit 25 different restaurants', s.restaurantsVisited, 25),
    def('scout', '📍', 'Scout', 'Save 5 places for the group', s.restaurantsDiscovered, 5),
    def('critic', '⭐', 'Dish Critic', 'Rate 10 dishes', s.dishesReviewed, 10),
    def('connoisseur', '🍛', 'Connoisseur', 'Rate 50 dishes', s.dishesReviewed, 50),
    def('road_trip', '🛣️', 'Road Trip', 'Eat in 3 different cities', s.citiesExplored, 3),
    def('coast_to_coast', '🇺🇸', 'Coast to Coast', 'Eat in 5 states', s.statesExplored.length, 5),
  ];
}
