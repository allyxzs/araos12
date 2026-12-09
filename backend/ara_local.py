"""Assistente local da ARA, sem nenhuma chave de LLM.

Usado quando EMERGENT_LLM_KEY não está configurada (ou o SDK da OpenAI
não está instalado). Responde em pt-BR com base no estado real do
sistema e oferece os mesmos comandos do modo com IA. A revisão de código
local é determinística: formatação e boas práticas, sem inventar nada.
"""

import re


def local_chat_reply(message, username, system_info):
    """Resposta local da ARA para uma mensagem do usuário."""
    msg = (message or "").lower()

    if any(w in msg for w in ["olá", "ola", "oi", "bom dia", "boa tarde", "boa noite", "hey", "hello"]):
        return (
            f"Olá, {username}! 😊 Sou a ARA, rodando em modo local — sem chave de LLM, "
            "mas com o sistema todo na mão. Posso mostrar o status do sistema, "
            "as webcams, ajudar com código e mais. O que você precisa?"
        )

    if any(w in msg for w in ["status", "como está o sistema", "como esta o sistema", "saúde", "saude", "cpu", "memória", "memoria", "disco"]):
        cpu = system_info.get("cpu", {}).get("usage", 0)
        mem = system_info.get("memory", {}).get("percent", 0)
        disk = system_info.get("disk", {}).get("percent", 0)
        procs = system_info.get("processes", {}).get("total", 0)
        uptime = system_info.get("uptime", "?")
        return (
            f"📊 Status do sistema agora:\n"
            f"• CPU: {cpu:.1f}%\n"
            f"• Memória: {mem:.1f}%\n"
            f"• Disco: {disk:.1f}%\n"
            f"• Processos: {procs}\n"
            f"• Uptime: {uptime}\n"
            f"Tudo medido ao vivo, {username}. 👍"
        )

    if "webcam" in msg or "câmera" in msg or "camera" in msg:
        return (
            "🎥 Temos 30 webcams ao vivo no catálogo: Copacabana, Avenida Paulista, "
            "Times Square, Torre Eiffel, Shibuya, Monte Fuji e mais. Abre a aba Webcams "
            "e filtra por país ou categoria — cada cartão abre a câmera no site de origem."
        )

    if "fofa" in msg or "f22" in msg or "scan" in msg:
        return (
            "🎯 O F22 é o scanner de infraestrutura com FOFA. Ele precisa de login "
            "e das suas credenciais FOFA (aba F22 → Configurar FOFA). Sem credenciais, "
            "os 15 templates de busca continuam disponíveis para copiar a query."
        )

    if "código" in msg or "codigo" in msg or "programar" in msg or "python" in msg or "javascript" in msg:
        return (
            "💻 A aba IDE executa Python direto no servidor (com sandbox e bloqueio de "
            "padrões perigosos) e a análise de código local aponta formatação, linhas "
            "longas e boas práticas. Quer que eu analise algum trecho? Cola o código na IDE."
        )

    if "automação" in msg or "automacao" in msg or "regra" in msg or "alerta" in msg:
        return (
            "⚡ Na aba Auto você cria regras (ex.: CPU acima de 80% → notificar). "
            "As regras ficam salvas na sua conta e aparecem ali mesmo. Precisa de login."
        )

    if "ajuda" in msg or "help" in msg or "o que você faz" in msg or "o que voce faz" in msg or "comandos" in msg:
        return (
            "🤖 Eu sou a ARA, assistente do ARAOS 12. Em modo local eu consigo:\n"
            "• Mostrar o status do sistema (CPU, memória, disco, processos)\n"
            "• Listar as 30 webcams ao vivo\n"
            "• Explicar o F22 e os templates FOFA\n"
            "• Ajudar com código (IDE + análise local)\n"
            "• Lembrar nossas conversas desta sessão\n"
            "Configure a chave EMERGENT_LLM_KEY para liberar a IA completa (GPT-4o-mini)."
        )

    if any(w in msg for w in ["obrigado", "obrigada", "valeu", "show"]):
        return f"Por nada, {username}! 😊 Qualquer coisa, é só chamar."

    if any(w in msg for w in ["tchau", "adeus", "flw", "falou"]):
        return f"Até mais, {username}! 👋 O sistema continua monitorando por aqui."

    return (
        f"Entendi, {username}. Em modo local eu respondo melhor a perguntas sobre "
        "o sistema, webcams, F22 e código. Tenta perguntar, por exemplo: "
        "\"como está o sistema?\" ou \"quais webcams tem no Brasil?\" "
        "Para respostas abertas com IA, configure a chave EMERGENT_LLM_KEY."
    )


