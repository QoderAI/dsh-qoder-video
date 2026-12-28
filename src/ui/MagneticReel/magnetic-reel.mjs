
// Unit scale: the camera sees 1600 x 800 world units at the focal plane.
// Every particle is sampled in object space and carries a surface normal.
const W=1600,H=800,N=60000, BODY=37500, TAU=Math.PI*2;
// Rectilinear wide-angle lens (72.5° horizontal). No defocus at any depth.
const LENS=1090;
function sequence(seed) {
  return ()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
}
function unit3(x,y,z) {
  const l=Math.hypot(x,y,z)||1;
  return [x/l,y/l,z/l];
}
class Sculpt {
  constructor(){ this.faces=[]; this.area=0; }
  surface(weight,point,ink=1,part=0) {
    if(weight>0)this.faces.push({end:this.area+=weight,point,ink,part});
  }
  quad(a,b,c,d,ink=1,part=0) {
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
    const i=d[0]-a[0],j=d[1]-a[1],k=d[2]-a[2];
    const ax=y*k-z*j,ay=z*i-x*k,az=x*j-y*i;
    const area=Math.hypot(ax,ay,az);
    this.surface(area,(u,v)=>{
      const s=(1-u)*(1-v),t=u*(1-v),r=u*v,h=(1-u)*v;
      return [s*a[0]+t*b[0]+r*c[0]+h*d[0],s*a[1]+t*b[1]+r*c[1]+h*d[1],
        s*a[2]+t*b[2]+r*c[2]+h*d[2],ax/area,ay/area,az/area];
    },ink,part);
  }
  box([x,y,z],[w,h,d],ink=1,part=0) {
    for(const s of [-1,1]) {
      this.surface(w*h,(u,v)=>[x+w*(u-.5),y+h*(v-.5),z+d*s/2,0,0,s],ink,part);
      this.surface(w*d,(u,v)=>[x+w*(u-.5),y+h*s/2,z+d*(v-.5),0,s,0],ink,part);
      this.surface(d*h,(u,v)=>[x+w*s/2,y+h*(v-.5),z+d*(u-.5),s,0,0],ink,part);
    }
  }
  ball([x,y,z],[rx,ry,rz],ink=1,part=0) {
    this.surface(4*Math.PI*(rx*ry+ry*rz+rz*rx)/3,(u,v)=>{
      const t=2*u-1,r=Math.sqrt(1-t*t),i=Math.cos(TAU*v)*r,k=Math.sin(TAU*v)*r;
      const n=unit3(i/rx,t/ry,k/rz);
      return [x+rx*i,y+ry*t,z+rz*k,n[0],n[1],n[2]];
    },ink,part);
  }
  rod([x,y,z],[X,Y,Z],r,ink=1,part=0) {
    const dx=X-x,dy=Y-y,dz=Z-z,l=Math.hypot(dx,dy,dz);
    if(!l)return;
    const [s,t,h]=Math.abs(dy/l)>.92?unit3(0,-dz,dy):unit3(dz,0,-dx);
    const i=(dy*h-dz*t)/l,j=(dz*s-dx*h)/l,k=(dx*t-dy*s)/l;
    this.surface(TAU*Math.max(2.6,r)*l,(u,v)=>{
      const a=Math.cos(v*TAU),b=Math.sin(v*TAU),nx=a*s+b*i,ny=a*t+b*j,nz=a*h+b*k;
      return [x+u*dx+r*nx,y+u*dy+r*ny,z+u*dz+r*nz,nx,ny,nz];
    },ink,part);
  }
  // A profile ordered from the top down. Each segment is a conical frustum.
  lathe(profile,ink=1,part=0) {
    for(let i=1;i<profile.length;i++){
      const [r,y]=profile[i-1],[R,Y,tone]=profile[i];
      const dr=R-r,dy=Y-y,len=Math.hypot(dr,dy);
      this.surface(Math.PI*(r+R)*len,(u,v)=>{
        const a=Math.cos(TAU*v),b=Math.sin(TAU*v);
        const s=Math.sqrt(r*r+u*(R*R-r*r)),f=dr?(s-r)/dr:u;
        return [a*s,y+dy*f,b*s,-dy*a/len,dr/len,-dy*b/len];
      },tone??ink,part);
    }
  }
  ring(r,y,t,ink=1,part=0) {
    this.surface(TAU*TAU*r*t,(u,v)=>{
      const a=Math.cos(TAU*v),b=Math.sin(TAU*v),i=Math.cos(TAU*u),j=Math.sin(TAU*u);
      return [a*(r+t*i),y+t*j,b*(r+t*i),i*a,j,i*b];
    },ink,part);
  }
  sample(seed,total=BODY) {
    const data=new Float32Array(total*8),rand=sequence(seed);
    let face=0;
    for(let i=0;i<total;i++){
      const target=(i+rand())*this.area/total;
      while(face<this.faces.length-1&&this.faces[face].end<target)face++;
      // Jitter a low-discrepancy sequence to eliminate random clumps without
      // introducing visible rows on the seat, steps or other flat surfaces.
      const shape=this.faces[face];
      const count=(shape.end-(face?this.faces[face-1].end:0))*total/this.area;
      const jitter=.44/Math.sqrt(Math.max(1,count));
      const u=(i*.7548776662466927+face*.3621+rand()*jitter)%1;
      const v=(i*.5698402909980532+face*.8751+rand()*jitter)%1;
      const p=shape.point(u,v);
      // Decorrelate motion seeds from the order in which faces are sampled.
      const offset=Math.floor(rand()*(i+1))*8;
      for(let n=0;n<8;n++)data[i*8+n]=data[offset+n];
      data[offset]=p[0];data[offset+1]=p[1];data[offset+2]=p[2];data[offset+3]=shape.part;
      data[offset+4]=p[3];data[offset+5]=p[4];data[offset+6]=p[5];data[offset+7]=shape.ink;
    }
    return data;
  }
}

function topModel(m) {
  // Cubic turning profile. The material continues underneath the lip all
  // the way down to the bearing point; a grazing view reveals the bevel.
  const profile=[[0,305],[11,305],[16,302],[16,293]];
  function curve(x1,y1,x2,y2,x3,y3,tone) {
    const [x0,y0]=profile[profile.length-1];
    for(let i=1;i<=36;i++){
      const f=i/36,g=1-f;
      profile.push([g**3*x0+3*g*g*f*x1+3*g*f*f*x2+f**3*x3,
        g**3*y0+3*g*g*f*y1+3*g*f*f*y2+f**3*y3,tone]);
    }
  }
  curve(24,51,63,-53,260,-64,1.12);
  profile.push([272,-66,.45],[278,-71,1.5],[277,-78,1.4],[268,-83,.7]);
  curve(113,-93,47,-156,12,-287,1.04);
  profile.push([8,-300,1.4],[3,-306],[0,-307]);
  m.lathe(profile);
  m.ring(265,-64,3.1,.86);
  m.ring(18,296,2,1.3);
}

function benchModel(m) {
  // The back of the bench faces the lens. Three long planks project past
  // the inboard cast supports. Coordinates run from the seat towards +Z.
  function plank(w,y,z,h,d,ink,part) {
    const x=w/2;
    for(const s of [-1,1]){
      m.surface(w*h*(s>0?1.8:.42),(u,v)=>[w*(u-.5),y+h*(v-.5),z+s*d/2,0,0,s],ink,part);
      m.surface(w*d*(s>0?.35:.12),(u,v)=>[w*(u-.5),y+s*h/2,z+d*(v-.5),0,s,0],ink*.85,part);
      m.surface(h*d*.88,(u,v)=>[s*x,y+h*(v-.5),z+d*(u-.5),s,0,0],ink,part);
    }
  }
  for(let i=0;i<3;i++)plank(858,3+41*i,0,32,18,1.68,0);
  plank(852,-69,-88,14,193,1.76,0);

  // Paired moulded concrete frames, with round shoulders, an arched
  // cantilever below the seat and a single flared runner at each end.
  for(const x of [-329,329]){
    function section(y0,y1,w0,w1,front0,front1,back0,back1){
      const a=[x-w0,y0,front0],b=[x+w0,y0,front0],c=[x+w1,y1,front1],d=[x-w1,y1,front1];
      const e=[x-w0,y0,back0],f=[x+w0,y0,back0],g=[x+w1,y1,back1],h=[x-w1,y1,back1];
      m.quad(a,b,c,d,.78,2);m.quad(f,e,h,g,.88,2);
      m.quad(b,f,g,c,1.1,2);m.quad(e,a,d,h,1.1,2);
    }
    section(-196,116,19,19,49,49,9,9);
    section(116,125,19,18,49,47,9,11);
    section(125,132,18,15,47,39,11,18);
    m.box([x,132,28],[30,2,21],.8,2);
    section(-235,-217,22,22,74,73,-96,-95);
    section(-217,-206,22,20,73,65,-95,-87);
    section(-206,-196,20,19,65,49,-87,-75);
    m.box([x,-196,-13],[38,2,124],.69,2);
    section(-196,-171,18,17,9,9,-59,-48);
    section(-171,-118,17,17,9,9,-48,-48);
    section(-118,-100,17,17,9,9,-48,-58);
    section(-100,-86,17,18,9,9,-58,-83);
    section(-86,-76,18,19,9,9,-83,-141);
    // Three dark, rounded mounting heads on the pale face of each support.
    for(const y of [3,44,85])m.ball([x,y,51],[6.7,6.7,3.5],2.8,3);
  }
  // Twisted feather barbs wrapping a curved rachis.
  function vane(u,v) {
    const x=-136+253*u,y=202+66*u-24*Math.sin(3.14*u),z=-23+28*Math.sin(u*3);
    const w=Math.pow(Math.max(0,Math.sin(Math.PI*(u-.17)/.83)),.72)*(v<0?19:35);
    return [x-v*w*.45,y+v*w,z+v*w*(.68-u*1.59)-Math.abs(v)*10];
  }
  m.surface(13100,(u,v)=>{
    const p=vane(.17+.83*u,(v<.5?-1:1)*(.125+.875*Math.abs(2*v-1)));
    return [p[0],p[1],p[2],-.31,.45-u,.83];
  },.89,1);
  for(let i=0;i<18;i++)m.rod(vane(i/18,0),vane((i+1)/18,0),2.05,1.7,1);
}

function pillsModel(m) {
  // Open shells with a rolled seam and actual microspheres inside.
  for(const side of [-1,1]) {
    const shell=[[0,235]];
    for(let i=1;i<=20;i++) {
      const a=Math.PI*i/40;
      shell.push([109*Math.sin(a),126+109*Math.cos(a),.19]);
    }
    shell.push([109,2,.14],[113,0,.84],[113,-126,1.38]);
    for(let i=1;i<=20;i++){
      const a=Math.PI*i/40;
      shell.push([113*Math.cos(a),-126-113*Math.sin(a),side>0?.79:1.42]);
    }
    m.lathe(shell,1,side);
    m.ring(111,1,4,1.45,side);
    // Asymmetric bead clusters. The staggered depths keep the lower
    // beads above the visible seam through the automatic camera move.
    const beads=side<0
      ? [[-62,79,-38],[32,118,-51],[-20,142,-36],[-64,170,5],[15,186,-57]]
      : [[-50,72,-9],[13,62,6],[59,99,-6],[-10,111,8],[-60,141,4],[31,160,-8],[-16,195,-11]];
    for(const center of beads)m.ball(center,[18,18,18],1.8,side*2);
  }
}

function snitchModel(m) {
  m.ball([0,-90,0],[154,154,154],1.18);
  for(let band of [-1,1]) {
    const thread=a=>{
      const y=band*(55+31*Math.cos(a*3)),r=Math.sqrt(161**2-y*y);
      return [Math.cos(a)*r,y-90,Math.sin(a)*r];
    };
    for(let i=0;i<100;i++)m.rod(thread(TAU*i/100),thread(TAU*(i+1)/100),4,1.68);
  }
  for(const side of [-1,1]){
    m.rod([121*side,-12,0],[171*side,18,0],25,1.65);
    // Feather shafts arc up, then sweep back in depth.
    for(let j=0;j<15;j++){
      const f=j/14;
      const spine=t=>{
        const s=1-t;
        return [side*(s**3*161+3*s*s*t*(228+f*54)+3*t*t*s*(252+f*25)+t**3*(574-f*262)),
          s**3*14+3*s*s*t*(185-219*f)+3*t*t*s*(176-190*f)+t**3*(266-f*244),
          -t*(64+29*f)+Math.sin(Math.PI*t)*68+f*34];
      };
      for(let i=0;i<26;i++){
        const t=i/26;
        m.rod(spine(t),spine(t+1/26),(j===0?10:6)*(1-.75*t),j===0?1.6:1.15,side);
      }
    }
  }
}

function holeModel(m) {
  // The spherical shadow is sampled by projected area. Its rim stays still.
  m.surface(36000,(u,v)=>{
    const r=175*Math.sqrt(u),a=v*TAU;
    return [r*Math.cos(a),r*Math.sin(a),Math.sqrt(175*175-r*r),0,0,1];
  },1.4);
  // Near and far images of the same annulus. The lower image is fainter.
  for(const side of [1,-1]){
    m.surface(side===1?67000:17000,(u,v)=>{
      const r=214+440*u**1.43, a=v*TAU;
      return [r*Math.cos(a),u,r*Math.sin(a),0,1,0];
    },1,side);
  }
}



// The actor is measured from the floor, directly between the shoes.
// Use the same joints for the sampled surfaces and both contour drawings.
const landing=[258,49,3];
const actorBones={body:2,left:9,right:11,head:12};
const TRUMAN_LEAD=.4,TRUMAN_ACTION=7,TRUMAN_OUTRO=.6;
function curtainCall(seconds,extended=false){
  // 只在头图的原动作两端加戏，中间七秒沿用原来的关节时间轴。
  const t=extended?Math.max(0,Math.min(TRUMAN_ACTION,seconds-TRUMAN_LEAD)):seconds%TRUMAN_ACTION;
  const {sin,cos,PI,min,max}=Math;
  function ease(x,a,b){
    const f=min(1,max(0,(x-a)/(b-a)));
    return f*f*f*(10+f*(-15+6*f));
  }
  const intro=extended?1-ease(seconds,0,TRUMAN_LEAD):0;
  const after=seconds-TRUMAN_LEAD-TRUMAN_ACTION;
  const farewell=extended?ease(after,0,TRUMAN_OUTRO-.08):0;
  const raised=ease(t,.42,2.24)-ease(t,3.28,4.67);
  const bow=ease(t,3.72,5.08)-ease(t,5.51,6.94);
  const nod=ease(t,3.45,4.38)-ease(t,5.95,6.92);
  const shoulder=199;
  const bend=1.08*bow-.046*raised+.17*intro;
  const twist=.80*(ease(t,3.43,4.93)-ease(t,5.62,6.9));
  const neck=.38-.51*raised+.25*nod+.39*intro;
  const sweep=ease(t,3.65,4.94)-ease(t,5.48,6.74);
  const arms=[-1,1].map(side=>{
    const delay=side<0?.085:0;
    // 右肩先带动上臂，随后屈肘举手，尾帧停在告别姿态。
    const lift=side>0?farewell:0;
    const salute=extended&&side>0?ease(after,.08,TRUMAN_OUTRO-.03):0;
    const open=ease(t,.08+delay,2.05+delay)-ease(t,3.35+delay,4.94+delay);
    const lag=ease(t,.32+delay,2.24+delay)-ease(t,3.57+delay,5.07+delay);
    return {
      angle:-1.16+.036*side+open*(1.31-.05*side)+(side>0?.26:.11)*sweep+.68*lift,
      elbow:(lag-open)*.86+.033*open+side*.024*sin(2*PI*t/TRUMAN_ACTION)-(side<0?1.87:.06)*sweep+2.16*salute,
      pitch:-bend*(side>0?1.84:.36)
    };
  });
  // One forearm folds across the waist as the other sweeps back.
  // Rotate the surface normals with each limb to keep the lighting stable.
  function joint(x,y,z,bone,nx=0,ny=0,nz=0){
    if(y<=119&&bone===actorBones.body)return [x,y,z,nx,ny,nz];
    const waist=ease(y,119,146);
    let c,s;
    function xy(cx,cy,a){
      c=cos(a);s=sin(a);
      const dx=x-cx,dy=y-cy;
      x=cx+c*dx-s*dy;y=cy+s*dx+c*dy;
      const k=nx;nx=c*k-s*ny;ny=s*k+c*ny;
    }
    function yz(cy,cz,a){
      c=cos(a);s=sin(a);
      const dy=y-cy,dz=z-cz;
      y=cy+c*dy-s*dz;z=cz+s*dy+c*dz;
      const k=ny;ny=c*k-s*nz;nz=s*k+c*nz;
    }
    if(bone===actorBones.left||bone===actorBones.right){
      const side=bone-10,arm=arms[side>0?1:0];
      xy(side*74,189+4*side,side*arm.elbow*ease(Math.abs(x),66,82));
      xy(side*26,shoulder,side*arm.angle);
      yz(shoulder,0,arm.pitch);
    }else if(bone===actorBones.head){
      yz(219,-2,neck);
    }
    yz(132,0,bend*waist);
    c=cos(twist*waist);s=sin(twist*waist);
    return [c*x-s*z,y,s*x+c*z,c*nx-s*nz,ny,s*nx+c*nz];
  }
  return {joint,bow};
}

// Bind the shuffled particle sites once. The renderer still treats every
// part of the moving body as one solid and the architecture as fine lines.
let anchors,poseCache;
function bindStairs(points){
  anchors=[];poseCache=null;
  for(let i=0;i<points.length;i+=8){
    const bone=points[i+3];
    if(bone===2||bone>=9){
      anchors.push([i,bone]);
      points[i+3]=2;
    }
  }
}
function posedStairs(time){
  const source=shape(3);
  if(poseCache&&poseCache.time===time)return poseCache.points;
  const points=source.slice(),{joint}=curtainCall(time);
  const [x,y,z]=landing;
  for(const [i,bone] of anchors){
    const p=joint(source[i]-x,source[i+1]-y,source[i+2]-z,bone,
      source[i+4],source[i+5],source[i+6]);
    points[i]=p[0]+x;points[i+1]=p[1]+y;points[i+2]=p[2]+z;
    points[i+4]=p[3];points[i+5]=p[4];points[i+6]=p[5];
  }
  poseCache={time,points};
  return points;
}



