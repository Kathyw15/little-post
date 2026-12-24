"""Private renderer. Body audio has a silent slot for the name at NAME_START."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import hmac,json,os,subprocess,tempfile,threading,urllib.request,urllib.parse
from pathlib import Path

slots=threading.BoundedSemaphore(2)
SPEAKER=os.getenv('OPENAI_VOICE','coral')
def voice(text,speaker=SPEAKER):
    payload={'model':'gpt-4o-mini-tts','voice':speaker,
             'input':text, 'response_format':'mp3',
             'instructions':'Speak only the supplied words in American English as a cheerful Christmas elf. Bright, gentle, intimate, smiling and natural. If given a single name, call it out warmly and briefly.'}
    req=urllib.request.Request('https://api.openai.com/v1/audio/speech',
        data=json.dumps(payload).encode(),
        headers={'Authorization':'Bearer '+os.environ['OPENAI_API_KEY'],'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=25) as response:
        return response.read(2000000)

def render(src,audio):
    offset=int(os.getenv('NAME_START_MS','900'))
    window=float(os.getenv('NAME_WINDOW','1.4'))
    with tempfile.TemporaryDirectory() as tmp:
        speech=Path(tmp)/'name.mp3'
        speech.write_bytes(audio)
        out=Path(tmp)/'gift.mp4'
        duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(speech)],timeout=6))
        if not 0<duration<=window*1.5:
            raise ValueError('Name too long')
        mix=f'[1:a]atempo={max(1,duration/window)},adelay={offset}:all=1[name];[0:a][name]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95:level=false[sound]'
        subprocess.run(['ffmpeg','-loglevel','error','-i',str(src),'-i',str(speech),'-filter_complex',mix,
            '-map','0:v:0','-map','[sound]','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',str(out)],timeout=50,check=True)
        return out.read_bytes()

class Service(BaseHTTPRequestHandler):
    def do_POST(self):
        if not hmac.compare_digest(self.headers.get('Authorization',''),'Bearer '+os.environ['MEDIA_TOKEN']):
            return self.send_error(403)
        if self.path not in ('/voice','/movie') or not 0<int(self.headers.get('Content-Length','0'))<=1024:
            return self.send_error(400)
        if not slots.acquire(False):return self.send_error(429)
        try:
            body=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
            name=body['name'].strip()
            scene,face=int(body['scene']),int(body['face'])
            if not 1<=len(name)<=36 or face not in range(4) or scene not in range(3):
                return self.send_error(400)
            src=Path(os.environ.get('TEMPLATES','templates'))/f'{scene}-{face}.mp4'
            if not src.is_file():src=src.parent/f'{scene}.mp4'
            if self.path=='/movie' and not src.is_file():return self.send_error(503)
            speaker=SPEAKER
            if scene==0 and src.is_file():
                speaker=subprocess.check_output(['ffprobe','-v','error','-show_entries','format_tags=artist','-of','default=nw=1:nk=1',str(src)],timeout=6,text=True).strip()
                if not speaker:return self.send_error(503)
            data=voice(name+'!',speaker)
            if self.path=='/movie':data=render(src,data)
            self.send_response(200)
            self.send_header('Content-Type','audio/mpeg' if self.path=='/voice' else 'video/mp4')
            self.send_header('Content-Length',str(len(data)))
            self.send_header('Cache-Control','no-store')
            self.end_headers()
            self.wfile.write(data)
        except Exception:
            self.send_error(502)
        finally:
            slots.release()
if __name__=='__main__':
    if len(os.environ.get('MEDIA_TOKEN',''))<32:raise RuntimeError('Missing renderer token')
    ThreadingHTTPServer(('0.0.0.0',int(os.getenv('PORT','8080'))),Service).serve_forever()
