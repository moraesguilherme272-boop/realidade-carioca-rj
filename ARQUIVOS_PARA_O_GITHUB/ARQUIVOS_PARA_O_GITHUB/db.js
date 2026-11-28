// db.js - Camada de acesso e persistência dos dados
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'data', 'database.json');

function readDb() {
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Erro ao ler banco de dados JSON:', err);
    return {
      settings: {},
      categories: [],
      products: [],
      orders: []
    };
  }
}

function writeDb(data) {
  try {
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Erro ao salvar banco de dados JSON:', err);
    return false;
  }
}

module.exports = {
  readDb,
  writeDb
};
