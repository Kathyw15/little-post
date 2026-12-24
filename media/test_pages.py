"""Exercise provider request and page finishing with an existing sample, offline."""
import io,json,os,base64
from unittest.mock import patch
from PIL import Image
import pages

def sample_page():
    style=pages.REFERENCE.read_bytes()
    response=io.BytesIO(json.dumps({'data':[{'b64_json':base64.b64encode(style).decode()}]}).encode())
    with patch.dict(os.environ,OPENAI_API_KEY='offline'),patch('urllib.request.urlopen',return_value=response) as provider:
        jpeg=pages.drawing(b'example-photo')
        request=provider.call_args.args[0]
        assert request.data.index(b'example-photo')<request.data.index(style)
        assert request.data.count(b'name="image[]"')==2
        image=Image.open(io.BytesIO(jpeg))
        assert image.size==(1275,1650) and image.mode=='RGB'
        assert image.convert('L').getextrema()==(0,255)
        return jpeg

def test_page():
    sample_page()

if __name__=='__main__':test_page()
