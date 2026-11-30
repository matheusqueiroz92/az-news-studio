import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  MIGRATION_HINT,
  assertAuthUrlPort,
  migrationTableExists,
  studioDevPort,
} from './studio-dev.mjs';

describe('studioDevPort', () => {
  it('usa 3000 quando STUDIO_DEV_PORT falta ou está vazia', () => {
    assert.equal(studioDevPort({}), '3000');
    assert.equal(studioDevPort({ STUDIO_DEV_PORT: '   ' }), '3000');
  });

  it('aceita a porta informada', () => {
    assert.equal(studioDevPort({ STUDIO_DEV_PORT: '3100' }), '3100');
    assert.equal(studioDevPort({ STUDIO_DEV_PORT: ' 3100 ' }), '3100');
  });

  it('recusa porta inválida sem repetir o valor', () => {
    const secret = 'senha-no-lugar-da-porta';
    assert.throws(
      () => studioDevPort({ STUDIO_DEV_PORT: secret }),
      (error) => {
        assert.match(error.message, /STUDIO_DEV_PORT/);
        assert.doesNotMatch(error.message, new RegExp(secret));
        return true;
      },
    );
    assert.throws(() => studioDevPort({ STUDIO_DEV_PORT: '0' }), /1–65535/);
    assert.throws(() => studioDevPort({ STUDIO_DEV_PORT: '70000' }), /1–65535/);
  });
});

describe('assertAuthUrlPort', () => {
  it('aceita a mesma porta e URL ausente', () => {
    assert.doesNotThrow(() =>
      assertAuthUrlPort('http://localhost:3100', '3100'),
    );
    assert.doesNotThrow(() => assertAuthUrlPort(undefined, '3000'));
    assert.doesNotThrow(() => assertAuthUrlPort('  ', '3000'));
  });

  it('para quando a porta da URL é outra, sem repetir segredo', () => {
    const secret = 'senha-super-secreta';
    assert.throws(
      () => assertAuthUrlPort(`http://user:${secret}@localhost:3000`, '3100'),
      (error) => {
        assert.match(error.message, /BETTER_AUTH_URL usa a porta 3000/);
        assert.match(error.message, /escuta na 3100/);
        assert.match(error.message, /STUDIO_DEV_PORT/);
        assert.doesNotMatch(error.message, new RegExp(secret));
        return true;
      },
    );
  });

  it('trata porta omitida como 80 ou 443', () => {
    assert.throws(
      () => assertAuthUrlPort('http://localhost', '3000'),
      /porta 80/,
    );
    assert.throws(
      () => assertAuthUrlPort('https://studio.aznews.com.br', '3000'),
      /porta 443/,
    );
  });

  it('recusa URL inválida sem repetir o texto', () => {
    const junk = 'não é url';
    assert.throws(
      () => assertAuthUrlPort(junk, '3000'),
      (error) => {
        assert.match(error.message, /BETTER_AUTH_URL não é uma URL válida/);
        assert.doesNotMatch(error.message, /não é url/);
        return true;
      },
    );
  });
});

describe('migração', () => {
  it('reconhece a tabela do Drizzle e pede pnpm db:migrate quando falta', () => {
    assert.equal(migrationTableExists('drizzle.__drizzle_migrations\n'), true);
    assert.equal(migrationTableExists(''), false);
    assert.equal(migrationTableExists('null\r\n'), false);
    assert.match(MIGRATION_HINT, /pnpm db:migrate/);
  });
});
