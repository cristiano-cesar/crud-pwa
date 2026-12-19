
const express = require('express');

const router = express.Router();

const {
    listarPessoas,
    buscarPessoaPorId,
    criarPessoa,
    atualizarPessoa,
    excluirPessoa
} = require('../controllers/pessoasController');

// Listar todas as pessoas
router.get('/', listarPessoas);

// Consultar uma pessoa
router.get('/:id', buscarPessoaPorId);

// Cadastrar pessoa
router.post('/', criarPessoa);

// Atualizar pessoa
router.put('/:id', atualizarPessoa);

// Excluir pessoa
router.delete('/:id', excluirPessoa);

module.exports = router;
