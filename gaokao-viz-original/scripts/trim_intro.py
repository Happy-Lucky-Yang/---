"""从完整 EP 裁切 4:06–4:10 开场片段 → assets/intro-clip.mp4"""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'assets' / 'intro.mp4'
OUT = ROOT / 'assets' / 'intro-clip.mp4'
START = '246'
DURATION = '4'


def main():
    try:
        import imageio_ffmpeg
        ff = imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        print('请先安装: pip install imageio-ffmpeg', file=sys.stderr)
        sys.exit(1)

    if not SRC.exists():
        print(f'缺少源视频: {SRC}', file=sys.stderr)
        sys.exit(1)

    cmd = [
        ff, '-y', '-ss', START, '-i', str(SRC), '-t', DURATION,
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '23',
        '-movflags', '+faststart', str(OUT),
    ]
    subprocess.run(cmd, check=True)
    print(f'已生成 {OUT} ({OUT.stat().st_size // 1024} KB)')


if __name__ == '__main__':
    main()
