# Package geometry, rest pose and animation in a single portable glTF.
for o in scene.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'Yun-Q5.2.glb'),export_format='GLB',use_selection=True,
    export_animations=True,export_animation_mode='SCENE',export_anim_scene_split_object=False,
    export_morph_normal=False,export_extras=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,
    export_copyright='Xiaoyun / Ai_Floverse, YunYouJun / Q5.2 adaptation / CC BY-NC-SA 4.0')
# Let non-Blender viewers switch optional clip nodes by toggling their scale.
import struct
glb=out/'Yun-Q5.2.glb'
raw=glb.read_bytes()
length=struct.unpack_from('<I',raw,12)[0]
gltf=json.loads(raw[20:20+length])
blob=raw[20+length:]
for n in gltf['nodes']:
    if n.get('name','').startswith('Clip_'):
        n['scale']=[.00001]*3
# Skinned primitives use the identity global bind transform.
arm=next(n for n in gltf['nodes'] if n.get('name')=='Xiaoyun')
assert not any(k in arm for k in ['translation','rotation','scale','matrix'])
skinned=[i for i in arm['children'] if 'skin' in gltf['nodes'][i]]
arm['children']=[i for i in arm['children'] if i not in skinned]
gltf['scenes'][gltf['scene']]['nodes'].extend(skinned)
# Carry the authored cel bands through unlit glTF rather than requiring an HDRI.
gltf['extensionsUsed']=[e for e in gltf.get('extensionsUsed',[]) if e!='KHR_materials_specular']+['KHR_materials_unlit']
for mat in gltf['materials']:
    mat['doubleSided']=False
    mat['extensions']={'KHR_materials_unlit':{}}
    mat.pop('pbrMetallicRoughness',None)
gltf['animations'][0]['name']='Hello'
# Blender scene export starts at 1/fps. Rebase all glTF time accessors to [0,4].
data=bytearray(blob)
for ai in {s['input'] for s in gltf['animations'][0]['samplers']}:
    a=gltf['accessors'][ai]
    v=gltf['bufferViews'][a['bufferView']]
    assert a['componentType']==5126 and a['type']=='SCALAR'
    pos=8+v.get('byteOffset',0)+a.get('byteOffset',0)
    times=[round(struct.unpack_from('<f',data,pos+4*i)[0]*30-1)/30 for i in range(a['count'])]
    for i,t in enumerate(times):struct.pack_into('<f',data,pos+4*i,t)
    a['min'],a['max']=[min(times)],[max(times)]
blob=bytes(data)
payload=json.dumps(gltf,ensure_ascii=False,separators=(',',':')).encode()
payload+=b' '*(-len(payload)%4)
glb.write_bytes(struct.pack('<4s4I',b'glTF',2,20+len(payload)+len(blob),len(payload),0x4E4F534A)+payload+blob)
for i,o in enumerate(clips,1):
    for prop in ['hide_render','hide_viewport']:
        d=o.driver_add(prop).driver
        v=d.variables.new()
        v.name='choice'
        v.targets[0].id=rig
        v.targets[0].data_path='["clip"]'
        d.expression=f'choice!={i}'
for o in scene.objects:o.select_set(False)
rig.select_set(True)
scene.frame_set(1)
partfile('studio.py')
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Yun-Q5.2.blend'),compress=True)
