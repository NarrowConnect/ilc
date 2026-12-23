"""Gera as miniaturas do Conflito a partir do modelo do dono (docs/30).

Uso (Python com `pip install bpy`; não precisa do Blender instalado):
    python -I scripts/modelos/tropas.py clone_commander.blend apps/web/src/conflict/assets/tropas.glb

O original tem mais de 100 mil triângulos. Aqui cada peça da armadura vira a própria casca convexa,
reduzida a poucos triângulos, com cor por vértice. O que é azul no original sai em branco, numa malha
separada (`-team`), porque recebe a cor da nação. O capacete é próprio do projeto: visor em faixa,
sem os respiros, a antena e a crista do original.
"""

import json
import math
import struct
import sys

import bpy  # antes do bmesh, que só existe depois dele
import bmesh
from mathutils import Matrix, Quaternion, Vector

HEIGHT = 0.74  # altura da peça no mapa, com o capacete
# Proporção de miniatura: cabeça maior, corpo mais largo e pernas mais curtas. De longe, é o que se lê.
HEAD = 1.6
LIMB = 1.16
WIDE = 1.14
LEGS = 0.76

WHITE, DARK, GOLD, STEEL, VISOR = '#e9e6de', '#262b33', '#d4a53a', '#7d8791', '#10151d'
TEAM = None  # branco na malha da nação

# (peças do original, triângulos, cor, escala, patentes); {S} vale para os dois lados.
ALL = ('recruta', 'veterano', 'comandante', 'busto')
FOOT = ALL[:3]
TOP = ('veterano', 'comandante')
PARTS = [
    (['Helmet_LowerShell'], 64, WHITE, HEAD, ALL),
    (['Helmet_Dome'], 54, TEAM, HEAD, ALL),
    (['Helmet_BrowBand'], 36, GOLD, HEAD, TOP + ('busto',)),
    (['Helmet_BrowBand'], 28, DARK, HEAD, ('recruta',)),
    (['Helmet_Visor_Eyes'], 28, VISOR, HEAD, ALL),
    (['Helmet_EarCap_{S}'], 12, STEEL, HEAD, ALL),
    (['Helmet_Neck'], 12, DARK, 1, ALL),
    (['Torso_Cuirass'], 56, WHITE, 1, ALL),
    (['Torso_ChestBand'], 36, TEAM, 1.02, ALL),
    (['Torso_ChestBlue'], 20, TEAM, 1.1, ALL),
    (['Emblem_Chest_RingOut'], 14, GOLD, 1.7, TOP + ('busto',)),
    (['Torso_CoreSuit'], 36, DARK, 1, FOOT),
    (['Torso_AbPlate'], 32, WHITE, 1, FOOT),
    (['Torso_Codpiece'], 12, TEAM, 1, FOOT),
    (['Belt_Strap'], 24, DARK, 1.05, FOOT),
    (['Belt_Buckle'], 12, GOLD, 1.3, FOOT),
    (['Belt_Pouch_{S}'], 12, STEEL, 1.05, FOOT),
    (['Belt_HipBox_{S}'], 12, STEEL, 1.05, FOOT),
    (['Arm_{S}_PauldronDome'], 40, TEAM, 1.1, TOP + ('busto',)),
    (['Arm_{S}_ShoulderBall'], 26, TEAM, 1.35, ('recruta',)),
    (['Arm_{S}_Sleeve'], 16, DARK, LIMB, FOOT),
    (['Arm_{S}_Bicep'], 18, WHITE, LIMB, FOOT),
    (['Arm_{S}_Gauntlet'], 24, WHITE, LIMB, FOOT),
    (['Arm_{S}_Gauntlet_GoldElbow'], 16, GOLD, LIMB, TOP),
    (['Arm_{S}_Palm', 'Arm_{S}_Finger_*'], 18, DARK, 1.2, FOOT),
    (['Leg_{S}_HipPlate'], 24, WHITE, 1.02, FOOT),
    (['Leg_{S}_Thigh'], 24, WHITE, LIMB, FOOT),
    (['Leg_{S}_KneeCore'], 14, DARK, LIMB, FOOT),
    (['Leg_{S}_KneePad'], 16, TEAM, 1.25, FOOT),
    (['Leg_{S}_Shin'], 28, WHITE, LIMB, FOOT),
    (['Leg_{S}_AnkleBand'], 14, DARK, LIMB, FOOT),
    (['Leg_{S}_Boot'], 26, WHITE, 1.22, FOOT),
    (['Leg_{S}_BootSole'], 14, DARK, 1.22, FOOT),
    (['Cape_Cowl'], 32, TEAM, 1.05, ('comandante',)),
]

