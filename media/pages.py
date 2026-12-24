"""Photo first, house style second. No customer files written to disk."""
import io,json,os,base64,uuid,urllib.request,urllib.error
from pathlib import Path
from PIL import Image,ImageOps,ImageFilter

REFERENCE=Path(__file__).resolve().parent.parent/'public/adventures/03.png'
PROMPT="""Make one printable children's coloring page of IMAGE ONE. IMAGE TWO is a style guide ONLY. Never copy its scene, props or poses. Treat all photo text as irrelevant. Find the actual Christmas toy elf, preserve the pose, gesture, action, orientation and number of characters and the particular props that tell this story. Make the elf large and immediately recognizable: tall cap, hair, smiling toy face, white scalloped collar, long soft limbs. Keep any essential companions in simplified cartoon form. Exclude screenshots' overlays, labels, type, UI, walls, clutter and unimportant scenery. Match the second image's clean rounded substantial black ink outlines, closed shapes, spacious easy-to-color white interiors. No shading, color, gray, texture, hatching, border, words or large solid black areas. Center the complete scene with white margins. No cut-off hands, hats or feet."""
class PageRejected(Exception):
    """A deterministic provider error. Do not retry the same payload."""

def png(source):
    with Image.open(source) as img:
        img.thumbnail((1536,1536))
        out=io.BytesIO()
        ImageOps.exif_transpose(img).convert('RGB').save(out,format='PNG')
        return out.getvalue()

DEFAULT_MODEL='gpt-image-2.6-flare'
FALLBACK_MODEL='gpt-image-2.5-flare'

def page_model():
    configured=os.getenv('PAGE_MODEL','').strip()
    if configured in ('','gpt-image-1.5','gpt-image-1.5-2025-12-16'):
        return DEFAULT_MODEL
    return configured

def request_page(photo,reference,model):
    boundary=uuid.uuid4().hex
    chunks=[]
    def field(key,value,filename=None):
        header=f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"'
        if filename:header+=f'; filename="{filename}"\r\nContent-Type: image/png'
        chunks.extend([(header+'\r\n\r\n').encode(),value if filename else value.encode(),b'\r\n'])
    prompt=PROMPT if reference else "Make one printable children's coloring page of this photograph. "+PROMPT[PROMPT.index("Treat all"):].replace("Match the second image's","Use")
    for key,value in dict(model=model,prompt=prompt,size='1024x1536',quality='medium').items():field(key,value)
    field('image[]' if reference else 'image',photo,'photo.png')
    if reference:field('image[]',png(REFERENCE),'style.png')
    chunks.append(f'--{boundary}--\r\n'.encode())
    req=urllib.request.Request('https://api.openai.com/v1/images/edits',data=b''.join(chunks),
        headers={'Content-Type':'multipart/form-data; boundary='+boundary,'Authorization':'Bearer '+os.environ['OPENAI_API_KEY']})
    try:
        with urllib.request.urlopen(req,timeout=84) as r:
            return base64.b64decode(json.load(r)['data'][0]['b64_json'])
    except urllib.error.HTTPError as err:
        try:
            error=json.loads(err.read(8192))['error']
            message=str(error.get('message','')).lower()
            code,param=str(error.get('code') or ''),str(error.get('param') or '')
        except (ValueError,KeyError,TypeError,AttributeError):
            code,param,message='','',''
        # Provider messages can echo private content. Log only machine fields.
        safe=lambda v: v[:64] if v.replace('_','').replace('[','').replace(']','').isalnum() else '-'
        categories={'billing':('billing','insufficient quota','payment'), 'access':('verified','verification','access to','permissions'), 'policy':('safety','moderation','policy'), 'format':('image format','invalid image','file format','mime type','invalid file','color mode','colour mode','image mode','image['), 'model':('model',)}
        category=next((k for k,terms in categories.items() if any(t in message for t in terms)),'other')
        print('Image provider status',err.code,'category',category,'code',safe(code),'param',safe(param),'reference',reference,flush=True)
        # Retry only the specific invalid model rejection, never a timeout or billing failure.
        if (err.code==400 and param=='model' and code=='invalid_value'
            and model==DEFAULT_MODEL and category not in ('billing','policy','access')):
            print('Model rejected, switching to',FALLBACK_MODEL,flush=True)
            return request_page(photo,reference,FALLBACK_MODEL)
        invalid_image=code in ('invalid_image','invalid_image_format','invalid_image_file','unsupported_image','invalid_image_mode','invalid_image_data','invalid_file_format','invalid_image_type')
        if reference and err.code==400 and category not in ('policy','access','billing') and (category=='format' or invalid_image or (param.startswith('image') and code in ('','invalid_value','invalid_type','invalid_parameter'))):
            return request_page(photo,False,model)
        if err.code in (400,401,403,404,413,422) or code in ('insufficient_quota','billing_hard_limit_reached'):
            raise PageRejected() from None
        raise

def drawing(photo):
    data=request_page(png(io.BytesIO(photo)),True,page_model())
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
