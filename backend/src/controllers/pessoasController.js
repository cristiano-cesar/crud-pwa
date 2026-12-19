
const pool = require('../config/database');

// Validar os dados recebidos
function validarPessoa(dados) {
    const { nome, email, telefone } = dados ?? {};

    if (
        typeof nome !== 'string' ||
        typeof email !== 'string' ||
        typeof telefone !== 'string'
    ) {
        return 'Os três campos são obrigatórios.';
    }

    if (!nome.trim() || !email.trim() || !telefone.trim()) {
        return 'Preencha todos os campos.';
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return 'Informe um e-mail válido.';
    }

    return null;
}

// GET - Listar todas as pessoas
async function listarPessoas(req, res) {
    try {
        const [pessoas] = await pool.query(
            'SELECT * FROM pessoas ORDER BY id DESC'
        );

        res.json(pessoas);

    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao listar pessoas.' });
    }
}

// GET - Consultar uma pessoa pelo ID
async function buscarPessoaPorId(req, res) {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ erro: 'ID inválido.' });
        }

        const [pessoas] = await pool.query(
            'SELECT * FROM pessoas WHERE id = ?',
            [id]
        );

        if (pessoas.length === 0) {
            return res.status(404).json({ erro: 'Pessoa não encontrada.' });
        }

        res.json(pessoas[0]);

    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao consultar pessoa.' });
    }
}

// POST - Cadastrar pessoa
// POST - Cadastrar pessoa
async function criarPessoa(req, res) {
    try {
        const erroValidacao = validarPessoa(req.body);

        if (erroValidacao) {
            return res.status(400).json({ erro: erroValidacao });
        }

        const { nome, email, telefone, clientId } = req.body;

        if (
            typeof clientId !== 'string' ||
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(clientId)
        ) {
            return res.status(400).json({
                erro: 'Identificador do cadastro inválido.'
            });
        }

        // Verifica se esse cadastro já foi recebido anteriormente.
        const [existentes] = await pool.query(
            'SELECT id FROM pessoas WHERE client_id = ?',
            [clientId]
        );

        if (existentes.length > 0) {
            return res.status(200).json({
                mensagem: 'Cadastro já sincronizado.',
                id: existentes[0].id
            });
        }

        const [resultado] = await pool.query(
            `INSERT INTO pessoas
             (nome, email, telefone, client_id)
             VALUES (?, ?, ?, ?)`,
            [
                nome.trim(),
                email.trim(),
                telefone.trim(),
                clientId
            ]
        );

        res.status(201).json({
            mensagem: 'Pessoa cadastrada com sucesso!',
            id: resultado.insertId
        });

    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao cadastrar pessoa.' });
    }
}

// PUT - Atualizar pessoa
async function atualizarPessoa(req, res) {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ erro: 'ID inválido.' });
        }

        const erroValidacao = validarPessoa(req.body);

        if (erroValidacao) {
            return res.status(400).json({ erro: erroValidacao });
        }

        const { nome, email, telefone } = req.body;

        const [existente] = await pool.query(
            'SELECT id FROM pessoas WHERE id = ?',
            [id]
        );

        if (existente.length === 0) {
            return res.status(404).json({ erro: 'Pessoa não encontrada.' });
        }

        await pool.query(
            `UPDATE pessoas
             SET nome = ?, email = ?, telefone = ?
             WHERE id = ?`,
            [nome.trim(), email.trim(), telefone.trim(), id]
        );

        res.json({ mensagem: 'Pessoa atualizada com sucesso!' });

    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao atualizar pessoa.' });
    }
}

// DELETE - Excluir pessoa
async function excluirPessoa(req, res) {
    try {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ erro: 'ID inválido.' });
        }

        const [resultado] = await pool.query(
            'DELETE FROM pessoas WHERE id = ?',
            [id]
        );

        if (resultado.affectedRows === 0) {
            return res.status(404).json({ erro: 'Pessoa não encontrada.' });
        }

        res.status(204).send();

    } catch (erro) {
        console.error(erro);
        res.status(500).json({ erro: 'Erro ao excluir pessoa.' });
    }
}

module.exports = {
    listarPessoas,
    buscarPessoaPorId,
    criarPessoa,
    atualizarPessoa,
    excluirPessoa
};