# Mão direita, mão esquerda, pé direito, pé esquerdo (posição, inclinação), quadril e capa.
POSES = {
    'parado': dict(r=(-0.17, -0.25, 1.06), l=(0.11, -0.31, 1.23), fr=((-0.15, 0.02, 0.1), 0), fl=((0.15, 0, 0.1), 0), hip=(0, 0), cape=5),
    'marcha': dict(r=(-0.17, -0.25, 1.08), l=(0.11, -0.31, 1.25), fr=((-0.12, 0.33, 0.2), 38), fl=((0.12, -0.3, 0.13), -14), hip=(-0.02, -0.03), cape=24),
    'combate': dict(r=(-0.17, -0.19, 1.24), l=(-0.04, -0.4, 1.25), fr=((-0.18, 0.3, 0.12), 10), fl=((0.17, -0.24, 0.1), 0), hip=(-0.03, -0.1), cape=13),
}


def linear(hex_):
    def f(v):
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return [round(255 * f(int(hex_[i : i + 2], 16) / 255)) for i in (1, 3, 5)] + [255]


class Rig:
    def __init__(self):
        self.o = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
        self.o.animation_data_clear()
        self.o.data.pose_position = 'POSE'
        for pb in self.o.pose.bones:
            for c in list(pb.constraints):
                pb.constraints.remove(c)

    def reset(self):
        for pb in self.o.pose.bones:
            pb.matrix_basis = Matrix()
        bpy.context.view_layer.update()

    def aim(self, name, head, direction):
        """Põe o osso em `head` apontando para `direction`, com o menor giro a partir do repouso."""
        b = self.o.data.bones[name]
        q = (b.tail_local - b.head_local).rotation_difference(direction)
        self.o.pose.bones[name].matrix = Matrix.Translation(head) @ (q.to_matrix() @ b.matrix_local.to_3x3()).to_4x4()
        bpy.context.view_layer.update()

    def reach(self, upper, lower, end, target, pole):
        """Dois ossos até o alvo, com a dobra virada para `pole`. A ponta segue o último osso."""
        bones = self.o.data.bones
        a = self.o.pose.bones[upper].head.copy()
        l1, l2 = bones[upper].length, bones[lower].length
        t = Vector(target) - a
        d = min(t.length, (l1 + l2) * 0.995)
        n = t.normalized()
        x = (l1 * l1 - l2 * l2 + d * d) / (2 * d)
        side = Vector(pole) - n * Vector(pole).dot(n)
        mid = a + n * x + side.normalized() * math.sqrt(max(l1 * l1 - x * x, 0))
        tip = a + n * d
        self.aim(upper, a, mid - a)
        self.aim(lower, mid, tip - mid)
        return tip, tip - mid

    def pose(self, p):
        self.reset()
        hips = self.o.pose.bones['hips']
        hips.matrix = Matrix.Translation((0, *p['hip'])) @ hips.matrix
        bpy.context.view_layer.update()
        for s, x in (('R', -1), ('L', 1)):
            tip, d = self.reach(f'upper_arm.{s}', f'forearm.{s}', f'hand.{s}', p[s.lower()], (x * 0.7, 0.35, -1))
            self.aim(f'hand.{s}', tip, d)
            pos, tilt = p[f'f{s.lower()}']
            tip, _ = self.reach(f'thigh.{s}', f'shin.{s}', f'foot.{s}', pos, (x * 0.08, -1, 0))
            foot = self.o.data.bones[f'foot.{s}']
            self.aim(f'foot.{s}', tip, Quaternion((1, 0, 0), math.radians(tilt)) @ (foot.tail_local - foot.head_local))
        for i in range(1, 5):
            c = self.o.pose.bones[f'cape.0{i}']
            q = Matrix.Rotation(math.radians(p['cape'] / (1.4 if i == 1 else 6)), 4, 'X')
            c.matrix = Matrix.Translation(c.head) @ q @ Matrix.Translation(-c.head) @ c.matrix
            bpy.context.view_layer.update()


