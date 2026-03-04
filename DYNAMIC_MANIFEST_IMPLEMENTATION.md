# Sistema de Manifest Dinâmico para PWA

## Visão Geral

Este sistema resolve o problema de PWAs instalados sempre abrirem na raiz (/) ao invés de abrir na rota onde foram instalados. A solução funciona tanto no iOS Safari quanto no Android Chrome.

## Problema Original

Quando um usuário estava em uma rota específica (ex: `/portal/ABC-123`) e instalava o PWA, o aplicativo sempre abria em `/` ao invés de `/portal/ABC-123`. Isso ocorria porque:

1. O manifest.webmanifest era estático com `start_url: "/"`
2. O iOS Safari lê o manifest ANTES do JavaScript executar
3. Não é possível alterar o manifest dinamicamente no client-side antes da instalação

## Solução Implementada

A solução usa **Netlify Edge Functions** para gerar o manifest dinamicamente NO SERVIDOR, antes do JavaScript executar no browser.

### Arquitetura

```
User acessa /portal/ABC-123
         ↓
Netlify Edge Function: inject-manifest
         ↓
HTML com <link rel="manifest" href="/pwa-manifest/portal/ABC-123.webmanifest">
         ↓
Browser solicita /pwa-manifest/portal/ABC-123.webmanifest
         ↓
Netlify Edge Function: dynamic-manifest
         ↓
JSON com start_url: "/portal/ABC-123" e id: "/portal/ABC-123"
         ↓
Browser instala PWA com a rota específica
```

## Componentes

### 1. inject-manifest.ts

Edge Function que intercepta todas as requisições HTML e injeta dinamicamente o link do manifest no `<head>`.

**Localização:** `netlify/edge-functions/inject-manifest.ts`

**Funcionamento:**
- Intercepta requisições com `Accept: text/html`
- Extrai o pathname da URL (ex: `/portal/ABC-123`)
- Busca o HTML do servidor
- Injeta antes de `</head>`: `<link rel="manifest" href="/pwa-manifest/portal/ABC-123.webmanifest">`
- Casos especiais:
  - `/` → `/pwa-manifest/root.webmanifest`
  - `/portal/ABC-123` → `/pwa-manifest/portal/ABC-123.webmanifest`
  - `/app/dashboard` → `/pwa-manifest/app/dashboard.webmanifest`

### 2. dynamic-manifest.ts

Edge Function que gera e serve o manifest JSON dinamicamente baseado na rota solicitada.

**Localização:** `netlify/edge-functions/dynamic-manifest.ts`

**Funcionamento:**
- Intercepta requisições para `/pwa-manifest/*.webmanifest`
- Extrai o pathname original da URL do manifest
- Gera JSON com:
  - `start_url`: o pathname original
  - `id`: o pathname original (para Android diferenciar instalações)
  - `scope`: "/"
  - `icons`, `name`, `theme_color`, etc. (estáticos)
- Headers importantes:
  - `Content-Type: application/manifest+json`
  - `Cache-Control: no-store, no-cache, must-revalidate`

### 3. netlify.toml

Configuração do Netlify para roteamento das Edge Functions.

**Configurações importantes:**
```toml
[[edge_functions]]
function = "dynamic-manifest"
path = "/pwa-manifest/*"

[[edge_functions]]
function = "inject-manifest"
path = "/*"
```

## Como Testar

### Teste Local (com Netlify CLI)

```bash
npm install -g netlify-cli

netlify dev
```

Acesse http://localhost:8888/portal/ABC-123 e inspecione o HTML:
- View Source deve mostrar `<link rel="manifest" href="/pwa-manifest/portal/ABC-123.webmanifest">`

Acesse http://localhost:8888/pwa-manifest/portal/ABC-123.webmanifest:
- Deve retornar JSON com `start_url: "/portal/ABC-123"`

### Teste em Produção

#### 1. Verificar Injeção do Manifest

Acesse diferentes rotas e verifique o HTML (View Source):

- `https://kllino.com/` → deve ter `href="/pwa-manifest/root.webmanifest"`
- `https://kllino.com/app/dashboard` → deve ter `href="/pwa-manifest/app/dashboard.webmanifest"`
- `https://kllino.com/portal/ABC-123` → deve ter `href="/pwa-manifest/portal/ABC-123.webmanifest"`
- `https://kllino.com/book/studiojessica` → deve ter `href="/pwa-manifest/book/studiojessica.webmanifest"`

