/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'warn',
      comment: 'Dependencias circulares.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'shared-no-depende-de-modules',
      severity: 'error',
      comment: 'El kernel compartido no debe conocer los módulos.',
      from: { path: '^src/shared/' },
      to: { path: '^src/modules/' },
    },
    {
      name: 'domain-sin-infra-ni-api',
      severity: 'error',
      comment: 'El dominio no depende de infrastructure ni de api (ni de otros módulos).',
      from: { path: '^src/modules/[^/]+/domain/' },
      to: { path: '^src/modules/[^/]+/(infrastructure|api)/' },
    },
    {
      name: 'domain-sin-firebase',
      severity: 'error',
      comment: 'El dominio no debe depender de Firebase.',
      from: { path: '^src/modules/[^/]+/domain/' },
      to: { dependencyTypes: ['npm'], path: '^(firebase-admin|firebase-functions)' },
    },
    {
      name: 'application-sin-infra-ni-api',
      severity: 'error',
      comment: 'La aplicación no depende de infrastructure ni de api.',
      from: { path: '^src/modules/[^/]+/application/' },
      to: { path: '^src/modules/[^/]+/(infrastructure|api)/' },
    },
    {
      name: 'firebase-functions-solo-en-api-y-platform',
      severity: 'error',
      comment: 'Solo api/ y platform/ pueden usar firebase-functions.',
      from: { pathNot: ['^src/modules/[^/]+/api/', '^src/platform/'] },
      to: { dependencyTypes: ['npm'], path: '^firebase-functions' },
    },
    {
      name: 'firebase-admin-solo-en-infra-y-platform',
      severity: 'error',
      comment: 'Solo infrastructure/ y platform/ pueden usar firebase-admin.',
      from: { pathNot: ['^src/modules/[^/]+/infrastructure/', '^src/platform/'] },
      to: { dependencyTypes: ['npm'], path: '^firebase-admin' },
    },
    {
      name: 'cruce-de-modulos-solo-por-public',
      severity: 'error',
      comment: 'Un módulo solo puede depender del public/ de otro módulo, nunca de sus capas internas.',
      from: { path: '^src/modules/([^/]+)/' },
      to: {
        path: '^src/modules/([^/]+)/',
        pathNot: ['^src/modules/$1/', '^src/modules/[^/]+/public/'],
      },
    },
  ],
  options: {
    tsConfig: { fileName: 'tsconfig.json' },
    doNotFollow: { path: 'node_modules' },
    exclude: { path: 'node_modules' },
  },
};
