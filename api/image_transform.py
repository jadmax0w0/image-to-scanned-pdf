from __future__ import annotations

from typing import Iterable, Sequence, Union

import cv2
import numpy as np

PointLike = Union[Sequence[float], dict[str, float]]


def _to_numpy_points(points: Iterable[PointLike]) -> np.ndarray:
    normalized = []
    for point in points:
        if isinstance(point, dict):
            normalized.append((float(point["x"]), float(point["y"])))
        else:
            normalized.append((float(point[0]), float(point[1])))

    if len(normalized) != 4:
        raise ValueError("必须提供四个裁剪点")

    return np.array(normalized, dtype=np.float32)


def order_points(points: Iterable[PointLike]) -> np.ndarray:
    pts = _to_numpy_points(points)
    sums = pts.sum(axis=1)
    diffs = pts[:, 0] - pts[:, 1]

    top_left = pts[np.argmin(sums)]
    bottom_right = pts[np.argmax(sums)]
    top_right = pts[np.argmax(diffs)]
    bottom_left = pts[np.argmin(diffs)]

    return np.array([top_left, top_right, bottom_right, bottom_left], dtype=np.float32)


def compute_output_size(ordered_points: np.ndarray) -> tuple[int, int]:
    top_left, top_right, bottom_right, bottom_left = ordered_points

    width_top = np.linalg.norm(top_right - top_left)
    width_bottom = np.linalg.norm(bottom_right - bottom_left)
    height_left = np.linalg.norm(bottom_left - top_left)
    height_right = np.linalg.norm(bottom_right - top_right)

    width = max(80, int(round(max(width_top, width_bottom))))
    height = max(80, int(round(max(height_left, height_right))))
    return width, height


def warp_perspective(
    image_bytes: bytes,
    points: Iterable[PointLike],
    output_width: int | None = None,
    output_height: int | None = None,
) -> tuple[bytes, int, int]:
    np_buffer = np.frombuffer(image_bytes, dtype=np.uint8)
    image = cv2.imdecode(np_buffer, cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("无法解析上传的图片文件")

    ordered_points = order_points(points)
    width, height = compute_output_size(ordered_points)

    if output_width:
        width = max(80, int(output_width))
    if output_height:
        height = max(80, int(output_height))

    destination = np.array(
        [
            [0, 0],
            [width - 1, 0],
            [width - 1, height - 1],
            [0, height - 1],
        ],
        dtype=np.float32,
    )

    matrix = cv2.getPerspectiveTransform(ordered_points, destination)
    warped = cv2.warpPerspective(image, matrix, (width, height), flags=cv2.INTER_LINEAR)

    # Use JPEG for the intermediate crop result to avoid oversized uploads
    # when the frontend sends step-one output back to /api/scan.
    success, encoded = cv2.imencode('.jpg', warped, [int(cv2.IMWRITE_JPEG_QUALITY), 92])
    if not success:
        raise ValueError("输出图片编码失败")

    return encoded.tobytes(), width, height
