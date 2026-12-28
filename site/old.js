/* 오래된 브라우저에서도 실행되도록 옛 문법으로만 씁니다 */
var OLD=!(window.OffscreenCanvas&&window.WebAssembly&&window.DecompressionStream&&window.crypto&&crypto.subtle&&window.Uint8Array&&Uint8Array.prototype.toHex);
if(OLD)document.getElementById('old').hidden=false;
