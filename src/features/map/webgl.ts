/** Whether the browser can create a WebGL context of this version (1 or 2). */
export function supportsWebGL(version: 1 | 2): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = version === 2 ? canvas.getContext('webgl2') : canvas.getContext('webgl');
    if (!gl) return false;
    // Free the context now: browsers allow only a few at a time.
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}
