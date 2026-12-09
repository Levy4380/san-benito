import { NameCatalogEdit, SPECIALTIES, type NameCatalogProfessional } from '@/Components/Admin/NameCatalog';

type Props = {
    specialty: { id: number; name: string };
    professionals: NameCatalogProfessional[];
};

export default function AdminSpecialtyEdit({ specialty, professionals }: Props) {
    return <NameCatalogEdit kind={SPECIALTIES} item={specialty} professionals={professionals} />;
}
