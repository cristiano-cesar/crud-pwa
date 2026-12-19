
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Pressable,
  Alert,
  Platform,
} from 'react-native';

import {
  listarPessoasOffline,
  cadastrarPessoaOffline,
  editarPessoaOffline,
  excluirPessoaOffline,
  sincronizarCadastros,
} from '../services/offlineService';

import { listarPessoasLocais, PessoaLocal } from '../services/offlineDB';

export default function HomeScreen() {
  const [pessoas, setPessoas] = useState<PessoaLocal[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [telefone, setTelefone] = useState('');

  const [enviando, setEnviando] = useState(false);
  const [mensagem, setMensagem] = useState('');

  // Identifica a pessoa em edição pelo identificador local.
  const [pessoaEditandoId, setPessoaEditandoId] = useState<string | null>(null);

  // Atualiza a lista utilizando o armazenamento local.
  async function atualizarLista() {
    const dados = await listarPessoasOffline();
    setPessoas(dados);
  }

  // Carrega os dados e tenta sincronizar operações pendentes.
  useEffect(() => {
    async function carregarPessoas() {
      try {
        await sincronizarCadastros();
        await atualizarLista();
      } catch (error) {
        setErro('Não foi possível carregar os dados.');
        const locais = await listarPessoasLocais();
        setPessoas(locais);
      } finally {
        setCarregando(false);
      }
    }

    carregarPessoas();
  }, []);


  // Detecta o retorno da conexão e sincroniza os dados pendentes.
  useEffect(() => {
    if (Platform.OS !== 'web') {
      return;
    }

    async function aoVoltarConexao() {
      try {
        await sincronizarCadastros();
        await atualizarLista();

        setMensagem('Conexão restabelecida. Dados sincronizados.');
      } catch (error) {
        console.error('Erro ao sincronizar:', error);
      }
    }

    window.addEventListener('online', aoVoltarConexao);

    return () => {
      window.removeEventListener('online', aoVoltarConexao);
    };
  }, []);


  // Cancela a edição e limpa o formulário.
  function handleCancelarEdicao() {
    setPessoaEditandoId(null);
    setNome('');
    setEmail('');
    setTelefone('');
    setMensagem('');
  }

  // Cadastra uma pessoa ou salva alterações.
  async function handleCadastrar() {
    setMensagem('');

    if (!nome.trim() || !email.trim() || !telefone.trim()) {
      setMensagem('Preencha todos os campos.');
      return;
    }

    try {
      setEnviando(true);

      const dados = {
        nome: nome.trim(),
        email: email.trim(),
        telefone: telefone.trim(),
      };

      if (pessoaEditandoId !== null) {
        await editarPessoaOffline(pessoaEditandoId, dados);
        await sincronizarCadastros();

        setMensagem('Alteração salva. Sincronização realizada ou aguardando conexão.');
        setPessoaEditandoId(null);
      } else {
        const pessoa = await cadastrarPessoaOffline(dados);

        await sincronizarCadastros();

        setMensagem(
          pessoa.pendente
            ? 'Cadastro salvo no dispositivo. Será sincronizado quando houver conexão.'
            : 'Pessoa cadastrada com sucesso!'
        );
      }

      setNome('');
      setEmail('');
      setTelefone('');

      await atualizarLista();

    } catch (error) {
      setMensagem(
        error instanceof Error
          ? error.message
          : 'Não foi possível salvar os dados.'
      );
    } finally {
      setEnviando(false);
    }
  }

  // Carrega os dados da pessoa selecionada no formulário.
  function handleEditar(pessoa: PessoaLocal) {
    setPessoaEditandoId(pessoa.localId);
    setNome(pessoa.nome);
    setEmail(pessoa.email);
    setTelefone(pessoa.telefone);
    setMensagem('');
  }

  // Exclui uma pessoa do armazenamento local e agenda a sincronização.
  async function handleExcluir(localId: string) {
    const confirmarExclusao = async () => {
      try {
        await excluirPessoaOffline(localId);
        await sincronizarCadastros();
        await atualizarLista();

        setMensagem('Pessoa excluída do dispositivo. Exclusão sincronizada ou aguardando conexão.');

        if (pessoaEditandoId === localId) {
          handleCancelarEdicao();
        }
      } catch (error) {
        setMensagem(
          error instanceof Error
            ? error.message
            : 'Não foi possível excluir a pessoa.'
        );
      }
    };

    if (Platform.OS === 'web') {
      const confirmado = window.confirm(
        'Tem certeza de que deseja excluir esta pessoa?'
      );

      if (confirmado) {
        await confirmarExclusao();
      }
    } else {
      Alert.alert(
        'Confirmar exclusão',
        'Tem certeza de que deseja excluir esta pessoa?',
        [
          {
            text: 'Cancelar',
            style: 'cancel',
          },
          {
            text: 'Excluir',
            style: 'destructive',
            onPress: confirmarExclusao,
          },
        ]
      );
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.cabecalho}>
        <Text style={styles.titulo}>Cadastro de Pessoas</Text>
        <Text style={styles.subtitulo}>
          Gerenciamento de pessoas cadastradas
        </Text>
      </View>

      <View style={styles.conteudo}>
        <View style={styles.formulario}>
          <Text style={styles.tituloSecao}>
            {pessoaEditandoId !== null
              ? 'Editar pessoa'
              : 'Cadastrar pessoa'}
          </Text>

          <Text style={styles.rotulo}>Nome</Text>
          <TextInput
            style={styles.campo}
            placeholder="Digite o nome completo"
            value={nome}
            onChangeText={setNome}
          />

          <Text style={styles.rotulo}>E-mail</Text>
          <TextInput
            style={styles.campo}
            placeholder="Digite o e-mail"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Text style={styles.rotulo}>Telefone</Text>
          <TextInput
            style={styles.campo}
            placeholder="Digite o telefone"
            value={telefone}
            onChangeText={setTelefone}
            keyboardType="phone-pad"
          />

          <Pressable
            style={[styles.botao, enviando && { opacity: 0.6 }]}
            onPress={handleCadastrar}
            disabled={enviando}
          >
            <Text style={styles.textoBotao}>
              {enviando
                ? 'Salvando...'
                : pessoaEditandoId !== null
                  ? 'Salvar alterações'
                  : 'Cadastrar'}
            </Text>
          </Pressable>

          {pessoaEditandoId !== null && (
            <Pressable
              style={styles.botaoCancelar}
              onPress={handleCancelarEdicao}
              disabled={enviando}
            >
              <Text style={styles.textoBotao}>
                Cancelar edição
              </Text>
            </Pressable>
          )}

          {!!mensagem && (
            <Text style={styles.mensagem}>
              {mensagem}
            </Text>
          )}
        </View>

        <View style={styles.lista}>
          <Text style={styles.tituloSecao}>Pessoas cadastradas</Text>

          {carregando && (
            <ActivityIndicator size="large" color="#2563EB" />
          )}

          {!!erro && <Text style={styles.erro}>{erro}</Text>}

          {!carregando && pessoas.length === 0 && (
            <Text style={styles.mensagem}>
              Nenhuma pessoa cadastrada.
            </Text>
          )}

          {pessoas.map((pessoa) => (
            <View key={pessoa.localId} style={styles.cartao}>
              <Text style={styles.nome}>{pessoa.nome}</Text>
              <Text style={styles.detalhe}>{pessoa.email}</Text>
              <Text style={styles.detalhe}>{pessoa.telefone}</Text>

              {pessoa.pendente && (
                <Text style={styles.pendente}>
                  Aguardando sincronização
                </Text>
              )}

              <Pressable
                style={styles.botao}
                onPress={() => handleEditar(pessoa)}
              >
                <Text style={styles.textoBotao}>Editar</Text>
              </Pressable>

              <Pressable
                style={styles.botaoExcluir}
                onPress={() => handleExcluir(pessoa.localId)}
              >
                <Text style={styles.textoBotao}>Excluir</Text>
              </Pressable>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: '#F3F4F6',
    padding: 24,
  },
  cabecalho: {
    backgroundColor: '#1D4ED8',
    padding: 28,
    borderRadius: 12,
    marginBottom: 24,
  },
  titulo: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: 'bold',
  },
  subtitulo: {
    color: '#DBEAFE',
    fontSize: 15,
    marginTop: 8,
  },
  conteudo: {
    width: '100%',
    maxWidth: 800,
    alignSelf: 'center',
  },
  formulario: {
    backgroundColor: '#FFFFFF',
    padding: 22,
    borderRadius: 10,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  tituloSecao: {
    fontSize: 21,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 18,
  },
  rotulo: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 7,
  },
  campo: {
    borderWidth: 1,
    borderColor: '#D1D5DB',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    marginBottom: 16,
    backgroundColor: '#FFFFFF',
  },
  botao: {
    backgroundColor: '#2563EB',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  botaoCancelar: {
    backgroundColor: '#6B7280',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
  textoBotao: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  lista: {
    marginBottom: 24,
  },
  cartao: {
    backgroundColor: '#FFFFFF',
    padding: 18,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  nome: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#111827',
    marginBottom: 6,
  },
  detalhe: {
    fontSize: 14,
    color: '#4B5563',
    marginTop: 3,
  },
  mensagem: {
    color: '#6B7280',
    fontSize: 15,
    marginTop: 12,
  },
  erro: {
    color: '#DC2626',
    fontSize: 15,
  },
  pendente: {
    color: '#B45309',
    fontSize: 13,
    marginTop: 8,
    marginBottom: 8,
  },
  botaoExcluir: {
    backgroundColor: '#DC2626',
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 10,
  },
});
