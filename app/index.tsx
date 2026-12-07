import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, type AlertButton, Image, type ImageSourcePropType, KeyboardAvoidingView, Linking, Modal, Platform, ScrollView, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SellerRegistrationDetails, SellerRegistrationForm } from '../components/SellerRegistrationForm';
import type { SellerRegistration } from '../lib/sellerRegistration';
import { productImageSource } from '../lib/productImages';
import { restoreDemoAccess } from '../lib/demoAccess';
import { ProductRating, ProductReviews, type Rating } from '../components/ProductReviews';
import { SaoLuisMap, SemmuMap } from '../components/SemmuMap';
import { WelcomeScreen } from '../components/WelcomeScreen';
import { C, F } from '../lib/theme';
import { ConversationList, DirectConversation, RegistrationForm, type RegistrationValues } from '../components/CommunityForms';
import { ProductForm, type ProductFields } from '../components/ProductForm';
import { CorporateOrderForm, SellerProfileForm, SellerRequestForm } from '../components/MarketplaceForms';
import {
 activeCollections, approveSellerRequest, canMoveOrder, orderActions, orderStatusLabels, whatsappLink,
 type CorporateOrder, type OrderStatus,
} from '../lib/marketplace';
import {
 adminAccount, conversationKey, createPasswordVerifier, deleteLocalAccount, demoPassword, demoUsers,
 initialCommunity, legacyAdminEmail, partnershipActions, partnershipLabels, validDocument, verifyPassword,
 type Community, type PartnershipStatus, type User,
} from '../lib/localCommunity';

import {
 balancedHighlights, categories, displayDate, emptyProductForm, eventDate, eventEstimate, eventOfferCopy, formValuesFromProduct, inquiryDraft,
 isDemonstration, maskDate, maskTime, money, occasionHeadings, orderMessage, participantCount, pickupProducts, positiveInteger,
 practicalFacts, prioritizeEventOffers, productCategory, productCopy, productSeller, sellerFirstName, sellersForOrder, suitableForEvent, unitCount,
 type Category, type FairEvent as Event, type Product, type PurchaseContext, type PurchaseIntent,
} from '../lib/catalog';

type StoredProduct = Omit<Product, 'id'> & { id?: string };
function ownsProduct(user: User, product: Product) {
 return user.role === 'empreendedora' && (product.ownerEmail
  ? product.ownerEmail === user.email
  : product.owner === user.name);
}

function profileImage(user: User): ImageSourcePropType | undefined {
 if (user.role === 'admin') return require('../docs/logo SEMMU.jpg');
 if (user.email === 'iema@firmina.app') return require('../docs/logo IEMA.jpeg');
 if (user.email === 'compradora@firmina.app') return require('../docs/foto mulher compradora.jpg');
 if (user.email === 'empreendedora@firmina.app') return require('../docs/mulhere empreendedora.png');
 return undefined;
}

const initialProducts: Product[] = [
 { id: 'demo-bolsa', name: 'Bolsa de palha trançada', price: '85,00', owner: 'Maria Firmina' },
 { id: 'demo-bolo', name: 'Bolo de macaxeira', price: '35,00', owner: 'Rita Costa' },
 { id: 'demo-colares', name: 'Colares de sementes', price: '48,00', owner: 'Lúcia Santos' },
 { id: 'demo-doce', name: 'Doce de buriti', price: '22,00', owner: 'Rita Costa', category: 'Gastronomia', saleUnit: 'unidade' },
 // Illustrated demonstration products (assets/illustrations/produtos); they cannot be ordered.
 { id: 'demo-azulejo', name: 'Porta-copos de azulejo', price: '60,00', owner: 'Lúcia Santos', category: 'Artesanato', saleUnit: 'conjunto', composition: '4 peças de cerâmica pintada à mão' },
 { id: 'demo-namoradeira', name: 'Namoradeira de cerâmica', price: '120,00', owner: 'Conceição Ribeiro', category: 'Artesanato', saleUnit: 'peça' },
 { id: 'demo-renda', name: 'Toalhinha de renda de bilro', price: '75,00', owner: 'Benedita Sousa', category: 'Artesanato', saleUnit: 'peça', dimensions: '40 cm de diâmetro' },
 { id: 'demo-brincos', name: 'Brincos de babaçu', price: '30,00', owner: 'Lúcia Santos', category: 'Artesanato', composition: 'Casca de coco babaçu e sementes' },
 { id: 'demo-cesto', name: 'Cesto de buriti com tampa', price: '70,00', owner: 'Maria Firmina', category: 'Artesanato', saleUnit: 'peça' },
 { id: 'demo-jucara', name: 'Juçara com farinha', price: '15,00', owner: 'Benedita Sousa', category: 'Gastronomia', saleUnit: 'unidade', composition: 'Pote de 500 ml, com farinha d’água à parte' },
 { id: 'demo-bolo-tapioca', name: 'Bolo de tapioca', price: '40,00', owner: 'Rita Costa', category: 'Gastronomia', saleUnit: 'bolo inteiro', serves: 12 },
 { id: 'demo-bandeja', name: 'Bandeja café maranhense', price: '90,00', owner: 'Conceição Ribeiro', category: 'Gastronomia', saleUnit: 'bandeja', serves: 10 },
];
// Demo IDs that existed before seededDemoIds was saved; they are never re-added if deleted.
const originalDemoIds = ['demo-bolsa', 'demo-bolo', 'demo-colares', 'demo-doce'];
const seededDemoIds = initialProducts.map(product => product.id);
function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
 if (Platform.OS !== 'web') {
  Alert.alert(title, message, buttons);
  return;
 }

 const text = message ? title + '\n\n' + message : title;
 if (buttons) {
  if (window.confirm(text)) buttons[buttons.length - 1]?.onPress?.();
  return;
 }
 window.alert(text);
}

const semmuContact = 'https://www.saoluis.ma.gov.br/portal/secretarias/57/secretaria-municipal-da-mulher---semmu/';
const retiredDemoEmails = ['rita@firmina.app', 'lucia@firmina.app', 'iema@dev.br'];

function demoAccountType(account: User) {
 if (account.role === 'admin') return 'Conta do SEMMU';
 if (account.role === 'empreendedora') return 'Conta de empreendedora';
 return account.company ? 'Conta da empresa' : 'Conta da compradora';
}

const webFrame = { width: '100%', alignSelf: 'center' } as const;
const webLogin = Platform.OS === 'web' ? { ...webFrame, maxWidth: 480 } : undefined;
const webDashboard = Platform.OS === 'web' ? { ...webFrame, maxWidth: 1040 } : undefined;
const webSheet = Platform.OS === 'web' ? { ...webFrame, maxWidth: 520 } : undefined;

function BackLink({ label = 'Voltar', onPress }: { label?: string; onPress: () => void }) {
 return (
  <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
   style={{ alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginBottom: 8 }}>
   <Text style={{ color: C.purple, fontWeight: '700' }}>← {label}</Text>
  </TouchableOpacity>
 );
}

