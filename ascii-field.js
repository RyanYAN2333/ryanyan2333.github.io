// The foreground SVG covers the black side of the diagonal, clipping the field visually.
(() => {
  const canvas = document.querySelector('#ascii-field');
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false });
  if (!gl) return;

  // Typeset the source once. The shader samples it through a moving, curved grid.
  const columns = 128, rows = 64, cell = 16;
  const atlas = document.createElement('canvas');
  atlas.width = columns * cell;
  atlas.height = rows * cell;
  const ink = atlas.getContext('2d');
  ink.font = '15px monospace';
  ink.textBaseline = 'middle';
  ink.textAlign = 'center';
  const words = 'shape design vector surface motion layout offset frame pixel layer type grid space render interface align scale trace'.split(' ');
  for (let row = 0; row < rows; row++) {
    let col = Math.floor(Math.random() * 4);
    while (col < columns) {
      const word = words[Math.floor(Math.random() * words.length)];
      const fragment = word.slice(0, 1 + Math.floor(Math.random() * word.length));
      for (const char of fragment) {
        ink.fillStyle = 'rgba(255,255,255,' + (.52 + Math.random() * .46) + ')';
        ink.fillText(char, (col++ + .5) * cell, (row + .5) * cell);
      }
      col += 1 + Math.floor(Math.random() * 4);
    }
  }

  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, `
    attribute vec2 position;
    varying vec2 uv;
    void main() {
      uv = position * .5 + .5;
      gl_Position = vec4(position, 0., 1.);
    }`);
  attach(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform sampler2D atlas;
    uniform vec2 size;
    uniform float t;
    varying vec2 uv;
    void main() {
      vec2 p = uv * 2. - 1.;
      // Inverse barrel mapping bends the baselines and compresses type at the rim.
      vec2 warped = p * (1. + .16 * dot(p, p));
      warped.y += .045 * sin(3.3 * p.x + t * .35 + p.y);
      vec2 grid = vec2(warped.x, -warped.y) * size / vec2(15., 22.);
      float row = floor(grid.y);
      grid.x += t * (.95 + .65 * sin(row * 2.17)) + 1.2 * sin(row * .13 + t * .28);
      float letter = texture2D(atlas, fract(grid / vec2(128., 64.))).a;
      float band = .5 + .5 * sin(grid.y * .34 + sin(grid.x * .11 - t * .3) * 2. + t * .38);
      float a = letter * (.13 + .32 * band) * smoothstep(0., .2, uv.x);
      gl_FragColor = vec4(vec3(.78 * a), a);
    }`);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
  for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const location = gl.getAttribLocation(program, 'position');
  gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(location);
  const time = gl.getUniformLocation(program, 't');
  const size = gl.getUniformLocation(program, 'size');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let timer;
  function draw() {
    clearTimeout(timer);
    if (document.hidden || gl.isContextLost()) return;
    const ratio = Math.min(devicePixelRatio, 2);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    gl.uniform1f(time, motion.matches ? 0 : performance.now() / 1000);
    gl.uniform2f(size, canvas.clientWidth, canvas.clientHeight);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!motion.matches) timer = setTimeout(draw, 42);
  }
  new ResizeObserver(draw).observe(canvas);
  document.addEventListener('visibilitychange', draw);
  motion.addEventListener('change', draw);
  draw();
})();
