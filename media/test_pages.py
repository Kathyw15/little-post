"""Verify multipart upload, fallback and print output without paid calls."""
import io,json,os,base64,urllib.error
from email.parser import BytesParser
from email.policy import default
from unittest.mock import patch
from PIL import Image
import pages

def sample():
    body={'data':[{'b64_json':base64.b64encode(pages.REFERENCE.read_bytes()).decode()}]}
    return io.BytesIO(json.dumps(body).encode())

def error(code,param):
    msg=json.dumps({'error':{'code':code,'param':param,'message':'PRIVATE'}}).encode()
    return urllib.error.HTTPError('test',400,'bad request',{},io.BytesIO(msg))

def fields(req):
    msg=BytesParser(policy=default).parsebytes(b'Content-Type: '+req.get_header('Content-type').encode()+b'\r\n\r\n'+req.data)
    return [(part.get_param('name',header='content-disposition'),part.get_payload(decode=True)) for part in msg.iter_parts() if part.get_filename()]

def test_model():
    src=io.BytesIO()
    Image.new('RGB',(300,500),'blue').save(src,'JPEG')
    with patch.dict(os.environ,OPENAI_API_KEY='offline',PAGE_MODEL='gpt-image-1.5'),patch('urllib.request.urlopen',side_effect=[error('invalid_value','model'),sample()]) as provider:
        assert pages.drawing(src.getvalue()).startswith(b'\xff\xd8')
        assert provider.call_count==2
        for call,expected in zip(provider.call_args_list,['gpt-image-2.6-flare','gpt-image-2.5-flare']):
            req=call.args[0]
            assert b'name="model"\r\n\r\n'+expected.encode()+b'\r\n' in req.data
            assert len(fields(req))==2
    with patch.dict(os.environ,PAGE_MODEL=''):
        assert pages.page_model()=='gpt-image-2.6-flare'

def test_page():
    src=io.BytesIO()
    Image.new('RGB',(360,640),'orange').save(src,'JPEG')
    with patch.dict(os.environ,OPENAI_API_KEY='offline'),patch('urllib.request.urlopen',side_effect=[sample(),error('invalid_image_format','image'),sample(),error('billing_hard_limit_reached',None)]) as provider:
        jpeg=pages.drawing(src.getvalue())
        images=fields(provider.call_args.args[0])
        assert [k for k,_ in images]==['image[]','image[]']
        for _,data in images:
            im=Image.open(io.BytesIO(data))
            assert im.mode=='RGB' and im.format=='PNG'
        assert Image.open(io.BytesIO(images[0][1])).size==(360,640)
        image=Image.open(io.BytesIO(jpeg))
        assert image.size==(1275,1650) and image.mode=='RGB'
        assert image.convert('L').getextrema()==(0,255)
        pages.drawing(src.getvalue())
        assert [k for k,_ in fields(provider.call_args.args[0])]==['image']
        try:pages.drawing(src.getvalue())
        except pages.PageRejected:pass
        else:raise AssertionError('Expected rejection')
        assert provider.call_count==4

if __name__=='__main__':test_page();test_model()

def test_print_finishing():
    from PIL import ImageOps
    def encode(img):
        buf=io.BytesIO()
        img.save(buf,'PNG')
        return buf.getvalue()
    for path in sorted(pages.REFERENCE.parent.glob('*.png')):
        gray=Image.open(path).convert('L')
        reference=pages.finish_page(encode(gray))
        transparent=Image.new('RGBA',gray.size,'black')
        transparent.putalpha(ImageOps.invert(gray))
        assert pages.finish_page(encode(transparent))==reference
        assert pages.finish_page(encode(gray.point(lambda x:180+75*x/255)))==reference
    for bad in (b'bad',encode(Image.new('L',(300,500),255)),encode(Image.new('L',(300,500),0))):
        try:pages.finish_page(bad)
        except pages.PageInvalid:pass
        else:raise AssertionError('Invalid page accepted')

if __name__=='__main__':test_print_finishing()
