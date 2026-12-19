
import { openDB, type IDBPDatabase } from 'idb';

export interface PessoaLocal {
  localId: string;
  servidorId?: number;
  nome: string;
  email: string;
  telefone: string;
  atualizadoEm: string;
  pendente: boolean;
}

export interface OperacaoPendente {
  id: string;
  tipo: 'criar' | 'atualizar' | 'excluir';
  localId: string;
  servidorId?: number;
  dados?: {
    nome: string;
    email: string;
    telefone: string;
  };
  criadoEm: string;
}

type BancoCadastro = IDBPDatabase;

let dbPromise: Promise<BancoCadastro> | null = null;

// Inicializa o IndexedDB somente quando necessário, no navegador.
function obterBanco(): Promise<BancoCadastro> {
  if (typeof indexedDB === 'undefined') {
    throw new Error('O armazenamento local só está disponível no navegador.');
  }

  if (!dbPromise) {
    dbPromise = openDB('cadastro-pessoas-db', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('pessoas')) {
          db.createObjectStore('pessoas', { keyPath: 'localId' });
        }

        if (!db.objectStoreNames.contains('operacoesPendentes')) {
          db.createObjectStore('operacoesPendentes', { keyPath: 'id' });
        }
      },
    });
  }

  return dbPromise;
}

// Salva ou atualiza uma pessoa no banco local.
export async function salvarPessoaLocal(pessoa: PessoaLocal) {
  const db = await obterBanco();
  await db.put('pessoas', pessoa);
}

// Lista todas as pessoas armazenadas localmente.
export async function listarPessoasLocais() {
  const db = await obterBanco();
  return db.getAll('pessoas');
}

// Busca uma pessoa pelo identificador local.
export async function buscarPessoaLocal(localId: string) {
  const db = await obterBanco();
  return db.get('pessoas', localId);
}

// Remove uma pessoa do banco local.
export async function removerPessoaLocal(localId: string) {
  const db = await obterBanco();
  await db.delete('pessoas', localId);
}

// Registra uma operação que deverá ser sincronizada.
export async function adicionarOperacaoPendente(
  operacao: OperacaoPendente
) {
  const db = await obterBanco();
  await db.put('operacoesPendentes', operacao);
}

// Lista as operações que aguardam sincronização.
export async function listarOperacoesPendentes() {
  const db = await obterBanco();
  return db.getAll('operacoesPendentes');
}

// Remove uma operação depois de sincronizada.
export async function removerOperacaoPendente(id: string) {
  const db = await obterBanco();
  await db.delete('operacoesPendentes', id);
}
