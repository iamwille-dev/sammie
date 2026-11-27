const vertexSource = `
  attribute vec2 position;
  varying vec2 uv;

  void main() {
    uv = vec2(position.x * 0.5 + 0.5, 0.5 - position.y * 0.5);
    gl_Position = vec4(position, 0.0, 1.0);
  }
`;

// The coordinates are in pixels of the original hero photograph. The arm
// flexes around the elbow, and each LED follows the tilt of the robot's visor.
const fragmentSource = `
  precision highp float;

  uniform sampler2D artwork;
  uniform vec2 imageSize;
  uniform vec2 visibleSize;
  uniform float wave;
  uniform vec2 gaze;
  uniform float openness;
  varying vec2 uv;

  vec2 waveArm(vec2 point) {
    if (point.x <= 974.0 || point.y >= 422.0) return point;

    vec2 elbow = vec2(1022.0, 362.0);
    float edge = length((point - vec2(1135.0, 223.0)) * vec2(1.14, 1.0));
    float weight = smoothstep(974.0, 1042.0, point.x)
      * (1.0 - smoothstep(328.0, 422.0, point.y))
      * (1.0 - smoothstep(125.0, 220.0, edge));

    float angle = wave * weight;
    float c = cos(angle);
    float s = sin(angle);
    return elbow + mat2(c, s, -s, c) * (point - elbow);
  }

  vec2 eyeOffset(vec2 point, vec2 eye) {
    vec2 local = point - eye;
    if (abs(local.x) >= 67.0 || abs(local.y) >= 27.0) return vec2(0.0);

    float weight = (1.0 - smoothstep(54.0, 67.0, abs(local.x)))
      * (1.0 - smoothstep(12.0, 22.0, abs(local.y + local.x * 0.061)));
    vec2 led = local - gaze;
    float row = led.y + led.x * 0.061;
    float band = (1.0 - smoothstep(6.0, 14.0, abs(row)))
      * (1.0 - smoothstep(37.0, 49.0, abs(led.x)));
    float squeeze = clamp(row * (1.0 / openness - 1.0), -14.0, 14.0) * band;
    return -gaze * weight + vec2(0.0, squeeze);
  }

  void main() {
    vec2 point = (uv - 0.5) * visibleSize + imageSize * 0.5;
    vec2 source = waveArm(point);
    source += eyeOffset(point, vec2(681.0, 303.0));
    source += eyeOffset(point, vec2(823.0, 294.0));
    gl_FragColor = texture2D(artwork, source / imageSize);
  }
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;

  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;

  gl.deleteShader(shader);
  return null;
}

export function createHeroRenderer(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    depth: false,
    preserveDrawingBuffer: true,
  });
  if (!gl) return null;

  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  const vertices = gl.createBuffer();
  const texture = gl.createTexture();

  function dispose() {
    gl?.deleteShader(vertex);
    gl?.deleteShader(fragment);
    gl?.deleteProgram(program);
    gl?.deleteBuffer(vertices);
    gl?.deleteTexture(texture);
  }

  if (!vertex || !fragment || !program || !vertices || !texture) {
    dispose();
    return null;
  }

  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    dispose();
    return null;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

  const position = gl.getAttribLocation(program, "position");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);

  const imageWidth = image.naturalWidth;
  const imageHeight = image.naturalHeight;
  gl.uniform1i(gl.getUniformLocation(program, "artwork"), 0);
  gl.uniform2f(gl.getUniformLocation(program, "imageSize"), imageWidth, imageHeight);

  const visibleSize = gl.getUniformLocation(program, "visibleSize");
  const wave = gl.getUniformLocation(program, "wave");
  const gaze = gl.getUniformLocation(program, "gaze");
  const openness = gl.getUniformLocation(program, "openness");

  return {
    resize(width: number, height: number) {
      const density = Math.min(window.devicePixelRatio || 1, 1.5);
      const pixelWidth = Math.max(1, Math.round(width * density));
      const pixelHeight = Math.max(1, Math.round(height * density));
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }

      const cover = Math.max(width / imageWidth, height / imageHeight);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(visibleSize, width / cover, height / cover);
    },
    draw(angle: number, lookX: number, lookY: number, eyesOpen: number) {
      gl.uniform1f(wave, angle);
      gl.uniform2f(gaze, lookX, lookY);
      gl.uniform1f(openness, eyesOpen);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose,
  };
}
