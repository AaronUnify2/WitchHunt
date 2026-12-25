"""show.porchlight1 (Captain Porchlight 1) and its lines, from Aaron's timestamps. Run from the repo's root; again to retime (edit C / END / T0)."""
import json,math,re
CP='src/data/cutscenes.json'; DP='src/data/dialogue.json'
T0=4.4; END=48.1  # (the last hit)
C=dict(hello=4.2,captain=9.55,dogs=11.85,quiet=13.0,red=13.9,bed=14.95,grandma=18.3,pane=21.75,lights=24.4,lock=26.1,count=27.95,more=29.45,daddy=30.8,face=32.9,nothing=34.55,leave=35.8,child=38.85,blind=42.1,good=43.25,soon=45.3)
# The child who sings alone (nothing else is playing): each syllable's start and end in the take, and how wide it's sung. Read off its sound.
SOLO=[[39.02,39.12,.45],[39.15,39.30,.6],[39.33,39.44,.75],[39.50,39.67,.85],[39.74,39.79,.4],[39.93,40.11,1],[40.33,40.50,.4],[40.57,40.70,.5],[40.72,41.25,.9],[41.52,42.02,1]]
L=[('hello','captain','Hello, neighbors!'),('captain','captain',"It's Captain Porchlight!"),('dogs','captain','When the dogs go quiet and the sky goes red,'),('bed','captain','Come in, come in, and get under the bed.'),
('grandma','captain',"If Grandma's out standing alone in the rain,"),('pane','captain',"Don't tap back on the windowpane."),('lights','captain','Lights down low and lock the door,'),('count','captain','Count to ten, then count some more.'),
('daddy','captain',"If it's Daddy's face, but he won't say your name,"),('leave','captain',"Leave him on the porch. He's not the same."),('child','feltGirl',"Leave him on the porch. He's not the same."),('good','captain','Good job, neighbors.'),('soon','captain','Someone will come for you soon.')]
cue="Dec 24 (Aaron's song and timestamps, docs/MEDIA_PLAN.md): Captain Porchlight on the comms room's monitors (show.porchlight1), Day 2, dusk; his voice is porchlight1.mp3"
rows=[]; tr=[]; cam=[]
r2=lambda v: round(v,2)
def line(id,at,who,text,hold,cue=cue,**k):
    rows.append({'id':id,'cued':True,'draft':True,'cue':cue,**k,'hold':r2(hold),'speaker':who,'channel':'face','text':text}); tr.append({'at':r2(at),'do':'line','line':id,'radio':False})
starts=[C[k] for k,_,_ in L]+[END]
for i,(k,who,text) in enumerate(L):
    room=starts[i+1]-starts[i]-len(text)/45-0.5  # (0.25 between lines, and slack for a slow tablet)
    line(f'porch1.{i+1}',T0+C[k],who,text,max(0.4,min(3.2,room)))
def shot(at,pos,look,fov,anchor='porchStage',**k): cam.append({'at':r2(at),'anchor':anchor,'pos':pos,'look':look,'fov':fov,**k})
# The TV's picture is a 4:3 window on the screen: this much of its height, its middle this far up from the screen's (of
# half its height). So the camera's opened up and tipped down by that much, and a shot here is what's in the window.
TALL,RISE=0.741,0.160
def tv(p,l,f):  # (x, y, metres in front), and how tall the picture is in degrees
    t=math.tan(math.radians(f/2))/TALL; d=[l[i]-p[i] for i in range(3)]; flat=math.hypot(d[0],d[2]); a=math.atan2(d[1],flat)-math.atan(RISE*t); n=math.hypot(flat,d[1])
    look=[p[0]+d[0]/flat*math.cos(a)*n,p[1]+math.sin(a)*n,p[2]+d[2]/flat*math.cos(a)*n]; q=lambda v:[round(v[0],3),round(v[1],3),round(-v[2],3)]
    return q(p),q(look),round(2*math.degrees(math.atan(t)),1)
def film(a,b,p0,l0,p1,l1,f0,f1=None):  # a cut, then a slow move
    shot(T0+a,*tv(p0,l0,f0),cut=True); shot(T0+b-0.05,*tv(p1,l1,f1 or f0))
