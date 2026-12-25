"""Stateless private service. The Worker owns authorization and order storage."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import base64, hmac, io, json, os, subprocess, tempfile, threading, urllib.request, wave
from array import array
from pathlib import Path
from forest import encode, TEMPLATES

def pool(key, default):
    limit=int(os.getenv(key,str(default)))
    if not 1<=limit<=32:raise ValueError(key)
    return threading.BoundedSemaphore(limit)

pools={'/preview':threading.BoundedSemaphore(1),'/page':pool('PAGE_SLOTS',1),'/movie':pool('MOVIE_SLOTS',1),'/voice':pool('VOICE_SLOTS',2)}
RATE=48000

def pcm(wav):
    with wave.open(io.BytesIO(wav)) as f:
        if (f.getnchannels(),f.getsampwidth(),f.getframerate())!=(1,2,RATE) or not RATE*.28<=f.getnframes()<=RATE*2.23:
            raise ValueError('Invalid greeting duration or audio format')
        data=f.readframes(f.getnframes())
        if len(data)!=2*f.getnframes(): raise ValueError('Truncated audio')
        return data

def greet(spoken,tone=0):
    direction=('Warm and gentle with a soft downward cadence.' if not tone else 'Delighted and bouncy, with a lilting rise on the name.')
    payload={'model':'gpt-4o-mini-tts','voice':os.getenv('OPENAI_VOICE','echo'),
        'input':f'Hello, {spoken}!', 'response_format':'pcm',
        'instructions':'Say only the short greeting in American English. One bright, smiling, playful Christmas elf. Pronounce the name clearly. One fluid phrase under two seconds. '+direction}
    req=urllib.request.Request('https://api.openai.com/v1/audio/speech',
        data=json.dumps(payload).encode(),
        headers={'Authorization':'Bearer '+os.environ['OPENAI_API_KEY'],'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=25) as response:
        raw=response.read(240001)
    if len(raw)>240000 or len(raw)%2:raise ValueError('Invalid speech')
    samples=array('h',raw)
    # Trim only outer silence. Keep the pause between Hello and the name.
    peaks=[i for i,x in enumerate(samples) if abs(x)>220]
    if not peaks:raise ValueError('Silent audio')
    raw=samples[max(0,peaks[0]-1200):peaks[-1]+2401].tobytes()
    speed=max(1,len(raw)/(48000*2.17))
    if speed>1.28:raise ValueError('Try a shorter pronunciation')
    pitch=float(os.getenv('ELF_PITCH','1.40'))
    filters=(f'rubberband=pitch={pitch}:tempo={speed}:formant=shifted:pitchq=quality,'
             'highpass=f=145,loudnorm=I=-17:TP=-2:LRA=8,aresample=48000')
    data=subprocess.run(['ffmpeg','-v','error','-f','s16le','-ar','24000','-ac','1','-i','pipe:0',
        '-af',filters,'-f','s16le','pipe:1'],input=raw,capture_output=True,check=True,timeout=12).stdout
    output=io.BytesIO()
    with wave.open(output,'wb') as f:
        f.setparams((1,2,RATE,0,'NONE','NONE'))
        f.writeframes(data)
    greeting=output.getvalue()
    pcm(greeting)
    return greeting

def render(face,name,greeting):
    data=pcm(greeting)
    with tempfile.TemporaryDirectory() as tmp:
        head=Path(tmp)/'intro.h264'
        encode(TEMPLATES/f'{face}.mp4',head,0,60,[(.12,2.40,f'Hello, {name}!')])
        out=Path(tmp)/'gift.mp4'
        src=f"concat:{head}|{TEMPLATES / (str(face)+'.h264')}"
        audio=('[2:a]adelay=140:all=1,pan=stereo|c0=c0|c1=c0[hello];'
               '[1:a][hello]amix=inputs=2:duration=first:normalize=0,'
               'alimiter=limit=0.97:level=false:latency=1[sound]')
        subprocess.run(['ffmpeg','-v','error','-r','24','-f','h264','-i',src,
            '-i',str(TEMPLATES/'bed.m4a'),'-f','s16le','-ac','1','-ar',str(RATE),'-i','pipe:0',
            '-filter_complex',audio,'-map','0:v:0','-map','[sound]','-c:v','copy','-c:a','aac',
            '-b:a','192k','-ar','48000','-t','37.5','-movflags','+faststart',str(out)],
            input=data,check=True,timeout=40)
        frames=subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries',
             'stream=nb_frames','-of','csv=p=0',str(out)],timeout=5)
        if int(frames)!=900:raise RuntimeError('Incomplete video')
        return out.read_bytes()

def valid(text,limit):
    return isinstance(text,str) and text.isprintable() and 0<len(text.strip())<=limit

class Service(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path!='/healthz':return self.send_error(404)
        self.send_response(204)
        self.end_headers()

    def do_POST(self):
        if not hmac.compare_digest(self.headers.get('Authorization','').encode(),('Bearer '+os.environ['MEDIA_TOKEN']).encode()):
            return self.send_error(403)
        if self.path not in ('/voice','/movie','/page','/preview','/capabilities'):return self.send_error(404)
        slots=pools.get(self.path)
        if slots and not slots.acquire(False):return self.send_error(429)
        try:
            self.connection.settimeout(12)
            length=int(self.headers.get('Content-Length','0'))
            if not 0<length<=(2500000 if self.path in ('/page','/preview') else 310000):return self.send_error(413)
            raw=self.rfile.read(length)
            if self.path in ('/page','/preview'):
                from pages import drawing,preview,PageRejected,PageInvalid
                if not raw.startswith(b'\xff\xd8'):return self.send_error(400)
                try:data,mime=(preview if self.path=='/preview' else drawing)(raw),'image/jpeg'
                except PageInvalid as exc:
                    print('Page processing failed:',str(exc),flush=True)
                    return self.send_error(422,'Page processing failed')
                except PageRejected:return self.send_error(424,'Illustration provider rejected request')
            elif self.path=='/capabilities':
                data,mime=b'{"illustration":true}','application/json'
            else:
                body=json.loads(raw)
            if self.path=='/voice':
                if not valid(body['spoken'],36):return self.send_error(400)
                data,mime=greet(body['spoken'],body.get('tone',0)),'audio/wav'
            elif self.path=='/movie':
                if type(body['face']) is not int or body['face'] not in range(4) or not valid(body['name'],22):
                    return self.send_error(400)
                data=render(body['face'],body['name'],base64.b64decode(body['greeting'],validate=True))
                mime='video/mp4'
            self.send_response(200)
            self.send_header('Content-Type',mime)
            self.send_header('Content-Length',str(len(data)))
            self.send_header('Cache-Control','no-store')
            self.end_headers()
            self.wfile.write(data)
        except (ValueError,wave.Error,EOFError,TypeError):self.send_error(422)
        except urllib.error.HTTPError as exc:self.send_error(429 if exc.code==429 else 502)
        except Exception as exc:self.send_error(502,type(exc).__name__)
        finally:
            if slots:slots.release()

if __name__=='__main__':
    if len(os.environ.get('MEDIA_TOKEN',''))<32 or not os.getenv('OPENAI_API_KEY'):
        raise RuntimeError('Set MEDIA_TOKEN and OPENAI_API_KEY')
    ThreadingHTTPServer(('0.0.0.0',int(os.getenv('PORT','8080'))),Service).serve_forever()
