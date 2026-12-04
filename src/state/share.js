// Zero-backend URL Hash State Compression & Sharing (#s=...)

function bytesToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const binary = atob(b64 + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function encodeStateToHash(projectState) {
  const payload = {
    v: 2,
    bpm: projectState.bpm,
    swing: projectState.swing,
    rootNote: projectState.rootNote,
    scale: projectState.scale,
    activePattern: projectState.activePattern,
    songMode: projectState.songMode,
    songChain: projectState.songChain,
    evolve: projectState.evolve,
    drumParams: projectState.drumParams,
    tb303Params: projectState.tb303Params,
    junoParams: projectState.junoParams,
    fx: projectState.fx,
    patterns: projectState.patterns
  };

  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));

  if (typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    writer.write(jsonBytes);
    writer.close();
    const compressed = new Uint8Array(await new Response(cs.readable).arrayBuffer());
    return `#z=${bytesToBase64Url(compressed)}`;
  }

  return `#j=${bytesToBase64Url(jsonBytes)}`;
}

export async function decodeStateFromHash(hash) {
  if (!hash || hash.length < 4) return null;
  try {
    if (hash.startsWith('#z=') && typeof DecompressionStream !== 'undefined') {
      const bytes = base64UrlToBytes(hash.slice(3));
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      writer.write(bytes);
      writer.close();
      const text = await new Response(ds.readable).text();
      const data = JSON.parse(text);
      return data?.v === 2 ? data : null;
    }
    if (hash.startsWith('#j=')) {
      const bytes = base64UrlToBytes(hash.slice(3));
      const text = new TextDecoder().decode(bytes);
      const data = JSON.parse(text);
      return data?.v === 2 ? data : null;
    }
  } catch (err) {
    console.warn('Could not decode shared groove hash:', err);
  }
  return null;
}
