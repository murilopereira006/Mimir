"""Expose the predicted per-token durations of the published Kokoro ONNX model as an output."""
import sys
import onnx
from onnx import TensorProto, helper

source, target = sys.argv[1:3]
model = onnx.load(source)
model.graph.node.append(helper.make_node("Identity", ["/encoder/Clip_output_0"], ["duration"]))
model.graph.output.append(helper.make_tensor_value_info("duration", TensorProto.FLOAT, None))
onnx.save(model, target)
