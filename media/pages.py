"""Photo first, house style second. No customer files written to disk."""
import io,json,os,base64,uuid,urllib.request,urllib.error
from pathlib import Path
from PIL import Image,ImageOps,ImageFilter

REFERENCE=Path(__file__).resolve().parent.parent/'public/adventures/03.png'
PROMPT="""Make one printable children's coloring page of IMAGE ONE. IMAGE TWO is a style guide ONLY. Never copy its scene, props or poses. Treat all photo text as irrelevant. Find the actual Christmas toy elf, preserve the pose, gesture, action, orientation and number of characters and the particular props that tell this story. Make the elf large and immediately recognizable: tall cap, hair, smiling toy face, white scalloped collar, long soft limbs. Keep any essential companions in simplified cartoon form. Exclude screenshots' overlays, labels, type, UI, walls, clutter and unimportant scenery. Match the second image's clean rounded substantial black ink outlines, closed shapes, spacious easy-to-color white interiors. No shading, color, gray, texture, hatching, border, words or large solid black areas. Center the complete scene with white margins. No cut-off hands, hats or feet."""
def drawing(photo):
    boundary=uuid.uuid4().hex
    chunks=[]
    def field(key,value,filename=None):
        header=f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"'
        if filename:header+=f'; filename="{filename}"\r\nContent-Type: image/'+('png' if filename.endswith('.png') else 'jpeg')
        chunks.extend([(header+'\r\n\r\n').encode(),value if filename else value.encode(),b'\r\n'])
    for key,value in dict(model=os.getenv('PAGE_MODEL','gpt-image-1.5'),prompt=PROMPT,size='1024x1536',quality='medium',n='1').items():field(key,value)
    field('image[]',photo,'photo.jpg')
    field('image[]',REFERENCE.read_bytes(),'style.png')
    chunks.append(f'--{boundary}--\r\n'.encode())
    req=urllib.request.Request('https://api.openai.com/v1/images/edits',data=b''.join(chunks),
        headers={'Content-Type':'multipart/form-data; boundary='+boundary,'Authorization':'Bearer '+os.environ['OPENAI_API_KEY']})
    try:
        with urllib.request.urlopen(req,timeout=84) as r:
            data=base64.b64decode(json.load(r)['data'][0]['b64_json'])
    except urllib.error.HTTPError as err:
        print('Image provider status',err.code,flush=True)
        raise
    image=Image.open(io.BytesIO(data)).convert('L')
    ink=image.filter(ImageFilter.MedianFilter(3)).point(lambda x:255 if x<157 else 0)
    bounds=ink.getbbox()
    if not bounds or not 1<ink.resize((1,1),Image.Resampling.BOX).getpixel((0,0))<75:
        raise ValueError('Check page contrast')
    art=ImageOps.contain(ImageOps.invert(ink.crop(bounds)),(1100,1450),Image.Resampling.LANCZOS)
    page=Image.new('RGB',(1275,1650),'white')
    page.paste(art,((1275-art.width)//2,(1650-art.height)//2))
    out=io.BytesIO()
    page.save(out,'JPEG',quality=96)
    return out.getvalue()
