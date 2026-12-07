import { achievements } from '../achievements';

test('earned and capped progress', () => {
  const a = achievements({ restaurantsVisited: 12, restaurantsDiscovered: 2, dishesReviewed: 0, statesExplored: ['TX', 'OK'], citiesExplored: 3 });
  const by = Object.fromEntries(a.map((x) => [x.id, x]));
  expect(by.first_bite!.earned).toBe(true);
  expect(by.regular).toMatchObject({ earned: true, progress: 10 });
  expect(by.foodie).toMatchObject({ earned: false, progress: 12, goal: 25 });
  expect(by.scout!.earned).toBe(false);
  expect(by.road_trip!.earned).toBe(true);
  expect(by.coast_to_coast!.progress).toBe(2);
  expect(achievements({ restaurantsVisited: 0, restaurantsDiscovered: 0, dishesReviewed: 0, statesExplored: [], citiesExplored: 0 }).every((x) => !x.earned)).toBe(true);
});
