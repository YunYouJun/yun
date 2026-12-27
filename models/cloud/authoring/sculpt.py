"""Coordinates here are SVG units, +Y up, +Z towards us. Ten units = 1 m."""
import math
import bmesh
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree


def distance(points):
    # The SVG is the union of a circle and a horizontal capsule. Use a narrow
    # fillet at the silhouette, widening into a continuous cheek towards camera.
    x, y, z = points.T
    dome = np.sqrt(x*x + (y - 0.113044)**2 + (z * 1.07)**2) - 17.182609
    dome += 0.032 * np.minimum(y + 4, 0)**2
    end = np.maximum(abs(x) - 14.921739, 0)
    base = np.sqrt(end*end + (y + 6.217391)**2 + (z * 0.96)**2) - 11.078261
    k = 1.65 + 10 * (1 - np.exp(-0.008 * z*z))
    return np.minimum(dome, base) - np.maximum(k - abs(dome - base), 0)**3 / (6*k*k)


def shell():
    # Relax an icosphere on the implicit surface, retaining closed, welded
    # connectivity. No UV seam or dense poles under the deformation brush.
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=6, radius=1)
    bm.verts.index_update()
    p = np.array([tuple(v.co) for v in bm.verts], dtype=float)
    triangles = [[v.index for v in f.verts] for f in bm.faces]
    edges = np.array([[v.index for v in e.verts] for e in bm.edges])
    bm.free()
    src, dst = np.vstack((edges, edges[:, ::-1])).T
    degree = np.bincount(src)[:, None]
    direction = p * [26, 17.3, 16]
    low, high = np.zeros(len(p)), np.full(len(p), 1.5)
    for _ in range(21):
        radius = (low + high) * 0.5
        exterior = distance(direction * radius[:, None]) > 0
        high[exterior], low[~exterior] = radius[exterior], radius[~exterior]
    p = direction * radius[:, None]
    for i in range(82):
        delta = p[dst] - p[src]
        if i > 12:
            # Repel short edges to avoid pinching at the shoulder junctions.
            delta *= (1 - 0.59 / np.linalg.norm(delta, axis=1))[:, None]
        p += 0.55 * np.stack([np.bincount(src, a) for a in delta.T], axis=1) / degree
        gradient = np.stack([distance(p + d) - distance(p - d)
                             for d in np.eye(3) * 0.01], axis=1) / 0.02
        p -= gradient * (distance(p) / (gradient**2).sum(axis=1))[:, None]
    lengths = np.linalg.norm(p[src] - p[dst], axis=1)
    print(f'Shell: {len(p)} vertices, {len(triangles)} triangles, '
          f'edge length {lengths.min():.3f}..{lengths.max():.3f}')
    return p, triangles


def blender_coords(vertices):
    return [(x/10, -z/10, y/10) for x, y, z in vertices]


def mesh(name, vertices, polygons, material):
    data = bpy.data.meshes.new(name)
    data.from_pydata(blender_coords(vertices), [], polygons)
    assert not data.validate()
    data.update()
    data.polygons.foreach_set('use_smooth', np.ones(len(data.polygons), dtype=bool))
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(material)
    return obj


