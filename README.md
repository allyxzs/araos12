# 🖥️ ARAOS 12 — 12.1.0

<p align="center">
  <img src="https://img.shields.io/badge/ARAOS_12-12.1.0-00ff00?style=for-the-badge" alt="ARAOS 12 12.1.0">
  <img src="https://img.shields.io/badge/Python-3.11+-3776ab?style=for-the-badge&logo=python&logoColor=white" alt="Python 3.11+">
  <img src="https://img.shields.io/badge/FastAPI-0.110-009688?style=for-the-badge&logo=fastapi" alt="FastAPI 0.110">
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react" alt="React 18">
  <img src="https://img.shields.io/badge/Modo_local-sem_servicos_externos-00ff00?style=for-the-badge" alt="Modo local sem serviços externos">
</p>

<p align="center">
  <b>Sistema operacional com IA, radar F22, webcams ao vivo e IDE — que agora roda com zero serviços externos.</b>
</p>

<p align="center">
  <img src="assets/demo.gif" alt="ARAOS 12.1.0 em funcionamento" width="640">
</p>

---

## ✨ O que mudou na 12.1.0

| Antes (12.0.0) | Agora (12.1.0) |
|---|---|
| O backend **nem importava** sem `MONGO_URL` — caía com `KeyError` antes de qualquer rota existir | Sobe com **zero serviços externos**: sem MongoDB usa armazenamento em memória; sem chave de LLM, a ARA responde em modo local |
| Sem `EMERGENT_LLM_KEY`, nem o import passava | A chave é opcional: com ela, GPT-4o-mini; sem ela, assistente local com o status real do sistema |
| Logout era só cosmético: o token continuava válido por 30 dias | Logout **invalida o token** de verdade no servidor |
| Senhas com SHA-256 sem salt | **bcrypt** com salt (senhas antigas entram normalmente e migram sozinhas no login) |
| IDE carregava o Monaco de um CDN e travava em "Loading..." sem internet | Monaco **local** (do `node_modules`): a IDE funciona offline |
| `requirements.txt` com 86 pacotes (boto3, pandas, mypy, black...) | Só as 13 dependências reais |
| Nenhum teste | **33 testes** de backend + CI no GitHub |
| Título "Emergent | Fullstack App" + selo e rastreamento do Emergent | Título **ARAOS 12**, sem selo nem telemetria de terceiros |
| `.env.example` ignorado pelo `.gitignore` | Modelo de configuração versionado (`.env.example` no backend e no frontend) |

---

## 🖥️ Funcionalidades

### 🤖 ARA — Assistente de IA
- Chat com memória de conversas (por usuário, ou anônimo como "Visitante")
- Análise de sentimento e sugestões contextuais
- Pesquisa na internet, status do sistema, webcams, F22 e código
- **Modo local** (sem chave): responde com dados reais do sistema — CPU, memória, disco, processos e uptime

### 📊 Dashboard de Monitoramento
- CPU, RAM, disco e processos em tempo real, com gráfico de histórico
- Previsão de uso com tendência (subindo / estável / caindo)
- Atualização automática a cada 3 segundos

### 🎯 F22 — Scanner de Infraestrutura
- Radar militar verde animado, estilo aeroporto
- Busca FOFA com 15 templates (Apache, Nginx, SSH, MySQL, MongoDB, Redis, Jenkins, Kubernetes, Docker...)
- Export de resultados e cópia de `ip:porta` com um clique
- Precisa de login + credenciais FOFA (configuradas na interface)

### 🎥 Webcams ao Vivo
- **30 câmeras** no catálogo: Copacabana, Avenida Paulista, Times Square, Torre Eiffel, Shibuya, Monte Fuji e mais
- Busca por cidade/país/local, filtro por categoria e país
- Cada cartão abre a câmera no site de origem

### 💻 IDE Integrada
- Editor Monaco (VS Code) com syntax highlighting, Python e JavaScript
- Execução de Python no servidor com sandbox: padrões perigosos bloqueados (`os.system`, `eval`, `exec`, `open`...)
- Análise de código (formatação, linhas longas, docstrings, `print` vs `logging`)

### ⚡ Automação
- Regras por métrica (ex.: CPU acima de 80% → notificar), por usuário
- Criar, listar e excluir pela interface

### 🎨 Personalização
- 10 cores de tema + efeitos de fundo (Vidro Fosco, Liquid Glass, Blur, Gradiente)
- Wallpaper por URL, salvo por usuário
- A aba Config mostra a versão e o modo em que o servidor está rodando

