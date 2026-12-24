"""One-time build. Bake all fixed captions into H.264, starting at frame 60."""
import os, subprocess, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PUBLIC = ROOT.parent / 'public'
FONT = PUBLIC / 'nunito/Nunito.ttf'
TEMPLATES = Path(os.getenv('TEMPLATES', ROOT / 'templates'))
CUES = [
    (2.60, 5.90, 'I had so much fun exploring your house!'),
    (6.10, 7.75, 'And guess what I noticed?'),
    (7.75, 9.60, 'You’re on the nice list!'),
    (10.00, 12.25, 'So I’m sending you a special gift.'),
    (12.50, 14.35, 'It’s a coloring book'),
    (14.35, 16.80, 'full of my adventures at your home!'),
    (17.00, 19.15, 'I’ll mail it to you as soon as'),
    (19.15, 21.35, 'I get back to the North Pole.'),
    (21.60, 24.20, 'So be patient and keep an eye on the mailbox!'),
    (24.50, 26.20, 'Whenever you miss me,'),
    (26.20, 28.90, 'just open it up, and there I’ll be.'),
    (29.20, 31.80, 'Now I’m off to the North Pole'),
    (31.80, 33.80, 'for my next adventure.'),
    (34.30, 36.90, 'See you next holiday!'),
]

def encode(source, dest, start, count, cues):
    # Identical closed GOP streams with no B frames allow a timestamp-safe splice.
    with tempfile.TemporaryDirectory() as work:
        filters=[]
        for i,(begin,end,text) in enumerate(cues):
            caption=Path(work)/f'{i}.txt'
            caption.write_text(text, encoding='utf-8')
            filters.append(f"drawtext=fontfile={FONT}:textfile={caption}:expansion=none:"
                f"enable='gte(t,{begin-start})*lt(t,{end-start})':fontsize=49:fontcolor=white:"
                "box=1:boxcolor=0x0a1833@0.88:boxborderw=15:x=(w-text_w)/2:y=h-99")
        subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-ss',str(start),'-i',str(source),
            '-frames:v',str(count),'-an','-vf',','.join(filters),'-c:v','libx264','-pix_fmt','yuv420p',
            '-threads','3','-preset','veryfast','-crf','17','-bf','0','-g','48','-f','h264',str(dest)],
            check=True,timeout=240)

def build():
    TEMPLATES.mkdir(exist_ok=True,parents=True)
    for face in range(4):
        src=PUBLIC/f'forest-gift-{face+1}.mp4'
        encode(src,TEMPLATES/f'{face}.h264',2.5,840,CUES)
        # Ship only a short source intro and the original music/voice track at runtime.
        subprocess.run(['ffmpeg','-nostdin','-y','-v','error','-i',str(src),'-t','2.5',
            '-c:v','copy','-an',str(TEMPLATES/f'{face}.mp4')],check=True)
        if face==0:
            subprocess.run(['ffmpeg','-nostdin','-y','-v','error','-i',str(src),'-vn',
                '-c:a','copy',str(TEMPLATES/'bed.m4a')],check=True)

if __name__=='__main__':build()