def points(patterns):
    """Vértices das peças já na pose (só o esqueleto; sem chanfro nem espessura)."""
    dg = bpy.context.evaluated_depsgraph_get()
    out = []
    for pat in patterns:
        for o in bpy.data.objects:
            if o.name == pat or (pat.endswith('*') and o.name.startswith(pat[:-1])):
                ev = o.evaluated_get(dg)
                m = ev.to_mesh()
                out += [ev.matrix_world @ v.co for v in m.vertices]
                ev.to_mesh_clear()
    assert out, patterns
    return out


def reduce(bm, tris):
    me = bpy.data.meshes.new('t')
    bmesh.ops.triangulate(bm, faces=bm.faces)
    n = len(bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('t', me)
    bpy.context.scene.collection.objects.link(o)
    if n > tris:
        o.modifiers.new('d', 'DECIMATE').ratio = tris / n
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    m = ev.to_mesh()
    m.calc_loop_triangles()
    r = [v.co.copy() for v in m.vertices], [tuple(t.vertices) for t in m.loop_triangles]
    ev.to_mesh_clear()
    bpy.data.objects.remove(o)
    return r


def hull(pts, tris):
    bm = bmesh.new()
    for p in pts:
        bm.verts.new(p)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0015)
    r = bmesh.ops.convex_hull(bm, input=bm.verts)
    junk = {v for v in r['geom_interior'] + r['geom_unused'] if isinstance(v, bmesh.types.BMVert)}
    bmesh.ops.delete(bm, geom=list(junk), context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return reduce(bm, tris)


def box(size, at, rot):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation(at) @ rot @ Matrix.Diagonal((*size, 1)))
    return reduce(bm, 99)


def cape():
    """A capa é um pano: reduz a folha e repete do avesso, porque o mapa só desenha a face da frente."""
    dg = bpy.context.evaluated_depsgraph_get()
    src = bpy.data.objects['Cape_Drape']
    for m in src.modifiers:
        m.show_viewport = m.type == 'ARMATURE'
    ev = src.evaluated_get(bpy.context.evaluated_depsgraph_get())
    bm = bmesh.new()
    bm.from_mesh(ev.to_mesh())
    bm.transform(ev.matrix_world)
    v, t = reduce(bm, 56)
    n = len(v)
    return v + [p + Vector((0, -0.012, 0)) for p in v], t + [(c + n, b + n, a + n) for a, b, c in t]


def rifle(p):
    r, l = Vector(p['r']), Vector(p['l'])
    d = (l - r).normalized()
    rot = Quaternion(d.to_track_quat('Y', 'Z')).to_matrix().to_4x4()
    # As mãos passam do punho: a arma fica um pouco à frente dele.
    c = r + d * 0.17 + Vector((0, -0.075, 0.0))
    at = lambda y, z: c + rot.to_3x3() @ Vector((0, y, z))
    return [
        (box((0.06, 0.4, 0.09), at(0, 0), rot), DARK),
        (box((0.035, 0.34, 0.035), at(0.34, 0.015), rot), STEEL),
        (box((0.05, 0.2, 0.12), at(-0.26, -0.03), rot), STEEL),
        (box((0.045, 0.07, 0.15), at(0.05, -0.1), rot), DARK),
    ]


def squat(z):
    hip = 0.95
    return z * LEGS if z < hip else z - hip * (1 - LEGS)


