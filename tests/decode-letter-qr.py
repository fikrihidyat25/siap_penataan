"""Baca QR dari halaman PDF yang dirender seperti pada layar atau cetakan."""
import sys

import cv2
import numpy as np
import pymupdf

with pymupdf.open(sys.argv[1]) as document:
    page = document[-1]
    detector = cv2.QRCodeDetector()
    # Scan the page, then frame each printed image as a phone camera would.
    regions = [page.rect, *(pymupdf.Rect(i["bbox"]) for i in page.get_image_info())]
    for region in regions:
        for scale in (2, 3, 1.5):
            pixels = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale), clip=region, colorspace=pymupdf.csGRAY)
            gray = np.frombuffer(pixels.samples, dtype=np.uint8).reshape(pixels.height, pixels.width)
            url, _, _ = detector.detectAndDecode(gray)
            if url:
                print(url)
                sys.exit(0)
    sys.exit("QR tidak terbaca pada PDF final.")
