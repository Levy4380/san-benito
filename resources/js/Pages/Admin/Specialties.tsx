import { NameCatalogList, SPECIALTIES, type NameCatalogItem } from '@/Components/Admin/NameCatalog';
import type { Paginated } from '@/types';

export default function AdminSpecialties({ specialties }: { specialties: Paginated<NameCatalogItem> }) {
    return <NameCatalogList kind={SPECIALTIES} page={specialties} />;
}
