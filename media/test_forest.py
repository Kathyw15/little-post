"""Offline test using a sample of the existing narration in place of the API."""
import io, json, os, subprocess, tempfile
from pathlib import Path
from unittest.mock import patch
import forest, service

def test_render():
    if not (forest.TEMPLATES/'3.h264').exists():forest.build()
    clip=subprocess.check_output(['ffmpeg','-v','error','-ss','2.60','-i',str(forest.TEMPLATES/'bed.m4a'),
        '-t','1.4','-ac','1','-ar','24000','-f','s16le','-'])
    with patch.dict(os.environ,OPENAI_API_KEY='dummy'),patch('urllib.request.urlopen',side_effect=[io.BytesIO(clip),io.BytesIO(clip)]) as mock:
        greeting=service.greet('ROH-zee')
        assert json.loads(mock.call_args.args[0].data)['input']=='Hey ROH-zee!'
        hi=service.greet('ROH-zee',1,2)
        assert service.STYLES[2] in json.loads(mock.call_args.args[0].data)['instructions']
        assert json.loads(mock.call_args.args[0].data)['input']=='Hi ROH-zee!'
        with tempfile.TemporaryDirectory() as tmp:
            for face in range(4):
                video=Path(tmp)/'out.mp4'
                video.write_bytes(service.render(face,'Rosie',[greeting,hi][face%2],face%2))
                info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(video)]))
                v,a=info['streams']
                assert v['nb_frames']=='900' and v['codec_name']=='h264'
                assert a['codec_name']=='aac' and float(a['duration'])==float(v['duration'])==37.5
                subprocess.run(['ffmpeg','-xerror','-v','error','-i',str(video),'-t','3.1','-f','null','-'],check=True)
        assert mock.call_count==2

if __name__=='__main__':test_render()
