"""Edit-clock regression tests. Run with python -m unittest discover -s tests."""

import unittest
from film.exposure import resample


class Timing(unittest.TestCase):
    def sample(self, times, omit=(), count=126):
        def prepare(x):
            self.assertNotIn(x, omit)
            return x

        def interpolate(a, b, *, timestep):
            self.assertLess(0, timestep)
            self.assertLess(timestep, 1)
            return (1 - timestep) * a + timestep * b

        return list(resample(range(count), times, prepare, interpolate, omit))

    def test_preserves_the_edit_clock(self):
        for skip in ((), [53], [3, 7, 11, 13, 17, 21, 23, 27], [9, 10, 11]):
            for rate in (0.3125, 1, 1.3, 25 / 30, 24 / 30):
                with self.subTest(discard=skip, rate=rate):
                    times = [n * rate for n in range(int(124 / rate))]
                    actual = self.sample(times, skip)
                    self.assertEqual(len(times), len(actual))
                    for need, out in zip(times, actual):
                        self.assertAlmostEqual(out, need, places=11)

    def test_repaired_flash_does_not_reach_the_model(self):
        pairs = []

        def blend(a, b, timestep):
            pairs.append((a, b, timestep))

        list(resample(range(55), [52, 52.25, 53, 53.5, 54], int, blend, [53]))
        self.assertEqual(pairs, [(52, 54, 0.125), (52, 54, 0.5), (52, 54, 0.75)])

    def test_a_cut_cannot_use_the_next_shot_or_freeze_the_last_picture(self):
        self.assertEqual(self.sample([0, 1, 1.25, 2], count=3), [0, 1, 1.25, 2])
        for targets, discard in (
            ([0.3], [0]),
            ([1, 2], [2]),
            ([1, 0], ()),
            ([2.01], ()),
        ):
            with self.assertRaises(ValueError):
                self.sample(targets, discard, count=3)
