// Decorative GPU lead only. Explicit routing in the twin uses wiring() instead.
// Keep available mounting space clear even before the user populates a socket.
export function lowerClearance(geo, assembly) {
  const row = geo.fans.filter(a=>a.panel==='bottom');
  if (!row.length) return;
  const top = Math.max(...row.map(a=>a.p[1]+(a.size[1]+a.extra*a.normal[1])/2));
  const gpuBottom = geo.gpu.p[1]-geo.gpu.size[1]/2;
  // LIAN LI specifies a route above the card on Vision-M with lower fans.
  if (assembly==='vm' || assembly==='vmd') {
    const gpuTop = geo.gpu.p[1]+geo.gpu.size[1]/2;
    return {top, above:true, y:gpuTop+10, room:gpuTop+18<=geo.H};
  }
  // Do not imply that a real plug fits when even the illustrative bend won't fit.
  return { top, gpuBottom, y:(top+gpuBottom)/2, room:gpuBottom-top>=18 };
}

export function leadPath(geo, clearance, u, y, z, out) {
  const h = clearance.y;
  if (clearance.above) {
    return [[u,y,z],[u,y+1,out],[u+4,h-4,out],[u+11,h,z+4],
      [u+17,h,z-8],[u+21,h,(geo.tray+z)/2],[u+21,h,geo.tray+4]];
  }
  const drop = Math.min(23,(y-h)*.45);
  return [[u,y,z],[u,y+1,out],[u+6,y-drop,out],
    [u+14,h+4,out-3],[u+19,h,z-8],
    [u+21,h,(geo.tray+z)/2],[u+21,h,geo.tray+19],[u+21,h,geo.tray+4]];
}
