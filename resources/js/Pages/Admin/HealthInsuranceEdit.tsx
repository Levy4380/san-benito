import { HEALTH_INSURANCES, NameCatalogEdit, type NameCatalogProfessional } from '@/Components/Admin/NameCatalog';

type Props = {
    healthInsurance: { id: number; name: string };
    professionals: NameCatalogProfessional[];
};

export default function AdminHealthInsuranceEdit({ healthInsurance, professionals }: Props) {
    return <NameCatalogEdit kind={HEALTH_INSURANCES} item={healthInsurance} professionals={professionals} />;
}
