import type { Category } from './catalog';
import type { Community } from './localCommunity';

// SEMMU-mediated sales: seller profiles, company orders, seasonal collections and requests to sell.
// No runtime imports, so node --test can load this file directly.

export type SellerProfile = {
 neighborhood: string;
 story: string;
 specialties: string;
 whatsapp: string;
};

export const occasions = ['Dia da Mulher', 'Fim de ano e cesta de Natal', 'Coffee break', 'São João', 'Outro'] as const;
export type Occasion = typeof occasions[number];

export type OrderStatus = 'recebido' | 'em montagem' | 'enviado às empreendedoras' | 'fechado' | 'cancelado';
export type CorporateOrder = {
 id: string;
 email: string;
 companyName: string;
 occasion: Occasion;
 people: number;
 date: string;
 budgetPerPerson?: number;
 categories: Category[];
 notes: string;
 status: OrderStatus;
 sellerEmails: string[];
};

export const orderStatusLabels: Record<OrderStatus, string> = {
 recebido: 'Recebido pela SEMMU',
 'em montagem': 'A SEMMU está escolhendo as empreendedoras',
 'enviado às empreendedoras': 'Enviado às empreendedoras',
 fechado: 'Pedido fechado',
 cancelado: 'Pedido cancelado',
};

export const orderActions: Record<OrderStatus, { label: string; status: OrderStatus }[]> = {
 recebido: [{ label: 'Começar a montar', status: 'em montagem' }, { label: 'Cancelar pedido', status: 'cancelado' }],
 'em montagem': [{ label: 'Cancelar pedido', status: 'cancelado' }],
 'enviado às empreendedoras': [{ label: 'Marcar como fechado', status: 'fechado' }, { label: 'Cancelar pedido', status: 'cancelado' }],
 fechado: [],
 cancelado: [],
};

export function canMoveOrder(from: OrderStatus, to: OrderStatus) {
 return orderActions[from].some(action => action.status === to) ||
  (from === 'em montagem' && to === 'enviado às empreendedoras');
}

export type Collection = {
 id: string;
 title: string;
 startsOn: string;
 endsOn: string;
 productIds: string[];
};

// Dates are YYYY-MM-DD; the collection is visible from the first to the last day, inclusive.
export function activeCollections(collections: Collection[], today: Date) {
 const day = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
 return collections.filter(collection => collection.productIds.length > 0 &&
  collection.startsOn <= day && day <= collection.endsOn);
}

export type SellerRequestStatus = 'pendente' | 'validada' | 'recusada';
export type SellerRequest = {
 id: string;
 email: string;
 name: string;
 neighborhood: string;
 work: string;
 status: SellerRequestStatus;
};

// Brazilian mobile or landline with area code; stored with the country code for wa.me links.
export function whatsappNumber(input: string) {
 const digits = input.replace(/\D/g, '');
 const local = digits.length === 12 || digits.length === 13 ? (digits.startsWith('55') ? digits.slice(2) : '') : digits;
 return /^[1-9]{2}9?\d{8}$/.test(local) ? '55' + local : undefined;
}

export function whatsappLink(number: string, text: string) {
 return 'https://wa.me/' + number + (text ? '?text=' + encodeURIComponent(text) : '');
}

// SEMMU validates a request to sell: the local account becomes a seller account.
export function approveSellerRequest(community: Community, requestId: string): Community {
 const request = community.sellerRequests.find(item => item.id === requestId && item.status === 'pendente');
 if (!request) return community;
 return {
  ...community,
  accounts: community.accounts.map(account => account.email === request.email && !account.company
   ? { ...account, role: 'empreendedora' } : account),
  sellerRequests: community.sellerRequests.map(item => item.id === requestId ? { ...item, status: 'validada' } : item),
  profiles: { ...community.profiles, [request.email]: community.profiles[request.email] ?? {
   neighborhood: request.neighborhood, story: '', specialties: request.work, whatsapp: '',
  } },
 };
}
