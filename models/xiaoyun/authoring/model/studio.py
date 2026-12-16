# Self-contained orthographic model studio. Keep presentation objects out of the GLB.
scene.render.engine='CYCLES'
scene.cycles.samples=12
scene.cycles.max_bounces=2
scene.cycles.transparent_max_bounces=16
scene.cycles.use_denoising=False
scene.view_settings.view_transform='Standard'
scene.render.resolution_x=1280
scene.render.resolution_y=1820
scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG'
scene.render.filepath='//Q5.2-'
scene.render.film_transparent=True
scene.world=bpy.data.worlds.new('Sky')
scene.world.color=(.72,.77,.92)
def portrait(name,a,x=0,y=0):
    cam=bpy.data.cameras.new(name)
    cam.type='ORTHO'
    cam.ortho_scale=1.82
    o=bpy.data.objects.new(name,cam)
    photo.objects.link(o)
    o.location=(x+6*sin(radians(a)),y-6*cos(radians(a)),.784)
    o.rotation_euler=(pi/2,0,radians(a))
    return o
scene.camera=portrait('Front',0)
portrait('Profile',90,y=.094)
portrait('Back',180)
portrait('Three quarters',-27)
# Match the portable unlit glTF palette in Blender.
for m in (paint,line):
    nodes=m.node_tree.nodes
    links=m.node_tree.links
    def node(k,x,y):
        n=nodes.new('ShaderNode'+k)
        n.location=(x,y)
        return n
    attr=next(n for n in nodes if n.type=='VERTEX_COLOR')
    attr.location=(-520,230)
    old=nodes.get('Principled BSDF')
    nodes.remove(old)
    emission=node('Emission',-230,290)
    links.new(attr.outputs[0],emission.inputs[0])
    mixshader=node('MixShader',55,140)
    links.new(emission.outputs[0],mixshader.inputs[1])
    if m==line:
        for o in ink.objects:o.visible_shadow=False
        geom=node('NewGeometry',-255,630)
        trans=node('BsdfTransparent',-220,40)
        links.new(geom.outputs['Backfacing'],mixshader.inputs[0])
        links.new(trans.outputs[0],mixshader.inputs[2])
        links.new(mixshader.outputs[0],nodes.get('Material Output').inputs[0])
    else:
        nodes.remove(mixshader)
        links.new(emission.outputs[0],nodes.get('Material Output').inputs[0])
for ob in photo.objects:
    if ob.type=='CAMERA' and ob!=scene.camera:ob.hide_set(True)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            spc=area.spaces.active
            spc.region_3d.view_perspective='CAMERA'
            spc.region_3d.view_camera_zoom=9
            spc.shading.type='SOLID'
            spc.shading.light='FLAT'
            spc.shading.color_type='VERTEX'
            spc.shading.show_backface_culling=True
            spc.overlay.show_overlays=False
            spc.clip_start=.01
scene.frame_set(1)
