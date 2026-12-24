"""Build once per voice, offline. Only the name is synthesized at order time."""
import os, tempfile, subprocess
from pathlib import Path
from service import voice, SPEAKER
BED=Path(__file__).with_name("forest-bed.m4a")

LINES = [[0.1,0.8,"Hey!"],[2.5,5.68,"I had so much fun exploring your house!"],[5.95,9.35,"And guess what I noticed? You’re on the nice list!"],[9.8,12,"So I’m sending you a special gift."],[12.23,15.43,"It’s a coloring book full of our adventures!"],[15.8,20,"Whenever you miss me, just open it up, and there I’ll be."],[20.45,25.28,"Now I’m off to the North Pole for my next adventure."],[25.9,28.5,"See you next Christmas!"]]

def build(speak=voice):
    folder=Path(os.getenv('TEMPLATES','templates'))
    folder.mkdir(exist_ok=True, parents=True)
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        out=Path(tmp)/'0.mp4'
        args=['ffmpeg','-v','error','-i',str(Path(__file__).parent/'forest.mp4')]
        filters=[]
        for i,(start,end,text) in enumerate(LINES,1):
            clip=Path(tmp)/f'{i}.mp3'
            clip.write_bytes(speak(text.split('] ')[-1]))
            args.extend(['-i',str(clip)])
            duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(clip)]))
            speed=max(1,duration/(end-start))
            if speed>1.55: raise ValueError(f'Record a shorter take for line {i}')
            filters.append(f'[{i}:a]atempo={speed},atrim=duration={end-start},adelay={round(start*1000)}:all=1[a{i}]')
        args.extend(['-i',str(BED)])
        filters.append(''.join(f'[a{i}]' for i in range(1,len(LINES)+1))+f'amix=inputs={len(LINES)}:normalize=0,apad=whole_dur=29,asetpts=N/SR/TB[words]')
        filters.append(f'[words][{len(LINES)+1}:a]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.96:level=false[a]')
        subprocess.run(args+['-filter_complex',';'.join(filters),'-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-ar','48000','-b:a','192k','-metadata','artist='+SPEAKER,'-movflags','+faststart',str(out)],check=True)
        # All four cuts share the same timing. Record each line only once.
        for face in range(1,4):
            src=Path(__file__).parent/f'forest-{face}.mp4'
            target=Path(tmp)/f'0-{face}.mp4'
            subprocess.run(['ffmpeg','-v','error','-i',str(src),'-i',str(out),
                            '-map','0:v','-map','1:a','-c','copy','-metadata','artist='+SPEAKER,
                            '-movflags','+faststart',str(target)],check=True)
        for video in Path(tmp).glob('*.mp4'):
            video.replace(folder/video.name)

if __name__=='__main__':build()
