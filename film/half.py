from pathlib import Path

import onnx
from onnxruntime.transformers.float16 import convert_float_to_float16

base = Path("../actor/ditto_onnx")
for role in ("decoder", "volume"):
    m = onnx.load(base / (role + ".onnx"))
    half = convert_float_to_float16(
        m,
        keep_io_types=True,
        op_block_list=[
            "GridSample",
            "Resize",
            "Pow",
            "Exp",
            "ReduceSum",
            "Div",
            "Softmax",
        ],
    )
    unique = {}
    for node in half.graph.node:
        key = tuple(node.output)
        if key in unique:
            other = unique[key]
            assert (
                node.op_type == other.op_type == "Cast"
                and node.input == other.input
                and node.attribute == other.attribute
            )
        else:
            unique[key] = node
    nodes = list(unique.values())
    known = {x.name for x in [*half.graph.input, *half.graph.initializer]} | {""}
    del half.graph.node[:]
    while nodes:
        ready = [n for n in nodes if set(n.input) <= known]
        assert ready
        half.graph.node.extend(ready)
        nodes = [n for n in nodes if not set(n.input) <= known]
        for n in ready:
            known.update(n.output)
    onnx.checker.check_model(half)
    onnx.save(half, base / (role + "16.onnx"))
    print(role, flush=True)
