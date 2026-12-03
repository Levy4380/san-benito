import { HEALTH_INSURANCES, NameCatalogList, type NameCatalogItem } from '@/Components/Admin/NameCatalog';

export default function AdminHealthInsurances({ healthInsurances }: { healthInsurances: NameCatalogItem[] }) {
    return <NameCatalogList kind={HEALTH_INSURANCES} items={healthInsurances} />;
}
