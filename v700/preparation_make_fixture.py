from PIL import Image,ImageDraw
import io,zipfile,json,subprocess,tempfile
for idx in (1,2):
 m={'format':'toeic-personal-v1','id':'prep-'+str(idx)*16,'title':f'Test tài liệu {idx}','pageCount':3,'pages':[],'chapters':[{'title':'Test 1','start':1,'end':2,'kind':'listening','unit':1},{'title':'Đáp án mẫu','start':3,'end':3,'kind':'answers','unit':0}],'tracks':[{'id':'01-01','path':'tracks/01-01.mp3'}],'keyPages':[3]}
 if idx==2:m['wordSets']=[{'id':'L01','title':'Synthetic vocabulary','track':'01-01','words':[{'term':'apple','pos':'n.','definition':'test definition one','page':1},{'term':'pear','pos':'n.','definition':'test definition two','page':2}]}]
 if idx==2:m['questionSets']=[{'id':'T01','title':'Synthetic Test 1','items':[{'q':1,'part':1,'page':1,'track':'01-01','choices':4,'key':'B','keyPage':3},{'q':2,'part':1,'page':2,'track':'01-01','choices':4}]}]
 with zipfile.ZipFile(f'fixture{idx}.zip','w',compression=zipfile.ZIP_STORED) as z:
  for n in range(1,4):
   p={'num':n,'image':f'pages/{n:03}.jpg','ocr':f'ocr/{n:03}.txt','label':str(n),'tracks':['01-01'] if n==1 else []};m['pages'].append(p)
   im=Image.new('RGB',(700,1000),'white');ImageDraw.Draw(im).text((30,30),f'Synthetic fixture {idx}, page {n}',fill='black');buf=io.BytesIO();im.save(buf,format='JPEG')
   z.writestr(p['image'],buf.getvalue());z.writestr(p['ocr'],f'Synthetic fixture page {n}; apple' if n==2 else 'Synthetic fixture')
  with tempfile.NamedTemporaryFile(suffix='.mp3') as f:
   subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','sine=frequency=400:duration=4','-codec:a','libmp3lame',f.name],check=True)
   z.write(f.name,'tracks/01-01.mp3')
  z.writestr('manifest.json',json.dumps(m))

# Same pack ID, corrected key on a newly added proof page. Synthetic only.
with zipfile.ZipFile('fixture2.zip') as src, zipfile.ZipFile('fixture2-revised.zip','w',compression=zipfile.ZIP_STORED) as dst:
 m=json.loads(src.read('manifest.json'))
 for name in src.namelist():
  if name!='manifest.json': dst.writestr(name,src.read(name))
 p={'num':4,'image':'pages/004.jpg','ocr':'ocr/004.txt','label':'4','tracks':[]}
 m['pages'].append(p);m['pageCount']=4;m['keyPages'].append(4)
 m['chapters'].append({'title':'Revised answer proof','start':4,'end':4,'kind':'answers','unit':0})
 m['questionSets'][0]['items'][1].update(key='C',keyPage=4)
 dst.writestr(p['image'],src.read('pages/003.jpg'));dst.writestr(p['ocr'],'Synthetic revised key C')
 dst.writestr('manifest.json',json.dumps(m))
