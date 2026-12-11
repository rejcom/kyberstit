// Pro GitHub Pages nastavte na HTTPS adresu vlastního Cloudflare Workeru.
// Na Cloudflare se API používá ze stejného původu.
const KYBERSTIT_API = location.hostname === 'rejcom.github.io' ? 'https://kyberstit.kyberstit.workers.dev' : '';
