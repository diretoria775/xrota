/* XROTA · configuração
   Preencha SUPABASE_URL e SUPABASE_ANON_KEY depois de criar o banco (ver LEIA-ME.md).
   Sem eles o app funciona em "modo local": rotas, GPS, voz e mapas funcionam;
   veículos e ocorrências ficam só no aparelho. */
window.XR_CONFIG = {
  APP: 'XROTA',
  SLOGAN: 'Navegação inteligente. Caminhos sem limites.',

  // Banco de dados e login (Supabase)
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',

  // Roteamento (Valhalla). O servidor público da FOSSGIS serve para testes;
  // para milhares de usuários, use um servidor Valhalla próprio (ver LEIA-ME.md).
  VALHALLA_URL: 'https://valhalla1.openstreetmap.de',

  // Dados do OpenStreetMap (pavimento, restrições, postos, pedágios)
  OVERPASS_URL: 'https://overpass-api.de/api/interpreter',
  OVERPASS_RESERVAS: ['https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'],

  // Busca de endereços
  NOMINATIM_URL: 'https://nominatim.openstreetmap.org',
  PHOTON_URL: 'https://photon.komoot.io', // busca enquanto digita (gratuito, uso justo); trocar por servidor próprio no lançamento

  // Mapa (OpenFreeMap: OpenStreetMap em tiles vetoriais, sem chave). O tema escuro é
  // gerado pelo próprio app a partir do estilo Liberty, que é o mais completo e mantido.
  SAT_TILES: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', // trocar pela URL com chave do ArcGIS quando a conta for criada
  MAP_STYLES: ['https://tiles.openfreemap.org/styles/liberty', 'https://tiles.openfreemap.org/styles/bright'],

  // Trânsito em tempo real de provedor pago (TomTom, HERE…). Desligado: não conectar serviço pago sem autorização.
  TRAFFIC_PROVIDER: null,

  // Planos: a estrutura existe, mas sem cobrança. Enquanto false, todos os recursos ficam liberados.
  COBRANCA_ATIVA: false,

  // Mapa começa no Pará
  START: { lat: -3.75, lon: -54.6, zoom: 5.2 }
};
