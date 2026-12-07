import type { ImageSourcePropType } from 'react-native';

type ProductWithImage = {
 id?: string;
 name: string;
 owner: string;
 image?: string | ImageSourcePropType;
};

const demoPhotos = [
 { id: 'demo-bolsa', name: 'Bolsa de palha trançada', owner: 'Maria Firmina', source: require('../docs/bolsa de palha.jpeg') },
 { id: 'demo-bolo', name: 'Bolo de macaxeira', owner: 'Rita Costa', source: require('../docs/foto bolo de macaxeira.jpg') },
 { id: 'demo-colares', name: 'Colares de sementes', owner: 'Lúcia Santos', source: require('../docs/colar de semente.jpeg') },
 // Illustrations rendered from assets/illustrations/src/produtos (scripts/render-illustrations.mjs).
 { id: 'demo-doce', name: 'Doce de buriti', owner: 'Rita Costa', source: require('../assets/illustrations/produtos/doce-de-buriti.png') },
 { id: 'demo-azulejo', name: 'Porta-copos de azulejo', owner: 'Lúcia Santos', source: require('../assets/illustrations/produtos/porta-copos-azulejo.png') },
 { id: 'demo-namoradeira', name: 'Namoradeira de cerâmica', owner: 'Conceição Ribeiro', source: require('../assets/illustrations/produtos/namoradeira.png') },
 { id: 'demo-renda', name: 'Toalhinha de renda de bilro', owner: 'Benedita Sousa', source: require('../assets/illustrations/produtos/renda-de-bilro.png') },
 { id: 'demo-brincos', name: 'Brincos de babaçu', owner: 'Lúcia Santos', source: require('../assets/illustrations/produtos/brincos-babacu.png') },
 { id: 'demo-cesto', name: 'Cesto de buriti com tampa', owner: 'Maria Firmina', source: require('../assets/illustrations/produtos/cesto-buriti.png') },
 { id: 'demo-jucara', name: 'Juçara com farinha', owner: 'Benedita Sousa', source: require('../assets/illustrations/produtos/jucara.png') },
 { id: 'demo-bolo-tapioca', name: 'Bolo de tapioca', owner: 'Rita Costa', source: require('../assets/illustrations/produtos/bolo-de-tapioca.png') },
 { id: 'demo-bandeja', name: 'Bandeja café maranhense', owner: 'Conceição Ribeiro', source: require('../assets/illustrations/produtos/bandeja-cafe.png') },
];

export function productImageSource(product: ProductWithImage): ImageSourcePropType | undefined {
 // Resolve bundled assets at render time: saved module IDs can change between builds.
 const demo = demoPhotos.find(item => item.id === product.id ||
  ((!product.id || product.id.startsWith('legacy-')) && item.name === product.name && item.owner === product.owner));
 if (demo) return demo.source;
 return typeof product.image === 'string' ? { uri: product.image } : product.image;
}
