"""Source-time sampling for one shot. No decoder, model or CUDA dependency."""


def resample(source, targets, prepare, interpolate, discard=()):
    """Interpolate between *retained* exposures at the original clock time.

    For example, with frame 53 rejected, the requested times 52.25, 53.0
    and 53.5 use frames 52 and 54 with weights 1/8, 1/2 and 3/4. Trimming
    that frame out of the list would move every subsequent cue by one frame.
    Retain at most two prepared images. Never look beyond the end of a take.
    """
    decoded = iter(source)
    previous = last = index = -1
    a = b = None
    last_request = -1
    for pos in targets:
        if pos < 0 or pos < last_request:
            raise ValueError(f"Invalid time in edit order {last_request} to {pos}")
        last_request = pos
        hi = int(pos)
        if pos > hi + 1e-6:
            hi += 1
        while hi in discard:
            hi += 1
        while last < hi:
            try:
                frame = next(decoded)
            except StopIteration:
                raise ValueError(f"Need exposure {hi}, shot ends at {index}") from None
            index += 1
            if index in discard:
                continue
            a, b = b, prepare(frame)
            previous, last = last, index
        if pos >= last - 1e-6:
            yield b
        else:
            if previous < 0 or not previous < pos < last:
                raise ValueError(f"Missing exposure before {pos}")
            yield interpolate(
                a, b, timestep=float((pos - previous) / (last - previous))
            )
