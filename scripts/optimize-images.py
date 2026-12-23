#!/usr/bin/env python3
"""로컬 영화 스크린샷 PNG(수 MB)를 최대 너비 960px webp로 변환한다.
사용법: python3 scripts/optimize-images.py <입력폴더> <출력폴더>
"""
import os
import sys

from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
total_in = total_out = count = 0
for name in sorted(os.listdir(src)):
    if not name.lower().endswith(('.png', '.jpg', '.jpeg')):
        continue
    inp = os.path.join(src, name)
    out = os.path.join(dst, os.path.splitext(name)[0] + '.webp')
    with Image.open(inp) as im:
        im = im.convert('RGB')
        if im.width > 960:
            im = im.resize((960, round(im.height * 960 / im.width)), Image.LANCZOS)
        im.save(out, 'WEBP', quality=72, method=6)
    total_in += os.path.getsize(inp)
    total_out += os.path.getsize(out)
    count += 1
print(f'{count} files: {total_in/1e6:.1f}MB -> {total_out/1e6:.1f}MB')