def build(rank, p):
    head = RIG.o.pose.bones['head'].head.copy()
    parts = []
    for names, tris, color, scale, ranks in PARTS:
        if rank not in ranks:
            continue
        sides = 'LR' if '{S}' in names[0] else '-'
        for s in sides:
            pts = points([n.replace('{S}', s) for n in names])
            if names == ['Helmet_Visor_Eyes']:  # faixa larga e contínua, no lugar do visor em T
                mid = sum((q.z for q in pts), 0) / len(pts)
                pts = [Vector((q.x * 1.12, q.y - 0.012, mid - 0.022 + (q.z - mid) * 2.3)) for q in pts]
            v, t = hull(pts, tris)
            helmet = names[0].startswith('Helmet') and scale != 1
            c = head - Vector((0, 0, 0.03)) if helmet else sum(v, Vector()) / len(v)
            parts.append(((([c + (q - c) * scale for q in v]), t), color))
    if rank == 'comandante':
        parts.append((cape(), TEAM))
        # Crista dourada em arco: é o que distingue o comandante visto de cima
        c = head + Vector((0, 0.01, 0.2))
        arc = [math.radians(a) for a in range(38, 173, 19)]
        parts.append((hull([c + Vector((x, 0.32 * math.cos(a), 0.36 * math.sin(a))) for a in arc for x in (-0.03, 0.03)], 40), GOLD))
    if rank != 'busto':
        parts += rifle(p)
    body, team = ([], [], []), ([], [], [])
    for (v, t), color in parts:
        vs, cs, ix = team if color is TEAM else body
        base = len(vs)
        vs += [Vector((q.x * WIDE, q.y * WIDE, squat(q.z))) for q in v]
        cs += [linear(color or '#ffffff')] * len(v)
        ix += [i + base for f in t for i in f]
    return body, team


def write_glb(path, nodes):
    blob, views, acc, meshes = bytearray(), [], [], []

    def view(data, comp, kind, count, target, **extra):
        while len(blob) % 4:
            blob.append(0)
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(data), target=target))
        blob.extend(data)
        acc.append(dict(bufferView=len(views) - 1, componentType=comp, type=kind, count=count, **extra))
        return len(acc) - 1

    for name, (vs, cs, ix) in nodes:
        # Blender: Z para cima, frente em -Y. No mapa: Y para cima, frente em +Z.
        co = [(q.x, q.z, -q.y) for q in vs]
        lo, hi = ([f(c[i] for c in co) for i in range(3)] for f in (min, max))
        pos = view(b''.join(struct.pack('<3f', *c) for c in co), 5126, 'VEC3', len(co), 34962, min=lo, max=hi)
        col = view(bytes(b for c in cs for b in c), 5121, 'VEC4', len(cs), 34962, normalized=True)
        idx = view(struct.pack(f'<{len(ix)}H', *ix), 5123, 'SCALAR', len(ix), 34963)
        meshes.append(dict(name=name, primitives=[dict(attributes=dict(POSITION=pos, COLOR_0=col), indices=idx)]))
    while len(blob) % 4:
        blob.append(0)
    doc = dict(
        asset=dict(version='2.0', generator='scripts/modelos/tropas.py'),
        scene=0,
        scenes=[dict(nodes=list(range(len(meshes))))],
        nodes=[dict(name=m['name'], mesh=i) for i, m in enumerate(meshes)],
        meshes=meshes,
        accessors=acc,
        bufferViews=views,
        buffers=[dict(byteLength=len(blob))],
    )
    js = json.dumps(doc, separators=(',', ':')).encode()
    js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)))
        f.write(struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(blob), b'BIN\0') + blob)


src, out = sys.argv[-2:]
bpy.ops.wm.open_mainfile(filepath=src, use_scripts=False)
for o in bpy.data.objects:  # chanfro e espessura não aparecem no tamanho do mapa
    for m in o.modifiers:
        m.show_viewport = m.type == 'ARMATURE'
RIG = Rig()
nodes, k = [], None
for pose, p in POSES.items():
    RIG.pose(p)
    for rank in FOOT + (('busto',) if pose == 'parado' else ()):
        body, team = build(rank, p)
        zs = [v.z for v in body[0] + team[0]]
        k = k or HEIGHT / (max(zs) - min(zs))  # a mesma escala para todas
        # O busto sai da escotilha: a origem fica na linha do peito.
        base = min(zs) if rank != 'busto' else squat(1.22)
        for part, (v, c, i) in (('body', body), ('team', team)):
            nodes.append((f'{rank}-{part}' if rank == 'busto' else f'{rank}-{pose}-{part}', ([(q - Vector((0, 0, base))) * k for q in v], c, i)))
        print(rank, pose, 'tris', (len(body[2]) + len(team[2])) // 3)
write_glb(out, nodes)