// Standing pose, with the origin on the landing between the heels.
function openArms(m,x,y,z){
  const part=2;
  // Loft elliptical sections along Y for the body or outwards along X for
  // each arm. Slopes of the changing radii are part of the surface normal.
  function loft(sections,ink,side=0,head=false){
    const tilt=head?-.43:0,C=Math.cos(tilt),S=Math.sin(tilt);
    for(let i=1;i<sections.length;i++){
      const [a,b,d,r,h]=sections[i-1],[A,B,D,R,H]=sections[i];
      const length=Math.hypot(A-a,B-b,D-d);
      // Hide some of the sampling cost at overlapping sleeve and waist joints.
      const weight=.85*Math.PI*.5*(r+R+h+H)*length;
      m.surface(weight,(u,v)=>{
        const cs=Math.cos(TAU*v),sn=Math.sin(TAU*v);
        const radius=r+u*(R-r),depth=h+u*(H-h);
        const p=a+(A-a)*u,q=b+(B-b)*u+radius*cs,w=d+(D-d)*u+depth*sn;
        const nq=cs/radius,nw=sn/depth;
        const np=-(nq*(B-b+(R-r)*cs)+nw*(D-d+(H-h)*sn))/(A-a);
        const n=unit3(nq,np,nw);
        if(side)return [x+side*p,y+q,z+w,side*n[1],n[0],n[2]];
        if(head)return [x+q,y+242+C*p-S*w,z-3+S*p+C*w,
          n[0],C*n[1]-S*n[2],S*n[1]+C*n[2]];
        return [x+q,y+p,z+w,...n];
      },ink,side?10+side:head?actorBones.head:part);
    }
  }
  for(const s of [-1,1]){
    // Close-set shoes. One toe is a little ahead of the other.
    const f=3*s;
    m.ball([x+s*10.4,y+4,z+6+f],[8.1,4,18],2,part);
    m.ball([x+s*10,y+8,z+1+f],[8,6.7,12],1.92,part);
    loft([[8,s*10,f,9.6,11],[12,s*10,f,10,11.5],[17,s*10,f,8.6,10],
      [48,s*11,f-1,9.6,10.6],[70,s*11+1,f+1,9,10],[76,s*11+1,f+2,9.5,11],
      [107,s*12.5,1,11.2,13],[126,s*12,0,12.6,15],[135,s*11,0,12,14]],1.95);
    // Wide rolled sleeves, then bare forearms with a soft elbow bend.
    const e=189+s*4;
    loft([[23,201,0,11.5,13.8],[33,200,0,13.3,13.2],
      [59,e+1,2,9.7,10],[66,e,3,11,11],[69,e,3,9.8,10],
      [72,e,3,11,10.5],[76,e+1,3,10.2,10],[77,e+1,3,6.6,7]],1.87,s);
    loft([[75,e+1,3,6.8,7],[83,e+1,4,6.6,7],[104,e+s,9,4.5,5.3],
      [112,e+1+s,12,4,4.8],[120,e+2+s,14,5.8,7.8],
      [128,e+2+s,15,4.6,7],[135,e+1+s,15,3.8,5.5],
      [137,e+1+s,15,.7,1.5]],1.84,s);
    m.rod([x+117*s,y+e+4+s,z+18],[x+125*s,y+e+13+s,z+20],2.6,1.89,10+s);
  }
  loft([[119,0,0,16,13],[129,0,-1,25,16.8],[143,1,-1,24,16],
    [150,1,0,22.8,15],[154,1,0,23.2,15.3]],1.96);
  loft([[151,1,0,23.2,15],[154,1,0,25.2,17.6],[159,1,0,24.5,16.8],
    [177,0,-1,26.4,17.5],[193,0,-2,30.8,19.5],[204,0,-3,34,17.3],
    [210,0,-3,27,14],[217,0,-3,11.7,10],[219,0,-3,10,9.4]],1.78);
  loft([[216,0,-3,9.6,9.4],[227,0,-1,8.3,9.8],[234,0,-1,9.6,10]],1.8);
  // Tilt the entire jaw and cranium back together, exposing the throat.
  loft([[-22,-1.8,8,3,4],[-19,-1.8,6,8.4,9],[-13,-1,1,11.8,14],
    [-5,0,0,13.4,15.3],[4,0,0,13.9,16.1],[11,0,-1,12,14.3],
    [16,0,-1,7.8,9.5],[18.5,0,-1,1,1]],1.75,0,true);
}



// The profile and the exit are sparse single strokes. Their depth separates
// the landing, the standing figure and the upright frame during an orbit.
const STAIR_SITES=8200;
function stairsModel(m) {
  const run=42, rise=27.5, steps=14, top=49, left=-411, front=20;
  const start=left+(steps-1)*run,end=start+264;
  const step=(a,b)=>m.rod(a,b,0,1.26,a[1]===b[1]?-1:-2);
  for(let i=0;i<steps;i++){
    const x=left+i*run,y=top-(steps-1-i)*rise;
    step([x,y-rise,front],[x,y,front]);
    step([x,y,front],[i===steps-1?end:x+run,y,front]);
  }
  const center=start+123,half=55,threshold=top+12,lintel=top+286;
  const frame=(x,y)=>[center+x,y,-84];
  const corners=[frame(-half,threshold),frame(-half,lintel),frame(half,lintel),frame(half,threshold)];
  for(let i=0;i<4;i++)m.rod(corners[i],corners[(i+1)%4],0,1.16,i%2?1:3);
  openArms(m,center,top,3);
}



// The hoop is open at the nape. A single pair of continuous sweeps runs
// from the two small ferrules at the back into the touching brow scrolls.
const FILLET_SITES=22600;
const browAngle=Math.atan(.433);
const SHOT_SECONDS=8;
const TRUMAN=3,WREATH=8;
const shotPhase=t=>TAU*t/SHOT_SECONDS;

function filletView(t,drag){
  const sway=Math.sin(shotPhase(t));
  const yaw=drag[0]+.021*sway;
  const pitch=browAngle+drag[1]+.014*sway;
  return [yaw,pitch,1/(1+.43*Math.min(1,Math.abs(drag[1]))),0,32+3.1*sway,1.49];
}

const bandPath=(()=>{
  // Fit the image-plane profile of the reference, then back-project the
  // band onto a horizontal plane. The two upright curls hug the brow.
  const segments=[
    [[31,135],[151,133],[253,120],[337,96]],
    [[337,96],[406,76],[458,45],[458,11]],
    [[458,11],[458,-18],[439,-43],[407,-56]],
    [[407,-56],[340,-85],[211,-126],[131,-126]],
    [[131,-126],[63,-126],[24,-99],[24,-48]],
    [[24,-48],[24,-6],[60,27],[101,27]],
    [[101,27],[135,27],[159,5],[159,-28]],
    [[159,-28],[159,-53],[144,-69],[119,-69]],
    [[119,-69],[97,-69],[83,-57],[89,-37]]
  ];
  const nodes=[];
  for(let i=0;i<segments.length;i++){
    const [a,b,c,d]=segments[i];
    for(let k=i?1:0;k<=40;k++){
      const u=k/40,v=1-u;
      const q=j=>v**3*a[j]+3*v*v*u*b[j]+3*v*u*u*c[j]+u**3*d[j];
      const x=q(0),y=q(1)-32;
      const z=i<4?-y/(.433-y/LENS):273+(131**2-x*x)*.00072;
      const h=y*(1-z/LENS);
      const xx=x*(1-z/LENS);
      const yy=h*Math.cos(browAngle)+z*Math.sin(browAngle);
      const zz=z*Math.cos(browAngle)-h*Math.sin(browAngle);
      const n=i+u;
      const boss=(m,w)=>Math.exp(-(((n-m)/w)**2));
      const r=17.8+5.1*boss(.065,.041)+4.8*boss(1,.086)+6*boss(3,.141)+1.28*boss(4.45,1)-3.7*boss(8.44,1.45);
      const prev=nodes[nodes.length-1];
      const arc=prev?prev.arc+Math.hypot(xx-prev.x,yy-prev.y,zz-prev.z):0;
      nodes.push({x:xx,y:yy,z:zz,r,arc});
    }
  }
  return nodes;
})();
function filletModel(m){
  const total=bandPath[bandPath.length-1].arc;
  for(const side of [-1,1]){
    m.surface(TAU*18*total,(u,v)=>{
      const target=u*total;
      let low=0,high=bandPath.length-1;
      while(high-low>1){
        const mid=(low+high)>>1;
        if(bandPath[mid].arc<=target)low=mid;else high=mid;
      }
      const a=bandPath[low],b=bandPath[high],f=(target-a.arc)/(b.arc-a.arc);
      const [x,y,z]=unit3(b.x-a.x,b.y-a.y,b.z-a.z);
      const [i,j,k]=Math.abs(y)<.96?unit3(z,0,-x):unit3(y,-x,0);
      const c=Math.cos(TAU*v),s=Math.sin(TAU*v);
      const nx=c*i+s*(y*k-z*j),ny=c*j+s*(z*i-x*k),nz=c*k+s*(x*j-y*i);
      const r=a.r+(b.r-a.r)*f;
      return [side*(a.x+(b.x-a.x)*f+r*nx),a.y+(b.y-a.y)*f+r*ny,a.z+(b.z-a.z)*f+r*nz,side*nx,ny,nz];
    },1.4,1);
    for(const p of [bandPath[0],bandPath[bandPath.length-1]]){
      m.ball([side*p.x,p.y,p.z],[p.r,p.r,p.r],1.36,1);
    }
  }
}
function paperFillet(s){
  for(const side of [-1,1]){
    const curve=bandPath.map(p=>{
      // An outline has less mass than a full tube. Offset the thin
      // ink line towards the join so the two spirals still kiss.
      const join=p.z>210?Math.exp(-(((p.x-17)/19)**2)):0;
      const end=p.z<0?Math.exp(-(((p.x-40)/42)**2)):0;
      const pos=s.project((p.x-11*join-6*end)*side,p.y,p.z);
      return [...pos,p.r/18*LENS/(LENS-pos[2])];
    });
    s.line(curve,1.31,1);
    for(const p of [curve[0],curve[curve.length-1]]){
      const r=5.5*p[3];
      s.line(Array.from({length:20},(_,i)=>[p[0]+r*Math.cos(TAU*i/20),p[1]+r*Math.sin(TAU*i/20),p[2]]),.8,.92,true);
    }
  }
}



// Timber cottage and a windswept, three-dimensional bouquet.
function houseModel(m) {
  const tau=Math.PI*2;
  let seed=17745;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const unit=(x,y,z)=>{const l=Math.hypot(x,y,z);return [x/l,y/l,z/l];};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const origin=[-57,-66,-9];

  // Place the inflated envelopes over an ellipsoid. Each points away from
  // the tether, with a broad crown and a narrower lower hemisphere.
  const balloons=28;
  for(let i=0;i<balloons;i++){
    const h=(i+.5)*2/balloons-1, a=i*2.399963+.115*(rnd()-.5);
    const reach=Math.sqrt(1-h*h)*(.97+.10*rnd()+.085*h);
    const x=31+184*reach*Math.cos(a)+h*18;
    const y=158+96*h+.074*(x-31)+(rnd()-.5)*11;
    const z=115*reach*Math.sin(a);
    const radius=46+rnd()*7-2*h*h, length=1.16*radius;
    const axis=unit(.67*(x-origin[0]),y-origin[1],.67*(z-origin[2]));
    const right=unit(axis[1],-axis[0],0), fore=cross(right,axis);
    const ink=.85+.36*rnd();
    m.surface(radius*radius*8.1,(u,v)=>{
      const k=2*v-1, ring=Math.sqrt(1-k*k), phi=tau*u;
      const cs=Math.cos(phi), sn=Math.sin(phi);
      const radial=ring*(1+.17*k);
      const slope=(k*(1+.17*k)-.17*ring*ring)/1.16;
      const norm=1/Math.hypot(ring,slope);
      const rx=right[0]*cs+fore[0]*sn;
      const ry=right[1]*cs+fore[1]*sn;
      const rz=fore[2]*sn;
      return [x+radius*radial*rx+length*k*axis[0],
              y+radius*radial*ry+length*k*axis[1],
              z+radius*radial*rz+length*k*axis[2],
              (rx*ring+axis[0]*slope)*norm,
              (ry*ring+axis[1]*slope)*norm,
              (rz*ring+axis[2]*slope)*norm];
    },ink);
    // Only tethers which emerge from the cluster need exposed geometry.
    if(h>.22||h>-.24&&i%2)continue;
    const end=[x-axis[0]*length,y-axis[1]*length,z-axis[2]*length];
    const start=[origin[0]+rnd()*15-7.5,origin[1],origin[2]+rnd()*10-5];
    m.ball(end,[2.3,3,2.3],1.55);
    const sag=3+rnd()*9, breeze=3+rnd()*5;
    let prev=start;
    for(let j=1;j<=4;j++){
      const t=j/4,s=4*t*(1-t);
      const next=[start[0]*(1-t)+end[0]*t+breeze*s,
                  start[1]*(1-t)+end[1]*t-sag*s,
                  start[2]*(1-t)+end[2]*t];
      m.rod(prev,next,1.2,1.62);prev=next;
    }
  }
  function triangle(a,b,c,ink){
    const ab=b.map((x,i)=>x-a[i]),ac=c.map((x,i)=>x-a[i]);
    const face=cross(ab,ac), n=unit(...face);
    m.surface(Math.hypot(...face)*.5,(u,v)=>{
      const r=Math.sqrt(u), s=r*v, t=r-s;
      return [a[0]+ab[0]*s+ac[0]*t,a[1]+ab[1]*s+ac[1]*t,
              a[2]+ab[2]*s+ac[2]*t,...n];
    },ink);
  }
  // A ridge may run along either local axis. Gable and both roof slopes
  // are separate surfaces, edged with projecting bargeboards.
  function gable(x,y,z,width,height,depth,side=false) {
    const p=(u,v,d)=>side?[x-d,y+v,z-u]:[x+u,y+v,z-d];
    const w=width/2;
    triangle(p(-w,0,0),p(w,0,0),p(0,height,0),.54);
    triangle(p(w,0,depth),p(-w,0,depth),p(0,height,depth),.52);
    const e=w+8;
    const left=p(-e,-6,-7),top=p(0,height+4,-7),right=p(e,-6,-7);
    const farLeft=p(-e,-6,depth+7), farTop=p(0,height+4,depth+7), farRight=p(e,-6,depth+7);
    m.quad(left,top,farTop,farLeft,1.2);
    m.quad(top,right,farRight,farTop,1.25);
    m.rod(left,top,4.4,1.75);m.rod(top,right,4.4,1.75);
  }
  // Plain openings without mullions, transoms or decorative trim.
  function wall(ax,az,bx,bz,bottom,top,ink,openings=[]) {
    const len=Math.hypot(bx-ax,bz-az);
    const ux=(bx-ax)/len,uz=(bz-az)/len;
    const p=(u,y,d=0)=>[ax+ux*u-uz*d,y,az+uz*u+ux*d];
    function panel(u,v,lo,hi,tone=ink,d=0) {
      if(v-u>.1&&hi-lo>.1)m.quad(p(u,lo,d),p(v,lo,d),p(v,hi,d),p(u,hi,d),tone);
    }
    let edge=0;
    for(const [mid,w,lo,hi,door] of openings) {
      const a=mid-w/2,b=mid+w/2;
      panel(edge,a,bottom,top);panel(a,b,bottom,lo);panel(a,b,hi,top);
      panel(a,b,lo,hi,door?1.75:.06,-4);
      edge=b;
    }
    panel(edge,len,bottom,top);
  }
  // One front gable, a single large window, a shaded porch and a chimney.
  wall(-164,49,-36,49,-298,-188,.74,[[69,50,-298,-215,true]]);
  wall(-36,49,-36,88,-298,-188,.78);
  wall(-36,88,100,88,-298,-188,.95,[[68,68,-273,-215]]);
  wall(100,88,100,-79,-298,-188,1.04,[[87,61,-271,-217]]);
  wall(100,-79,-164,-79,-298,-188,.67);
  wall(-164,-79,-164,49,-298,-188,.77,[[64,53,-271,-217]]);
  gable(100,-188,-15,128,70,264,true);
  gable(32,-188,88,136,105,109);
  m.box([32,-150,91],[34,41,5],1.8);
  m.box([-32,-303,11],[279,13,193],1.4);
  m.quad([-173,-184,44],[-173,-204,106],[-36,-204,106],[-36,-184,44],1.48);
  for(const x of [-158,-49])m.box([x,-251,99],[9,96,9],1.35);
  m.box([-57,-106,-9],[29,78,27],1.35);
  m.box([-57,-70,-9],[37,10,34],1.6);
}



