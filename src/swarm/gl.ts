/** A few lines of WebGL, enough for dots, letters and pictures. */

export type Program = { use: WebGLProgram; at: Record<string, WebGLUniformLocation | null> };

export function program(gl: WebGL2RenderingContext, vertex: string, fragment: string): Program {
  const use = gl.createProgram();
  const shaders = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map((type, i) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, "#version 300 es\n" + (i ? fragment : vertex));
    gl.compileShader(s);
    gl.attachShader(use, s);
    return s;
  });
  gl.linkProgram(use);
  if (!gl.getProgramParameter(use, gl.LINK_STATUS)) throw new Error([gl.getProgramInfoLog(use), ...shaders.map((s) => gl.getShaderInfoLog(s))].filter(Boolean).join("\n") || "shaders do not work here");
  shaders.forEach((s) => gl.deleteShader(s));
  const at: Program["at"] = {};
  const count = gl.getProgramParameter(use, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < count; i++) {
    const name = gl.getActiveUniform(use, i)!.name.replace("[0]", "");
    at[name] = gl.getUniformLocation(use, name);
  }
  return { use, at };
}

/** An empty texture that mixes its points, and has smaller versions of itself for being seen small. */
export function texture(gl: WebGL2RenderingContext, mips = false): WebGLTexture {
  const t = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

/** A picture to draw into. */
export type Sheet = { map: WebGLTexture; into: WebGLFramebuffer; w: number; h: number };

/** Light can be stronger than white, so its sheets hold more than bytes do, where the graphics chip allows it. */
export function sheet(gl: WebGL2RenderingContext, w: number, h: number, bright: boolean): Sheet {
  const map = texture(gl);
  if (bright) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
  else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const into = gl.createFramebuffer()!;
  gl.bindFramebuffer(gl.FRAMEBUFFER, into);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, map, 0);
  return { map, into, w, h };
}

/** Whether sheets can hold light stronger than white. */
export function holdsLight(gl: WebGL2RenderingContext): boolean {
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return false;
  const s = sheet(gl, 4, 4, true);
  const fine = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.deleteFramebuffer(s.into);
  gl.deleteTexture(s.map);
  return fine;
}
