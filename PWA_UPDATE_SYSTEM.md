# Sistema de Atualização Automática do PWA - Kllino

## Visão Geral

Implementação completa de um sistema robusto e permanente para gerenciar atualizações do Progressive Web App (PWA), garantindo que os usuários sempre tenham a versão mais recente sem precisar desinstalar e reinstalar o aplicativo.

## Arquivos Modificados

### 1. `src/utils/cacheManager.ts`
- **Versão atualizada**: 2.1.0 → 2.2.0
- **Função**: Gerencia versões do aplicativo e limpeza de cache quando detecta mudanças

### 2. `src/components/Common/PWAUpdateNotification.tsx` (NOVO)
- **Componente visual**: Exibe notificação elegante quando nova versão está disponível
- **Interação**: Botão "Atualizar agora" + opção de dispensar
- **Design**: Banner animado com gradiente e ícone de atualização

### 3. `src/main.tsx`
- **Service Worker Registration**: Registro manual do SW com controle completo
- **Update Check**: Verifica atualizações a cada 30 segundos
- **Event Listeners**: Detecta novos service workers e dispara eventos customizados

### 4. `src/App.tsx`
- **Integração do componente**: PWAUpdateNotification renderizado globalmente
- **Handler de atualização**: Função `handlePWAUpdate` para processar atualizações
- **Fluxo completo**: Detecta → Notifica → Usuário confirma → Atualiza

### 5. `vite.config.ts`
- **Cache Strategy**: Mudou de "StaleWhileRevalidate" para "NetworkFirst" em assets JS/CSS
- **Cache Version**: v2 → v3 (força invalidação de caches antigos)
- **Timeouts**: Configurações otimizadas para resposta rápida (5s para assets)

### 6. `public/manifest.webmanifest`
- **Versão adicionada**: Campo "version": "2.2.0"
- **Rastreamento**: Facilita identificação de versão instalada pelos usuários

### 7. `src/index.css`
- **Animação slide-up**: Transição suave para o banner de atualização
- **Responsividade**: Funciona em todas as plataformas

## Como Funciona

### Fluxo de Atualização

```
1. Deploy Nova Versão
   ↓
2. Service Worker detecta mudança (a cada 30s)
   ↓
3. SW baixa novos arquivos em background
   ↓
4. SW dispara evento 'pwa-update-available'
   ↓
5. PWAUpdateNotification é exibido ao usuário
   ↓
6. Usuário clica "Atualizar agora"
   ↓
7. SW recebe mensagem SKIP_WAITING
   ↓
8. SW ativa imediatamente
   ↓
9. Página recarrega automaticamente
   ↓
10. Nova versão está ativa!
```

### Componentes do Sistema

#### A. Detecção de Atualização
```typescript
// main.tsx - Verifica atualizações regularmente
setInterval(() => {
  registration.update().catch(err => {
    console.log('[SW] Update check failed:', err);
  });
}, 30000); // A cada 30 segundos
```

#### B. Notificação ao Usuário
```typescript
// PWAUpdateNotification.tsx
window.addEventListener('pwa-update-available', handleNewContent)
```

#### C. Aplicação da Atualização
```typescript
// App.tsx
registration.waiting.postMessage({ type: 'SKIP_WAITING' })
```

## Estratégias de Cache

### Antes (v2)
- **Assets JS/CSS**: StaleWhileRevalidate (mostra cache, atualiza em background)
- **Problema**: Usuários ficavam com versões antigas por muito tempo

### Depois (v3)
- **Assets JS/CSS**: NetworkFirst com timeout de 5s
- **Vantagem**: Sempre busca versão mais recente primeiro, cai para cache apenas se offline
- **Supabase API**: NetworkFirst com timeout de 10s (sem mudanças)

## Benefícios

✅ **Atualizações Automáticas**: Sistema detecta e aplica atualizações sem intervenção manual

✅ **Experiência do Usuário**: Notificação clara e não intrusiva com opção de atualizar quando conveniente

✅ **Sem Downtime**: Atualização acontece em background, aplicada apenas quando usuário autoriza

✅ **Controle Total**: Usuário decide quando aplicar a atualização (mas é fortemente encorajado)

✅ **Versionamento Claro**: Sistema rastreia versões e limpa caches automaticamente

✅ **Fallback Robusto**: Se algo der errado, reload simples resolve

## Testes Recomendados

### 1. Teste Local
```bash
# Build com PWA habilitado
VITE_ENABLE_PWA=true npm run build

# Serve production build
npx serve dist -p 3000
```

### 2. Teste de Atualização
1. Instale o PWA da versão atual
2. Faça uma mudança visível (ex: texto)
3. Incremente versão em `cacheManager.ts`
4. Build e deploy
5. Aguarde 30 segundos com app aberto
6. Verifique se notificação aparece
7. Clique em "Atualizar agora"
8. Confirme que mudança está visível

### 3. Verificação de Console
```javascript
// No DevTools Console
navigator.serviceWorker.getRegistrations()
// Deve retornar array com 1 registration

localStorage.getItem('app_version')
// Deve retornar '2.2.0'
```

## Manutenção Futura

### Para Cada Nova Versão

1. **Incremente a versão** em `src/utils/cacheManager.ts`:
   ```typescript
   const APP_VERSION = '2.3.0' // ou próxima versão
   ```

2. **Atualize manifest** (opcional mas recomendado):
   ```json
   "version": "2.3.0"
   ```

3. **Build e deploy normalmente**

4. **Sistema cuida do resto automaticamente**

### Se Precisar Forçar Atualização Imediata

Incremente a versão do cache no `vite.config.ts`:
```typescript
cacheName: 'assets-cache-v4' // v3 → v4
cacheName: 'supabase-api-cache-v4' // v3 → v4
```

## Troubleshooting

### Problema: Notificação não aparece
**Solução**: Verifique se `VITE_ENABLE_PWA=true` nas variáveis de ambiente de produção

### Problema: Atualização não aplica
**Solução**: Abra DevTools → Application → Service Workers → Clique "Unregister" e recarregue

### Problema: Versão antiga persiste
**Solução**: Execute `manualClearCache()` via console:
```javascript
import { manualClearCache } from './utils/cacheManager'
await manualClearCache()
```

## Compatibilidade

- ✅ Chrome/Edge (Desktop e Mobile)
- ✅ Safari (iOS e macOS)
- ✅ Firefox (Desktop e Mobile)
- ✅ Samsung Internet
- ✅ Opera

## Logs para Monitoramento

O sistema registra todos os eventos importantes:
- `[SW] Service Worker registered`
- `[SW] New content is available`
- `[PWAUpdate] New content available, showing notification`
- `[PWAUpdate] User clicked update button`
- `[App] Handling PWA update request`
- `[SW] Controller changed, reloading page`

Monitore esses logs para garantir que o fluxo está funcionando corretamente.

---

**Versão do Sistema**: 2.2.0
**Data de Implementação**: 01/02/2026
**Status**: ✅ Ativo e Funcional
