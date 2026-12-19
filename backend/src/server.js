
require('dotenv').config();

const express = require('express');
const cors = require('cors');

const pool = require('./config/database');
const pessoasRoutes = require('./routes/pessoasRoutes');

const app = express();

app.use(cors());
app.use(express.json());

// Rota inicial
app.get('/', (req, res) => {
    res.json({
        mensagem: 'API CRUD PWA funcionando!'
    });
});

// Rotas de pessoas
app.use('/api/pessoas', pessoasRoutes);

// Inicialização apenas no ambiente local
async function iniciarServidor() {
    try {
        const conexao = await pool.getConnection();

        console.log('Conexão com MySQL estabelecida com sucesso!');

        conexao.release();

        const PORT = process.env.PORT || 3000;

        app.listen(PORT, () => {
            console.log(`Servidor executando na porta ${PORT}`);
        });

    } catch (erro) {
        console.error('Erro ao conectar ao MySQL:');
        console.error(erro);
        process.exit(1);
    }
}

if (require.main === module) {
    iniciarServidor();
}

// Disponibiliza o Express para a Vercel
module.exports = app;
