import {
  AmbientLight, CatmullRomCurve3, CylinderGeometry, DirectionalLight, Group, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera, PCFShadowMap,
  Scene, TubeGeometry, Vector3, WebGLRenderer, type Material, type BufferGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { readPalette } from '../article/kindle/scene-palette';

export function createDesk(host: HTMLElement, labels: HTMLElement[], canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(2, Math.max(1.5, devicePixelRatio)));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  host.append(renderer.domElement);
  const boards = Array.from(host.querySelectorAll<HTMLElement>('.board'));
  const flight = new Scene();
  const scene = new Scene();
  const camera = new OrthographicCamera();
  const tilt = .53;
  camera.position.set(0, 900 * Math.cos(tilt), 900 * Math.sin(tilt));
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const assets = new Set<BufferGeometry | Material>();
  function clear() {
    scene.traverse(o => { if (o instanceof DirectionalLight) o.shadow.dispose(); });
    scene.clear();
    flight.clear();
    assets.forEach(a => a.dispose());
    assets.clear();
  }
  let paths: CatmullRomCurve3[], size = 1;
  let packets: Group[], offsets: number[];
  function build(active: number) {
    clear();
    const w = host.clientWidth, h = boards[0].clientHeight;
    renderer.shadowMap.enabled = true;
    renderer.setSize(w, h, false);
    Object.assign(camera, { left: -w/2, right: w/2, top: h/2, bottom: -h/2 });
    camera.updateProjectionMatrix();
    const palette = readPalette(host);
    const material = (color: string, flat = false) => {
      const m = flat ? new MeshBasicMaterial({color}) : new MeshStandardMaterial({color, roughness:.58, metalness:.09});
      assets.add(m);
      return m;
    };
    const body = material(palette['surface']), edge = material(palette['metal']);
    const graphite = material(palette['chassis']), slot = material(palette['scrim']);
    const porcelain = material(palette['bg']), rim = material(palette['surface-2']);
    const ink = material(palette['accent'], true), paper = material(palette['bg'], true);
    const rubber = material(palette['accent']), detail = material(palette['muted']);
    const light = new DirectionalLight(palette['on-media'], 2.05);
    light.position.set(-w*.38, w, -w*.44);
    light.castShadow = true;
    const d = Math.max(w,h*1.5)*.65;
    Object.assign(light.shadow.camera, {left:-d,right:d,top:d,bottom:-d,far:w*2});
    light.shadow.mapSize.set(1024,1024);
    light.shadow.bias = -.00035;
    light.shadow.normalBias = .42;
    light.shadow.radius = 3;
    scene.add(light, new AmbientLight(palette['on-media'], 1.66));
    function part(g: BufferGeometry, m: Material, x:number,y:number,z:number,parent:Group|Scene=scene) {
      assets.add(g);
      const mesh = new Mesh(g,m);
      mesh.position.set(x,y,z);
      mesh.castShadow = mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    const box = (x:number,y:number,z:number,a:number,b:number,c:number,r:number,m:Material,parent?:Group) =>
      part(new RoundedBoxGeometry(a,b,c,3,r),m,x,y,z,parent);
    const disc = (x:number,y:number,z:number,r:number,b:number,m:Material,parent?:Group) =>
      part(new CylinderGeometry(r,r,b,64),m,x,y,z,parent);
    const depth = (h-14)/Math.cos(tilt);
    const s = size = Math.min(w/480,h/250,1.3);
    const left = -.333*w, right = .26*w, key = .396*w;
    box(0,-10,0,w-4,13,depth,6,graphite);
    box(0,-5,0,w-5,10,depth-2,5,body);
    for (const x of [-1,1]) for(const z of [-1,1]) {
      disc(x*(w/2-15),.5,z*(depth/2-14),4*s,1.6,edge);
      box(x*(w/2-15),1.5,z*(depth/2-14),5*s,.8,1*s,.35,graphite).rotation.y=.72;
    }
    // Four bent patch leads, each seated in its own ferrule and spring key.
    paths = [];
    for (let i=0;i<4;i++) {
      const on = i===active, z = (i-1.5)*depth*.226+7*s, x = right-key/2-9*s;
      const path = new CatmullRomCurve3([
        new Vector3(left,5*s,0),new Vector3(left+w*.109,5*s,z*.21),
        new Vector3(left+w*.246,5*s,z*.89),new Vector3(x-16*s,5*s,z),new Vector3(x,5*s,z)
      ]);
      paths.push(path);
      part(new TubeGeometry(path,52,4.3*s,12,false),on?ink:edge,0,0,0);
      box(x-3*s,5*s,z,23*s,11*s,13*s,3*s,graphite);
      for(let j=0;j<3;j++) box(x-(10-j*4)*s,5*s,z,2*s,12*s,14*s,s,on?ink:detail);
      const kh = depth*.175;
      box(right,2,z,key+5*s,6*s,kh+4*s,3*s,slot);
      box(right,6*s,z,key,10*s,kh,5*s,on?rubber:edge);
      const button = new Group();
      scene.add(button);
      button.position.set(right,11*s,z);
      box(0,0,0,key-3*s,10*s,kh-3*s,5*s,on?ink:porcelain,button);
      if (on) button.position.y -= 2*s;
      const anchor = new Vector3(right,16*s,z).project(camera);
      for (const lane of [0,1]) {
        const label = labels[lane*4+i];
        label.style.left = (1+anchor.x)*50+'%';
        label.style.top = (1-anchor.y)*50+'%';
        label.classList.toggle('selected',on);
      }
    }
    // Selector: engraved scale, knurled collar, enamel pointer.
    const radius = Math.min(.108*w,45*s);
    for(let i=-14;i<=14;i++) {
      const a = i*.15, r = radius+9*s;
      box(left-Math.cos(a)*r,.6,Math.sin(a)*r,(i%3?4:9)*s,1,1.6*s,.4,detail).rotation.y=a;
    }
    disc(left,4*s,0,radius+2*s,9*s,slot);
    disc(left,10*s,0,radius,9*s,edge);
    for(let i=0;i<48;i++) {
      const a = Math.PI*i/24;
      box(left+Math.cos(a)*radius,11*s,-Math.sin(a)*radius,2*s,8*s,2*s,.7*s,graphite).rotation.y=a;
    }
    disc(left,16*s,0,radius*.94,8*s,graphite);
    disc(left,21*s,0,radius*.76,4*s,rim);
    disc(left,24*s,0,radius*.64,3*s,porcelain);
    const dial = new Group();
    dial.position.set(left,26*s,0);
    scene.add(dial);
    box(radius*.75,0,0,radius*.44,2*s,5*s,s,ink,dial);
    disc(left,26*s,0,6*s,2*s,ink);
    dial.rotation.y = -Math.atan2(paths[active].getPoint(.4).z,w*.15);

    // Bake the identical, shadowed switchboard once. Only the two 3D envelopes
    // need drawing on each tick, particularly important for the 80 ms lane.
    renderer.render(scene,camera);
    const height = host.clientHeight;
    offsets = boards.map(board => {
      const plate = board.querySelector('canvas')!;
      plate.width = canvas.width;
      plate.height = canvas.height;
      plate.getContext('2d')!.drawImage(canvas,0,0);
      return (board.offsetTop + h/2 - height/2) / Math.cos(tilt);
    });
    renderer.shadowMap.enabled = false;
    renderer.setSize(w,height,false);
    camera.top = height/2;
    camera.bottom = -height/2;
    camera.updateProjectionMatrix();
    const packet = new Group();
    box(0,0,0,39*s,8*s,30*s,4*s,rubber,packet);
    box(0,4*s,0,37*s,3*s,28*s,1.5*s,ink,packet);
    for (const sign of [-1,1])
      box(sign*7*s,6*s,-2*s,19*s,1.4*s,2.6*s,.7*s,paper,packet).rotation.y=sign*.61;
    packets = [packet,packet.clone()];
    flight.add(...packets, new AmbientLight(palette['on-media'], 2.2));
  }
  function render(active:number, progress:number[]) {
    packets.forEach((packet,i) => {
      // Constant distance per millisecond along the same curve, no easing.
      const t = progress[i];
      const point = paths[active].getPointAt(.04+.89*t);
      packet.position.set(point.x, size*(12+23*Math.max(0,1-t*3)), point.z+offsets[i]);
      packet.rotation.y = -.13*Math.sin(t*Math.PI*2);
    });
    renderer.render(flight,camera);
  }
  return {build, render, dispose() {clear(); renderer.dispose(); renderer.domElement.remove();}};
}
