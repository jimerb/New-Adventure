// Close ceiling steps as well as overhead coverage. A slab above every floor
// cell alone leaves the sky visible through the sides of unequal-height roofs.
export function sealLowerCeilings(world){
  const cells=new Map(),key=(x,z)=>`${x},${z}`;
  const ceiling=(x,z)=>{
    const room=world.rooms.find(r=>r.level===1&&x>=r.x&&x<r.x+r.w&&z>=r.y&&z<r.y+r.h);
    return -5.2+(room?.ceiling_m??4.2);
  };
  for(const k of world.floorLayers[1]){
    const [x,z]=k.split(',').map(Number);if(x>130&&z>=300)cells.set(k,ceiling(x,z));
  }
  // Include the tops of masonry so roof edges cannot end at a wall's inner face.
  for(const b of world.boxes)if(b.level===1&&b.kind==='F'&&b.x>130&&b.z>=300){
    for(let x=Math.floor(b.x);x<b.x+b.w;x++)for(let z=Math.floor(b.z);z<b.z+b.d;z++)cells.set(key(x,z),ceiling(x,z));
    const top=ceiling(b.x+b.w/2,b.z+b.d/2);b.height=Math.max(b.height,top-b.y);
  }
  // Cut old roof rectangles at the boundary rather than keeping overlapping slabs.
  world.boxes=world.boxes.flatMap(b=>{
    if(!b.roof||b.level!==1||b.x<=130||b.z+b.d<=300)return [b];
    return b.z<300?[{...b,d:300-b.z}]:[];
  });
  let serial=0;
  const add=b=>world.boxes.push({id:`lower-envelope-${serial++}`,level:1,material:'ceiling',...b});
  const rows=new Map();for(const [k,y] of cells){const [x,z]=k.split(',').map(Number),id=`${z}/${y}`;if(!rows.has(id))rows.set(id,{z,y,xs:[]});rows.get(id).xs.push(x);}
  for(const {z,y,xs} of rows.values()){
    xs.sort((a,b)=>a-b);for(let i=0;i<xs.length;){const x=xs[i++];let w=1;while(i<xs.length&&xs[i]===x+w){w++;i++;}add({x,z,w,d:1,y,height:.35,roof:true});}
  }
  for(const [k,y] of cells){
    const [x,z]=k.split(',').map(Number);
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const n=cells.get(key(x+dx,z+dz));
      if(n!==undefined&&n<y-.01)add({x:dx?x+(dx>0?1:0)-.05:x,z:dz?z+(dz>0?1:0)-.05:z,w:dx?.1:1,d:dz?.1:1,y:n,height:y-n+.35,roof:true,ceilingJoin:true});
    }
  }
}
