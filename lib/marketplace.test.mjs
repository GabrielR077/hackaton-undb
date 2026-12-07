import assert from 'node:assert/strict';
import test from 'node:test';
import {
 emptyProductForm, eventEstimate, formValuesFromProduct, orderFromForm, orderMessage, productFromForm,
 sellersForOrder, suitableForEvent,
} from './catalog.ts';
import { activeCollections, approveSellerRequest, canMoveOrder, whatsappLink, whatsappNumber } from './marketplace.ts';

const seller = { email: 'seller@example.test', name: 'Vendedora de teste', role: 'empreendedora' };
const now = new Date('2026-12-07T12:00:00-03:00');
const coffee = { ...emptyProductForm(), category: 'Gastronomia', name: 'Kit coffee break', price: '18,00',
 saleUnit: 'kit', forEvents: true, eventOffer: 'kits', minimumOrder: '10', capacity: '80', leadDays: '5' };

test('a seller-made event product is event-ready and estimates by person', () => {
 const result = productFromForm(coffee);
 assert.ok('fields' in result);
 const product = { id: 'p1', owner: seller.name, ownerEmail: seller.email, ...result.fields };
 assert.equal(suitableForEvent(product), true);
 assert.deepEqual(eventEstimate(product, 50), { quantity: 50, total: 900 });
 assert.deepEqual(eventEstimate(product, 4), { quantity: 10, total: 180 });
 assert.equal(eventEstimate(product, 81), undefined);
 assert.equal(product.orderDeadline, 'Encomende com 5 dias de antecedência.');
 assert.deepEqual(formValuesFromProduct(product), { ...coffee, serves: '', unitsPerSale: '' });
});

test('the product form explains what is missing', () => {
 assert.match(productFromForm({ ...coffee, category: undefined }).error, /categoria/);
 assert.match(productFromForm({ ...coffee, price: 'abc' }).error, /preço/);
 assert.match(productFromForm({ ...coffee, saleUnit: 'bolo inteiro' }).error, /pessoas cada bolo inteiro/);
 assert.match(productFromForm({ ...coffee, capacity: '5' }).error, /pedido mínimo/);
 assert.match(productFromForm({ ...coffee, category: 'Artesanato', eventOffer: 'souvenirs', saleUnit: 'peça' }).error, /lote/);
 const craft = productFromForm({ ...coffee, category: 'Artesanato', eventOffer: 'souvenirs', saleUnit: 'lote', unitsPerSale: '10' });
 assert.equal(craft.fields.unitsPerSale, 10);
 const plain = productFromForm({ ...coffee, forEvents: false, priceOnRequest: true, price: '' });
 assert.equal(plain.fields.eventOffer, undefined);
 assert.equal(plain.fields.price, '');
});

test('company orders validate and reach only sellers with matching event-ready products', () => {
 assert.match(orderFromForm({ people: '50', date: '08/03/2027', budget: '', categories: ['Gastronomia'], notes: '' }, now).error, /ocasião/);
 assert.match(orderFromForm({ occasion: 'Dia da Mulher', people: '50', date: '01/01/2020', budget: '', categories: ['Gastronomia'], notes: '' }, now).error, /data/);
 const { order } = orderFromForm({ occasion: 'Dia da Mulher', people: '50', date: '08/03/2027', budget: '25,00', categories: ['Gastronomia'], notes: ' Sem lactose ' }, now);
 assert.equal(order.budgetPerPerson, 25);
 const product = { id: 'p1', owner: seller.name, ownerEmail: seller.email, ...productFromForm(coffee).fields };
 const other = { ...product, id: 'p2', eventOffer: undefined };
 const matches = sellersForOrder({ ...order, companyName: 'Empresa' }, [product, other], [seller]);
 assert.equal(matches.length, 1);
 assert.deepEqual(matches[0].offers.map(offer => offer.estimate), [{ quantity: 50, total: 900 }]);
 assert.equal(sellersForOrder({ ...order, categories: ['Artesanato'], companyName: 'Empresa' }, [product], [seller]).length, 0);
 const message = orderMessage({ ...order, companyName: 'Empresa' });
 assert.match(message, /Dia da Mulher, para 50 pessoas, no dia 08\/03\/2027/);
 assert.match(message, /Sem lactose/);
});

test('order status moves only forward', () => {
 assert.equal(canMoveOrder('recebido', 'em montagem'), true);
 assert.equal(canMoveOrder('em montagem', 'enviado às empreendedoras'), true);
 assert.equal(canMoveOrder('recebido', 'fechado'), false);
 assert.equal(canMoveOrder('fechado', 'cancelado'), false);
});

test('collections show only within their dates and with products', () => {
 const natal = { id: 'c1', title: 'Natal', startsOn: '2026-12-01', endsOn: '2026-12-24', productIds: ['p1'] };
 assert.equal(activeCollections([natal], now).length, 1);
 assert.equal(activeCollections([natal], new Date('2026-12-25T12:00:00-03:00')).length, 0);
 assert.equal(activeCollections([{ ...natal, productIds: [] }], now).length, 0);
});

test('whatsapp numbers are normalized with the country code', () => {
 assert.equal(whatsappNumber('(98) 99183-8954'), '5598991838954');
 assert.equal(whatsappNumber('+55 98 99183-8954'), '5598991838954');
 assert.equal(whatsappNumber('9183-8954'), undefined);
 assert.equal(whatsappLink('5598991838954', 'Oi, tudo bem?'), 'https://wa.me/5598991838954?text=Oi%2C%20tudo%20bem%3F');
});

test('approving a request turns that person into a seller, never a company', () => {
 const person = { email: 'ana@example.test', name: 'Ana', role: 'publico', passwordVerifier: { salt: '', digest: '' } };
 const company = { ...person, email: 'empresa@example.test', company: true };
 const community = { accounts: [person, company], deletedDemoEmails: [], conversations: {}, partnerships: [], sellerRegistrations: [],
  profiles: {}, orders: [], collections: [],
  sellerRequests: [{ id: 'r1', email: person.email, name: 'Ana', neighborhood: 'Coroadinho', work: 'Bolos', status: 'pendente' },
   { id: 'r2', email: company.email, name: 'Empresa', neighborhood: 'Centro', work: 'x', status: 'pendente' }] };
 const approved = approveSellerRequest(community, 'r1');
 assert.equal(approved.accounts[0].role, 'empreendedora');
 assert.equal(approved.profiles[person.email].neighborhood, 'Coroadinho');
 assert.equal(approved.sellerRequests[0].status, 'validada');
 assert.equal(approveSellerRequest(approved, 'r1'), approved);
 assert.equal(approveSellerRequest(community, 'r2').accounts[1].role, 'publico');
});
