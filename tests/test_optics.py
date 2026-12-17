"""Regression tests for the optional editing environment. No GPU required."""

import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

import av
import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "film"))
from camera_color import pixels
from check_cues import engines, lamps, ring
from indicators import Indicators, Monitors
from motion_review import measure
from showers import Shower
from texture import LIDS, OUTER, camera_transform, speech_matte, take_matte


class OpticalChecks(unittest.TestCase):
    def test_count_exhaust_without_prescribing_scout_positions(self):
        image = np.zeros((540, 960, 3), "uint8")
        # The aurora, limb of the planet and a star are not engines.
        cv2.line(image, (0, 185), (959, 22), (154, 206, 8), 36)
        cv2.circle(image, (450, 122), 1, (255, 120, 10), -1)
        cv2.rectangle(image, (0, 410), (959, 539), (221, 141, 36), -1)
        for n, x in enumerate([690, 310, 570]):
            with self.subTest(number=n):
                self.assertEqual(len(engines(image)), n)
                cv2.circle(image, (x, 290), 7, (228, 162, 48), -1)
        np.testing.assert_allclose(
            engines(image), [[310, 290], [570, 290], [690, 290]], atol=0.5
        )

    def test_field_contains_one_unbroken_trace(self):
        image = np.zeros((540, 960, 3), "uint8")
        green = (23, 152, 99)
        center = (670, 236)
        self.assertFalse(ring(image))
        cv2.circle(image, center, 76, green, 2, cv2.LINE_AA)
        # Text in the left-hand panel must not interfere with the reading.
        cv2.line(image, (25, 160), (333, 160), green, 8)
        self.assertTrue(ring(image))
        second = image.copy()
        cv2.circle(second, center, 43, green, 2)
        self.assertFalse(ring(second))
        ray = image.copy()
        cv2.line(ray, center, (891, 110), green, 2)
        self.assertFalse(ring(ray))
        cv2.rectangle(image, (650, 103), (697, 203), 0, -1)
        self.assertFalse(ring(image))

    def test_closeup_matte_contains_both_corners_through_turn(self):
        y, x = np.mgrid[:512, :512]
        base = (np.hypot((x - 255) / 80, (y - 332) / 65) < 1).astype("float32")
        transform = np.float32([[1.2, 0, 246], [0, 1.2, -60]])
        poses = [np.float32([[197, 327], [253, 316], [299, 330], [254, 346]])]

        def encode(positions):
            return [cv2.transform(p[:, None], transform) for p in positions]

        np.testing.assert_array_equal(
            speech_matte(base, encode(poses), transform), base
        )
        poses.append(poses[0] + (59, 40))
        matte = speech_matte(base, encode(poses), transform)
        self.assertEqual(matte.dtype, np.float32)
        self.assertEqual(matte[370, 358], 1)
        self.assertTrue(0 < matte[371, 381] < 1)
        self.assertEqual(matte[:250, :].max(), 0)
        self.assertEqual(matte[446:, :].max(), 0)
        np.testing.assert_array_equal(
            matte, speech_matte(base, encode(poses[::-1]), transform)
        )
        with self.assertRaises(ValueError):
            speech_matte(base, encode([poses[0] + (191, 0)]), transform)

    def test_downward_glance_keeps_the_eyes_out_of_the_matte(self):
        matrix = camera_transform(1088, 608)
        phases = np.linspace(0, 2 * np.pi, len(OUTER), endpoint=False)
        mouth = np.stack((540 + 51 * np.cos(phases), 327 + 20 * np.sin(phases)), axis=1)
        poses = np.zeros((3, 478, 2), dtype="float32")
        for n in range(3):
            poses[n, OUTER] = mouth + [40 * n, 25 * n]
            poses[n, LIDS] = [505 + 30 * n, 214 + 25 * n]
        alpha = cv2.warpAffine(take_matte(poses, matrix), matrix[:2], (1088, 608))
        self.assertEqual(alpha[:266].max(), 0)
        for pose in poses:
            x, y = np.rint(pose[OUTER]).astype("int32").T
            self.assertGreater(alpha[y, x].min(), 0.995)
        poses[-1, LIDS, 1] = 305
        with self.assertRaises(ValueError):
            take_matte(poses, matrix)

    def test_red_from_tagged_and_untagged_yuv(self):
        # Limited-range red in BT.709 and in BT.601 with unknown primaries.
        for matrix, y, u in [(1, 63, 102), (2, 81, 90)]:
            sample = np.empty((48, 32), "uint8")
            sample[:32], sample[32:40], sample[40:] = y, u, 240
            src = av.VideoFrame.from_ndarray(sample, format="yuv420p")
            src.colorspace = matrix
            np.testing.assert_allclose(pixels(src)[16, 16], [0, 0, 255, 255], atol=3)

    def test_arrival_array_is_counted_from_light(self):
        # All forty domes are visible, including at low exposure.
        path = Path(__file__).resolve().parents[1] / "film/cast/headcount.png"
        original = cv2.imread(str(path))
        for gain in (1.0, 0.5, 0.38):
            img = (gain * original).astype("uint8")
            points = lamps(img)
            self.assertEqual(len(points), 40)
            # Moving the whole panel is legitimate, losing or adding a
            # light must change the count. Test both on the same image.
            shifted = np.roll(img, (21, -43), axis=(0, 1))
            self.assertEqual(len(lamps(shifted)), 40)
            x, y = points[0]
            h, w = img.shape[:2]
            x, y = round(x * w / 960), round(y * h / 540)
            altered = img.copy()
            altered[200:280, 220:300] = img[y - 40 : y + 40, x - 40 : x + 40]
            self.assertEqual(len(lamps(altered)), 41)
            img[y - 40 : y + 40, x - 40 : x + 40] = 10
            self.assertEqual(len(lamps(img)), 39)

    def test_color_change_without_brightness_change(self):
        base = np.full((126, 224, 3), [85, 128, 128], np.uint8)
        pop = base.copy()
        pop[45:56, 100:109, 1:] = [188, 48]
        impulse = measure(base, pop, base)
        self.assertEqual(impulse["patch"], 0)
        self.assertEqual(impulse["pulse"], 0)
        self.assertAlmostEqual(impulse["color"], 100, delta=0.1)
        x, y = impulse["color_xy"]
        self.assertTrue(100 <= x < 109 and 45 <= y < 56)
        self.assertEqual(measure(base, pop, pop)["color"], 0)

    def test_luma_is_separate_from_color(self):
        first = np.full((126, 224, 3), [85, 128, 128], np.uint8)
        dark = first.copy()
        dark[23:44, 61:80, 0] -= 23
        result = measure(first, dark, first)
        self.assertGreater(result["patch"], 20)
        self.assertEqual(result["color"], 0)

    def test_panel_tracks_housing_and_excludes_actor(self):
        rng = np.random.default_rng(31)
        reference = rng.integers(30, 135, (608, 1088, 3), np.uint8)
        reference = cv2.GaussianBlur(reference, (5, 5), 1)
        reference[390:410, 105:145] = [12, 240, 125]
        clean = np.roll(reference, (4, -6), (0, 1))
        bad = clean.copy()
        bad[394:414, 99:139] = [250, 13, 41]
        bad[:, 250:] = 148
        lamps = Indicators()
        lamps(reference)
        np.testing.assert_allclose(lamps.track(bad), [4, -6], atol=0.15)
        fixed = lamps(bad.copy())
        np.testing.assert_allclose(
            fixed[396:411, 101:137], [12, 240, 125] * np.ones((15, 36, 3)), atol=1
        )
        np.testing.assert_array_equal(fixed[:, 218:], bad[:, 218:])

    def test_display_filter_holds_out_operator_and_foreground(self):
        def exposures():
            for i in range(25):
                frame = np.full((608, 1088, 3), [27, 23, 18], np.uint8)
                frame[290:430, :250] = [23, 73, 205 if i % 2 else 90]
                frame[300:320, :250] = [23, 73, 146]
                frame[290:410, 5 * i : 5 * i + 20] = [115, 60, 46]
                frame[:, 340:] = [12, 60, 245 if i % 2 else 60]
                yield frame

        filter_screen = Monitors(exposures())
        readout = []
        for i, frame in enumerate(exposures()):
            fixed = filter_screen(frame.copy())
            readout.append(int(fixed[331, 175, 2]))
            np.testing.assert_array_equal(fixed[:, 278:], frame[:, 278:])
            occluder = np.s_[290:410, 5 * i : 5 * i + 20]
            np.testing.assert_array_equal(fixed[occluder], frame[occluder])
            self.assertGreaterEqual(int(fixed[331, 5 * i + 21, 2]), 90)
            np.testing.assert_array_equal(fixed[300:320, :250], frame[300:320, :250])
        self.assertLess(np.ptp(readout), 26)
        self.assertLess(np.ptp(readout[6:-6]), 3)

    def test_panel_tracks_mist_shot_and_removes_green_spill(self):
        rng = np.random.default_rng(230)
        plate = np.full((608, 1088, 3), [34, 27, 20], np.uint8)
        plate[360:410, 5:50] = rng.integers(25, 90, (50, 45, 3), np.uint8)
        plate[400:410, 90:101] = [14, 187, 89]
        y, x = np.mgrid[:608, :1088]
        plate[x + y >= 543] = [193, 144, 98]
        bad = np.roll(plate, (1, -2), (0, 1))
        bad[400:420, 75:129] = [22, 203, 90]
        bad[430:438, 52:64] = [36, 202, 97]
        sleeve = x + y >= 545
        bad[sleeve] = [164, 122, 66]
        lamps = Indicators(cloud=True)
        lamps(plate)
        np.testing.assert_allclose(lamps.track(bad), [1, -2], atol=0.15)
        fixed = lamps(bad.copy())
        np.testing.assert_array_equal(fixed[sleeve], bad[sleeve])
        np.testing.assert_allclose(fixed[405, 93], [14, 187, 89], atol=1)
        for y, x in [(415, 127), (435, 58), (415, 83)]:
            np.testing.assert_allclose(fixed[y, x], [34, 27, 20], atol=1)

    def test_shower_motion_extents_and_repeatability(self):
        for source in [72, 73]:
            with self.subTest(source=source):
                shot = SimpleNamespace(source=source)
                shower = Shower(shot)
                a = shower.rain(19)
                self.assertTrue(np.isfinite(a).all())
                self.assertGreater(np.mean(np.abs(a - shower.rain(20))), 0.02)
                np.testing.assert_array_equal(a, Shower(shot).rain(19))
                # Foreground faces and clothing stay clear.
                for n in [0, 19, 40]:
                    matte = shower.matte(n)
                    self.assertTrue(np.all((0 <= matte) & (matte <= 1)))
                    self.assertEqual(matte[:, 815:].max(), 0)
                    self.assertEqual(matte[665:, 745:].max(), 0)


if __name__ == "__main__":
    unittest.main()
