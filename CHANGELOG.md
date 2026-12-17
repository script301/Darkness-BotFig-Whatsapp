# Changelog

## 2.11.2
- **Painel: navegação 100% corrigida.** A troca de abas agora funciona instantaneamente com atualização da barra de endereços e suporte aos botões avançar/voltar do navegador.
- **Novo: Privado só para o dono.** Opção no painel para o bot ignorar mensagens de outras pessoas no privado, respondendo apenas ao dono (em grupos funciona normalmente).
- **Mensagem automática do privado (1× por dia).** Defina um texto no painel que o bot envia uma única vez por dia para cada pessoa que chamar no privado.
- **Pareamento total pelo painel:** Digite o número e receba o código de pareamento diretamente na web. Agora com popup de sucesso e redirecionamento automático ao conectar.
- **Botão "Limpar pasta auth" no Painel:** Permite apagar a sessão e reiniciar o processo de conexão direto pelo navegador se o pareamento travar.
- `!sf` e `!legenda` confirmam na hora com ✅ ao terminar, sem mensagens duplicadas.

## 2.11.1
- A ajuda de um comando só aparece quando pedida (`!sa -h` ou `!h sa`).
- Erros detalhados: explicações sobre vídeo sem áudio, mídia errada, fonte inexistente e links inválidos.
- Corrigido o `!sf` ao marcar figurinhas do próprio bot.
- Avisos de CPU e memória agora saem no grupo principal (configurável via `!av on/off`).

## 2.11.0
- Fuso horário de São Paulo como padrão (`!tz` para mudar).
- Novos modos de qualidade: `auto`, `alto`, `medio` e `low` (`!q`).
- Comandos de configuração via WhatsApp para o dono: `!alt`, `!bkp`, `!ck`, `!tz` e `!hora`.
- Fila de pedidos aprimorada com exibição de posição (1️⃣ 2️⃣ 3️⃣…).

## 2.10.1
- Menu redesenhado em seções para melhor leitura.
- Sistema de sincronização de áudio (`!sync +200/-150`).
- Modo de qualidade `minima` ultra leve para conexões lentas.

## 2.10.0
- Respostas via citação de mensagem em vez de reações simples para erros comuns.
- Comando `!pegaaudio` para extrair som de figurinhas existentes.
- Alerta de processador imediato.

## 2.9.0
- `!legendasa`: figurinha com legenda e som original do vídeo.
- Painel Web v2: interface roxa com cards, gráficos de produção e design responsivo.
- Diagnóstico detalhado de hardware e sensores na página de Dispositivo.