export default function Home(){
 const [hasStarted, setHasStarted] = useState(false);
 const [mapGestureActive, setMapGestureActive] = useState(false);
 const [pageHistory, setPageHistory] = useState<string[]>(['Início']);
 const page = pageHistory[pageHistory.length - 1];
 const navigateTo = (nextPage: string) => {
  setPageHistory(history => history[history.length - 1] === nextPage ? history : [...history, nextPage]);
 };
 const goBack = () => {
  if (pageHistory.length > 1) {
   setPageHistory(history => history.slice(0, -1));
   return;
  }
  setHasStarted(false);
 };
 const [ready,setReady]=useState(false),[user,setUser]=useState<User|null>(null),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[products,setProducts]=useState(initialProducts),[events,setEvents]=useState<Event[]>([{title:'Feira Mulheres que Fazem',date:'22 nov • 09:00',place:'Praça Maria Aragão'},{title:'Oficina de precificação',date:'26 nov • 14:00',place:'CRAMSV — Centro'}]),[modal,setModal]=useState(''),[form,setForm]=useState(''),[photo,setPhoto]=useState<string|undefined>(),[toast,setToast]=useState('');
 const [community, setCommunity] = useState<Community>(initialCommunity);
 const [intent, setIntent] = useState<PurchaseIntent>('personal');
 const [category, setCategory] = useState<Category | 'Todas'>('Todas');
 const [eventDateInput, setEventDateInput] = useState('');
 const [participantsInput, setParticipantsInput] = useState('');
 const [pickupEventId, setPickupEventId] = useState<string | null>(null);
 const [selectedContext, setSelectedContext] = useState<PurchaseContext>({ intent: 'personal' });
 const [drafts, setDrafts] = useState<Record<string, string>>({});
 const [editingProductId, setEditingProductId] = useState<string | null>(null);
 const [pendingRequestId, setPendingRequestId] = useState<string | null>(null);
 const [participatingEventId, setParticipatingEventId] = useState<string | null>(null);
 const [orderPicks, setOrderPicks] = useState<Record<string, string[]>>({});
 const [eventDateText, setEventDateText] = useState('');
 const [eventTimeText, setEventTimeText] = useState('');
 const [collectionDates, setCollectionDates] = useState({ start: '', end: '' });
 const [collectionPicks, setCollectionPicks] = useState<string[]>([]);
 const accounts = [...demoUsers.filter(account => !community.deletedDemoEmails.includes(account.email)), ...community.accounts];
 const pickupEvent = events.find(event => event.id === pickupEventId);
 const participants = participantCount(participantsInput);
 const date = eventDate(eventDateInput);
 const purchaseContext: PurchaseContext = pickupEvent?.id && pickupEvent.startsAt
  ? { intent: 'personal', fair: { id: pickupEvent.id, title: pickupEvent.title, startsAt: pickupEvent.startsAt, place: pickupEvent.place } }
  : { intent, ...(intent === 'event' ? { date, participants } : {}) };
 const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
 const selectedProduct = products.find(product => product.id === selectedProductId);
 const [editingSeller, setEditingSeller] = useState<SellerRegistration | null>(null);
 const [expandedSellerCode, setExpandedSellerCode] = useState<string | null>(null);
 const [authBusy, setAuthBusy] = useState(false);
 const authChanging = useRef(false);
 const persistence = useRef(Promise.resolve());
 const demoAccounts = demoUsers.filter(account => !community.deletedDemoEmails.includes(account.email));
 const removedDemoAccounts = demoUsers.filter(account => community.deletedDemoEmails.includes(account.email));

 useEffect(() => {
  AsyncStorage.getItem('firmina-state').then(raw => {
   if (!raw) return;
   const saved = JSON.parse(raw);
   let storedCommunity: Community = { ...initialCommunity, ...saved.community };
   const retiredStoredEmails = storedCommunity.accounts
    .filter(account => retiredDemoEmails.includes(account.email.trim().toLowerCase()))
    .map(account => account.email);
   for (const retiredEmail of [...retiredDemoEmails, ...retiredStoredEmails]) {
    storedCommunity = deleteLocalAccount(storedCommunity, retiredEmail);
   }
   setCommunity(storedCommunity);
   const storedUser: User | null = saved.user ?? null;
   const savedUser = storedUser && retiredDemoEmails.includes(storedUser.email.trim().toLowerCase()) ? null : storedUser;
   if (savedUser) {
    const normalizedEmail = savedUser.email.trim().toLowerCase();
    const profile = savedUser.role === 'admin' ? adminAccount :
     demoUsers.find(account => account.email === normalizedEmail) ?? { ...savedUser, email: normalizedEmail };
    if (!storedCommunity.deletedDemoEmails.includes(profile.email)) {
     setUser(profile);
     if (profile.role === 'admin') setPageHistory(['Painel']);
    }
   }
   const storedProducts: StoredProduct[] = saved.products ?? initialProducts;
   const restored = storedProducts.map((product, index) => ({
    ...product,
    id: product.id ?? 'legacy-' + index,
    owner: product.ownerEmail === 'empreendedora@firmina.app' || (!product.ownerEmail && product.owner === 'Ana Nascimento')
     ? 'Maria Firmina' : product.owner,
   }));
   // Add demo products created after this device last saved, without bringing back deleted ones.
   const seeded: string[] = saved.seededDemoIds ?? (saved.products ? originalDemoIds : []);
   const added = initialProducts.filter(product => !seeded.includes(product.id) && !restored.some(item => item.id === product.id));
   setProducts([...restored, ...added]);
   setEvents(saved.events ?? []);
  }).catch(() => {}).finally(() => setReady(true));
 }, []);

 useEffect(() => {
  if (!ready) return;
  const snapshot = JSON.stringify({ user, products, events, community, seededDemoIds });
  persistence.current = persistence.current.catch(() => {}).then(() => AsyncStorage.setItem('firmina-state', snapshot));
  void persistence.current.catch(() => {});
 }, [ready, user, products, events, community]);

 const say = (message: string) => {
  setToast(message);
  setTimeout(() => setToast(''), 2200);
 };

 const enter = (profile: User) => {
  const { email, name, role, company, documentLastFour } = profile;
  setUser({ email, name, role, company, documentLastFour });
  setPageHistory([profile.role === 'admin' ? 'Painel' : 'Início']);
  setEmail('');
  setPassword('');
  setModal('');
 };

 const changeAccount = async (action: () => Promise<void>) => {
  if (authChanging.current) return;
  authChanging.current = true;
  setAuthBusy(true);
  try {
   await action();
  } catch {
   showAlert('Não foi possível concluir', 'Tente novamente neste dispositivo.');
  } finally {
   authChanging.current = false;
   setAuthBusy(false);
  }
 };

 const restoreDemoAccount = (accountEmail: string) => changeAccount(async () => {
  const nextCommunity = restoreDemoAccess(community, accountEmail, demoUsers);
  if (nextCommunity === community) return;
  await persistence.current.catch(() => {});
  await AsyncStorage.setItem('firmina-state', JSON.stringify({ user, products, events, community: nextCommunity, seededDemoIds }));
  setCommunity(nextCommunity);
  say('Acesso de demonstração restaurado.');
 });

 const login = (inputEmail = email, inputPassword = password) => changeAccount(async () => {
  const normalizedEmail = inputEmail.trim().toLowerCase();
  const accountEmail = normalizedEmail === legacyAdminEmail ? adminAccount.email : normalizedEmail;
  const demo = demoAccounts.find(account => account.email === accountEmail);
  if (demo && inputPassword === demoPassword) {
   enter(demo);
   return;
  }

  if (retiredDemoEmails.includes(accountEmail)) {
   showAlert('Conta desativada', 'Este acesso de demonstração foi retirado.');
   return;
  }
  const account = community.accounts.find(account => account.email === accountEmail);
  if (account && await verifyPassword(inputPassword, account.passwordVerifier)) {
   enter(account);
   return;
  }
  showAlert('Acesso não encontrado', 'Confira o e-mail e a senha.');
 });

 const logout = () => {
  setUser(null);
  setDrafts({});
  setIntent('personal');
  setCategory('Todas');
  setParticipantsInput('');
  setEventDateInput('');
  setPickupEventId(null);
  setSelectedProductId(null);
  setEditingProductId(null);
  setParticipatingEventId(null);
  setPendingRequestId(null);
  setOrderPicks({});
  setPageHistory(['Início']);
  setEmail('');
  setPassword('');
  setForm('');
  setModal('');
 };
 const openProduct = (product: Product) => {
  if (!user) return;
  setSelectedProductId(product.id);
  setSelectedContext(purchaseContext);
  setModal('Detalhes do produto');
 };

 const confirmProductDeletion = (product: Product) => {
  if (!user || !ownsProduct(user, product)) return;
  showAlert('Excluir produto', 'O produto será removido do catálogo.', [
   { text: 'Cancelar', style: 'cancel' },
   {
    text: 'Excluir', style: 'destructive', onPress: () => {
     setProducts(current => current.filter(item => item.id !== product.id));
     setSelectedProductId(null);
     setModal('');
     say('Produto excluído.');
    },
   },
  ]);
 };

 const saveProduct = (fields: ProductFields) => {
  if (!user || user.role !== 'empreendedora') return;
  if (editingProductId) {
   setProducts(current => current.map(product => product.id === editingProductId && ownsProduct(user, product)
    ? { ...product, ...fields, image: photo ?? product.image } : product));
   say('Produto atualizado.');
  } else {
   setProducts([{ id: randomUUID(), ...fields, owner: user.name, ownerEmail: user.email, image: photo,
    demonstration: demoUsers.some(account => account.email === user.email) }, ...products]);
   say('Produto publicado!');
  }
  setPhoto(undefined); setEditingProductId(null); setModal('');
 };
 const openProductForm = (product?: Product) => {
  setPhoto(undefined);
  setEditingProductId(product?.id ?? null);
  open(product ? 'Editar produto' : 'Novo produto');
 };
 const saveProductReview = (productId: string, rating: Rating, comment: string) => {
  if (!user) return;
  const review = { authorEmail: user.email, authorName: user.name, rating, comment };
  setProducts(current => current.map(product => product.id === productId
   ? { ...product, reviews: [review, ...(product.reviews ?? []).filter(item => item.authorEmail !== user.email)] }
   : product));
 };

 const choosePhoto=async()=>{const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:.75});if(!r.canceled)setPhoto(r.assets[0].uri)};
 const [eventPlace, setEventPlace] = useState('');
 const addEvent = () => {
  const day = eventDate(eventDateText);
  const time = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(eventTimeText.trim());
  if (!form.trim()) { showAlert('Informe o nome do evento'); return; }
  if (!day || !time) { showAlert('Informe data e horário', 'Use DD/MM/AAAA, de hoje em diante, e HH:MM.'); return; }
  const months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const [, month, date] = day.split('-');
  setEvents(currentEvents => [{
   id: randomUUID(), title: form.trim(), place: eventPlace.trim() || 'São Luís',
   date: Number(date) + ' ' + months[Number(month) - 1] + ' • ' + time[0], startsAt: day + 'T' + time[0] + ':00-03:00',
   participantEmails: [], pickups: [],
  }, ...currentEvents]);
  setForm(''); setEventDateText(''); setEventTimeText(''); setModal(''); navigateTo('Eventos'); say('Evento cadastrado.');
 };
 const open=(title:string, place = '')=>{setForm('');setEventPlace(place);setModal(title)};
 const register = ({ company, name: inputName, email: inputEmail, password, document }: RegistrationValues) => changeAccount(async () => {
  const name = inputName.trim();
  const registeredEmail = inputEmail.trim().toLowerCase();
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registeredEmail) || !password) {
   showAlert('Complete seus dados', 'Informe o nome, um e-mail válido e uma senha.');
   return;
  }
  const verified = validDocument(document, company);
  if (!verified) {
   showAlert(company ? 'CNPJ inválido' : 'CPF inválido', 'Confira o documento informado.');
   return;
  }
  if (registeredEmail === legacyAdminEmail || [...demoUsers, ...community.accounts].some(account => account.email === registeredEmail)) {
   showAlert('E-mail já cadastrado');
   return;
  }

  const profile: User = { name, email: registeredEmail, role: 'publico', company, documentLastFour: verified.slice(-4) };
  const passwordVerifier = await createPasswordVerifier(password);
  const nextCommunity = { ...community, accounts: [...community.accounts, { ...profile, passwordVerifier }] };
  await persistence.current.catch(() => {});
  await AsyncStorage.setItem('firmina-state', JSON.stringify({ user: profile, products, events, community: nextCommunity, seededDemoIds }));
  setCommunity(nextCommunity);
  enter(profile);
 });

 const openSellerRegistration = (registration: SellerRegistration | null = null, requestId: string | null = null) => {
  if (user?.role !== 'admin') return;
  setEditingSeller(registration);
  setPendingRequestId(requestId);
  open('Validar vendedora');
 };

 const saveSellerRegistration = (registration: SellerRegistration) => changeAccount(async () => {
  if (user?.role !== 'admin') return;
  const existing = community.sellerRegistrations.some(record => record.code === registration.code);
  if ((existing && !editingSeller) || (editingSeller && editingSeller.code !== registration.code)) {
   showAlert('Código já cadastrado', 'Abra o cadastro existente para atualizar os dados.');
   return;
  }

  const sellerRegistrations = existing
   ? community.sellerRegistrations.map(record => record.code === registration.code ? registration : record)
   : [registration, ...community.sellerRegistrations];
  const registered = { ...community, sellerRegistrations };
  const nextCommunity = pendingRequestId ? approveSellerRequest(registered, pendingRequestId) : registered;
  await persistence.current.catch(() => {});
  await AsyncStorage.setItem('firmina-state', JSON.stringify({ user, products, events, community: nextCommunity, seededDemoIds }));
  setCommunity(nextCommunity);
  setExpandedSellerCode(registration.code);
  setModal('');
  navigateTo('Vendedoras');
  say(pendingRequestId ? 'Cadastro validado. A conta já pode publicar produtos.' : existing ? 'Cadastro atualizado.' : 'Cadastro validado e salvo.');
  setPendingRequestId(null);
 });

 const deleteAccount = () => changeAccount(async () => {
  if (!user) return;
  const nextCommunity = deleteLocalAccount(community, user.email);
  const nextProducts = products.filter(product => !ownsProduct(user, product)).map(product =>
   product.reviews ? { ...product, reviews: product.reviews.filter(review => review.authorEmail !== user.email) } : product);
  await persistence.current.catch(() => {});
  await AsyncStorage.setItem('firmina-state', JSON.stringify({
   user: null, products: nextProducts, events, community: nextCommunity, seededDemoIds,
  }));
  setCommunity(nextCommunity);
  setProducts(nextProducts);
  logout();
  say('Conta excluída deste dispositivo.');
 });

 const submitPartnership = () => {
  if (!user?.company || !form.trim()) {
   showAlert('Descreva sua proposta de parceria');
   return;
  }
  const request = {
   id: randomUUID(), email: user.email, companyName: user.name, proposal: form.trim(), status: 'pendente' as const,
  };
  setCommunity(current => {
   const alreadyOpen = current.partnerships.some(item =>
    item.email === user.email && ['pendente', 'aprovada', 'em execução'].includes(item.status));
   return alreadyOpen ? current : { ...current, partnerships: [request, ...current.partnerships] };
  });
  setModal('');
  say('Proposta registrada neste dispositivo.');
 };

 const deletePartnership = (id: string) => {
  if (!user?.company) return;
  const companyEmail = user.email;
  showAlert('Excluir chamado', 'O chamado será removido deste dispositivo.', [
   { text: 'Cancelar', style: 'cancel' },
   { text: 'Excluir chamado', style: 'destructive', onPress: () => {
    setCommunity(current => ({
     ...current,
     partnerships: current.partnerships.filter(request => request.id !== id || request.email !== companyEmail),
    }));
    say('Chamado excluído.');
   } },
  ]);
 };

 const updatePartnership = (id: string, status: PartnershipStatus) => {
  if (user?.role !== 'admin') return;
  setCommunity(current => ({
   ...current,
   partnerships: current.partnerships.map(item =>
    item.id === id && partnershipActions[item.status].some(action => action.status === status)
     ? { ...item, status }
     : item),
  }));
 };

 const submitOrder = (order: Omit<CorporateOrder, 'id' | 'email' | 'companyName' | 'status' | 'sellerEmails'>) => {
  if (!user?.company) return;
  setCommunity(current => ({ ...current, orders: [{
   ...order, id: randomUUID(), email: user.email, companyName: user.name, status: 'recebido', sellerEmails: [],
  }, ...current.orders] }));
  setModal('');
  navigateTo('Parcerias');
  say('Pedido enviado à SEMMU.');
 };
 const moveOrder = (id: string, status: OrderStatus) => {
  if (user?.role !== 'admin') return;
  setCommunity(current => ({ ...current, orders: current.orders.map(order =>
   order.id === id && canMoveOrder(order.status, status) ? { ...order, status } : order) }));
 };
 const sendOrderToSellers = (order: CorporateOrder, sellerEmails: string[]) => {
  if (user?.role !== 'admin' || !sellerEmails.length || order.status !== 'em montagem') return;
  const text = orderMessage(order);
  setCommunity(current => {
   const conversations = { ...current.conversations };
   for (const email of sellerEmails) {
    const key = conversationKey(user.email, email);
    conversations[key] = [...(conversations[key] ?? []), { sender: user.email, text }];
   }
   return { ...current, conversations, orders: current.orders.map(item => item.id === order.id
    ? { ...item, status: 'enviado às empreendedoras', sellerEmails } : item) };
  });
  say('Pedido enviado ao chat de ' + sellerEmails.length + (sellerEmails.length === 1 ? ' empreendedora.' : ' empreendedoras.'));
 };
 const submitSellerRequest = (values: { name: string; neighborhood: string; work: string }) => {
  if (!user || user.role !== 'publico' || user.company) return;
  setCommunity(current => current.sellerRequests.some(request => request.email === user.email && request.status === 'pendente')
   ? current : { ...current, sellerRequests: [{ id: randomUUID(), email: user.email, ...values, status: 'pendente' }, ...current.sellerRequests] });
  setModal('');
  say('Pedido enviado. A SEMMU vai entrar em contato.');
 };
 const rejectSellerRequest = (id: string) => {
  if (user?.role !== 'admin') return;
  setCommunity(current => ({ ...current, sellerRequests: current.sellerRequests.map(request =>
   request.id === id && request.status === 'pendente' ? { ...request, status: 'recusada' } : request) }));
 };
 const saveCollection = () => {
  if (user?.role !== 'admin') return;
  const start = eventDate(collectionDates.start), end = eventDate(collectionDates.end);
  if (!form.trim()) { showAlert('Dê um nome à coleção'); return; }
  if (!start || !end || end < start) { showAlert('Confira as datas', 'Use DD/MM/AAAA, de hoje em diante, com o fim depois do início.'); return; }
  if (!collectionPicks.length) { showAlert('Escolha ao menos um produto'); return; }
  setCommunity(current => ({ ...current, collections: [{ id: randomUUID(), title: form.trim(), startsOn: start, endsOn: end, productIds: collectionPicks }, ...current.collections] }));
  setForm(''); setCollectionDates({ start: '', end: '' }); setCollectionPicks([]); setModal('');
  say('Coleção criada.');
 };
 const removeCollection = (id: string) => {
  if (user?.role !== 'admin') return;
  setCommunity(current => ({ ...current, collections: current.collections.filter(collection => collection.id !== id) }));
 };
 const saveParticipation = (productIds: string[]) => {
  if (!user || user.role !== 'empreendedora' || !participatingEventId) return;
  setEvents(current => current.map(event => event.id !== participatingEventId ? event : {
   ...event,
   participantEmails: [...new Set([...(event.participantEmails ?? []).filter(email => email !== user.email), ...(productIds.length ? [user.email] : [])])],
   pickups: [...(event.pickups ?? []).filter(link => link.sellerEmail !== user.email),
    ...productIds.map(productId => ({ productId, sellerEmail: user.email, confirmed: true }))],
  }));
  setParticipatingEventId(null); setModal('');
  say(productIds.length ? 'Presença confirmada na feira.' : 'Participação removida.');
 };

 if (!hasStarted) return <WelcomeScreen onStart={() => setHasStarted(true)} />;
 if(!ready)return <SafeAreaView style={{flex:1,backgroundColor:C.cream}}/>;
 if(!user)return <SafeAreaView style={{flex:1,backgroundColor:C.cream}}><KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1}}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[{flexGrow:1,justifyContent:'center',padding:26},webLogin]}><BackLink label="Voltar para a página inicial" onPress={goBack}/><View style={{alignItems:'center',marginBottom:30}}><View style={styles.mark}><Text style={{fontSize:31,color:C.white}}>✿</Text></View><Text style={styles.logo}>Firmina</Text><Text style={styles.tag}>FEITO POR MULHERES. FEITO EM SÃO LUÍS.</Text></View><Text style={styles.h1}>Entre na sua conta</Text>{toast !== '' && <Text accessibilityLiveRegion="polite" style={styles.sub}>{toast}</Text>}<Text style={styles.sub}>Acesse a comunidade de empreendedoras de São Luís.</Text><TextInput placeholder="E-mail" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} style={styles.input}/><TextInput placeholder="Senha" secureTextEntry value={password} onChangeText={setPassword} style={styles.input}/><Button title={authBusy ? 'Entrando…' : 'Entrar'} disabled={authBusy} onPress={()=>login()}/><TouchableOpacity onPress={()=>open('Criar conta')} style={{padding:14,alignItems:'center'}}><Text style={{color:C.purple,fontWeight:'700'}}>Criar conta</Text></TouchableOpacity><TouchableOpacity onPress={()=>showAlert('Recuperar senha','Para esta demonstração, use uma das contas abaixo.')} style={{alignItems:'center',padding:6}}><Text style={{color:C.muted}}>Esqueci minha senha</Text></TouchableOpacity><View style={styles.demo}><Text style={styles.section}>CONTAS DE DEMONSTRAÇÃO</Text>{demoAccounts.map(a=><TouchableOpacity key={a.email} accessibilityRole="button" accessibilityLabel={'Entrar como ' + a.name + ' — ' + demoAccountType(a)} disabled={authBusy} onPress={()=>login(a.email,demoPassword)} style={[styles.demoRow,{flexDirection:'row',alignItems:'center',gap:12}]}>{profileImage(a) ? <Image source={profileImage(a)} accessibilityLabel={'Foto de perfil de '+a.name} style={{width:42,height:42,borderRadius:21}} /> : <View style={styles.avatar}><Text style={{color:C.plum,fontWeight:'800'}}>{a.name.charAt(0)}</Text></View>}<View style={{flex:1}}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}><Text style={{color:C.ink,fontWeight:'600',flexShrink:1}}>{a.name}</Text><Text style={{color:C.purple,fontSize:10,fontWeight:'700',textAlign:'right'}}>{demoAccountType(a)}</Text></View><Text style={{color:C.muted,fontSize:12}}>{a.email === 'iema@firmina.app' ? 'IEMA@firmina.app' : a.email} • toque para entrar</Text></View></TouchableOpacity>)}{removedDemoAccounts.length > 0 && <View style={{ marginTop: 12 }}>
 <Text style={styles.sub}>Contas de demonstração removidas deste dispositivo. Restaurar o acesso não recupera dados excluídos.</Text>
 {removedDemoAccounts.map(account => <Button key={account.email}
  title={'Restaurar ' + demoAccountType(account).toLowerCase()} secondary disabled={authBusy}
  onPress={() => restoreDemoAccount(account.email)} />)}
</View>}<Text style={{fontSize:12,color:C.muted,marginTop:4}}>Senha: {demoPassword}</Text></View></ScrollView></KeyboardAvoidingView>{modal === 'Criar conta' && <Modal visible transparent animationType="slide"
  onRequestClose={() => { if (!authBusy) setModal(''); }}>
  <View style={styles.scrim}><View style={[styles.sheet, webSheet, { maxHeight: '92%' }]}>
   <RegistrationForm busy={authBusy} onRegister={register} onCancel={() => setModal('')} />
  </View></View>
 </Modal>}</SafeAreaView>;
 const admin=user.role==='admin',seller=user.role==='empreendedora';
 const nav=admin?['Painel','Vendedoras','Eventos','Pedidos','Mapa']:seller?['Início','Produtos','Eventos','Chat','Perfil']:['Início','Catálogo','Eventos','Parcerias','Chat','Perfil'];
 const activePartnerships = community.partnerships.filter(request => request.status === 'em execução' || request.status === 'concluída');
 const ownRequests = community.partnerships.filter(request => request.email === user.email);
 const ownRequest = ownRequests[0];
 const hasOpenRequest = ownRequests.some(request => ['pendente', 'aprovada', 'em execução'].includes(request.status));
 const openPartnership = () => navigateTo('Parceria com a SEMMU');
 const openSemmuContact = () => {
  void Linking.openURL(semmuContact).catch(() => showAlert('Não foi possível abrir o contato da SEMMU'));
 };
 const partners = new Map([
  ['Grupo Mateus', 'Apoio a feiras e pontos de exposição.'],
  ['Sebrae Maranhão', 'Formação e fortalecimento de negócios locais.'],
  ['Shopping da Ilha', 'Espaço para produtos feitos no Maranhão.'],
 ]);
 activePartnerships.forEach(request => { if (!partners.has(request.companyName)) partners.set(request.companyName, request.proposal); });
 const roleLabel = admin ? 'Equipe SEMMU' : seller ? 'Empreendedora' :
  user.company ? (ownRequest?.status === 'em execução' ? 'Empresa parceira' : 'Empresa') : 'Conta da comunidade';
 // Sellers see only people who already wrote (buyers, companies, SEMMU); buyers can start a chat with any seller.
 const contacts = [...demoAccounts, ...community.accounts]
  .filter(contact => contact.email !== user.email && (seller
   ? contact.role !== 'empreendedora' && Boolean(community.conversations[conversationKey(user.email, contact.email)]?.length)
   : contact.role === 'empreendedora'))
  .map(contact => ({
   user: contact, lastMessage: community.conversations[conversationKey(user.email, contact.email)]?.at(-1)?.text,
  }));
 const thread = page.startsWith('Chat:') ? contacts.find(contact => contact.user.email === page.slice(5))?.user : undefined;
 const threadKey = thread && conversationKey(user.email, thread.email);
 const openConversation = (contactEmail: string) => navigateTo('Chat:' + contactEmail);
 const contactProductOwner = (product: Product) => {
  const owner = productSeller(product, accounts);
  if (!owner || isDemonstration(product) || owner.email === user.email) return;
  if (selectedContext.intent === 'event' && (!selectedContext.date || !selectedContext.participants ||
   !eventDate(displayDate(selectedContext.date)))) {
   showAlert('Faltam dados do evento', 'Volte ao catálogo e informe a data e quantas pessoas vão.');
   return;
  }
  if (selectedContext.fair) {
   const fair = events.find(event => event.id === selectedContext.fair?.id);
   if (!fair || !pickupProducts(fair, products, accounts).some(item => item.id === product.id)) {
    showAlert('Retirada não confirmada', 'Este produto não está mais confirmado para retirada nesta feira. Veja os outros produtos da feira.'); return;
   }
  }
  const key = conversationKey(user.email, owner.email);
  const draft = inquiryDraft(product, owner, selectedContext);
  setDrafts(current => ({ ...current, [key]: current[key] && current[key] !== draft ? current[key] + '\n\n' + draft : draft }));
  setModal('');
  openConversation(owner.email);
 };
 const openPickup = (event: Event) => {
  if (!pickupProducts(event, products, accounts).length) return;
  setPickupEventId(event.id!);
  setCategory('Todas');
  navigateTo('Catálogo');
 };
 const canPickup = (event: Event) => pickupProducts(event, products, accounts).length > 0;
 const availableProducts = pickupEvent ? pickupProducts(pickupEvent, products, accounts) :
  intent === 'event' ? prioritizeEventOffers(products.filter(product => suitableForEvent(product) && productSeller(product, accounts))) : products;
 const filteredProducts = availableProducts.filter(product => category === 'Todas' || productCategory(product) === category);
 const storefrontProducts = page === 'Início' && category === 'Todas' ? balancedHighlights(filteredProducts) :
  page === 'Início' ? filteredProducts.slice(0, 4) : filteredProducts;
 const storefrontHeading = category === 'Todas'
  ? (intent === 'event' ? 'Alimentação e lembranças para seu evento' : user.company ? 'Presentes, decoração e sabores para a empresa' : 'Peças, presentes e sabores para você')
  : occasionHeadings[intent === 'personal' && user.company ? 'company' : intent][category];
 const selectedSeller = selectedProduct && productSeller(selectedProduct, accounts);
 const selectedCopy = selectedProduct && productCopy(selectedProduct);
 const selectedEstimate = selectedProduct && selectedContext.intent === 'event' ? eventEstimate(selectedProduct, selectedContext.participants) : undefined;
 const eventDataMissing = selectedContext.intent === 'event' && (!selectedContext.date || !selectedContext.participants);
 const activePage = thread ? 'Chat' : page;
 const selectedProductPhoto = selectedProduct ? productImageSource(selectedProduct) : undefined;
 const profiles = community.profiles;
 const sellerAccounts = accounts.filter(account => account.role === 'empreendedora');
 const ownProducts = seller ? products.filter(product => ownsProduct(user, product)) : [];
 const waitingReplies = seller ? contacts.filter(contact => community.conversations[conversationKey(user.email, contact.user.email)]?.at(-1)?.sender !== user.email).length : 0;
 const sellerOrders = seller ? community.orders.filter(order => order.sellerEmails.includes(user.email) && order.status === 'enviado às empreendedoras') : [];
 const upcomingEvents = events.filter(event => event.id && event.startsAt && !event.cancelled && Date.parse(event.startsAt) > Date.now());
 const seasonal = admin || seller ? [] : activeCollections(community.collections, new Date())
  .map(collection => ({ collection, items: collection.productIds.map(id => products.find(product => product.id === id)).filter((product): product is Product => Boolean(product)) }))
  .filter(entry => entry.items.length);
 const ownOrders = community.orders.filter(order => order.email === user.email);
 const ownSellerRequest = community.sellerRequests.find(request => request.email === user.email);
 const localAccount = community.accounts.some(account => account.email === user.email);
 const selectedProfile = selectedSeller ? profiles[selectedSeller.email] : undefined;
 const threadProfile = thread ? profiles[thread.email] : undefined;
 const threadMessages = threadKey ? community.conversations[threadKey] ?? [] : [];
 const participatingEvent = events.find(event => event.id === participatingEventId);
 const heading=thread?.name ?? (admin && page === 'Painel' ? 'Painel administrativo' : page==='Início' ? 'Olá, '+user.name.split(' ')[0]+' 👋' : page);
 return <SafeAreaView style={[{flex:1,backgroundColor:C.cream},webDashboard,page === 'Mapa de São Luís' && Platform.OS === 'web' && {maxWidth:1440}]}><View style={styles.top}><View><Text style={styles.brandSmall}>✿ Firmina</Text><Text style={styles.role}>{roleLabel.toUpperCase()}</Text></View><TouchableOpacity style={styles.avatar} onPress={()=>navigateTo('Perfil')} accessibilityLabel="Abrir perfil">{profileImage(user) ? <Image source={profileImage(user)} accessibilityLabel={'Foto de perfil de '+user.name} style={{width:40,height:40,borderRadius:20}} /> : <Text style={{color:C.plum,fontWeight:'800'}}>{user.name.charAt(0)}</Text>}</TouchableOpacity></View><ScrollView keyboardShouldPersistTaps="handled" scrollEnabled={Platform.OS === 'web' || page !== 'Mapa de São Luís' || !mapGestureActive} contentContainerStyle={{padding:20,paddingBottom:120}}><BackLink onPress={goBack}/><Text style={styles.h1}>{heading}</Text>
 {(page === 'Catálogo' || (page === 'Início' && !seller)) && <>
  {page === 'Início' && !pickupEvent && seasonal.map(({ collection, items }) => <View key={collection.id} style={styles.season}>
   <Text style={styles.seasonKicker}>SELEÇÃO DA SEMMU · ATÉ {displayDate(collection.endsOn).slice(0, 5)}</Text>
   <Text style={styles.seasonTitle}>{collection.title}</Text>
   <ProductList data={items} onSelect={openProduct} />
  </View>)}
  {pickupEvent ? <Card>
   <Text style={styles.h2}>Retirada na {pickupEvent.title}</Text>
   <Text style={styles.sub}>{pickupEvent.date} · {pickupEvent.place}</Text>
   <Button title="Ver todo o catálogo" secondary onPress={() => setPickupEventId(null)} />
   <CategoryTabs value={category} onChange={setCategory} />
  </Card> : <PurchaseControls company={Boolean(user.company)} intent={intent} onIntent={setIntent} category={category} onCategory={setCategory}
   dateInput={eventDateInput} onDate={setEventDateInput} participantsInput={participantsInput} onParticipants={setParticipantsInput} />}
  {page === 'Início' && user.company && <Card>
   <Text style={styles.h2}>Compras para sua empresa</Text>
   <Text style={styles.sub}>Kits do Dia da Mulher, coffee break regional, cestas de fim de ano. Diga quantas pessoas e a data: a SEMMU monta o pedido com empreendedoras validadas.</Text>
   <Button title="Fazer pedido para empresa" onPress={() => open('Pedido para empresa')} />
   <Button title="Parceria institucional" secondary onPress={openPartnership} />
  </Card>}
  {seller && <Button title="＋ Cadastrar produto" onPress={() => openProductForm()} />}
  <Text style={[styles.h2, { marginTop: 8, marginBottom: 14 }]}>{pickupEvent ? 'Produtos com retirada confirmada' : storefrontHeading}</Text>
  {storefrontProducts.some(isDemonstration) && <Text style={styles.sub}>Os produtos identificados como demonstração não estão disponíveis para encomenda.</Text>}
  <ProductList data={storefrontProducts} onSelect={openProduct} intent={pickupEvent ? 'personal' : intent} />
  {!storefrontProducts.length && <Text style={styles.sub}>{intent === 'event' && !pickupEvent
   ? 'Ainda não há ofertas confirmadas para grupos nesta seleção. Quantidades e capacidade precisam ser informadas pelas empreendedoras.'
   : 'Nenhum produto disponível nesta seleção.'}</Text>}
  {page === 'Início' && <><Text style={[styles.h2, { marginTop: 24 }]}>Próximos eventos</Text>
   <EventList events={events.slice(0, 2)} canPickup={canPickup} onPickup={openPickup} />
   <Button title="Ver eventos" secondary onPress={() => navigateTo('Eventos')} /></>}
 </>}
 {seller && page === 'Início' && <>
  {!profiles[user.email]?.neighborhood && <Card>
   <Text style={styles.h2}>Complete seu perfil</Text>
   <Text style={styles.sub}>Bairro e história aparecem junto dos seus produtos e ajudam quem compra a confiar em você.</Text>
   <Button title="Completar perfil" onPress={() => navigateTo('Perfil')} />
  </Card>}
  {sellerOrders.map(order => <Card key={order.id}>
   <Text style={styles.kicker}>PEDIDO DE EMPRESA PELA SEMMU</Text>
   <Text style={styles.h2}>{order.occasion} · {order.people} pessoas</Text>
   <Text style={styles.sub}>{order.companyName} · {displayDate(order.date)}{order.budgetPerPerson !== undefined ? ' · cerca de ' + money(order.budgetPerPerson) + ' por pessoa' : ''}</Text>
   <Button title="Responder à SEMMU" onPress={() => openConversation(adminAccount.email)} />
  </Card>)}
  <View style={styles.stats}>
   <Stat n={ownProducts.length} label="Produtos publicados" />
   <Stat n={ownProducts.filter(suitableForEvent).length} label="Prontos para eventos" />
   <Stat n={waitingReplies} label="Conversas sem resposta" />
  </View>
  {ownProducts.length > 0 && ownProducts.some(product => !suitableForEvent(product) && !isDemonstration(product)) && <Text style={styles.sub}>
   Empresas e festas só encontram produtos marcados como "Também vendo para eventos e empresas". Abra um produto e toque em Editar.</Text>}
  <Button title="＋ Cadastrar produto" onPress={() => openProductForm()} />
  {waitingReplies > 0 && <Button title="Responder conversas" secondary onPress={() => navigateTo('Chat')} />}
  <Text style={[styles.h2, { marginTop: 20 }]}>Feiras e eventos da SEMMU</Text>
  {upcomingEvents.length ? <EventList events={upcomingEvents.slice(0, 2)} sellerEmail={user.email} onParticipate={event => { setParticipatingEventId(event.id!); setModal('Participar do evento'); }} /> :
   <Text style={styles.sub}>Nenhuma feira com data marcada agora. Quando a SEMMU marcar uma, ela aparece aqui.</Text>}
  <Button title="Ver o catálogo" secondary onPress={() => navigateTo('Catálogo')} />
 </>}
 {page === 'Produtos' && <><Text style={styles.sub}>Seus produtos publicados</Text>
  {seller && <Button title="＋ Cadastrar produto" onPress={() => openProductForm()} />}
  <ProductList data={products.filter(product => ownsProduct(user, product))} onSelect={openProduct} />
 </>}
 {page==='Eventos'&&<><Text style={styles.sub}>Oficinas e encontros que aproximam negócios e comunidade.</Text>{admin&&<Button title="＋ Cadastrar evento" onPress={()=>open('Novo evento')}/ >}<EventList events={events} canPickup={canPickup} onPickup={openPickup} admin={admin} sellerEmail={seller ? user.email : undefined} onParticipate={seller ? event => { setParticipatingEventId(event.id!); setModal('Participar do evento'); } : undefined} onCancel={(idx:number)=>{setEvents(events.map((e,i)=>i===idx?{...e,cancelled:true}:e));say('Cancelamento avisado às contas.')}}/></>}
 {page === 'Parcerias' && <>
  {user.company && <>
   <Text style={styles.h2}>Pedidos da sua empresa</Text>
   <Text style={styles.sub}>Informe a ocasião, quantas pessoas e a data. A SEMMU escolhe empreendedoras validadas que conseguem atender e passa o pedido a elas.</Text>
   <Button title="Fazer pedido para empresa" onPress={() => open('Pedido para empresa')} />
   {ownOrders.map(order => <Card key={order.id}>
    <Text style={styles.kicker}>{orderStatusLabels[order.status].toUpperCase()}</Text>
    <Text style={styles.h2}>{order.occasion} · {order.people} pessoas</Text>
    <Text style={styles.sub}>{displayDate(order.date)} · {order.categories.join(' e ')}{order.sellerEmails.length ? ' · ' + order.sellerEmails.length + (order.sellerEmails.length === 1 ? ' empreendedora' : ' empreendedoras') : ''}</Text>
   </Card>)}
   <Text style={[styles.h2, { marginTop: 20 }]}>Parceria institucional</Text>
   <Text style={styles.sub}>Para apoiar feiras, ceder espaço ou oferecer formação.</Text>
   <Button title="Quero fazer parte" secondary onPress={openPartnership} />
   <Text style={[styles.h2, { marginTop: 20 }]}>Quem já apoia</Text>
  </>}
  {Array.from(partners, ([name, description]) => <Card key={name}><Text style={styles.h2}>{name}</Text><Text style={styles.sub}>{description}</Text></Card>)}
 </>}
 {user.company && page === 'Parceria com a SEMMU' && <>
  <Card>
   <Text style={styles.h2}>Contato oficial</Text>
   <Text style={styles.sub}>gabinete@semmu.saoluis.ma.gov.br · (98) 99183-8954</Text>
   <Button title="Ver canais de contato da SEMMU" secondary onPress={openSemmuContact} />
  </Card>
  <Button title="Abrir chamado" disabled={hasOpenRequest} onPress={() => open('Abrir chamado')} />
  {ownRequests.map(request => <Card key={request.id}>
   <Text style={styles.h2}>{partnershipLabels[request.status]}</Text>
   <Text style={styles.sub}>{request.proposal}</Text>
   <Button title="Excluir chamado" danger onPress={() => deletePartnership(request.id)} />
  </Card>)}
 </>}
 {!admin && page === 'Chat' && <ConversationList contacts={contacts} onOpen={openConversation} emptyText={seller
  ? 'Nenhuma conversa ainda. Quando alguém falar com você sobre um produto, a conversa aparece aqui.'
  : 'Nenhuma conversa ainda. Abra um produto no catálogo e toque em Conversar.'} />}
 {!admin && thread && threadKey && <DirectConversation key={threadKey} contactName={thread.name} ownEmail={user.email}
  messages={community.conversations[threadKey] ?? []}
  draft={drafts[threadKey] ?? ''} onDraftChange={draft => setDrafts(current => ({ ...current, [threadKey]: draft }))}
  onMessage={text => setCommunity(current => ({
   ...current,
   conversations: {
    ...current.conversations,
    [threadKey]: [...(current.conversations[threadKey] ?? []), { sender: user.email, text }],
   },
  }))} />}
 {!admin && !seller && thread?.role === 'empreendedora' && threadProfile?.whatsapp && threadMessages.some(message => message.sender === user.email) && <Card>
  <Text style={styles.h2}>Prefere combinar pelo WhatsApp?</Text>
  <Text style={styles.sub}>{thread.name.split(' ')[0]} informou um número para pedidos. Sua primeira mensagem vai junto.</Text>
  <Button title="Continuar no WhatsApp" secondary onPress={() => {
   const first = threadMessages.find(message => message.sender === user.email)?.text ?? '';
   void Linking.openURL(whatsappLink(threadProfile.whatsapp, first)).catch(() => showAlert('Não foi possível abrir o WhatsApp'));
  }} />
 </Card>}
 {page==='Perfil'&&<>
  <Card><Text style={styles.h2}>{user.name}</Text><Text style={styles.sub}>{user.email}</Text><Text style={styles.sub}>{roleLabel}</Text>{user.documentLastFour && <Text style={styles.sub}>{user.company ? 'CNPJ' : 'CPF'} ••••{user.documentLastFour}</Text>}</Card>
  {seller && <Card>
   <Text style={styles.h2}>Sobre meu trabalho</Text>
   <SellerProfileForm key={JSON.stringify(profiles[user.email] ?? {})} initial={profiles[user.email]} onSave={profile => {
    setCommunity(current => ({ ...current, profiles: { ...current.profiles, [user.email]: profile } }));
    say('Perfil salvo.');
   }} />
  </Card>}
  {!seller && !admin && !user.company && <Card>
   <Text style={styles.h2}>Você também produz?</Text>
   {ownSellerRequest?.status === 'pendente' ? <Text style={styles.sub}>Pedido enviado. A SEMMU vai entrar em contato para validar seu cadastro.</Text> :
    ownSellerRequest?.status === 'validada' ? <Text style={styles.sub}>Cadastro validado pela SEMMU. Saia e entre de novo para começar a vender.</Text> :
    !localAccount ? <Text style={styles.sub}>Contas de demonstração não viram conta de vendedora. Crie uma conta para testar este caminho.</Text> : <>
     <Text style={styles.sub}>{ownSellerRequest?.status === 'recusada' ? 'Seu último pedido não foi aprovado. Você pode enviar de novo com mais detalhes.' :
      'Mulheres de São Luís que fazem artesanato ou comida podem vender pelo Firmina, com apoio da SEMMU.'}</Text>
     <Button title="Quero vender pelo Firmina" onPress={() => open('Quero vender')} />
    </>}
  </Card>}
  <Button title="Sair da conta" secondary onPress={logout}/><Button title="Excluir conta" danger onPress={() => open('Excluir conta')}/>
 </>}
 {admin && page === 'Painel' && <>
  <View style={styles.stats}>
   <Stat n={sellerAccounts.length} label="Empreendedoras"/><Stat n={products.length} label="Produtos"/>
   <Stat n={products.filter(suitableForEvent).length} label="Prontos para eventos"/>
  </View>
  <View style={styles.stats}>
   <Stat n={community.orders.filter(order => order.status !== 'fechado' && order.status !== 'cancelado').length} label="Pedidos abertos"/>
   <Stat n={Object.values(community.conversations).filter(thread => thread.length).length} label="Conversas"/>
   <Stat n={upcomingEvents.length} label="Feiras marcadas"/>
  </View>
  {(() => {
   const closed = community.orders.filter(order => order.status === 'fechado' && order.budgetPerPerson !== undefined);
   return closed.length > 0 && <Card>
    <Text style={styles.kicker}>IMPACTO ESTIMADO</Text>
    <Text style={styles.h2}>{money(closed.reduce((sum, order) => sum + order.people * order.budgetPerPerson!, 0))}</Text>
    <Text style={styles.sub}>Soma dos orçamentos informados pelas empresas em {closed.length} {closed.length === 1 ? 'pedido fechado' : 'pedidos fechados'}. É uma estimativa, não a renda confirmada das empreendedoras.</Text>
   </Card>;
  })()}
  <Button title="＋ Cadastrar vendedora" onPress={() => openSellerRegistration()} />
  <Button title="Acessar mapa da SEMMU" onPress={() => navigateTo('Mapa')} />
  <Button title="Ver pedidos e chamados" secondary onPress={() => navigateTo('Pedidos')} />
  <Card>
   <Text style={styles.h2}>Atividade recente</Text>
   <Text style={styles.sub}>Pedidos de empresas para montar: {community.orders.filter(order => order.status === 'recebido').length}</Text>
   <Text style={styles.sub}>Pedidos para vender aguardando validação: {community.sellerRequests.filter(request => request.status === 'pendente').length}</Text>
   <Text style={styles.sub}>Chamados de parceria aguardando análise: {community.partnerships.filter(request => request.status === 'pendente').length}</Text>
   <Text style={styles.sub}>Próxima feira: {upcomingEvents[0] ? upcomingEvents[0].title + ', ' + upcomingEvents[0].date : 'nenhuma com data marcada'}</Text>
  </Card>
  <Card>
   <Text style={styles.h2}>Coleções da estação</Text>
   <Text style={styles.sub}>Uma seleção de produtos que aparece no início do app para compradoras e empresas durante o período escolhido.</Text>
   {community.collections.map(collection => <View key={collection.id} style={styles.mapRow}>
    <View style={{ flex: 1 }}><Text style={{ color: C.ink, fontWeight: '700' }}>{collection.title}</Text>
     <Text style={{ color: C.muted, fontSize: 13 }}>{displayDate(collection.startsOn)} a {displayDate(collection.endsOn)} · {collection.productIds.length} produtos</Text></View>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={'Remover coleção ' + collection.title} onPress={() => removeCollection(collection.id)} style={{ minHeight: 44, justifyContent: 'center' }}>
     <Text style={{ color: '#A32235', fontWeight: '700' }}>Remover</Text></TouchableOpacity>
   </View>)}
   <Button title="＋ Criar coleção" secondary onPress={() => { setCollectionPicks([]); setCollectionDates({ start: '', end: '' }); open('Nova coleção'); }} />
  </Card>
  <Button title="Ver catálogo" secondary onPress={() => navigateTo('Catálogo')} />
  <Text style={styles.section}>EM DESTAQUE</Text>
  <ProductList data={balancedHighlights(products)} onSelect={openProduct} />
  <Text style={styles.section}>PRÓXIMOS EVENTOS</Text>
  <EventList events={events.slice(0, 2)} />
 </>}
 {admin && page === 'Vendedoras' && <>
  {community.sellerRequests.filter(request => request.status === 'pendente').length > 0 && <Text style={styles.h2}>Querem vender pelo Firmina</Text>}
  {community.sellerRequests.filter(request => request.status === 'pendente').map(request => <Card key={request.id}>
   <Text style={styles.h2}>{request.name} · {request.neighborhood}</Text>
   <Text style={styles.sub}>{request.work}</Text>
   <Text style={styles.sub}>{request.email}</Text>
   <Button title="Validar e preencher cadastro" onPress={() => openSellerRegistration(null, request.id)} />
   <Button title="Recusar" secondary onPress={() => showAlert('Recusar pedido', 'A pessoa poderá enviar um novo pedido.', [{ text: 'Voltar', style: 'cancel' }, { text: 'Recusar', style: 'destructive', onPress: () => rejectSellerRequest(request.id) }])} />
  </Card>)}
  <Button title="＋ Validar e cadastrar" onPress={() => openSellerRegistration()} />
  <Text style={[styles.h2, { marginTop: 20 }]}>Cadastros socioeconômicos</Text>
  {community.sellerRegistrations.length === 0 && <Text style={styles.sub}>Nenhum cadastro preenchido neste aparelho.</Text>}
  {community.sellerRegistrations.map(registration => {
   const expanded = expandedSellerCode === registration.code;
   return <Card key={registration.code}>
    <Text style={styles.h2}>{registration.name}</Text>
    <Text style={styles.sub}>Cadastro validado</Text>
    {expanded && <>
     <SellerRegistrationDetails registration={registration} />
     <Button title="Editar cadastro" secondary onPress={() => openSellerRegistration(registration)} />
    </>}
    <Button title={expanded ? 'Ocultar dados' : 'Consultar cadastro'} secondary
     onPress={() => setExpandedSellerCode(expanded ? null : registration.code)} />
   </Card>;
  })}
  <Text style={[styles.h2, { marginTop: 20 }]}>Empreendedoras no app</Text>
  {sellerAccounts.map(account => {
   const own = products.filter(product => ownsProduct(account, product));
   return <Card key={account.email}>
    <Text style={styles.h2}>{account.name}{profiles[account.email]?.neighborhood ? ' · ' + profiles[account.email].neighborhood : ''}</Text>
    <Text style={styles.sub}>{own.length} {own.length === 1 ? 'produto' : 'produtos'} · {own.filter(suitableForEvent).length} prontos para eventos{demoUsers.some(demo => demo.email === account.email) ? ' · conta de demonstração' : ''}</Text>
   </Card>;
  })}
 </>}
 {admin && page === 'Pedidos' && <>
  <Text style={styles.h2}>Pedidos de empresas</Text>
  {community.orders.length === 0 && <Text style={styles.sub}>Nenhum pedido de empresa ainda. Empresas fazem pedidos pela aba Parcerias.</Text>}
  {community.orders.map(order => {
   const candidates = sellersForOrder(order, products, accounts);
   const picks = orderPicks[order.id] ?? candidates.map(candidate => candidate.seller.email);
   return <Card key={order.id}>
    <Text style={styles.kicker}>{orderStatusLabels[order.status].toUpperCase()}</Text>
    <Text style={styles.h2}>{order.companyName}: {order.occasion}</Text>
    <Text style={styles.sub}>{order.people} pessoas · {displayDate(order.date)} · {order.categories.join(' e ')}{order.budgetPerPerson !== undefined ? ' · cerca de ' + money(order.budgetPerPerson) + ' por pessoa' : ''}</Text>
    {order.notes !== '' && <Text style={styles.sub}>“{order.notes}”</Text>}
    {order.status === 'em montagem' && <>
     {candidates.length === 0 ? <Text style={styles.sub}>Nenhuma empreendedora tem produtos prontos para eventos nessas categorias. Peça que marquem "Também vendo para eventos e empresas" nos produtos.</Text> : <>
      <Text style={styles.fieldLabel}>Empreendedoras que podem atender</Text>
      {candidates.map(({ seller: candidate, offers }) => {
       const checked = picks.includes(candidate.email);
       return <TouchableOpacity key={candidate.email} accessibilityRole="checkbox" accessibilityState={{ checked }}
        onPress={() => setOrderPicks(current => ({ ...current, [order.id]: checked ? picks.filter(email => email !== candidate.email) : [...picks, candidate.email] }))}
        style={[styles.pick, checked && styles.pickOn]}>
        <Text style={{ color: C.ink, fontWeight: '700' }}>{checked ? '☑ ' : '☐ '}{candidate.name}{profiles[candidate.email]?.neighborhood ? ' · ' + profiles[candidate.email].neighborhood : ''}</Text>
        {offers.map(({ product, estimate }) => <Text key={product.id} style={{ color: C.muted, fontSize: 13, lineHeight: 19 }}>
         {product.name}{estimate && product.saleUnit ? ': ' + unitCount(estimate.quantity, product.saleUnit) + ', cerca de ' + money(estimate.total) : ': quantidade a combinar'}</Text>)}
       </TouchableOpacity>;
      })}
      <Button title={'Enviar pedido a ' + picks.length + (picks.length === 1 ? ' empreendedora' : ' empreendedoras')} disabled={!picks.length} onPress={() => sendOrderToSellers(order, picks)} />
     </>}
    </>}
    {order.status === 'enviado às empreendedoras' && order.sellerEmails.map(email => {
     const reply = (community.conversations[conversationKey(user.email, email)] ?? []).filter(message => message.sender === email).at(-1);
     return <Text key={email} style={styles.sub}>{accounts.find(account => account.email === email)?.name ?? email}: {reply ? '“' + reply.text + '”' : 'aguardando resposta'}</Text>;
    })}
    {orderActions[order.status].map(action => <Button key={action.status} title={action.label} secondary onPress={() => moveOrder(order.id, action.status)} />)}
   </Card>;
  })}
  <Text style={[styles.h2, { marginTop: 20 }]}>Chamados de parceria</Text>
  {community.partnerships.length === 0 && <Text style={styles.sub}>Nenhuma proposta recebida.</Text>}
  {community.partnerships.map(request => <Card key={request.id}>
   <Text style={styles.h2}>{request.companyName}</Text>
   <Text style={styles.sub}>{request.proposal}</Text>
   <Text style={styles.sub}>{partnershipLabels[request.status]}</Text>
   {partnershipActions[request.status].map(action => <Button key={action.status} title={action.label} secondary
    onPress={() => updatePartnership(request.id, action.status)} />)}
  </Card>)}
 </>}
 {admin && page === 'Mapa' && <SemmuMap onPlanEvent={place => open('Novo evento', place)} onViewMap={() => navigateTo('Mapa de São Luís')} />}
 {admin && page === 'Mapa de São Luís' && <SaoLuisMap onGestureChange={setMapGestureActive} />}
 {toast!==''&&<View style={styles.toast}><Text style={{color:C.white,fontWeight:'700'}}>{toast}</Text></View>}</ScrollView><TabBar tabs={nav} active={activePage} onSelect={navigateTo} />
 <Modal visible={!!modal} transparent animationType="slide" onRequestClose={()=>{if(!authBusy)setModal('')}}><View style={styles.scrim}><View style={[styles.sheet,webSheet,modal !== 'Excluir conta' && modal !== 'Abrir chamado' && { maxHeight: '94%' }]}>{modal !== 'Detalhes do produto' && <Text style={styles.h2}>{modal === 'Validar vendedora' && editingSeller ? 'Editar cadastro da vendedora' : modal}</Text>}{modal === 'Abrir chamado' && user.company ? <>
 <TextInput accessibilityLabel="Proposta de parceria" placeholder="Descreva a atividade, o local e como sua empresa pode colaborar"
  value={form} onChangeText={setForm} maxLength={700} multiline style={[styles.input, { minHeight: 110, textAlignVertical: 'top' }]} />
 <Button title="Enviar proposta" onPress={submitPartnership} />
</> : modal === 'Excluir conta' ? <>
 <Text style={styles.sub}>Esta ação remove sua conta, suas conversas, seus chamados e seus produtos cadastrados neste dispositivo.</Text>
 <Button title={authBusy ? 'Excluindo…' : 'Confirmar exclusão'} danger disabled={authBusy} onPress={deleteAccount} />
</> : modal === 'Detalhes do produto' && selectedProduct ? <ScrollView keyboardShouldPersistTaps="handled">
 {selectedProductPhoto && <Image source={selectedProductPhoto} accessibilityLabel={'Foto de ' + selectedProduct.name}
  resizeMode="contain" style={[styles.productImage, { height: 200, marginBottom: 12 }]} />}
 <Text style={styles.h2}>{selectedProduct.name}</Text>
 <Text style={styles.sub}>Feito por {selectedProduct.owner}{selectedProfile?.neighborhood ? ', ' + selectedProfile.neighborhood : ''}</Text>
 {selectedSeller && <Text style={styles.badge}>✓ Empreendedora validada pela SEMMU</Text>}
 {selectedProfile?.story ? <Text style={styles.story}>“{selectedProfile.story}”</Text> : null}
 {selectedCopy && <><Text style={styles.h2}>{selectedCopy.headline}</Text><Text style={styles.sub}>{selectedCopy.description}</Text></>}
 <Text style={styles.h2}>{selectedProduct.priceOnRequest ? 'Preço a combinar' : 'R$ ' + selectedProduct.price}{selectedProduct.saleUnit && !selectedProduct.priceOnRequest ? ' / ' + selectedProduct.saleUnit : ''}</Text>
 <ProductFacts product={selectedProduct} />
 {selectedContext.intent === 'event' && <>
  <Text style={styles.sub}>{selectedContext.date && selectedContext.participants
   ? 'Seu evento: ' + displayDate(selectedContext.date) + ', ' + selectedContext.participants + (selectedContext.participants === 1 ? ' pessoa' : ' pessoas')
   : 'Informe a data e quantas pessoas vão.'}</Text>
  {selectedEstimate && selectedProduct.saleUnit ? <Text style={styles.sub}>Para {selectedContext.participants} {selectedContext.participants === 1 ? 'pessoa' : 'pessoas'}: {unitCount(selectedEstimate.quantity, selectedProduct.saleUnit)}, cerca de {money(selectedEstimate.total)}. {sellerFirstName(selectedSeller)} confirma se consegue fazer e entregar.</Text> :
   <Text style={styles.sub}>Pergunte a {sellerFirstName(selectedSeller)} a quantidade e o preço para o seu grupo.</Text>}
 </>}
 {selectedContext.fair && <Text style={styles.sub}>Retirada: {selectedContext.fair.title} · {displayDate(selectedContext.fair.startsAt)} · {selectedContext.fair.place}</Text>}
 {ownsProduct(user, selectedProduct) &&
  <><Button title="Editar produto" secondary onPress={() => openProductForm(selectedProduct)} />
  <Button title="Excluir produto" danger onPress={() => confirmProductDeletion(selectedProduct)} /></>}
 {isDemonstration(selectedProduct) ? <Text style={styles.sub}>Este produto é uma demonstração e ainda não pode ser encomendado.</Text> :
  user.role === 'publico' && (selectedSeller ? eventDataMissing ? <Button title="Informar data e pessoas"
   onPress={() => { setModal(''); navigateTo('Catálogo'); }} /> :
   <><Text style={styles.sub}>Vamos abrir o chat com uma mensagem pronta. Você pode editar antes de enviar.</Text>
    <Button title={(selectedContext.fair ? 'Combinar retirada com ' : 'Conversar com ') + sellerFirstName(selectedSeller)} onPress={() => contactProductOwner(selectedProduct)} /></> :
   <Text style={styles.sub}>{selectedProduct.owner.split(' ')[0]} ainda não recebe mensagens pelo app.</Text>)}
 <ProductReviews key={selectedProduct.id} reviews={selectedProduct.reviews ?? []} authorEmail={user.email}
  onSave={(rating, comment) => saveProductReview(selectedProduct.id, rating, comment)} />
</ScrollView> : (modal === 'Novo produto' || modal === 'Editar produto') && seller ? <ScrollView keyboardShouldPersistTaps="handled">
 <ProductForm key={editingProductId ?? 'new'} submitLabel={editingProductId ? 'Salvar alterações' : 'Publicar produto'}
  initial={editingProductId && products.find(product => product.id === editingProductId) ? formValuesFromProduct(products.find(product => product.id === editingProductId)!) : emptyProductForm()}
  hasPhoto={Boolean(photo)} onPickPhoto={choosePhoto} onSave={saveProduct} />
</ScrollView> : modal === 'Pedido para empresa' && user.company ? <ScrollView keyboardShouldPersistTaps="handled">
 <CorporateOrderForm onSubmit={submitOrder} />
</ScrollView> : modal === 'Quero vender' ? <ScrollView keyboardShouldPersistTaps="handled">
 <SellerRequestForm name={user.name} onSubmit={submitSellerRequest} />
</ScrollView> : modal === 'Participar do evento' && seller && participatingEvent ? <ScrollView>
 <Text style={styles.sub}>{participatingEvent.title} · {participatingEvent.date} · {participatingEvent.place}</Text>
 <Text style={styles.sub}>Escolha os produtos que você vai levar. Quem comprar pelo app pode combinar a retirada na feira.</Text>
 {(() => {
  const available = ownProducts.filter(product => !isDemonstration(product));
  const chosen = new Set((participatingEvent.pickups ?? []).filter(link => link.sellerEmail === user.email).map(link => link.productId));
  if (!available.length) return <Text style={styles.sub}>Produtos de demonstração não entram na retirada. Cadastre um produto para participar.</Text>;
  return <ParticipationPicker products={available} initial={[...chosen]} onSave={saveParticipation} />;
 })()}
</ScrollView> : modal === 'Nova coleção' && admin ? <ScrollView keyboardShouldPersistTaps="handled">
 <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
  {['Cesta maranhense de Natal', 'Kit 8 de Março', 'São João', 'Lembranças de São Luís'].map(title =>
   <TouchableOpacity key={title} accessibilityRole="button" onPress={() => setForm(title)} style={[styles.pick, { marginVertical: 0 }, form === title && styles.pickOn]}>
    <Text style={{ color: C.plum, fontWeight: '700' }}>{title}</Text></TouchableOpacity>)}
 </View>
 <TextInput accessibilityLabel="Nome da coleção" placeholder="Nome da coleção" value={form} onChangeText={setForm} maxLength={60} style={styles.input} />
 <View style={{ flexDirection: 'row', gap: 10 }}>
  <TextInput accessibilityLabel="Início (DD/MM/AAAA)" placeholder="Início DD/MM/AAAA" value={collectionDates.start} maxLength={10}
   keyboardType="number-pad" onChangeText={text => setCollectionDates(current => ({ ...current, start: maskDate(text) }))} style={[styles.input, { flex: 1 }]} />
  <TextInput accessibilityLabel="Fim (DD/MM/AAAA)" placeholder="Fim DD/MM/AAAA" value={collectionDates.end} maxLength={10}
   keyboardType="number-pad" onChangeText={text => setCollectionDates(current => ({ ...current, end: maskDate(text) }))} style={[styles.input, { flex: 1 }]} />
 </View>
 <Text style={styles.fieldLabel}>Produtos da coleção</Text>
 {products.map(product => {
  const checked = collectionPicks.includes(product.id);
  return <TouchableOpacity key={product.id} accessibilityRole="checkbox" accessibilityState={{ checked }}
   onPress={() => setCollectionPicks(current => checked ? current.filter(id => id !== product.id) : [...current, product.id])}
   style={[styles.pick, checked && styles.pickOn]}>
   <Text style={{ color: C.ink }}>{checked ? '☑ ' : '☐ '}{product.name} · {product.owner}{isDemonstration(product) ? ' (demonstração)' : ''}</Text>
  </TouchableOpacity>;
 })}
 <Button title="Criar coleção" onPress={saveCollection} />
</ScrollView> : modal==='Novo evento' && admin ? <>
 <TextInput accessibilityLabel="Nome do evento ou oficina" placeholder="Nome do evento ou oficina" value={form} onChangeText={setForm} style={styles.input}/>
 <TextInput accessibilityLabel="Local do evento" placeholder="Local do evento" value={eventPlace} onChangeText={setEventPlace} style={styles.input}/>
 <View style={{ flexDirection: 'row', gap: 10 }}>
  <TextInput accessibilityLabel="Data (DD/MM/AAAA)" placeholder="Data DD/MM/AAAA" value={eventDateText} onChangeText={text => setEventDateText(maskDate(text))} keyboardType="number-pad" maxLength={10} style={[styles.input, { flex: 1 }]} />
  <TextInput accessibilityLabel="Horário (HH:MM)" placeholder="Horário HH:MM" value={eventTimeText} onChangeText={text => setEventTimeText(maskTime(text))} keyboardType="number-pad" maxLength={5} style={[styles.input, { flex: 1 }]} />
 </View>
 <Button title="Cadastrar evento" onPress={addEvent}/>
</>:modal === 'Validar vendedora' && admin ?
 <SellerRegistrationForm initial={editingSeller} busy={authBusy} onSave={saveSellerRegistration} />
 : null}<TouchableOpacity disabled={authBusy} onPress={()=>setModal('')} style={{padding:16,alignItems:'center'}}><Text style={{color:C.purple}}>{modal === 'Detalhes do produto' ? 'Fechar' : 'Cancelar'}</Text></TouchableOpacity></View></View></Modal></SafeAreaView>
}
const tabIcons: Record<string, keyof typeof Ionicons.glyphMap> = {
 Início: 'home', Catálogo: 'storefront', Produtos: 'pricetags', Eventos: 'calendar', Parcerias: 'business',
 Chat: 'chatbubbles', Perfil: 'person-circle', Painel: 'stats-chart', Vendedoras: 'people', Pedidos: 'receipt', Mapa: 'map',
};
function TabBar({ tabs, active, onSelect }: { tabs: string[]; active: string; onSelect: (tab: string) => void }) {
 const insets = useSafeAreaInsets();
 return <View style={[styles.nav, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
  {tabs.map(tab => {
   const selected = active === tab;
   const icon = tabIcons[tab] ?? 'ellipse';
   return <TouchableOpacity key={tab} accessibilityRole="tab" accessibilityState={{ selected }} accessibilityLabel={tab}
    onPress={() => onSelect(tab)} style={styles.navItem}>
    <View style={styles.navIcon}>
     <Ionicons name={(selected ? icon : icon + '-outline') as keyof typeof Ionicons.glyphMap} size={24} color={selected ? C.purple : C.muted} />
    </View>
    <Text numberOfLines={1} style={[styles.navLabel, selected && styles.navLabelSelected]}>{tab}</Text>
   </TouchableOpacity>;
  })}
 </View>;
}
function Button({ title, onPress, secondary = false, danger = false, disabled = false }: {
 title: string; onPress: () => void; secondary?: boolean; danger?: boolean; disabled?: boolean;
}) {
 return (
  <TouchableOpacity accessibilityRole="button" onPress={onPress} disabled={disabled}
   style={[styles.button, secondary && { backgroundColor: C.white, borderWidth: 1, borderColor: C.line },
    danger && { backgroundColor: '#FBE9EA', borderWidth: 1, borderColor: '#E7AFB4' }, disabled && { opacity: 0.5 }]}>
   <Text style={[styles.buttonText, secondary && { color: C.plum }, danger && { color: '#A32235' }]}>{title}</Text>
  </TouchableOpacity>
 );
}
function Card({children}:any){return <View style={styles.card}>{children}</View>}
function Stat({n,label}:any){return <View style={styles.stat}><Text style={{fontSize:22,fontWeight:'900',color:C.purple}}>{n}</Text><Text style={{fontSize:11,color:C.muted}}>{label}</Text></View>}
function ParticipationPicker({ products, initial, onSave }: { products: Product[]; initial: string[]; onSave: (ids: string[]) => void }) {
 const [picked, setPicked] = useState(initial);
 return <>
  {products.map(product => {
   const checked = picked.includes(product.id);
   return <TouchableOpacity key={product.id} accessibilityRole="checkbox" accessibilityState={{ checked }}
    onPress={() => setPicked(current => checked ? current.filter(id => id !== product.id) : [...current, product.id])}
    style={[styles.pick, checked && styles.pickOn]}>
    <Text style={{ color: C.ink }}>{checked ? '☑ ' : '☐ '}{product.name}</Text>
   </TouchableOpacity>;
  })}
  <Button title={picked.length ? 'Confirmar presença com ' + picked.length + (picked.length === 1 ? ' produto' : ' produtos') : initial.length ? 'Não vou mais participar' : 'Escolha ao menos um produto'}
   disabled={!picked.length && !initial.length} onPress={() => onSave(picked)} />
 </>;
}
function DotGrid() {
 // The ELOS dot grid, also used next to the welcome photo.
 return <View style={styles.dotGrid} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
  {Array.from({ length: 12 }, (_, index) => <View key={index} style={styles.dot} />)}
 </View>;
}
function CategoryTabs({ value, onChange }: { value: Category | 'Todas'; onChange: (category: Category | 'Todas') => void }) {
 return <View style={styles.tabs} accessibilityRole="tablist">
  {(['Todas', ...categories] as const).map(option => {
   const selected = value === option;
   return <TouchableOpacity key={option} accessibilityRole="tab" accessibilityState={{ selected }}
    onPress={() => onChange(option)} style={[styles.tab, selected && styles.tabSelected]}>
    <Text style={[styles.tabText, selected && styles.tabTextSelected]}>{option}</Text>
   </TouchableOpacity>;
  })}
 </View>;
}
function PurchaseControls({ intent, onIntent, category, onCategory, dateInput, onDate, participantsInput, onParticipants, company = false }: {
 company?: boolean; intent: PurchaseIntent; onIntent: (intent: PurchaseIntent) => void;
 category: Category | 'Todas'; onCategory: (category: Category | 'Todas') => void;
 dateInput: string; onDate: (date: string) => void; participantsInput: string; onParticipants: (value: string) => void;
}) {
 const participants = participantCount(participantsInput);
 return <View>
  <View style={styles.intentPanel}>
   <DotGrid />
   <Text style={styles.intentQuestion}>{company ? 'Que tipo de compra?' : 'Para quem é a compra?'}</Text>
   <View style={styles.segment} accessibilityRole="radiogroup">
    {(['personal', 'event'] as const).map(option => {
     const selected = intent === option;
     return <TouchableOpacity key={option} accessibilityRole="radio" accessibilityState={{ checked: selected }}
      onPress={() => onIntent(option)} style={[styles.segmentOption, selected && styles.segmentSelected]}>
      <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>{option === 'personal' ? (company ? 'Para a empresa' : 'Para mim') : 'Para um evento'}</Text>
     </TouchableOpacity>;
    })}
   </View>
   {company && intent === 'personal' && <Text style={[styles.intentNote, { marginTop: 14 }]}>Presentes para clientes, decoração do escritório e compras avulsas.</Text>}
   {intent === 'event' && <View style={{ marginTop: 18 }}>
    <Text style={styles.intentNote}>Conte sobre seu evento para consultar alimentação e lembranças.</Text>
    <View style={styles.eventFields}>
     <View style={{ flex: 1, minWidth: 140 }}>
      <Text style={styles.intentLabel}>Data do evento</Text>
      <TextInput accessibilityLabel="Data do evento (DD/MM/AAAA)" placeholder="DD/MM/AAAA" placeholderTextColor="#8A8291" value={dateInput}
       onChangeText={text => onDate(maskDate(text))} keyboardType="number-pad" maxLength={10} style={styles.intentInput} />
     </View>
     <View style={{ flex: 1, minWidth: 140 }}>
      <Text style={styles.intentLabel}>Participantes</Text>
      <TextInput accessibilityLabel="Número de participantes" placeholder="Quantas pessoas?" placeholderTextColor="#8A8291" value={participantsInput}
       onChangeText={onParticipants} keyboardType="number-pad" maxLength={9} style={styles.intentInput} />
     </View>
    </View>
    {dateInput !== '' && !eventDate(dateInput) && <Text style={styles.intentError}>Informe uma data válida, de hoje em diante, no formato DD/MM/AAAA.</Text>}
    {participantsInput !== '' && !participants && <Text style={styles.intentError}>Informe um número inteiro maior que zero.</Text>}
    {participants && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
     {([['Gastronomia', 'Montar o café para ' + participants + (participants === 1 ? ' pessoa' : ' pessoas')],
       ['Artesanato', 'Escolher lembranças para ' + participants + (participants === 1 ? ' convidado' : ' convidados')]] as const)
      .map(([target, label]) => <TouchableOpacity key={target} accessibilityRole="button" accessibilityState={{ selected: category === target }}
       onPress={() => onCategory(target)} style={[styles.shortcut, category === target && styles.shortcutSelected]}>
       <Text style={[styles.shortcutText, category === target && { color: C.plum }]}>{label}</Text>
      </TouchableOpacity>)}
    </View>}
   </View>}
  </View>
  <CategoryTabs value={category} onChange={onCategory} />
 </View>;
}
function ProductFacts({ product }: { product: Product }) {
 const details = [
  ...practicalFacts(product),
  product.dimensions && 'Medidas: ' + product.dimensions,
  product.length && 'Comprimento: ' + product.length,
  product.models?.length && 'Modelos: ' + product.models.join(', '),
  product.flavors?.length && 'Sabores: ' + product.flavors.join(', '),
  product.composition && 'Composição: ' + product.composition,
  positiveInteger(product.unitsPerSale) && product.saleUnit && product.unitsPerSale + ' unidades por ' + product.saleUnit,
  positiveInteger(product.minimumOrder) && product.saleUnit && 'Pedido mínimo: ' + product.minimumOrder + ' × ' + product.saleUnit,
  positiveInteger(product.orderMultiple) && product.saleUnit && 'Pedidos em múltiplos de ' + product.orderMultiple + ' × ' + product.saleUnit,
  product.deliveryTerms,
 ].filter((text): text is string => typeof text === 'string' && text.length > 0);
 return <>
  {details.map((text, index) => <Text key={index} style={styles.sub}>{text}</Text>)}
  {product.photos?.map((photo, index) => <View key={index}>
   <Image source={{ uri: photo.uri }} accessibilityLabel={photo.caption} resizeMode="contain"
    style={[styles.productImage, { height: 220 }]} />
   <Text style={styles.sub}>{photo.caption}</Text>
  </View>)}
 </>;
}
function ProductList({ data, onSelect, intent = 'personal' }: {
 data: Product[]; onSelect: (product: Product) => void; intent?: PurchaseIntent;
}) {
 const { width } = useWindowDimensions();
 const columns = Platform.OS === 'web' && width >= 760 ? 3 : 2;
 return <View style={[styles.grid, { gap: columns === 3 ? 20 : 14 }]}>{data.map(product => {
  const photo = productImageSource(product);
  const copy = productCopy(product);
  const practical = practicalFacts(product)[0];
  const headline = intent === 'event' && product.eventOffer ? eventOfferCopy[product.eventOffer] : copy?.headline;
  const price = product.priceOnRequest ? 'Preço a combinar' :
   'R$ ' + product.price + (product.saleUnit ? ' / ' + product.saleUnit : '');
  const action = copy?.button ?? (intent === 'event' ? 'Consultar oferta' : 'Ver detalhes');
  const demo = isDemonstration(product);
  return <TouchableOpacity key={product.id} accessibilityRole="button" onPress={() => onSelect(product)}
   accessibilityLabel={product.name + ', de ' + product.owner + ', ' + price + (demo ? ', demonstração' : '') + '. ' + action}
   style={[styles.product, { width: columns === 3 ? '31%' : '47.5%' }]}>
   <View>
    <View style={[styles.productPhoto, copy?.id === 'demo-bolsa' && { backgroundColor: C.white }]}>
     {photo ? <Image source={photo} accessibilityLabel={'Foto de ' + product.name}
      resizeMode={copy?.id === 'demo-bolsa' ? 'contain' : 'cover'} style={{ width: '100%', height: '100%' }} /> :
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 12 }}>
       <Text style={{ color: C.plum, textAlign: 'center' }}>Foto não disponível</Text>
      </View>}
    </View>
    {demo && <Text style={styles.demoBadge}>Demonstração</Text>}
   </View>
   <Text style={styles.productName}>{product.name}</Text>
   <Text style={styles.productMaker}>por {product.owner}</Text>
   {headline && <Text style={styles.productHeadline}>{headline}</Text>}
   <Text style={styles.productPrice}>{price}</Text>
   {practical && <Text style={styles.fieldHelp}>{practical}</Text>}
   {!!product.reviews?.length && <ProductRating reviews={product.reviews} />}
   <Text style={styles.productAction}>{action}</Text>
  </TouchableOpacity>;
 })}</View>;
}
function EventList({ events, admin, onCancel, canPickup, onPickup, sellerEmail, onParticipate }: {
 events: Event[]; admin?: boolean; onCancel?: (index: number) => void;
 canPickup?: (event: Event) => boolean; onPickup?: (event: Event) => void;
 sellerEmail?: string; onParticipate?: (event: Event) => void;
}) {
 return <>{events.map((event, index) => <Card key={event.id ?? index}>
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
   <Text style={{ fontSize: 12, color: event.cancelled ? '#AA3838' : C.purple, fontWeight: '800' }}>{event.cancelled ? 'CANCELADO' : 'EVENTO / OFICINA'}</Text>
   <Text style={{ color: C.muted, fontSize: 12 }}>{event.date}</Text>
  </View>
  <Text style={styles.h2}>{event.title}</Text><Text style={styles.sub}>⌖ {event.place}</Text>
  {!admin && !sellerEmail && onPickup && canPickup?.(event) && <Button title="Ver o que posso retirar na feira" secondary onPress={() => onPickup(event)} />}
  {sellerEmail && onParticipate && event.id && event.startsAt && !event.cancelled && Date.parse(event.startsAt) > Date.now() && <>
   {event.participantEmails?.includes(sellerEmail) && <Text style={styles.sub}>{(() => { const count = (event.pickups ?? []).filter(link => link.sellerEmail === sellerEmail).length; return 'Você confirmou presença com ' + count + (count === 1 ? ' produto.' : ' produtos.'); })()}</Text>}
   <Button title={event.participantEmails?.includes(sellerEmail) ? 'Alterar meus produtos' : 'Vou participar e levar produtos'} secondary onPress={() => onParticipate(event)} />
  </>}
  {admin && !event.cancelled && onCancel && <Button title="Cancelar evento" secondary
   onPress={() => showAlert('Cancelar evento', 'As contas cadastradas serão avisadas.', [{ text: 'Voltar' }, { text: 'Confirmar', onPress: () => onCancel(index) }])} />}
 </Card>)}</>;
}
const styles:any={
 intentPanel:{backgroundColor:C.plum,borderRadius:24,borderTopLeftRadius:44,padding:22,paddingTop:26,marginTop:4,overflow:'hidden'},
 dotGrid:{position:'absolute',top:18,right:18,width:62,flexDirection:'row',flexWrap:'wrap',gap:8},
 dot:{width:7,height:7,borderRadius:4,backgroundColor:C.yellow},
 intentQuestion:{fontFamily:F.bold,fontSize:21,lineHeight:27,color:C.white,marginBottom:16,paddingRight:76},
 segment:{flexDirection:'row',backgroundColor:'#ffffff1f',borderRadius:16,padding:4,maxWidth:460},
 segmentOption:{flex:1,minHeight:48,borderRadius:12,alignItems:'center',justifyContent:'center',paddingHorizontal:8},
 segmentSelected:{backgroundColor:C.yellow},
 segmentText:{fontFamily:F.semi,fontSize:15,color:'#EBDDF0',textAlign:'center'},
 segmentTextSelected:{fontFamily:F.bold,color:C.plum},
 intentNote:{color:'#EBDDF0',lineHeight:21},
 eventFields:{flexDirection:'row',flexWrap:'wrap',gap:12,marginTop:12,maxWidth:460},
 intentLabel:{fontFamily:F.semi,color:C.white,fontSize:14,marginBottom:6},
 intentInput:{backgroundColor:C.white,borderRadius:12,paddingHorizontal:14,minHeight:48,color:C.ink,fontSize:16},
 intentError:{color:C.yellow,fontSize:13,lineHeight:19,marginTop:8},
 shortcut:{minHeight:44,justifyContent:'center',paddingHorizontal:14,borderRadius:22,borderWidth:1,borderColor:'#ffffff66'},
 shortcutSelected:{backgroundColor:C.white,borderColor:C.white},
 shortcutText:{fontFamily:F.semi,color:C.white,fontSize:14},
 tabs:{flexDirection:'row',gap:22,marginTop:18,marginBottom:14,borderBottomWidth:1,borderColor:'#E6DCE8'},
 tab:{minHeight:44,justifyContent:'center',borderBottomWidth:3,borderColor:'transparent',marginBottom:-1},
 tabSelected:{borderColor:C.purple},
 tabText:{fontFamily:F.semi,fontSize:16,color:C.muted},
 tabTextSelected:{fontFamily:F.bold,color:C.ink},
 productPhoto:{width:'100%',aspectRatio:1,borderRadius:8,borderTopLeftRadius:36,backgroundColor:C.lilac,overflow:'hidden'},
 demoBadge:{position:'absolute',top:10,right:10,backgroundColor:C.white,borderWidth:1,borderColor:'#DED0E0',color:C.plum,fontSize:11,fontWeight:'700',paddingHorizontal:8,paddingVertical:3,borderRadius:10,overflow:'hidden'},
 productName:{fontFamily:F.bold,fontSize:17,lineHeight:22,color:C.ink,marginTop:12},
 productMaker:{color:'#61586A',fontSize:13,marginTop:2},
 productHeadline:{color:C.plum,fontSize:14,lineHeight:20,marginTop:8},
 productPrice:{fontFamily:F.display,fontSize:17,color:C.purple,marginTop:10},
 productAction:{fontFamily:F.semi,fontSize:15,color:C.purple,textDecorationLine:'underline',marginTop:10,paddingVertical:4},
 choice:{flex:1,minHeight:52,justifyContent:'center',alignItems:'center',padding:10,borderRadius:12,backgroundColor:C.white,borderWidth:1,borderColor:'#DED0E0'},
 choiceSelected:{backgroundColor:'#F1E6F2',borderColor:C.purple},
 choiceText:{color:C.plum,fontWeight:'700',textAlign:'center',lineHeight:20},
 fieldLabel:{color:C.ink,fontWeight:'700',marginTop:8},
 kicker:{fontSize:11,fontWeight:'800',letterSpacing:1,color:C.purple,marginBottom:4},
 season:{backgroundColor:C.lilac,borderRadius:24,borderTopLeftRadius:44,padding:20,paddingTop:24,marginBottom:18},
 seasonKicker:{fontSize:11,fontWeight:'800',letterSpacing:1,color:C.purple},
 seasonTitle:{fontFamily:F.display,fontSize:24,lineHeight:30,color:C.plum,marginTop:4,marginBottom:14},
 pick:{backgroundColor:C.white,borderWidth:1,borderColor:'#DED0E0',borderRadius:12,padding:12,marginVertical:4,minHeight:44,justifyContent:'center'},
 pickOn:{backgroundColor:C.lilac,borderColor:C.purple},
 badge:{alignSelf:'flex-start',backgroundColor:'#E4F1EA',color:C.green,fontWeight:'700',fontSize:13,paddingHorizontal:10,paddingVertical:5,borderRadius:12,overflow:'hidden',marginBottom:10},
 story:{color:C.plum,fontStyle:'italic',lineHeight:21,marginBottom:13},
 fieldHelp:{color:'#61586A',fontSize:12,lineHeight:18,marginTop:5},
mark:{width:64,height:64,borderRadius:22,backgroundColor:C.purple,alignItems:'center',justifyContent:'center'},logo:{fontSize:40,fontWeight:'900',color:C.plum,letterSpacing:-2},tag:{fontSize:9,color:C.purple,fontWeight:'800',letterSpacing:1},h1:{fontSize:28,lineHeight:34,color:C.ink,fontFamily:F.display,marginBottom:14},h2:{fontSize:19,lineHeight:25,color:C.ink,fontFamily:F.bold,marginBottom:6},sub:{color:C.muted,lineHeight:20,marginBottom:13},input:{backgroundColor:C.white,borderColor:C.line,borderWidth:1,borderRadius:13,padding:15,marginVertical:6,color:C.ink},button:{backgroundColor:C.purple,padding:15,borderRadius:14,alignItems:'center',marginVertical:8},buttonText:{color:C.white,fontWeight:'800',fontSize:15},demo:{backgroundColor:C.white,borderRadius:16,padding:16,marginTop:22},demoRow:{paddingVertical:9,borderBottomWidth:1,borderColor:C.line},section:{fontSize:12,fontWeight:'900',color:C.plum,letterSpacing:1,marginTop:20,marginBottom:10},top:{paddingHorizontal:20,paddingVertical:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:C.cream},brandSmall:{fontWeight:'900',fontSize:20,color:C.plum},role:{fontSize:9,color:C.purple,letterSpacing:1,fontWeight:'800'},avatar:{width:40,height:40,borderRadius:20,backgroundColor:C.yellow,alignItems:'center',justifyContent:'center'},grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between'},product:{paddingBottom:8},productImage:{width:'100%',height:140,borderRadius:12},card:{backgroundColor:C.white,borderRadius:16,padding:16,marginVertical:7,borderWidth:1,borderColor:C.line},stats:{flexDirection:'row',gap:8,marginVertical:10},stat:{flex:1,backgroundColor:C.white,borderRadius:14,padding:12,alignItems:'center'},nav:{position:'absolute',bottom:0,left:0,right:0,backgroundColor:C.white,flexDirection:'row',alignItems:'stretch',paddingTop:6,borderTopWidth:1,borderColor:C.line},navItem:{flex:1,minHeight:56,alignItems:'center',justifyContent:'center',gap:4,paddingHorizontal:2},navIcon:{width:24,height:24,alignItems:'center',justifyContent:'center'},navLabel:{fontSize:11,lineHeight:14,color:C.muted,textAlign:'center',fontWeight:'500'},navLabelSelected:{color:C.purple,fontWeight:'800'},scrim:{flex:1,backgroundColor:'#0008',justifyContent:'flex-end'},sheet:{backgroundColor:C.cream,borderTopLeftRadius:24,borderTopRightRadius:24,padding:22,paddingBottom:34},photo:{padding:14,borderWidth:1,borderColor:C.purple,borderStyle:'dashed',borderRadius:12,alignItems:'center',marginVertical:8},toast:{position:'absolute',bottom:16,alignSelf:'center',backgroundColor:C.ink,padding:13,borderRadius:12},mapRow:{flexDirection:'row',justifyContent:'space-between',paddingVertical:12,borderTopWidth:1,borderColor:C.line}};