room=lambda at,p,l,f,**k: shot(at,p,l,f,anchor='newsRoom',**k)
room(0,[-0.75,1.62,0.75],[-2.55,1.25,3.6],46,cut=True); room(T0-0.05,[-1.0,1.58,1.05],[-2.55,1.25,3.6],42)
R=6  # the bedroom's middle (porchlightFilm.js ROOM)
rm=lambda p:(R+p[0],p[1],p[2])
def inside(a,b,p0,l0,p1,l1,f0,f1=None): film(a,b,rm(p0),rm(l0),rm(p1),rm(l1),f0,f1)
# the sign, close; out to the porch as they pop up
film(0,C['hello']-0.6,(0,-0.36,1.72),(0,-0.38,0),(0,-0.34,1.84),(0,-0.36,0),40)
shot(T0+C['hello']+0.25,*tv((-0.10,0.10,2.40),(-0.10,0.10,0),42)); shot(T0+C['captain']-0.05,*tv((-0.10,0.13,2.22),(-0.10,0.13,0),42))
film(C['captain'],C['dogs'],(0.03,0.30,1.62),(0.0,0.24,0),(0.02,0.31,1.46),(0.0,0.255,0),40)
film(C['dogs'],C['bed'],(1.86,0.24,1.42),(2.02,0.30,0),(1.88,0.25,1.24),(2.02,0.31,0),42)
inside(C['bed'],C['grandma'],(0.0,0.60,1.66),(-0.02,0.40,-0.6),(0.34,0.50,1.46),(0.36,0.34,-0.6),42)
inside(C['grandma'],C['pane'],(0.0,0.58,0.06),(0.01,0.60,-1.2),(-0.01,0.59,-0.18),(-0.005,0.605,-1.2),40)
inside(C['pane'],C['lights'],(-0.02,0.54,0.62),(0.0,0.47,-0.8),(-0.04,0.54,0.52),(-0.02,0.47,-0.8),42)
inside(C['lights'],C['count'],(-0.30,0.50,0.78),(-0.42,0.42,-0.8),(-0.34,0.49,0.64),(-0.44,0.42,-0.8),42)
inside(C['count'],C['more'],(0.86,0.16,0.62),(0.87,0.20,-0.5),(0.86,0.16,0.54),(0.87,0.20,-0.5),36)
inside(C['more'],C['daddy'],(0.48,0.52,1.16),(0.48,0.50,-0.8),(0.49,0.52,1.10),(0.49,0.50,-0.8),44)
inside(C['daddy'],C['face'],(-0.36,0.54,0.56),(-0.60,0.46,-0.9),(-0.40,0.54,0.44),(-0.63,0.47,-0.9),42)
inside(C['face'],C['leave'],(-0.66,0.55,-0.42),(-0.76,0.52,-1.22),(-0.67,0.55,-0.52),(-0.76,0.525,-1.22),42)
inside(C['leave'],C['child'],(-0.18,0.52,0.60),(-0.50,0.44,-0.9),(-0.20,0.52,0.50),(-0.52,0.45,-0.9),42)
inside(C['child'],C['blind'],(-0.20,0.47,0.24),(-0.46,0.41,-0.9),(-0.23,0.47,0.10),(-0.46,0.42,-0.9),41)
inside(C['blind'],C['good'],(-0.74,0.56,-0.14),(-0.76,0.555,-0.9),(-0.75,0.56,-0.30),(-0.76,0.56,-0.9),38)
film(C['good'],C['soon'],(0,0.24,1.72),(0,0.23,0),(0,0.25,1.58),(0,0.24,0),42)
film(C['soon'],END,(0,0.22,2.22),(0,0.19,0),(0,0.24,2.02),(0,0.17,0),42)
A=T0+END
room(A,[-2.30,1.36,3.5],[-2.52,1.28,1.95],46,cut=True); room(A+8.0,[-2.36,1.38,3.22],[-2.50,1.33,1.95],45)
ev=lambda at,do,**k: tr.append({'at':r2(at),'do':do,**k})
screen=lambda at,**p: ev(at,'emit',event='station:crawl',payload=p)
screen(0,news='captain'); ev(0,'sfx',sfx='tvOn')
line('porch1.junie.1',0.7,'junie','We watched this at school.',1.4)
look={'look':'puppet','hour':12,'osd':{'tv':{'film':''}}}
ev(T0,'osd',**look); ev(T0,'sfx',sfx='porchlight1',offset=0); ev(T0,'glitch',amount=0.35,seconds=0.3)
for k in ('captain','bed','lights','daddy','good'): ev(T0+C[k],'glitch',amount=0.12,seconds=0.12)
ev(T0+C['nothing']-0.3,'glitch',amount=0.1,seconds=0.1)
off={'look':None,'hour':None,'osd':None}
ev(T0+C['soon']+1.0,'glitch',amount=0.25,seconds=0.18)
ev(A,'osd',**off); screen(A,on=False); ev(A,'glitch',amount=0.0,seconds=0.05)
# Dec 25 (Aaron): the secret. While the film's on she's come round beside Ellen; they watch the dead screen, she looks up at her, says it flat
# (a school rule like any other); Ellen looks at her, then at Tom, says nothing, and it cuts.
ev(T0+1,'move',actor='junie',to=[-2.88,0,2.0],seconds=0.05,slide=True); ev(T0+1.2,'face',actor='junie',anchor='newsRoom',to=[-2.3,0,3.0])
ev(A,'gaze',actor='ellen'); ev(A+1.5,'gaze',actor='junie',toward='ellen',y=1.5)
line('porch1.junie.2',A+2.5,'junie',"We're not supposed to tell you.",1.9)
ev(A+4.0,'gaze',actor='ellen',toward='junie',y=1.0)
ev(A+6.0,'gaze',actor='ellen',target='camera')
ev(A+7.9,'fade',to=1,seconds=0.05)
tr=[e for e in tr if not(e['do']=='glitch' and e['amount']==0)]
line('porch1.call',0,'junie',"Dad, come inside! It's Captain Porchlight!",1.8,cue='Dec 24: Day 2, dusk, Tom home with the rifle: Junie calls him in to the show (story/NewsReports.js); outside the cabin it comes over the radio'); tr.pop(); del rows[-1]['hold']
cs={'id':'show.porchlight1','name':"Day 2, dusk: Captain Porchlight, on the comms room's monitors",'style':'news','light':0.1,'handBack':1.0,'rewatch':True,
'_note':"Dec 24, 2026 (Aaron's idea, song, picks and timestamps, docs/MEDIA_PLAN.md): a safety film for children, what to do when the dead come home, a rule at a time, with gold stars. The Men in Black made it and mean it kindly: the felt man at the back in the dark suit, whom nobody mentions, and who's at the front at the end. The actor 'porchlight' (render/porchlightFilm.js) runs on the take's own clock: start = this cutscene's time as it begins, cues = when each line comes (seconds into it). Ellen and Junie watch with Tom; Wyatt's up the tower. The child who sings alone is the felt girl (Aaron: Junie's mouth doesn't sing), a syllable at a time (cues.solo).",
'actors':[{'id':'show','kind':'porchlight','anchor':'porchStage','pos':[0,0,0],'start':T0,'cues':{**C,'solo':SOLO}},
{'id':'ellen','kind':'figure','look':'ellen','anchor':'newsRoom','pos':[-2.2,0,1.9],'yaw':-170.0},{'id':'junie','kind':'figure','look':'junie','anchor':'newsRoom','pos':[-2.95,0,2.75],'yaw':152.1}],
'camera':cam,'tracks':sorted(tr,key=lambda e:e['at']),'duration':r2(A+8.4)}
s=open(CP).read()
def span(s,id):
    i=s.index(f'"id": "{id}"'); i=s.rindex('{',0,i); d=0; q=False; j=i
    while True:
        c=s[j]
        if q:
            if c=='\\': j+=1
            elif c=='"': q=False
        elif c=='"': q=True
        elif c=='{': d+=1
        elif c=='}':
            d-=1
            if d==0: return i,j+1
        j+=1
body='\n'.join('    '+l for l in json.dumps(cs,indent=2,ensure_ascii=False).split('\n'))
if '"id": "show.porchlight1"' in s: i,j=span(s,'show.porchlight1'); s=s[:i]+body.lstrip()+s[j:]
else: i,j=span(s,'news.report2'); s=s[:i]+body.lstrip()+',\n    '+s[i:]
json.loads(s); open(CP,'w').write(s)
d=[l for l in open(DP).read().split('\n') if not re.search(r'"id": "porch1\.',l)]
k=next(i for i,l in enumerate(d) if '"id": "news2.call"' in l)
rows=[rows[-1]]+rows[:-1]
d[k:k]=['    '+json.dumps(r,ensure_ascii=False)+',' for r in rows]
t='\n'.join(d); json.loads(t); open(DP,'w').write(t); print(len(rows),'lines',cs['duration'])
