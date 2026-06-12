from __future__ import annotations

import argparse
from pathlib import Path
from typing import Tuple

import cv2
import numpy as np


def normalize_blur_size(blur_size: int | None) -> int:
    if blur_size is None:
        return 35
    size = max(3, int(blur_size))
    if size % 2 == 0:
        size += 1
    return size


def _decode_image(image_bytes: bytes) -> np.ndarray:
    np_buffer = np.frombuffer(image_bytes, dtype=np.uint8)
    image = cv2.imdecode(np_buffer, cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError('无法解析上传的图片文件')
    return image


def _encode_png(image: np.ndarray) -> bytes:
    success, encoded = cv2.imencode('.png', image)
    if not success:
        raise ValueError('扫描件结果编码失败')
    return encoded.tobytes()


def apply_scan_effect(image: np.ndarray, blur_size: int | None = None) -> np.ndarray:
    kernel_size = normalize_blur_size(blur_size)
    channels = cv2.split(image)
    enhanced_channels = []

    for channel in channels:
        background = cv2.GaussianBlur(channel, (kernel_size, kernel_size), 0)
        background = np.maximum(background, 1)
        enhanced = cv2.divide(channel, background, scale=255)
        enhanced_channels.append(enhanced)

    merged = cv2.merge(enhanced_channels)
    return merged


def scan_document(image_bytes: bytes, blur_size: int | None = None) -> Tuple[bytes, int, int]:
    image = _decode_image(image_bytes)
    enhanced = apply_scan_effect(image, blur_size=blur_size)
    height, width = enhanced.shape[:2]
    return _encode_png(enhanced), width, height


def run_cli(input_path: Path, output_path: Path, blur_size: int | None) -> None:
    image_bytes = input_path.read_bytes()
    result_bytes, _, _ = scan_document(image_bytes, blur_size=blur_size)
    output_path.write_bytes(result_bytes)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description='将拍摄文档图片转换为扫描件效果。')
    parser.add_argument('input', type=Path, help='输入图片路径')
    parser.add_argument('output', type=Path, help='输出图片路径')
    parser.add_argument('--blur-size', type=int, default=35, help='高斯模糊核尺寸，自动修正为奇数')
    return parser


def main() -> None:
    parser = build_parser()
    args = parser.parse_args()
    run_cli(args.input, args.output, args.blur_size)


if __name__ == '__main__':
    main()