// yaw, elevation, scale, horizontal & vertical composition offset, grain gain
const films=[
 ['盗梦空间','Inception',2010,topModel,28,19,1,0,-12,1.32],
 ['阿甘正传','Forrest Gump',1994,benchModel,0,1.6,1.004,0,-10,1.27],
 ['黑客帝国','The Matrix',1999,pillsModel,19,14,1.01,-27,4,1.27],
 ['楚门的世界','The Truman Show',1998,stairsModel,12,4,.93,-26,-16,1.48],
 ['哈利·波特与魔法石','Harry Potter and the Philosopher’s Stone',2001,snitchModel,12,8,.95,-46,-42,1.12],
 ['星际穿越','Interstellar',2014,holeModel,0,7,1,0,0,1],
 ['飞屋环游记','Up',2009,houseModel,29,7,.945,-6,14,1.84],
 ['孙悟空的紧箍','Journey to the West',null,filletModel,1,25,1.16,0,115,1.48]
];
const shapes=[];
function shape(id){
  if(!shapes[id]){
    const m=new Sculpt();
    films[id][3](m);
    // Fewer internal surfaces need fewer samples to keep shell density stable.
    const budget=id===2?26000:id===5?N:id===3?STAIR_SITES:id===7?FILLET_SITES:BODY;
    shapes[id]=m.sample(10687+id,budget);
    if(id===3)bindStairs(shapes[id]);
  }
  return shapes[id];
}
function grainCount(id,lettering){
  if(lettering||id===5)return shape(id).length/8;
  if(id===2)return shape(id).length/8+15000;
  return id===3?STAIR_SITES+4600:id===7?FILLET_SITES+9600:N;
}
function view(id,t,drag){
  if(id===7)return filletView(t,drag);
  // Keep the stone pedestals exactly mirrored. Only the feather moves
  // until the viewer chooses to turn the bench by hand.
  if(id===1){
    const f=films[id];
    return [drag[0],f[5]*Math.PI/180+drag[1],f[6]/(1+.36*Math.min(.7,Math.abs(drag[1]))),0,f[8],f[9]];
  }
  if(id===5)return [drag[0],.12+.012*Math.sin(.53*t)+.35*drag[1],.94+.065*(.5-.5*Math.cos(.45*t)),0,0,1];
  const f=films[id],a=[16,0,15,5,13,0,19,12][id];
  // 陀螺和飞球的镜头运动与主体共用周期，首尾位置与速度一致。
  const periodic=id===0||id===4;
  const phase=shotPhase(t);
  const sweep=.5*(1-Math.cos(phase));
  const yaw=(f[4]+a*(periodic?sweep:Math.sin(t*.47)))*.0174533+drag[0];
  const pitch=Math.min(1.22,Math.max(-1.22,(f[5]+(id===3?1.95:3.4)*Math.sin(periodic?phase:t*.71))*.0174533+drag[1]));
  const scale=f[6]*(1+.016*(periodic?sweep:Math.sin(.45*t)))/(1+Math.min(.7,Math.abs(drag[1]))*.36);
  return [yaw,pitch,scale,f[7],f[8],f[9]];
}

// Transform feedback maintains an independent spring for each grain.
// Its raster output simultaneously populates a depth map of the moving solids.
const dynamics=`#version 300 es
precision highp float;
layout(location=0) in vec4 site;
layout(location=1) in vec4 material;
layout(location=2) in vec4 sd;
layout(location=3) in vec4 displacement;
layout(location=4) in vec4 velocity;
uniform vec4 cam,mouse;
uniform float time,dt,offsetY,gain;
const float lens=${LENS.toFixed(1)};
uniform bool snap,lettering;
uniform int scene,sites;
out vec4 shift;
out vec4 speed;
out vec4 spot;
out vec4 attr;
const float pi=3.14159265;
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 flow(vec3 p,float t){
  return vec3(sin(p.y*2.13+t*.31)+sin(p.z*1.71-t*.23+1.3),
              sin(p.z*2.37+t*.27+.7)+sin(p.x*1.93+t*.19),
              sin(p.x*2.51-t*.29+2.1)+sin(p.y*1.61+t*.21+.4));
}
// Release staggered grains at sampled surface sites. Each has its own drift,
// and nearby grains share a slow breeze without following a common path.
vec3 adrift(vec3 source,float age,float t) {
  vec3 wind=flow(source*.0031+vec3(.29*float(scene),0.,0.),t*1.42);
  vec3 rnd=(sd.yzw+fract(sd.wyz*vec3(34.91,29.53,16.32))-1.);
  vec3 drift=vec3(452.,246.,220.)*rnd+vec3(24.,52.,-20.);
  vec3 q=source+age*(drift+wind*vec3(104.,51.,52.));
  return q+age*flow(.006*q+sd.w*2.,1.86*t)*vec3(58.,38.,33.);
}
// Apparent positions of orbiting matter, with the far side lensed around
// the stable circular shadow. All orbit paths are continuous at the limbs.
vec3 orbit(vec3 site,float part,float t,inout float ink) {
  float pitch=cam.y;
  float inclination=clamp(1.+(pitch-.12)*4.,.13,2.25);
  vec2 q;
  float haze=pow(sd.w,6.);
  if(part==0.){
    q=site.xy;
    float b=sqrt(max(0.,1.-q.x*q.x/(322.*322.)));
    float crossY=-(17.+59.*inclination)*b;
    float hole=abs(q.y-crossY);
    ink*=smoothstep(26.*inclination+5.,26.*inclination+13.,hole);
    ink*=(.79+.16*smoothstep(90.,165.,length(q)))*(1.-.44*smoothstep(164.,175.,length(q)));
    q+=(sd.xy-.5)*(2.2+haze*10.);
  }else{
    float r=length(site.xz),u=site.y;
    float a=atan(site.z,site.x)+cam.x+t*.51*pow(216./r,1.48);
    float x=r*cos(a),z=sin(a);
    float dust=sd.x+sd.y+sd.z-1.5;
    float y;
    if(z>=0.){
      if(part<0.)ink=0.;
      float h=(20.+(33.+59.*u)*inclination);
      y=-z*h;
      ink*=.26+.74*smoothstep(.045,.135,abs(u-.49));
    }else{
      float rad=part>0.?191.+90.*pow(u,1.6):187.+37.*u;
      float d=rad*rad-x*x;
      float h=sqrt(.5*(d+length(vec2(d,11700.))));
      float edge=smoothstep(0.,.55,-z);
      y=part*(h*edge-12.*u*z);
      if(part<0.)ink*=smoothstep(0.,.55,-z)*.83;
    }
    float taper=1.-smoothstep(338.,654.,r);
    float stream=.73+.18*sin(36.*u+2.*a-.57*t)+.12*sin(83.*u+5.*a);
    float knots=.82+.24*sin(3.*a-1.8*t+9.*u+sin(7.*a-.51*t));
    ink*=taper*stream*knots*(.9+.12*cos(a))*(1.-.45*haze);
    q=vec2(x,y)+vec2(dust,sd.z+sd.w-1.)*(3.+haze*33.);
  }
  q=turn(.231+.018*cos(.39*t)+cam.x*.12)*q;
  return vec3(q*cam.z,0.);
}
void main(){
  float t=time,part=site.w,ink=material.w;
  bool body=gl_VertexID<sites;
  vec3 p=site.xyz,n=material.xyz;
  bool solid=body && scene!=5;
  if(scene==5) {
    p=orbit(site.xyz,part,t,ink);
  }else{
    // Evaluate moving parts at the release time so free dust doesn't spin
    // with the spindle or flap with the wings.
    float rate=.078+.095*fract(sd.y*23.7);
    float age=fract(sd.x+t*rate);
    if(!body)t-=age/rate;
    if(scene==0) {
      // Revolve each grain about the physical spindle, then precess on the tip.
      mat2 spin=turn(-t*1.85);
      p.xz=spin*p.xz; n.xz=spin*n.xz;
      mat2 lean=turn(.19+.069*sin(1.97*t));
      p.y+=307.;p.xy=lean*p.xy;n.xy=lean*n.xy;
      p.y-=298.;p.x+=48.;
    }else if(scene==1 && part==1.){
      vec3 o=vec3(69,236,-4);
      p-=o;p.xy=turn(.135*sin(t*1.27))*p.xy;
      p.yz=turn(.39*cos(t*1.31))*p.yz;
      p+=o+vec3(71.*sin(.76*t),15.*sin(1.52*t),29.*cos(.8*t));
    }else if(scene==2){
      float s=sign(part);
      mat2 tilt=turn(s*(.34+.08*sin(.82*t))),roll=turn(-.25*s+.09*cos(.81*t));
      p.yz=roll*p.yz;n.yz=roll*n.yz;
      p.xy=tilt*p.xy;n.xy=tilt*n.xy;
      p+=vec3(s*210.,s*(28.+13.*sin(1.32*t)),s*25.);
      if(abs(part)<1.5&&ink<.3)solid=false;
    }else if(scene==4) {
      if(abs(part)>.5){
        mat2 flap=turn(part*(.12*sin(4.*t)+.047*sin(8.*t)));
        vec2 joint=vec2(161.*part,14.);
        p.xy=joint+flap*(p.xy-joint);n.xy=flap*n.xy;
      }
      p.y+=8.*sin(2.*t);
    }else if(scene==6){
      vec2 anchor=vec2(-57.,-66.);
      mat2 swing=turn(.042*sin(.89*t));
      p.xy=anchor+swing*(p.xy-anchor);n.xy=swing*n.xy;p.y+=10.*sin(t*.96);
    }
    mat2 yaw=turn(cam.x),pitch=turn(cam.y);
    p.xz=yaw*p.xz;n.xz=yaw*n.xz;
    p.yz=pitch*p.yz;n.yz=pitch*n.yz;
    p*=cam.z; p.xy+=vec2(cam.w,offsetY)*(1.-p.z/lens);
    if(!body){
      t=time;
      p=adrift(p,age,t);
      ink=smoothstep(.055,.33,age)*(1.-smoothstep(.56,1.,age));
    }
  }
  // A cut discards any residual pointer force. The ambient grains never
  // replace the object between shots.
  shift=snap?vec4(0.):displacement;
  speed=snap?vec4(0.):velocity;
  float loose=pow(fract(sd.x*73.61),3.7);
  bool linear=scene==3&&part!=2.;
  if((linear || (scene==2 && abs(part)>1.5)) && body && !lettering){
    p+=.38*flow(p*.009,t*.8)+(sd.wyz-.5)*(2.1+loose*4.8);
  }else if(body && scene!=5 && !lettering){
    vec3 scatter=vec3(sd.w,sd.y,sd.z)-.5;
    bool fine=(scene==1 && part!=1.)||scene==3||scene==7;
    float spread=fine?1.8+loose*23.:3.65+loose*(scene==6?48.:94.);
    float release=smoothstep(.48,1.,loose);
    vec3 air=flow(p*.009,t*.68);
    p+=air*(fine?.74+loose*3.:1.82+loose*13.)+scatter*spread;
    p+=release*(fine?.34:1.)*vec3(59.*sin(.58*t+p.y*.008),36.+19.*cos(.77*t+p.x*.006),17.*air.z);
  }
  float focal=lens;
  float scale=focal/max(48.,focal-p.z);
  vec2 dif=(p.xy+shift.xy)*scale-mouse.xy;
  float fall=max(0.,1.-dot(dif,dif)/16129.);
  vec3 force=vec3(normalize(dif+vec2(.001))*mouse.z*2380.,mouse.z*450.)*fall*fall;
  speed.xyz=(speed.xyz+dt*(force-32.*shift.xyz))*exp(-dt*7.6);
  shift.xyz+=speed.xyz*dt;
  p+=shift.xyz;
  scale=focal/max(48.,focal-p.z);
  vec2 screen=p.xy*scale/vec2(800.,400.);
  float depth=.5-p.z/3600.;
  float face=dot(n,normalize(vec3(-p.xy,lens-p.z)));
  float light=max(0.,dot(n,normalize(vec3(-.57,.75,.34))));
  float tone=(1.-.81*light)*(.47+.53*abs(face));
  tone*=mix(.16,1.,smoothstep(-.14,.12,face));
  if(scene==1&&part==2.)tone=(.78-.23*n.y)*(.67+.33*abs(face));
  if(scene==1&&part==1.)tone=.72;
  if(scene==1&&part==3.)tone=1.4;
  if(scene==2&&abs(part)<1.5&&ink<.3)tone=.22+1.86*pow(1.-abs(face),4.);
  if(scene==3){
    if(linear)tone=.74;
    if(part==2.)tone=.88-.44*light;
  }
  if(scene==5)tone=part==0.?1.:.88;
  if(scene==6&&site.y>12.)tone*=1.12;
  if(scene==7)tone*=1.1;
  if(scene==2){
    if(abs(part)>1.5)tone*=1.31;
    else if(site.y<0. && site.y>-8.)tone*=.18;
  }
  // Compress density only in the heaviest shadows. Keep distant points sharp
  // and partially compensate for the change in apparent spacing with depth.
  float value=tone*ink*gain;
  float opacity=value/(.78+.34*value)*(1.-.63*loose);
  float shimmer=.91+.09*sin(1.37*t+sd.z*53.);
  float alpha=(body?opacity:ink*(.048+.28*pow(sd.z,4.)))*(.78+.22*sd.w)*shimmer;
  float size=(body?2.94:2.47)*(.73+.60*fract(sd.w*17.3))*pow(min(scale,2.42),.82);
  if(scene==5)size*=part==0.?.88:.92;
  if(linear && body)size*=.88;
  if(lettering){
    // The second print is pulled from the surface before the wind pass.
    // Integrate local illumination across each character's footprint.
    if(scene==0 || scene==2 || scene==4 || scene==6 || scene==7){
      // Reserve white paper for the curved specular streaks. The normal
      // tracks the mesh, so a highlight rolls across it as the camera moves.
      float key=dot(n,normalize(vec3(-.52,.50,.69)));
      float glint=smoothstep(.72,.982,key);
      value*=1.-.82*glint;
    }
    if(scene==0 && site.y< -64. && site.y> -74.)value*=.14;
    if(scene==1 && part==0. && site.y> -35.){
      float board=mod(site.y+13.,41.);
      if(board<2. || board>30.)value*=.24;
    }
    if(scene==1 && part==0.)value*=.68;
    if(scene==1 && part==1.)value*=.67;
    if(scene==1 && part==2.)value*=.71;
    if(scene==2 && abs(part)<1.5 && site.y>4.)value*=.49;
    if(scene==6 && site.y>12.)value*=1.-.58*smoothstep(.65,.98,light);
    alpha=clamp(value*.255,0.,.76);
    size=clamp(11.5*scale,7.,21.);
    if(scene==3){
      if(linear){alpha=0.;}
      else {size=8.5;alpha*=.71;}
    }
    if(scene==5){
      size=8.8;
      alpha*=part==0.?.86:1.18;
    }
  }
  spot=vec4(screen,depth,size);
  float mark=linear?(abs(part)==1.?.3:.2):0.;
  attr=vec4(alpha,body?1.:0.,mark,solid?1.:0.);
  gl_Position=vec4(screen,2.*depth-1.,1.);
  if(!solid||(!lettering&&loose>.17)||ink<.08)gl_Position.x=3.;
  gl_PointSize=lettering?6.5:5.85;
  if(scene==3 && part==2.)gl_PointSize=7.;
}`;
const drawGrains=`#version 300 es
precision highp float;
precision highp sampler2D;
layout(location=0) in vec4 spot;
layout(location=1) in vec4 attr;
uniform sampler2D zMap;
uniform float pixel;
uniform bool lettering;
out float opacity;
void main(){
  vec2 uv=spot.xy*.5+.5;
  float nearDepth=texture(zMap,uv).r;
  float behind=smoothstep(9.,32.,3600.*(spot.z-nearDepth));
  float trans=mix(1.,.038,behind*smoothstep(.88,1.,attr.y));
  float size=spot.w*pixel;
  opacity=attr.x*trans*min(1.,size*size/1.56);
  opacity*=smoothstep(0.,.1,1.-abs(spot.y))*smoothstep(0.,.13,1.-abs(spot.x));
  gl_PointSize=lettering?size:2.65*max(1.25,size);
  gl_Position=vec4(spot.xy,0.,1.);
}`;
const grainFragment=`#version 300 es
precision highp float;
in float opacity;
uniform bool lettering;
out vec4 frag;
void main(){
  vec2 c=gl_PointCoord-.5;
  float r2=dot(c,c)*4.;
  if(r2>=1.)discard;
  float kernel=lettering?exp(-3.2*r2):1.23*exp(-13.35*r2)+.014*exp(-3.6*r2);
  frag=vec4(0.,0.,0.,clamp(opacity*kernel,0.,1.));
}`;
const depthFragment=`#version 300 es
precision mediump float;
void main(){}`;

