"""Open the *saved* .blend and inspect pose, morph controls, optional clips and skin."""
import bpy,json,sys,math
from pathlib import Path
from mathutils import Vector
out=Path(sys.argv[sys.argv.index('--')+1])
scene=bpy.context.scene
rig=bpy.data.objects['Xiaoyun']
O=bpy.data.objects
clips=['Clip_Original','Clip_Star','Clip_Home']
expected=['hips','spine','head']+[sd+n for sd in ['left','right'] for n in ['UpperArm','LowerArm','Hand','UpperLeg','LowerLeg','Foot']]
bones=rig.data.bones
assert all(n in bones for n in expected)
H={b.name:b.parent.name if b.parent else None for b in bones}
assert H['clipSocket']=='head'
for name in clips:assert O[name].parent_bone=='clipSocket'
for o in scene.objects:
    if o.type!='MESH' or o.name in clips:continue
    assert o.modifiers['Humanoid'].object==rig
    for v in o.data.vertices:
        assert 0<len(v.groups)<=4
        assert abs(sum(g.weight for g in v.groups)-1)<.0001
        assert all(math.isfinite(a) for a in v.co)
keys=O['Expression'].data.shape_keys.key_blocks
expressions=[k.name for k in keys][1:]
for k in list(keys)[1:]:
    assert max((q.co-b.co).length for q,b in zip(k.data,keys[0].data))>.001
    assert max((q.co-b.co).length for q,b in zip(k.data,keys[0].data))<.11
tests=[]
for i in [0,1,2,3,0]:
    rig['clip']=i
    rig.update_tag()
    bpy.context.view_layer.update()
    relative=None
    for f in [1,12,46,93,121]:
        scene.frame_set(f)
        bpy.context.view_layer.update()
        vis=[name for name in clips if not O[name].hide_render and not O[name].hide_viewport]
        assert vis==([clips[i-1]] if i else []),(vis,i,f)
        if vis:
            m=(rig.matrix_world@rig.pose.bones['clipSocket'].matrix).inverted()@O[vis[0]].matrix_world
            if relative is None:relative=m
            assert all(abs(m[a][b]-relative[a][b])<.0001 for a in range(4) for b in range(4))
        if f==12:assert keys['blinkLeft'].value>.999 and keys['blinkRight'].value>.999
        if f==46:assert keys['blinkLeft'].value<.001 and keys['blinkRight'].value>.999
        if f==1 or f==121:assert all(abs(k.value)<.001 for k in list(keys)[1:])
        if f==46:assert rig.pose.bones['rightHand'].tail.z>.90
        if f==93:assert rig.pose.bones['leftFoot'].head.z>.12
        tests.append([i,f])
for f in range(1,122):
    scene.frame_set(f)
    assert all(c>0 for b in rig.pose.bones for c in b.scale)
    assert sum(keys[n].value for n in ['aa','ee','ih','ou','oh','close'])<1.0001
assert any(i.packed_file and i.name.startswith('01 • Xiaoyun') for i in bpy.data.images)
wave=rig.animation_data.action
slot=rig.animation_data.action_slot
assert wave.name=='XiaoyunAction'
archive=bpy.data.actions['Portrait']
assert archive.asset_data and archive.use_fake_user
scene.frame_set(1)
rig.animation_data.action=archive
scene.frame_set(1)
bpy.context.view_layer.update()
assert rig.pose.bones['head'].rotation_quaternion.angle>.20
assert rig.pose.bones['leftLowerLeg'].rotation_quaternion.angle>.15
if 'proof' in sys.argv:
    scene.camera=O['Front']
    scene.render.resolution_percentage=50
    scene.cycles.samples=8
    scene.render.filepath=str(out/'checkPortrait.png')
    bpy.ops.render.render(write_still=True)
rig.animation_data.action=wave
rig.animation_data.action_slot=slot
scene.frame_set(1)
bpy.context.view_layer.update()
assert rig.pose.bones['head'].rotation_quaternion.angle<.001
assert rig.pose.bones['leftLowerLeg'].rotation_quaternion.angle<.001
report={'poseAsset':archive.name,'bones':H,'humanoidRequired':expected,'morphs':expressions,'clipFrames':tests,'fps':30,'range':[1,121]}
(out/'rig.json').write_text(json.dumps(report,indent=2))
print('PASS',len(H),'bones',len(expressions),'morphs',len(tests),'pose+clip checks')
if 'proof' in sys.argv:
    for f,c,cam in [(1,0,'Front'),(46,2,'Three quarters'),(93,3,'Profile')]:
        rig['clip']=c
        rig.update_tag()
        scene.frame_set(f)
        scene.camera=O[cam]
        scene.render.resolution_percentage=50
        scene.cycles.samples=8
        scene.render.filepath=str(out/f'check{f}.png')
        bpy.ops.render.render(write_still=True)
