import express from "express";
import cors from "cors";
import fs from "node:fs/promises";
import path from "node:path";

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY;
const DATA_FILE = path.resolve("data.json");

app.use(cors());
app.use(express.json({ limit: "1mb" }));

async function lerDados() {
  try {
    const raw = await fs.readFile(DATA_FILE, "utf-8");
    return JSON.parse(raw);
  } catch (err) {
    if (err.code === "ENOENT") {
      await fs.writeFile(DATA_FILE, "[]", "utf-8");
      return [];
    }
    throw err;
  }
}

async function guardarDados(items) {
  await fs.writeFile(DATA_FILE, JSON.stringify(items, null, 2), "utf-8");
}

function exigirApiKey(req, res, next) {
  if (!API_KEY) {
    return res.status(500).json({ erro: "API_KEY não configurada no servidor" });
  }
  const chave = req.header("x-api-key");
  if (!chave || chave !== API_KEY) {
    return res.status(401).json({ erro: "API Key inválida ou em falta" });
  }
  next();
}

app.get("/health", (req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

app.get("/api/items", async (req, res, next) => {
  try {
    const items = await lerDados();
    res.json(items);
  } catch (err) {
    next(err);
  }
});

app.post("/api/items", exigirApiKey, async (req, res, next) => {
  try {
    const nome = typeof req.body?.nome === "string" ? req.body.nome.trim() : "";
    if (!nome) {
      return res.status(400).json({ erro: "O campo 'nome' é obrigatório" });
    }
    const items = await lerDados();
    const proximoId = items.reduce((max, i) => Math.max(max, i.id), 0) + 1;
    const novo = { id: proximoId, nome, ativo: true };
    items.push(novo);
    await guardarDados(items);
    res.status(201).json(novo);
  } catch (err) {
    next(err);
  }
});

app.delete("/api/items/:id", exigirApiKey, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const items = await lerDados();
    const filtrados = items.filter((i) => i.id !== id);
    if (filtrados.length === items.length) {
      return res.status(404).json({ erro: "Não encontrado" });
    }
    await guardarDados(filtrados);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ erro: "Erro interno do servidor" });
});

app.listen(PORT, () => {
  console.log(`API a correr na porta ${PORT}`);
});
