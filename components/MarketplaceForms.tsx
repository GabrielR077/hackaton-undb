import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { categories, maskDate, orderFromForm, type Category } from '../lib/catalog';
import { occasions, whatsappNumber, type Occasion, type SellerProfile } from '../lib/marketplace';
import { Choices, Field, formStyles as styles } from './ProductForm';

type Order = Extract<ReturnType<typeof orderFromForm>, { order: unknown }>['order'];

function ErrorText({ text }: { text: string }) {
 return text ? <Text accessibilityLiveRegion="polite" style={styles.error}>{text}</Text> : null;
}

export function CorporateOrderForm({ onSubmit }: { onSubmit: (order: Order & { occasion: Occasion }) => void }) {
 const [occasion, setOccasion] = useState<Occasion | undefined>();
 const [people, setPeople] = useState('');
 const [date, setDate] = useState('');
 const [budget, setBudget] = useState('');
 const [chosen, setChosen] = useState<Category[]>([...categories]);
 const [notes, setNotes] = useState('');
 const [error, setError] = useState('');
 const toggle = (category: Category) => setChosen(current =>
  current.includes(category) ? current.filter(item => item !== category) : [...current, category]);

 const submit = () => {
  const result = orderFromForm({ occasion, people, date, budget, categories: chosen, notes });
  if ('error' in result) { setError(result.error ?? ''); return; }
  onSubmit({ ...result.order, occasion: occasion! });
 };

 return (
  <View>
   <Text style={styles.help}>A SEMMU escolhe empreendedoras validadas que conseguem atender o pedido e responde pelo chat.</Text>
   <Choices label="Ocasião" options={occasions} value={occasion} onChange={value => { setOccasion(value); setError(''); }} />
   <View style={styles.row}>
    <View style={styles.half}><Field label="Quantas pessoas" placeholder="Ex.: 50" value={people}
     onChangeText={value => { setPeople(value); setError(''); }} keyboardType="number-pad" maxLength={6} /></View>
    <View style={styles.half}><Field label="Data" placeholder="DD/MM/AAAA" value={date}
     onChangeText={value => { setDate(maskDate(value)); setError(''); }} keyboardType="number-pad" maxLength={10} /></View>
   </View>
   <Field label="Orçamento por pessoa (R$)" placeholder="Opcional, ex.: 25,00" value={budget}
    onChangeText={value => { setBudget(value); setError(''); }} keyboardType="decimal-pad" />
   <View style={styles.field}>
    <Text style={styles.label}>O que você procura</Text>
    <View style={styles.choices}>
     {categories.map(category => (
      <Pressable key={category} accessibilityRole="checkbox" accessibilityState={{ checked: chosen.includes(category) }}
       onPress={() => { toggle(category); setError(''); }} style={[styles.choice, chosen.includes(category) && styles.selected]}>
       <Text style={styles.choiceText}>{chosen.includes(category) ? '✓ ' : ''}{category}</Text>
      </Pressable>
     ))}
    </View>
   </View>
   <Field label="Observações" placeholder="Ex.: kits individuais, sem lactose, entrega no Renascença"
    value={notes} onChangeText={setNotes} multiline maxLength={500} style={[styles.input, local.multiline]} />
   <ErrorText text={error} />
   <Pressable accessibilityRole="button" onPress={submit} style={styles.primary}>
    <Text style={styles.primaryText}>Enviar pedido à SEMMU</Text>
   </Pressable>
  </View>
 );
}

export function SellerProfileForm({ initial, onSave }: { initial?: SellerProfile; onSave: (profile: SellerProfile) => void }) {
 const [neighborhood, setNeighborhood] = useState(initial?.neighborhood ?? '');
 const [story, setStory] = useState(initial?.story ?? '');
 const [specialties, setSpecialties] = useState(initial?.specialties ?? '');
 const [whatsapp, setWhatsapp] = useState(initial?.whatsapp ? initial.whatsapp.slice(2) : '');
 const [error, setError] = useState('');

 const save = () => {
  const number = whatsapp.trim() ? whatsappNumber(whatsapp) : '';
  if (number === undefined) { setError('Informe o WhatsApp com DDD, por exemplo (98) 99999-0000, ou deixe em branco.'); return; }
  if (!neighborhood.trim()) { setError('Informe seu bairro. Ele aparece junto dos seus produtos.'); return; }
  onSave({ neighborhood: neighborhood.trim(), story: story.trim(), specialties: specialties.trim(), whatsapp: number });
 };

 return (
  <View>
   <Field label="Bairro" placeholder="Ex.: Anjo da Guarda" value={neighborhood} onChangeText={value => { setNeighborhood(value); setError(''); }} maxLength={60} />
   <Field label="Sua história" help={story.length + ' de 280 caracteres. Conte como começou e o que você faz.'}
    placeholder="Ex.: Aprendi a trançar buriti com minha avó em Barreirinhas…" value={story} onChangeText={setStory}
    multiline maxLength={280} style={[styles.input, local.multiline]} />
   <Field label="Especialidades" placeholder="Ex.: bolos regionais, kits para café" value={specialties} onChangeText={setSpecialties} maxLength={120} />
   <Field label="WhatsApp para pedidos" help="Opcional. Aparece para quem já conversou com você pelo app."
    placeholder="(98) 99999-0000" value={whatsapp} onChangeText={value => { setWhatsapp(value); setError(''); }} keyboardType="phone-pad" maxLength={20} />
   <ErrorText text={error} />
   <Pressable accessibilityRole="button" onPress={save} style={styles.primary}>
    <Text style={styles.primaryText}>Salvar perfil</Text>
   </Pressable>
  </View>
 );
}

export function SellerRequestForm({ name: initialName, onSubmit }: {
 name: string; onSubmit: (values: { name: string; neighborhood: string; work: string }) => void;
}) {
 const [name, setName] = useState(initialName);
 const [neighborhood, setNeighborhood] = useState('');
 const [work, setWork] = useState('');
 const [error, setError] = useState('');
 const submit = () => {
  if (!name.trim() || !neighborhood.trim() || !work.trim()) { setError('Preencha nome, bairro e o que você faz.'); return; }
  onSubmit({ name: name.trim(), neighborhood: neighborhood.trim(), work: work.trim() });
 };
 return (
  <View>
   <Text style={styles.help}>A SEMMU entra em contato para validar seu cadastro. Depois disso, você publica seus produtos no Firmina.</Text>
   <Field label="Nome completo" value={name} onChangeText={value => { setName(value); setError(''); }} maxLength={100} />
   <Field label="Bairro" placeholder="Ex.: Coroadinho" value={neighborhood} onChangeText={value => { setNeighborhood(value); setError(''); }} maxLength={60} />
   <Field label="O que você faz" placeholder="Ex.: bolos e doces regionais sob encomenda" value={work}
    onChangeText={value => { setWork(value); setError(''); }} multiline maxLength={200} style={[styles.input, local.multiline]} />
   <ErrorText text={error} />
   <Pressable accessibilityRole="button" onPress={submit} style={styles.primary}>
    <Text style={styles.primaryText}>Enviar pedido</Text>
   </Pressable>
  </View>
 );
}

const local = StyleSheet.create({
 multiline: { minHeight: 96, paddingTop: 12, textAlignVertical: 'top' },
});