function renderer(canvas,lettering=false){
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
  if(!gl)return software(canvas,lettering);
  function program(vs,fs,feedback){
    const p=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const s=gl.createShader(type);
      gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);
    }
    if(feedback)gl.transformFeedbackVaryings(p,['shift','speed','spot','attr'],gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const loc={};
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const {name}=gl.getActiveUniform(p,i);
      loc[name]=gl.getUniformLocation(p,name);
    }
    return {p,...loc};
  }
  const sim=program(dynamics,depthFragment,true),render=program(drawGrains,grainFragment,false);
  const press=lettering?letterpress(gl,program):null;
  function buffer(input,usage=gl.DYNAMIC_COPY) {
    const b=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,input,usage);
    return b;
  }
  function read(buffer,index,stride,offset){
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index,4,gl.FLOAT,false,stride,offset);
  }
  const random=sequence(8512);
  const seed=buffer(Float32Array.from({length:N*4},random),gl.STATIC_DRAW);
  const mesh=buffer(N*32,gl.DYNAMIC_DRAW),memory=[buffer(N*64),buffer(N*64)];
  const updates=[],draws=[];
  memory.forEach(buf=>{
    const update=gl.createVertexArray(),draw=gl.createVertexArray();
    gl.bindVertexArray(update);
    read(mesh,0,32,0);read(mesh,1,32,16);read(seed,2,16,0);
    read(buf,3,64,0);read(buf,4,64,16);
    gl.bindVertexArray(draw);
    read(buf,0,64,32);read(buf,1,64,48);
    updates.push(update);draws.push(draw);
  });
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  const zMap=gl.createTexture(),fbo=gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D,zMap);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,800,400);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,zMap,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Depth map unavailable');
  gl.clearColor(1,1,1,1);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  let index=0,current=-1,count=0,siteCount=0;
  return (id,time,drag,touch,dt,reset)=>{
    if(current!==id||id===3){
      const sites=id===3?posedStairs(time):shape(id);
      siteCount=sites.length/8;
      count=grainCount(id,lettering);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh);gl.bufferSubData(gl.ARRAY_BUFFER,0,sites);
      if(count>siteCount)gl.bufferSubData(gl.ARRAY_BUFFER,siteCount*32,sites.subarray(0,(count-siteCount)*8));
      gl.bindBuffer(gl.ARRAY_BUFFER,null);
      current=id;
    }
    const [yaw,pitch,scale,x,y,gain]=view(id,time,drag);
    gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    gl.viewport(0,0,800,400);
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(sim.p);
    gl.uniform1i(sim.lettering,+lettering);gl.uniform1i(sim.sites,siteCount);
    gl.uniform1i(sim.scene,id);gl.uniform1f(sim.time,time);gl.uniform1f(sim.dt,dt);
    gl.uniform1f(sim.gain,gain);gl.uniform1i(sim.snap,+reset);
    gl.uniform4f(sim.cam,yaw,pitch,scale,x);gl.uniform1f(sim.offsetY,y);
    gl.uniform4f(sim.mouse,touch[0]-800,400-touch[1],touch[2],0);
    gl.bindVertexArray(updates[index]);index=1-index;
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,memory[index]);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS,0,count);
    gl.endTransformFeedback();
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,press?press.page:null);
    gl.viewport(0,0,press?800:canvas.width,press?400:canvas.height);
    gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(render.p);gl.uniform1f(render.pixel,press ? .5 : canvas.width/W);
    gl.uniform1i(render.lettering,+lettering);
    gl.bindTexture(gl.TEXTURE_2D,zMap);gl.uniform1i(render.zMap,0);
    gl.bindVertexArray(draws[index]);
    gl.drawArrays(gl.POINTS,0,count);
    gl.bindVertexArray(null);
    if(press)press.print(id,draws[index],count,zMap);
  };
}



// The architecture is rigid. Only the silhouette in front of it is posed.
function paperStairs(s){
  const P=s.project,stairs=[];
  for(let i=0;i<14;i++){
    const x=-411+i*42,y=49-(13-i)*27.5;
    stairs.push(P(x,y-27.5,20),P(x,y,20));
  }
  stairs.push(P(399,49,20));
  // The close-up enters on the tread just before the nine visible rises.
  s.line(s.ironPrint?stairs.slice(9):stairs,.47,.94);
  const [cx,cy,cz]=landing;
  const gate=(x,y)=>P(cx+x,cy+y,-84);
  s.line([gate(-55,12),gate(-55,286),gate(55,286),gate(55,12)],.43,.94,true);
  const {joint,bow}=curtainCall(s.time,s.ironPrint);
  const at=(x,y,z,bone)=>{
    const p=joint(x,y,z,bone);
    return P(cx+p[0],cy+p[1],cz+p[2]);
  };
  for(const side of [-1,1]){
    const e=189+4*side;
    const body=([x,y,z=0,r=1])=>[...at(side*x,y,z,actorBones.body),r];
    const arm=([x,y,z=0,r=1])=>[...at(side*x,y,z,10+side),r];
    const outline=[[7,222],[12,216]].map(body);
    outline.push(...[[32,207],[62,e+11,2],[76,e+11,3],[77,e+6,3],[106,e+5,9],
      [115,e+5,12],[125,e+13,18,.48],[121,e+6,15],[137,e+2,15,.52],
      [130,e-3,15],[111,e-3,12],[77,e-6,3],[76,e-10,3],[61,e-10,2],[30,188]].map(arm));
    outline.push(...[[23,155],[25,129],[20,73,side*3],[18,11,side*3],
      [19,1,12],[3,1,12],[3,65,side*3],[1,121,0,.36]].map(body));
    s.line(outline,.59);
    s.line([[11,9,4],[11,66,4],[12,122,8],[11,147,10]].map(body),.68,.72);
    s.line([[0,154,13],[23,154,12]].map(body),.54);
    s.line([[25,204,5],[48,e+5,3],[76,e,3]].map(arm),.72,.76);
    s.line([[6,214,0],[10,195,8],[9,157,10]].map(body),.84,.83);
  }
  // The visible cranium stays round even when the crown faces the lens.
  const head=at(0,242,-4,actorBones.head);
  const r=LENS/(LENS-head[2]);
  const h=(x,y)=>[head[0]+x*r,head[1]+y*r,head[2]];
  s.line(Array.from({length:36},(_,i)=>h(12.7*Math.cos(TAU*i/36),(18.3-4.5*bow)*Math.sin(TAU*i/36))),.74,1,true);
  s.line([h(-6,8),h(0,12),h(7,8)],.87);
}



// A pared-down group of large balloons. Compute the visible part of each
// line behind its neighbours without changing the identities of its grains.
function paperHouse(s){
  const P=s.project;
  const link=(pts,w=.67,k=1,loop=false)=>s.line(pts.map(p=>P(...p)),w,k,loop);
  const balloons=[
    [-85,212,-44,65],[25,250,-31,65],[135,223,-31,62],
    [-148,142,8,61],[-34,164,20,66],[85,167,36,66],[194,145,17,60],
    [-76,83,77,57],[34,86,92,59],[138,89,76,57]
  ];
  const peak=P(30,-89,65);
  const origin=s.iron?peak:P(-57,-66,-9);
  const cluster=balloons.map(([x,y,z,r],i)=>{
    const p=P(x+4*Math.sin(s.time*.98+i*.63),y+2.4*Math.sin(i+s.time*1.3),z,1);
    const a=Math.atan2(p[0]-origin[0],p[1]-origin[1])*.67;
    const size=r*.945*LENS/(LENS-p[2]);
    return {p,r:size,c:Math.cos(a),s:Math.sin(a)};
  });
  function visibility(x,y,z,skip){
    let w=1;
    for(const b of cluster){
      if(b===skip||b.p[2]<z)continue;
      const dx=x-b.p[0],dy=y-b.p[1];
      const v=(dx*b.s+dy*b.c)/(b.r*1.17);
      const u=(dx*b.c-dy*b.s)/(b.r*(1+.14*v));
      w=Math.min(w,Math.max(0,(u*u+v*v-.9)*5));
    }
    return w;
  }
  for(const [i,b] of cluster.entries()){
    const {p,r,c,s:sn}=b;
    const point=a=>{
      const v=Math.sin(a),u=Math.cos(a)*(1+.14*v);
      const x=p[0]+r*(c*u+1.17*sn*v),y=p[1]+r*(1.17*c*v-sn*u);
      return [x,y,p[2],visibility(x,y,p[2],b)];
    };
    if(i>=3){
      const end=point(-Math.PI*.5);
      s.line(Array.from({length:42},(_,j)=>{
        const f=j/41;
        const x=origin[0]+(end[0]-origin[0])*f+Math.sin(f*Math.PI)*(6+i*.74);
        const y=origin[1]+(end[1]-origin[1])*f;
        return [x,y,0,visibility(x,y,-Infinity,b)*(.58+.42*f)];
      }),.39,.72);
    }
    s.line(Array.from({length:74},(_,j)=>point(j/74*TAU)),.78,.95,true);
  }
  // Eaves, main roof, gable, window and door.
  if(s.iron){
    s.house=true;
    // Stop the porch ridge at the projecting gable in the current view.
    const gable=[P(-53,-190,65),peak,P(30,-89,-86)];
    function trim(a,b){
      const dx=b[0]-a[0],dy=b[1]-a[1];
      let end=1;
      for(let i=1;i<gable.length;i++){
        const p=gable[i-1],q=gable[i],ex=q[0]-p[0],ey=q[1]-p[1];
        const det=dx*ey-dy*ex;
        if(Math.abs(det)<1e-6)continue;
        const x=p[0]-a[0],y=p[1]-a[1];
        const t=(x*ey-y*ex)/det,u=(x*dy-y*dx)/det;
        if(t>=0&&t<end&&u>=0&&u<=1)end=t;
      }
      return [a[0]+dx*end,a[1]+dy*end];
    }
    const ridge=P(-168,-124,-9);
    s.line([P(-181,-190,65),ridge,trim(ridge,P(30,-124,-9))],.74);
  }else link([[-73,-152,-9],[-73,-66,-9],[-41,-66,-9],[-41,-146,-9]],.64);
  link([[-168,-190,65],[-168,-301,65],[106,-301,65],[106,-190,65]],.83);
  link([[s.iron?-53:-168,-190,65],[106,-190,65]],.65);
  if(!s.iron)link([[-181,-190,65],[-168,-124,-9],[-8,-124,-9]],.74);
  link([[-181,-190,65],[-53,-190,65],[30,-89,65],[115,-190,65],[115,-190,-86],[30,-89,-86],[30,-89,65]],.81);
  // Fade the side opening before the foreshortened jambs merge. Use
  // perpendicular distance to the corner so house sway cannot reopen it.
  const front=P(106,-301,65),back=P(106,-301,-81),top=P(106,-190,65);
  const dx=top[0]-front[0],dy=top[1]-front[1];
  const depth=((back[0]-front[0])*dy-(back[1]-front[1])*dx)/(Math.hypot(dx,dy)||1);
  const visible=(start,range)=>Math.min(1,Math.max(0,(depth-start)/range));
  if(s.iron)s.line([front,back,P(106,-190,-81)].map(p=>[...p,visible(4,12)]),.72);
  else link([[106,-301,65],[106,-301,-81],[106,-190,-81]],.72);
  link([[-116,-301,65],[-116,-217,65],[-68,-217,65],[-68,-301,65]],.66);
  link([[1,-268,65],[1,-215,65],[60,-215,65],[60,-268,65]],.61,1,true);
  const window=[[106,-267,25],[106,-214,25],[106,-214,-32],[106,-267,-32]];
  if(s.iron){
    s.line(window.map(p=>[...P(...p),visible(46,24)]),.54,.92,true);
    s.house=false;
  }else link(window,.54,.92,true);
}



// The bench is stationary in the straight-on view. Cache its projected
// contours, then let the filings move independently on the visible edges.
function ironBench(s,yaw,pitch){
  const {sin,cos,PI,sqrt,abs,min,max,ceil,hypot}=Math;
  const P=s.project;
  s.bench=true;
  if(s.joinery?.yaw!==yaw||s.joinery?.pitch!==pitch){
    const faces=[],strokes=[];
    const lerp=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
    const face=(...ps)=>faces.push(ps.map(v=>P(...v)));
    const stroke=(ps,w,k=1,loop=false)=>{
      if(loop)ps=ps.concat([ps[0]]);
      strokes.push([ps.map(v=>P(...v)),w,k]);
    };
    const line=(a,b,w,k)=>stroke([a,b],w,k);
    const strip=(l,r,top,bottom,front,back)=>{
      const a=[l,top,front],b=[r,top,front],c=[r,bottom,front],d=[l,bottom,front];
      const e=[l,top,back],f=[r,top,back],g=[r,bottom,back],h=[l,bottom,back];
      face(a,b,c,d);face(e,f,g,h);face(a,e,f,b);face(c,d,h,g);face(a,d,h,e);face(b,c,g,f);
      return [a,b,c,d,e,f,g,h];
    };
    // Shared section and pitch keep every plank and every reveal identical.
    for(let i=0;i<3;i++){
      const y=86-45*i;
      const [a,b,c,d,e,f,g,h]=strip(-421,421,y+15.5,y-15.5,7,-10);
      line(a,b,.63);line(d,c,.76);line(a,d,.66);line(b,c,.66);
      const reveal=min(1,max(0,(abs(yaw)+abs(pitch)-.065)*6));
      stroke([e,f,g,h],.53,.93*reveal,true);
      [a,b,c,d].forEach((v,i)=>line(v,[e,f,g,h][i],.47,reveal));
      // Dry streaks running with the grain, set back from the edges.
      for(let j=0;j<8;j++){
        const x=-402+102*j+11*sin(i*3+j*14),dy=-8.8+1.4*sin(j*11+i);
        line([x,y+dy,7],[x+66+23*cos(j+6*i),y+dy+.65,7],.21,.37);
      }
    }
    const [a,b,c,d,e,f,g,h]=strip(-417,417,-64,-82,7,-174);
    stroke([a,b,c,d],.77,1,true);
    stroke([a,e,f,b],.54,.84);
    stroke([d,h,g,c],.55,.82);
    line([-417,-78,7],[417,-78,7],.4,.8);
    // Each cast support has a flat face, a curved bracket under the seat
    // and a wider runner. Its inside plane recedes towards the centre.
    for(const side of [-1,1]){
      const point=(x,y,z)=>[side*(313+x),y,z];
      const post=(v,w)=>point(v*w[2],w[0],w[1]);
      const front=[[130,36,17],[127,44,19],[118,49,20],[-181,49,20],
        [-190,52,21],[-198,62,23],[-204,72,25],[-226,72,25]];
      const rear=[[130,10,17],[119,7,20],[-64,7,20],[-64,-155,20],
        [-83,-155,20],[-86,-111,20],[-88,-88,20],[-95,-71,20],
        [-108,-57,20],[-129,-48,20],[-165,-48,20],[-178,-52,20],
        [-190,-65,21],[-198,-85,23],[-201,-151,25],[-206,-157,25],[-226,-157,25]];
      const profile=front.concat(rear.slice().reverse());
      const inn=profile.map(w=>post(-1,w)),out=profile.map(w=>post(1,w));
      for(let i=0;i<profile.length;i++){
        const j=(i+1)%profile.length;
        face(inn[i],inn[j],out[j],out[i]);
      }
      // Triangulate the side with horizontal cross sections to retain the arch.
      for(let i=1;i<rear.length;i++){
        function lip(y){
          let k=1;
          while(k<front.length-1&&front[k][0]>y)k++;
          const p=front[k-1],q=front[k];return lerp(p,q,(p[0]-y)/(p[0]-q[0]));
        }
        const p=rear[i-1],q=rear[i],m=lip(p[0]),n=lip(q[0]);
        for(const sign of [-1,1])face(post(sign,m),post(sign,n),post(sign,q),post(sign,p));
        // Slightly denser magnetic hatching on the shaded inner face.
        const count=ceil((p[0]-q[0])/5.1);
        for(let j=0;j<count;j++){
          const t=(j+.52)/count;
          const u=post(-1,lerp(p,q,t)),v=post(-1,lerp(m,n,t));
          const w=lerp(u,v,.93);w[1]+=1.2;
          line(u,w,.36,.66);
        }
      }
      stroke(inn,.72,.98,true);stroke(out,.72,.98,true);
      for(const i of [0,2,6,7])line(inn[i],out[i],i===7?.91:.59);
      line(post(-1,rear[14]),post(1,rear[14]),.61);
      line(point(-14,114,49),point(-14,-180,49),.32,.55);
      for(const y of [86,41,-4]){
        const circle=Array.from({length:28},(_,j)=>point(7.1*cos(TAU*j/28),y+7.1*sin(TAU*j/28),50));
        stroke(circle,.44,1,true);
        line(point(-2.3,y-1,51),point(2.3,y-1,51),.55,.94);
      }
      // Short, broken contact shadows locate the two feet on the paper.
      for(let j=0;j<5;j++){
        line(point(-49+j*4,-228,57+j*7),point(49-j*6,-228,57+j*7),.48,.61-j*.095);
      }
    }
    // Project the faces to a depth map. This cuts the wood at the actual
    // outline of each post, including the taper and its perspective offset.
    const depth=s.benchDepth??=new Float32Array(W*H);
    depth.fill(-Infinity);
    for(const poly of faces)for(let m=2;m<poly.length;m++){
      const [a,b,c]=[poly[0],poly[m-1],poly[m]];
      const x=b[0]-a[0],y=b[1]-a[1],u=c[0]-a[0],v=c[1]-a[1],det=x*v-y*u;
      if(abs(det)<.01)continue;
      const lo=max(-800,ceil(min(a[0],b[0],c[0]))),hi=min(799,Math.floor(max(a[0],b[0],c[0])));
      const bottom=max(-400,ceil(min(a[1],b[1],c[1]))),top=min(399,Math.floor(max(a[1],b[1],c[1])));
      const za=1/(LENS-a[2]),zb=1/(LENS-b[2]),zc=1/(LENS-c[2]);
      for(let j=bottom;j<=top;j++)for(let i=lo;i<=hi;i++){
        const dx=i-a[0],dy=j-a[1],l=(dx*v-dy*u)/det,n=(x*dy-y*dx)/det;
        if(l<0||n<0||l+n>1)continue;
        const z=LENS-1/(za+l*(zb-za)+n*(zc-za)),k=(400+j)*W+i+800;
        if(z>depth[k])depth[k]=z;
      }
    }
    const visible=strokes.map(([points,w,k])=>{
      const result=[];
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],n=max(1,ceil(hypot(b[0]-a[0],b[1]-a[1])/1.8));
        for(let j=i===1?0:1;j<=n;j++){
          const t=j/n,x=a[0]+t*(b[0]-a[0]),y=a[1]+t*(b[1]-a[1]);
          const z=LENS-1/((1-t)/(LENS-a[2])+t/(LENS-b[2]));
          const id=(400+Math.round(y))*W+800+Math.round(x);
          result.push([x,y,z,depth[id]>z+6?0:1]);
        }
      }
      return [result,w,k];
    });
    s.joinery={yaw,pitch,visible};
  }
  for(const [points,w,k] of s.joinery.visible)s.line(points,w,k);
  s.bench=false;

  // A bare, curved quill gives way to uneven vanes. Leave tapered splits
  // between the barbs so that the leading edge never closes like a leaf.
  const path=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
  function feather(t,v){
    const u=max(0,min(1,(t-.22)/.78));
    const h=max(0,sin(PI*u))**.72;
    const breadth=v>0?39:22;
    const w=v*breadth*h*(1.1-.35*u);
    return P(-167+313*t-w*.42,201+85*t-51*sin(PI*t)+w,-25+45*sin(4*t)+w*(.64-t),1);
  }
  s.line(path(80,u=>[...feather(u,0),.88+.23*sin(PI*u)-.57*u]),.55);
  for(const side of [-1,1]){
    const count=side>0?21:17;
    for(let j=0;j<count;j++){
      const u=j/count;
      const root=.201+.782*u;
      const sweep=(side>0?.138:.105)*max(0,sin(PI*u))**.74;
      const notch=(side>0?[4,12,17]:[3,9]).includes(j);
      const reach=notch?.44:.93+.094*sin(j*4.11+side);
      s.line(path(10,f=>[...feather(root+sweep*(.28*f+.72*f*f),side*f*reach),
        (.89+.13*sin(j*2)-.26*u*u)*(1-.48*f)]),.39,.83);
    }
    for(const [start,end] of side>0?[[.29,.38],[.43,.77],[.815,.967]]:[[.246,.37],[.44,.68],[.72,.977]]){
      s.line(path(16,f=>[...feather(start+(end-start)*f,side),.78*sin(PI*f)**.45+.17]),.37,.87);
    }
    for(let j=0;j<5;j++){
      s.line(path(10,f=>[...feather(.18+.085*f+.04*j,side*(.15+j*.15)*(1-f)),1-.71*f]),.31,.86);
    }
  }
}



