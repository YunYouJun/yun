"""Run with Blender in background mode. See ../README.md for commands."""
import argparse
import json
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'authoring'))
from sculpt import Sculpt

LOCAL = ROOT / 'local'
RENDERS = LOCAL / 'cycles'
POSES = json.loads((ROOT / 'src/expressions.json').read_text())
VIEWS = {'front': (0, -1, 0), 'three-quarter': (0.78, -1, 0.29),
         'side': (1, 0, 0), 'back': (0, 1, 0), 'top': (0, 0, 1)}


def rgb(hex_color):
    def linear(c):
        return c/12.92 if c <= 0.04045 else ((c+0.055)/1.055)**2.4
    return tuple(linear(c/255) for c in bytes.fromhex(hex_color)) + (1,)


def material(name, color, roughness):
    mat = bpy.data.materials.new(name)
    if bpy.app.version < (5, 0, 0):
        mat.use_nodes = True
    mat.use_backface_culling = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = rgb(color)
    bsdf.inputs['Roughness'].default_value = roughness
    mat.diffuse_color = rgb(color)
    return mat, bsdf.inputs


def mascot():
    body, satin = material('Marshmallow', 'FFFFFF', 0.57)
    satin['Subsurface Weight'].default_value = 0.095
    satin['Subsurface Radius'].default_value = (1, 0.6, 0.35)
    satin['Subsurface Scale'].default_value = 0.18
    eye, _ = material('Sky', '1D8CF8', 0.36)
    blush, rose = material('Rose', 'FFB3C0', 0.75)
    blush.surface_render_method = 'BLENDED'
    tree = blush.node_tree
    fade = tree.nodes.new('ShaderNodeVertexColor')
    fade.layer_name = 'Falloff'
    fade.location = (-700, -350)
    tree.links.new(fade.outputs['Color'], rose['Base Color'])
    strength = tree.nodes.new('ShaderNodeMath')
    strength.name, strength.operation = 'Opacity', 'MULTIPLY'
    strength.location = (-450, -350)
    tree.links.new(fade.outputs['Alpha'], strength.inputs[0])
    tree.links.new(strength.outputs[0], rose['Alpha'])
    return Sculpt(body, eye, blush, POSES['idle'])


def look(obj, direction, radius):
    obj.location = Vector(direction).normalized() * radius
    obj.rotation_euler = (-obj.location).to_track_quat('-Z', 'Y').to_euler()


def studio(scene, samples):
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 5
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = 'Khronos PBR Neutral'
    scene.world = bpy.data.worlds.new('Blue sky')
    if bpy.app.version < (5, 0, 0):
        scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get('Background')
    bg.inputs[1].default_value = 0.55
    mix = scene.world.node_tree.nodes.new('ShaderNodeMixRGB')
    mix.inputs[1].default_value = rgb('CBDEFF')
    mix.inputs[2].default_value = rgb('B3DFFF')
    rays = scene.world.node_tree.nodes.new('ShaderNodeLightPath')
    rays.location = (-640, 0)
    mix.location = (-350, 0)
    scene.world.node_tree.links.new(rays.outputs[0], mix.inputs[0])
    scene.world.node_tree.links.new(mix.outputs[0], bg.inputs[0])

    def softbox(name, pos, watts, size, color):
        bpy.ops.object.light_add(type='AREA')
        light = bpy.context.object
        light.name = name
        light.data.shape = 'DISK'
        light.data.size, light.data.energy = size, watts
        light.data.color = rgb(color)[:3]
        look(light, pos, Vector(pos).length)

    softbox('Warm silk', (-4, -5, 6), 665, 5.6, 'FFF2E6')
    softbox('Bounce', (5, -4, 1.4), 205, 5, 'DFECFF')
    softbox('Rim', (2, 4, 4), 1350, 4, 'D7ECFF')
    softbox('Edge', (-4, 3, -1.6), 215, 3.5, 'C7E5FF')
    softbox('Silk reflector', (0, -6, -1), 115, 5.5, 'FFF1EB')
    bpy.ops.object.camera_add()
    scene.camera = cam = bpy.context.object
    cam.data.type, cam.data.ortho_scale = 'ORTHO', 6.6
    look(cam, VIEWS['front'], 12)
    return cam


def sheet(paths, cols, name):
    # Blender's image API uses bottom-up RGBA.
    tiles = []
    for path in paths:
        image = bpy.data.images.load(str(path))
        w, h = image.size
        buf = np.empty(w*h*4, dtype=np.float32)
        image.pixels.foreach_get(buf)
        tiles.append(buf.reshape(h, w, 4))
        bpy.data.images.remove(image)
    rows = [np.hstack(tiles[i:i+cols]) for i in range(0, len(tiles), cols)]
    data = np.vstack(rows[::-1])
    result = bpy.data.images.new(name, width=w*cols, height=h*len(rows), float_buffer=False)
    result.pixels.foreach_set(data.ravel())
    result.filepath_raw = str(RENDERS / (name + '.png'))
    result.file_format = 'PNG'
    result.save()
    bpy.data.images.remove(result)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--render', action='store_true')
    parser.add_argument('--width', type=int, default=1080)
    parser.add_argument('--samples', type=int, default=48)
    opts = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    assert bpy.app.version >= (4, 4, 0)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.context.preferences.filepaths.file_preview_type = 'NONE'
    RENDERS.mkdir(parents=True, exist_ok=True)
    (ROOT / 'assets').mkdir(exist_ok=True)
    scene = bpy.context.scene
    rig = mascot()
    # Blender maps alpha = 0 to MASK. A sub-quantization opacity keeps the
    # exported cheek pads blendable and invisible at rest.
    opacity = rig.blush.node_tree.nodes['Opacity'].inputs[1]
    opacity.default_value = 0.00001
    bpy.ops.export_scene.gltf(filepath=str(ROOT / 'assets/cloud.glb'), export_format='GLB',
                              export_animations=False, export_texcoords=False,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False,
                              export_copyright='YunYouJun / Ai_Floverse · CC BY-NC-SA 4.0')
    opacity.default_value = 0
    rig.pose_library(scene, POSES)
    cam = studio(scene, opts.samples)
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.region_3d.view_perspective = 'CAMERA'
            space.overlay.show_overlays = False
            space.shading.type = 'MATERIAL'
    scene.render.resolution_x = opts.width
    scene.render.resolution_y = opts.width * 3 // 4
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = rig.body
    bpy.ops.wm.save_as_mainfile(filepath=str(LOCAL / 'cloud.blend'))
    if not opts.render:
        return

    def render(name, direction=VIEWS['front']):
        path = RENDERS / (name + '.png')
        look(cam, direction, 12)
        scene.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        return path

    images = [render(name, d) for name, d in VIEWS.items()]
    body = rig.body.data.materials[0].node_tree.nodes['Principled BSDF'].inputs
    eye = rig.eye.node_tree.nodes['Principled BSDF'].inputs
    body['Base Color'].default_value = rgb('4B86C8')
    eye['Base Color'].default_value = rgb('FFFFFF')
    images.append(render('classic'))
    sheet(images, 3, 'turnaround')
    body['Base Color'].default_value = rgb('FFFFFF')
    eye['Base Color'].default_value = rgb('1D8CF8')
    scene.render.resolution_percentage = 55
    images = []
    for frame, name in enumerate(POSES, 1):
        scene.frame_set(frame)
        images.append(render(name))
    sheet(images, 4, 'expressions')


if __name__ == '__main__':
    main()
