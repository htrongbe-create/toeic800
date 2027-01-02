from PIL import Image,ImageDraw
import io,zipfile,json,subprocess,tempfile
m={'format':'toeic-personal-v1','id':'prep-'+'a'*16,'title':'Synthetic 200 question sample','pageCount':4,'pages':[],'chapters':[{'title':'Listening','start':1,'end':1,'kind':'listening','unit':1},{'title':'Reading','start':2,'end':3,'kind':'reading','unit':1},{'title':'Key','start':4,'end':4,'kind':'answers','unit':0}],'tracks':[{'id':f'01-{i:02d}','path':f'tracks/01-{i:02d}.mp3'} for i in range(1,55)],'keyPages':[4]}
items=[]
for q in range(1,201):
 part=1 if q<=6 else 2 if q<=31 else 3 if q<=70 else 4 if q<=100 else 5 if q<=130 else 6 if q<=146 else 7
 row={'q':q,'part':part,'page':1 if q<=100 else 2 if q<=130 else 3,'choices':3 if part==2 else 4,'key':'B','keyPage':4}
 if q<=100:row['track']=f'01-{q if q<=31 else 32+(q-32)//3:02d}'
 if q>130:row['contextPage']=2
 items.append(row)
m['questionSets']=[{'id':'T01','title':'Synthetic 200 questions','items':items}]
with zipfile.ZipFile('strict-fixture.zip','w',compression=zipfile.ZIP_STORED) as z:
 for n in range(1,5):
  p={'num':n,'image':f'pages/{n:03}.jpg','ocr':f'ocr/{n:03}.txt','label':str(n),'tracks':[]};m['pages'].append(p)
  im=Image.new('RGB',(700,1000),'white');ImageDraw.Draw(im).text((30,30),f'Synthetic exam page {n}',fill='black');bb=io.BytesIO();im.save(bb,format='JPEG');z.writestr(p['image'],bb.getvalue());z.writestr(p['ocr'],'Synthetic page')
 with tempfile.NamedTemporaryFile(suffix='.mp3') as f:
  subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','sine=frequency=400:duration=4','-codec:a','libmp3lame',f.name],check=True)
  for t in m['tracks']:z.write(f.name,t['path'])
 z.writestr('manifest.json',json.dumps(m))