// Thin contour drawings for the two paper editions. Projection and movement
// use the same lens, camera and local pivots as the sampled solids.
function paperArt(s,id,drag){
  const {sin,cos,PI,hypot}=Math,t=s.time;
  const pills=id===2&&s.iron;
  const magnetic=s.ironPrint,cycle=shotPhase(t);
  const camera=pills?[drag[0],drag[1],1,0,0]:view(id,t,drag);
  if(magnetic){
    if(id===0){
      camera[1]+=.051*cos(2*cycle+.3);
    }else if(id===1){
      // A fixed, near-frontal viewpoint. The feather carries the motion.
      camera[0]+=.143;camera[1]+=.055;
    }else if(id===7){
      camera[0]+=.094+.242*sin(cycle+.33);
      camera[1]+=.034+.085*sin(cycle-.4);
      camera[4]+=13*sin(cycle+.6);
    }
  }
  const [yaw,pitch,scale,dx,dy]=camera;
  const ca=cos(yaw),sa=sin(yaw),cb=cos(pitch),sb=sin(pitch);
  const rotate=(x,y,a)=>[cos(a)*x-sin(a)*y,sin(a)*x+cos(a)*y];
  const lean=magnetic?.228+.143*sin(2*cycle+.19):.19+.069*sin(1.97*t);
  // One orbit per shot. The long axes follow the tangent so the two
  // capsules turn horizontal as they pass above and below each other.
  let orbit;
  if(pills){
    const phase=cycle;
    const angle=phase-.34*sin(2*phase);
    const u=cos(angle),v=sin(angle);
    const rise=magnetic?199:166;
    const tangent=Math.atan2(304*v,rise*u);
    orbit={};
    for(const side of [-1,1]){
      const near=-side*(.94*u+.34*v);
      const depth=(magnetic?258:220)*near-34-198*v*v;
      const k=1-depth/LENS;
      orbit[side]={
        x:(side*304*u+76*u*u)*k,y:(side*rise*v+24)*k,depth,
        turn:tangent+side*(magnetic?.345:.29)*u,tilt:side*(.2+.09*v),
        zoom:1/k,opacity:.84+.16*near
      };
    }
  }
  s.space=(x,y,z,part=0)=>{
    if(id===0){
      [x,y]=rotate(x,y+307,lean);x+=48;y-=298;
    }else if(id===1&&part&&magnetic){
      // Drift, then turn the vane at the end of each sweep.
      [x,y]=rotate(x-7,y-221,.265*sin(cycle+.32)+.075*sin(2*cycle));
      [y,z]=rotate(y,z+4,.58*cos(2*cycle+.38));
      x+=7+145*sin(cycle-.34);
      y+=235+29*sin(2*cycle-.64);
      z+=-4+46*cos(cycle+.43);
    }else if(id===1&&part){
      [x,y]=rotate(x-69,y-236,.135*sin(t*1.27));
      [y,z]=rotate(y,z+4,.39*cos(t*1.31));
      x+=69+71*sin(.76*t);y+=236+15*sin(1.52*t);z+=-4+29*cos(.8*t);
    }else if(pills){
      const pose=orbit[part];
      [y,z]=rotate(y,z,pose.tilt);
      [x,y]=rotate(x,y,pose.turn);
      x+=pose.x;y+=pose.y;z+=pose.depth;
    }else if(id===2){
      const side=Math.sign(part);
      [y,z]=rotate(y,z,-.25*side+.09*cos(.81*t));
      [x,y]=rotate(x,y,side*(.34+.08*sin(.82*t)));
      x+=side*210;y+=side*(28+13*sin(1.32*t));z+=side*25;
    }else if(id===4){
      if(part&&magnetic){
        // The vanes flex a fraction behind the hinge on the downstroke.
        const span=Math.max(0,Math.min(1,(part*x-161)/413));
        const beat=4*cycle-.35*span;
        [x,y]=rotate(x-161*part,y-14,part*(.26*sin(beat)+.061*sin(2*beat)));
        x+=161*part;y+=14;z+=36*span*sin(beat-.63);
      }else if(part){
        [x,y]=rotate(x-161*part,y-14,part*(.12*sin(4*t)+.047*sin(8*t)));
        x+=161*part;y+=14;
      }
      y+=magnetic?29*sin(2*cycle)+6*sin(4*cycle-.38):8*sin(2*t);
    }else if(id===6&&magnetic){
      // Wind leads at the canopy. The house swings from the shared roof pin.
      const swing=part?-.087+.116*sin(cycle+.23):-.045+.098*sin(cycle-.77);
      [x,y]=rotate(x-30,y+89,swing);
      x+=30+24*sin(cycle-.6);y+=-89+25*sin(cycle+.38);
    }else if(id===6){
      [x,y]=rotate(x+57,y+66,.042*sin(.89*t));x-=57;y+=-66+10*sin(t*.96);
    }
    const depth=sa*x+ca*z;
    return [(ca*x-sa*z)*scale,(cb*y-sb*depth)*scale,(sb*y+cb*depth)*scale];
  };
  s.screen=([x,y,z])=>[dx+x*LENS/(LENS-z),dy+y*LENS/(LENS-z),z];
  const P=s.project=(...p)=>s.screen(s.space(...p));
  const pen=s.line;
  const path=(steps,fn)=>Array.from({length:steps+1},(_,i)=>fn(i/steps));
  const arc=(o,r,w,k=1)=>pen(path(64,u=>[o[0]+r*cos(TAU*u),o[1]+r*sin(TAU*u),o[2]]),w,k,true);
  const taper=u=>Math.pow(Math.max(0,sin(PI*u)),.63);
  const lens=p=>scale*LENS/(LENS-p[2]);
  if(id===0){
    // The meridian stays tangent to the moving silhouette. Leave the hidden
    // section of the far rim empty where the spindle passes in front.
    const spin=magnetic?2*cycle:1.85*t;
    const o=P(0,-70,0),top=P(0,305,0),tip=P(0,-307,0);
    const h=hypot(top[0]-o[0],top[1]-o[1]),bottom=hypot(tip[0]-o[0],tip[1]-o[1]);
    const ax=(top[0]-o[0])/h,ay=(top[1]-o[1])/h;
    const R=278*lens(o),q=sb*cos(lean)-cb*sa*sin(lean),b=R*Math.abs(q)*1.06;
    const pt=(x,y,w=1)=>[o[0]+x*ay+y*ax,o[1]-x*ax+y*ay,o[2],w];
    const r=15*lens(top);
    pen(path(18,u=>pt(r*cos(PI*u),h+r*.36*sin(PI*u))),.86);
    for(const side of [-1,1]){
      pen(path(68,u=>{
        const v=1-u;
        return pt(side*(v**3*r+3*v*v*u*r*1.6+3*v*u*u*.24*R+u**3*R),
          h*(v**3+3*v*v*u*.31+3*v*u*u*.016),.74+.59*u);
      }),1.03);
      pen(path(50,u=>{
        const v=1-u;
        return pt(side*(v**3*R+3*v*v*u*.47*R+3*v*u*u*.17*R),
          -bottom*(3*v*v*u*.06+3*v*u*u*.34+u**3),1.07-.4*u);
      }),.91);
      pen(path(42,u=>{
        const a=u*(1.24-.29*Math.min(b/120,1));
        return pt(side*R*cos(a),b*sin(a),1.1-.9*u);
      }),.73,.77);
      pen(path(38,u=>{
        const v=1-u;
        return pt(side*R*(.12+.058*sin(spin)+.52*u**3),h*(v**3*.64+.06*v),
          taper(u)*(.85+.28*side*sin(spin)));
      }),.57,s.iron?0:.68);
    }
    pen(path(96,u=>pt(R*cos(PI*u),-b*sin(PI*u),.92+.23*cos(TAU*u-spin))),1.12);
    pen(path(68,u=>pt(.92*R*cos(PI*u),-b*.79*sin(PI*u)+4,taper(u))),.44,.62);
  }else if(id===1){
    if(s.ironPrint)return ironBench(s,yaw,pitch);
    s.bench=true;
    // Board outlines stop behind the two supports, preserving the small
    // negative gaps between planks even at thumbnail size.
    const line=(a,b,w=.61,k=1)=>pen([P(...a),P(...b)],w,k);
    for(const [lo,hi] of [[-429,-348],[-310,310],[348,429]]){
      for(const y of [3,44,85]){
        line([lo,y+15,9],[hi,y+15,9],.52,.83);
        line([lo,y-15,9],[hi,y-15,9],.72);
      }
      line([lo,-62,9],[hi,-62,9],.69);
      line([lo,-77,9],[hi,-77,9],.85);
      line([lo,-62,-184],[hi,-62,-184],.49,Math.min(.7,Math.max(0,(Math.abs(pitch)-.07)*5)));
    }
    for(const side of [-1,1]){
      const x=side*329;
      for(const y of [3,44,85]){
        line([side*429,y-15,9],[side*429,y+15,9],.68);
        arc(P(x,y,51),4.3,.54);
      }
      line([side*429,-62,9],[side*429,-77,9]);
      pen([[-22,-236,74],[-22,-217,73],[-19,-196,49],[-19,116,49],[-16,130,44],
        [16,130,44],[19,116,49],[19,-196,49],[22,-217,73],[22,-236,74]]
        .map(([i,j,k])=>P(x+side*i,j,k)),.75,1,true);
      {
        const visible=Math.max(0,Math.min(1,(Math.hypot(yaw,pitch)-.07)*6));
        for(const a of [-22,22])line([x+a,-236,74],[x+a,-236,-96],.61,visible);
        line([x-22,-236,-96],[x+22,-236,-96],.61,visible);
      }
    }
    s.bench=false;
    function feather(u,v){
      const w=v*Math.pow(Math.max(0,sin(PI*(u-.17)/.83)),.72)*(v<0?19:35);
      return P(-136+253*u-w*.45,202+66*u-24*sin(PI*u)+w,
        -23+28*sin(u*3)+w*(.68-u*1.59)-Math.abs(v)*10,1);
    }
    pen(path(58,u=>[...feather(u,0),1.1-.63*u]),.59);
    for(const side of [-1,1]){
      pen(path(50,u=>[...feather(.17+.83*u,side),.3+taper(u)]),.45,.8);
      for(let j=0;j<10;j++){
        const u=.18+.068*j;
        pen(path(6,f=>[...feather(u+f*.095,side*f),1.1-.88*f]),.36,.72);
      }
    }
  }else if(id===2){
    for(const side of [-1,1]){
      if(pills){
        s.pillZoom=orbit[side].zoom;
        s.pillOpacity=orbit[side].opacity;
      }
      const a=P(0,126,0,side),b=P(0,-126,0,side),o=P(0,0,0,side);
      const dist=hypot(a[0]-b[0],a[1]-b[1])||1;
      const ax=(a[0]-b[0])/dist,ay=(a[1]-b[1])/dist;
      const radial=(p,x,y,w)=>[p[0]+ay*x+ax*y,p[1]-ax*x+ay*y,p[2],w];
      const cap=(p,r,offset)=>path(48,u=>radial(p,r*lens(p)*cos(PI*u+offset),r*lens(p)*sin(PI*u+offset),offset?1.17:.88));
      pen([...cap(a,109,0),...cap(b,113,PI)],1.02,1,true);
      const tilt=(a[2]-b[2])/252/scale;
      pen(path(60,u=>radial(o,lens(o)*111*cos(PI*u),-109*tilt*lens(o)*sin(PI*u),1)),.92);
      pen(path(60,u=>radial(o,lens(o)*111*cos(PI*u),109*tilt*lens(o)*sin(PI*u),.8)),.49,.57);
      pen(path(30,u=>radial(b,side*89*lens(b)*cos(u*1.28),-89*lens(b)*sin(u*1.28),taper(u))),.63,.72);
    }
    // Keep the bead clusters only in the powder-ink drawing.
    if(!pills)pillsModel({lathe(){},ring(){},ball(center,r,ink,part){
      const p=P(...center,part);
      arc(p,13.4*lens(p),.59);
    }});
  }else if(id===3)paperStairs(s);
  else if(id===4){
    const center=P(0,-90,0);
    const radius=154*lens(center);
    const shell=s.ironPrint?ironShell(s,center,radius,yaw,pitch):null;
    arc(center,radius,shell ? .89 : 1.19);
    for(const side of [-1,1]){
      if(shell)pen(shell.socket(side),.64,1,true);
      else pen(path(72,u=>{
        const a=PI*(1-u)-yaw;
        const y=side*(51+30*cos(3*a)),r=Math.sqrt(153*153-y*y);
        return [...P(r*cos(a),y-90,r*sin(a)),.22+taper(u)];
      }),.8,.84);
      pen([P(side*128,-8,0),P(side*161,14,0,side)],shell ? .99 : 1.42);
      for(let j=0;j<8;j++){
        const f=j/7;
        pen(path(50,u=>{
          const v=1-u;
          const p=P(side*(v**3*161+3*v*v*u*(228+f*54)+3*u*u*v*(252+f*25)+u**3*(574-f*262)),
            v**3*14+3*v*v*u*(185-219*f)+3*u*u*v*(176-190*f)+u**3*(266-f*244),
            -u*(64+29*f)+sin(PI*u)*68+f*34,side);
          return [...p,(j===0?1.4:1.09)*(.24+.76*(1-u**2))];
        }),j===0?.95:.76,j===0?1:.89);
      }
    }
    if(shell)shell.detail();
  }else if(id===5){
    // The far side of the disk arches over a clear central shadow. Two
    // pointed ribbons sweep across its near side at a shallow inclination.
    const roll=.29+.016*sin(.65*t)+yaw*.27,tilt=sin(pitch);
    const hole=(x,y,w)=>[scale*(cos(roll)*x-sin(roll)*y),scale*(sin(roll)*x+cos(roll)*y),0,w];
    for(const side of [1,-1]){
      const start=side>0?-.16:.51;
      pen(path(128,u=>{
        const a=start+(PI-2*start)*u;
        return hole(183*cos(a),side*183*sin(a),.26+.92*taper(u));
      }),side===1?1.12:.88,side===1?1:.89);
      const r=side>0?211:206;
      for(const edge of [-1,1]){
        const a=side>0?.34:.69,x=r*cos(a),y=side*r*sin(a);
        const rim=path(56,u=>{
          const angle=PI*.5+(a-PI*.5)*u;
          return hole(edge*r*cos(angle),side*r*sin(angle),1+.18*sin(u*5+edge+t*.55));
        });
        const cap=path(56,u=>{
          const v=1-u,reach=side>0?462:377;
          const limit=side>0?-tilt*382+12:-tilt*409-13;
          const dist=(y-limit)*.69;
          const xx=x*v**3+3*v*v*u*(x+dist*side*Math.tan(a))+3*v*u*u*(r+66)+reach*u**3;
          const yy=y*v**3+3*v*v*u*(y-dist)+3*v*u*u*limit+limit*u**3;
          return hole(edge*xx,yy,(1-u*u)*1.14);
        });
        const limb=rim.concat(cap.slice(1));
        pen(limb,.9,side===1?.92:.71);
      }
    }
    for(let j=0;j<3;j++){
      pen(path(152,u=>{
        const f=2*u-1,e=Math.sqrt(Math.max(0,1-f*f));
        const y=e*(-tilt*468+(1-j)*16)+1.4*sin(5*f+j-t);
        return hole(665*f,y,(.04+e**.94)*(.91+.24*cos(13*f-j-t*.92)));
      }),[.77,1.27,.62][j],j===1?1:.83);
    }
  }else if(id===6)paperHouse(s);
  else paperFillet(s);
}

