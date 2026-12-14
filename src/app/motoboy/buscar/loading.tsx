import { Skeleton } from "@/components/ui/states";
import { PageHeader } from "@/components/layout/page-header";

export default function Loading() {
  return (
    <>
      <PageHeader title="Buscar lojas" description="Encontre estabelecimentos da sua região e veja quem está procurando motoboys." />
      <div role="status" aria-label="Carregando lojas" className="space-y-6">
        <Skeleton className="h-28 rounded-card" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-64 rounded-card" />)}
        </div>
      </div>
    </>
  );
}
