"""Audit the palm direction independently from the material and the finger silhouettes."""
from pathlib import Path
from mathutils import Vector
import bpy,sys,json
rig=bpy.data.objects['Xiaoyun']
scene=bpy.context.scene
data=[]
for t in range(1,122):
    scene.frame_set(t)
    bpy.context.view_layer.update()
    for side in ['right','left']:
        def pt(s,end=False):
            j=rig.pose.bones[side+s]
            return rig.matrix_world @ (j.tail if end else j.head)
        middle=(pt('MiddleProximal')-pt('Hand')).normalized()
        across=(pt('LittleProximal')-pt('IndexProximal')).normalized()
        palm=middle.cross(across).normalized()*(1 if side=='right' else -1)
        tips=[pt(n+'Distal',True) for n in ['Thumb','Index','Middle','Ring','Little']]
        thumb=tips[0]
        gap=min((a-b).length for i,a in enumerate(tips) for b in tips[i+1:])
        report={'frame':t,'side':side,'palmForward':round(-palm.y,4),'palmInward':round(palm.x*(1 if side=='right' else -1),4),'thumbVsLittleX':round(thumb.x-tips[-1].x,4),'thumbVsLittleY':round(thumb.y-tips[-1].y,4),'tipDistance':round(gap,4)}
        data.append(report)
        if t in [1,25,36,46,52,61,71,93] and side=='right':print(report)
res=[r for r in data if 36<=r['frame']<=61 and r['side']=='right']
print('PALM FWD MIN',min(r['palmForward'] for r in res),'THUMB MIN X',min(r['thumbVsLittleX'] for r in res),'GAP MIN',min(r['tipDistance'] for r in res))
Path(sys.argv[sys.argv.index('--')+1]).write_text(json.dumps(data))
# These projections reference Xiaoyun's own axes, before any camera orbit.
# A resting thumb is anterior, while a greeting presents the palm to -Y.
assert all(r['palmForward']>.90 and r['thumbVsLittleX']>.07 for r in res)
assert all(r['palmInward']>.6 and r['thumbVsLittleY']<-.05
           for r in data if r['frame'] in (1,121))
for side in ['left','right']:
    seq=[r for r in data if r['side']==side]
    assert min(r['tipDistance'] for r in seq)>.020
    assert max(abs(r['palmForward']-q['palmForward']) for q,r in zip(seq,seq[1:]))<.2
print('PASS Blender hand pose and continuity checks.')