// Embossed plates for the iron edition. Project each rib on the same sphere
// and ease the pressure to zero as it turns behind the visible limb.
function ironShell(s,center,radius,yaw,pitch){
  const {sin,cos,PI,sqrt,min,max}=Math;
  const azimuth=.56-yaw,c=cos(azimuth),b=sin(azimuth),up=cos(pitch),down=sin(pitch);
  const k=radius/LENS;
  function point(longitude,latitude,weight=1){
    const x=sin(longitude)*cos(latitude),y=sin(latitude),z=cos(longitude)*cos(latitude);
    const u=c*x+b*z,d=c*z-b*x,v=up*y-down*d,h=up*d+down*y;
    const f=radius*sqrt(1-k*k)/(1-k*h);
    return [center[0]+f*u,center[1]+f*v,0,weight*min(1,max(0,(h-k)/.22))];
  }
  const curve=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  const shell=(side,fn,n=54)=>curve(n,t=>{
    const [angle,latitude,w]=fn(t);
    return point(side*angle,latitude,w);
  });
  const arch=(side,sign)=>shell(side,u=>{
    const h=sin(PI*u)**.61*(1+.32*sin(TAU*u)**2);
    return [.236+(PI-.472)*u,.514+(sign>0?.428:-.353)*h,.92+.12*h];
  });
  function socket(side){
    return [...arch(side,1),...arch(side,-1).reverse()];
  }
  function detail(){
    for(const side of [-1,1]){
      // Raised borders of the polished central spine.
      s.line(shell(side,u=>[.236+.043*sin(PI*u),.514+1.05*u,1-.46*u],32),.51,.96);
      s.line(shell(side,u=>[.185+(PI-.37)*u,.505-.425*sin(PI*u)**.61*(1+.29*sin(TAU*u)**2),.42+.52*sin(PI*u)]),.40,.86);
      // Tapered flutes between the two raised rims of the lower panel.
      const edge=u=>.163+.62*(1-sqrt(max(0,4*u*(1-u))));
      const row=(u,t)=>{
        const a=edge(u)+(PI-2*edge(u))*t;
        return [a,.064-u*1.12+.022*sin(t*PI),1-.11*sin(PI*t)];
      };
      const lip=(t,lower)=>row(lower?1:0,t);
      const outline=[...shell(side,t=>lip(t,false)),
        ...shell(side,u=>row(u,1),38),...shell(side,t=>lip(1-t,true)),
        ...shell(side,u=>row(1-u,0),38)];
      s.line(outline,.66,1,true);
      for(const v of [.154,.301,.452,.607,.779]){
        s.line(shell(side,t=>row(v,.027+.946*t)),.395,1);
      }
      // A recessed circular bearing at each wing root.
      const hub=(a,r)=>point(side*(1.008+r*cos(a)),.55+.84*r*sin(a));
      s.line(curve(42,u=>hub(TAU*u,.152)),.44,.94,true);
      s.line(curve(26,u=>hub(TAU*u,.063)),.46,.91,true);
      const hinge=hub(0,.04);
      s.line([hinge,[...s.project(161*side,14,0,side),hinge[3]]],.91,.95);
    }
  }
  return {socket,detail};
}



// Project a small family of magnetic field lines through the disk, leaving
// the shadow unprinted. All strokes use the same flakes as the other films.
function ironDisk(film,drag){
  const {sin,cos,sqrt,abs,asin,min,max,PI}=Math;
  const t=film.time,[yaw,pitch,scale]=view(5,t*.54,drag);
  const tilt=min(.43,max(.09,.218+pitch-.12));
  const roll=.232+.01*cos(.34*t)+.15*yaw;
  const c=scale*cos(roll),s=scale*sin(roll);
  const point=(x,y,w)=>[c*x-s*y,s*x+c*y,0,w];
  const sweep=(n,width,weight,speed,bank,fn)=>{
    film.line(Array.from({length:n+1},(_,i)=>fn(i/n)),width,weight,false,speed,bank);
  };
  // Break the rim at the two crossings of the near lip.
  const shadow=176;
  for(const side of [1,-1]){
    const cut=side>0?-asin(tilt*.86):asin(min(.95,tilt*2.66));
    sweep(128,side>0?1.12:.96,1,side>0?44:36,0,u=>{
      const a=cut+(PI-2*cut)*u;
      return point(shadow*cos(a),side*shadow*sin(a),.44+.61*sin(PI*u)**.48);
    });
  }
  // The rear image rises over the rim, then joins each receding wing.
  // Trace it right to left, opposite the flow on the near sheet.
  for(const [r,bend,width,weight,speed,side] of [
    [636,206,1.06,.96,47,1],[560,224,.66,.63,41,1],
    [342,199,.79,.81,36,-1]
  ]){
    sweep(320,width,weight,speed,-side,u=>{
      const a=PI*u,x=r*cos(a),z=r*sin(a);
      const d=bend*bend-x*x;
      const h=sqrt(.5*(d+sqrt(d*d+12000**2)));
      const base=z*tilt*.235;
      const y=side*sqrt(h*h+base*base)*min(1,z/165);
      const coverage=side<0?max(0,min(1,(179-abs(x))/67)):(.43+.57*sin(a)**.65);
      return point(x,y,coverage*(.9+.17*cos(8*a+.27*t+r)+.09*sin(19*a-t*.45)));
    });
  }
  // Perspective separates the front edge from the upper edge. The inner
  // stream carries more filings and the outside frays into broken strands.
  for(const [r,width,weight,speed,bank] of [
    [228,1.32,1,64,0],[298,1.08,.94,60,0],[378,.70,.67,56,0],
    [478,1.03,.85,51,-1],[572,.53,.52,47,-1]
  ]){
    sweep(256,width,weight,speed,bank,u=>{
      const a=PI*(1-u),z=r*sin(a);
      // The lensed ends converge towards the same two turning points.
      const x=(r+(636-r)*(.74+.26*cos(a)**2))*cos(a);
      const k=1/(1-z/4200);
      const ripple=sin(a*6+.39*t+r*.13)+.52*sin(13*a-.44*t+r);
      const pressure=r>345?.69+.39*ripple:.99+.18*ripple;
      return point(k*x,-tilt*z*k+3*ripple,(.29+.71*sin(a)**.58)*max(.07,pressure));
    });
  }
}



// The iron print uses closed projected orbits. Keep the engraved edition's
// hand-cut contours separate. All coordinates below are in the 1600 x 800 view.
function magneticOrbit(budget,sites){
  const {sin,cos,abs,sqrt,min,max,floor}=Math;
  const rng=sequence(352046);
  const clamp=x=>min(1,max(0,x));
  const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
  const N=640;
  const X=new Float64Array(N+1),Y=X.slice(),Z=X.slice(),arc=X.slice(),U=X.slice(),V=X.slice();
  // A narrow image of the inner rim, a faint reflected arch, then the
  // rotating surface of the disk, divided by channels of blank paper.
  // Radius, number of shots per turn, count, thickness,
  // flake size, pressure, outer drift, image order.
  const tracks=[
    [138,3,2600,5.3,.99,1,9,1],
    [154,4,1620,5.8,.89,.87,43,2],
    [171,2,2610,5.8,1,1,14],
    [184,2,1780,5,.97,.92,18],
    [206,3,1290,6,.79,.76,16],
    [227,3,810,6,.74,.58,34],
    [261,4,1990,6,.96,.96,22],
    [278,4,1230,6.7,.88,.88,20],
    [309,5,1470,7,.85,.81,39],
    [347,5,1230,8,.85,.78,53],
    [382,6,1120,8,.83,.74,40],
    [410,7,940,7,.83,.68,34],
    [400,4,2900,4.6,.96,1,14,3],
    [421,5,2910,5.4,.97,1,18,3],
    [439,6,1590,6.6,.83,.85,49,3]
  ];
  const fraction=min(1,budget/tracks.reduce((sum,row)=>sum+row[2],0));
  const orbits=tracks.map(([r,turns,n,width,size,ink,drift,order=0])=>{
    // Each packet crosses the next packet's starting point at the cut.
    // Unique seeds within a packet keep the phase, size and axis of every flake.
    const count=fraction<1?floor(n*fraction/turns):Math.round(n/turns),phase=rng()*TAU;
    size*=fraction**-.31;
    const grains=Array.from({length:count},(_,i)=>{
      const f=(i+rng())/count;
      const a=rng(),thread=a<.16?-1:a<.34?1:a<.56?-.46:a<.78?.46:0;
      const free=max(0,1-rng()/.33);
      const dust=free*free,flank=rng()<.22?-1:1;
      const len=1.9+3.41*rng(),shade=rng();
      const thick=.98+1.42*shade;
      return {f,thread,splay:(rng()+rng()+rng()-1.5)*.69,
        twist:.86*(rng()-.5)+free*(rng()-.5)*1.4,
        dust:flank*dust,phase:rng()*TAU,major:len*size,minor:thick*size,shade,
        alpha:(.78+.22*rng())*ink};
    });
    return {r,turns,width,phase,grains,drift,order};
  });
  // The back of an inclined ring is seen above the shadow. The bending
  // term increases with depth and vanishes on the approaching centreline.
  // Sample by apparent distance to avoid a jump in angular speed at the apex.
  function project(r,order,tilt){
    const cp=sqrt(1-tilt*tilt);
    for(let i=0;i<=N;i++){
      const a=i/N*TAU,c=cos(a),s=sin(a);
      if(order===3){
        const z=-s;
        X[i]=r*c;
        if(z>=0)Y[i]=-z*(.22+.78*z)*tilt*(r===400?145:r===421?336:402);
        else{
          const h=r===400?158:r===421?167:184;
          const d=h*h-X[i]*X[i],k=8800+(r-400)*154;
          const bend=sqrt(.5*(d+sqrt(d*d+k*k)));
          Y[i]=(bend+tilt*27-31*smooth((abs(X[i])-100)/195))*smooth(-z*1.5);
        }
        Z[i]=z;
      }else if(order){
        X[i]=r*c;Y[i]=r*s;Z[i]=-s;
      }else{
        const z=-cp*s;
        const b=sqrt(1+39/r*(1-z)/(1+z))/(1-z*r/2090);
        X[i]=r*c*b;Y[i]=r*s*tilt*b;Z[i]=z;
      }
      if(i){
        const dx=X[i]-X[i-1],dy=Y[i]-Y[i-1];
        arc[i]=arc[i-1]+sqrt(dx*dx+dy*dy);
      }
    }
    for(let i=0;i<N;i++){
      const k=i?i-1:N-1,dx=X[i+1]-X[k],dy=Y[i+1]-Y[k];
      const len=sqrt(dx*dx+dy*dy)||1;
      U[i]=dx/len;V[i]=dy/len;
    }
    U[N]=U[0];V[N]=V[0];
  }
  return (out,time,drag,touch,frameScale=1,frameX=0,frameY=0)=>{
    const tick=(time%SHOT_SECONDS)/SHOT_SECONDS,T=tick*TAU;
    const roll=.232+.135*cos(T+.58)+.45*drag[0];
    const tilt=max(.069,min(.39,.185+.101*sin(T+.34)+drag[1]*.34));
    const c=cos(roll),s=sin(roll);
    // As the viewer tips the disk upright its long axis approaches the
    // top of the tube. Back the camera away before the tails can clip.
    const fit=1-.31*smooth((abs(s)-.31)/.68)-.095*smooth((tilt-.235)/.15);
    const zoom=(.982-.071*cos(T+.32))*fit*frameScale,centre=frameY-16*fit*frameScale;
    let offset=0,site=0;
    for(const track of orbits){
      const {r,order,turns,grains,width,phase,drift}=track;
      project(r,order,tilt);
      let j=1;
      for(let packet=0;packet<turns;packet++)for(const g of grains){
        site++;
        const q=(packet+g.f+tick)/turns;
        const u=q-floor(q),d=arc[N]*u;
        if(d<arc[j-1])j=1;
        while(j<N&&arc[j]<d)j++;
        const i=j-1,f=(d-arc[i])/(arc[j]-arc[i]||1);
        const x=X[i]+(X[j]-X[i])*f,y=Y[i]+(Y[j]-Y[i])*f,z=Z[i]+(Z[j]-Z[i])*f;
        const vx=U[i]+(U[j]-U[i])*f,vy=V[i]+(V[j]-V[i])*f;
        const inv=fraction<1?1/(sqrt(vx*vx+vy*vy)||1):1;
        const tx=vx*inv,ty=vy*inv;
        const front=smooth((z+.18)/.39);
        let coverage=1;
        if(order===3){
          coverage=(.81+.19*abs(x)/435)*(.73+.27*front)*smooth((abs(z)-.049)/.49);
          if(z<0)coverage*=1-.23*smooth(y/110);
        }else if(order){
          // Cut the rim at the near-side crossing and leave a small gutter.
          const upper=smooth((y+tilt*152)/16),lower=smooth((-y-tilt*407-3)/16);
          coverage=order===1?upper+.93*lower:lower*.84;
        }else{
          coverage=(.96+.04*front)*(.11+.89*smooth(abs(z)/.8))*
            (1-.21*smooth((abs(x)-330)/123));
          if(r>185)coverage*=1-.26*front;
          if(r<195)coverage*=.42+.37*front;
        }
        if(coverage<=.001)continue;
        // Pulse is convected with the flow. A slower independent field
        // turns the short flakes and combs them into uneven chains.
        const v=TAU*g.f,phi=TAU*u;
        const pulse=.48*sin(3*v+phase)+.32*sin(7*v+phase*3+T)+.2*cos(v*15+phase);
        const tide=sin(3*phi-2*T+r*.021+.45*cos(phi+T));
        const knot=smooth((tide-.16)*1.22);
        const field=sin(9*phi-2*T+phase+1.7*sin(3*phi+phase));
        const hum=sin(g.phase+T);
        const fray=g.dust*drift*(1.04+.31*field+.22*hum+.33*knot);
        const shear=1-.28*knot;
        let normal=width*shear*((g.thread*(.91+.52*field)+g.splay)*(.88+.44*pulse)+.32*field+.11*hum)+fray;
        let twist=g.twist+.16*field+.21*g.thread*cos(phi*11-T)+.1*hum;
        const along=fray*.39+1.4*hum;
        if(touch[2]){
          const dx=800+frameX+zoom*(x*c-y*s)-touch[0],dy=400-centre-zoom*(x*s+y*c)-touch[1];
          const power=touch[2]*max(0,1-(dx*dx+dy*dy)/15625)**2;
          normal*=1-.81*power;twist*=1-.78*power;
        }
        const lx=x+tx*along+ty*normal,ly=y+ty*along-tx*normal;
        const px=frameX+zoom*(lx*c-ly*s),py=zoom*(lx*s+ly*c)+centre;
        const a=roll+twist,ca=cos(a),sa=sin(a);
        const size=frameScale*(.98+.23*pulse+.06*field+.13*knot)*(1-.29*abs(g.dust));
        if(!order||order===3){
          const d2=lx*lx+ly*ly;
          const occlude=smooth((d2-145*145)/3900);
          coverage*=front+(1-front)*occlude;
          const w=max(0,1-lx*lx/(425*425));
          const gap=abs(ly+tilt*258*w);
          coverage*=1-.86*smooth((9-gap)/8)*w*front;
        }
        // A circulating compression travels through the filament; particles
        // keep their identities as this pressure wave overtakes them.
        const weight=coverage*(.84+.29*pulse+.11*field+.26*knot)*(1-.33*abs(g.dust))*g.alpha;
        if(weight<.03+g.shade*.14)continue;
        if(offset+8>out.length)return offset;
        sites[offset/8]=site;
        out[offset++]=px;out[offset++]=py;
        out[offset++]=g.major*size*(1+.21*knot);out[offset++]=g.minor*size;
        out[offset++]=tx*ca-ty*sa;out[offset++]=ty*ca+tx*sa;
        out[offset++]=clamp(weight);out[offset++]=g.shade;
      }
    }
    return offset;
  };
}



// 松枝、浆果和缎带各自采样一次。色号与颗粒绑定，0 保留给标题和其他场景。
const PINE=1,BERRY=2;
function magneticWreath(budget,sites){
  const {sin,cos,abs,sqrt,PI}=Math,random=sequence(1225);
  const points=new Float32Array(budget*8);
  let end=0;
  const inks=new Uint8Array(budget);
  function dot(x,y,angle,alpha,flex=0,ink=PINE){
    if(end>=points.length)return;
    const j=end,seed=random();
    inks[j/8]=ink;
    points[j]=x+3*(random()-.5);
    points[j+1]=y+3*(random()-.5);
    points[j+2]=4+3.4*seed;
    points[j+3]=2.2+1.8*random();
    points[j+4]=angle+1.1*(random()-.5);
    points[j+5]=flex;
    points[j+6]=alpha*(.75+.25*random());
    points[j+7]=seed;
    end+=8;
  }
  const berries=[];
  for(const degrees of [-130,-44,24,165]){
    const a=degrees*PI/180;
    for(const [dx,dy] of [[-17,10],[17,10],[0,-19]]){
      berries.push([180*cos(a)+dx,180*sin(a)-46+dy]);
    }
  }
  for(let i=0;i<25;i++)for(const side of [-1,1]){
    const base=i*TAU/25,tip=46+random()*11;
    for(let k=0;k<106;k++){
      const u=random(),edge=k<32,v=edge?(k%2?1:-1):2*random()-1;
      const a=base+.43*u,r=177+side*(tip*u-5)+20*v*sin(PI*u)**.55;
      const x=r*cos(a),y=r*sin(a)-46;
      if(abs(x)<135&&y>32+.44*(135-abs(x)))continue;
      if(berries.some(([bx,by])=>(x-bx)**2+(y-by)**2<21**2))continue;
      dot(x,y,a+PI/2-side*.55,edge?.91:.52,u*u);
    }
  }
  for(const [x,y] of berries)for(let i=0;i<98;i++){
    const a=random()*TAU,r=15*sqrt(random());
    if((r*cos(a)+5)**2+(r*sin(a)+5)**2>12)dot(x+r*cos(a),y+r*sin(a),a,.98,0,BERRY);
  }
  // 三组松针交错压在叶片上。
  for(const a of [-PI/2,-.16,-2.97]){
    function twig(x,y,dx,dy,n){
      for(let i=0;i<n;i++){
        const t=random(),r=178+y+t*dy+5*(random()-.5),s=x+t*dx;
        dot(r*cos(a)-s*sin(a),r*sin(a)+s*cos(a)-46,a+Math.atan2(dx,dy),1);
      }
    }
    twig(-63,0,126,0,92);
    for(let k=0;k<5;k++)for(const side of [-1,1])twig(-53+k*21,0,29,side*(34-3*k),29);
  }
  for(const side of [-1,1]){
    for(let k=0;k<490;k++){
      const u=random(),v=k<120?(k%2?1:-1):random()*2-1;
      const x=18+55*u+(14+19*u)*v,y=127+u*(115-14*v-21*(1-abs(v)));
      if(y>129+48*sin((x-19)/112*1.7))dot(side*x,y,side*1.1,k<120?1:.76,4*u*u,BERRY);
    }
    for(let k=0;k<1050;k++){
      const u=random(),edge=k<230,v=edge?(k%2?1:-1):random()*2-1;
      const x=19+u*(107+6*(1-v*v)),y=108-9*sin(PI*u)+v*(18+48*sin(u*1.7));
      if(x<25&&abs(y-108)<28)continue;
      const fold=(v>.58&&u<.91)||(abs(v+.24)<.08&&u<.63);
      dot(side*x,y,side*v*.58,edge||fold?1:.66,u*.6,BERRY);
    }
  }
  for(let k=0;k<185;k++){
    const x=39*(random()-.5),y=48*(random()-.5);
    if(x**4+y**4<24**4)dot(x,108+y,PI/2,.94,0,BERRY);
  }
  function draw(grains,time){
    const phase=shotPhase(time),swing=.085*sin(2*phase)+.025*sin(phase);
    const c=cos(swing),s=sin(swing),yaw=cos(.32*sin(phase));
    for(let j=0;j<end;j+=8){
      const y=points[j+1]+276,seed=points[j+7];
      const breeze=sin(3*phase-.016*y+.009*points[j]);
      const x=points[j]*yaw+3.7*points[j+5]*breeze+.85*sin(phase+TAU*seed);
      const axis=points[j+4]+swing;
      grains[j]=1.18*(c*x-s*y);
      grains[j+1]=1.18*(260-s*x-c*y);
      grains[j+2]=points[j+2];
      grains[j+3]=points[j+3];
      grains[j+4]=cos(axis);
      grains[j+5]=-sin(axis);
      grains[j+6]=points[j+6];
      grains[j+7]=seed;
      sites[j/8]=j/8;
    }
    return end;
  }
  return {draw,inks};
}

