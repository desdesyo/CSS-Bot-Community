import tempfile
import unittest
from pathlib import Path

from PIL import Image, ImageDraw
import trimesh

from solidify_mp5 import build_model, extract_silhouette


class SolidifyMP5Tests(unittest.TestCase):
    def synthetic_reference(self):
        image = Image.new("RGB", (900, 420), (224, 226, 227))
        draw = ImageDraw.Draw(image)
        # Side-profile test silhouette: barrel, receiver, stock, magazine and grip.
        draw.rectangle((70, 150, 825, 225), fill=(28, 31, 33))
        draw.rectangle((120, 115, 760, 165), fill=(38, 42, 44))
        draw.polygon([(40, 165), (120, 150), (120, 190), (40, 190)], fill=(25, 28, 30))
        draw.polygon([(690, 130), (830, 145), (850, 220), (800, 240), (740, 215)], fill=(24, 27, 29))
        draw.polygon([(420, 210), (490, 210), (520, 370), (460, 380)], fill=(25, 28, 30))
        draw.polygon([(560, 205), (625, 210), (665, 315), (620, 330)], fill=(30, 33, 35))
        draw.ellipse((540, 165, 610, 210), fill=(224, 226, 227))
        return image

    def test_silhouette_and_hole_are_detected(self):
        texture, polygon = extract_silhouette(self.synthetic_reference())
        self.assertGreater(texture.width, 500)
        self.assertGreater(polygon.area, 10000)
        self.assertGreaterEqual(len(polygon.interiors), 1)

    def test_output_is_a_closed_three_part_glb(self):
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp) / "mp5-solid.glb"
            result = build_model(self.synthetic_reference(), output)
            self.assertTrue(output.is_file())
            self.assertGreater(result["bytes"], 10000)
            self.assertTrue(result["watertight"])
            scene = trimesh.load(output, force="scene")
            self.assertEqual(len(scene.geometry), 3)


if __name__ == "__main__":
    unittest.main()
