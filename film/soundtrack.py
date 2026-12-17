"""Seeded stereo ambience, original motif and sound effects for the camera edit.

The crew hear their hulls and instruments. Exterior shots use the music and
the sound inside the cabin, without an implied acoustic wave in a vacuum.
"""

import numpy as np
from scipy.signal import butter, sosfilt

SR = 24000
tau = 2 * np.pi
cue_notes = (440, 659.255, 554.365)
keys = (55, 48.999, 65.406, 43.654, 55, 73.416, 61.735, 82.407, 48.999, 55, 73.416)


def envelope(t, attack, decay):
    return -np.expm1(-t / attack) * np.exp(-t / decay)


def filtered(data, low, high):
    b = butter(2, [low, high], fs=SR, btype="bandpass", output="sos")
    return sosfilt(b, data)


class Stage:
    def __init__(self, count, seed):
        self.fx = np.zeros((count, 2), dtype=np.float32)
        self.voice = np.zeros_like(self.fx)
        self.rng = np.random.default_rng(4100 + seed)
        self.seconds = count / SR

    def time(self, d):
        return np.arange(round(d * SR)) / SR

    def place(self, sec, samples, pan=0, bus=None):
        if bus is None:
            bus = self.fx
        start = round(sec * SR)
        stop = min(start + len(samples), len(bus))
        if stop <= max(0, start):
            return
        x = samples[max(0, -start) : stop - start]
        for c, level in enumerate([1 - pan, 1 + pan]):
            bus[max(0, start) : stop, c] += x * np.sqrt(max(0, level))

    def noise(self, n, lo, hi):
        x = filtered(self.rng.normal(size=n), lo, hi)
        return x / max(1e-6, np.mean(x * x) ** 0.5)

    def actor(self, sec, v, room=0.05):
        # Dialogue is centered and stable, with faint decorrelated early
        # reflections. Speech never changes time or moves between channels.
        v = filtered(v, 83, 9700)
        v *= 0.136 / max(0.0001, np.mean(v * v) ** 0.5)
        self.place(sec, v, bus=self.voice)
        shade = filtered(v, 260, 4100)
        for delay, g, p in [
            (0.019, 0.62, -0.58),
            (0.029, 0.48, 0.46),
            (0.048, 0.31, -0.31),
            (0.071, 0.21, 0.32),
        ]:
            self.place(sec + delay, shade * g * room, p)

    def room(self, sec, d, level=0.006, lo=49, hi=920, pan=0.48):
        t = self.time(d)
        gain = level * np.minimum(1, t / 0.32) * np.minimum(1, (d - t) / 0.45)
        for side in [-1, 1]:
            drift = 1 + 0.1 * np.sin(t * 1.1 + side)
            self.place(
                sec, gain * drift * self.noise(len(t), lo, hi) * 0.71, side * pan
            )

    def note(self, sec, f, gain, d=2.1, pan=0, hard=False):
        t = self.time(d)
        atk = 0.002 if hard else 0.019
        decay = d * (0.18 if hard else 0.27)
        voice = np.sin(tau * f * t) * envelope(t, atk, decay)
        for r, g in [(2.003, 0.22), (3.007, 0.1), (4.018, 0.055)]:
            voice += g * np.sin(tau * f * r * t) * envelope(t, 0.003, decay * 0.54)
        self.place(sec, voice * gain * np.minimum(1, (d - t) / 0.065), pan)

    def theme(self, sec, dt=0.39, gain=0.036):
        for n, f in enumerate(cue_notes):
            self.note(sec + n * dt, f, gain, 2.4, (n - 1) * 0.2)
            self.note(sec + n * dt + 0.074, f / 2, gain * 0.36, 1.9, (1 - n) * 0.35)

    def chord(self, sec, d, f, major=False, gain=1):
        # Two very slightly different takes on each side of a bowed chord.
        t = self.time(d)
        shape = np.minimum(1, t / 1.05) * np.minimum(1, (d - t) / 1.32)
        for n, (step, vol) in enumerate(
            [
                (0, 0.021),
                (7, 0.012),
                (12, 0.013),
                (16 if major else 15, 0.008),
                (26, 0.0045),
            ]
        ):
            pitch = f * 2 ** (step / 12)
            side = (-1) ** n
            x = tau * pitch * t + 0.29 * np.sin(t * 1.75 + n)
            breathe = 1 + 0.16 * np.sin(t * 2.4 + n)
            string = np.sin(x) + 0.18 * np.sin(2 * x) + 0.084 * np.sin(3 * x)
            self.place(sec, string * breathe * shape * vol * gain, side * 0.21)
            self.place(sec, np.sin(x * 1.003) * shape * vol * gain * 0.34, -side * 0.65)

    def tap(self, sec, gain=0.055, pan=0, f=155, metal=False):
        t = self.time(0.56)
        noise = self.noise(len(t), 1600, 6900) * envelope(t, 0.001, 0.009)
        impact = self.noise(len(t), 67, 330) * envelope(t, 0.002, 0.026)
        material = [(1, 1, 0.048), (1.46, 0.25, 0.037), (2.24, 0.31, 0.03)]
        if metal:
            material += [(3.78, 0.32, 0.089), (5.49, 0.14, 0.106), (9.88, 0.09, 0.092)]
        modes = sum(
            g * np.sin(t * tau * f * r) * envelope(t, 0.0015, d) for r, g, d in material
        )
        self.place(sec, (impact * 0.61 + noise * 0.4 + modes) * gain, pan)

    def latch(self, sec, gain=1):
        self.tap(sec - 0.19, gain * 0.04, -0.17, 370, True)
        self.hiss(sec - 0.15, 0.22, 0.013 * gain, 125, 2300)
        self.tap(sec, gain * 0.14, 0.1, 94, True)
        self.tap(sec + 0.09, gain * 0.063, 0.27, 250, True)
        self.tap(sec + 0.131, gain * 0.033, 0.31, 382, True)

    def hiss(self, sec, d, gain=0.01, lo=260, hi=5400, pan=0):
        t = self.time(d)
        self.place(
            sec, self.noise(len(t), lo, hi) * np.sin(np.pi * t / d) ** 1.35 * gain, pan
        )

    def footsteps(self, sec, d, pace=0.48, gain=0.08):
        for k, x in enumerate(np.arange(0.0, d, pace)):
            self.tap(
                sec + x,
                gain * self.rng.uniform(0.65, 1.1),
                (-1) ** k * 0.25,
                self.rng.uniform(77, 114),
            )
            self.hiss(sec + x - 0.07, 0.27, gain * 0.15, 290, 2950, (-1) ** k * 0.25)
            self.tap(sec + x + 0.132, gain * 0.44, (-1) ** k * 0.47, 212, True)

    def hull(self, sec, gain=0.055, pan=0):
        t = self.time(2.1)
        x = np.sin(tau * (31 * t + 13 * (1 - np.exp(-5 * t))))
        self.place(
            sec,
            gain * x * envelope(t, 0.019, 0.53) * np.minimum(1, (2.1 - t) / 0.28),
            pan,
        )

    def rain(self, sec):
        d = self.seconds - sec
        self.room(sec, d, 0.01, 250, 8700, 0.88)
        self.room(sec, d, 0.007, 1250, 9700, 0.94)
        self.room(sec, d, 0.006, 95, 1400, 0.94)
        for delay in np.arange(0.17, d - 0.15, 0.023):
            at = sec + delay + self.rng.uniform(-0.01, 0.01)
            n = self.rng.uniform(800, 3400)
            t = self.time(0.074)
            x = np.sin(tau * n * t * (1 + 1.2 * t)) * 0.54 + self.noise(
                len(t), 680, 7400
            )
            amount = self.rng.uniform(0.002, 0.026) * min(1, delay / 1.75)
            self.place(
                at,
                x * envelope(t, 0.0005, 0.006) * amount,
                self.rng.uniform(-0.95, 0.95),
            )
        # A few close, larger drops landing on the metal of the watch.
        for at in (-5.1, -4.83, -4.47, -4.07):
            self.tap(self.seconds + at, 0.015, self.rng.uniform(-0.41, 0.45), 720, True)

    def print(self):
        n = len(self.fx)
        # Gently tuck the score under speech, using 100 ms blocks with
        # lookahead. This stays well behaved on a mono or phone speaker.
        block = SR // 10
        x = np.pad(self.voice[:, 0], (0, -n % block)).reshape(-1, block)
        peak = np.sqrt(np.mean(x * x, axis=1))
        duck = np.minimum(1, peak * 11)
        duck = np.convolve(duck, [0.11, 0.20, 0.38, 0.20, 0.11], mode="same")
        gain = 1 - 0.27 * np.interp(np.arange(n), np.arange(len(duck)) * block, duck)
        mix = self.voice + self.fx * gain[:, None]
        tail = min(SR, n // 5)
        mix[-tail:] *= np.linspace(1, 0, tail)[:, None]
        mix[:180] *= np.linspace(0, 1, 180)[:, None]
        return (0.82 * np.tanh(mix / 0.82) * 32767).astype("<i2")


def incident(board, i, t, d, win=None):
    """Contact sound, mechanical texture, or a score cue tied to the sighting."""
    if i == 0:
        board.footsteps(t, d - 0.3, 0.32)
    if i == 1:
        for k in range(3):
            board.note(t + 0.19 + k * 0.93, 782, 0.027, 0.54, pan=0.4 - k * 0.3)
        board.hiss(t, d, 0.027, 50, 320)
    if i == 2:
        for sign in (-1, 1):
            lag = 0.0 if sign < 0 or win else 0.37
            board.hiss(t + lag, 2.13, 0.022, 60, 660, sign * 0.62)
            board.hull(t + 0.17 + lag, 0.049, sign * 0.6)
    if i == 3:
        board.hiss(t, d, 0.037, 50, 390)
        board.hiss(t + 0.3, d - 0.53, 0.010, 710, 4800, 0.42)
        board.hull(t + 0.8, 0.047)
    if i == 4:
        board.hiss(t, d, 0.018, 85, 560)
        board.latch(t + d * 0.64, 0.84)
        if win is False:
            board.tap(t + d * 0.8, 0.105, -0.22, 154, True)
    if i == 5:
        for k, x in enumerate(
            np.arange(0, d - 0.16, 0.46 if win is not False else 0.53)
        ):
            board.tap(
                t + x,
                0.027 + 0.008 * (k % 2),
                (-1) ** k * 0.25,
                460 + 230 * (k % 2),
                True,
            )
    if i == 6:
        board.hiss(t, d * 0.72, 0.018, 270, 1900, -0.54)
        board.hiss(t + d * 0.27, d * 0.71, 0.015, 440, 2100, 0.56)
        board.note(t + 0.27, 329.627, 0.017, 2.6, 0.38)
    if i == 7:
        for p in (0.12, 0.38, 1.05, 1.65):
            board.hiss(t + p, 0.23, 0.019, 690, 5800, pan=0.25 - p * 0.25)
        board.note(t + 0.18, 440, 0.022, 0.5)
    # The remote counter fires once in the clear ending. In the briefing
    # these are the pulses sent from this side. The hold receiver stays quiet.
    if i == 8 and win:
        board.tap(t + 0.38, 0.068, 0.4, 810, True)
    if i == 8 and win is None:
        for k, delay in enumerate((0.1, 0.28, 0.85, 1.23, 1.39)):
            board.tap(t + delay, 0.019, 0.38 - k * 0.19, 810, True)
    if i == 9 and win is False:
        for k in (0.55, 0.93):
            board.tap(t + k, 0.044, 0.27, 166)
    if i == 9 and win is not False:
        for k in range(10):
            board.note(
                t + 0.03 + k * 0.14,
                550 + 55 * (k % 4),
                0.008,
                0.33,
                pan=k * 0.09 - 0.46,
                hard=True,
            )
    if i == 10:
        board.hiss(t, 2.6, 0.023, 46, 450)
        board.hull(t, 0.048)


def feature(i, n, voices, events):
    from edit_list import first, memory_frame

    board = Stage(n, i)
    root = keys[i]
    board.room(0, board.seconds, 0.005, 52, 410, 0.61)
    board.room(0, board.seconds, 0.0015, 1350, 6430, 0.9)
    for beat, (ev, (sample, voice)) in enumerate(zip(events, voices)):
        j = ev["slot"]
        t = ev["start"] / 30
        d = (ev["end"] - ev["start"]) / 30
        board.actor(sample / SR, voice, 0.069 if j in (1, 5) else 0.039)
        f = root * 2 ** ([0, 3, -2, -2, 3, 0, 7, -5, 0][j] / 12)
        # The experiment and data readout sit over a single, quieter cue.
        if j == 2:
            span = (events[beat + 2]["end"] - ev["start"]) / 30
            board.chord(t - 0.6, span + 1.2, f, gain=0.65)
            for s in (0, 1, 2):
                at = events[beat + s]["start"] / 30
                board.tap(at + 0.02, 0.032, -0.12, 410)
                board.note(at + 0.04, [330, 415, 495][s], 0.013, 0.75)
        elif j not in (3, 4):
            board.chord(max(0, t - 0.41), d + 1.0, f, i >= 9 and j in (5, 6, 8))
        if beat == 0:
            board.hull(0.03, 0.071)
        if j == 7:
            board.note(t + 0.21, 704, 0.022, 0.6)
            board.note(t + 0.35, 440, 0.015, 0.65)
            if i == 0:
                incident(board, i, 0.03, 3.12)
                board.tap(3.66, 0.062, 0.48, 325, True)
            elif i == 3:
                board.hiss(t + 0.6, 2.4, 0.022, 50, 320)
            elif i == 4:
                board.tap(t + 0.78, 0.054, -0.17, 220, True)
        if j == 0:
            board.hiss(t + 0.32, 0.18, 0.007, 780, 3600, -0.15)
            incident(board, i if i else 7, t + first[j][i] / 30, d - first[j][i] / 30)
            if i == 0:
                # Outside air enters just before the cut. Recall the family's
                # three pitches in a softer register under the memory.
                home = memory_frame / 30
                board.hiss(home - 0.29, 3.6, 0.006, 190, 2260, -0.41)
                for note, pitch in enumerate(cue_notes):
                    board.note(home + 0.39 * note, pitch / 2, 0.016, 1.94, 0.24)
        if j == 6:
            at = t + first[j][i] / 30
            if i not in (0, 5, 7, 10):
                board.hiss(t + 0.09, 0.22, 0.006, 880, 4400)
            if i in (0, 10):
                board.theme(t + (-0.45 if i == 0 else 0.09), 0.36, 0.04)
            if i == 7:
                # The frequencies still match the family call. Its timing
                # falls apart before the speaker's first words.
                for at, pitch, span in zip(
                    (0.075, 0.24, 0.94), cue_notes, (0.27, 0.15, 0.48)
                ):
                    board.note(t + at, pitch, 0.044, span, hard=True)
                    board.hiss(t + at, 0.087, 0.016, 930, 4700)
            if i == 0:
                board.latch(at + 0.21, 0.67)
                # The three contactors in the corridor open in order.
                for frame, pan, gain, freq in (
                    (35, 0.4, 0.021, 450),
                    (47, 0.17, 0.028, 355),
                    (58, -0.54, 0.037, 240),
                ):
                    board.tap(at + frame / 30, gain, pan, freq, True)
            if i == 4:
                # In the pause after "little clicks", let us actually hear two
                # unsuccessful attempts before the relay close-up.
                board.tap(sample / SR + 1.63, 0.052, -0.33, 380, True)
                board.tap(sample / SR + 1.85, 0.039, -0.26, 345, True)
                board.latch(at + 0.55, 0.63)
            if i == 5:
                for k in range(3):
                    board.tap(t + 0.22 + k * 0.36, 0.178, -0.16, 186)
                    board.tap(at + 0.25 + k * 0.41, 0.098, -0.25, 194)
            if i == 9:
                board.note(at + 0.18, 880, 0.027, 1)
        if j == 1:
            board.room(t, d, 0.005, 120, 3100, 0.85)
            if i == 2:
                # Two actuators start in succession. Cut to the experiment
                # while the gap is still open. No latch or verdict yet.
                at = t + first[j][i] / 30
                for delay, pan in ((0.18, -0.52), (1.25, 0.52)):
                    start = at + delay
                    board.tap(start, 0.047, pan, 114, True)
                    board.hull(start + 0.09, 0.042, pan)
                    board.hiss(start + 0.04, t + d - start, 0.014, 74, 480, pan)
                    board.hiss(start + 0.07, 0.53, 0.009, 540, 3300, pan)
        if j == 8:
            board.hull(t, 0.052)
            for k, when in enumerate(np.arange(t + 0.19, t + d - 0.5, 0.69)):
                step = [0, 7, 12, 3 if i < 9 else 4, 7][(k + i) % 5]
                board.note(when, root * 2 ** (step / 12), 0.020, 1.5, (-1) ** k * 0.34)
            if i == 5:
                incident(board, 5, t + 0.4, d - 0.5)
            if i == 10:
                board.theme(t + d - 2.6, 0.46, 0.043)
        if j == 5:
            if i == 4:
                # A faint three-tap lead-in to the memory in the next film.
                for k in range(3):
                    board.tap(t + d - 3.35 + k * 0.39, 0.075, -0.13, 185)
            board.note(t + 0.08, f * 4, 0.023, 1.2)
            board.theme(t + d - 2.14, 0.32, 0.029)
    return board.print()


def consequence(i, win, edit, lead, voice):
    board = Stage(edit[-1].stop * 1000, 21 + 2 * i + int(win))
    d = board.seconds
    cut = edit[-1].start / 24 if not win else edit[1].start / 24
    board.actor(lead, voice, 0.057)
    board.room(0, d, 0.0045, 69, 420)
    if win and i == 10:
        board.chord(0, 5.7, 73.416, False, 0.85)
        board.hull(0.015, 0.08)
        board.hiss(0.1, 2.1, 0.065, 57, 460)
        board.hiss(1.3, 1.67, 0.037, 425, 3100)
        board.tap(cut, 0.077, 0.14, 79)
        board.rain(cut + 0.63)
        board.chord(4.9, 6.5, 55, True, 0.84)
        board.chord(9.4, 7.3, 110, True, 0.87)
        board.theme(edit[-2].start / 24 + 1.28, 0.53, 0.054)
        board.note(d - 3.3, 220, 0.024, 3.28, 0.14)
        return board.print()
    board.chord(0, d + 0.05, keys[i], win, 1.1 if win else 0.82)
    incident(board, i, 0.0, cut, win)
    if win:
        if i == 1:
            board.latch(cut + 0.14)
        if i == 2:
            board.hiss(cut - 0.45, 1.68, 0.024, 110, 880)
        if i == 3:
            board.note(cut, 392, 0.027, 2.2)
        if i == 4:
            board.tap(cut + 0.07, 0.092, 0.23, 335, True)
        if i == 5:
            board.theme(0.11, 0.52, 0.062)
        if i == 6:
            board.note(cut + 0.18, 660, 0.028, 1.9)
        if i == 7:
            board.theme(0.03, 0.28, 0.045)
        if i == 8:
            board.note(cut + 0.3, 1318.51, 0.033, 1.42)
        if i == 9:
            board.latch(0.3, 0.83)
            board.footsteps(0.62, 4, 0.56, 0.047)
            board.hiss(0.42, 2.1, 0.018, 220, 3800)
        if i not in (5, 7):
            board.note(d - 2.08, keys[i] * 4, 0.033, 1.98, -0.14)
            board.note(d - 1.81, keys[i] * 6, 0.022, 1.8, 0.21)
    else:
        # A restrained two-note question, never a buzzer over the hint.
        board.hull(cut - 0.1, 0.041)
        board.note(cut + 0.04, 246.941, 0.023, 1.48, -0.13)
        board.note(cut + 0.34, 184.997, 0.025, 1.85, 0.18)
    return board.print()
