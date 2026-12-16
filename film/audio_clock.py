"""Keep the final short analysis block of the sound mix in the published film."""


def normalize(samples):
    """Prepare a 48 kHz AAC feed of exactly the requested number of samples.

    With a short final block, loudnorm may stop before the trailing room tone.
    Pad ahead of the filter, then cut the resampled signal on the edit clock
    and rebuild the timestamps from actual samples.
    """
    assert samples > 0 and isinstance(samples, int)
    return (
        "apad=pad_dur=0.25,loudnorm=I=-18:TP=-3.5:LRA=9,aresample=48000,"
        f"atrim=end_sample={samples},asetpts=N/SR/TB"
    )
