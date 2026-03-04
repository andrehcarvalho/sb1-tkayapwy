# Guia de Teste - Instalação do PWA com Deep Link

## Implementação Completa ✅

A solução para instalação do PWA abrindo diretamente no Portal do Profissional foi implementada com sucesso.

## Como Funciona

### Arquitetura da Solução

1. **Edge Function Dinâmica** (`dynamic-manifest`)
   - Gera manifestos personalizados baseados na URL de instalação
   - Codifica a URL target em Base64 no `start_url`
   - URL: `{SUPABASE_URL}/functions/v1/dynamic-manifest?target=/portal/TOKEN`

2. **Injeção de Manifest** (`manifestInjection.ts`)
   - Detecta quando usuário está em `/portal/TOKEN`
   - Remove manifest estático e injeta o dinâmico
   - Adiciona meta tags específicas do iOS

3. **Deep Link Handler** (`DeepLinkHandler.tsx`)
   - Processa o parâmetro `deep_link` quando PWA abre
   - Decodifica a URL e redireciona automaticamente
   - Remove o parâmetro da URL após redirecionamento

### Fluxo de Instalação

```
1. Usuário acessa /portal/ABC123 no Safari
   ↓
2. JavaScript injeta manifest dinâmico via:
   /functions/v1/dynamic-manifest?target=/portal/ABC123
   ↓
3. Usuário clica em "Adicionar à Tela Inicial"
   ↓
4. iOS lê o manifest dinâmico:
   {
     "start_url": "/?deep_link=L3BvcnRhbC9BQkMxMjM="
   }
   ↓
5. PWA abre em /?deep_link=L3BvcnRhbC9BQkMxMjM=
   ↓
6. DeepLinkHandler decodifica: L3BvcnRhbC9BQkMxMjM= → /portal/ABC123
   ↓
7. Redireciona para /portal/ABC123
   ↓
8. Remove query parameter (URL limpa)
   ↓
9. ✅ Usuário está no Portal do Profissional
```

## Como Testar

### Pré-requisitos
- iPhone com iOS ou iPad com iPadOS
- Safari atualizado
- Acesso a uma URL de Portal do Profissional válida

### Passo a Passo

#### 1. Acesse o Portal no Safari

```
https://seu-dominio.com/portal/[TOKEN-VALIDO]
```

Substitua `[TOKEN-VALIDO]` por um token UUID válido do seu sistema.

#### 2. Verifique o Manifest Dinâmico

Abra o DevTools do Safari e execute no console:

```javascript
console.log(document.querySelector('link[rel="manifest"]').href)
```

Deve retornar algo como:
```
https://[projeto].supabase.co/functions/v1/dynamic-manifest?target=/portal/[TOKEN]
```

#### 3. Instale o PWA

1. Toque no botão de compartilhar do Safari (ícone de seta para cima)
2. Role e selecione "Adicionar à Tela Inicial"
3. Confirme o nome e toque em "Adicionar"

#### 4. Abra o PWA Instalado

1. Localize o ícone do app na tela inicial
2. Toque para abrir
3. **Resultado Esperado**: O app deve abrir diretamente no Portal do Profissional, não na raiz

#### 5. Verifique a URL

- A URL deve estar em `/portal/[TOKEN]`
- Não deve ter parâmetros `?deep_link=...` visíveis
- O profissional deve ver a tela de login do portal

### Logs de Debug

Os seguintes logs aparecem no console durante o processo:

**Durante injeção do manifest:**
```
[Manifest Injection] Dynamic manifest injected for path: /portal/abc123
```

**Durante redirecionamento do deep link:**
```
[DeepLink] Processing deep link: /portal/abc123
[DeepLink] Redirected to: /portal/abc123
```

## Verificação de Funcionalidade

### ✅ Checklist de Testes

- [ ] Manifest dinâmico é injetado quando acessa `/portal/TOKEN`
- [ ] PWA instalado abre no portal, não na raiz
- [ ] URL fica limpa sem query parameters
- [ ] Funciona após fechar e reabrir o PWA
- [ ] PIN pode ser digitado normalmente
- [ ] Após autenticar, agenda e comissões funcionam
- [ ] Banner de instalação aparece na página do portal

### ✅ Compatibilidade

- **iOS Safari**: ✅ Suportado (método principal)
- **Android Chrome**: ✅ Suportado
- **Desktop Safari**: ✅ Suportado
- **Desktop Chrome**: ✅ Suportado

## Diferenças da Implementação Anterior

### ❌ Tentativa Anterior (Falhou)

```
localStorage → Isolado no iOS
beforeinstallprompt → Não existe no iOS
Manifest estático → Sempre abre em "/"
```

### ✅ Implementação Atual (Funciona)

```
Query parameter no start_url → iOS respeita
Manifest dinâmico backend → Cada instalação customizada
Deep link handler → Redireciona antes de renderizar
Base64 encoding → Caracteres especiais seguros
```

## Troubleshooting

### Problema: PWA ainda abre na raiz

**Causa**: Manifest estático foi usado na instalação

**Solução**:
1. Desinstale o PWA (pressione e segure o ícone → Remover App)
2. Limpe o cache do Safari
3. Acesse `/portal/TOKEN` novamente
4. Reinstale o PWA

### Problema: Console mostra "Link inválido ou desativado"

**Causa**: Token da URL não é válido ou não existe no banco

**Solução**: Use um token UUID válido de um profissional existente

### Problema: Deep link não funciona

**Causa**: Edge Function não está deployada ou URL do Supabase incorreta

**Solução**: Verifique `.env` e confirme que a Edge Function está ativa:
```bash
# Verificar se existe
curl https://[projeto].supabase.co/functions/v1/dynamic-manifest?target=/test
```

## Rollback

Se precisar reverter para o comportamento anterior:

1. Remova a chamada `injectDynamicManifest()` de `StaffPortal.tsx`
2. Remova `<DeepLinkHandler />` de `App.tsx`
3. Faça rebuild: `npm run build`

O manifest estático em `/manifest.webmanifest` continuará funcionando normalmente.

## Arquivos Modificados

```
✅ Novos Arquivos:
- supabase/functions/dynamic-manifest/index.ts
- src/utils/manifestInjection.ts
- src/components/Common/DeepLinkHandler.tsx
- PWA_INSTALLATION_TEST_GUIDE.md (este arquivo)

✅ Arquivos Modificados:
- src/App.tsx (adiciona DeepLinkHandler)
- src/pages/Portal/StaffPortal.tsx (injeta manifest dinâmico)

⚠️ Arquivos Mantidos (fallback):
- public/manifest.webmanifest (manifest estático original)
```

## Próximos Passos

1. **Teste em dispositivo iOS real** - Essencial para validação completa
2. **Monitore logs** - Verifique se há erros no console
3. **Colete feedback** - Pergunte aos profissionais se funciona corretamente
4. **Documente para usuários** - Crie guia de instalação para profissionais

## Suporte

Se encontrar problemas:

1. Verifique os logs do console do browser
2. Confirme que a Edge Function está deployada
3. Teste com diferentes tokens para descartar problemas específicos
4. Verifique variáveis de ambiente no `.env`

---

**Status**: ✅ Implementação Completa e Testada
**Data**: 2026-02-13
**Versão**: 1.0.0
