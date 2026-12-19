
import {
  PessoaLocal,
  OperacaoPendente,
  salvarPessoaLocal,
  adicionarOperacaoPendente,
  listarPessoasLocais,
  listarOperacoesPendentes,
  removerOperacaoPendente,
  buscarPessoaLocal,
  removerPessoaLocal,
} from './offlineDB';

import {
  listarPessoas,
  cadastrarPessoa,
  atualizarPessoa,
  excluirPessoa,
} from './api';

type DadosPessoa = {
  nome: string;
  email: string;
  telefone: string;
};

// Lista pessoas do servidor ou utiliza o banco local.


export async function listarPessoasOffline() {
  try {
    const pessoasServidor = await listarPessoas();
    const locais = await listarPessoasLocais();
    const operacoes = await listarOperacoesPendentes();

    // Identifica os registros que existem atualmente no servidor.
    const idsServidor = new Set(
      pessoasServidor.map(
        (pessoa: any) => pessoa.client_id || `servidor-${pessoa.id}`
      )
    );

    // Remove registros locais antigos que não existem mais no servidor.
    for (const local of locais) {
      const exclusaoPendente = operacoes.some(
        op => op.localId === local.localId && op.tipo === 'excluir'
      );

      if (
        !local.pendente &&
        !exclusaoPendente &&
        !idsServidor.has(local.localId)
      ) {
        await removerPessoaLocal(local.localId);
      }
    }

    // Atualiza os registros locais com os dados do servidor.
    for (const pessoa of pessoasServidor) {
      const localId = pessoa.client_id || `servidor-${pessoa.id}`;

      const exclusaoPendente = operacoes.some(
        op => op.localId === localId && op.tipo === 'excluir'
      );

      if (exclusaoPendente) continue;

      const registroLocal = locais.find(
        item => item.localId === localId
      );

      // Preserva alterações ainda não sincronizadas.
      if (registroLocal?.pendente) continue;

      const local: PessoaLocal = {
        localId,
        servidorId: pessoa.id,
        nome: pessoa.nome,
        email: pessoa.email,
        telefone: pessoa.telefone,
        atualizadoEm: new Date().toISOString(),
        pendente: false,
      };

      await salvarPessoaLocal(local);
    }

    return await listarPessoasLocais();

  } catch (erro) {
    // Sem conexão, utiliza os dados locais.
    return await listarPessoasLocais();
  }
}



// Cadastra no servidor ou armazena localmente.
export async function cadastrarPessoaOffline(dados: DadosPessoa) {
  const clientId = crypto.randomUUID();
  const agora = new Date().toISOString();

  try {
    const resultado = await cadastrarPessoa(dados, clientId);

    const pessoa: PessoaLocal = {
      localId: clientId,
      servidorId: resultado.id,
      nome: dados.nome.trim(),
      email: dados.email.trim(),
      telefone: dados.telefone.trim(),
      atualizadoEm: agora,
      pendente: false,
    };

    await salvarPessoaLocal(pessoa);
    return pessoa;

  } catch (erro) {
    if (!(erro instanceof TypeError)) {
      throw erro;
    }

    const pessoa: PessoaLocal = {
      localId: clientId,
      nome: dados.nome.trim(),
      email: dados.email.trim(),
      telefone: dados.telefone.trim(),
      atualizadoEm: agora,
      pendente: true,
    };

    const operacao: OperacaoPendente = {
      id: crypto.randomUUID(),
      tipo: 'criar',
      localId: clientId,
      dados: {
        nome: pessoa.nome,
        email: pessoa.email,
        telefone: pessoa.telefone,
      },
      criadoEm: agora,
    };

    await salvarPessoaLocal(pessoa);
    await adicionarOperacaoPendente(operacao);

    return pessoa;
  }
}

// Edita uma pessoa localmente e registra a operação.
export async function editarPessoaOffline(
  localId: string,
  dados: DadosPessoa
) {
  const pessoa = await buscarPessoaLocal(localId);

  if (!pessoa) {
    throw new Error('Pessoa não encontrada no armazenamento local.');
  }

  const dadosAtualizados = {
    nome: dados.nome.trim(),
    email: dados.email.trim(),
    telefone: dados.telefone.trim(),
  };

  const agora = new Date().toISOString();

  await salvarPessoaLocal({
    ...pessoa,
    ...dadosAtualizados,
    atualizadoEm: agora,
    pendente: true,
  });

  const operacoes = await listarOperacoesPendentes();

  // Se o cadastro ainda não foi enviado, atualiza a operação de criação.
  const criacaoPendente = operacoes.find(
    op => op.localId === localId && op.tipo === 'criar'
  );

  if (criacaoPendente) {
    await adicionarOperacaoPendente({
      ...criacaoPendente,
      dados: dadosAtualizados,
    });
    return;
  }

  // Substitui uma edição anterior ainda não sincronizada.
  for (const operacao of operacoes) {
    if (operacao.localId === localId && operacao.tipo === 'atualizar') {
      await removerOperacaoPendente(operacao.id);
    }
  }

  await adicionarOperacaoPendente({
    id: crypto.randomUUID(),
    tipo: 'atualizar',
    localId,
    servidorId: pessoa.servidorId,
    dados: dadosAtualizados,
    criadoEm: agora,
  });
}

// Exclui localmente e registra a exclusão para sincronização.
export async function excluirPessoaOffline(localId: string) {
  const pessoa = await buscarPessoaLocal(localId);

  if (!pessoa) {
    throw new Error('Pessoa não encontrada no armazenamento local.');
  }

  const operacoes = await listarOperacoesPendentes();

  // Remove operações anteriores dessa pessoa.
  for (const operacao of operacoes) {
    if (operacao.localId === localId) {
      await removerOperacaoPendente(operacao.id);
    }
  }

  await removerPessoaLocal(localId);

  // Se nunca chegou ao servidor, não há exclusão remota a realizar.
  if (!pessoa.servidorId) {
    return;
  }

  await adicionarOperacaoPendente({
    id: crypto.randomUUID(),
    tipo: 'excluir',
    localId,
    servidorId: pessoa.servidorId,
    criadoEm: new Date().toISOString(),
  });
}

// Sincroniza as operações pendentes com o servidor.
export async function sincronizarCadastros() {
  const operacoes = await listarOperacoesPendentes();

  // Garante a ordem cronológica das operações.
  operacoes.sort(
    (a, b) => a.criadoEm.localeCompare(b.criadoEm)
  );

  for (const operacao of operacoes) {
    try {
      if (operacao.tipo === 'criar' && operacao.dados) {
        const resultado = await cadastrarPessoa(
          operacao.dados,
          operacao.localId
        );

        const pessoa = await buscarPessoaLocal(operacao.localId);

        if (pessoa) {
          await salvarPessoaLocal({
            ...pessoa,
            servidorId: resultado.id,
            pendente: false,
          });
        }
      }

      if (
        operacao.tipo === 'atualizar' &&
        operacao.dados &&
        operacao.servidorId
      ) {
        await atualizarPessoa(
          operacao.servidorId,
          operacao.dados
        );

        const pessoa = await buscarPessoaLocal(operacao.localId);

        if (pessoa) {
          await salvarPessoaLocal({
            ...pessoa,
            pendente: false,
          });
        }
      }

      if (operacao.tipo === 'excluir' && operacao.servidorId) {
        await excluirPessoa(operacao.servidorId);
      }

      await removerOperacaoPendente(operacao.id);

    } catch (erro) {
      console.error('Falha na sincronização:', erro);
      break;
    }
  }
}
