import service, forest, subprocess, tempfile, os
from pathlib import Path
from unittest.mock import patch
from io import BytesIO

def test_render():
    film=Path(__file__).resolve().parents[1]/'public/forest.mp4'
    clip=subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(film),'-t','0.8','-vn','-f','mp3','-'])
    with tempfile.TemporaryDirectory() as t,patch.dict(os.environ,OPENAI_API_KEY='dummy',TEMPLATES=t),patch.object(forest,'__file__',str(film)),patch('urllib.request.urlopen',side_effect=lambda req,timeout:BytesIO(clip)) as mock:
        forest.build()
        assert mock.call_count==len(forest.LINES)
        for name in ('0','0-1','0-2','0-3'):
            movie=Path(t)/(name+'.mp4')
            speaker=subprocess.check_output(['ffprobe','-v','error','-show_entries','format_tags=artist','-of','default=nw=1:nk=1',str(movie)],text=True)
            assert speaker.strip()==service.SPEAKER
        out=service.render(Path(t)/'0.mp4',service.voice('Hey!'))
        assert out[4:8]==b'ftyp'
        assert mock.call_count==len(forest.LINES)+1

if __name__=='__main__':test_render()
