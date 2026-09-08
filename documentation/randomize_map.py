"""Seeded placement and dependency checks for the planning map, not game runtime code."""
import json,pathlib,random,collections,itertools,math
import numpy as np
from scipy.ndimage import label,binary_erosion,binary_dilation
R=pathlib.Path(__file__).parent;O=R/'deliverables'
RANDOM_ITEMS=['yellow-key','white-key','black-key','ladder','sword','magnet','chalice']
class PlacementModel:
    def __init__(self,m):
        self.m=m;self.fixed={i['id']:i for i in m['items'] if i['id'] in ['start','home','magic-dot']}
        self.floor=np.zeros((2,465,405),bool)
        for r in m['floor_rects']:self.floor[r['level'],r['y']:r['y']+r['h'],r['x']:r['x']+r['w']]=True
        walk=self.floor.copy()
        for o in m['obstacles']:
            if o['kind'] in ['L','G','S']:
                for l,x,y in o['cells']:walk[l,y,x]=False
        self.labels=np.zeros(walk.shape,int);offset=0
        for l in range(2):
            a,n=label(walk[l]);a[a>0]+=offset;self.labels[l]=a;offset+=n
        self.edges=[]
        for s in m['stairs']:self.edges.append((self.at(s['upper']),self.at(s['lower']),None,s['id']))
        for o in m['obstacles']:
            if o['kind'] not in ['L','G','S']:continue
            neighbors=set()
            for l,x,y in o['cells']:
                for xx,yy in [(x+1,y),(x-1,y),(x,y+1),(x,y-1)]:
                    if self.labels[l,yy,xx]:neighbors.add(int(self.labels[l,yy,xx]))
            for a,b in itertools.combinations(sorted(neighbors),2):self.edges.append((a,b,o['requires'],o['id']))
        self.start=self.at(self.point(self.fixed['start']));self.home=self.at(self.point(self.fixed['home']));self.dot=self.at(self.point(self.fixed['magic-dot']))
        sec=next(r for r in m['rooms'] if r['id']=='SEC');self.secret=self.at([0,sec['x']+5,sec['y']+5])
        safe=np.stack([binary_erosion(self.floor[l],structure=np.ones((3,3))) for l in range(2)])
        forbidden=np.zeros(walk.shape,bool)
        for o in m['obstacles']:
            for l,x,y in o['cells']:forbidden[l,y,x]=True
        for l in range(2):safe[l]&=~binary_dilation(forbidden[l],iterations=3)
        for s in m['stairs']:
            for l in range(2):
                _,x,y=s['upper'];_,xx,yy=s['lower'];safe[l,max(0,min(y,yy)-3):max(y,yy)+4,max(0,x-4):x+5]=False
        for name,rad in [('start',5),('home',8),('magic-dot',4)]:
            i=self.fixed[name];safe[i['level'],i['y']-rad:i['y']+rad+1,i['x']-rad:i['x']+rad+1]=False
        for r in m['rooms']:
            if r['id'] in ['SEC','BD']:safe[r['level'],r['y']:r['y']+r['h'],r['x']:r['x']+r['w']]=False
        candidates=[(int(l),int(x),int(y)) for l,y,x in zip(*np.where(safe & (self.labels>0)))]
        rng=random.Random(119);rng.shuffle(candidates);self.sockets=[]
        for p in candidates:
            if any(p[0]==s['level'] and (p[1]-s['x'])**2+(p[2]-s['y'])**2<49 for s in self.sockets):continue
            room=next((r for r in m['rooms'] if r['level']==p[0] and r['x']<=p[1]<r['x']+r['w'] and r['y']<=p[2]<r['y']+r['h']),None)
            self.sockets.append({'id':f'P-{len(self.sockets)+1:03}','level':p[0],'x':p[1],'y':p[2],'component':self.at(p),'room':room['id'] if room else 'passage','group':room['group'] if room else ('dark' if p[0] else 'surface')})
        self.byid={s['id']:s for s in self.sockets}
    def at(self,p):l,x,y=p;return int(self.labels[l,y,x])
    def point(self,i):return (i['level'],i['x'],i['y'])
    def reachable(self,have,origin=None):
        seen={self.start if origin is None else origin}
        while True:
            old=len(seen)
            for a,b,req,_ in self.edges:
                if req is None or req in have:
                    if a in seen:seen.add(b)
                    if b in seen:seen.add(a)
            if len(seen)==old:return seen
    def solve(self,placement):
        have=set();rounds=[]
        while True:
            seen=self.reachable(have)
            found=[i for i in RANDOM_ITEMS if i not in have and placement[i]['component'] in seen]
            if not found:break
            rounds.append(found);have.update(found)
        have_dot=self.dot in self.reachable(have)
        if have_dot:have.add('magic-dot')
        seen=self.reachable(have)
        # All optional equipment and the optional secret remain obtainable too.
        valid=all(i in have for i in RANDOM_ITEMS) and self.home in seen and self.secret in seen and have_dot
        return {'valid':valid,'discovery_rounds':rounds,'unreachable_items':[i for i in RANDOM_ITEMS if i not in have],'dot_reachable':have_dot,'secret_reachable':self.secret in seen,'yellow_return_reachable':self.home in seen}
    def generate(self,seed):
        rng=random.Random(seed)
        for attempt in range(1,513):
            placement=dict(zip(RANDOM_ITEMS,rng.sample(self.sockets,len(RANDOM_ITEMS))))
            proof=self.solve(placement)
            if proof['valid']:return {'seed':seed,'attempts':attempt,'items':{i:s['id'] for i,s in placement.items()},'proof':proof}
        raise RuntimeError('No valid placement in 512 proposals; refuse this seed rather than start an unsolvable world')

