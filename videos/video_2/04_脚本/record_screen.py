# -*- coding: utf-8 -*-
"""
物理仿真实验室 —— 真实桌面录屏（不经过模型重绘，帧帧来自真实站点界面）
环境: C:\\Users\\think\\miniconda3\\envs\\manim_env\\python.exe
依赖: Pillow, numpy, opencv-python-headless
用法:
  1. 浏览器已打开目标实验场景并置于前台、最大化；
  2. 先给 3 秒缓冲，脚本开始抓帧；
  3. 录制时长由 DURATION 控制，结束写 mp4v。
参数可改: FPS / DURATION / OUT / 仅捕获区域(可留空整屏)。
"""
import time
import numpy as np
import cv2
from PIL import ImageGrab

FPS = 25
DURATION = 12.0          # 秒
OUT = r"D:\PythonProject\physics-lab\videos\video_2\05_视频片段\真实实验录屏_电磁感应_raw.mp4"
REGION = None             # 例如 (0, 0, 1280, 800)；None = 整屏
BUFFER = 3.0              # 开录前缓冲(秒)，便于手动切前台

def main():
    print(f"[{time.strftime('%H:%M:%S')}] 缓冲 {BUFFER}s 后开始录屏 -> {OUT}")
    time.sleep(BUFFER)

    grab_kwargs = {}
    if REGION:
        grab_kwargs["bbox"] = REGION
    # 先抓一帧定尺寸
    frame = ImageGrab.grab(**grab_kwargs)
    w, h = frame.size
    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(OUT, fourcc, FPS, (w, h))
    print(f"分辨率 {w}x{h}, 目标 {DURATION}s, {FPS}fps")

    total = int(round(FPS * DURATION))
    t0 = time.perf_counter()
    for i in range(total):
        t_start = time.perf_counter()
        frame = ImageGrab.grab(**grab_kwargs)
        arr = np.asarray(frame)[:, :, ::-1]  # RGB -> BGR
        writer.write(arr)
        # 控制帧间隔，尽量贴近 FPS
        elapsed = time.perf_counter() - t_start
        sleep = 1.0 / FPS - elapsed
        if sleep > 0:
            time.sleep(sleep)
        if i % FPS == 0:
            print(f"  帧 {i}/{total}  用时 {time.perf_counter()-t0:.1f}s")

    writer.release()
    print(f"[{time.strftime('%H:%M:%S')}] 录屏完成: {OUT}")

if __name__ == "__main__":
    main()
