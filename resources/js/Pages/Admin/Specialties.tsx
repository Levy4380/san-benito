import { NameCatalogList, SPECIALTIES, type NameCatalogItem } from '@/Components/Admin/NameCatalog';

export default function AdminSpecialties({ specialties }: { specialties: NameCatalogItem[] }) {
    return <NameCatalogList kind={SPECIALTIES} items={specialties} />;
}
