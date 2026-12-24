"""Build once per voice, offline. Only the name is synthesized at order time."""
import os, tempfile, subprocess
from pathlib import Path
from service import voice, SPEAKER
BED=Path(__file__).with_name("forest-bed.m4a")

LINES = [[0.12,0.85,"[cheerful] Hey,"],[2.5,4.4,"It's me, your elf!"],[4.8,10.3,"[smiling, conspiratorial] You know my favorite part of Christmas? Hearing you giggle when you found me."],[10.8,16.9,"[delighted] So I tucked our adventures inside this little book. Now you get to color them in!"],[17.5,24.7,"[tender] Tonight, I'm flying home to the North Pole. Whenever you miss me, just turn a page."],[25,28.5,"[soft, affectionate] Merry Christmas, my little friend!"]]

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
        out.replace(folder/'0.mp4')

if __name__=='__main__':build()
