import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Valores de prueba: la base de datos y el correo se reemplazan en cada prueba.
    env: {
      NODE_ENV: 'test',
      API_KEYS: 'llave-e2e-de-prueba-con-mas-de-24-caracteres',
      DB_HOST: 'localhost',
      DB_DATABASE: 'pruebas',
      DB_USERNAME: 'pruebas',
      DB_PASSWORD: 'pruebas',
      MAIL_TRANSPORT: 'file',
      DESTINATARIOS_FILE: 'config/destinatarios.json',
    },
  },
});