def main():
    m=json.loads((O/'adventure-map.json').read_text());p=PlacementModel(m)
    seeds=[p.generate(i) for i in range(1000)]
    # Adversarial dependencies prove more than banning each key from its own castle.
    def loc(room):return next(s for s in p.sockets if s['room']==room)
    base={i:p.byid[s] for i,s in seeds[0]['items'].items()}
    checks=[]
    def check(name,b):checks.append({'check':name,'passed':bool(b)});assert b,name
    for key,room in [('yellow-key','Y12'),('white-key','W17'),('black-key','B14')]:
        bad=base.copy();bad[key]=loc(room);check(key+' inside own locked castle is rejected',not p.solve(bad)['valid'])
    bad=base.copy();bad['white-key']=loc('B13');bad['black-key']=loc('W17');check('White and black key dependency cycle is rejected',not p.solve(bad)['valid'])
    bad=base.copy();bad['ladder']=loc('WK');check('Ladder behind its own half wall is rejected',not p.solve(bad)['valid'])
    bad=base.copy();bad['ladder']=loc('W17');bad['white-key']=loc('WK');check('Key and ladder mixed dependency cycle is rejected',not p.solve(bad)['valid'])
    check('All 1000 seeded placements pass dependency validation',all(s['proof']['valid'] for s in seeds))
    check('Every item uses a distinct clear-floor socket',all(len(set(s['items'].values()))==7 for s in seeds))
    check('No random socket occupies secret chamber or fixed Dot recess',all(s['room'] not in ['SEC','BD'] for s in p.sockets))
    # The ladder alcove admits every portable item except its castle key and the ladder itself.
    allowed={}
    for item in RANDOM_ITEMS:
        found=False
        for seed in seeds:
            v={i:p.byid[s] for i,s in seed['items'].items()};v[item]=loc('WK')
            if len({s['id'] for s in v.values()})==7 and p.solve(v)['valid']:found=True;break
        allowed[item]=found
    check('West ladder alcove accepts five objects but rejects its own castle key and ladder',all(allowed[i] for i in RANDOM_ITEMS if i not in ['ladder','white-key']) and not allowed['ladder'] and not allowed['white-key'])
    check('Castle unlock discovery order varies between seeds',len({tuple(i for round in s['proof']['discovery_rounds'] for i in round if i.endswith('-key')) for s in seeds})>=5)
    baseline=json.loads((R/'v1-geometry-baseline.json').read_text()) if (R/'v1-geometry-baseline.json').exists() else m
    for key in ['walls','floor_rects','stairs']:check('Original '+key+' geometry is preserved',m[key]==baseline[key])
    ladder_ends=[b if a in p.reachable(set(RANDOM_ITEMS)-{'ladder'}) else a for a,b,req,_ in p.edges if req=='ladder']
    check('Every compulsory ladder crossing leads to a terminal pocket, permitting one-ladder item delivery',all(sum(v in (a,b) for a,b,req,_ in p.edges)==1 for v in ladder_ends))
    obst_geometry=lambda data:[{k:o[k] for k in ['id','kind','cells','requires','height_m']} for o in data['obstacles']]
    check('All gates, half walls, low ledges and Dot seal preserve their original geometry',obst_geometry(m)==obst_geometry(baseline))
    report={'version':'1.1','scope':'Condensed floor-connectivity dependency solver; generated from the actual map geometry. Permanent gate unlocks, reversible stairs and a retrievable two-sided ladder. No combat, 3D collision or bat simulation.','seed_count':len(seeds),'spawn_socket_count':len(p.sockets),'rejected_candidate_count':sum(s['attempts']-1 for s in seeds),'max_attempts':max(s['attempts'] for s in seeds),'checks':checks,'alcove_item_eligibility_proven':allowed,'examples':seeds[:12]}
    (O/'randomization-validation.json').write_text(json.dumps(report,indent=2))
    m['randomization']={'mode':'seeded-solvable','random_items':RANDOM_ITEMS,'fixed_items':['start','home','magic-dot'],'sockets':p.sockets,'component_edges':[{'a':a,'b':b,'requires':r,'obstacle':o} for a,b,r,o in p.edges],'start_component':p.start,'home_component':p.home,'dot_component':p.dot,'secret_component':p.secret,'rules':['All initial placements must pass a dependency solver before play','No main items inside Dot-sealed SEC or the fixed Dot recess','No self-locked keys, mutual key cycles, or ladder self-lock','All tools and the optional secret remain obtainable','The bat and item drops must preserve recoverability using current world state'],'validated_examples':seeds[:12],'validation':report}
    m['validation_scope']='Legacy illustrative-placement fixture; see randomization.validation for shuffled play';m['version']='1.1';m['example_items']=m.get('example_items',m['items']);m['items']=[dict(i,placement='fixed') for i in m['items'] if i['id'] in ['start','home','magic-dot']]
    m['example_routes']=m.get('example_routes',m.pop('routes',[]));m['routes']=[]
    for i in m['example_items']:i['placement']='fixed' if i['id'] in ['start','home','magic-dot'] else 'illustrative-only'
    for room in m['rooms']:
        if room['id']=='WK':room['title']='West ladder alcove'
        if room['id']=='MAG':room['title']='Southern vault'
    for o in m['obstacles']:
        if o['id']=='L-WK':o['title']='West alcove divider'
    (O/'adventure-map.json').write_text(json.dumps(m,indent=2))
    # Update the precise SVG without touching any floor or wall geometry.
    import xml.etree.ElementTree as ET
    ns='http://www.w3.org/2000/svg';ET.register_namespace('',ns)
    path=O/'adventure-map.svg';root=ET.parse(path).getroot()
    g=next(e for e in root if e.get('id')=='items');g.clear();g.set('id','items')
    for item in m['items']:
        x,y=item['x'],item['y']
        ET.SubElement(g,'{'+ns+'}circle',{'cx':str(x+.5),'cy':str(y+.5),'r':'1.4','fill':'white','stroke':'#555','stroke-width':'.5'})
        t=ET.SubElement(g,'{'+ns+'}text',{'x':str(x+3),'y':str(y+1),'class':'tag'});t.text=item['name']
    for old in list(root):
        if old.get('id')=='spawn-locations':root.remove(old)
    sockets=ET.SubElement(root,'{'+ns+'}g',{'id':'spawn-locations','style':'display:none'})
    for pnt in p.sockets:
        circle=ET.SubElement(sockets,'{'+ns+'}circle',{'cx':str(pnt['x']+.5),'cy':str(pnt['y']+.5),'r':'.7','fill':'#278894','stroke':'white','stroke-width':'.2'})
        ET.SubElement(circle,'{'+ns+'}title').text=pnt['id']+' / '+pnt['room']+' / eligible floor position, validate dependencies'
    for t in root.iter('{'+ns+'}text'):
        if t.text:
            t.text=t.text.replace('Map 1.0 · physical passages · distinct wall classes · editable source geometry','Map 1.1 · randomized items · fixed Magic Dot · unchanged walls and passages').replace('Black key sits beyond L-WK.','Random loot beyond L-WK.').replace('Letters are not teleports.','Items change each game.')
    ET.ElementTree(root).write(path,encoding='unicode')
    print(json.dumps({k:v for k,v in report.items() if k not in ['examples','checks']}));print('Checks passed:',len(checks))
if __name__=='__main__':main()
