// Die reinen WebGL-Tests prüfen die Pipeline auch in der Cloud mit Softwaregrafik.
// Der normale Start und die Automatikprobe verwenden dieselbe URL wie beim Spielen.
export function grafikUrl(url, webgl = true) {
  if (!webgl) return url;
  const u = new URL(url);
  u.searchParams.set('grafik', 'webgl');
  return u.href;
}
