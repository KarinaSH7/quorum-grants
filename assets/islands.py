"""Run from assets with Blender --background --factory-startup --python islands.py"""
import bpy as b, math,random,os
from math import sin,cos,pi
from mathutils import Vector
from random import uniform as u,choice as pick
def look(o,p):
 o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
def mat(h,glow=0):
 m=b.data.materials.new(h)
 c=tuple((v/255)**2.2 for v in bytes.fromhex(h))+(1,)
 m.diffuse_color=c
 m.use_nodes=True
 bs=m.node_tree.nodes.get("Principled BSDF")
 bs.inputs["Base Color"].default_value=c
 if glow:
  bs.inputs['Emission Color'].default_value=c
  bs.inputs['Emission Strength'].default_value=glow
 return m
def put(o,m):
 o.data.materials.append(m)
 return o
def cone(x,y,z,r,t,h,m,n=7):
 b.ops.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=t,depth=h,location=(x,y,z+h/2))
 return put(b.context.object,m)
def box(x,y,z,w,d,h,m,a=0):
 b.ops.mesh.primitive_cube_add(size=1,location=(x,y,z+h/2))
 o=put(b.context.object,m);o.scale=w,d,h;o.rotation_euler.z=a
 return o
def rock(x,y,z,w,d,h,m):
 b.ops.mesh.primitive_ico_sphere_add(subdivisions=1,location=(x,y,z))
 o=put(b.context.object,m);o.scale=w,d,h;o.rotation_euler.z=u(0,6)
def ring(x,y,z,r,w,m,a=0):
 b.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=w,major_segments=80,minor_segments=6,location=(x,y,z),rotation=(pi/2,0,a))
 put(b.context.object,m)
def lamp(p,c,e,size):
 b.ops.object.light_add(type='AREA',location=p)
 l=b.context.object;l.data.energy=e;l.data.color=c;l.data.shape='DISK';l.data.size=size;look(l,(0,0,0))
for i in range(3):
 random.seed(i+8)
 b.ops.wm.read_factory_settings(use_empty=True)
 s=b.context.scene;s.render.engine='CYCLES';s.cycles.samples=7;s.cycles.use_denoising=True
 s.render.resolution_x=s.render.resolution_y=900;s.render.resolution_percentage=100
 s.render.film_transparent=True;s.render.image_settings.file_format='WEBP';s.render.image_settings.quality=95
 s.render.filepath=os.path.abspath('land%d.webp'%i)
 s.world=b.data.worlds.new('Blue hour');s.world.color=(.35,.39,.66)
 s.view_settings.look='AgX - Medium High Contrast'
 b.ops.object.camera_add(location=(0,-16,5.7))
 cam=b.context.object;cam.data.type='ORTHO';cam.data.ortho_scale=7.85;look(cam,(0,0,.15));s.camera=cam
 lamp((-5,-3,7),(1,.64,.38),1150,4);lamp((4,4,4),(1,.44,.25),1800,3);lamp((1,-3,-5),(.23,.42,1),370,4)
 stone=[mat(x) for x in '22233e 373858 444666 565871 242840'.split()]
 pine=[mat(x) for x in '103044 195052 318171 144551'.split()]
 leaf=[mat(x) for x in 'e34468 ff897a fdaf9f c4325e'.split()]
 turf=mat(['af8639','609361','468687'][i]);gold=mat('e89c38');wood=mat('713639');ice=mat('e8d8c4');roof=mat('1f3658');light=mat('ffad38',6);blue=mat('76dcff',3)
 cone(0,0,-2.8,.22,2.8,2.72,stone[1],11)
 cone(0,0,-.32,2.73,2.69,.36,turf,19)
 for j in range(39):
  a=j*2.4;d=u(2.1,2.72);x=d*cos(a);y=d*sin(a);h=u(.74,2.35)
  cone(x,y,-h,.06,u(.36,.71),h+u(-.3,.1),pick(stone),5)
  rock(x,y,-.1,.56,.49,u(.17,.46),pick([turf,turf,pine[1],stone[3]]))
 for j in range(23):
  x=pick([-1,1])*u(1.5,3.5)
  rock(x,u(-1,1),-u(1.3,3),.12,.14,u(.1,.34),pick(stone))
 for j in range(25):
  a=u(-.5,3.65);d=u(1.45,2.68);x=d*cos(a);y=d*sin(a)
  if abs(x)<1.17:continue
  h=u(.56,1.83)
  cone(x,y,0,.06,.04,h,wood)
  for n in range(3):cone(x,y,h*(.18+.21*n),h*(.24-.042*n),0,h*.52,pine[n+1])
 for j in range(14):
  y=-j*.2;x=.58*sin(j*.36)
  box(x,y,.046,.66,.18,.035,ice,-.2*cos(j*.36))
  if j%3==1:
   for side in [-.45,.45]:
    cone(x+side,y,.05,.047,.05,.24,wood)
    cone(x+side,y,.29,.077,.077,.12,light)
 for j in range(4):cone(0,0,.08+j*.113,1.28-j*.12,1.28-j*.12,.115,[roof,ice,roof,gold][j],12)
 if i==0:
  for x in [-.83,.83]:
   cone(x,0,.54,.18,.09,1.77,ice)
   cone(x,0,2.31,.14,0,.5,gold)
  for rad,m,w in [(1.12,gold,.1),(1,light,.037),(.77,gold,.025)]:ring(0,0,1.92,rad,w,m,.23)
  rock(0,0,1.92,.45,.46,.48,light)
  for j in range(24):
   a=j*pi/12
   o=box(1.27*cos(a),.29*cos(a),1.92+1.27*sin(a),.037,.07,.31 if j%3==0 else .16,gold)
   o.rotation_euler.y=pi/2-a
 elif i==1:
  cone(0,0,.53,.33,.19,2,wood)
  for j in range(14):
   a=j*2.4;x=u(.4,1.55)*cos(a);y=sin(a);z=2.92-.48*abs(x)+u(-.31,.2)
   p=Vector((x,y,z))-Vector((0,0,1.13))
   b.ops.mesh.primitive_cone_add(vertices=6,radius1=.115,radius2=.048,depth=p.length,location=Vector((0,0,1.13))+p/2)
   o=put(b.context.object,wood);o.rotation_euler=p.to_track_quat('Z','Y').to_euler()
   for n in range(5):rock(x+u(-.43,.43),y+u(-.37,.37),z+u(-.15,.15),.52,.54,.39,pick(leaf))
   cone(x,y,z-.72,.056,.06,.16,light)
 else:
  for x,y,h,w in [(-.82,.2,1.26,.46),(.8,.23,1.52,.46),(0,0,2.05,.67)]:
   cone(x,y,.47,w,w*.84,h,ice,8)
   for j in range(8):
    a=pi/8+j*pi/4
    box(x+w*.86*cos(a),y+w*.86*sin(a),h-.27,.09,.17,.57,light,a)
   cone(x,y,h+.33,w,w,.15,gold,8)
   cone(x,y,h+.48,w*1.26,.035,w*1.55,roof,8)
   cone(x,y,h+.48+w*1.55,.048,0,.32,blue)
 b.ops.render.render(write_still=True)
