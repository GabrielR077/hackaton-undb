import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import {
 categories, eventOfferLabels, eventOffersByCategory, productFromForm, saleUnitsByCategory,
 type ProductFormValues,
} from '../lib/catalog';
import { C, F } from '../lib/theme';

type Fields = Exclude<ReturnType<typeof productFromForm>, { error: string }>['fields'];

export function Choices<T extends string>({ label, options, value, onChange, display }: {
 label: string; options: readonly T[]; value?: T; onChange: (value: T) => void; display?: (value: T) => string;
}) {
 return (
  <View style={styles.field}>
   <Text style={styles.label}>{label}</Text>
   <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={label}>
    {options.map(option => (
     <Pressable key={option} accessibilityRole="radio" accessibilityState={{ checked: value === option }}
      onPress={() => onChange(option)} style={[styles.choice, value === option && styles.selected]}>
      <Text style={styles.choiceText}>{display ? display(option) : option}</Text>
     </Pressable>
    ))}
   </View>
  </View>
 );
}

export function Field({ label, help, ...props }: TextInputProps & { label: string; help?: string }) {
 return (
  <View style={styles.field}>
   <Text style={styles.label}>{label}</Text>
   <TextInput accessibilityLabel={label} placeholderTextColor="#8A8291" style={styles.input} {...props} />
   {help && <Text style={styles.help}>{help}</Text>}
  </View>
 );
}

export function ProductForm({ initial, hasPhoto, onPickPhoto, onSave, submitLabel }: {
 initial: ProductFormValues; hasPhoto: boolean; onPickPhoto: () => void;
 onSave: (fields: Fields) => void; submitLabel: string;
}) {
 const [values, setValues] = useState(initial);
 const [error, setError] = useState('');
 const set = (patch: Partial<ProductFormValues>) => { setValues(current => ({ ...current, ...patch })); setError(''); };
 const category = values.category;
 const unit = values.saleUnit;
 const perUnit = unit === 'pessoa' || unit === 'kit';

 const save = () => {
  const result = productFromForm(values);
  if ('error' in result) { setError(result.error); return; }
  onSave(result.fields);
 };

 return (
  <View>
   <Choices label="Categoria" options={categories} value={category}
    onChange={next => set({ category: next, saleUnit: undefined, eventOffer: next === 'Artesanato' ? 'souvenirs' : undefined })} />
   <Field label="Nome do produto" placeholder="Ex.: Bolo de macaxeira" value={values.name} onChangeText={name => set({ name })} maxLength={80} />
   <Field label="Preço (R$)" placeholder="Ex.: 35,00" value={values.price} onChangeText={price => set({ price })}
    keyboardType="decimal-pad" editable={!values.priceOnRequest} />
   <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: values.priceOnRequest }}
    onPress={() => set({ priceOnRequest: !values.priceOnRequest, price: '' })} style={styles.check}>
    <View style={[styles.box, values.priceOnRequest && styles.boxOn]}>{values.priceOnRequest && <Text style={[styles.tick, { color: C.white }]}>✓</Text>}</View>
    <Text style={styles.checkText}>Preço a combinar</Text>
   </Pressable>
   {category && <Choices label="Você vende por" options={saleUnitsByCategory[category]} value={unit} onChange={saleUnit => set({ saleUnit })} />}
   <Pressable accessibilityRole="button" onPress={onPickPhoto} style={styles.photo}>
    <Text style={styles.photoText}>{hasPhoto ? 'Foto selecionada. Toque para trocar' : '＋ Adicionar foto'}</Text>
   </Pressable>

   <Pressable accessibilityRole="switch" accessibilityState={{ checked: values.forEvents }}
    onPress={() => set({ forEvents: !values.forEvents })} style={[styles.eventToggle, values.forEvents && styles.eventToggleOn]}>
    <View style={{ flex: 1 }}>
     <Text style={[styles.toggleTitle, values.forEvents && { color: C.white }]}>Também vendo para eventos e empresas</Text>
     <Text style={[styles.help, values.forEvents && { color: '#EBDDF0' }]}>
      Empresas e quem organiza festas encontram seu produto pelo número de pessoas.
     </Text>
    </View>
    <View style={[styles.box, values.forEvents && styles.boxYellow]}>{values.forEvents && <Text style={styles.tick}>✓</Text>}</View>
   </Pressable>

   {values.forEvents && category && <View style={styles.eventBlock}>
    {category === 'Gastronomia' ? <Choices label="O que você oferece para eventos" options={eventOffersByCategory.Gastronomia}
     value={values.eventOffer} onChange={eventOffer => set({ eventOffer })} display={offer => eventOfferLabels[offer]} /> :
     <Text style={styles.help}>Lembranças para eventos são vendidas por lote. Escolha "lote" em "Você vende por".</Text>}
    {category === 'Gastronomia' && !perUnit && <Field label={'Quantas pessoas cada ' + (unit ?? 'unidade') + ' serve?'}
     placeholder="Ex.: 12" value={values.serves} onChangeText={serves => set({ serves })} keyboardType="number-pad" maxLength={5} />}
    {category === 'Artesanato' && <Field label="Quantas peças vêm em cada lote?" placeholder="Ex.: 10"
     value={values.unitsPerSale} onChangeText={unitsPerSale => set({ unitsPerSale })} keyboardType="number-pad" maxLength={5} />}
    <View style={styles.row}>
     <View style={styles.half}><Field label="Pedido mínimo" placeholder="Opcional" help={unit ? 'em ' + unit : undefined}
      value={values.minimumOrder} onChangeText={minimumOrder => set({ minimumOrder })} keyboardType="number-pad" maxLength={5} /></View>
     <View style={styles.half}><Field label="Consegue fazer" placeholder="Opcional" help="no máximo, por encomenda"
      value={values.capacity} onChangeText={capacity => set({ capacity })} keyboardType="number-pad" maxLength={5} /></View>
    </View>
    <Field label="Antecedência (dias)" placeholder="Ex.: 5" value={values.leadDays}
     onChangeText={leadDays => set({ leadDays })} keyboardType="number-pad" maxLength={3} />
   </View>}

   {error !== '' && <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text>}
   <Pressable accessibilityRole="button" onPress={save} style={styles.primary}>
    <Text style={styles.primaryText}>{submitLabel}</Text>
   </Pressable>
  </View>
 );
}

