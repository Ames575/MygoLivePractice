// On-demand entry point for the simulator. Player bundles inline the same
// modules directly so a file:// preview needs no module loader or server.
export async function loadMeteor(){
  await Promise.all(['mikktspace','mesh','shaders','materials','lighting','resolve','renderer']
    .map(name=>import('./'+name+'.js')));
  return window.MygoMeteor;
}
