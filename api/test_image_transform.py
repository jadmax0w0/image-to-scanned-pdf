import unittest

import cv2
import numpy as np

from api.image_transform import compute_output_size, order_points, warp_perspective


class ImageTransformTests(unittest.TestCase):
    def setUp(self):
        sample = np.zeros((120, 160, 3), dtype=np.uint8)
        sample[:, :] = (24, 36, 48)
        cv2.rectangle(sample, (20, 20), (140, 100), (255, 255, 255), thickness=-1)
        success, encoded = cv2.imencode('.png', sample)
        self.assertTrue(success)
        self.image_bytes = encoded.tobytes()

    def test_order_points(self):
        ordered = order_points([
            {"x": 132, "y": 98},
            {"x": 18, "y": 20},
            {"x": 144, "y": 18},
            {"x": 14, "y": 102},
        ])

        self.assertEqual(ordered.shape, (4, 2))
        self.assertTrue(np.array_equal(ordered[0], np.array([18, 20], dtype=np.float32)))
        self.assertTrue(np.array_equal(ordered[1], np.array([144, 18], dtype=np.float32)))

    def test_compute_output_size(self):
        width, height = compute_output_size(
            np.array(
                [
                    [18, 20],
                    [146, 18],
                    [132, 98],
                    [14, 102],
                ],
                dtype=np.float32,
            )
        )

        self.assertEqual(width, 128)
        self.assertEqual(height, 82)

    def test_warp_perspective_respects_explicit_output_size(self):
        output_bytes, width, height = warp_perspective(
            image_bytes=self.image_bytes,
            points=[
                {"x": 20, "y": 20},
                {"x": 140, "y": 20},
                {"x": 140, "y": 100},
                {"x": 20, "y": 100},
            ],
            output_width=240,
            output_height=160,
        )

        self.assertEqual((width, height), (240, 160))
        self.assertTrue(output_bytes.startswith(b"\xff\xd8"))
        transformed = cv2.imdecode(np.frombuffer(output_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
        self.assertEqual(transformed.shape[:2], (160, 240))


if __name__ == "__main__":
    unittest.main()
