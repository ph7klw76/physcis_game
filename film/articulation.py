"""Hand-timed lip contacts in the 25 Hz performances.

Times refer to exposures from the start of the shot, including the lead-in
before speech. The sound of a released P, for example, can come immediately
after the lips meet. Wav2Vec2 letter locations and the spectrogram of each
recording inform this sheet. A doubled letter is usually only one contact.
Adjacent numbers hold one closure across two or three exposures.
"""

contacts = {
    "00-1": (49, 50),  # Meridian
    "00-5": (24,),  # report
    "01-0": (91, 92),  # beacon
    "01-1": (14, 15, 62, 63),  # beacon, Miss
    "01-5": (9, 86),  # Predict, approaches
    "01-6": (30, 31, 40, 41),  # dropped, beacon
    "02-1": (12, 57),  # passage, pilot
    "03-0": (104,),  # speed
    "03-1": (65,),  # spend
    "03-5": (93, 94, 104),  # I'm picking, up
    "04-0": (86, 87),  # step
    "04-5": (9, 10, 70, 71),  # Mark, Predict
    "05-1": (9, 10, 67),  # Meridian, spring
    "05-5": (31,),  # periods
    "05-6": (45, 49, 50, 57, 58, 66, 67, 110, 111),  # remember, bedroom, taps
    "06-1": (27, 31, 82, 91, 92, 93),  # may, be, separate, them before
    "06-5": (10, 85),  # Predict, keep
    "07-1": (10, 11),  # Meridian
    "07-5": (9, 102, 106),  # Predict, from, message
    "07-6": (70,),  # Meridian
    "08-0": (62, 63, 86, 87, 104),  # but, particles, from
    "08-1": (46,),  # reply
    "08-5": (38,),  # transmission
    "08-6": (30, 35, 71, 72, 80, 81),  # my, message, pulse, back
    "09-1": (12, 13, 30, 44, 45, 66, 67),  # beacon, depends, many, spins
    "09-5": (10, 21, 30, 86),  # Predict, mean, spin, keep
    "09-6": (90,),  # pulse
    "10-1": (27, 28, 106),  # motion, model
    "10-5": (9,),  # Predict
    "10-6": (62, 63, 66, 67),  # remember
}


def drive(line, index):
    """Speech contribution to the model's expression at this exposure.

    Return to the character's own neutral lip posture at a consonant,
    with a short fall and rise. A single control changes the expression
    before 3D keypoint transformation and synthesis, without altering
    the actor's gaze, the plate timing or the audio.
    """
    distance = min((abs(index - k) for k in contacts.get(line, ())), default=3)
    return (0.03, 0.52, 0.94)[distance] if distance < 3 else 1.0


def groups(line):
    """First and last index of each uninterrupted contact."""
    first = last = None
    for frame in contacts.get(line, ()):
        if first is None:
            first = frame
        elif last + 1 != frame:
            yield first, last
            first = frame
        last = frame
    if first is not None:
        yield first, last


def transition(line, poses):
    """Ease into and out of a contact using nearby speech poses.

    The acoustic model sometimes anticipates a closure by almost a frame
    or holds it into the vowel. Damping that half-closed pose twice makes
    the onset of the next vowel abrupt. Move the adjacent driving pose
    toward the nearest unrestricted articulation before applying drive().
    This operates on the model's expression coefficients. There are no
    changes to time, head motion, source geometry, or rendered pixels.
    """
    original = [p["exp"] for p in poses]
    for start, stop in groups(line):
        for sign, edge in [(-1, start), (1, stop)]:
            near, far = edge + sign, edge + 2 * sign
            if not 0 < far < len(poses):
                continue
            if drive(line, far) < 0.9:
                continue
            poses[near]["exp"] = 0.22 * original[near] + 0.78 * original[far]
    return poses
