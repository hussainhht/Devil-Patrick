// Drive the existing virtual controls, including full traversal, without editing
// HP, enemy state, experience, positions or mission progress.
export function playSegment() {
  const api = window.__GAME__, g = api.game, d = g.director;
  const start = d.phase, wave = d.wave;
  const p = g.player;
  const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
  function route() {
    const seen = new Set(), queue = [{x:Math.round(p.pos.x),z:Math.round(p.pos.z),path:[]}];
    for (let i = 0; i < queue.length; i++) {
      const a = queue[i];
      if (distance(a,d.target)<1.7) return a.path;
      for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]) {
        const x=a.x+dx,z=a.z+dz,key=x*1000+z;
        if (seen.has(key)) continue;
        seen.add(key);
        if (Math.hypot(x,z)>105 || g.world.colliders.blocked(x,z,1.1)) continue;
        queue.push({x,z,path:[...a.path,{x,z}]});
      }
    }
    throw new Error('No walkable route to '+d.target.name);
  }
  let path = start === 'route' ? route() : [];
  let reachedPhase2 = d.enraged;
  for (let i=0;i<2400 && !p.dead && d.phase===start;i++) {
    let target = d.target;
    if (start === 'route') {
      while (path.length && distance(path[0],p.pos)<1.15) path.shift();
      target = path[0] || d.target;
      if (i && i%120===0) path = route();
    } else if (d.enemies.length) {
      const open = d.enemies.filter(n=>!n.shielded); // the guards arrive one frame after the shield
      target = (open.length?open:d.enemies).reduce((a,b)=>distance(a.pos,p.pos)<distance(b.pos,p.pos)?a:b).pos;
    }
    const input = {forward:0,right:0,run:false};
    if (target) {
      const len=distance(target,p.pos)||.01;
      const x=(target.x-p.pos.x)/len,z=(target.z-p.pos.z)/len;
      const {forward:f,right:r}=g.camCtl;
      if (start==='route' || len>1.45) {
        input.run = true;
        input.forward = f.x*x+f.z*z;
        input.right = r.x*x+r.z*z;
      }
      if (start!=='route') {
        if (g.rules.devilReady) input.devil = true;
        else if (!p.action && !p.slamQueued && p.grounded && len<4) {
          if (p.spinCD<=0 && len<3) input.spin=true;
          else if (len>2 || d.enemies.length>1) input.slam=true;
          else input.attack=true;
        }
      }
    }
    api.setInput(input);
    for(let j=0;j<4;j++) g.update(1/60);
    if (start==='boss' && d.enraged && !reachedPhase2) { reachedPhase2=true; break; }
  }
  api.setInput(null);
  g.render();
  return {start,wave,phase:d.phase,cleared:d.cleared,hp:Math.round(p.hp),xp:g.profile.xp,
    dead:p.dead,state:g.state,second:!!d.enraged,remaining:d.enemies.map(n=>[n.type,n.hp]),time:Math.ceil(g.rules.time)};
}
