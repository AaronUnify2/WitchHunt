"""opening.training (the training film, Dec 24: PAUSED, not in the game yet): writes its cutscene and its lines from the cues (film seconds).
Run from the repo's root; run again to retime. The game still needs: the `training` actor kind and the `wipe` event (story/Cutscenes.js), the
`trainingStage` anchor, the `programme` speaker, the phoneRing and snip sounds, and story/FirstDay.js to play it before the cold open."""
import json,os
C=dict(welcome=0.8, why=2.9, thin=4.7, array=8.3, singing=10.9, review=14.7, thank=18.2, voice=21.4, answer=24.2, tomorrow=27.6, snip=31.0)
HAVE=os.path.exists('public/audio/sfx/training.mp3')
T0=0.6; r=lambda v: round(v,2)
S=dict(agent=C['why']-.15, wall=C['thin']-.15, array=C['array']-.2, hall=C['singing']-.6, ellen=C['singing']+.55, review=C['review']-.2, basket=C['thank']-.1, phone=C['voice']-.6, ribbon=C['tomorrow']-.2, cut=C['snip']-1.55)
order=['air','agent','wall','array','hall','ellen','review','basket','phone','ribbon','cut']; S['air']=-T0
LINES=[('welcome','Welcome to the programme.'),('why','Why this forest?'),('thin','Because here, the wall is thin.'),('array','We built the listening array.'),('singing','And we heard singing.'),('review','Our reviewers have advised us to stop listening.'),('thank','We thank them for their input.'),('voice','If you hear a voice you recognize, do not answer it.'),('tomorrow','Tomorrow, we open the door all the way.')]
GZ,ST='clearing:groundZero','trainingStage'
CAM={ # shot: (anchor, from, look, fov, to, look, fov)
 'air':(GZ,[-34,40,-78],[0,6,-6],40,[-28,38,-66],[2,6,4],40),
 'agent':(GZ,[0.75,1.55,5.6],[0.12,1.36,9],30,[0.65,1.55,5.8],[0.12,1.38,9],30),
 'wall':(GZ,[-0.75,1.60,6.35],[0.30,1.42,9],36,[-0.62,1.58,6.6],[0.32,1.44,9],36),
 'array':(GZ,[-10.5,2.0,-7.5],[-0.5,3.0,8],44,[-7.5,2.6,-8.0],[0.5,3.0,8],44),
 'hall':(ST,[0.06,1.62,-2.75],[0.08,0.98,1.2],44,[0.10,1.56,-2.2],[0.14,1.0,1.6],43),
 'ellen':(ST,[-0.28,1.34,0.55],[0.34,1.02,2.55],36,[-0.16,1.30,0.85],[0.34,1.05,2.6],34),
 'review':(ST,[29.92,1.50,-3.0],[30.0,0.98,0.5],46,[30.22,1.44,-2.5],[30.30,1.0,0.5],44),
 'basket':(ST,[0.0,1.35,-0.05],[0.36,0.94,2.1],36,[0.06,1.28,0.35],[0.36,0.94,2.1],36),
 'phone':(ST,[-0.80,1.40,-1.95],[-0.83,1.02,0.4],36,[-0.80,1.34,-1.62],[-0.83,1.02,0.4],36),
 'ribbon':(GZ,[2.7,1.0,-1.7],[0.05,2.5,6],54,[2.4,1.0,-1.3],[0.05,2.4,6],54),
 'cut':(GZ,[1.15,1.42,2.45],[0.0,1.14,4.35],38,[1.02,1.36,2.75],[0.0,1.12,4.35],36)}
cam=[]
for i,s in enumerate(order):
    a,p,l,f,p2,l2,f2=CAM[s]; t=max(0,r(S[s]+T0)); e=r((S[order[i+1]] if i+1<len(order) else C['snip'])+T0-.05)
    cam+= [dict(at=t,anchor=a,pos=p,look=l,fov=f,cut=True),dict(at=e,anchor=a,pos=p2,look=l2,fov=f2,linear=True)]
