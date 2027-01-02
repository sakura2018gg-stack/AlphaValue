"""PWA canvas normalization using the existing original logo; no new brand drawing.
Original files are read-only. Same-background padding and uniform scaling only.
"""
from pathlib import Path
from PIL import Image
import json,hashlib,math
source=Path('assets/brand/original/icon-512-before-T01.png');original=source.read_bytes();im=Image.open(source).convert('RGBA');out={}
for size in [192,512]:
 inner=round(size*.78125);tile=im.resize((inner,inner),Image.Resampling.LANCZOS);canvas=Image.new('RGBA',(size,size),im.getpixel((0,0)));canvas.alpha_composite(tile,((size-inner)//2,(size-inner)//2));canvas.save(str(size)+'.png')
 bg=canvas.getpixel((0,0));points=[(x,y) for y in range(size) for x in range(size) if sum(abs(a-b) for a,b in zip(canvas.getpixel((x,y))[:3],bg[:3]))>120];radius=max(math.hypot(x-size/2,y-size/2) for x,y in points);assert radius<=size*.4
 out[str(size)]={'source':str(source),'sourceSHA256':hashlib.sha256(original).hexdigest(),'outputSHA256':hashlib.sha256(Path(str(size)+'.png').read_bytes()).hexdigest(),'uniformScale':inner/512,'innerCanvas':inner,'foregroundRadius':radius,'safeRadius':size*.4,'safeCirclePassed':True,'purpose':'maskable' if size==512 else 'any'}
assert source.read_bytes()==original
Path('qa/opening-lift/icons.json').write_text(json.dumps(out,indent=2)+'\n')