// Pressure, grain size and deposition are independent. Each speck keeps its
// random coordinates in its parent stroke as the underlying model moves.
function powderRenderer(canvas,iron,paint=grainPainter(canvas),budget=80000){
  const {sin,cos,sqrt,abs,max,min,ceil,hypot}=Math;
  const grains=new Float32Array(budget*8);
  // 标识取自剔除前的笔画采样点，显隐变化不会让后面的颗粒错位。
  const sites=new Uint32Array(budget);
  const limited=iron&&budget<=10000;
  const seeds=Float32Array.from({length:65536},sequence(iron?98471:2913));
  const counts=films.map(()=>[]);
  // Optical framing on the fixed 1600 × 800 plate. Match the open wings
  // by silhouette and negative space, keeping one framing per entire shot.
  const tubeFit=[
    [.83,    0,   0], // top
    [.745, -12,   0], // bench and feather
    [.72,   -8,   6], // capsules
    [.73,  -26,  -5], // stairs, before the close-up
    [.72,    0,   0], // winged ball, fixed reference
    [.94,    0, -12], // disk
    [.84,  -12, -21], // balloons and house
    [.825,   0,  -5]  // circlet
  ];
  let offset,index,id,t,flow,contact,fit,disk,panX,panY,roll,rc,rs;
  const film={line,iron,ironPrint:iron};
  function line(points,width=1,strength=1,closed=false){
    const key=index++;
    const bench=iron&&film.bench;
    const wall=iron&&film.house;
    const zoom=iron&&id===2?film.pillZoom:1;
    const opacity=iron&&id===2?film.pillOpacity:1;
    if(points.length<2||!width||!strength)return;
    // Bank after projection so every engraving and hinge stays registered.
    // Work in screen space here so the pointer follows the same rotation.
    if(roll)points=points.map(p=>{
      const q=p.slice();
      q[0]=rc*p[0]-rs*p[1];q[1]=rs*p[0]+rc*p[1];
      return q;
    });
    if(closed)points=points.concat([points[0]]);
    const length=[0];
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      length.push(length[i-1]+hypot(a[0]-b[0],a[1]-b[1]));
    }
    const total=length[length.length-1];
    if(total<.05)return;
    const code=(key*15331+id*3719+123)&65535;
    const phase=seeds[code]*TAU;
    const n=counts[id][key]??=max(3,ceil(total/(2.35*zoom)));
    const copies=ceil((iron?9.2:6.9)*Math.pow(width,.72)*strength+.1);
    // Allocate samples over the full path, including hidden sides of moving
    // wings. Each site keeps its identity as the grain pressure fluctuates.
    const rate=!limited?1:id===1?.265:id===4?.568:id===7?.935:1;
    const lengthGain=rate===1?1:rate**-.35;
    const widthGain=rate===1?1:rate**-.225;
    const step=total/(n*zoom);
    let j=1;
    for(let i=0;i<n;i++){
      const u=(i+.5)/n;
      const d=u*total;
      while(j<length.length-1&&length[j]<=d)j++;
      const a=points[j-1],b=points[j],span=max(.0001,length[j]-length[j-1]);
      const tx=(b[0]-a[0])/span,ty=(b[1]-a[1])/span;
      const f=(d-length[j-1])/span;
      const x=a[0]+tx*(d-length[j-1]),y=a[1]+ty*(d-length[j-1]);
      const local=(a[3]??1)*(1-f)+(b[3]??1)*f;
      const r=width*local;
      if(r<=.002)continue;
      // Low-frequency pressure swells, with finer dry patches in the ink.
      const at=u*n*2.35,shift=at*(id===5?.036:.029)+phase-t*(id===5?1.32:.43);
      const swell=sin(shift)*.51+sin(at*.058+phase*3.4+t*.24)*.32+cos(at*.109+phase)*.17;
      const rough=sin(at*.271+phase*2+t*.58)*.62+cos(at*.407-phase)*.38;
      const pressure=max(.14,.83+(id===7?.39:.64)*swell+(iron?.09:.29)*rough);
      const spread=(bench?7.55:iron?8.9:7.6)*r*pressure;
      const size=max(.13,min(1.45,.24+.76*sqrt(r)*(.94+(bench?.21:.49)*swell+.14*rough)));
      const drift=(iron?2.7:1.65)*r*sin(shift*.74+phase)+r*rough*.65;
      const along=iron?sin(shift*1.2+phase)*2.5:sin(at*.073+t)*1.4;
      const wave=sin(at*.049+phase-flow+1.5*sin(at*.014+phase));
      const density=min(1.12,max(.14,step/2.35))*min(1,sqrt(local))*(.84+.25*swell+.06*rough);
      const influence=contact[2]&&max(0,1-((fit*x+panX+800-contact[0])**2+(400-fit*y-panY-contact[1])**2)/15625)**2*contact[2];
      for(let k=0;k<copies;k++){
        // Thin the original iron print by identity, independent of time,
        // density and position. Surviving flakes keep their trajectories.
        if(rate<1){
          const rank=(seeds[code]+.61803398875*(i*copies+k))%1;
          if(rank>=.75*rate)continue;
        }else if(iron&&seeds[(code+1987*i+8423*k+193)&65535]>=.75)continue;
        let seed=(code+i*997+k*6329)&65535;
        const rnd=()=>seeds[++seed&65535];
        const coverage=min(1,(density-rnd())*8+.5);
        if(coverage<=.005)continue;
        const a0=rnd(),a1=rnd(),a2=rnd(),a3=rnd(),a4=rnd(),a5=rnd(),a6=rnd();
        const dust=!wall&&a2<.074;
        const v=sin(t*(.65+a0)+a4*TAU+phase);
        let q=along+(a1-.5)*5.1+v*.87;
        let normal,angle,major,minor;
        if(iron){
          // Magnetic chains follow a few curved filaments that gather into
          // knots. Their tips pivot as the local field passes through.
          const band=a0<.16?-1:a0<.34?1:a0<.56?-.46:a0<.78?.46:0;
          const field=1.03+(id===7?.35:.54)*wave;
          normal=spread*(band*field+(a1+a3+a5-1.5)*.56+v*.079);
          angle=.18*wave+.28*band*cos(at*.056+phase-flow)+.79*(a5-.5)+.16*v;
          major=(1.9+3.41*a6)*(.46+.54*size);
          minor=(.98+1.42*a4)*(.52+.48*size);
        }else{
          normal=(a0+a3+a4-1.5+v*.08)*spread*1.72;
          angle=a5*TAU+v*.27;
          major=(1.81+2.94*a6)*size;
          minor=major*(.55+.46*a1);
        }
        normal+=drift*(bench?.86:1);
        if(dust){
          normal+=(a0-.5)*(18+spread*4)*(1+.37*v)*(bench?.72:1);
          angle+=a2*28;major*=.67;minor*=.71;
        }
        if(bench){
          // Keep the grain alive without allowing neighbouring rails to merge.
          normal=6*r*Math.tanh(normal/(7.7*r));
          q=max(-d,min(total-d,q));minor*=.93;
        }
        if(influence){
          if(iron){normal*=1-influence*.87;angle*=1-influence*.8;q+=influence*13*wave;}
          else {normal+=(a0-.5)*influence*83;q+=(a5-.5)*influence*57;}
        }
        const alpha=(.75+.25*a3)*coverage*(dust?.82:1)*opacity;
        if(wall){
          // Keep the flake footprint close to the timber, including at
          // segment ends and under the moving pointer.
          const limit=6.4*r;
          normal=limit*Math.tanh(normal/(limit*1.63));
          q=max(-f*span,min((1-f)*span,q));
          major*=.86;minor*=.82;angle*=.64;
        }else if(zoom!==1){
          normal*=zoom;major*=zoom;minor*=zoom;q*=zoom;
        }
        const c=cos(angle),sn=sin(angle);
        if(offset>=grains.length)return;
        sites[offset/8]=(key<<20)+(i<<8)+k;
        grains[offset++]=fit*(x+tx*q-ty*normal)+panX;grains[offset++]=fit*(y+ty*q+tx*normal)+panY;
        grains[offset++]=fit*major*lengthGain;grains[offset++]=fit*minor*widthGain;
        grains[offset++]=tx*c-ty*sn;grains[offset++]=ty*c+tx*sn;
        grains[offset++]=alpha;grains[offset++]=a4;
      }
    }
  }
  let wreath;
  return (scene,time,drag,touch)=>{
    if(scene===WREATH){
      wreath??=magneticWreath(budget,sites);
      paint(grains,wreath.draw(grains,time),sites,wreath.inks);
      return;
    }
    id=scene;film.time=time;contact=touch;
    // 颗粒起伏来回摆动，沿轮廓的波纹每轮前进两周，保持首尾纹理连续。
    const phase=shotPhase(time);
    const periodic=iron&&scene!==TRUMAN;
    t=periodic?1.45*sin(phase):time;
    flow=periodic?2*phase-.45*sin(phase):time*(iron?1.39:.72);
    if(iron){[fit,panX,panY]=tubeFit[id];}
    else {fit=1;panX=panY=0;}
    roll=!iron?0:
      id===2?.155+.087*sin(phase):
      id===4?.043+.154*sin(phase+.53):
      id===7?-.128+.106*sin(phase-.32):0;
    if(roll){rc=cos(roll);rs=sin(roll);}
    if(iron&&id===3){
      const close=1/(1+1.5*(drag[0]**2+drag[1]**2));
      panX-=104*close*fit;panY-=89*close*fit;
      fit*=1+.40*close;
    }
    offset=0;index=0;
    if(iron&&id===5){
      disk??=magneticOrbit(budget,sites);
      offset=disk(grains,time,drag,touch,fit,panX,panY);
    }else paperArt(film,id,drag);
    paint(grains,offset,sites);
  };
}

// 只在主题变化时将设计系统色值解析成 sRGB，WebGL 和 Canvas 共用一份色板。
function reelPalette(canvas){
  const style=getComputedStyle(canvas);
  const probe=canvas.ownerDocument.createElement('canvas');
  probe.width=probe.height=1;
  const ctx=probe.getContext('2d');
  const colors=[style.color,style.getPropertyValue('--color-success'),style.getPropertyValue('--color-error')];
  return colors.map(color=>{
    ctx.fillStyle=color.trim()||style.color;
    ctx.fillRect(0,0,1,1);
    return Array.from(ctx.getImageData(0,0,1,1).data.slice(0,3));
  });
}

function grainPainter(canvas){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false});
  if(!gl)return grainSoftware(canvas);
  function program(vert,frag){
    const prog=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vert],[gl.FRAGMENT_SHADER,frag]]){
      const shader=gl.createShader(type);
      gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(prog,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(prog);
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
    return prog;
  }
  const grain=program(`
    layout(location=0) in vec4 site;
    layout(location=1) in vec4 attr;
    layout(location=2) in float tint;
    uniform vec3 palette[3];
    out vec3 pigment;
    uniform float ratio;
    uniform float plateHeight;
    out vec4 ink;
    out vec3 scale;
    void main(){
      gl_Position=vec4(site.x/800.,1.-2.*(400.-site.y)/plateHeight,0.,1.);
      float extent=ceil(1.46*site.z*ratio+2.);
      gl_PointSize=extent;
      scale=vec3(extent/(site.zw*ratio),site.w*ratio);
      ink=attr;
      pigment=palette[int(tint)];
    }`,`
    in vec4 ink;
    in vec3 scale;
    in vec3 pigment;
    out vec4 color;
    void main(){
      vec2 q=(gl_PointCoord-vec2(.5))*vec2(2.,-2.);
      vec2 p=vec2(dot(q,ink.xy),dot(q,vec2(-ink.y,ink.x)))*scale.xy;
      // A chipped, slightly asymmetric flake with a broken edge.
      p.y+=.13*p.x*p.x-.072;
      float r=max(max(abs(p.y),abs(p.x)*.96),abs(p.y*(.66+.24*ink.w))+abs(p.x)*.71);
      r+=.11*sin(p.x*6.+ink.w*14.)*sin(5.*p.y);
      float aa=.85/max(1.,scale.z);
      float a=1.-smoothstep(.98-aa,.98+aa,r);
      color=vec4(pigment,a*ink.z);
    }`);
  const ratio=gl.getUniformLocation(grain,'ratio');
  const plateHeight=gl.getUniformLocation(grain,'plateHeight');
  const palette=gl.getUniformLocation(grain,'palette[0]');
  const tintBuffer=gl.createBuffer();
  const buffer=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16);
  }
  // 透明画布使用预乘颜色，透明度单独累积，保留细小磁粉的边缘。
  gl.clearColor(0,0,0,0);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  gl.bindBuffer(gl.ARRAY_BUFFER,tintBuffer);
  gl.vertexAttribPointer(2,1,gl.UNSIGNED_BYTE,false,0,0);
  const draw=(data,end,inks)=>{
    if(inks){
      gl.bindBuffer(gl.ARRAY_BUFFER,tintBuffer);
      gl.bufferData(gl.ARRAY_BUFFER,inks,gl.STREAM_DRAW,0,end/8);
      gl.enableVertexAttribArray(2);
    }else gl.disableVertexAttribArray(2);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW,0,end);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(grain);
    gl.uniform1f(ratio,canvas.width/W);
    gl.uniform1f(plateHeight,canvas.height*W/canvas.width);
    gl.drawArrays(gl.POINTS,0,end/8);
  };
  draw.setPalette=colors=>{
    gl.useProgram(grain);
    gl.uniform3fv(palette,colors.flat().map(channel=>channel/255));
  };
  draw.dispose=()=>{
    gl.useProgram(null);
    gl.deleteBuffer(buffer);
    gl.deleteBuffer(tintBuffer);
    gl.deleteProgram(grain);
  };
  return draw;
}

// Offline and software-only browsers use the same positions and grain axes.
function grainSoftware(canvas){
  const ctx=canvas.getContext('2d',{alpha:true});
  let palette;
  const draw=(d,end,inks)=>{
    const scale=canvas.width/W;
    ctx.resetTransform();
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(scale,0,0,-scale,canvas.width/2,H*scale/2);
    // 按色号和透明度分组绘制，完全消散的颗粒跳过。
    for(let tint=0;tint<(inks?palette.length:1);tint++)for(let group=0;group<4;group++){
      ctx.fillStyle=palette[tint];
      ctx.globalAlpha=(group+.85)*.25;
      ctx.beginPath();
      for(let i=0;i<end;i+=8){
        if((inks&&inks[i/8]!==tint)||d[i+6]<.04||(d[i+6]*3.999|0)!==group)continue;
        const x=d[i],y=d[i+1],a=d[i+2]*.5,b=d[i+3]*.46;
        const u=d[i+4]*a,v=d[i+5]*a,h=-d[i+5]*b,k=d[i+4]*b;
        ctx.moveTo(x+u,y+v);ctx.lineTo(x+.51*u+h,y+.51*v+k);
        ctx.lineTo(x-u+.64*h,y-v+.64*k);ctx.lineTo(x-u-.66*h,y-v-.66*k);
        ctx.lineTo(x+.58*u-h,y+.58*v-k);ctx.closePath();
      }
      ctx.fill();
    }
    ctx.globalAlpha=1;
  };
  draw.setPalette=colors=>{palette=colors.map(rgb=>'rgb('+rgb.join(',')+')');};
  return draw;
}



// Use elapsed time, independent of the display refresh rate. Allow 0.1 ms
// of timestamp rounding near the next frame on 60/120 Hz displays.
const REEL_FPS=30;
function reelFrameTime(seconds){
  return Math.floor(seconds*REEL_FPS+.003)/REEL_FPS;
}

