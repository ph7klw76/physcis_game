"""Promote the original motion model to volumetric GridSample in ONNX opset 20."""

import hashlib
from pathlib import Path

import onnx
from onnx import TensorProto, helper

base = Path("../actor/ditto_onnx")
p = base / "warp_network_ori.onnx"
assert (
    hashlib.sha256(p.read_bytes()).hexdigest()
    == "132e9cdbf0e208159d4fcea006272c3f24d7db9e5831e91e9b97fe16afcd40d5"
)
m = onnx.load(p)
print(m.opset_import, sorted({n.op_type for n in m.graph.node}))
for item in m.opset_import:
    if item.domain == "":
        item.version = 20
for i, n in enumerate(m.graph.node):
    if n.op_type == "GridSample":
        for a in n.attribute:
            if a.name == "mode" and a.s == b"bilinear":
                a.s = b"linear"
    if n.op_type.startswith("Reduce"):
        for a in list(n.attribute):
            if a.name == "axes":
                name = f"reduce_axes_{i}"
                m.graph.initializer.append(
                    helper.make_tensor(
                        name, TensorProto.INT64, [len(a.ints)], list(a.ints)
                    )
                )
                n.input.append(name)
                n.attribute.remove(a)
onnx.checker.check_model(m)
onnx.save(m, base / "volume.onnx")
