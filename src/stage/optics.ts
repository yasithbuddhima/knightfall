import * as T from 'three'
import type { Lens } from './camera'

// A shallow focal plane for portraits. Render the board directly in Overview
// so the far ranks and coordinates remain legible even on a small screen.
export class CinemaRenderer {
  private target = new T.WebGLRenderTarget(1, 1, {
    samples: 4,
    depthTexture: new T.DepthTexture(1, 1),
    colorSpace: T.SRGBColorSpace,
  })
  private pass = new T.Scene()
  private screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private screenPlane = new T.PlaneGeometry(2, 2)
  private material = new T.ShaderMaterial({
    uniforms: {
      plate: { value: this.target.texture },
      depth: { value: this.target.depthTexture },
      aspect: { value: 1 },
      focus: { value: 0 },
      aperture: { value: 0 },
      nearFar: { value: new T.Vector2() },
    },
    vertexShader: `
      varying vec2 vUv;
      void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D plate, depth;
      uniform vec2 nearFar;
      uniform float aspect, focus, aperture;
      void main(){
        float z=texture2D(depth,vUv).r;
        float d=nearFar.x*nearFar.y/(nearFar.y-z*(nearFar.y-nearFar.x));
        float blur=aperture*smoothstep(.516,3.062,abs(d-focus));
        vec3 rgb=texture2D(plate,vUv).rgb;
        if(blur>.015){
          vec2 radius=vec2(1./aspect,1.)*.0091*blur;
          vec2 unit=vec2(0.,1.);
          mat2 turn=mat2(-.73737,.67549,-.67549,-.73737);
          for(int i=1;i<=18;i++){
            unit=turn*unit;
            vec2 delta=unit*radius*sqrt(float(i)/18.);
            rgb+=texture2D(plate,vUv+delta).rgb;
          }
          rgb*=1./19.;
        }
        vec2 uv=vUv-.5;
        float edge=dot(uv,uv);
        rgb*= (1.-edge*.794)*(1.-blur*.265);
        rgb+=blur*vec3(.003,.004,.012);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }
    `,
    depthTest: false,
    depthWrite: false,
  })

  constructor(private renderer: T.WebGLRenderer) {
    this.pass.add(new T.Mesh(this.screenPlane, this.material))
  }
  setSize(width: number, height: number) {
    this.renderer.setSize(width, height, false)
    this.target.setSize(width, height)
    this.material.uniforms.aspect.value = width / height
  }
  render(scene: T.Scene, camera: T.PerspectiveCamera, lens: Lens) {
    const { renderer, material } = this
    if (!lens.aperture) return renderer.render(scene, camera)
    material.uniforms.focus.value = lens.distance
    material.uniforms.aperture.value = lens.aperture
    material.uniforms.nearFar.value.set(camera.near, camera.far)
    renderer.setRenderTarget(this.target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(this.pass, this.screen)
  }
  dispose() {
    this.material.dispose()
    this.screenPlane.dispose()
    this.target.dispose()
    this.renderer.dispose()
  }
}

// The software rasterizer stores reciprocal depth. Blend a soft second
// exposure according to that depth, leaving the active character crisp.
export class SoftwareLens {
  private soft = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!

  expose(ctx: CanvasRenderingContext2D, lens: Lens, frame: ImageData, depth: Float32Array) {
    if (!lens.aperture) return
    const { data, width, height } = frame
    const soft = this.soft
    if (soft.canvas.width !== width || soft.canvas.height !== height) {
      soft.canvas.width = width
      soft.canvas.height = height
      soft.filter = 'blur(' + Math.max(1, height * 0.0042) + 'px)'
    }
    soft.clearRect(0, 0, width, height)
    soft.drawImage(ctx.canvas, 0, 0)
    const bg = soft.getImageData(0, 0, width, height).data
    for (let y = 0, i = 0; y < height; y++) {
      const dy = (y / height - 0.5) ** 2
      for (let x = 0; x < width; x++, i++) {
        const delta = Math.abs(1 / depth[i] - lens.distance)
        const u = Math.min(1, Math.max(0, (delta - 0.516) / 2.546))
        const blur = u * u * (3 - 2 * u) * lens.aperture
        const edge = dy + (x / width - 0.5) ** 2
        const shade = (1 - edge * 0.392) * (1 - blur * 0.146)
        const f = i * 4
        data[f] = (data[f] + (bg[f] - data[f]) * blur) * shade + blur
        data[f + 1] = (data[f + 1] + (bg[f + 1] - data[f + 1]) * blur) * shade + blur * 2
        data[f + 2] = (data[f + 2] + (bg[f + 2] - data[f + 2]) * blur) * shade + blur * 5
      }
    }
    ctx.putImageData(frame, 0, 0)
  }
}
