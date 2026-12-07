import type { ImageSourcePropType } from 'react-native';
import type { ProductReview } from '../components/ProductReviews';
import type { User } from './localCommunity';

export const categories = ['Artesanato', 'Gastronomia'] as const;
export type Category = typeof categories[number];
export type PurchaseIntent = 'personal' | 'event';
export type EventOffer = 'cakes' | 'trays' | 'kits' | 'lunches' | 'souvenirs';

// Optional commercial facts must come from the seller, never from example copy.
export type Product = {
 id: string; name: string; price: string; owner: string; ownerEmail?: string;
 image?: string | ImageSourcePropType; reviews?: ProductReview[]; category?: Category;
 demonstration?: boolean;
 saleUnit?: 'fatia' | 'unidade' | 'bolo inteiro' | 'peça' | 'conjunto' | 'bandeja' | 'kit' | 'travessa' | 'pessoa' | 'lote';
 priceOnRequest?: boolean;
 pickupPlace?: string; serves?: number; slices?: number; availableOn?: string;
 orderDeadline?: string; deliveryTerms?: string; dimensions?: string; length?: string;
 models?: string[]; flavors?: string[]; composition?: string;
 photos?: { uri: string; caption: string }[];
 eventOffer?: EventOffer; unitsPerSale?: number; minimumOrder?: number; orderMultiple?: number;
 capacity?: number;
};
export type FairEvent = {
 id?: string; title: string; date: string; place: string; cancelled?: boolean;
 startsAt?: string; participantEmails?: string[];
 pickups?: { productId: string; sellerEmail: string; confirmed: boolean }[];
};
export type PurchaseContext = {
 intent: PurchaseIntent; date?: string; participants?: number;
 fair?: { id: string; title: string; startsAt: string; place: string };
};

const featuredCopy = [
 { id: 'demo-bolsa', name: 'Bolsa de palha trançada', owner: 'Maria Firmina', category: 'Artesanato',
  headline: 'Vista o básico. Deixe a bolsa fazer o resto.',
  description: 'O trançado de Maria Firmina dá textura até à combinação de jeans e camiseta.', button: 'Quero essa bolsa' },
 { id: 'demo-bolo', name: 'Bolo de macaxeira', owner: 'Rita Costa', category: 'Gastronomia',
  headline: 'Passe o café. A melhor parte da mesa é o bolo da Rita.',
  description: 'Casquinha dourada, uma fatia generosa e aquela vontade de cortar só mais um pedaço.', button: 'Encomendar meu bolo' },
 { id: 'demo-colares', name: 'Colares de sementes', owner: 'Lúcia Santos', category: 'Artesanato',
  headline: 'Camiseta branca. Colar de sementes. Look pronto.',
  description: 'Escolha o desenho de Lúcia Santos que você vai querer usar primeiro.', button: 'Escolher meu colar' },
] as const;

export function productCopy(product: Product) {
 return featuredCopy.find(item => item.id === product.id ||
  (product.id.startsWith('legacy-') && item.name === product.name && item.owner === product.owner));
}
export function isDemonstration(product: Product) {
 return product.demonstration === true || product.ownerEmail === 'empreendedora@firmina.app' || product.id.startsWith('demo-') ||
  (product.id.startsWith('legacy-') && Boolean(productCopy(product) ||
   (product.name === 'Doce de buriti' && product.owner === 'Rita Costa')));
}
export function productCategory(product: Product): Category | undefined {
 return product.category ?? productCopy(product)?.category ??
  (product.id === 'demo-doce' || (isDemonstration(product) && product.name === 'Doce de buriti') ? 'Gastronomia' : undefined);
}
export function productSeller(product: Product, accounts: readonly User[]) {
 const sellers = accounts.filter(account => account.role === 'empreendedora');
 if (product.ownerEmail) return sellers.find(account => account.email === product.ownerEmail);
 const matches = sellers.filter(account => account.name === product.owner);
 return matches.length === 1 ? matches[0] : undefined;
}
export function balancedHighlights(products: Product[]) {
 const eligible = products.filter(product => !isDemonstration(product) || Boolean(productCopy(product)));
 const grouped = categories.map(category => eligible.filter(product => productCategory(product) === category)
  .sort((a, b) => Number(isDemonstration(a)) - Number(isDemonstration(b))).slice(0, 2));
 return [grouped[0][0], grouped[1][0], grouped[0][1], grouped[1][1]].filter((product): product is Product => Boolean(product));
}