---

## 📸 Prints reais

| Dashboard com dados ao vivo | Webcams — 30 câmeras |
|---|---|
| ![Dashboard](assets/print-dashboard.png) | ![Webcams](assets/print-webcams.png) |

| ARA local respondendo com o status real | F22 — radar e templates |
|---|---|
| ![Chat com a ARA](assets/print-chat.png) | ![F22](assets/print-f22.png) |

| IDE com Monaco local e execução | Config — 12.1.0, modo local |
|---|---|
| ![IDE](assets/print-ide.png) | ![Configurações](assets/print-settings.png) |

---

## 🚀 Como rodar

### Modo local (nada para instalar além do básico)

```bash
# Backend
cd backend
pip install -r requirements.txt
uvicorn server:app --host 127.0.0.1 --port 8001

# Frontend (em outro terminal)
cd frontend
npm install
npm start
```

Abra http://localhost:3000. Sem MongoDB, sem chave de LLM: os dados ficam em memória (somem ao reiniciar) e a ARA responde em modo local.

### Modo completo (MongoDB + IA)

```bash
# Backend — copie o modelo e preencha
cp backend/.env.example backend/.env
# MONGO_URL=mongodb://localhost:27017
# EMERGENT_LLM_KEY=sua-chave-aqui

# Frontend (opcional — sem ele, usa http://localhost:8001)
cp frontend/.env.example frontend/.env
```

Com `MONGO_URL`, os dados passam a persistir no MongoDB. Com `EMERGENT_LLM_KEY`, a ARA usa o GPT-4o-mini com pesquisa e memória completa. O endpoint `GET /api/status` mostra em qual modo o servidor está.

### Build de produção do frontend

```bash
cd frontend
npm run build   # gera a pasta build/ (o CI faz isso a cada push)
```

---

## 🧪 Testes

```bash
cd backend
python -m pytest tests/ -q
```

**33 testes**, todos em modo local (sem MongoDB e sem LLM): rotas públicas, webcams, sistema, cadastro/login, logout com invalidação do token, migração de senha legada SHA-256 → bcrypt, chat local, execução e análise de código, configurações e regras de automação.

O CI (`.github/workflows/ci.yml`) roda os testes de backend no Python 3.11 e 3.12 e o build do frontend no Node 20 a cada push.

---

## 🗂️ Estrutura

```
araos12/
├── backend/
│   ├── server.py        # FastAPI: auth, chat, F22, webcams, IDE, automação
│   ├── store.py         # Armazenamento em memória (quando não há MongoDB)
│   ├── ara_local.py     # ARA local + revisão de código sem LLM
│   ├── requirements.txt # Só as dependências reais
│   ├── .env.example     # Modelo de configuração
│   └── tests/           # 33 testes (pytest + TestClient)
├── frontend/
│   ├── src/App.js       # App React: 7 abas (Dashboard, Webcams, F22, ARA, IDE, Auto, Config)
│   ├── src/components/ui/  # Componentes shadcn/ui
│   └── .env.example     # URL do backend (opcional)
└── ARAOS_original.txt   # Especificação original do projeto (preservada)
```

---

## 📝 Notas honestas

- **Modo local ≠ IA completa.** Sem a chave, a ARA responde com regras e dados reais do sistema — não gera texto aberto nem pesquisa na internet. A geração de código com IA também precisa da chave; sem ela, a análise é determinística (formatação e boas práticas).
- **F22 precisa de conta FOFA.** Sem credenciais, os templates e o radar aparecem, mas a busca devolve erro explicando o que falta.
- **Webcams abrem no site de origem.** Os cartões mostram o catálogo; o vídeo ao vivo é do SkylineWebcams, EarthCam, Windy ou NPS.
- **Execução de código é Python, com sandbox.** Padrões perigosos são bloqueados, há timeout de 10 s e o arquivo temporário é removido até em caso de timeout.
- **Dados em memória somem ao reiniciar** no modo local. Para persistir, configure o MongoDB.
- O `ARAOS_original.txt` e o `test_result.md` do Emergent foram preservados como história do projeto.

---

## 📄 Licença

MIT License — livre para uso pessoal e proibido para uso comercial.

---

<div align="center">

**ARAOS 12.1.0** — *o sistema que finalmente roda sozinho.*

</div>
