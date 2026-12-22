import * as T from './three.module.min.js'

// The Prius combines the windshield and four quarter lights in one mesh.
// Partition indexed triangles once, without adding draw calls for intact glass.
function panes(g){
 const ids=g.index.array,groups=[]
 for(let i=0;i<ids.length;i+=3){
  const tri=[ids[i],ids[i+1],ids[i+2]]
  const group={vertices:new Set(tri),indices:tri,stress:0}
  for(let j=groups.length-1;j>=0;j--){
   const other=groups[j]
   if(!tri.some(v=>other.vertices.has(v)))continue
   for(const v of other.vertices)group.vertices.add(v)
   group.indices.push(...other.indices)
   groups.splice(j,1)
  }
  groups.push(group)
 }
 return groups
}

export function glassDamage(shell,material){
 const windows=shell.filter(({o})=>o.userData.glass).map(({o,panel})=>({
  o,panel,original:o.geometry,groups:panes(o.geometry)
 }))
 function crack(w,group){
  if(group.overlay)return
  const g=new T.BufferGeometry().setIndex(group.indices)
  const p=w.o.geometry.attributes.position
  g.setAttribute('position',p)
  const uv=new T.Float32BufferAttribute(new Float32Array(p.count*2),2)
  const box=new T.Box3(),v=new T.Vector3()
  for(const i of group.vertices)box.expandByPoint(v.fromBufferAttribute(w.original.attributes.position,i))
  const {min,max}=box,side=max.x-min.x<.4
  for(const i of group.vertices){
   v.fromBufferAttribute(w.original.attributes.position,i)
   uv.setXY(i,side?(v.z-min.z)/(max.z-min.z):(v.x-min.x)/(max.x-min.x),(v.y-min.y)/(max.y-min.y))
  }
  g.setAttribute('uv',uv)
  const overlay=new T.Mesh(g,material())
  overlay.renderOrder=2
  overlay.frustumCulled=false
  w.o.add(overlay)
  group.overlay=overlay
 }
 function impact(dent){
  for(const w of windows){
   const {o,original}=w,base=original.attributes.position
   let changed=false
   for(const group of w.groups){
    let strain=0
    for(const i of group.vertices){
     const x=base.getX(i),y=base.getY(i),z=base.getZ(i)
     // Sample the supporting metal below the glass. The hatch frame
     // extends out to the rear wings beyond the narrow glass itself.
     const frameX=w.panel==='hatch'?x*1.65:x
     const support=dent(frameX,.9,z),d=dent(x,y,z)
     if(support)strain=Math.max(strain,Math.hypot(...support))
     if(!d)continue
     if(o.geometry===original){
      o.geometry=original.clone()
      for(const g of w.groups)g.overlay?.geometry.setAttribute('position',o.geometry.attributes.position)
     }
     const a=o.geometry.attributes.position.array
     for(let k=i*3;k<i*3+3;k++){
      const cap=k%3===1?.19:.42
      a[k]=base.array[k]+Math.max(-cap,Math.min(cap,a[k]-base.array[k]+d[k%3]))
     }
     strain=Math.max(strain,Math.hypot(...d))
     changed=true
    }
    group.stress+=strain
    if(group.stress>=.065)crack(w,group)
   }
   if(changed){
    o.geometry.attributes.position.needsUpdate=true
    o.geometry.computeVertexNormals()
    o.geometry.computeBoundingSphere()
   }
  }
 }
 function shatter(){
  for(const w of windows)for(const group of w.groups)crack(w,group)
 }
 function reset(){
  for(const {o,groups,original} of windows){
   for(const g of groups){
    g.stress=0
    if(!g.overlay)continue
    g.overlay.removeFromParent()
    g.overlay.geometry.dispose()
    g.overlay=null
   }
   if(o.geometry!==original){o.geometry.dispose();o.geometry=original}
  }
 }
 return {impact,shatter,reset}
}