export const occasionHeadings = {
 personal: { Artesanato: 'Escolha a peça que vai com você.', Gastronomia: 'O que vai acompanhar o café de hoje?' },
 company: { Artesanato: 'Presentes e peças para a sua empresa.', Gastronomia: 'Um café diferente para a equipe.' },
 event: { Artesanato: 'O que seus convidados vão levar para casa?', Gastronomia: 'Quantas pessoas vêm para a reunião?' },
};
export const eventOfferCopy: Record<EventOffer, string> = {
 cakes: 'Quantas pessoas vêm para o café? Escolha o bolo pelo número de fatias.',
 trays: 'Monte a bandeja da reunião.',
 kits: 'Um kit por participante. Escolha quantos vão à reunião.',
 lunches: 'Receba seus convidados com um almoço maranhense.',
 souvenirs: 'Lembranças para seus convidados.',
};
export function suitableForEvent(product: Product) {
 if (isDemonstration(product)) return false;
 if (productCategory(product) === 'Artesanato') return product.eventOffer === 'souvenirs' &&
  product.saleUnit === 'lote' && positiveInteger(product.unitsPerSale);
 return productCategory(product) === 'Gastronomia' && Boolean(product.eventOffer && product.eventOffer !== 'souvenirs');
}
export function prioritizeEventOffers(products: Product[]) {
 const order: EventOffer[] = ['cakes', 'trays', 'kits', 'lunches', 'souvenirs'];
 const regionalCake = (product: Product) => product.eventOffer === 'cakes' && /macaxeira|tapioca|milho/i.test(product.name);
 return [...products].sort((a, b) => order.indexOf(a.eventOffer!) - order.indexOf(b.eventOffer!) ||
  Number(regionalCake(b)) - Number(regionalCake(a)));
}
export function positiveInteger(value: unknown): value is number {
 return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}
