// ?perf=1: how long the graphics card works on each part of a frame, averaged. Does nothing where the browser does not tell.
/** told(name, ms): every single measurement as it comes in. */
export function createTimer(gl, told = null) {
  const x = gl.getExtension('EXT_disjoint_timer_query_webgl2'), ms = {}, wait = [], free = []; let open = false;
  const end = () => { if (open) { gl.endQuery(x.TIME_ELAPSED_EXT); open = false; } };
  return {
    ms, ok: !!x,
    /** Everything drawn from here to the next mark belongs to `name`; without a name the clock stops. */
    mark(name) {
      if (!x) return; end(); if (!name) { while (wait.length && gl.getQueryParameter(wait[0][1], gl.QUERY_RESULT_AVAILABLE)) { const [k, q] = wait.shift(), v = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6; if (!gl.getParameter(x.GPU_DISJOINT_EXT)) { ms[k] = k in ms ? ms[k] * 0.9 + v * 0.1 : v; told?.(k, v); } free.push(q); } return; }
      if (wait.length > 200) return; const q = free.pop() || gl.createQuery(); gl.beginQuery(x.TIME_ELAPSED_EXT, q); open = true; wait.push([name, q]);
    },
  };
}
