import { fitCamera } from '../geo';

test('fits points', () => {
  expect(fitCamera([])).toBeNull();
  const one = fitCamera([{ latitude: 32.9, longitude: -96.9 }])!;
  expect(one).toMatchObject({ latitude: 32.9, longitude: -96.9, zoom: 15 });
  const metro = fitCamera([{ latitude: 32.7, longitude: -97.1 }, { latitude: 33.2, longitude: -96.6 }])!;
  expect(metro.latitude).toBeCloseTo(32.95);
  expect(metro.zoom).toBeLessThan(11);
  expect(metro.zoom).toBeGreaterThanOrEqual(8);
  expect(fitCamera([{ latitude: 10, longitude: -150 }, { latitude: 60, longitude: 20 }])!.zoom).toBe(3);
});
