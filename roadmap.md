# Roadmap

- [BLOQUEADO] Ativar o Lovable Cloud: o workspace está sem créditos.
- [CONCLUÍDO] Corrigir referências ausentes da chave pública e importação do tipo do bootstrap; typecheck da plataforma e `npm run build` passaram.
- [CONCLUÍDO] `npm run lint:ci` sem erros e seis testes de validação/seleção de chave pública aprovados.
- [BLOQUEADO] Concluir validação funcional do bootstrap: o runtime local não dispõe de chave pública válida para o projeto esperado. `/` respondeu 200 em mobile; `/entrar/loja` apresentou a tela global de erro. Não foi feito login nem publicação.
- [PENDENTE] Após disponibilizar a configuração pública válida no runtime, repetir home/login em mobile e desktop e o Quality Gate completo (`npm run check`).
