import tempfile
import unittest
from pathlib import Path

import cv2
import numpy as np

from api.scan_effect import apply_scan_effect, normalize_blur_size, run_cli, scan_document


class ScanEffectTests(unittest.TestCase):
    def setUp(self):
        gradient = np.zeros((120, 180, 3), dtype=np.uint8)
        for x in range(180):
            shade = 120 + (x // 3)
            gradient[:, x] = (shade, shade, shade)
        cv2.putText(gradient, 'DOC', (35, 74), cv2.FONT_HERSHEY_SIMPLEX, 1.3, (20, 20, 20), 3, cv2.LINE_AA)
        self.sample = gradient
        success, encoded = cv2.imencode('.png', gradient)
        self.assertTrue(success)
        self.image_bytes = encoded.tobytes()

    def test_normalize_blur_size(self):
        self.assertEqual(normalize_blur_size(None), 35)
        self.assertEqual(normalize_blur_size(20), 21)
        self.assertEqual(normalize_blur_size(3), 3)

    def test_apply_scan_effect_keeps_shape_and_lightens_background(self):
        enhanced = apply_scan_effect(self.sample, blur_size=31)
        self.assertEqual(enhanced.shape, self.sample.shape)
        self.assertGreater(int(enhanced[10, 160, 0]), int(self.sample[10, 160, 0]))

    def test_scan_document_returns_png_bytes(self):
        output_bytes, width, height = scan_document(self.image_bytes, blur_size=31)
        self.assertEqual((width, height), (180, 120))
        restored = cv2.imdecode(np.frombuffer(output_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
        self.assertEqual(restored.shape[:2], (120, 180))

    def test_cli_writes_output_file(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            input_path = Path(temp_dir) / 'input.png'
            output_path = Path(temp_dir) / 'output.png'
            input_path.write_bytes(self.image_bytes)
            run_cli(input_path, output_path, 25)
            self.assertTrue(output_path.exists())
            result = cv2.imread(str(output_path))
            self.assertIsNotNone(result)


if __name__ == '__main__':
    unittest.main()