export type { Fields as ProductFields };

export const formStyles = StyleSheet.create({
 field: { marginTop: 10 },
 label: { fontFamily: F.semi, color: C.ink, fontSize: 15, marginBottom: 6 },
 input: { backgroundColor: C.white, borderColor: '#DED0E0', borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, minHeight: 48, color: C.ink, fontSize: 16 },
 help: { color: '#61586A', fontSize: 13, lineHeight: 18, marginTop: 4 },
 choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
 choice: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, backgroundColor: C.white, borderWidth: 1, borderColor: '#DED0E0' },
 selected: { backgroundColor: C.lilac, borderColor: C.purple },
 choiceText: { color: C.plum, fontWeight: '700' },
 error: { color: '#A32235', backgroundColor: '#FBE9EA', borderRadius: 10, padding: 12, marginTop: 12, lineHeight: 20 },
 primary: { minHeight: 52, borderRadius: 14, backgroundColor: C.purple, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
 primaryText: { fontFamily: F.bold, color: C.white, fontSize: 16 },
 row: { flexDirection: 'row', gap: 10 },
 half: { flex: 1 },
});

const styles = StyleSheet.create({
 ...formStyles,
 check: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, marginTop: 4 },
 box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: C.purple, alignItems: 'center', justifyContent: 'center', backgroundColor: C.white },
 boxOn: { backgroundColor: C.purple },
 boxYellow: { backgroundColor: C.yellow, borderColor: C.yellow },
 tick: { color: C.plum, fontWeight: '900', fontSize: 14 },
 checkText: { color: C.ink, fontSize: 15 },
 photo: { padding: 14, borderWidth: 1, borderColor: C.purple, borderStyle: 'dashed', borderRadius: 12, alignItems: 'center', marginTop: 12 },
 photoText: { color: C.purple, fontWeight: '700' },
 eventToggle: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 16, padding: 16, borderRadius: 16, backgroundColor: C.white, borderWidth: 1, borderColor: '#DED0E0' },
 eventToggleOn: { backgroundColor: C.plum, borderColor: C.plum },
 toggleTitle: { fontFamily: F.bold, fontSize: 16, color: C.ink },
 eventBlock: { borderLeftWidth: 3, borderColor: C.yellow, paddingLeft: 12, marginTop: 4 },
});
