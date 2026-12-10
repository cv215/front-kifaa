// Même proxy que proxy.conf.mjs, mais vers le backend lancé dans IntelliJ (port 8081).
// Utilisation : npm run start:8081
import base from './proxy.conf.mjs';

export default { '/api': { ...base['/api'], target: 'http://localhost:8081' } };