def local_code_review(code, language, analysis_type="general"):
    """Revisão determinística de código: formatação e boas práticas."""
    lines = code.split("\n")
    suggestions = []
    issues = []

    long_lines = [i + 1 for i, line in enumerate(lines) if len(line) > 100]
    if long_lines:
        issues.append(f"{len(long_lines)} linha(s) com mais de 100 caracteres: {long_lines[:5]}")
        suggestions.append("Quebre linhas longas para melhorar a leitura (limite sugerido: 100 colunas).")

    tab_lines = [i + 1 for i, line in enumerate(lines) if line.startswith("\t")]
    if tab_lines:
        issues.append(f"Indentação com tab em {len(tab_lines)} linha(s).")
        suggestions.append("Use espaços para indentar (4 espaços em Python, 2 em JavaScript).")

    if language.lower() == "python":
        if "print(" in code:
            issues.append("Uso de print() encontrado.")
            suggestions.append("Em código de produção, prefira o módulo logging em vez de print().")
        funcs = re.findall(r"^def (\w+)\(", code, re.M)
        no_doc = [f for f in funcs if not re.search(rf"def {f}\([^)]*\):\s*\n\s*\"\"\"", code)]
        if no_doc:
            issues.append(f"Funções sem docstring: {', '.join(no_doc[:5])}.")
            suggestions.append("Adicione docstrings curtas explicando o que cada função faz.")
        if "import os" in code and "os.system" in code:
            issues.append("os.system() é perigoso e foi bloqueado na execução.")
            suggestions.append("Use subprocess com lista de argumentos em vez de os.system().")

    if language.lower() == "javascript":
        if "var " in code:
            issues.append("Uso de var encontrado.")
            suggestions.append("Prefira const/let em vez de var.")
        if "==" in code and "===" not in code:
            issues.append("Comparação com == encontrada.")
            suggestions.append("Use === para evitar coerção de tipos inesperada.")

    todos = [i + 1 for i, line in enumerate(lines) if "TODO" in line or "FIXME" in line]
    if todos:
        issues.append(f"Marcadores TODO/FIXME nas linhas: {todos[:5]}.")
        suggestions.append("Resolva ou registre os TODOs antes de considerar o código pronto.")

    blank_runs = sum(1 for i in range(len(lines) - 2) if not lines[i].strip() and not lines[i + 1].strip())
    if blank_runs:
        issues.append("Blocos com mais de uma linha em branco seguida.")
        suggestions.append("Deixe no máximo uma linha em branco entre blocos.")

    summary = (
        f"Análise local ({language}, {analysis_type}): {len(lines)} linhas, "
        f"{len(code)} caracteres, {len(issues)} ponto(s) encontrado(s)."
    )
    if not issues:
        summary += " Nenhum problema de formatação ou boas práticas encontrado. 👍"

    return {
        "analysis": summary + ("\n\n" + "\n".join(f"• {s}" for s in suggestions) if suggestions else ""),
        "issues": issues,
        "metrics": {"lines": len(lines), "characters": len(code)},
    }


def local_code_assist(prompt, code_context, language):
    """Assistência local: revisão do contexto + orientação, sem LLM."""
    prompt_lower = (prompt or "").lower()
    if code_context:
        review = local_code_review(code_context, language)
        return {
            "response": (
                "Modo local: sem chave de LLM, eu reviso o código em vez de gerar com IA.\n\n"
                f"{review['analysis']}\n\n"
                "Se quiser geração com IA, configure EMERGENT_LLM_KEY e use a mesma aba."
            ),
            "language": language,
        }
    if "função" in prompt_lower or "funcao" in prompt_lower or "criar" in prompt_lower or "gerar" in prompt_lower:
        return {
            "response": (
                "Modo local: a geração de código com IA precisa da chave EMERGENT_LLM_KEY.\n"
                "Enquanto isso, a IDE executa Python e a análise local aponta formatação "
                "e boas práticas no seu código. Cola o trecho na IDE que eu reviso."
            ),
            "language": language,
        }
    return {
        "response": (
            "Modo local: posso revisar código e explicar o sistema. "
            "Para respostas abertas com IA, configure a chave EMERGENT_LLM_KEY."
        ),
        "language": language,
    }
