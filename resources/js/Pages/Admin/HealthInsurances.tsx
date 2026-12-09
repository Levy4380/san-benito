import { HEALTH_INSURANCES, NameCatalogList, type NameCatalogItem } from '@/Components/Admin/NameCatalog';
import type { Paginated } from '@/types';

export default function AdminHealthInsurances({ healthInsurances }: { healthInsurances: Paginated<NameCatalogItem> }) {
    return <NameCatalogList kind={HEALTH_INSURANCES} page={healthInsurances} />;
}