END=r(C['snip']+T0)
tr=[dict(at=0,do='osd',look='training',hour=12.5,osd={'tv':{'film':''}}),dict(at=0.1,do='fade',to=0,seconds=0.7)]
if HAVE: tr.append(dict(at=T0,do='sfx',sfx='training',offset=0))
for i,(c,_) in enumerate(LINES): tr.append(dict(at=r(C[c]+T0),do='line',line=f'train.{i+1}',radio=False))
for s in order[1:-1]: tr.append(dict(at=r(S[s]+T0),do='wipe',seconds=0.55))
tr.append(dict(at=r(S['ribbon']+T0),do='show',actor='site')); tr.append(dict(at=r(S['ribbon']+T0),do='show',actor='ring'))
if not HAVE: tr.append(dict(at=r(C['voice']+T0-.3),do='sfx',sfx='phoneRing'))
tr.append(dict(at=r(END-.12),do='sfx',sfx='snip'))
# (a cut before its wipe: what's shown is in place first)
tr.sort(key=lambda e:(e['at'],0 if e['do']=='wipe' else 1))
cs=dict(id='opening.training',name="Opening: the programme's training film",style='news',look='training',light=0.12,hour=12.5,startBlack=True,soundsEnd=True,
 _note="Dec 24, 2026 (Aaron's idea, script and voice; docs/MEDIA_PLAN.md): before the cold open on a new run (story/FirstDay.js): the men at Site GZ welcome their own. A late-90s corporate video, everybody smiling a second too long; Ellen's the one who isn't. The giant scissors shut on the ribbon and it cuts straight to that same ring the night after (opening.coldOpen). Its people and sets: render/trainingFilm.js, which works them from the cues here (when each line begins, seconds into the take; tests/trainingFilm.test.js holds the camera to them)."+("" if HAVE else " The cues are guesses until training.mp3 is in."),
 actors=[dict(id='field',kind='training',part='outside',anchor=GZ,pos=[0,0,0],start=T0,cues=C),dict(id='hall',kind='training',part='inside',anchor=ST,pos=[0,0,0],start=T0,cues=C),dict(id='site',kind='site',anchor=GZ,pos=[0,0,0],hidden=True),dict(id='ring',kind='portal',anchor=GZ,pos=[0,0,7],size=4.2,green=0,power=0,spin=0,hidden=True)],
 camera=cam,tracks=tr,duration=END)
p='src/data/cutscenes.json'; s=open(p).read(); L=s.split('\n')
L=[l for l in L if '"id": "opening.training"' not in l]
i=next(k for k,l in enumerate(L) if '"id": "opening.coldOpen"' in l)
j=i-1 if L[i].strip().startswith('"id"') else i
L.insert(j,'    '+json.dumps(cs,ensure_ascii=False)+','); s='\n'.join(L); json.loads(s); open(p,'w').write(s)
p='src/data/dialogue.json'; s=open(p).read(); L=[l for l in s.split('\n') if '"id": "train.' not in l]
i=next(k for k,l in enumerate(L) if '"id": "gz.01"' in l); starts=[C[c] for c,_ in LINES]+[C['snip']+9]
out=[]
for k,(c,tx) in enumerate(LINES):
    hold=min(2.4,round(starts[k+1]-starts[k]-len(tx)/45-.3,2)); out.append('    '+json.dumps(dict(id=f'train.{k+1}',cued=True,cue="The programme's training film (opening.training, Dec 24; script and voice Aaron's, training.mp3)",hold=max(.4,hold),speaker='programme',channel='face',text=tx),ensure_ascii=False)+',')
L[i:i]=out; s='\n'.join(L); json.loads(s); open(p,'w').write(s); print('end',END,'voice in' if HAVE else 'subtitles only')
