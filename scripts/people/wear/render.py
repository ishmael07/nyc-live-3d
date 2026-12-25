"""Finished folders in Blender, with sun and sky: whether folds, seams and shine come out right in another program than the quick pictures of kit.py.
    python render.py <out.png> <look>[:pose[:turn]] ...     people side by side; pose: stand, stride, other, sit, up, look; turn in degrees (0 = towards us)
    near=1 in the surroundings: head and chest only. Blender is started with WEAR_BLENDER (a command that takes a script and its arguments)."""
import os, sys, json, subprocess, tempfile, numpy as np
def prepare(out, names):
    from check import Worn, OUT, POSES, STAND, pose, skin
    L = []; d = tempfile.mkdtemp()
    for i, a in enumerate(names):
        n, q, turn = (a.split(':') + ['', ''])[:3]; w = Worn(f'{OUT}/{n}'); A = pose(w, **(STAND if q in ('', 'stand') else POSES[q])); X, N = skin(w.P, w.BI, w.BW, A, w.N); t = np.radians(float(turn or 25)); R = np.array([[np.cos(t), -np.sin(t), 0], [np.sin(t), np.cos(t), 0], [0, 0, 1]]); np.savez(f'{d}/{i}.npz', P=X @ R.T, N=N @ R.T, UV=w.UV, F=w.F, M=w.M)
        L.append(dict(file=f'{d}/{i}.npz', mats=[dict(name=m, color=w.file(m, 'color'), normal=w.file(m, 'normal'), orm=w.file(m, 'orm'), alpha=m.endswith('opacity') or m in w.info.get('alpha', []), ours=os.path.exists(f'{w.d}/{m}_orm.png')) for m in w.mats], high=1.60 if w.info['build'] == 'm' else 1.52))
    json.dump(dict(out=out, people=L, near=os.environ.get('near') == '1'), open(f'{d}/job.json', 'w')); subprocess.run([*os.environ.get('WEAR_BLENDER', 'bash /tmp/claude-0/s/700453696458/scratchpad/lab/bl.sh').split(), os.path.abspath(__file__), '--blender', f'{d}/job.json'], check=True)
def render(job):
    import bpy, math; from mathutils import Vector
    J = json.load(open(job)); bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; near = J['near']; step = .72 if near else 1.05
    def stuff(m):
        M = bpy.data.materials.new(m['name']); M.use_nodes = True; T = M.node_tree; n, l = T.nodes, T.links; b = n.get('Principled BSDF') or n.new('ShaderNodeBsdfPrincipled')
        def pic(path, raw): t = n.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path, check_existing=True); t.image.colorspace_settings.name = 'Non-Color' if raw else 'sRGB'; return t
        if m['color']: c = pic(m['color'], False); l.new(c.outputs['Color'], b.inputs['Base Color']); m['alpha'] and l.new(c.outputs['Alpha'], b.inputs['Alpha'])
        b.inputs['Roughness'].default_value = .55 if m['name'].endswith('head') else .8
        if m['ours']:
            o = pic(m['orm'], True); s = n.new('ShaderNodeSeparateColor'); l.new(o.outputs['Color'], s.inputs['Color']); l.new(s.outputs['Green'], b.inputs['Roughness']); l.new(s.outputs['Blue'], b.inputs['Metallic'])
        if m['normal'] and m['ours']: t = pic(m['normal'], True); k = n.new('ShaderNodeNormalMap'); l.new(t.outputs['Color'], k.inputs['Color']); l.new(k.outputs['Normal'], b.inputs['Normal'])
        return M
    for i, p in enumerate(J['people']):
        q = np.load(p['file']); P = q['P'].astype(float); P[:, 0] += (i - (len(J['people']) - 1) / 2) * step; me = bpy.data.meshes.new('m'); me.from_pydata(P.tolist(), [], q['F'].tolist()); uv = me.uv_layers.new(name='uv'); uv.data.foreach_set('uv', q['UV'][q['F'].ravel()].astype('f4').ravel()); [me.materials.append(stuff(m)) for m in p['mats']]; me.polygons.foreach_set('material_index', q['M'].astype('i4')); me.shade_smooth(); me.normals_split_custom_set_from_vertices(q['N'].tolist()); S.collection.objects.link(bpy.data.objects.new('o', me))
    bpy.ops.mesh.primitive_plane_add(size=40); g = bpy.context.object; G = bpy.data.materials.new('g'); G.use_nodes = True; G.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.32, .32, .33, 1); g.data.materials.append(G)
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.52, .62, .80, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55; l = bpy.data.lights.new('s', 'SUN'); l.energy = 3.2; l.angle = .01; l.color = (1, .91, .80); lo = bpy.data.objects.new('s', l); lo.rotation_euler = (math.radians(58), 0, math.radians(-38)); S.collection.objects.link(lo)
    z = J['people'][0]['high'] - .10 if near else .92; c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); S.collection.objects.link(co); S.camera = co; n = len(J['people']); W = 560 * n if near else 420 * n; H = 720 if near else 860; c.lens = 85; c.sensor_width = 36; wide = step * n * 1.02; co.location = (0, -wide * 85 / 36, z + .12); co.rotation_euler = (Vector((0, 0, z)) - co.location).to_track_quat('-Z', 'Y').to_euler()
    S.render.engine = 'CYCLES'; S.cycles.samples = 24; S.cycles.use_denoising = True; S.render.resolution_x = W; S.render.resolution_y = H; S.render.threads_mode = 'FIXED'; S.render.threads = 2; S.view_settings.view_transform = 'AgX'; S.render.filepath = J['out']; bpy.ops.render.render(write_still=True)
if __name__ == '__main__': render(sys.argv[-1]) if '--blender' in sys.argv else prepare(sys.argv[1], sys.argv[2:])
