"""Install Backflip and BackflipFace as selectable Action assets. Keep Hello as default."""
import bpy,sys,json,math
from pathlib import Path
from mathutils import Vector,Quaternion
out=Path(sys.argv[sys.argv.index('--')+1])
scene=bpy.context.scene
rig=bpy.data.objects['Xiaoyun']
sk=bpy.data.objects['Expression'].data.shape_keys
scene.frame_set(1)
saved=[(o,o.animation_data.action,o.animation_data.action_slot) for o in [rig,sk]]
for o,_,_ in saved:
    o.animation_data.action.use_fake_user=True
    o.animation_data.action=None
motion=bpy.data.actions.new('Backflip')
face=bpy.data.actions.new('BackflipFace')
rig.animation_data.action=motion
sk.animation_data.action=face
data=json.loads((out/'Backflip.json').read_text())
for frame,row in enumerate(data,1):
    for name,(x,y,z,w) in row['rot'].items():
        b=rig.pose.bones[name]
        b.rotation_mode='QUATERNION'
        b.rotation_quaternion=Quaternion((w,x,y,z))
        b.keyframe_insert(data_path='rotation_quaternion',frame=frame,group=name)
    r=rig.pose.bones['root']
    r.location=row['pos']
    r.keyframe_insert(data_path='location',frame=frame,group='root')
    for k in list(sk.key_blocks)[1:]:
        k.value=row['face'].get(k.name,0)
        k.keyframe_insert(data_path='value',frame=frame,group='Expression')
for a in [motion,face]:
    a.use_fake_user=True
    a.asset_mark()
    a.asset_data.description='小云 · 后空翻 · 第 43 帧起跳，第 61 帧倒立，第 79 帧触地。配套动作 Backflip 与 BackflipFace。'
    for layer in a.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for fc in bag.fcurves:
                    for pt in fc.keyframe_points:pt.interpolation='LINEAR'
worst=0
for frame,row in enumerate(data,1):
    scene.frame_set(frame)
    bpy.context.view_layer.update()
    for name,(x,y,z) in row['test'].items():
        ref=Vector((x,-z,y))
        err=(rig.pose.bones[name].head-ref).length
        if err>worst:worst=err;where=(frame,name,rig.pose.bones[name].head.copy(),ref)
print('Joint delta',worst,where)
assert worst<.0001
for o,a,slot in saved:
    o.animation_data.action=a
    o.animation_data.action_slot=slot
rig.pose.bones['root'].location=(0,0,0)
rig.pose.bones['root'].rotation_quaternion=Quaternion()
for pb in rig.pose.bones:
    pb.rotation_quaternion=Quaternion()
scene.frame_set(1)
bpy.context.view_layer.update()
note=next(t for t in bpy.data.texts if 'READ ME' in t.name)
note.write('\n后空翻动作另存为 Backflip，配套的 Expression 形态键动作为 BackflipFace。播放第 1 到 97 帧，建议使用侧视，包含向后的位移。默认仍为挥手循环。\n')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Yun-Q5.2.blend'),compress=True,relative_remap=False)