class Sculpt:
    def __init__(self, body, eye, blush, idle):
        vertices, triangles = shell()
        self.surface = BVHTree.FromPolygons(vertices.tolist(), triangles, all_triangles=True)
        self.body = mesh('Cloud', vertices, triangles, body)
        self.eye, self.blush = eye, blush
        self.eyes = {}
        self.cheeks = []
        for side, key in [(-1, 'left'), (1, 'right')]:
            points, faces = self.capsule(side, idle[key], idle['gaze'])
            self.eyes[key] = mesh('Eye_' + key, points, faces, eye)
            self.cheeks.append(self.cheek('Blush_' + key, side))

    def point(self, x, y, lift):
        hit = self.surface.ray_cast((x, y, 25), (0, 0, -1))[0]
        return (x, y, hit.z + lift)

    def capsule(self, side, shape, gaze):
        # Round-ended stroke sampled around a circular arc. The outer bevel
        # returns just inside the body, like an inlaid silicone insert.
        length, width, angle, bend = shape
        angle = math.radians(angle)
        ca, sa = math.cos(angle), math.sin(angle)
        vertices, faces = [], []

        def put(t, u, v, lift):
            a = bend * t
            x = math.sin(a) * length / bend if bend else length * t
            y = (math.cos(a) - (1 + math.cos(bend))/2) * length / bend if bend else 0
            x += u * math.cos(a) + v * math.sin(a)
            y += v * math.cos(a) - u * math.sin(a)
            px = side * (5.33 - x*ca + y*sa) + gaze[0]
            py = -2.6 + y*ca + x*sa + gaze[1]
            vertices.append(self.point(px, py, lift))
            return len(vertices) - 1

        steps, arc = 12, 16
        spine = [put(t, 0, 0, 0.22) for t in np.linspace(-1, 1, steps + 1)]
        prev = spine[:-1] + [spine[-1]] * arc + spine[:0:-1] + [spine[0]] * arc
        for fraction, lift in [(0.47, 0.205), (0.84, 0.16), (0.97, 0.11), (1, 0.04), (1, -0.09)]:
            r = width * fraction
            ring = []
            for sign in (1, -1):
                for i in range(steps):
                    ring.append(put(sign * (2*i/steps - 1), 0, -sign*r, lift))
                for a in np.arange(arc) * math.pi / arc:
                    ring.append(put(sign, sign*r*math.sin(a), -sign*r*math.cos(a), lift))
            for i, pt in enumerate(ring):
                face = list(dict.fromkeys((prev[i-1], ring[i-1], pt, prev[i])))
                faces.append(face if side == -1 else face[::-1])
            prev = ring
        return vertices, faces

    def cheek(self, name, side):
        x, y = side * 9.4, -8.8
        vertices, faces, fades = [self.point(x, y, 0.055)], [], [1]
        n = 32
        for ring in range(1, 7):
            r = ring/6
            for a in np.arange(n) * 2*math.pi/n:
                vertices.append(self.point(x + 4.7*r*math.cos(a), y + 2.6*r*math.sin(a), 0.055))
                fades.append((1 - r**2)**2)
            for i in range(n):
                a, b = 1 + (ring-1)*n + i, 1 + (ring-1)*n + (i+1) % n
                faces.append([0, a, b] if ring == 1 else [a-n, a, b, b-n])
        obj = mesh(name, vertices, faces, self.blush)
        colors = obj.data.color_attributes.new(name='Falloff', type='FLOAT_COLOR', domain='POINT')
        for c, alpha in zip(colors.data, fades):
            c.color = (*self.blush.diffuse_color[:3], alpha)
        return obj

    def pose_library(self, scene, poses):
        """Keep the native keys for editing. One marked frame per expression."""
        for obj in [*self.eyes.values(), *self.cheeks]:
            obj.parent = self.body
        for side, key in [(-1, 'left'), (1, 'right')]:
            obj = self.eyes[key]
            obj.shape_key_add(name='Basis')
            for name, pose in poses.items():
                if name == 'idle':
                    continue
                shape = obj.shape_key_add(name=name, from_mix=False)
                points, _ = self.capsule(side, pose[key], pose['gaze'])
                for point, coord in zip(shape.data, blender_coords(points)):
                    point.co = coord
                for frame, label in enumerate(poses, 1):
                    shape.value = float(name == label)
                    shape.keyframe_insert('value', frame=frame)

        opacity = self.blush.node_tree.nodes['Opacity'].inputs[1]
        for frame, (name, pose) in enumerate(poses.items(), 1):
            scene.timeline_markers.new(name, frame=frame)
            yaw, pitch, roll = map(math.radians, pose['tilt'])
            self.body.rotation_euler = (pitch, -roll, yaw)
            self.body.keyframe_insert('rotation_euler', frame=frame)
            opacity.default_value = pose['blush']
            opacity.keyframe_insert('default_value', frame=frame)
        scene.frame_start, scene.frame_end = 1, len(poses)
        scene.frame_set(1)
