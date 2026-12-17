"""Convert a camera exposure into the BGRA memory layout used by Cairo."""


def pixels(frame):
    # The synthetic prints and the untagged Aurora extract use the decoder's
    # default BT.601 conversion. The Earth extract is explicitly BT.709.
    # In PyAV 13 a same-matrix reformat skips setting the swscale coefficients
    # even on YUV-to-RGB. Set the source matrix and the scaler's default
    # destination explicitly. The result is RGB, with no YUV matrix of its own.
    matrix = "ITU709" if frame.colorspace == 1 else "ITU601"
    return frame.to_ndarray(
        format="bgra", src_colorspace=matrix, dst_colorspace="ITU601"
    )