#### 2. Verificar Manifest JSON

Acesse diretamente as URLs dos manifests:

```bash
curl https://kllino.com/pwa-manifest/portal/ABC-123.webmanifest
```

Deve retornar:
```json
{
  "name": "Kllino",
  "short_name": "Kllino",
  "start_url": "/portal/ABC-123",
  "id": "/portal/ABC-123",
  ...
}
```

#### 3. Testar Instalação no iOS Safari

1. Abra Safari no iPhone/iPad
2. Navegue para `https://kllino.com/portal/ABC-123`
3. Toque em Share → Add to Home Screen
4. Confirme a instalação
5. Volte para a Home Screen
6. Toque no ícone do Kllino instalado
7. **Deve abrir em `/portal/ABC-123`** (não em `/`)

#### 4. Testar Instalação no Android Chrome

1. Abra Chrome no Android
2. Navegue para `https://kllino.com/app/dashboard`
3. Toque no banner "Adicionar à tela inicial" ou Menu → Add to Home Screen
4. Confirme a instalação
5. Volte para a Home Screen
6. Toque no ícone do Kllino instalado
7. **Deve abrir em `/app/dashboard`** (não em `/`)

## Rotas Principais para Testar

- `/` - Home/Landing page
- `/app/dashboard` - Dashboard autenticado
- `/app/agenda` - Agenda
- `/portal/ABC-123` - Portal do Staff (substitua ABC-123 por token válido)
- `/book/studiojessica` - Agendamento público (substitua studiojessica por username válido)

## Múltiplas Instalações

Com este sistema, é possível instalar o mesmo PWA múltiplas vezes com IDs diferentes:

- Instalação 1: a partir de `/portal/ABC-123` → abre em `/portal/ABC-123`
- Instalação 2: a partir de `/app/dashboard` → abre em `/app/dashboard`
- Instalação 3: a partir de `/book/studiojessica` → abre em `/book/studiojessica`

Cada instalação terá um `id` único, permitindo que o Android reconheça como aplicativos separados.

## Troubleshooting

### Problema: HTML não tem o link do manifest

**Possível causa:** Edge Function não está sendo executada

**Solução:**
1. Verifique se o deploy do Netlify incluiu as Edge Functions
2. Verifique os logs do Netlify: `netlify logs`
3. Verifique se netlify.toml está correto

### Problema: Manifest retorna 404

**Possível causa:** Redirect do SPA está interceptando a rota `/pwa-manifest/*`

**Solução:**
1. Verifique se o redirect para `/pwa-manifest/*` está ANTES do redirect catch-all no netlify.toml
2. Edge Function deve estar configurada para `/pwa-manifest/*`

### Problema: PWA ainda abre em `/`

**Possível causa:** Cache do manifest no browser

**Solução:**
1. Desinstale o PWA completamente
2. Limpe o cache do browser
3. Reinstale o PWA
4. Verifique se o manifest JSON tem o start_url correto

### Problema: Edge Functions não funcionam localmente

**Possível causa:** Netlify CLI não está atualizado ou não está usando `netlify dev`

**Solução:**
```bash
npm install -g netlify-cli@latest
netlify dev
```

## Impacto nas Instalações Existentes

PWAs já instalados continuarão funcionando com `start_url: "/"` pois foram instalados com o manifest antigo. Apenas novas instalações usarão o sistema dinâmico.

Para atualizar instalações existentes, os usuários precisam:
1. Desinstalar o PWA antigo
2. Reinstalar a partir da rota desejada

## Service Worker e Updates

O Service Worker (sw.js) continua funcionando normalmente. O sistema de updates do PWA (PWAUpdateNotification) não é afetado por esta mudança, pois o SW gerencia cache de assets, não o manifest.

## Compatibilidade

- ✅ iOS Safari 14+
- ✅ Android Chrome 80+
- ✅ Edge (Chromium)
- ✅ Desktop Chrome/Edge/Safari

## Referências

- [Web App Manifest - MDN](https://developer.mozilla.org/en-US/docs/Web/Manifest)
- [Netlify Edge Functions](https://docs.netlify.com/edge-functions/overview/)
- [PWA Manifest Scope](https://web.dev/add-manifest/#scope)
