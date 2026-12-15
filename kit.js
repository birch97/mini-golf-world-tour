/* Mini Golf World Tour: the kit pieces (CC0 Quaternius Medieval Village MegaKit), preloaded before the world is built.
   Textures land in KIT.img, models are read from tex/kit.bin as indexed geometry by KIT.geo(name). */
(function () {
  const IMG = ['roof', 'roof_n', 'plaster', 'plaster_n', 'stucco', 'brick', 'brick_n', 'pavers', 'cobble', 'cobble_n', 'woodtrim', 'woodtrim_n', 'rocktrim', 'metal'];
  const K = window.KIT = { img: {}, meta: null, bin: null, cache: {} };
  const one = (n, ext) => new Promise(ok => { const im = new Image(); im.onload = () => { K.img[n] = im; ok(); }; im.onerror = () => ok(); im.src = 'tex/' + n + ext; });
  const models = Promise.all([fetch('tex/kit.json').then(r => r.json()), fetch('tex/kit.bin').then(r => r.arrayBuffer())]).then(([m, b]) => { K.meta = m; K.bin = b; }).catch(() => { });
  const all = Promise.all([...IMG.map(n => one(n, '.jpg')), one('vine', '.png'), models]);
  K.ready = Promise.race([all, new Promise(ok => setTimeout(ok, 12000))]);
  K.has = n => !!(K.meta && K.meta[n]);
  K.geo = n => { // [{ g: BufferGeometry, m: kit material name }]
    if (K.cache[n]) return K.cache[n]; if (!K.has(n)) return [];
    const T = window.THREE;
    return K.cache[n] = K.meta[n].map(p => {
      const v = new Float32Array(K.bin, p.o, p.n * 8), pos = new Float32Array(p.n * 3), nor = new Float32Array(p.n * 3), uv = new Float32Array(p.n * 2);
      for (let i = 0; i < p.n; i++) { pos.set(v.subarray(i * 8, i * 8 + 3), i * 3); nor.set(v.subarray(i * 8 + 3, i * 8 + 6), i * 3); uv.set(v.subarray(i * 8 + 6, i * 8 + 8), i * 2); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      g.setIndex(new T.BufferAttribute(new Uint16Array(K.bin.slice(p.io, p.io + p.ni * 2)), 1)); g.computeBoundingBox(); g.computeBoundingSphere();
      return { g, m: p.m };
    });
  };
})();
