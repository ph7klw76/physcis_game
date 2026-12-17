"""Check the hand-annotated speech cue sheet and editorial clock."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "film"))
import itertools

from articulation import contacts, drive, groups, transition
from edit_list import performance, timeline


class ArticulationTests(unittest.TestCase):
    def test_visibility(self):
        for line, frames in contacts.items():
            with self.subTest(line=line):
                episode, slot = map(int, line.split("-"))
                event = next(
                    e for e in timeline[episode]["events"] if e["slot"] == slot
                )
                _, length = performance(episode, slot)
                self.assertEqual(frames, tuple(sorted(set(frames))))
                self.assertGreaterEqual(frames[0], 0)
                self.assertLess(round(frames[-1] * 30 / 25), length)
                # A release can follow the lips meeting by several exposures.
                self.assertGreater(
                    frames[0] / 25 + 0.15, (event["voice"] - event["start"]) / 30
                )
                self.assertEqual(
                    [i for a, b in groups(line) for i in range(a, b + 1)], list(frames)
                )

    def test_reopening_uses_the_following_vowel_only_on_adjacent_poses(self):
        poses = [{"exp": float(k), "yaw": k * 2} for k in range(106)]
        transition("00-1", poses)
        self.assertEqual([p["yaw"] for p in poses], list(range(0, 212, 2)))
        altered = [i for i, p in enumerate(poses) if p["exp"] != float(i)]
        self.assertEqual(altered, [48, 51])
        self.assertTrue(47 < poses[48]["exp"] < 48)
        self.assertTrue(51 < poses[51]["exp"] < 52)

    def test_no_step_into_contact(self):
        self.assertEqual(drive("00-0", 56), 1)
        for line, keys in contacts.items():
            values = [drive(line, n) for n in range(keys[-1] + 5)]
            self.assertTrue(all(0 <= x <= 1 for x in values))
            self.assertTrue(all(values[k] < 0.10 for k in keys))
            self.assertLess(
                max(abs(b - a) for a, b in itertools.pairwise(values)), 0.56
            )
            self.assertEqual(values[keys[-1] + 3], 1)


if __name__ == "__main__":
    unittest.main()
