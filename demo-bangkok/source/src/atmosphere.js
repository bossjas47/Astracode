import {Color,Mesh,PlaneGeometry,ShaderMaterial} from 'three';
import {width,depth} from './geo.js';

const gradient=`
  uniform float viewportHeight;
  uniform float skyline;
  uniform vec3 horizonColor;
  uniform vec3 zenithColor;
  vec3 skyGradient(float vertical){
    return mix(horizonColor,zenithColor,smoothstep(skyline,1.,vertical));
  }
`;

export function atmosphere(scene,cover){
  const uniforms={
    viewportHeight:{value:1},skyline:{value:cover?.51:.82},
    horizonColor:{value:new Color()},zenithColor:{value:new Color()}
  };
  const backdrop=new Mesh(new PlaneGeometry(2,2),new ShaderMaterial({
    uniforms,depthWrite:false,
    vertexShader:`void main(){gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader:`${gradient}
      void main(){gl_FragColor=vec4(skyGradient(gl_FragCoord.y/viewportHeight),1.);}`
  }));
  backdrop.frustumCulled=false;backdrop.renderOrder=100;scene.add(backdrop);
  const treated=new WeakSet();
  function haze(material){
    if(!material?.isMeshStandardMaterial||treated.has(material))return;
    treated.add(material);
    const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'-haze';
    material.onBeforeCompile=shader=>{
      compile.call(material,shader);
      Object.assign(shader.uniforms,uniforms);
      shader.fragmentShader=gradient+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 world=(cameraPosition-vViewPosition*mat3(viewMatrix)).xz;
        vec2 edge=vec2(${width/2},${depth/2})-abs(world);
        float rim=1.-smoothstep(.08,2.65,min(edge.x,edge.y));
        float vertical=gl_FragCoord.y/viewportHeight;
        float distanceFade=smoothstep(${cover?'0.55,3.2':'6.7,14.0'},length(vViewPosition));
        float fog=max(rim,distanceFade);
        outgoingLight=mix(outgoingLight,skyGradient(vertical),fog);
        #include <opaque_fragment>
      `);
    };
  }
  function colors({warmth,blue}){
    uniforms.horizonColor.value.set('#bdd5ea').lerp(new Color('#374966'),blue).lerp(new Color('#ff9253'),warmth);
    uniforms.zenithColor.value.set('#5179aa').lerp(new Color('#101f42'),warmth).lerp(new Color('#080e1d'),blue);
  }
  return {haze,colors,resize:height=>uniforms.viewportHeight.value=height};
}
