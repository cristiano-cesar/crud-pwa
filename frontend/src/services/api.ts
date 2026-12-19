
const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api';

export async function listarPessoas() {
  const resposta = await fetch(`${API_URL}/pessoas`);

  if (!resposta.ok) {
    throw new Error('Não foi possível listar as pessoas.');
  }

  return resposta.json();
}

export async function cadastrarPessoa(
  dados: {
    nome: string;
    email: string;
    telefone: string;
  },
  clientId: string = crypto.randomUUID()
) {
  const resposta = await fetch(`${API_URL}/pessoas`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      ...dados,
      clientId,
    }),
  });

  const resultado = await resposta.json();

  if (!resposta.ok) {
    throw new Error(resultado.erro || 'Não foi possível cadastrar a pessoa.');
  }

  return resultado;
}

export async function atualizarPessoa(
  id: number,
  dados: {
    nome: string;
    email: string;
    telefone: string;
  }
) {
  const resposta = await fetch(`${API_URL}/pessoas/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(dados),
  });

  const resultado = await resposta.json();

  if (!resposta.ok) {
    throw new Error(resultado.erro || 'Não foi possível atualizar a pessoa.');
  }

  return resultado;
}

export async function excluirPessoa(id: number) {
  const resposta = await fetch(`${API_URL}/pessoas/${id}`, {
    method: 'DELETE',
  });

  if (!resposta.ok) {
    throw new Error('Não foi possível excluir a pessoa.');
  }

  return true;
}
