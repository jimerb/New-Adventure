import json, math, heapq, base64, html, collections, pathlib, zipfile
import numpy as np
from scipy.ndimage import label, binary_dilation

ROOT=pathlib.Path(__file__).parent
OUT=ROOT/'deliverables'; OUT.mkdir(exist_ok=True)
SOURCE=json.loads((ROOT/'rooms.json').read_text(encoding='utf-8-sig'))['rooms']
SRC={r['id']:r for r in SOURCE}
W,H=405,465
floors=np.zeros((2,H,W),dtype=bool)
region=np.full((2,H,W),'',dtype=object)
owned=np.zeros((2,H,W),dtype=bool)
rooms=[]; links=[]; cuts=[]; obstacles=[]; items=[]; stairs=[]
COLORS={'black':'#66527d','blue':'#436dc0','yellow':'#bb921e','white':'#9b79ac','dark':'#58756f','surface':'#759b60','secret':'#b15599','new':'#3d9095'}
FILL={'black':'#f0eaf5','blue':'#e9f0fb','yellow':'#fff5cb','white':'#f3edf8','dark':'#e6f0eb','surface':'#f1f4e9','secret':'#fae6f5','new':'#e7f5f3'}

def components(a): return label(a, np.array([[0,1,0],[1,1,1],[0,1,0]]))

def cheapest_to(a,start,targets):
    hh,ww=a.shape; dist={start:0}; prev={}; q=[(0,start)]
    while q:
        d,p=heapq.heappop(q)
        if d!=dist[p]: continue
        if p in targets:
            route=[p]
            while p!=start:p=prev[p];route.append(p)
            return route
        x,y=p
        for nx,ny in [(x+1,y),(x-1,y),(x,y+1),(x,y-1)]:
            if not(0<nx<ww-1 and 0<ny<hh-1):continue
            nd=d+(1 if a[ny,nx] else 25)
            if nd<dist.get((nx,ny),1e12):
                dist[nx,ny]=nd;prev[nx,ny]=(x,y);heapq.heappush(q,(nd,(nx,ny)))
    raise RuntimeError('No repair path')

def repair_room(a):
    before=a.copy()
    while True:
        labs,n=components(a)
        if n<=1:break
        counts=np.bincount(labs.ravel()); counts[0]=0; main=int(counts.argmax())
        targets={(int(x),int(y)) for y,x in zip(*np.where(labs==main))}
        others=[i for i in range(1,n+1) if i!=main]
        i=max(others,key=lambda v:counts[v]); yy,xx=np.where(labs==i)
        # Start at the component cell nearest the main component's centroid.
        tx,ty=np.mean(list(targets),axis=0);idx=np.argmin((xx-tx)**2+(yy-ty)**2)
        path=cheapest_to(a,(int(xx[idx]),int(yy[idx])),targets)
        for x,y in path:
            a[y,x]=True
            if x+1<a.shape[1]-1:a[y,x+1]=True
    return [(int(x),int(y)) for y,x in zip(*np.where(a & ~before))]

def add_room(id,title,x,y,group,source=None,level=0,w=40,h=21):
    if source:
        a=np.repeat(np.array([[c=='.' for c in row] for row in SRC[source]['walls']]),3,axis=0)
        a[[0,-1],:]=False;a[:,[0,-1]]=False
        sealed=a.copy(); changed=repair_room(a)
        for xx,yy in changed:cuts.append({'room':id,'level':level,'x':x+xx,'y':y+yy,'reason':'Join isolated source lane after removing screen-wrap exits'})
    else:
        a=np.ones((h,w),dtype=bool);a[[0,-1],:]=False;a[:,[0,-1]]=False;sealed=a.copy()
    r={'id':id,'title':title,'source_room':source,'group':group,'level':level,'x':x,'y':y,'w':w,'h':h,'ceiling_m':4.2 if group in ['black','white','dark','yellow','secret'] else None,'doors':[],'source_floor_cells':int(sealed.sum()),'repair_cells':int((a & ~sealed).sum())}
    rooms.append(r);floors[level,y:y+h,x:x+w]=a;owned[level,y:y+h,x:x+w]=True;region[level,y:y+h,x:x+w]=group
    return r

def findroom(id):return next(r for r in rooms if r['id']==id)