export function participantCount(value: string) {
 const count = /^\d+$/.test(value.trim()) ? Number(value) : NaN;
 return positiveInteger(count) ? count : undefined;
}
export function eventDate(value: string, now = new Date()) {
 const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
 if (!match) return undefined;
 const [, day, month, year] = match;
 const date = new Date(Number(year), Number(month) - 1, Number(day));
 const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
 if (date.getFullYear() !== Number(year) || date.getMonth() !== Number(month) - 1 ||
  date.getDate() !== Number(day) || date < today) return undefined;
 return year + '-' + month + '-' + day;
}
export function displayDate(date: string) {
 return date.slice(0, 10).split('-').reverse().join('/');
}
export function priceValue(price: string) {
 const value = price.trim();
 if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value) && !/^\d+\.\d{1,2}$/.test(value)) return undefined;
 const normalized = value.includes(',') || /^\d{1,3}(?:\.\d{3})+$/.test(value) ? value.replace(/\./g, '').replace(',', '.') : value;
 const amount = Number(normalized);
 return Number.isFinite(amount) && amount >= 0 ? amount : undefined;
}
export function money(value: number) {
 return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
// Participants are not sale units. Convert only when the seller defines the yield/unit.
export function eventEstimate(product: Product, participants?: number) {
 if (!positiveInteger(participants) || !product.saleUnit || product.priceOnRequest || isDemonstration(product)) return undefined;
 const price = priceValue(product.price);
 const perSale = productCategory(product) === 'Artesanato' ? product.unitsPerSale :
  product.saleUnit === 'pessoa' || product.saleUnit === 'kit' ? 1 : product.serves;
 if (price === undefined || !positiveInteger(perSale)) return undefined;
 const minimum = product.minimumOrder ?? 1;
 const multiple = product.orderMultiple ?? 1;
 if (!positiveInteger(minimum) || !positiveInteger(multiple)) return undefined;
 const quantity = Math.ceil(Math.max(Math.ceil(participants / perSale), minimum) / multiple) * multiple;
 if (!Number.isSafeInteger(quantity) || (product.capacity !== undefined && (!positiveInteger(product.capacity) || quantity > product.capacity))) return undefined;
 const totalCents = Math.round(price * 100) * quantity;
 return Number.isSafeInteger(totalCents) ? { quantity, total: totalCents / 100 } : undefined;
}
export function practicalFacts(product: Product) {
 return [
  product.pickupPlace && 'Retirada: ' + product.pickupPlace,
  positiveInteger(product.serves) && 'Serve ' + product.serves + (product.serves === 1 ? ' pessoa' : ' pessoas'),
  positiveInteger(product.slices) && 'Rende ' + product.slices + (product.slices === 1 ? ' fatia' : ' fatias'),
  product.availableOn && 'Disponibilidade informada: ' + product.availableOn,
  product.orderDeadline,
 ].filter((fact): fact is string => typeof fact === 'string' && fact.length > 0);
}
export function pickupProducts(event: FairEvent, products: Product[], accounts: readonly User[], now = new Date()) {
 // A display date without year/time zone is not a confirmed future date.
 if (!event.id || event.cancelled || !event.startsAt || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/.test(event.startsAt) ||
  eventDate(displayDate(event.startsAt), new Date(0)) !== event.startsAt.slice(0, 10) || !Number.isFinite(Date.parse(event.startsAt)) || Date.parse(event.startsAt) <= now.getTime()) return [];
 return products.filter(product => !isDemonstration(product) && event.pickups?.some(link => link.confirmed &&
  link.productId === product.id && link.sellerEmail === productSeller(product, accounts)?.email &&
  event.participantEmails?.includes(link.sellerEmail)));
}
const unitPlurals: Record<NonNullable<Product['saleUnit']>, string> = {
 fatia: 'fatias', unidade: 'unidades', 'bolo inteiro': 'bolos inteiros', peça: 'peças', conjunto: 'conjuntos',
 bandeja: 'bandejas', kit: 'kits', travessa: 'travessas', pessoa: 'pessoas', lote: 'lotes',
};
export function unitCount(quantity: number, unit: NonNullable<Product['saleUnit']>) {
 return quantity + ' ' + (quantity === 1 ? unit : unitPlurals[unit]);
}
export function sellerFirstName(seller?: User) {
 return seller?.name.split(' ')[0] || 'a empreendedora';
}
export function inquiryDraft(product: Product, seller: User, context: PurchaseContext) {
 const name = '"' + product.name + '"';
 let draft = 'Oi, ' + sellerFirstName(seller) + '! Vi ' + name + (product.priceOnRequest
  ? ' no Firmina e quero saber o preço.'
  : ' (R$ ' + product.price + (product.saleUnit ? ' por ' + product.saleUnit : '') + ') no Firmina e quero encomendar.');
 if (context.intent === 'event') {
  if (context.date || context.participants) {
   draft += ' É para um evento' + (context.date ? ' no dia ' + displayDate(context.date) : '') +
    (context.participants ? ', com ' + context.participants + (context.participants === 1 ? ' pessoa' : ' pessoas') : '') + '.';
  }
  const estimate = eventEstimate(product, context.participants);
  if (estimate && product.saleUnit) draft += ' Pelas minhas contas, seriam ' + unitCount(estimate.quantity, product.saleUnit) + ', cerca de ' + money(estimate.total) + '.';
 }
 if (context.fair) {
  draft += ' Quero retirar na ' + context.fair.title + ', em ' + displayDate(context.fair.startsAt) + ', na ' + context.fair.place + '.';
  return draft + ' Você confirma a retirada? Como combinamos o pagamento?';
 }
 return draft + ' Você consegue fazer? Como combinamos pagamento e entrega?';
}

// ---- Product form (seller) ----
export type ProductFormValues = {
 category?: Category; name: string; price: string; priceOnRequest: boolean; saleUnit?: NonNullable<Product['saleUnit']>;
 forEvents: boolean; eventOffer?: EventOffer; serves: string; unitsPerSale: string;
 minimumOrder: string; capacity: string; leadDays: string;
};
export const saleUnitsByCategory: Record<Category, NonNullable<Product['saleUnit']>[]> = {
 Gastronomia: ['unidade', 'fatia', 'bolo inteiro', 'bandeja', 'kit', 'travessa', 'pessoa'],
 Artesanato: ['peça', 'unidade', 'conjunto', 'kit', 'lote'],
};
export const eventOfferLabels: Record<EventOffer, string> = {
 cakes: 'Bolo', trays: 'Bandeja de salgados ou doces', kits: 'Kit lanche', lunches: 'Almoço', souvenirs: 'Lembrança',
};
export const eventOffersByCategory: Record<Category, EventOffer[]> = {
 Gastronomia: ['cakes', 'trays', 'kits', 'lunches'],
 Artesanato: ['souvenirs'],
};
const leadPattern = /^Encomende com (\d+) dias? de antecedência\.$/;
function optionalCount(value: string) {
 const text = value.trim();
 if (!text) return { ok: true as const, value: undefined };
 const count = participantCount(text);
 return count ? { ok: true as const, value: count } : { ok: false as const };
}
export function emptyProductForm(): ProductFormValues {
 return { name: '', price: '', priceOnRequest: false, forEvents: false, serves: '', unitsPerSale: '', minimumOrder: '', capacity: '', leadDays: '' };
}
export function formValuesFromProduct(product: Product): ProductFormValues {
 const text = (value?: number) => value === undefined ? '' : String(value);
 return {
  category: productCategory(product), name: product.name, price: product.priceOnRequest ? '' : product.price,
  priceOnRequest: Boolean(product.priceOnRequest), saleUnit: product.saleUnit, forEvents: Boolean(product.eventOffer),
  eventOffer: product.eventOffer, serves: text(product.serves), unitsPerSale: text(product.unitsPerSale),
  minimumOrder: text(product.minimumOrder), capacity: text(product.capacity),
  leadDays: leadPattern.exec(product.orderDeadline ?? '')?.[1] ?? '',
 };
}
type ProductFields = Pick<Product, 'name' | 'price' | 'category' | 'priceOnRequest' | 'saleUnit' | 'eventOffer' |
 'serves' | 'unitsPerSale' | 'minimumOrder' | 'capacity' | 'orderDeadline'>;
// Returns only seller-entered facts; the caller keeps id, owner, photo and reviews.
export function productFromForm(values: ProductFormValues): { fields: ProductFields } | { error: string } {
 const name = values.name.trim();
 if (!values.category) return { error: 'Escolha a categoria do produto.' };
 if (!name) return { error: 'Informe o nome do produto.' };
 const price = values.price.trim();
 if (!values.priceOnRequest && priceValue(price) === undefined) return { error: 'Informe o preço, por exemplo 35,00, ou marque "Preço a combinar".' };
 if (values.saleUnit && !saleUnitsByCategory[values.category].includes(values.saleUnit)) return { error: 'Escolha uma unidade de venda desta categoria.' };
 const fields: ProductFields = {
  name, category: values.category, price: values.priceOnRequest ? '' : price,
  priceOnRequest: values.priceOnRequest || undefined, saleUnit: values.saleUnit,
 };
 if (!values.forEvents) return { fields };

 if (!values.eventOffer || !eventOffersByCategory[values.category].includes(values.eventOffer)) return { error: 'Escolha o tipo de oferta para eventos.' };
 if (!values.saleUnit) return { error: 'Escolha como você vende: por unidade, bolo inteiro, kit…' };
 const serves = optionalCount(values.serves), units = optionalCount(values.unitsPerSale);
 const minimum = optionalCount(values.minimumOrder), capacity = optionalCount(values.capacity), lead = optionalCount(values.leadDays);
 if (!serves.ok || !units.ok || !minimum.ok || !capacity.ok || !lead.ok) return { error: 'Use apenas números inteiros maiores que zero nos campos de evento.' };
 if (values.category === 'Artesanato') {
  if (values.saleUnit !== 'lote') return { error: 'Para eventos, lembranças são vendidas por lote. Escolha a unidade "lote".' };
  if (!units.value) return { error: 'Informe quantas peças vêm em cada lote.' };
 } else if (values.saleUnit !== 'pessoa' && values.saleUnit !== 'kit' && !serves.value) {
  return { error: 'Informe quantas pessoas cada ' + values.saleUnit + ' serve.' };
 }
 if (minimum.value && capacity.value && capacity.value < minimum.value) return { error: 'A quantidade que você consegue fazer não pode ser menor que o pedido mínimo.' };
 return { fields: {
  ...fields, eventOffer: values.eventOffer,
  serves: values.category === 'Gastronomia' ? serves.value : undefined,
  unitsPerSale: values.category === 'Artesanato' ? units.value : undefined,
  minimumOrder: minimum.value, capacity: capacity.value,
  orderDeadline: lead.value ? 'Encomende com ' + lead.value + (lead.value === 1 ? ' dia' : ' dias') + ' de antecedência.' : undefined,
 } };
}

// ---- Company orders (mediated by SEMMU) ----
export type OrderFormValues = { occasion?: string; people: string; date: string; budget: string; categories: Category[]; notes: string };
export function orderFromForm(values: OrderFormValues, now = new Date()) {
 if (!values.occasion) return { error: 'Escolha a ocasião.' } as const;
 const people = participantCount(values.people);
 if (!people) return { error: 'Informe quantas pessoas, com um número inteiro maior que zero.' } as const;
 const date = eventDate(values.date, now);
 if (!date) return { error: 'Informe uma data válida, de hoje em diante, no formato DD/MM/AAAA.' } as const;
 const budget = values.budget.trim() ? priceValue(values.budget) : undefined;
 if (values.budget.trim() && budget === undefined) return { error: 'Informe o orçamento por pessoa como 25,00, ou deixe em branco.' } as const;
 if (!values.categories.length) return { error: 'Escolha artesanato, gastronomia ou os dois.' } as const;
 return { order: { occasion: values.occasion, people, date, budgetPerPerson: budget, categories: values.categories, notes: values.notes.trim() } } as const;
}
type OrderLike = { occasion: string; people: number; date: string; budgetPerPerson?: number; categories: Category[]; notes: string; companyName: string };
// Sellers with at least one event-ready product in the requested categories, with the estimate for that product.
export function sellersForOrder(order: OrderLike, products: Product[], accounts: readonly User[]) {
 const result = new Map<string, { seller: User; offers: { product: Product; estimate?: { quantity: number; total: number } }[] }>();
 for (const product of products) {
  const category = productCategory(product);
  const seller = productSeller(product, accounts);
  if (!seller || !category || !order.categories.includes(category) || !suitableForEvent(product)) continue;
  const entry = result.get(seller.email) ?? { seller, offers: [] };
  entry.offers.push({ product, estimate: eventEstimate(product, order.people) });
  result.set(seller.email, entry);
 }
 return [...result.values()];
}
export function orderMessage(order: OrderLike) {
 return 'Olá! Aqui é a equipe da SEMMU. A empresa ' + order.companyName + ' fez um pedido pelo Firmina: ' + order.occasion +
  ', para ' + order.people + (order.people === 1 ? ' pessoa' : ' pessoas') + ', no dia ' + displayDate(order.date) + '.' +
  (order.budgetPerPerson !== undefined ? ' Orçamento de cerca de ' + money(order.budgetPerPerson) + ' por pessoa.' : '') +
  ' Categorias: ' + order.categories.join(' e ') + '.' + (order.notes ? ' Observações: ' + order.notes : '') +
  ' Você consegue participar? Responda aqui com a quantidade que consegue fazer e o prazo.';
}

// ---- Input masks ----
// Keeps up to 8 digits and inserts the slashes: "08032027" -> "08/03/2027".
export function maskDate(text: string) {
 const digits = text.replace(/\D/g, '').slice(0, 8);
 return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}
// Keeps up to 4 digits: "0930" -> "09:30".
export function maskTime(text: string) {
 const digits = text.replace(/\D/g, '').slice(0, 4);
 return digits.length > 2 ? digits.slice(0, 2) + ':' + digits.slice(2) : digits;
}
