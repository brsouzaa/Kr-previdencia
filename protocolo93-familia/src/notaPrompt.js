import { SHOP_ITEMS } from './data.js';
export function buildNotaPrompt(hasImages, txt) {
  const catalog = Object.entries(SHOP_ITEMS).map(([id, it]) => `${id}: ${it.n}`).join('\n');
  return `Você lê notas fiscais de supermercado brasileiras (NFC-e/cupom). ${hasImages ? 'As fotos anexadas são da nota.' : 'Texto da nota abaixo.'}
Para cada item comprado, identifique o produto e associe a UM id do catálogo, ou null se não houver correspondência (ex.: produto de limpeza).
Catálogo (id: nome):
${catalog}
Quantidade total comprada do item:
- produtos por peso (carnes, frutas, legumes a granel): unidade "kg" com o peso da nota;
- produtos embalados com peso ou volume na descrição (ex.: IOGURTE 170G x6, LEITE 1L x12, ARROZ 5KG): some e use "g" ou "ml";
- ovos: unidade "un" com o total de ovos (bandeja de 30 = 30);
- produtos contados sem peso (maço, pé, unidade de fruta): "un".
Responda só com JSON, sem texto fora dele:
{"loja": string|null, "data": "AAAA-MM-DD"|null, "itens": [{"descricao": string, "id": string|null, "quantidade": number, "unidade": "kg"|"g"|"ml"|"l"|"un"}]}
${txt && txt.trim() ? `\nTexto da nota:\n${txt.trim().slice(0, 12000)}` : ''}`;
}