def carve(points,level=0,width=3,group='new',id=None,reason='Physical connector',ends=None):
    cells=set();rad=width//2
    for (x1,y1),(x2,y2) in zip(points,points[1:]):
        assert x1==x2 or y1==y2,(id,points)
        for x in range(min(x1,x2),max(x1,x2)+1):
            for y in range(min(y1,y2),max(y1,y2)+1):
                for yy in range(y-rad,y+rad+1):
                    for xx in range(x-rad,x+rad+1):
                        floors[level,yy,xx]=True;owned[level,yy,xx]=True
                        if not region[level,yy,xx]:region[level,yy,xx]=group
                        cells.add((xx,yy))
    if id:links.append({'id':id,'level':level,'points':points,'width_m':width,'ends':ends or [],'reason':reason,'type':'corridor'})

def door(id,side,offset=None):
    r=findroom(id);x,y,w,h,L=[r[k] for k in ['x','y','w','h','level']]
    off=offset if offset is not None else (w//2 if side in ['N','S'] else h//2)
    lx,ly={'N':(off,0),'S':(off,h-1),'W':(0,off),'E':(w-1,off)}[side]
    px,py=max(1,min(w-2,lx)),max(1,min(h-2,ly))
    a=floors[L,y:y+h,x:x+w].copy()
    targets={(int(xx),int(yy)) for yy,xx in zip(*np.where(a))}
    path=cheapest_to(a,(px,py),targets)
    path += [(lx,ly)]
    for xx,yy in path:
        for dx in [-1,0,1]:
            for dy in [-1,0,1]:
                xxx,yyy=xx+dx,yy+dy
                if 0<=xxx<w and 0<=yyy<h:
                    if not floors[L,y+yyy,x+xxx]:cuts.append({'room':id,'level':L,'x':x+xxx,'y':y+yyy,'reason':'Align a physical doorway'})
                    floors[L,y+yyy,x+xxx]=True
    p=(x+lx,y+ly);r['doors'].append({'side':side,'point':p});return p

def connect(id,a,sa,b,sb,via=None,level=0,oa=None,ob=None,reason='Preserved regional adjacency'):
    p=door(a,sa,oa);q=door(b,sb,ob)
    if via is None:
        via=[] if p[0]==q[0] or p[1]==q[1] else [(p[0],q[1])]
    carve([p]+via+[q],level,group=findroom(a)['group'],id=id,ends=[a,b],reason=reason)

# Castle interiors retain the supplied composite's quadrant order.
for id,src,x,y in [('B13','13',20,20),('B14','14',70,20),('B15','15',20,55),('B16','16',70,55)]:add_room(id,'Black maze '+src,x,y,'black',src)
add_room('BH','Black entrance hall',70,90,'black','1B')
add_room('BG','Black gatehouse',80,111,'black',w=20,h=12)
connect('B01','B13','E','B14','W')
connect('B02','B13','S','B15','N')
connect('B03','B14','S','B16','N')
connect('B04','B15','E','B16','W')
connect('B05','B14','N','B15','W',[(90,10),(10,10),(10,65)],reason='New northern return gallery preserves 14–15 adjacency without a crossing')
connect('B07','B16','S','BH','N')
connect('B08','BH','S','BG','N')

# Sixth black adjacency: two real stair flights and a physically lower tunnel.
def landing(roomid,point,id,lowerpoint):
    r=findroom(roomid); x,y=point
    a=floors[0,r['y']:r['y']+r['h'],r['x']:r['x']+r['w']].copy()
    targets={(int(xx),int(yy)) for yy,xx in zip(*np.where(a))}
    p=cheapest_to(a,(x-r['x'],y-r['y']),targets)
    for xx,yy in p:carve([(r['x']+xx,r['y']+yy),(r['x']+xx,r['y']+yy)],group='black')
    stairs.append({'id':id,'upper':[0,*point],'lower':[1,*lowerpoint],'rise_m':5.2,'run_m':8,'width_m':3,'description':'Continuous roofed stair flight; no teleport; 29 risers, approximately 179mm each'})
landing('B13',(40,29),'ST-B1',(40,37))
landing('B16',(90,66),'ST-B2',(90,58))
carve([(40,37),(40,48),(90,48),(90,58)],1,id='B06',ends=['B13','B16'],reason='Preserve 13–16 adjacency under the upper passages; solid ceiling prevents a junction')

# Blue rooms keep the supplied vertical spine and side wings.
for id,src,x,y in [('L04','04',70,150),('L07','07',70,185),('L06','06',70,220),('L05','05',20,220),('L08','08',120,185)]:add_room(id,'Blue labyrinth '+src,x,y,'blue',src)
connect('L01','L04','S','L07','N')
connect('L02','L07','S','L06','N')
connect('L03','L07','E','L08','W')
connect('L04','L05','E','L06','W')
connect('L05','L04','W','L05','N',[(40,160)],reason='New west gallery turns the original 04–05 wrap into a physical route')
connect('L06','L05','S','L08','S',[(40,255),(140,255)],reason='South return gallery preserves 05–08 connection; intentional forecourt junction with the exit to the road')
connect('T-B','BG','S','L04','N',reason='Continuous castle approach with a locked black portcullis')

# Home castle and the horizontal outside road.
add_room('Y12','Yellow return hall',210,190,'yellow','12',w=40,h=21)
add_room('YG','Yellow gatehouse',220,211,'yellow',w=20,h=20)
connect('Y01','Y12','S','YG','N')
carve([(5,270),(353,270)],width=7,group='surface',id='T-ROAD',reason='Continuous exterior road replaces adjacent screen boundaries')
p=door('YG','S');carve([p,(230,270)],group='surface',id='T-Y',ends=['YG','road'])
p=door('L06','S');carve([p,(90,270)],group='blue',id='T-LS',ends=['L06','road'],reason='Main maze exit; crossing at y255 is an intentional open forecourt')
p=door('L08','E');carve([p,(175,195),(175,270)],group='blue',id='T-LE',ends=['L08','road'],reason='East gallery reconnects the blue labyrinth to the exterior road')

# White loop in supplied order 17,18 / 19,1A. Entrance remains 1A.
for id,src,x,y in [('W17','17',145,300),('W18','18',195,300),('W19','19',145,335),('W1A','1A',195,335)]:add_room(id,'White maze '+src,x,y,'white',src)
connect('W01','W17','E','W18','W')
connect('W02','W17','S','W19','N')
connect('W03','W18','S','W1A','N')
connect('W04','W19','E','W1A','W')
add_room('WG','White gatehouse',205,365,'white',w=20,h=16)
connect('W05','W1A','S','WG','N')
p=door('WG','S');carve([p,(215,415)],group='surface',id='T-W',ends=['WG','south-road'])
carve([(130,270),(130,415),(345,415)],group='surface',width=5,id='T-WEST',reason='New western causeway provides a normal return journey outside the white castle')

# Dark labyrinth is underground, OUTSIDE the white castle's locked interior.
for id,src,x,y in [('D0A','0A',300,300),('D09','09',300,335),('D0B','0B',300,370)]:add_room(id,'Dark labyrinth '+src,x,y,'dark',src,level=1)
connect('D01','D0A','S','D09','N',level=1)
connect('D02','D09','S','D0B','N',level=1)
connect('D03','D0A','E','D09','E',[(350,310),(350,345)],level=1,reason='New side return passage keeps a second local route between 0A and 09')
p=door('D0A','N');carve([p,(320,290)],1,group='dark',id='D04',ends=['D0A','ST-D1'])
carve([(320,270),(320,282)],0,group='surface',id='T-DN',ends=['road','ST-D1'])
stairs.append({'id':'ST-D1','upper':[0,320,282],'lower':[1,320,290],'rise_m':5.2,'run_m':8,'width_m':3,'description':'North descent into catacombs'})
p=door('D0B','S');carve([p,(320,400)],1,group='dark',id='D05',ends=['D0B','ST-D2'])
carve([(320,408),(320,415)],0,group='surface',id='T-DS',ends=['ST-D2','south-road'])
stairs.append({'id':'ST-D2','upper':[0,320,408],'lower':[1,320,400],'rise_m':5.2,'run_m':8,'width_m':3,'description':'South ascent to the white castle approach'})

# Bonus chambers. A short physical crack wall replaces the secret-screen seam.
add_room('SEC','Creator chamber',355,255,'secret',w=36,h=30)
p=door('SEC','W',15);carve([(353,270),p],group='secret',id='T-SECRET',ends=['road','SEC'])
add_room('MAG','Magnet vault',205,430,'surface',w=30,h=20)
p=door('MAG','N');carve([p,(220,415)],group='surface',id='T-MAG',ends=['south-road','MAG'])

def obstacle(id,kind,cells,requires,title,group,notes):
    o={'id':id,'kind':kind,'cells':[[int(l),int(x),int(y)] for l,x,y in cells],'requires':requires,'title':title,'group':group,'height_m':{'L':1.8,'H':.45,'G':4.2,'S':4.2}[kind],'thickness_m':1.0,'notes':notes}
    for l,x,y in cells: floors[l,y,x]=True;owned[l,y,x]=True
    obstacles.append(o);return o

for x1,x2,yy,cx in [(220,240,227,230),(80,100,119,90),(205,225,377,215)]:
    floors[0,yy,x1:x2]=False
obstacle('G-Y','G',[(0,x,227) for x in range(228,233)],'yellow-key','Yellow portcullis','yellow','Unlock once with matching key; remains open; the entire gatehouse is a full-height shell')
obstacle('G-B','G',[(0,x,119) for x in range(88,93)],'black-key','Black portcullis','black','Only legitimate entrance into the black castle; no ladder bypass')
obstacle('G-W','G',[(0,x,377) for x in range(213,218)],'white-key','White portcullis','white','Only legitimate entrance into the white castle maze')
obstacle('S-DOT','S',[(0,355,y) for y in range(268,273)],'magic-dot','Dot-sealed masonry','secret','Full-height bonded wall with hairline pale mortar. Using the Dot fractures its seal and opens a permanent walkable doorway. Sword, ladder, magnet and bat cannot bypass it.')

def pocket(parent,id,title,side,itemname):
    r=findroom(parent);L=r['level'];off=10
    x=r['x']-9 if side=='W' else r['x']+r['w']+1;y=r['y']+6
    add_room(id,title,x,y,r['group'],level=L,w=8,h=9)
    connect('T-'+id,parent,side,id,'E' if side=='W' else 'W',level=L,oa=10,ob=4,reason='New ladder-only alcove set into the existing room wall')
    bx=r['x']-1 if side=='W' else r['x']+r['w']
    obstacle('L-'+id,'L',[(L,bx,yy) for yy in range(y+3,y+6)],'ladder',title+' divider',r['group'],'Only access to alcove. Landing and recovery areas on both sides; 4.2m ceiling leaves at least 0.5m headroom above a 1.8m wall and standing player.')
    items.append({'id':itemname,'name':itemname.replace('-',' ').title(),'level':L,'x':x+4,'y':y+4,'room':id,'required':itemname!='magic-dot'})
pocket('W17','WK','Black-key alcove','W','black-key')
pocket('B15','BD','Hidden Dot recess','W','magic-dot')

# Optional ladder shortcuts: open a small part of an existing wall, leaving a low spine.
def shortcut(roomid,n):
    r=findroom(roomid);x0,y0,w,h,L=[r[k] for k in ['x','y','w','h','level']]
    a=floors[L,y0:y0+h,x0:x0+w]
    candidates=[]
    for y in range(4,h-4):
        for x in range(4,w-5):
            for span in [1,2,3,4]:
                if x+span+1>=w-3:continue
                if a[y,x-1] and a[y,x+span] and not a[y,x:x+span].any() and a[y-1,x-1] and a[y+1,x-1] and a[y-1,x+span] and a[y+1,x+span]:
                    candidates.append((span,abs(y-h/2)+abs(x-w/2),x,y))
    if not candidates:return
    span,_,x,y=min(candidates)
    for yy in range(y-1,y+2):a[yy,x:x+span]=True
    bx=x+span//2
    obstacle('L-'+n,'L',[(L,x0+bx,y0+yy) for yy in range(y-1,y+2)],'ladder','Optional '+roomid+' wall crossing',r['group'],'Optional shortcut across a retained divider. Normal route remains available. Both sides have floor and the ladder is recoverable.')
for rid,n in [('L04','01'),('L07','02'),('L08','03'),('W1A','04'),('B13','05'),('D09','06')]:shortcut(rid,n)

# Ordinary hop practice is optional and has an immediate walk-around route.
obstacle('H-01','H',[(0,240,y) for y in range(269,272)],None,'Low rubble ledge','surface','0.45m obstacle in the wide road; hop or walk around. Never a castle or progression barrier.')

def item(id,name,room=None,p=None,required=True):
    if room:
        r=findroom(room); L=r['level'];a=floors[L,r['y']+2:r['y']+r['h']-2,r['x']+2:r['x']+r['w']-2]
        yy,xx=np.where(a);i=np.argmin((xx-a.shape[1]*.52)**2+(yy-a.shape[0]*.5)**2)
        p=(L,r['x']+2+int(xx[i]),r['y']+2+int(yy[i]))
    L,x,y=p;items.append({'id':id,'name':name,'level':L,'x':x,'y':y,'room':room,'required':required})
item('start','Player start',p=(0,230,259))
item('yellow-key','Yellow key',p=(0,234,270))
item('sword','Sword',room='Y12')
item('ladder','Folding ladder',room='L06')
item('white-key','White key',room='D09')
item('chalice','Chalice',room='B14')
item('magnet','Magnet',room='MAG',required=False)
item('home','Return pedestal',p=(0,230,196))

# Rooms drawn from old source data are restored as normal shapes, not screen borders.
# Outer walls are derived after all paths are carved, so every connector has physical sides.
walls=(owned & ~floors) | (np.stack([binary_dilation(floors[l]) for l in range(2)]) & ~floors)
for l in range(2):
    ys,xs=np.where(walls[l] & (region[l]==''))
    for y,x in zip(ys,xs):
        gs=[region[l,ny,nx] for nx,ny in [(x+1,y),(x-1,y),(x,y+1),(x,y-1)] if 0<=nx<W and 0<=ny<H and region[l,ny,nx]]
        region[l,y,x]=gs[0] if gs else 'new'

def runs(mask,regioned=True):
    out=[]
    for l in range(2):
        for y in range(H):
            x=0
            while x<W:
                if not mask[l,y,x]:x+=1;continue
                g=str(region[l,y,x]) or 'new';x0=x;x+=1
                while x<W and mask[l,y,x] and (not regioned or region[l,y,x]==g):x+=1
                out.append({'level':l,'x':x0,'y':y,'w':x-x0,'h':1,'group':g})
    # Merge vertically identical runs.
    merged=[];active={}
    for a in out:
        k=(a['level'],a['x'],a['w'],a['group'])
        prev=active.get(k)
        if prev is not None and merged[prev]['y']+merged[prev]['h']==a['y']:merged[prev]['h']+=1
        else:active[k]=len(merged);merged.append(a.copy())
    return merged

wallruns=runs(walls); floorruns=runs(floors)
for i,r in enumerate(wallruns):
    r.update({'id':f'F-{i+1:04}','kind':'F','height_m':4.2 if r['group'] in ['black','yellow','white','secret'] or r['level']==1 else 3.6,'crossable':False,'shell_min_height_m':6.5 if r['group'] in ['black','yellow','white'] else None})

stair_edges={}
for s in stairs:
    a=tuple(s['upper']);b=tuple(s['lower']);stair_edges[a]=b;stair_edges[b]=a

def flood(start,keys=(),ladder=False,dot=False,withprev=False):
    blocked=set()
    for o in obstacles:
        ladder_passable=ladder is True or isinstance(ladder,(list,tuple,set)) and o['id'] in ladder
        if o['kind']=='L' and not ladder_passable or o['kind']=='G' and o['requires'] not in keys or o['kind']=='S' and not dot:blocked.update(map(tuple,o['cells']))
    q=collections.deque([start]);seen={start};prev={}
    while q:
        p=q.popleft();l,x,y=p
        ns=[(l,x+1,y),(l,x-1,y),(l,x,y+1),(l,x,y-1)]
        if p in stair_edges:ns.append(stair_edges[p])
        for v in ns:
            ll,xx,yy=v
            if 0<=xx<W and 0<=yy<H and floors[ll,yy,xx] and v not in blocked and v not in seen:
                seen.add(v);prev[v]=p;q.append(v)
    return (seen,prev) if withprev else seen

I={i['id']:(i['level'],i['x'],i['y']) for i in items}
tests=[]
def check(name,truth):
    tests.append({'check':name,'passed':bool(truth)})
    if not truth:print('FAILED:',name)
start=I['start'];base=flood(start)
check('Yellow key accessible at start',I['yellow-key'] in base)
check('White key accessible in outside catacombs before any castle unlock',I['white-key'] in base)
for rid,key in [('Y12','yellow-key'),('W1A','white-key'),('BH','black-key')]:
    r=findroom(rid);cells={(0,x,y) for y in range(r['y'],r['y']+r['h']) for x in range(r['x'],r['x']+r['w']) if floors[0,y,x]}
    check(rid+' cannot be entered with its gate shut, even using ladder',not bool(cells & flood(start,keys=[k for k in ['yellow-key','white-key','black-key'] if k!=key],ladder=True,dot=True)))
check('Black key unreachable without ladder even with all gates open',I['black-key'] not in flood(start,keys=['yellow-key','white-key','black-key']))
check('Black key reachable with white gate open and ladder',I['black-key'] in flood(start,keys=['white-key'],ladder=True))
check('Chalice reachable with black gate open',I['chalice'] in flood(start,keys=['black-key']))
check('Dot needs ladder',I['magic-dot'] not in flood(start,keys=['black-key']))
check('Dot can be recovered after black unlock with ladder',I['magic-dot'] in flood(start,keys=['black-key'],ladder=True))
sec=findroom('SEC');secp=(0,sec['x']+5,sec['y']+5)
check('Secret chamber sealed even with keys and ladder',secp not in flood(start,keys=['yellow-key','white-key','black-key'],ladder=True))
check('Secret chamber opens with Dot',secp in flood(start,dot=True))
check('Every stair landing exists on a walkable tile',all(floors[l,y,x] for s in stairs for l,x,y in [s['upper'],s['lower']]))
allreach=flood(start,keys=['yellow-key','white-key','black-key'],ladder=True,dot=True)
check('All authored floor cells join the complete kingdom',len(allreach)==int(floors.sum()))
check('Full-height geometry never marked ladder-crossable',all(not r['crossable'] for r in wallruns))
check('Carry black key out with the single ladder left at L-WK',start in flood(I['black-key'],keys=['white-key'],ladder=['L-WK']))
check('Carry Dot out with the single ladder left at L-BD',start in flood(I['magic-dot'],keys=['black-key'],ladder=['L-BD']))
check('Chalice returns home with no ladder deployed',I['home'] in flood(I['chalice'],keys=['black-key','yellow-key']))
check('Underground ceiling leaves 1m of structure below surface',5.2-4.2>=.99)

routes=[]
for id,src,dst,keys,lad,dot in [('start-key','start','yellow-key',[],False,False),('home-sword','yellow-key','sword',['yellow-key'],False,False),('find-ladder','sword','ladder',['yellow-key'],False,False),('find-white-key','ladder','white-key',['yellow-key'],False,False),('find-black-key','white-key','black-key',['yellow-key','white-key'],['L-WK'],False),('find-chalice','black-key','chalice',['yellow-key','white-key','black-key'],['L-WK'],False),('return-home','chalice','home',['yellow-key','white-key','black-key'],False,False),('find-dot','ladder','magic-dot',['yellow-key','white-key','black-key'],['L-BD'],False)]:
    seen,prev=flood(I[src],keys,lad,dot,True);check('Route '+id,I[dst] in seen)
    if I[dst] not in seen:continue
    p=I[dst];path=[p]
    while p!=I[src]:p=prev[p];path.append(p)
    path.reverse();length=sum(1 if p[0]==q[0] else math.hypot(8,5.2) for p,q in zip(path,path[1:]));routes.append({'id':id,'from':src,'to':dst,'points':path,'approx_length_m':round(length,1),'requires_open_gates':keys,'deployed_ladder_at':lad or []})

model={'title':'Adventure / Continuous Kingdom','version':'1.0','date':'2026-09-08','units':'metres; 1m planning grid, refine collision geometry during greyboxing','bounds':[0,0,W,H],'levels':[{'id':0,'name':'Surface and castle interiors','floor_y_m':0},{'id':1,'name':'Underground','floor_y_m':-5.2}],'rooms':rooms,'corridors':links,'stairs':stairs,'walls':wallruns,'floor_rects':floorruns,'obstacles':obstacles,'items':items,'repair_cells':cuts,'routes':routes,'validation':tests,'source':{'repository':'jimerb/New-Adventure','commit':'39b3ec9d80c71ba7cd134c96b758053336f8b4bd','image':'Adventure-VariationTOPDOWN.png','local_label_scopes':{'black':'A–F only within the black interior composite','white':'A–D only within the white interior composite','dark':'A–F only within the lower dark-labyrinth composite','blue':'A–M only within the blue composite'}}}
for c in model['corridors']:
    enclosed=(c['level']==1 or c['id'].startswith(('B0','W0','Y0')) or c['id'] in ['T-WK','T-BD','T-SECRET'])
    c['roofed']=enclosed
    c['ceiling_m']=4.2 if enclosed else None
model['rules']={'carry_slots':1,'lantern_uses_slot':False,'gate_unlock_is_permanent':True,'keys_seat_in_locks':True,'ladder_recoverable_from_either_side':True,'deployed_ladder_can_be_stolen':False,'magnet_passes_solid_barriers':False,'dot_seal_opens_permanently':True,'castle_exterior_shell_min_m':6.5,'player_reference_height_m':1.75,'main_corridor_target_width_m':3,'source_lane_widths_need_3d_refinement':True}
assert all(t['passed'] for t in tests), 'Connectivity validation failed; review geometry before exporting'
(OUT/'adventure-map.json').write_text(json.dumps(model,indent=2))
(OUT/'validation.json').write_text(json.dumps({'scope':'2D planning-grid connectivity and requirement tests. Stair endpoints are graph edges representing physical 8m stair flights. Not a 3D playtest or dynamic bat simulation. Ladder tests assume correct deployment with local recovery; see design notes for one-item transport.','tests':tests,'floor_cells':int(floors.sum()),'reachable_with_all_tools':len(allreach),'routes':[{k:v for k,v in r.items() if k!='points'} for r in routes]},indent=2))
print(json.dumps({'rooms':len(rooms),'walls':len(wallruns),'floor_cells':int(floors.sum()),'reachable':len(allreach),'repair_cells':len(cuts),'checks':len(tests),'failures':[t['check'] for t in tests if not t['passed']]}))

def svg():
    a=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="-15 -22 435 502" role="img" aria-label="Editable Adventure map with wall heights and underground routes">', '<style>text{font-family:Arial,sans-serif;fill:#23333c}.room-label{font-size:2.2px;font-weight:bold;paint-order:stroke;stroke:#fff;stroke-width:.7px;stroke-linejoin:round}.tag{font-size:2.5px;font-weight:bold;paint-order:stroke;stroke:#fff;stroke-width:1px}.small{font-size:2.3px}.underground{opacity:.95}</style>','<rect x="-15" y="-22" width="435" height="502" fill="#faf9f5"/>','<text x="0" y="-11" font-size="8" font-weight="bold">ADVENTURE / CONTINUOUS KINGDOM</text>','<text x="0" y="-4" font-size="3.5">Map 1.0 · physical passages · distinct wall classes · editable source geometry</text>']
    for L in [1,0]:
        a.append(f'<g id="level-{L}" class="'+('underground' if L else 'surface')+'">')
        for r in floorruns:
            if r['level']!=L:continue
            a.append(f'<rect x="{r["x"]}" y="{r["y"]}" width="{r["w"]}" height="{r["h"]}" fill="{FILL[r["group"]]}"/>')
        for r in wallruns:
            if r['level']!=L:continue
            color='#58756f' if L else '#394a56'
            a.append(f'<rect id="{r["id"]}" class="wall wall-F" data-height="{r["height_m"]}" x="{r["x"]}" y="{r["y"]}" width="{r["w"]}" height="{r["h"]}" fill="{color}"><title>{r["id"]}: full barrier, {r["height_m"]}m; {r["group"]}</title></rect>')
        a.append('</g>')
    # Black underpass overlay is intentionally a different level, never a junction.
    a.append('<g id="lower-overlay" fill="none" stroke="#367f79" stroke-dasharray="1.5 1.1" stroke-width="1"><path d="M40 37 V48 H90 V58"/></g>')
    a.append('<g id="room-labels">')
    for r in rooms:
        a.append(f'<text class="room-label" x="{r["x"]+2}" y="{r["y"]+4}">{r["id"]}</text>')
    a.append('</g><g id="obstacles">')
    for o in obstacles:
        color={'L':'#ec8e24','H':'#d4b846','G':'#ca4752','S':'#b04ba3'}[o['kind']]
        for l,x,y in o['cells']:
            a.append(f'<rect id="{o["id"]}-{x}-{y}" class="wall wall-{o["kind"]}" x="{x}" y="{y}" width="1" height="1" fill="{color}" stroke="#fff" stroke-width=".08"><title>{o["id"]}: {html.escape(o["title"])}; {o["height_m"]}m</title></rect>')
        l,x,y=o['cells'][len(o['cells'])//2]; a.append(f'<text class="tag" x="{x+2}" y="{y-2}">{o["id"]}</text>')
    a.append('</g><g id="items">')
    for i in items:
        x,y=i['x'],i['y']; a.append(f'<circle cx="{x+.5}" cy="{y+.5}" r="1.4" fill="#fff" stroke="{COLORS.get(findroom(i["room"])["group"],"#333") if i["room"] else "#333"}" stroke-width=".5"/>')
        a.append(f'<text class="tag" x="{x+3}" y="{y+1}">{html.escape(i["name"])}</text>')
    a.append('</g><g id="stairs">')
    for s in stairs:
        _,x,y=s['upper'];_,xx,yy=s['lower']
        a.append(f'<path d="M{x} {y} L{xx} {yy}" stroke="#25857e" stroke-width="2"/>')
        for t in [.1,.25,.4,.55,.7,.85]:
            cy=y+(yy-y)*t;a.append(f'<path d="M{x-2} {cy} H{x+2}" stroke="#fff" stroke-width=".4"/>')
        a.append(f'<text class="tag" x="{x+3}" y="{(y+yy)/2}">{s["id"]}</text>')
    a.append('</g><g id="region-titles">')
    for text,x,y in [('BLACK CASTLE',72,132),('Black inner labyrinth',25,4),('BLUE LABYRINTH',71,144),('YELLOW CASTLE',211,184),('Exterior road',244,279),('WHITE CASTLE',197,389),('White inner labyrinth',148,294),('DARK LABYRINTH',301,297),('Underground / −5.2m',303,294),('Creator chamber',355,248),('West causeway',97,351),('South approach',251,424)]:
        a.append(f'<text x="{x}" y="{y}" font-size="3.4" font-weight="bold">{text}</text>')
    # Annotation columns use deliberately blank spaces beside the geography.
    notes=[(158,32,['BLACK INTERIOR','13–14 / 15–16 retained.','Northern gallery: 14 ↔ 15.','Lower crossing: 13 ↔ 16.','The tunnel passes UNDER','upper routes, never into them.']), (190,106,['READ THE WALLS','F  Full barrier: no crossing','L  Half wall: ladder required','H  Low ledge: ordinary hop','G  Gate: matching key','S  Seal: Magic Dot only']), (192,155,['A continuous kingdom','All normal paths return','the way you came.','Letters are not teleports.']), (8,305,['WHITE INTERIOR','Four sections stay a loop.','Entry remains 1A.','Black key sits beyond L-WK.','Ceiling: 4.2m for climbing.']), (8,348,['DARK LABYRINTH','Outside the white gate.','North stair → 0A → 09 → 0B','→ south stair → approach.','Lantern is permanent gear.']), (8,393,['SECRET','Take Dot from B15 recess.','Return to the road’s east end.','Use Dot on subtle cracked seal.','No sword or ladder bypass.'])]
    for x,y,lines in notes:
        for j,t in enumerate(lines):a.append(f'<text x="{x}" y="{y+j*4}" font-size="{3.2 if j==0 else 2.8}" font-weight="{700 if j==0 else 400}">{html.escape(t)}</text>')
    a.append('</g><g id="legend"><path d="M8 454 H33" stroke="#23333c" stroke-width=".8"/><path d="M8 452 V456 M33 452 V456" stroke="#23333c" stroke-width=".5"/><text x="8" y="461" font-size="3">25m planning scale</text><text x="70" y="460" font-size="3">Source motifs retained; new seam cuts and transitions are documented in the atlas.</text></g></svg>')
    return ''.join(a)
(OUT/'adventure-map.svg').write_text(svg())
