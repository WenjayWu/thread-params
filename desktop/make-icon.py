# -*- coding: utf-8 -*-
"""生成 Windows 图标：把 1254px 源图转成多尺寸 ICO + 256px PNG。"""
import pathlib

from PIL import Image

SRC = r"C:\Users\WenjayWu\Pictures\icon\蓝色螺纹放大镜图标.png"
OUT = pathlib.Path(__file__).resolve().parent / "assets"
OUT.mkdir(exist_ok=True)

im = Image.open(SRC).convert("RGBA")
sizes = [(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (24, 24), (16, 16)]
im.save(OUT / "icon.ico", format="ICO", sizes=sizes)
im.resize((256, 256), Image.LANCZOS).save(OUT / "icon.png")
print("icon.ico", (OUT / "icon.ico").stat().st_size, "bytes")
print("icon.png", (OUT / "icon.png").stat().st_size, "bytes")
