import SurgeriesPage, { type SurgeriesPageProps } from '@/Components/Surgeries/SurgeriesPage';

export default function AdminSurgeries(props: SurgeriesPageProps) {
    return <SurgeriesPage scope="staff" {...props} />;
}
