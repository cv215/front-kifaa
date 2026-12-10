// Proxy de développement (ng serve) vers le backend Docker.
// Le navigateur ne voit qu'une seule origine (celle de ng serve) : on retire l'en-tête Origin
// pour que le backend ne refuse pas la requête (403 CORS) quand ng serve tourne sur un autre port que 4200.
export default {
  '/api': {
    target: process.env.KIFAA_API ?? 'http://localhost:8080',
    secure: false,
    changeOrigin: true,
    configure: (proxy) => {
      proxy.on('proxyReq', (req) => req.removeHeader('origin'));
    },
  },
};
