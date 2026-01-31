# ARAOS 12 - Sistema Operacional com Inteligência Artificial

<div align="center">

![ARAOS 12](https://img.shields.io/badge/ARAOS-12.0.0-00ff00?style=for-the-badge)
![ARA](https://img.shields.io/badge/Assistente-ARA-purple?style=for-the-badge)
![React](https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react)
![FastAPI](https://img.shields.io/badge/FastAPI-Latest-009688?style=for-the-badge&logo=fastapi)
![MongoDB](https://img.shields.io/badge/MongoDB-Latest-47A248?style=for-the-badge&logo=mongodb)

**Um sistema operacional moderno com IA integrada, radar de reconhecimento F22 e webcams ao vivo de todo o mundo.**

</div>

---

## ✨ Funcionalidades

### 🤖 ARA - Assistente de IA
- Assistente inteligente alimentada por GPT-4o
- Análise de sentimento e sugestões contextuais
- Conhecimento sobre o sistema e capacidades
- Respostas em português brasileiro

### 📊 Dashboard de Monitoramento
- Monitoramento de CPU, RAM e Disco em tempo real
- Gráficos interativos com histórico
- Previsões de uso com IA
- Lista de processos ativos

### 🎯 F22 RECONNAISSANCE
- **Radar Militar Verde** animado estilo aeroporto
- **Scanner FOFA** integrado para mapeamento de infraestrutura
- **22 Templates de Busca** (servidores, câmeras, databases, etc.)
- **20 Webcams Globais** ao vivo:
  - SkylineWebcams (Brasil)
  - EarthCam (EUA, Europa)
  - Windy (Mundo todo)
- Filtros por categoria e país
- Export de resultados em JSON

### 💻 IDE Integrado
- Editor Monaco (VS Code)
- Suporte a Python e JavaScript
- Execução de código em sandbox
- Análise de código com IA
- Assistente de programação

### ⚡ Automação
- Regras inteligentes baseadas em métricas
- Alertas automáticos do sistema
- Condições: CPU, RAM, Disco, Processos
- Ações: Notificações, Limpeza automática

### 🎨 Personalização Completa
- **10 cores predefinidas** + cor personalizada
- **Wallpaper** via URL (até 4K) ou upload
- **Efeitos de fundo**:
  - Vidro Fosco
  - Liquid Glass
  - Blur Intenso
  - Gradiente
  - Noise

---

## 🚀 Tecnologias

| Frontend | Backend | Database | IA |
|----------|---------|----------|-----|
| React 18 | FastAPI | MongoDB | GPT-4o |
| Tailwind CSS | Pydantic | Motor (async) | Emergent API |
| Framer Motion | psutil | - | - |
| Recharts | httpx | - | - |
| Monaco Editor | OpenAI SDK | - | - |

---

## 📦 Instalação

### Pré-requisitos
- Node.js 18+
- Python 3.10+
- MongoDB
- Chave Emergent LLM (para IA)
- Credenciais FOFA (opcional, para F22)

### Backend

```bash
cd backend
pip install -r requirements.txt

# Configurar .env
MONGO_URL="mongodb://localhost:27017"
DB_NAME="araos_db"
EMERGENT_LLM_KEY="sua-chave-aqui"
FOFA_EMAIL="seu-email@exemplo.com"
FOFA_API_KEY="sua-api-key"

# Iniciar
uvicorn server:app --host 0.0.0.0 --port 8001
```

### Frontend

```bash
cd frontend
yarn install

# Configurar .env
REACT_APP_BACKEND_URL="http://localhost:8001"

# Iniciar
yarn start
```

---

## 🌍 Webcams Disponíveis

| País | Cidade | Local |
|------|--------|-------|
| 🇧🇷 Brasil | Rio de Janeiro | Copacabana |
| 🇧🇷 Brasil | São Paulo | Avenida Paulista |
| 🇧🇷 Brasil | Florianópolis | Praia |
| 🇺🇸 EUA | New York | Times Square |
| 🇺🇸 EUA | Las Vegas | Strip |
| 🇺🇸 EUA | Miami | Beach |
| 🇬🇧 UK | London | Abbey Road |
| 🇫🇷 França | Paris | Torre Eiffel |
| 🇯🇵 Japão | Tokyo | Shibuya |
| 🇯🇵 Japão | Fujinomiya | Monte Fuji |
| 🇦🇺 Austrália | Sydney | Opera House |
| 🇮🇹 Itália | Rome | Trevi Fountain |
| 🇮🇹 Itália | Venice | Grand Canal |
| 🇪🇸 Espanha | Barcelona | Sagrada Familia |
| 🇳🇱 Holanda | Amsterdam | Canal |
| 🇩🇪 Alemanha | Berlin | Brandenburg Gate |
| 🇦🇪 UAE | Dubai | Burj Khalifa |
| 🇮🇸 Islândia | Reykjavik | Northern Lights |
| 🇮🇪 Irlanda | Dublin | Temple Bar |
| 🇺🇸 EUA | Niagara Falls | Cataratas |

---

## 🔍 Templates F22

- Apache/Nginx Servers
- SSH/FTP/RDP Services
- MySQL/MongoDB/Redis Databases
- Webcams & IP Cameras
- RTSP Streams
- Routers & Network Devices
- Jenkins/Kubernetes/Docker
- Industrial Control (SCADA)
- Smart TVs & IoT
- NAS Devices

---

## 📸 Screenshots

O sistema inclui:
- Dashboard com métricas animadas
- Radar militar verde com efeito de varredura
- Grid de webcams com preview ao vivo
- Chat com ARA (estilo iMessage)
- IDE com syntax highlighting
- Configurações com preview de cores

---

## 🔐 Segurança

- Execução de código em sandbox isolado
- Validação de padrões perigosos no código
- Sanitização de inputs
- CORS configurável
- Timeout em execuções

---

## 📄 Licença

MIT License - Livre para uso pessoal e PROIBIDO para uso comercial.

---

## 👨‍💻 Desenvolvido com

- **Plataforma**: Emergent Agent
- **IA**: GPT-4o via Emergent API
- **F22 Engine**: FOFA API

---

<div align="center">

**ARAOS 12** - *O futuro dos sistemas operacionais é agora.*

</div>
