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

if __name__=='__main__':test_page()