// 仅在字形或布局改变时采样。按笔画覆盖率分配固定种子的磁粉，保留细笔画和字腔。
const headingLimit=3200;
function sampleHeading(heading,rect){
  const box=heading.getBoundingClientRect(),style=getComputedStyle(heading);
  const mask=heading.ownerDocument.createElement('canvas'),scale=4;
  mask.width=Math.ceil(box.width*scale);
  mask.height=Math.ceil(box.height*scale);
  const ctx=mask.getContext('2d');
  if(!ctx||!mask.width||!mask.height)return new Float32Array();
  ctx.scale(scale,scale);
  ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
  const text=heading.textContent,metrics=ctx.measureText(text);
  const x=(box.width-metrics.actualBoundingBoxRight+metrics.actualBoundingBoxLeft)/2;
  const y=(box.height+metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2;
  ctx.fillText(text,x,y);
  const pixels=ctx.getImageData(0,0,mask.width,mask.height).data;
  let coverage=0;
  for(let i=3;i<pixels.length;i+=4)coverage+=pixels[i];
  if(!coverage)return new Float32Array();
  const area=coverage/(255*scale*scale),count=Math.min(headingLimit,Math.ceil(area*5.6));
  const grains=new Float32Array(count*8),random=sequence(815);
  const unit=W/rect.width,step=coverage/count,weight=1.15*Math.sqrt(area/count);
  let offset=0,sum=0;
  for(let i=0;i<count;i++){
    const target=(i+.2+.6*random())*step;
    while(sum+pixels[offset*4+3]<=target)sum+=pixels[(offset++)*4+3];
    const j=i*8,angle=random()*TAU,loose=random()<.02;
    const drift=loose?1.2:.18;
    grains[j]=unit*((offset%mask.width+.5)/scale-box.width/2+(random()-.5)*drift);
    grains[j+1]=H/2-unit*(box.top-rect.top+(Math.floor(offset/mask.width)+.5)/scale+(random()-.5)*drift);
    grains[j+2]=unit*weight*(1.35+random()*.94);
    grains[j+3]=unit*weight*(.82+random()*.58);
    grains[j+4]=Math.cos(angle);
    grains[j+5]=Math.sin(angle);
    grains[j+6]=loose?.44:.74+.26*random();
    grains[j+7]=random();
  }
  return grains;
}

function ironReel(paint,loop,hasHeading,wreath){
  const scenes=[TRUMAN,1,0,4,5,7],bodyBudget=9600;
  if(wreath)scenes.unshift(WREATH);
  const budget=bodyBudget+(hasHeading?headingLimit:0);
  const cycle=SHOT_SECONDS*REEL_FPS;
  const trumanFrames=Math.round((TRUMAN_LEAD+TRUMAN_ACTION+TRUMAN_OUTRO)*REEL_FPS);
  const fallFrames=Math.round(1.4*REEL_FPS);
  const restFrames=Math.round(.5*REEL_FPS);
  const riseFrames=Math.round(2.2*REEL_FPS);
  const change=fallFrames+restFrames+riseFrames;
  // 《楚门的世界》播完保留最后一帧一秒，其他场景各播一个完整的八秒周期。
  const holds=scenes.map(scene=>scene===TRUMAN?trumanFrames+REEL_FPS:cycle);
  const sceneTime=(scene,tick)=>(scene===TRUMAN?Math.min(tick,trumanFrames-1):tick%cycle)/REEL_FPS;
  const total=holds.reduce((sum,hold)=>sum+hold+change,0)-(loop?0:change);
  const duration=total/REEL_FPS;
  const quiet=[0,0,0],ready=new Set();
  let end,letters=new Float32Array();
  const samples=new Float32Array(budget*8),sites=new Int32Array(budget);
  // 字粒与头图共用绘制、鼠标力场、排序和转场时钟，负编号与各幕笔画分开。
  const poseInks=new Uint8Array(budget),sampleInks=new Uint8Array(budget);
  let colored=false;
  const render=powderRenderer(null,true,(data,stop,ids,inks)=>{
    colored=!!inks;
    if(inks)sampleInks.set(inks);
    samples.set(data.subarray(0,stop));
    sites.set(ids.subarray(0,stop/8));
    samples.set(letters,stop);
    end=stop+letters.length;
    for(let k=stop/8;k<end/8;k++)sites[k]=-1-(k-stop/8);
  },bodyBudget);
  function pose(scene,t){
    // 首次投影决定笔画采样数，直接跳到转场时也从首帧建立轮廓。
    if(!ready.has(scene)){
      render(scene,0,quiet,quiet);
      ready.add(scene);
      if(t===0)return;
    }
    render(scene,t,quiet,quiet);
  }

  // 头图保持原坐标，额外的画布高度用于标题和通向输入框的落程。
  const unit=W/(174*1.5);
  let floorY=-50*unit;
  function layout(grains,bottom){
    letters=grains;
    floorY=bottom;
    prepared=-1;
  }
  const poseData=new Float32Array(budget*8);
  const frame=new Float32Array(poseData.length);
  // 保存的是每粒 8 个浮点数的起始偏移，9600 颗会超出 16 位。
  const order=new Uint32Array(budget);
  const targets=new Int32Array(budget);
  const axes=new Float32Array(budget);
  const ground=new Float32Array(budget*6);
  const random=sequence(3517);
  for(let k=0;k<budget;k++){
    const u=(k+.5)/budget,j=k*6;
    const depth=1.9+.6*Math.sin(31*u)+.45*Math.sin(79*u);
    ground[j]=unit*(.45+random()**2*depth);
    // 同一小股气流里的颗粒先后脱离。细粉悬得久，粗粒先沉底、后升起。
    const fallWave=.5+.5*Math.sin(33*u+1.3*Math.sin(57*u));
    const riseWave=.5+.5*Math.sin(43*u+1.1*Math.sin(69*u));
    const mass=random(),travel=.72-.32*mass;
    ground[j+1]=(1-travel)*(.57*fallWave+.43*random());
    // 风从左往右掠过，轻颗粒先离地。上升使用倒计时，延迟从末端计算。
    const pickup=Math.max(0,.30*u+.27*riseWave+.38*mass+.19*random()-.14);
    ground[j+2]=(1-travel)*(1-pickup);
    ground[j+3]=mass;
    ground[j+4]=travel;
    ground[j+5]=random()*TAU;
  }
  // 上升后半程跟随下一幕运动。时间从静止平滑加速，到切点恰好以正常速度经过第 0 帧。
  const blendFrames=Math.round(1.2*REEL_FPS);
  function incomingTime(scene,remaining){
    const u=Math.min(1,remaining/blendFrames);
    const lead=blendFrames*u*(1-.5*u)/REEL_FPS;
    return scene===TRUMAN?-lead:SHOT_SECONDS-lead;
  }
  const slots=new Map();
  let prepared=-1;
  function prepare(id,entering){
    const scene=scenes[entering?(id+1)%scenes.length:id];
    pose(scene,entering?incomingTime(scene,riseFrames):sceneTime(scene,holds[id]));
    slots.clear();
    const count=end/8;
    for(let k=0;k<count;k++)order[k]=k*8;
    order.subarray(0,count).sort((a,b)=>samples[a]-samples[b]);
    // 各幕粒子数不同，均匀补入透明粒子，保证底边的磁粉在换幕时完全重合。
    for(let k=0;k<budget;k++){
      const rank=Math.floor(k*count/budget);
      const src=order[rank],i=k*8;
      for(let j=0;j<8;j++)poseData[i+j]=samples[src+j];
      if(colored)poseInks[k]=sampleInks[src/8];
      axes[k]=Math.atan2(poseData[i+5],poseData[i+4]);
      if(rank===Math.floor((k-1)*count/budget))poseData[i+6]=0;
      else if(entering)slots.set(sites[src/8],k);
    }
    prepared=id*2+Number(entering);
  }

  // 只在起飞时排序。已匹配的颗粒沿用原来的落点和延迟，新露出的颗粒使用空位。
  function followPose(scene,remaining){
    pose(scene,incomingTime(scene,remaining));
    targets.fill(-1);
    let extra=0;
    for(let src=0;src<end;src+=8){
      const k=slots.get(sites[src/8]);
      if(k===undefined)order[extra++]=src;
      else targets[k]=src;
    }
    for(let k=0,n=0;n<extra&&k<budget;k++){
      if(targets[k]===-1)targets[k]=order[n++];
    }
  }

  function fallAndRise(id,elapsed){
    const entering=elapsed>=change-riseFrames;
    if(prepared!==id*2+Number(entering))prepare(id,entering);
    const remaining=change-elapsed;
    const moving=entering&&remaining<blendFrames;
    if(moving)followPose(scenes[(id+1)%scenes.length],remaining);
    const t=entering?remaining/riseFrames:Math.min(1,elapsed/fallFrames);
    for(let k=0,i=0;k<budget;k++,i+=8){
      const active=moving&&targets[k]!==-1;
      const data=active?samples:poseData,src=active?targets[k]:i;
      const alpha=moving&&!active?0:data[src+6];
      const u=(k+.5)/budget,j=k*6,mass=ground[j+3],phase=ground[j+5];
      const lag=ground[j+(entering?2:1)];
      const q=Math.max(0,Math.min(1,(t-lag)/ground[j+4]));
      const p=q*q*(3-2*q),rest=1-p;
      const air=4*p*rest;
      const flow=entering?TAU*t+15*u:TAU*t+17*u;
      // 上升先贴地滑动，再随气流打旋抬升。靠近目标时风力衰减，逐渐跟随主体运动。
      const gust=entering?Math.sin(flow):0;
      const settle=entering?p+air*(.09*q+.05*gust):q*q*(2-q);
      const wind=entering?12*q+10*gust:7*Math.sin(flow);
      const drift=unit*air*(1.15-.85*mass)*(wind+4*Math.sin(phase+7*q));
      frame[i]=data[src]*rest+(u-.5)*150*unit*p+drift;
      frame[i+1]=data[src+1]+(floorY+ground[j]-data[src+1])*settle;
      // 细粉随气流翻转，飞散时轻薄，落定后恢复密度。
      const loft=air*(1-mass),size=1+.32*air*(mass-.5);
      const axis=active?Math.atan2(data[src+5],data[src+4]):axes[k];
      const angle=axis*rest+loft*Math.sin(phase+flow);
      const opacity=(.12+.2*mass)*Math.min(1,12*u,12*(1-u));
      frame[i+2]=(data[src+2]*rest+3.2*p)*size;
      frame[i+3]=(data[src+3]*rest+2.4*p)*size;
      frame[i+4]=Math.cos(angle);
      frame[i+5]=Math.sin(angle);
      frame[i+6]=(alpha*rest+opacity*p)*(1-.38*loft);
      frame[i+7]=data[src+7]*rest+mass*p;
    }
    paint(frame,frame.length,1-t*t,colored?poseInks:null);
  }
  function draw(time){
    const tick=Math.min(Math.round(time*REEL_FPS),total);
    let id=0,local=loop?tick%total:tick;
    while(local>=holds[id]+change){
      local-=holds[id]+change;
      id++;
    }
    if(local<holds[id]||(!loop&&tick===total)){
      pose(scenes[id],sceneTime(scenes[id],local));
      paint(samples,end,1,colored?sampleInks:null);
      return;
    }
    fallAndRise(id,local-holds[id]);
  }
  return {duration,draw,layout};
}

// Public adapter. A dedicated canvas is the only DOM surface this owns.
// The host controls layout. No document-level input, timers while hidden or CSS.
function mountMagneticReel(canvas,{autoplay=true,loop=false,wreath=false,onEnd,heading}={}){
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let wanted=autoplay&&!motion.matches;
  let visible=typeof IntersectionObserver==='undefined',lost=false,destroyed=false;
  let frame=0,origin=null,time=0,dirty=true,resize=true;
  let painter=null,palette,colorDirty=true,lastTint=-1;
  // 仅改变本帧局部的粒子位置和透明度，不改动场景或转场的采样数据。
  const pointer={x:0,y:0,weight:0,active:false};
  function follow(event){
    if(event.pointerType!=='mouse'||motion.matches)return;
    const rect=canvas.getBoundingClientRect();
    pointer.x=((event.clientX-rect.left)/rect.width-.5)*W;
    pointer.y=H/2-(event.clientY-rect.top)*W/rect.width;
    pointer.active=true;
  }
  function release(){pointer.active=false;}
  const reel=ironReel((data,end,hover,inks)=>{
    const strength=pointer.weight*hover;
    if(strength>0){
      // 悬停只松开光标附近约 15px 的磁粉，散开范围控制在两倍半径内。
      const radius=92;
      for(let i=0;i<end;i+=8){
        const dx=data[i]-pointer.x,dy=data[i+1]-pointer.y;
        const falloff=1-(dx*dx+dy*dy)/(radius*radius);
        if(falloff<=0)continue;
        // 沿用每颗磁粉的固定随机值，散开时略向右飘，避免逐帧随机造成闪烁。
        const seed=data[i+7],angle=seed*TAU;
        const amount=strength*falloff*falloff*(3-2*falloff);
        const distance=amount*radius*(.38+1.04*((seed*37)%1));
        data[i]+=amount*(dx*.32+radius*.12)+distance*Math.cos(angle);
        data[i+1]+=amount*dy*.32+distance*.8*Math.sin(angle);
        data[i+6]*=1-amount*(.38+.32*((seed*17)%1));
      }
    }
    // 落到输入框边缘时褪回文字色，下一幕接起同一层尘埃。
    const tint=inks?hover:1;
    if(tint!==lastTint){
      painter.setPalette(tint===1?palette:palette.map(rgb=>rgb.map((v,i)=>palette[0][i]*(1-tint)+v*tint)));
      lastTint=tint;
    }
    painter(data,end,inks);
  },loop,Boolean(heading),wreath);
  const {duration}=reel;
  const inView=()=>visible&&!document.hidden&&!lost&&!destroyed;
  function cancel(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;origin=null;
  }
  function schedule(){
    if(!inView())return;
    if(!frame&&(dirty||resize||wanted))frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;
    if(!inView())return;
    if(resize){
      const rect=canvas.getBoundingClientRect();
      if(!rect.width||!rect.height){origin=null;return;}
      const w=Math.round(Math.min(1920,Math.max(1280,
        rect.width*Math.min(window.devicePixelRatio||1,2)))/2)*2;
      const h=heading?Math.round(w*rect.height/rect.width):w/2;
      if(canvas.width!==w||canvas.height!==h){
        canvas.width=w;canvas.height=h;
      }
      if(heading){
        const grains=sampleHeading(heading,rect);
        reel.layout(grains,H/2-rect.height*W/rect.width);
        heading.style.opacity=grains.length?'0':'';
      }
      dirty=true;
      resize=false;
    }
    if(!painter||colorDirty){
      painter??=grainPainter(canvas);
      palette=reelPalette(canvas);
      lastTint=-1;
      colorDirty=false;
    }
    let ended=false;
    if(wanted){
      origin??=now-time*1000;
      let next=reelFrameTime((now-origin)/1000);
      if(next>=duration){
        if(loop){
          origin+=Math.floor(next/duration)*duration*1000;
          next%=duration;
        }else{
          next=duration;wanted=false;ended=true;origin=null;
        }
      }
      if(next!==time){time=next;dirty=true;}
    }
    if(dirty){
      const target=pointer.active?1:0;
      pointer.weight+=(target-pointer.weight)*(target ? .26 : .21);
      if(Math.abs(pointer.weight-target)<.005)pointer.weight=target;
      reel.draw(time);
      dirty=false;
    }
    schedule();
    if(ended)onEnd?.();
  }
  function visibility(){
    if(!inView()){release();pointer.weight=0;cancel();return;}
    resize=true;schedule();
  }
  function redraw(){resize=true;schedule();}
  function contextLost(event){
    event.preventDefault();lost=true;cancel();painter=null;
  }
  function contextRestored(){lost=false;dirty=true;visibility();}
  function onMotion(event){if(event.matches){release();pointer.weight=0;dirty=true;pause();}}
  function play(){
    if(destroyed||wanted)return;
    if(time>=duration){time=0;dirty=true;}
    wanted=true;origin=null;schedule();
  }
  function pause(){wanted=false;cancel();schedule();}
  function seek(seconds){
    if(destroyed||!Number.isFinite(seconds))return;
    cancel();
    time=Math.max(0,Math.min(duration,reelFrameTime(seconds)));
    if(time===duration)wanted=false;
    dirty=true;schedule();
  }
  // 只在主题切换时重新取色，保留当前播放进度，也更新减少动态效果时的静帧。
  const theme=new MutationObserver(()=>{colorDirty=true;dirty=true;schedule();});
  theme.observe(canvas.ownerDocument.documentElement,{attributes:true,attributeFilter:['data-theme']});
  const size=new ResizeObserver(redraw);
  const typography=new MutationObserver(redraw);
  if(heading){
    size.observe(heading);
    typography.observe(heading,{childList:true,subtree:true,characterData:true});
    typography.observe(heading.ownerDocument.documentElement,{attributes:true,attributeFilter:['data-font-style','data-font-size']});
    heading.ownerDocument.fonts.addEventListener('loadingdone',redraw);
  }
  const view=typeof IntersectionObserver==='undefined'?null:new IntersectionObserver(entries=>{
    visible=entries[entries.length-1].isIntersecting;
    visibility();
  });
  canvas.addEventListener('pointermove',follow);
  canvas.addEventListener('pointerleave',release);
  canvas.addEventListener('pointercancel',release);
  canvas.addEventListener('webglcontextlost',contextLost);
  canvas.addEventListener('webglcontextrestored',contextRestored);
  motion.addEventListener('change',onMotion);
  document.addEventListener('visibilitychange',visibility);
  size.observe(canvas);view?.observe(canvas);
  schedule();
  function destroy(){
    if(destroyed)return;
    destroyed=true;cancel();
    theme.disconnect();size.disconnect();view?.disconnect();typography.disconnect();
    if(heading){
      heading.style.opacity='';
      heading.ownerDocument.fonts.removeEventListener('loadingdone',redraw);
    }
    canvas.removeEventListener('pointermove',follow);
    canvas.removeEventListener('pointerleave',release);
    canvas.removeEventListener('pointercancel',release);
    canvas.removeEventListener('webglcontextlost',contextLost);
    canvas.removeEventListener('webglcontextrestored',contextRestored);
    motion.removeEventListener('change',onMotion);
    document.removeEventListener('visibilitychange',visibility);
    painter?.dispose?.();painter=null;
  }
  return {play,pause,seek,destroy,duration,fps:REEL_FPS,get currentTime(){return time;}};
}

export { mountMagneticReel };
