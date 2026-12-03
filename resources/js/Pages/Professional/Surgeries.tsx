import SurgeriesPage, { type SurgeriesPageProps } from '@/Components/Surgeries/SurgeriesPage';

export default function ProfessionalSurgeries(props: SurgeriesPageProps) {
    return <SurgeriesPage scope="own" {...props} professionals={undefined} />;
}
