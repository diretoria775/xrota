# XROTA · Navegação inteligente. Caminhos sem limites.

App de navegação GPS para carro, moto, caminhão, carreta, bitrem, rodotrem, prancha, ônibus e veículos especiais. Calcula três rotas (mais rápida, mais curta e mais segura) com as medidas do veículo, lê o pavimento trecho a trecho e evita estrada de terra.

Desenvolvimento · X DIGITAL · Inteligência Digital

## O que tem dentro

| Arquivo | Para que serve |
|---|---|
| `index.html`, `styles.css`, `app.js` | O app (mapa, GPS, voz, rotas, comunidade, offline, conta) |
| `engine.js` | Motor de rotas: Valhalla + leitura do OpenStreetMap |
| `config.js` | Endereços dos servidores e chaves do Supabase |
| `admin.html`, `admin.js` | Painel administrativo |
| `supabase/schema.sql` | Banco de dados completo (PostgreSQL + PostGIS + segurança) |
| `sw.js`, `manifest.webmanifest` | Instalar no celular e abrir sem internet |
| `capacitor.config.json` | Base para gerar os apps de Android e iOS |
| `assets/` | Logomarca X e ícones do app |

## Como a rota é escolhida

1. O app pede ao **Valhalla** as rotas com o perfil do veículo: altura, largura, comprimento, peso, peso por eixo, eixos, carga perigosa. Carro usa o perfil `auto`, moto `motorcycle`, ônibus `bus`, pesados e especiais `truck`.
2. Com "Evitar estrada de terra" ligado, o pedido já sai com `exclude_unpaved` (o Valhalla não usa via sem pavimento no meio do caminho). Se não existir caminho assim, o app calcula sem a restrição e **avisa antes de iniciar**.
3. Cada rota é lida trecho a trecho (`trace_attributes`) e cada via é conferida no **OpenStreetMap** (Overpass): pavimento (`surface`, `tracktype`, `smoothness`), limites (`maxweight`, `maxaxleload`, `maxheight`, `maxwidth`, `maxlength`), proibição para pesados (`hgv`), pontes, vau, balsa, pedágio e limite de velocidade.
4. Rota que passa por limite menor que o veículo é **descartada** e não é oferecida.
5. Cores no mapa: verde asfalto, azul pavimentada, amarelo terra, vermelho crítico, **cinza sem dados**. Trecho sem tag de pavimento nunca é chamado de asfalto; a rota recebe o selo "Não verificada".
6. A rota mais segura é a de menor pontuação: tempo + terra + trechos críticos + trechos sem dados em vias vicinais + ocorrências da comunidade no caminho.

Também entram: subidas e descidas acima de 7% (relevo do Valhalla), curvas fechadas, postos, restaurantes, áreas de descanso, praças de pedágio, balanças e fiscalização ao longo da rota, consumo e custo estimado (com o consumo do veículo e o preço informado).

## Ligar o banco de dados (Supabase)

1. Criar um projeto no Supabase (plano gratuito serve para começar).
2. No SQL Editor, colar e rodar `supabase/schema.sql` inteiro. Pode rodar de novo sem estragar nada.
3. Em Authentication > URL Configuration, colocar o endereço do site em Site URL (para os links de confirmação e de recuperação de senha).
4. Em Project Settings > API, copiar a URL e a chave `anon` para `SUPABASE_URL` e `SUPABASE_ANON_KEY` no `config.js`.
5. Criar a sua conta pelo app e rodar no SQL Editor:
   `update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'SEU_EMAIL');`
6. O painel fica em `/admin.html`.

Sem o Supabase o app funciona em modo local: rotas, mapa, GPS, voz e offline funcionam; veículos, viagens e relatos ficam só no aparelho.

Segurança no banco: cada motorista só vê e altera os próprios veículos e viagens; relatos são públicos para leitura; a validade do relato é definida pelo servidor; papel, plano e bloqueio só o administrador altera; usuário bloqueado não consegue reportar nem votar.

## Publicar

É um site estático: Vercel, Netlify ou qualquer hospedagem com HTTPS. GPS, instalação no celular e modo offline exigem HTTPS.

## Lojas de aplicativos (Android e iOS)

O app já é instalável pelo navegador (PWA). Para as lojas, o caminho mais curto é o Capacitor, reaproveitando este código:

```
npm i @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios @capacitor/geolocation
mkdir www && cp -r index.html styles.css app.js engine.js config.js sw.js manifest.webmanifest assets www/
npx cap add android && npx cap add ios && npx cap sync
```

Para navegar com a tela apagada ou o app em segundo plano é preciso o plugin de localização em segundo plano e as permissões de cada loja. Conta Google Play (taxa única) e Apple Developer (anual) ficam por sua conta.

## Para milhares de usuários

Os servidores públicos usados hoje (Valhalla da FOSSGIS, Overpass, Nominatim) servem para testes e uso pequeno. Para escala:

- **Valhalla próprio** com o recorte do Brasil (Geofabrik). Um servidor com 16 GB de RAM atende o país.
- **Overpass próprio** ou, melhor, uma tabela de pavimento e restrições no PostGIS gerada do mesmo recorte e atualizada toda semana.
- **Nominatim próprio** ou provedor de busca com contrato.
- Mapa: OpenFreeMap é livre e sem chave; para garantia de serviço, hospedar os tiles (o OpenFreeMap publica o arquivo completo).
- Supabase no plano pago, com o app já usando a função `ocorrencias_na_area` por região.

Basta trocar os endereços no `config.js`.

## Limites honestos desta versão

- **Pavimento:** depende do que está cadastrado no OpenStreetMap. No interior do Pará muita estrada não tem a tag; por isso o selo "Não verificada" vai aparecer bastante. Os relatos "Estrada de terra" da comunidade ajudam, e o próximo passo é cruzar com o SNV do DNIT (rodovias federais pavimentadas ou não).
- **Trânsito em tempo real:** hoje vem só dos relatos "Trânsito intenso". Provedor pago (TomTom, HERE) não foi ligado, conforme a regra de não conectar serviço pago sem autorização.
- **Pedágio:** mostra onde há praça, mas não o valor; não existe base aberta confiável de tarifas por eixo.
- **Offline:** mapa da área baixada, rota salva, GPS, voz e alertas funcionam sem internet. Recalcular a rota precisa de internet. Roteamento 100% offline exige o app nativo com o Valhalla embarcado.
- **AET:** o app avisa quando as medidas passam do padrão, mas não emite nem consulta autorização especial.
- **Cobrança:** planos Gratuito, Premium e Profissional estão no cadastro, mas a cobrança está desligada (`COBRANCA_ATIVA: false`) e todos os recursos ficam liberados.

## Testado

- Motor: decodificação de rota, encaixe do GPS na rota, leitura de medidas (m, t, kg, pés), classificação de pavimento e restrições.
- App completo num navegador com servidores simulados: cadastro de prancha (soma de altura e peso), três rotas, descarte de rota com ponte de 20 t para prancha de 55 t, selo "Não verificada", aviso antes de sair, navegação com manobra e distância, relato de atolamento, registro da viagem.
- Banco: `schema.sql` rodado duas vezes em PostgreSQL 16 + PostGIS; segurança por usuário, validade do relato pelo servidor, 3 votos "não está mais lá" encerram o relato, bloqueio de usuário, indicadores do painel.
- Ainda falta: teste com os servidores reais e GPS de verdade na estrada.
