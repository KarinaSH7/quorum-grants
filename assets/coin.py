"""Render the Quorum medallion with Blender 5.3 in the assets folder."""
import bpy, math, os
from mathutils import Vector
from math import pi,sin,cos
b=bpy
b.ops.wm.read_factory_settings(use_empty=True)
s=b.context.scene
s.render.engine='CYCLES'
s.cycles.samples=12
s.cycles.use_denoising=True
s.render.resolution_x=s.render.resolution_y=660
s.render.resolution_percentage=100
s.render.film_transparent=True
s.render.image_settings.file_format='WEBP';s.render.image_settings.quality=94
s.render.filepath=os.path.abspath('coin.webp')
s.world=b.data.worlds.new('Studio')
s.world.color=(.11,.1,.085)
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
def metal(name,c,m,r):
 mat=b.data.materials.new(name)
 mat.use_nodes=True
 node=mat.node_tree.nodes.get("Principled BSDF")
 node.inputs["Base Color"].default_value=(*c,1)
 node.inputs["Metallic"].default_value=m
 node.inputs["Roughness"].default_value=r
 return mat
gold=metal('Champagne',(1,.57,.13),.92,.25)
rim=metal('Edge',(1,.73,.28),.92,.17)
black=metal('Graphite',(.025,.028,.029),.66,.32)
bronze=metal('Shadow',(.25,.1,.015),.9,.34)
def finish(o,m,d):
 o.data.materials.append(m)
 if d:
  mod=o.modifiers.new('Cut edge','BEVEL');mod.width=d;mod.segments=4
  o.modifiers.new('Normals','WEIGHTED_NORMAL')
def disk(radius,z,depth,m,d):
 b.ops.mesh.primitive_cylinder_add(vertices=192,radius=radius,depth=depth,location=(0,0,z))
 finish(b.context.object,m,d)
disk(1,0,.19,bronze,.02)
disk(1.012,.092,.048,gold,.014)
disk(1.012,-.092,.048,rim,.014)
disk(.953,.113,.023,black,.008)
for r,t,z,m in [(.963,.014,.122,rim),(.926,.004,.13,gold),(.785,.007,.13,gold),(.758,.003,.13,bronze)]:
 b.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=180,minor_segments=10,location=(0,0,z))
 finish(b.context.object,m,0)
for n,r,w,h,z,d,m in [(160,1,.023,.024,0,.146,gold),(96,.856,.056,.009,.131,.01,rim)]:
 for i in range(n):
  a=i*2*pi/n
  b.ops.mesh.primitive_cube_add(size=1,location=(r*cos(a),r*sin(a),z))
  o=b.context.object;o.dimensions=(w*(1.7 if i%8==0 and n==96 else 1),h,d)
  b.ops.object.transform_apply(location=False,rotation=False,scale=True)
  o.rotation_euler.z=a
  finish(o,m,.003)
def glyph(points,m):
 pts=[((x-23)*.028,(24-y)*.028,z) for z in [.125,.22] for x,y in points]
 n=len(points)
 faces=[list(reversed(range(n))),list(range(n,n*2))]+[(j,(j+1)%n,n+(j+1)%n,n+j) for j in range(n)]
 mesh=b.data.meshes.new('Emblem');mesh.from_pydata(pts,[],faces);mesh.update()
 o=b.data.objects.new('Quorum',mesh);s.collection.objects.link(o)
 b.context.view_layer.objects.active=o;o.select_set(True)
 b.ops.object.mode_set(mode='EDIT');b.ops.mesh.select_all(action='SELECT');b.ops.mesh.normals_make_consistent(inside=False);b.ops.object.mode_set(mode='OBJECT');o.select_set(False)
 finish(o,m,.015)
glyph([(23,1),(43,12),(43,34),(36,38),(30,32),(35,29),(35,17),(23,10),(11,17),(11,30),(23,37),(26,35),(32,41),(23,47),(3,35),(3,12)],gold)
glyph([(23,15),(31,20),(31,26),(28,28),(44,42),(38,46),(18,28),(18,20)],rim)
def aim(o):
 o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
b.ops.object.camera_add(location=(2,-2.8,6))
cam=b.context.object;aim(cam);cam.rotation_euler.rotate_axis('Z',-.73)
cam.data.type='ORTHO';cam.data.ortho_scale=2.22;s.camera=cam
for pos,power,size,color in [((-3,3,4),520,3,(1,.96,.82)),((4,-1,3),280,2,(1,.8,.48)),((-2,-3,1),190,2,(.77,.85,1)),((1,3,-1),400,2,(1,.66,.25))]:
 b.ops.object.light_add(type='AREA',location=pos)
 o=b.context.object;aim(o);o.data.energy=power;o.data.size=size;o.data.color=color
b.ops.render.render(write_still=True)
